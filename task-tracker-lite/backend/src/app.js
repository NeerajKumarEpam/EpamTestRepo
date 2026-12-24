
import express from 'express';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import { openDb, all, run, get } from './db/sqlite.js';

// Thrown inside a transaction when the task row vanished (concurrent delete).
class TaskGoneError extends Error {}

export function createApp() {
  const app = express();
  app.use(cors());
  app.use(express.json());

  // Ensure data folder exists
  const dataDir = path.join(process.cwd(), 'data');
  if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

  function errorPayload(code, message, details = []) {
    return { error: { code, message, details } };
  }

  const PRIORITIES = ['Low', 'Medium', 'High'];

  function priorityError() {
    return errorPayload(
      'VALIDATION_ERROR',
      `Priority must be one of ${PRIORITIES.join(', ')}`,
      [{ field: 'priority', allowed: PRIORITIES }]
    );
  }

  // Exact, case-sensitive allow-list match; non-strings are never valid.
  function isValidPriority(value) {
    return typeof value === 'string' && PRIORITIES.includes(value);
  }

  // ---- COD-17: task labels ----
  const LABEL_MAX_LENGTH = 30;
  const MAX_LABELS_PER_TASK = 10;
  // Early cap on the raw array so a huge array of duplicates is rejected before per-item work.
  const MAX_LABELS_RAW = 100;
  const HYDRATE_CHUNK = 500;

  // Control (Cc), format/invisible (Cf) and lone surrogate (Cs) code points. With the u flag a valid
  // surrogate pair is one astral code point (for example an emoji), so only lone surrogates match Cs.
  const LABEL_FORBIDDEN_CHARS = /[\p{Cc}\p{Cf}\p{Cs}]/u;

  // Matching key: simple lowercase mapping on NFC text. Full Unicode case folding
  // (for example "ss" vs the German sharp s, final sigma) is not supported.
  function labelKeyOf(text) {
    return text.normalize('NFC').toLowerCase().normalize('NFC');
  }

  function labelError(rule, message, limit) {
    const detail = { field: 'labels', rule };
    if (limit !== undefined) detail.limit = limit;
    return errorPayload('VALIDATION_ERROR', message, [detail]);
  }

  // Returns { items: [{ label, labelKey }] } or { error } (a prepared errorPayload).
  // Never echoes the submitted value.
  function normalizeLabels(input) {
    if (!Array.isArray(input)) {
      return { error: labelError('type', 'Labels must be an array of strings') };
    }
    if (input.length > MAX_LABELS_RAW) {
      return { error: labelError('maxCount', `A task can have at most ${MAX_LABELS_PER_TASK} labels`, MAX_LABELS_PER_TASK) };
    }
    const seen = new Set();
    const items = [];
    for (const raw of input) {
      if (typeof raw !== 'string') {
        return { error: labelError('type', 'Labels must be an array of strings') };
      }
      const label = raw.trim();
      if (!label) {
        return { error: labelError('empty', 'Labels cannot be empty') };
      }
      if (Array.from(label).length > LABEL_MAX_LENGTH) {
        return { error: labelError('maxLength', `Each label must be at most ${LABEL_MAX_LENGTH} characters`, LABEL_MAX_LENGTH) };
      }
      if (LABEL_FORBIDDEN_CHARS.test(label)) {
        return { error: labelError('characters', 'Labels cannot contain control or invisible formatting characters') };
      }
      const labelKey = labelKeyOf(label);
      if (seen.has(labelKey)) continue; // duplicate: keep the first spelling
      seen.add(labelKey);
      items.push({ label, labelKey });
    }
    if (items.length > MAX_LABELS_PER_TASK) {
      return { error: labelError('maxCount', `A task can have at most ${MAX_LABELS_PER_TASK} labels`, MAX_LABELS_PER_TASK) };
    }
    return { items };
  }

  // Sets row.labels (default []) for the rows actually returned, in entry order.
  // Hydrates by the returned ids, in chunks below the SQLite variable limit.
  async function attachLabels(db, rows) {
    const byId = new Map();
    for (const row of rows) {
      row.labels = [];
      byId.set(row.id, row.labels);
    }
    const ids = rows.map(r => r.id);
    for (let i = 0; i < ids.length; i += HYDRATE_CHUNK) {
      const chunk = ids.slice(i, i + HYDRATE_CHUNK);
      const found = await all(
        db,
        `SELECT taskId, label FROM task_labels WHERE taskId IN (${chunk.map(() => '?').join(',')}) ORDER BY taskId, rowid`,
        chunk
      );
      for (const f of found) {
        const list = byId.get(f.taskId);
        if (list) list.push(f.label);
      }
    }
    return rows;
  }

  // Single-task variant used after writes. Returns null when the task row is missing.
  async function getTaskWithLabels(db, id) {
    const row = await get(db, `SELECT * FROM tasks WHERE id = ?`, [id]);
    if (!row) return null;
    await attachLabels(db, [row]);
    return row;
  }

  async function insertLabels(db, taskId, items) {
    for (const item of items) {
      await run(db,
        `INSERT INTO task_labels (taskId, label, labelKey) VALUES (?, ?, ?)`,
        [taskId, item.label, item.labelKey]
      );
    }
  }

  // Validation happens before this is called. BEGIN IMMEDIATE takes the write lock up front.
  // A rollback failure never masks the original error.
  async function withTransaction(db, fn) {
    await run(db, 'BEGIN IMMEDIATE');
    try {
      const result = await fn();
      await run(db, 'COMMIT');
      return result;
    } catch (e) {
      try { await run(db, 'ROLLBACK'); } catch (_) { /* keep the original error */ }
      throw e;
    }
  }

  app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

  app.get('/api/tasks', async (req, res) => {
    const db = openDb();
    try {
      const { q, status, priority, label, sortBy = 'createdAt', sortDir = 'desc' } = req.query;

      // Normalize once: undefined, '' and 'All' mean no priority filter.
      const priorityFilter = (priority === undefined || priority === '' || priority === 'All') ? null : priority;
      if (priorityFilter !== null && !isValidPriority(priorityFilter)) {
        return res.status(400).json(priorityError());
      }

      // Only an absent or blank label means no filter; "All" is an ordinary label name.
      let labelKey = null;
      if (label !== undefined) {
        if (typeof label !== 'string') {
          return res.status(400).json(errorPayload(
            'VALIDATION_ERROR',
            'Label filter must be a single text value',
            [{ field: 'label', rule: 'type' }]
          ));
        }
        const trimmed = label.trim();
        if (trimmed) labelKey = labelKeyOf(trimmed);
      }

      const where = [];
      const params = [];

      if (q) {
        where.push('(title LIKE ? OR description LIKE ?)');
        params.push(`%${q}%`, `%${q}%`);
      }
      if (status && status !== 'All') {
        where.push('status = ?');
        params.push(status);
      }
      if (priorityFilter !== null) {
        where.push('priority = ?');
        params.push(priorityFilter);
      }
      if (labelKey !== null) {
        where.push('EXISTS (SELECT 1 FROM task_labels tl WHERE tl.taskId = tasks.id AND tl.labelKey = ?)');
        params.push(labelKey);
      }

      const allowedSort = new Set(['createdAt', 'title']);
      const sBy = allowedSort.has(sortBy) ? sortBy : 'createdAt';
      const sDir = (String(sortDir).toLowerCase() === 'asc') ? 'asc' : 'desc';

      const sql = `SELECT * FROM tasks ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY ${sBy} ${sDir}`;
      const tasks = await all(db, sql, params);
      await attachLabels(db, tasks);
      res.json({ tasks });
    } catch (e) {
      res.status(500).json(errorPayload('INTERNAL_ERROR', 'Failed to list tasks'));
    } finally {
      db.close();
    }
  });

  // Distinct labels in use (global, not narrowed by other filters), one spelling per key.
  app.get('/api/labels', async (req, res) => {
    const db = openDb();
    try {
      const rows = await all(db,
        `SELECT tl.label, tl.labelKey FROM task_labels tl JOIN tasks t ON t.id = tl.taskId ORDER BY tl.taskId, tl.rowid`
      );
      const byKey = new Map();
      for (const r of rows) {
        if (!byKey.has(r.labelKey)) byKey.set(r.labelKey, r.label);
      }
      const labels = [...byKey.keys()]
        .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))
        .map(k => byKey.get(k));
      res.json({ labels });
    } catch (e) {
      res.status(500).json(errorPayload('INTERNAL_ERROR', 'Failed to list labels'));
    } finally {
      db.close();
    }
  });

  app.post('/api/tasks', async (req, res) => {
    const db = openDb();
    try {
      const { title, description = '', status = 'Todo', dueDate = null, priority, labels } = req.body || {};
      if (!title || !String(title).trim()) {
        return res.status(400).json(errorPayload('VALIDATION_ERROR', 'Title is required'));
      }
      const st = ['Todo', 'In Progress', 'Done'].includes(status) ? status : 'Todo';

      if (priority !== undefined && !isValidPriority(priority)) {
        return res.status(400).json(priorityError());
      }
      const pr = priority === undefined ? 'Medium' : priority;

      let labelItems = [];
      if (labels !== undefined) {
        const normalized = normalizeLabels(labels);
        if (normalized.error) return res.status(400).json(normalized.error);
        labelItems = normalized.items;
      }

      const taskId = await withTransaction(db, async () => {
        const result = await run(db,
          `INSERT INTO tasks (title, description, status, dueDate, priority) VALUES (?, ?, ?, ?, ?)`,
          [String(title).trim(), String(description || ''), st, dueDate, pr]
        );
        await insertLabels(db, result.lastID, labelItems);
        return result.lastID;
      });
      const task = await getTaskWithLabels(db, taskId);
      if (!task) throw new Error('Created task not found');
      res.status(201).json({ task });
    } catch (e) {
      res.status(500).json(errorPayload('INTERNAL_ERROR', 'Failed to create task'));
    } finally {
      db.close();
    }
  });

  app.put('/api/tasks/:id', async (req, res) => {
    const db = openDb();
    try {
      const id = Number(req.params.id);
      if (!id) return res.status(400).json(errorPayload('VALIDATION_ERROR', 'Invalid id'));

      const existing = await get(db, `SELECT * FROM tasks WHERE id = ?`, [id]);
      if (!existing) return res.status(404).json(errorPayload('NOT_FOUND', 'Task not found'));

      const { title, description, status, dueDate, priority, labels } = req.body || {};
      const nextTitle = (title !== undefined) ? String(title).trim() : existing.title;
      if (!nextTitle) return res.status(400).json(errorPayload('VALIDATION_ERROR', 'Title is required'));

      const nextStatus = (status !== undefined)
        ? (['Todo', 'In Progress', 'Done'].includes(status) ? status : existing.status)
        : existing.status;

      const nextDesc = (description !== undefined) ? String(description || '') : existing.description;
      const nextDue = (dueDate !== undefined) ? dueDate : existing.dueDate;

      if (priority !== undefined && !isValidPriority(priority)) {
        return res.status(400).json(priorityError());
      }
      const nextPriority = (priority !== undefined) ? priority : existing.priority;

      // Omitted labels leave the stored labels untouched; [] clears; an array replaces.
      let labelItems = null;
      if (labels !== undefined) {
        const normalized = normalizeLabels(labels);
        if (normalized.error) return res.status(400).json(normalized.error);
        labelItems = normalized.items;
      }

      await withTransaction(db, async () => {
        const result = await run(db,
          `UPDATE tasks SET title = ?, description = ?, status = ?, dueDate = ?, priority = ? WHERE id = ?`,
          [nextTitle, nextDesc, nextStatus, nextDue, nextPriority, id]
        );
        if (result.changes === 0) throw new TaskGoneError();
        if (labelItems !== null) {
          await run(db, `DELETE FROM task_labels WHERE taskId = ?`, [id]);
          await insertLabels(db, id, labelItems);
        }
      });

      const task = await getTaskWithLabels(db, id);
      if (!task) return res.status(404).json(errorPayload('NOT_FOUND', 'Task not found'));
      res.json({ task });
    } catch (e) {
      if (e instanceof TaskGoneError) {
        return res.status(404).json(errorPayload('NOT_FOUND', 'Task not found'));
      }
      res.status(500).json(errorPayload('INTERNAL_ERROR', 'Failed to update task'));
    } finally {
      db.close();
    }
  });

  app.delete('/api/tasks/:id', async (req, res) => {
    const db = openDb();
    try {
      const id = Number(req.params.id);
      if (!id) return res.status(400).json(errorPayload('VALIDATION_ERROR', 'Invalid id'));
      const existing = await get(db, `SELECT * FROM tasks WHERE id = ?`, [id]);
      if (!existing) return res.status(404).json(errorPayload('NOT_FOUND', 'Task not found'));

      // Foreign keys are not enforced, so labels are deleted explicitly with the task.
      await withTransaction(db, async () => {
        await run(db, `DELETE FROM task_labels WHERE taskId = ?`, [id]);
        await run(db, `DELETE FROM tasks WHERE id = ?`, [id]);
      });
      res.status(204).send();
    } catch (e) {
      res.status(500).json(errorPayload('INTERNAL_ERROR', 'Failed to delete task'));
    } finally {
      db.close();
    }
  });

  return app;
}