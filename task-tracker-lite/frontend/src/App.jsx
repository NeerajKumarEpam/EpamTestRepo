
import React, { useEffect, useMemo, useRef, useState } from 'react'

const statuses = ['All', 'Todo', 'In Progress', 'Done']
const priorities = ['Low', 'Medium', 'High']
const MAX_LABELS = 10
const LABEL_MAX_LENGTH = 30

// Same matching rule as the server: NFC + simple lowercase.
function labelKey(text) {
  return String(text).normalize('NFC').toLowerCase().normalize('NFC')
}

// Pure helper: try to add a draft label. Returns { labels, added, message }.
function addToLabels(labels, draft) {
  const text = draft.trim()
  if (!text) return { labels, added: false, message: '' }
  const key = labelKey(text)
  if (labels.some(l => labelKey(l) === key)) {
    return { labels, added: false, message: 'That label is already added' }
  }
  if (labels.length >= MAX_LABELS) {
    return { labels, added: false, message: `A task can have at most ${MAX_LABELS} labels` }
  }
  return { labels: [...labels, text], added: true, message: '' }
}

function formatDateTime(s) {
  if (!s) return ''
  const d = new Date(s)
  if (isNaN(d.getTime())) return String(s)
  return d.toLocaleString()
}

function isOverdue(dueDate, status) {
  if (!dueDate) return false
  if (status === 'Done') return false
  const d = new Date(dueDate)
  if (isNaN(d.getTime())) return false
  return d.getTime() < Date.now()
}

