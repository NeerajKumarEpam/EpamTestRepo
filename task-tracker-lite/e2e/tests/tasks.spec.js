
import { test, expect } from '@playwright/test';

async function clearTasks(page) {
  const response = await page.request.get('/api/tasks');
  const body = await response.json();
  for (const task of body.tasks || []) {
    await page.request.delete(`/api/tasks/${task.id}`);
  }
}

async function createTask(page, { title, description = 'desc', status = 'Todo', priority, dueDate = '', labels = [] }) {
  await page.getByLabel('Title', { exact: true }).fill(title);
  await page.getByLabel('Description', { exact: true }).fill(description);
  await page.getByLabel('Status', { exact: true }).selectOption({ label: status });
  if (priority) await page.getByLabel('Priority', { exact: true }).selectOption({ label: priority });
  if (dueDate) await page.getByLabel('Due date', { exact: true }).fill(dueDate);
  for (const label of labels) {
    await page.getByLabel('New label', { exact: true }).fill(label);
    await page.getByRole('button', { name: 'Add label', exact: true }).click();
  }
  await page.getByLabel('Save', { exact: true }).click();
  await expect(page.locator('tr', { hasText: title }).first()).toBeVisible();
}

test.beforeEach(async ({ page }) => {
  await clearTasks(page);
  await page.goto('/');
});

test('title is required (client validation)', async ({ page }) => {
  await page.getByLabel('Title').fill('');
  await page.getByLabel('Save').click();
  await expect(page.getByRole('alert')).toContainText('Title is required');
});

test('create task and search', async ({ page }) => {
  await createTask(page, { title: 'Alpha Task' });
  await createTask(page, { title: 'Beta Task' });

  await expect(page.getByText('Alpha Task')).toBeVisible();
  await expect(page.getByText('Beta Task')).toBeVisible();

  await page.getByLabel('Search').fill('Alpha');
  await expect(page.getByText('Alpha Task')).toBeVisible();
  await expect(page.getByText('Beta Task')).not.toBeVisible();
});

test('filter by status', async ({ page }) => {
  await createTask(page, { title: 'Todo 1', status: 'Todo' });
  await createTask(page, { title: 'Done 1', status: 'Done' });

  await page.getByLabel('Status filter').selectOption({ label: 'Done' });
  await expect(page.getByText('Done 1')).toBeVisible();
  await expect(page.getByText('Todo 1')).not.toBeVisible();
});

test('overdue task is highlighted', async ({ page }) => {
  const d = new Date(Date.now() - 24*60*60*1000);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth()+1).padStart(2,'0');
  const dd = String(d.getDate()).padStart(2,'0');
  const ymd = `${yyyy}-${mm}-${dd}`;

  await createTask(page, { title: 'Overdue Task', dueDate: ymd, status: 'Todo' });

  const row = page.locator('tr', { hasText: 'Overdue Task' });
  await expect(row).toBeVisible();
  await expect(row).toHaveCSS('background-color', 'rgb(255, 243, 243)');
});

// ---- COD-16: task priority ----

function rowFor(page, title) {
  return page.locator('tr', { hasText: title });
}

async function expectPriority(page, title, priority) {
  await expect(rowFor(page, title).getByRole('cell', { name: priority, exact: true })).toBeVisible();
}

async function apiCreate(page, data) {
  return page.request.post('/api/tasks', { data });
}

async function apiList(page, query = '') {
  const response = await page.request.get(`/api/tasks${query}`);
  return { response, body: await response.json() };
}

test('priority is set on create and persists after reload', async ({ page }) => {
  await createTask(page, { title: 'Alpha Task', priority: 'High' });
  await createTask(page, { title: 'Bravo Task', priority: 'Low' });

  await expectPriority(page, 'Alpha Task', 'High');
  await expectPriority(page, 'Bravo Task', 'Low');

  await page.reload();
  await expectPriority(page, 'Alpha Task', 'High');
  await expectPriority(page, 'Bravo Task', 'Low');
});

