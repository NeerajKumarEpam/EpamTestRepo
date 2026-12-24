
import { test, expect } from '@playwright/test';

async function clearTasks(page) {
  const response = await page.request.get('/api/tasks');
  const body = await response.json();
  for (const task of body.tasks || []) {
    await page.request.delete(`/api/tasks/${task.id}`);
  }
}

async function createTask(page, { title, description = 'desc', status = 'Todo', priority, dueDate = '' }) {
  await page.getByLabel('Title', { exact: true }).fill(title);
  await page.getByLabel('Description', { exact: true }).fill(description);
  await page.getByLabel('Status', { exact: true }).selectOption({ label: status });
  if (priority) await page.getByLabel('Priority', { exact: true }).selectOption({ label: priority });
  if (dueDate) await page.getByLabel('Due date', { exact: true }).fill(dueDate);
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