export default function App() {
  const [tasks, setTasks] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const [q, setQ] = useState('')
  const [status, setStatus] = useState('All')
  const [priority, setPriority] = useState('All')
  const [label, setLabel] = useState('') // label filter; '' means All labels
  const [labelOptions, setLabelOptions] = useState([])
  const [sortBy, setSortBy] = useState('createdAt')
  const [sortDir, setSortDir] = useState('desc')

  const [editing, setEditing] = useState(null) // task or null
  const [form, setForm] = useState({ title: '', description: '', status: 'Todo', priority: 'Medium', dueDate: '', labels: [] })
  const [labelDraft, setLabelDraft] = useState('')
  const [labelMsg, setLabelMsg] = useState('')
  const [notice, setNotice] = useState('')
  const labelInputRef = useRef(null)
  const fetchSeq = useRef(0)
  const labelsSeq = useRef(0)

  const queryString = useMemo(() => {
    const p = new URLSearchParams()
    if (q) p.set('q', q)
    if (status) p.set('status', status)
    if (priority) p.set('priority', priority)
    if (label) p.set('label', label)
    p.set('sortBy', sortBy)
    p.set('sortDir', sortDir)
    return p.toString()
  }, [q, status, priority, label, sortBy, sortDir])

  async function fetchTasks() {
    // Only the latest request may update state, so an older, slower response cannot overwrite it.
    const seq = ++fetchSeq.current
    setLoading(true)
    setError('')
    try {
      const res = await fetch(`/api/tasks?${queryString}`)
      const body = await res.json()
      if (seq !== fetchSeq.current) return
      if (!res.ok) throw new Error(body?.error?.message || 'Failed to load tasks')
      setTasks(body.tasks || [])
    } catch (e) {
      if (seq === fetchSeq.current) setError(e.message)
    } finally {
      if (seq === fetchSeq.current) setLoading(false)
    }
  }

  // Loads the labels in use. Re-points the active filter to the current spelling of the
  // same label (case-insensitive), or resets it to All labels when no option matches.
  // Returns true on success; a failed fetch keeps the previous options. Only the latest request
  // may update state; a superseded response is ignored and is not reported as a failure.
  async function fetchLabels() {
    const seq = ++labelsSeq.current
    try {
      const res = await fetch('/api/labels')
      const body = await res.json()
      if (seq !== labelsSeq.current) return true
      if (!res.ok) return false
      const options = Array.isArray(body.labels) ? body.labels : []
      setLabelOptions(options)
      setLabel(cur => {
        if (!cur) return ''
        const key = labelKey(cur)
        return options.find(o => labelKey(o) === key) ?? ''
      })
      return true
    } catch {
      return false
    }
  }

  useEffect(() => {
    fetchTasks()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryString])

  useEffect(() => {
    fetchLabels().then(ok => {
      if (!ok) setNotice('Label filter choices could not be loaded')
    })
  }, [])

  function startCreate() {
    setEditing(null)
    setForm({ title: '', description: '', status: 'Todo', priority: 'Medium', dueDate: '', labels: [] })
    setLabelDraft('')
    setLabelMsg('')
  }

  function startEdit(task) {
    setEditing(task)
    setForm({
      title: task.title || '',
      description: task.description || '',
      status: task.status || 'Todo',
      priority: task.priority || 'Medium',
      dueDate: task.dueDate ? task.dueDate.slice(0, 10) : '',
      labels: task.labels || []
    })
    setLabelDraft('')
    setLabelMsg('')
  }

  function addLabel() {
    const result = addToLabels(form.labels, labelDraft)
    setLabelMsg(result.message)
    if (result.added) {
      setForm({ ...form, labels: result.labels })
      setLabelDraft('')
    }
    labelInputRef.current?.focus()
  }

  function removeLabel(name) {
    setForm({ ...form, labels: form.labels.filter(l => l !== name) })
    setLabelMsg('')
    labelInputRef.current?.focus()
  }

  function onLabelKeyDown(e) {
    if (e.key !== 'Enter') return
    // IME composition (keyCode 229 covers Safari's confirming Enter): Enter confirms the text, not the label.
    if (e.nativeEvent.isComposing || e.nativeEvent.keyCode === 229) return
    e.preventDefault()
    addLabel()
  }

  async function save() {
    setError('')
    setNotice('')
    if (!form.title.trim()) {
      setError('Title is required')
      return
    }

    // Typed-but-not-added text is committed first; if it cannot be added, Save is blocked.
    let labelsToSend = form.labels
    if (labelDraft.trim()) {
      const result = addToLabels(form.labels, labelDraft)
      if (!result.added) {
        setLabelMsg(result.message)
        return
      }
      labelsToSend = result.labels
    }
    setLabelMsg('')

    const payload = {
      title: form.title.trim(),
      description: form.description,
      status: form.status,
      priority: form.priority,
      dueDate: form.dueDate ? new Date(form.dueDate).toISOString() : null,
      labels: labelsToSend
    }

    const isEdit = !!editing
    const url = isEdit ? `/api/tasks/${editing.id}` : '/api/tasks'
    const method = isEdit ? 'PUT' : 'POST'

    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    })

    if (!res.ok) {
      const body = await res.json().catch(() => ({}))
      setError(body?.error?.message || 'Save failed')
      return
    }

    startCreate()
    await fetchTasks()
    // The save succeeded even if refreshing the filter choices fails.
    if (!(await fetchLabels())) setNotice('Saved, but the label filter choices could not be refreshed')
  }

  async function remove(task) {
    setError('')
    setNotice('')
    const ok = window.confirm(`Delete task "${task.title}"?`)
    if (!ok) return

    const res = await fetch(`/api/tasks/${task.id}`, { method: 'DELETE' })
    if (!res.ok) {
      const body = await res.json().catch(() => ({}))
      setError(body?.error?.message || 'Delete failed')
      return
    }
    await fetchTasks()
    if (!(await fetchLabels())) setNotice('Deleted, but the label filter choices could not be refreshed')
  }

  return (
    <div style={{ fontFamily: 'system-ui, Arial', padding: 16, maxWidth: 980, margin: '0 auto' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h1 style={{ margin: 0 }}>Task Tracker Lite</h1>
        <button aria-label="New task" onClick={startCreate}>+ New Task</button>
      </header>

      <section style={{ marginTop: 12, display: 'grid', gridTemplateColumns: '1fr 130px 110px 150px 100px 100px', gap: 8 }}>
        <input aria-label="Search" placeholder="Search..." value={q} onChange={e => setQ(e.target.value)} />
        <select aria-label="Status filter" value={status} onChange={e => setStatus(e.target.value)}>
          {statuses.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
        <select aria-label="Priority filter" value={priority} onChange={e => setPriority(e.target.value)}>
          {['All', ...priorities].map(p => <option key={p} value={p}>{p}</option>)}
        </select>
        <select aria-label="Label filter" value={label} onChange={e => setLabel(e.target.value)}>
          <option value="">All labels</option>
          {labelOptions.map(l => <option key={l} value={l}>{l}</option>)}
        </select>
        <select aria-label="Sort by" value={sortBy} onChange={e => setSortBy(e.target.value)}>
          <option value="createdAt">Created</option>
          <option value="title">Title</option>
        </select>
        <select aria-label="Sort direction" value={sortDir} onChange={e => setSortDir(e.target.value)}>
          <option value="desc">Desc</option>
          <option value="asc">Asc</option>
        </select>
      </section>

      <section style={{ marginTop: 16, padding: 12, border: '1px solid #ddd', borderRadius: 8 }}>
        <h2 style={{ marginTop: 0 }}>{editing ? 'Edit Task' : 'Create Task'}</h2>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <label>
              Title*<br />
              <input aria-label="Title" value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} />
            </label>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <label>
              Status<br />
              <select aria-label="Status" value={form.status} onChange={e => setForm({ ...form, status: e.target.value })}>
                {statuses.filter(s => s !== 'All').map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </label>
          </div>
          <div style={{ gridColumn: '1 / -1' }}>
            <label>
              Description<br />
              <textarea aria-label="Description" rows={3} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} />
            </label>
          </div>
          <div>
            <label>
              Priority<br />
              <select aria-label="Priority" value={form.priority} onChange={e => setForm({ ...form, priority: e.target.value })}>
                {priorities.map(p => <option key={p} value={p}>{p}</option>)}
              </select>
            </label>
          </div>
          <div>
            <label>
              Due date<br />
              <input aria-label="Due date" type="date" value={form.dueDate} onChange={e => setForm({ ...form, dueDate: e.target.value })} />
            </label>
          </div>
          <div role="group" aria-label="Labels" style={{ gridColumn: '1 / -1' }}>
            <div>Labels</div>
            <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
              <input
                aria-label="New label"
                ref={labelInputRef}
                maxLength={LABEL_MAX_LENGTH}
                value={labelDraft}
                onChange={e => { setLabelDraft(e.target.value); setLabelMsg('') }}
                onKeyDown={onLabelKeyDown}
              />
              <button type="button" aria-label="Add label" onClick={addLabel}>Add</button>
            </div>
            {form.labels.length > 0 && (
              <ul style={{ display: 'flex', flexWrap: 'wrap', gap: 6, listStyle: 'none', margin: '8px 0 0', padding: 0 }}>
                {form.labels.map(l => (
                  <li key={l} style={{ border: '1px solid #ccc', borderRadius: 12, padding: '2px 8px' }}>
                    {l}{' '}
                    <button type="button" aria-label={`Remove label ${l}`} onClick={() => removeLabel(l)}>Remove</button>
                  </li>
                ))}
              </ul>
            )}
            {labelMsg && <div role="status" style={{ marginTop: 6, color: '#b00020' }}>{labelMsg}</div>}
          </div>
        </div>

        <div style={{ marginTop: 8, display: 'flex', gap: 8 }}>
          <button aria-label="Save" onClick={save}>Save</button>
          {editing && <button aria-label="Cancel" onClick={startCreate}>Cancel</button>}
        </div>

        {error && (
          <div role="alert" style={{ marginTop: 10, color: '#b00020' }}>
            {error}
          </div>
        )}
        {notice && (
          <div role="status" style={{ marginTop: 10, color: '#8a6d00' }}>
            {notice}
          </div>
        )}
      </section>

      <section style={{ marginTop: 16 }}>
        <h2>Tasks</h2>
        {loading && <p>Loading...</p>}
        {!loading && tasks.length === 0 && <p>No tasks yet.</p>}
        {!loading && tasks.length > 0 && (
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                <th align="left">Title</th>
                <th align="left">Status</th>
                <th align="left">Priority</th>
                <th align="left">Labels</th>
                <th align="left">Due</th>
                <th align="left">Created</th>
                <th align="left">Actions</th>
              </tr>
            </thead>
            <tbody>
              {tasks.map(t => {
                const overdue = isOverdue(t.dueDate, t.status)
                return (
                  <tr key={t.id} style={{ borderTop: '1px solid #eee', background: overdue ? '#fff3f3' : 'transparent' }}>
                    <td>{t.title}</td>
                    <td>{t.status}</td>
                    <td>{t.priority}</td>
                    <td>
                      {(t.labels || []).length > 0 ? (
                        <ul style={{ display: 'flex', flexWrap: 'wrap', gap: 4, listStyle: 'none', margin: 0, padding: 0 }}>
                          {t.labels.map(l => (
                            <li key={l} style={{ border: '1px solid #ccc', borderRadius: 12, padding: '0 8px' }}>{l}</li>
                          ))}
                        </ul>
                      ) : 'No labels'}
                    </td>
                    <td>{t.dueDate ? new Date(t.dueDate).toLocaleDateString() : '-'}</td>
                    <td>{formatDateTime(t.createdAt)}</td>
                    <td>
                      <button aria-label={`Edit ${t.title}`} onClick={() => startEdit(t)}>Edit</button>{' '}
                      <button aria-label={`Delete ${t.title}`} onClick={() => remove(t)}>Delete</button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </section>

      <footer style={{ marginTop: 24, color: '#666', fontSize: 12 }}>
        <p>Local demo app for AI-driven SDLC workflow.</p>
      </footer>
    </div>
  )
}