test('new task defaults to Medium priority', async ({ page }) => {
  await expect(page.getByLabel('Priority', { exact: true })).toHaveValue('Medium');
  await createTask(page, { title: 'Alpha Task' });
  await expectPriority(page, 'Alpha Task', 'Medium');
});

test('priority can be changed when editing and persists', async ({ page }) => {
  await createTask(page, { title: 'Alpha Task', priority: 'Low' });
  await expectPriority(page, 'Alpha Task', 'Low');

  await page.getByRole('button', { name: 'Edit Alpha Task', exact: true }).click();
  await expect(page.getByLabel('Priority', { exact: true })).toHaveValue('Low');
  await page.getByLabel('Priority', { exact: true }).selectOption({ label: 'High' });
  await page.getByLabel('Save', { exact: true }).click();

  await expectPriority(page, 'Alpha Task', 'High');
  await page.reload();
  await expectPriority(page, 'Alpha Task', 'High');
});

test('form priority resets to Medium after a successful save', async ({ page }) => {
  await createTask(page, { title: 'Alpha Task', priority: 'High' });
  await expect(page.getByLabel('Priority', { exact: true })).toHaveValue('Medium');
});

test('filter by priority and clear with All', async ({ page }) => {
  await createTask(page, { title: 'Alpha Task', priority: 'High' });
  await createTask(page, { title: 'Bravo Task', priority: 'Low' });
  await createTask(page, { title: 'Charlie Task', priority: 'Medium' });

  await page.getByLabel('Priority filter').selectOption({ label: 'High' });
  await expect(rowFor(page, 'Alpha Task')).toBeVisible();
  await expect(rowFor(page, 'Bravo Task')).toHaveCount(0);
  await expect(rowFor(page, 'Charlie Task')).toHaveCount(0);

  await page.getByLabel('Priority filter').selectOption({ label: 'Low' });
  await expect(rowFor(page, 'Bravo Task')).toBeVisible();
  await expect(rowFor(page, 'Alpha Task')).toHaveCount(0);
  await expect(rowFor(page, 'Charlie Task')).toHaveCount(0);

  await page.getByLabel('Priority filter').selectOption({ label: 'All' });
  await expect(rowFor(page, 'Alpha Task')).toBeVisible();
  await expect(rowFor(page, 'Bravo Task')).toBeVisible();
  await expect(rowFor(page, 'Charlie Task')).toBeVisible();
});

test('priority filter combines with search and status filter', async ({ page }) => {
  await createTask(page, { title: 'Alpha Task', priority: 'High', status: 'Todo' });
  await createTask(page, { title: 'Bravo Task', priority: 'High', status: 'Done' });
  await createTask(page, { title: 'Charlie Task', priority: 'Low', status: 'Done' });

  await page.getByLabel('Priority filter').selectOption({ label: 'High' });
  // "Task" matches all three titles, so only the priority filter can exclude Charlie Task.
  await page.getByLabel('Search').fill('Task');
  await expect(rowFor(page, 'Alpha Task')).toBeVisible();
  await expect(rowFor(page, 'Bravo Task')).toBeVisible();
  await expect(rowFor(page, 'Charlie Task')).toHaveCount(0);

  await page.getByLabel('Search').fill('Alpha');
  await expect(rowFor(page, 'Alpha Task')).toBeVisible();
  await expect(rowFor(page, 'Bravo Task')).toHaveCount(0);
  await expect(rowFor(page, 'Charlie Task')).toHaveCount(0);

  await page.getByLabel('Search').fill('');
  await page.getByLabel('Status filter').selectOption({ label: 'Done' });
  await expect(rowFor(page, 'Bravo Task')).toBeVisible();
  await expect(rowFor(page, 'Alpha Task')).toHaveCount(0);
  await expect(rowFor(page, 'Charlie Task')).toHaveCount(0);
});

test('API: priority default, update, and filter', async ({ page }) => {
  const created = await apiCreate(page, { title: 'Alpha Task' });
  expect(created.status()).toBe(201);
  const alpha = (await created.json()).task;
  expect(alpha.priority).toBe('Medium');

  const high = await apiCreate(page, { title: 'Bravo Task', priority: 'High' });
  expect(high.status()).toBe(201);
  expect((await high.json()).task.priority).toBe('High');

  const low = await apiCreate(page, { title: 'Charlie Task', priority: 'Low' });
  expect(low.status()).toBe(201);
  expect((await low.json()).task.priority).toBe('Low');

  const list = await apiList(page);
  expect(list.response.status()).toBe(200);
  expect(list.body.tasks.length).toBe(3);
  for (const t of list.body.tasks) expect(['Low', 'Medium', 'High']).toContain(t.priority);

  // PUT without priority keeps the stored value.
  const keep = await page.request.put(`/api/tasks/${alpha.id}`, { data: { title: 'Alpha Task Renamed' } });
  expect(keep.status()).toBe(200);
  expect((await keep.json()).task.priority).toBe('Medium');

  // PUT with a valid priority changes it.
  const change = await page.request.put(`/api/tasks/${alpha.id}`, { data: { priority: 'Low' } });
  expect(change.status()).toBe(200);
  expect((await change.json()).task.priority).toBe('Low');

  const onlyHigh = await apiList(page, '?priority=High');
  expect(onlyHigh.body.tasks.map(t => t.title)).toEqual(['Bravo Task']);

  const all = await apiList(page, '?priority=All');
  expect(all.body.tasks.length).toBe(3);

  const empty = await apiList(page, '?priority=');
  expect(empty.body.tasks.length).toBe(3);
});

test('API: invalid priority on create is rejected with 400', async ({ page }) => {
  for (const priority of ['Urgent', 'high', ' High', null, 5]) {
    const res = await apiCreate(page, { title: 'Alpha Task', priority });
    expect(res.status(), `priority=${JSON.stringify(priority)}`).toBe(400);
    expect((await res.json()).error.code).toBe('VALIDATION_ERROR');
  }
  const list = await apiList(page);
  expect(list.body.tasks.length).toBe(0);
});

test('API: invalid priority on update is rejected and changes nothing', async ({ page }) => {
  const created = await apiCreate(page, { title: 'Alpha Task', status: 'Done', priority: 'High' });
  const task = (await created.json()).task;

  for (const priority of ['Urgent', null, 5]) {
    const res = await page.request.put(`/api/tasks/${task.id}`, {
      data: { title: 'Changed Title', status: 'Todo', priority }
    });
    expect(res.status(), `priority=${JSON.stringify(priority)}`).toBe(400);
    expect((await res.json()).error.code).toBe('VALIDATION_ERROR');
  }

  const list = await apiList(page);
  expect(list.body.tasks.length).toBe(1);
  expect(list.body.tasks[0].title).toBe('Alpha Task');
  expect(list.body.tasks[0].status).toBe('Done');
  expect(list.body.tasks[0].priority).toBe('High');
});

test('API: invalid priority filter is rejected with 400', async ({ page }) => {
  const bad = await page.request.get('/api/tasks?priority=Urgent');
  expect(bad.status()).toBe(400);
  expect((await bad.json()).error.code).toBe('VALIDATION_ERROR');

  const array = await page.request.get('/api/tasks?priority=High&priority=Low');
  expect(array.status()).toBe(400);
  expect((await array.json()).error.code).toBe('VALIDATION_ERROR');

  const object = await page.request.get('/api/tasks?priority[a]=b');
  expect(object.status()).toBe(400);
  expect((await object.json()).error.code).toBe('VALIDATION_ERROR');
});

// ---- COD-17: task labels ----
// Label values avoid the substrings used by existing non-exact locators (title, search, save,
// status filter, priority filter) and avoid priority and status words.

function labelItems(page, title) {
  return rowFor(page, title).getByRole('listitem');
}

async function expectLabels(page, title, labels) {
  await expect(labelItems(page, title)).toHaveText(labels);
}

function labelsGroup(page) {
  return page.getByRole('group', { name: 'Labels', exact: true });
}

async function addFormLabel(page, text) {
  await page.getByLabel('New label', { exact: true }).fill(text);
  await page.getByRole('button', { name: 'Add label', exact: true }).click();
}

async function deleteTask(page, title) {
  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('button', { name: `Delete ${title}`, exact: true }).click();
}

async function expectFilterOptions(page, options) {
  await expect(page.getByLabel('Label filter', { exact: true }).locator('option')).toHaveText(options);
}

test('labels: create with two labels shows both and persists after reload (T-1)', async ({ page }) => {
  await createTask(page, { title: 'Alpha Task', labels: ['Bug', 'Frontend'] });
  await expectLabels(page, 'Alpha Task', ['Bug', 'Frontend']);

  await page.reload();
  await expectLabels(page, 'Alpha Task', ['Bug', 'Frontend']);
});

test('labels: task without labels shows "No labels" and API returns an empty array (T-2)', async ({ page }) => {
  await createTask(page, { title: 'Alpha Task' });

  const cells = rowFor(page, 'Alpha Task').getByRole('cell');
  await expect(cells.nth(3)).toHaveText('No labels');
  await expect(cells.nth(4)).toHaveText('-'); // Due column is unchanged
  await expect(labelItems(page, 'Alpha Task')).toHaveCount(0);

  const list = await apiList(page);
  const alpha = list.body.tasks.find(t => t.title === 'Alpha Task');
  expect(alpha.labels).toEqual([]);
});

test('labels: edit adds and removes labels and persists (T-3)', async ({ page }) => {
  await createTask(page, { title: 'Alpha Task', labels: ['Bug', 'Frontend'] });
  await expectLabels(page, 'Alpha Task', ['Bug', 'Frontend']);

  await page.getByRole('button', { name: 'Edit Alpha Task', exact: true }).click();
  await expect(labelsGroup(page).getByRole('listitem')).toHaveCount(2);
  await page.getByRole('button', { name: 'Remove label Frontend', exact: true }).click();
  await addFormLabel(page, 'Backend');
  await page.getByLabel('Save', { exact: true }).click();

  await expectLabels(page, 'Alpha Task', ['Bug', 'Backend']);
  await page.reload();
  await expectLabels(page, 'Alpha Task', ['Bug', 'Backend']);
});

test('labels: duplicates collapse in the form and typed text is saved on Save (T-4)', async ({ page }) => {
  await page.getByLabel('Title', { exact: true }).fill('Alpha Task');
  await addFormLabel(page, 'Bug');
  await addFormLabel(page, 'bug');
  await expect(labelsGroup(page).getByRole('listitem')).toHaveCount(1);

  // The same text in NFC and NFD forms is one label.
  await addFormLabel(page, 'Café');
  await addFormLabel(page, 'Café');
  await expect(labelsGroup(page).getByRole('listitem')).toHaveCount(2);

  // Typed but not added: Save commits it.
  await page.getByLabel('New label', { exact: true }).fill('Draft');
  await page.getByLabel('Save', { exact: true }).click();

  await expectLabels(page, 'Alpha Task', ['Bug', 'Café', 'Draft']);
});

test('labels: form resets after save, Cancel and New task (T-5)', async ({ page }) => {
  await createTask(page, { title: 'Alpha Task', labels: ['Bug'] });
  await expectLabels(page, 'Alpha Task', ['Bug']);
  await expect(labelsGroup(page).getByRole('listitem')).toHaveCount(0);
  await expect(page.getByLabel('New label', { exact: true })).toHaveValue('');

  // Cancel clears chips and draft.
  await page.getByRole('button', { name: 'Edit Alpha Task', exact: true }).click();
  await expect(labelsGroup(page).getByRole('listitem')).toHaveCount(1);
  await page.getByLabel('New label', { exact: true }).fill('Leftover');
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(labelsGroup(page).getByRole('listitem')).toHaveCount(0);
  await expect(page.getByLabel('New label', { exact: true })).toHaveValue('');

  // Edit then New task clears chips and draft too.
  await page.getByRole('button', { name: 'Edit Alpha Task', exact: true }).click();
  await expect(labelsGroup(page).getByRole('listitem')).toHaveCount(1);
  await page.getByLabel('New label', { exact: true }).fill('Leftover');
  await page.getByRole('button', { name: 'New task', exact: true }).click();
  await expect(labelsGroup(page).getByRole('listitem')).toHaveCount(0);
  await expect(page.getByLabel('New label', { exact: true })).toHaveValue('');
});

test('labels: Save is blocked by a draft that cannot be added (T-6)', async ({ page }) => {
  await page.getByLabel('Title', { exact: true }).fill('Alpha Task');
  await addFormLabel(page, 'Bug');

  // Duplicate draft: blocked with a status message, nothing saved.
  await page.getByLabel('New label', { exact: true }).fill('bug');
  await page.getByLabel('Save', { exact: true }).click();
  await expect(page.getByRole('status')).toContainText('already added');
  await expect(rowFor(page, 'Alpha Task')).toHaveCount(0);

  // The only role=alert stays the title validation message.
  await page.getByLabel('Title', { exact: true }).fill('');
  await page.getByLabel('Save', { exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Title is required');

  // Eleventh label: blocked.
  await page.getByLabel('Title', { exact: true }).fill('Alpha Task');
  await page.getByLabel('New label', { exact: true }).fill('');
  for (const n of ['L02', 'L03', 'L04', 'L05', 'L06', 'L07', 'L08', 'L09', 'L10']) {
    await addFormLabel(page, n);
  }
  await expect(labelsGroup(page).getByRole('listitem')).toHaveCount(10);
  await page.getByLabel('New label', { exact: true }).fill('L11');
  await page.getByLabel('Save', { exact: true }).click();
  await expect(page.getByRole('status')).toContainText('at most 10');
  await expect(rowFor(page, 'Alpha Task')).toHaveCount(0);

  const list = await apiList(page);
  expect(list.body.tasks.filter(t => t.title === 'Alpha Task').length).toBe(0);
});

test('labels: filter lists labels in use and combines with other filters (T-7)', async ({ page }) => {
  await createTask(page, { title: 'Alpha Task', priority: 'High', status: 'Todo', labels: ['Bug', 'Frontend'] });
  await createTask(page, { title: 'Bravo Task', priority: 'High', status: 'Done', labels: ['Bug'] });
  await createTask(page, { title: 'Charlie Task', priority: 'Low', status: 'Done', labels: ['Frontend'] });
  await createTask(page, { title: 'Delta Task', priority: 'Medium', status: 'Todo' });

  await expectFilterOptions(page, ['All labels', 'Bug', 'Frontend']);

  await page.getByLabel('Label filter', { exact: true }).selectOption({ label: 'Bug' });
  await expect(rowFor(page, 'Alpha Task')).toBeVisible();
  await expect(rowFor(page, 'Bravo Task')).toBeVisible();
  await expect(rowFor(page, 'Charlie Task')).toHaveCount(0);
  await expect(rowFor(page, 'Delta Task')).toHaveCount(0);

  await page.getByLabel('Label filter', { exact: true }).selectOption({ label: 'Frontend' });
  await expect(rowFor(page, 'Alpha Task')).toBeVisible();
  await expect(rowFor(page, 'Charlie Task')).toBeVisible();
  await expect(rowFor(page, 'Bravo Task')).toHaveCount(0);
  await expect(rowFor(page, 'Delta Task')).toHaveCount(0);

  await page.getByLabel('Label filter', { exact: true }).selectOption({ label: 'All labels' });
  for (const title of ['Alpha Task', 'Bravo Task', 'Charlie Task', 'Delta Task']) {
    await expect(rowFor(page, title)).toBeVisible();
  }

  // AND with Status filter.
  await page.getByLabel('Label filter', { exact: true }).selectOption({ label: 'Bug' });
  await page.getByLabel('Status filter').selectOption({ label: 'Done' });
  await expect(rowFor(page, 'Bravo Task')).toBeVisible();
  await expect(rowFor(page, 'Alpha Task')).toHaveCount(0);

  // AND with Priority filter (Frontend and High is only Alpha).
  await page.getByLabel('Status filter').selectOption({ label: 'All' });
  await page.getByLabel('Label filter', { exact: true }).selectOption({ label: 'Frontend' });
  await page.getByLabel('Priority filter').selectOption({ label: 'High' });
  await expect(rowFor(page, 'Alpha Task')).toBeVisible();
  await expect(rowFor(page, 'Charlie Task')).toHaveCount(0);
  await expect(rowFor(page, 'Bravo Task')).toHaveCount(0);

  // AND with Search.
  await page.getByLabel('Priority filter').selectOption({ label: 'All' });
  await page.getByLabel('Label filter', { exact: true }).selectOption({ label: 'Bug' });
  await page.getByLabel('Search').fill('Bravo');
  await expect(rowFor(page, 'Bravo Task')).toBeVisible();
  await expect(rowFor(page, 'Alpha Task')).toHaveCount(0);
});

test('labels: filter is case-insensitive and exact (T-8)', async ({ page }) => {
  await createTask(page, { title: 'Alpha Task', labels: ['Bug'] });
  await createTask(page, { title: 'Bravo Task', labels: ['Bugfix'] });

  // The UI offers whole labels only; there is no partial "Bu" option.
  await expectFilterOptions(page, ['All labels', 'Bug', 'Bugfix']);
  await page.getByLabel('Label filter', { exact: true }).selectOption({ label: 'Bug' });
  await expect(rowFor(page, 'Alpha Task')).toBeVisible();
  await expect(rowFor(page, 'Bravo Task')).toHaveCount(0);

  const lower = await apiList(page, '?label=bug');
  expect(lower.body.tasks.map(t => t.title)).toEqual(['Alpha Task']);
  const upper = await apiList(page, '?label=BUG');
  expect(upper.body.tasks.map(t => t.title)).toEqual(['Alpha Task']);
  const partial = await apiList(page, '?label=bu');
  expect(partial.body.tasks).toEqual([]);
});

test('labels: deleting the last task with the selected label resets the filter (T-9)', async ({ page }) => {
  await createTask(page, { title: 'Alpha Task', labels: ['Bug'] });
  await createTask(page, { title: 'Bravo Task', labels: ['Frontend'] });
  await expectFilterOptions(page, ['All labels', 'Bug', 'Frontend']);

  await page.getByLabel('Label filter', { exact: true }).selectOption({ label: 'Bug' });
  await expect(rowFor(page, 'Alpha Task')).toBeVisible();
  await expect(rowFor(page, 'Bravo Task')).toHaveCount(0);

  await deleteTask(page, 'Alpha Task');
  await expect(rowFor(page, 'Bravo Task')).toBeVisible();
  await expect(page.getByLabel('Label filter', { exact: true })).toHaveValue('');
  await expectFilterOptions(page, ['All labels', 'Frontend']);
  await expect(rowFor(page, 'Alpha Task')).toHaveCount(0);
});

test('labels: filter follows a spelling change after delete (T-10)', async ({ page }) => {
  await createTask(page, { title: 'Alpha Task', labels: ['Bug'] });
  await createTask(page, { title: 'Bravo Task', labels: ['bug'] });
  await createTask(page, { title: 'Charlie Task' });
  await expectFilterOptions(page, ['All labels', 'Bug']);

  await page.getByLabel('Label filter', { exact: true }).selectOption({ label: 'Bug' });
  await expect(rowFor(page, 'Alpha Task')).toBeVisible();
  await expect(rowFor(page, 'Bravo Task')).toBeVisible();
  await expect(rowFor(page, 'Charlie Task')).toHaveCount(0);

  // Alpha supplied the "Bug" spelling; after it is deleted the option becomes "bug".
  await deleteTask(page, 'Alpha Task');
  await expectFilterOptions(page, ['All labels', 'bug']);
  await expect(page.getByLabel('Label filter', { exact: true })).toHaveValue('bug');
  await expect(rowFor(page, 'Bravo Task')).toBeVisible();
  await expect(rowFor(page, 'Charlie Task')).toHaveCount(0);
});

test('labels: a label named "All" is filterable and distinct from "All labels" (T-11)', async ({ page }) => {
  await createTask(page, { title: 'Alpha Task', labels: ['All'] });
  await createTask(page, { title: 'Bravo Task' });
  await expectFilterOptions(page, ['All labels', 'All']);

  await page.getByLabel('Label filter', { exact: true }).selectOption({ value: 'All' });
  await expect(rowFor(page, 'Alpha Task')).toBeVisible();
  await expect(rowFor(page, 'Bravo Task')).toHaveCount(0);

  await page.getByLabel('Label filter', { exact: true }).selectOption({ value: '' });
  await expect(rowFor(page, 'Alpha Task')).toBeVisible();
  await expect(rowFor(page, 'Bravo Task')).toBeVisible();
});

test('API: labels on create and update, and delete removes them (T-12)', async ({ page }) => {
  const created = await apiCreate(page, { title: 'Alpha Task', labels: [' Bug ', 'bug', 'Frontend', 'Docs'] });
  expect(created.status()).toBe(201);
  const alpha = (await created.json()).task;
  expect(alpha.labels).toEqual(['Bug', 'Frontend', 'Docs']);

  const list = await apiList(page);
  expect(list.body.tasks.find(t => t.id === alpha.id).labels).toEqual(['Bug', 'Frontend', 'Docs']);

  // PUT without labels keeps them.
  const keep = await page.request.put(`/api/tasks/${alpha.id}`, { data: { title: 'Alpha Task Renamed' } });
  expect(keep.status()).toBe(200);
  expect((await keep.json()).task.labels).toEqual(['Bug', 'Frontend', 'Docs']);

  // PUT with an array replaces.
  const replace = await page.request.put(`/api/tasks/${alpha.id}`, { data: { labels: ['Ops'] } });
  expect(replace.status()).toBe(200);
  expect((await replace.json()).task.labels).toEqual(['Ops']);

  // PUT with [] clears.
  const clear = await page.request.put(`/api/tasks/${alpha.id}`, { data: { labels: [] } });
  expect(clear.status()).toBe(200);
  expect((await clear.json()).task.labels).toEqual([]);

  const again = await page.request.put(`/api/tasks/${alpha.id}`, { data: { labels: ['Bug', 'Docs'] } });
  expect((await again.json()).task.labels).toEqual(['Bug', 'Docs']);

  const del = await page.request.delete(`/api/tasks/${alpha.id}`);
  expect(del.status()).toBe(204);
  const labels = await page.request.get('/api/labels');
  expect(labels.status()).toBe(200);
  const body = await labels.json();
  expect(body.labels).not.toContain('Bug');
  expect(body.labels).not.toContain('Docs');
});

test('API: invalid labels are rejected with 400 and write nothing (T-13)', async ({ page }) => {
  const eleven = Array.from({ length: 11 }, (_, i) => `L${String(i + 1).padStart(2, '0')}`);
  const invalid = {
    'bare string': 'bug',
    'null': null,
    'number': 5,
    'object': {},
    'non-string item': ['ok', 5],
    'null item': ['ok', null],
    'empty item': [''],
    'whitespace item': ['   '],
    'zero-width only': ['​'],
    'zero-width and joiner': ['​‍'],
    'newline': ['a\nb'],
    'tab': ['a\tb'],
    'lone surrogate': ['\ud800'],
    '31 characters': ['x'.repeat(31)],
    '31 emoji': ['\u{1F600}'.repeat(31)],
    '11 unique labels': eleven,
    'oversized raw array': Array.from({ length: 101 }, () => 'dup')
  };

  for (const [name, labels] of Object.entries(invalid)) {
    const res = await apiCreate(page, { title: 'Rejected Task', labels });
    expect(res.status(), `POST ${name}`).toBe(400);
    const body = await res.json();
    expect(body.error.code, `POST ${name}`).toBe('VALIDATION_ERROR');
    expect(body.error.details[0].field, `POST ${name}`).toBe('labels');
  }
  const afterPost = await apiList(page);
  expect(afterPost.body.tasks.filter(t => t.title === 'Rejected Task').length).toBe(0);

  // Boundary values pass: 30 characters, 30 emoji (one code point each), 10 unique labels,
  // and duplicates collapse before the count limit.
  const boundary = await apiCreate(page, {
    title: 'Boundary Task',
    labels: ['x'.repeat(30), '\u{1F600}'.repeat(30), ...eleven.slice(0, 8)]
  });
  expect(boundary.status()).toBe(201);
  expect((await boundary.json()).task.labels.length).toBe(10);
  const dupes = await apiCreate(page, { title: 'Dupes Task', labels: Array.from({ length: 100 }, () => 'dup') });
  expect(dupes.status()).toBe(201);
  expect((await dupes.json()).task.labels).toEqual(['dup']);

  // The same invalid input on PUT leaves the task unchanged.
  const created = await apiCreate(page, { title: 'Alpha Task', labels: ['Keep'] });
  const task = (await created.json()).task;
  for (const [name, labels] of Object.entries(invalid)) {
    const res = await page.request.put(`/api/tasks/${task.id}`, { data: { title: 'Changed Name', labels } });
    expect(res.status(), `PUT ${name}`).toBe(400);
    expect((await res.json()).error.code, `PUT ${name}`).toBe('VALIDATION_ERROR');
  }
  const afterPut = await apiList(page);
  const stored = afterPut.body.tasks.find(t => t.id === task.id);
  expect(stored.title).toBe('Alpha Task');
  expect(stored.labels).toEqual(['Keep']);
});

test('API: label filter is case-insensitive, exact and validated (T-14)', async ({ page }) => {
  await apiCreate(page, { title: 'Alpha Task', labels: ['Ünï'] });
  await apiCreate(page, { title: 'Bravo Task', labels: ['Bug'] });
  await apiCreate(page, { title: 'Charlie Task', labels: ['All'] });
  const titles = body => body.tasks.map(t => t.title);

  const unicode = await apiList(page, `?label=${encodeURIComponent('ünÏ')}`);
  expect(unicode.response.status()).toBe(200);
  expect(titles(unicode.body)).toEqual(['Alpha Task']);

  expect(titles((await apiList(page, '?label=bug')).body)).toEqual(['Bravo Task']);
  expect((await apiList(page, '?label=bu')).body.tasks).toEqual([]);
  expect((await apiList(page, '?label=zzz')).body.tasks).toEqual([]);

  // "All" is a label name here, not "no filter".
  expect(titles((await apiList(page, '?label=All')).body)).toEqual(['Charlie Task']);

  // Blank means no filter.
  for (const query of ['?label=', '?label=%20%20']) {
    const res = await apiList(page, query);
    expect(titles(res.body), query).toEqual(expect.arrayContaining(['Alpha Task', 'Bravo Task', 'Charlie Task']));
  }

  for (const query of ['?label=a&label=b', '?label[x]=y']) {
    const res = await page.request.get(`/api/tasks${query}`);
    expect(res.status(), query).toBe(400);
    expect((await res.json()).error.code, query).toBe('VALIDATION_ERROR');
  }
});

test('API: GET /api/labels returns distinct, case-folded, sorted labels (T-15)', async ({ page }) => {
  await apiCreate(page, { title: 'Alpha Task', labels: ['Zeta', 'alpha'] });
  await apiCreate(page, { title: 'Bravo Task', labels: ['ZETA', 'Beta'] });

  const res = await page.request.get('/api/labels');
  expect(res.status()).toBe(200);
  // One spelling per label (first by task id and entry order), sorted by lowercase key.
  expect((await res.json()).labels).toEqual(['alpha', 'Beta', 'Zeta']);
});