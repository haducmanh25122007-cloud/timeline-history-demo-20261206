import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const seed = JSON.parse(await readFile(new URL('../assets/data/seed.json', import.meta.url), 'utf8'));
let instance = 0;

async function repository(store = new Map()) {
  globalThis.localStorage = {
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => store.set(key, value),
    removeItem: (key) => store.delete(key),
  };
  globalThis.fetch = async () => ({
    ok: true,
    json: async () => structuredClone(seed),
  });
  const url = new URL('./support/mock-repository.mjs', import.meta.url);
  url.searchParams.set('testInstance', String(++instance));
  const { api } = await import(url.href);
  await api.init();
  return { api, store };
}

test('seed has complete collections, unique IDs, timestamps, valid references and answer keys', async () => {
  const { api } = await repository();
  await api.importData(seed);
  const database = await api.exportData();
  const has = (collection, id) => database[collection].some((record) => record.id === id);
  assert.equal(database.events.length, 132);
  assert.equal(database.periods.length, 13);
  assert.equal(database.events.filter(event => event.periodId === 'p8').length, 20);
  assert.equal(database.quizQuestions.length, 132);
  assert.equal(database.meta.isDemo, true);
  for (const collection of api.collections) {
    assert.ok(database[collection].length >= 5, collection);
    const ids = database[collection].map((record) => record.id);
    assert.equal(new Set(ids).size, ids.length, `${collection}: unique IDs`);
    for (const record of database[collection]) {
      assert.equal(typeof record.id, 'string');
      assert.ok(!Number.isNaN(Date.parse(record.createdAt)));
      assert.ok(!Number.isNaN(Date.parse(record.updatedAt)));
    }
  }
  for (const event of database.events) {
    assert.ok(has('periods', event.periodId));
    const period = database.periods.find((item) => item.id === event.periodId);
    assert.ok(event.year >= period.startYear && event.year <= period.endYear);
    assert.match(event.source, /^https:\/\//);
  }
  for (const timeline of database.timelines) {
    assert.ok(has('periods', timeline.periodId));
    assert.ok(timeline.eventIds.every((id) => has('events', id)));
  }
  for (const link of database.causalityLinks) {
    assert.ok(has('events', link.fromEventId));
    assert.ok(has('events', link.toEventId));
    assert.notEqual(link.fromEventId, link.toEventId);
  }
  for (const question of database.quizQuestions) {
    assert.ok(has('events', question.eventId));
    assert.ok(has('periods', question.periodId));
    assert.equal(new Set(question.options).size, question.options.length);
    assert.ok(question.options[question.correctIndex]);
    assert.ok(question.explanation.length > 20);
  }
  for (const submission of database.submissions) {
    assert.ok(has('users', submission.userId));
    assert.ok(has('assignments', submission.assignmentId));
  }
  for (const collection of ['quizResults', 'progress', 'bookmarks', 'notifications']) {
    for (const record of database[collection]) assert.ok(has('users', record.userId));
  }
});

test('demo sign in, sign out, disabled accounts, and session persistence', async () => {
  const { api, store } = await repository();
  assert.equal(api.currentUser(), null);
  assert.equal(api.setUser('student-1').role, 'student');
  assert.equal(api.currentUser().id, 'student-1');
  const reloaded = (await repository(store)).api;
  assert.equal(reloaded.currentUser().id, 'student-1');
  await reloaded.update('users', 'student-1', { status: 'disabled' });
  assert.equal(reloaded.currentUser(), null);
  assert.throws(() => reloaded.setUser('student-1'), /không khả dụng/);
  assert.equal(reloaded.setUser('teacher-1').role, 'teacher');
  reloaded.logout();
  assert.equal(reloaded.currentUser(), null);
});

test('search is accent insensitive; filtering and sorting preserve the source', async () => {
  const { api } = await repository();
  const results = await api.list('events', { search: 'dien bien phu' });
  assert.ok(results.length >= 3);
  assert.ok(results.some((event) => event.id === 'e59'));
  const period = await api.list('events', { periodId: 'p4', sortBy: 'year', order: 'desc' });
  assert.equal(period.length, 12);
  assert.ok(period.every((event) => event.periodId === 'p4'));
  assert.equal(period[0].year, 1945);
  assert.equal((await api.get('events', 'e1')).year, 938);
  assert.equal(await api.get('events', 'missing'), null);
});

test('create, update and archive are persisted without hard deleting records', async () => {
  const { api, store } = await repository();
  const created = await api.create('events', {
    name: 'Sự kiện kiểm tra CRUD',
    periodId: 'p4',
    year: 1945,
    description: 'Nội dung kiểm tra tạm trong bộ nhớ của bài kiểm thử.',
  });
  assert.ok(created.id);
  const updated = await api.update('events', created.id, { name: 'Đã cập nhật', id: 'cannot-change' });
  assert.equal(updated.id, created.id);
  assert.equal(updated.createdAt, created.createdAt);
  const reloaded = (await repository(store)).api;
  assert.equal((await reloaded.get('events', created.id)).name, 'Đã cập nhật');
  await reloaded.archive('events', created.id);
  assert.equal((await reloaded.list('events')).length, seed.events.length);
  const archived = await reloaded.list('events', { status: 'archived' });
  assert.equal(archived.length, 1);
  assert.equal(archived[0].id, created.id);
  assert.equal((await reloaded.get('events', created.id)).status, 'archived');
});

test('returned objects and exported data cannot mutate repository state', async () => {
  const { api } = await repository();
  const event = await api.get('events', 'e1');
  event.name = 'UNSAVED';
  event.people.push('UNSAVED');
  const exported = await api.exportData();
  exported.events[0].name = 'UNSAVED';
  const reread = await api.get('events', 'e1');
  assert.equal(reread.name, 'Chiến thắng Bạch Đằng');
  assert.ok(!reread.people.includes('UNSAVED'));
  api.setUser('student-1');
  const user = api.currentUser();
  user.role = 'admin';
  assert.equal(api.currentUser().role, 'student');
});

test('validation rejects invalid fields, missing references and self-referential links', async () => {
  const { api } = await repository();
  await assert.rejects(api.create('events', { name: '', periodId: 'p4', year: 1945, description: 'Text' }));
  await assert.rejects(api.create('events', { name: 'Test', periodId: 'missing', year: 1945, description: 'Text' }));
  await assert.rejects(api.create('periods', { name: 'Bad range', startYear: 2000, endYear: 1900 }));
  await assert.rejects(api.create('users', { name: 'Test', email: 'not-an-email', role: 'student' }));
  await assert.rejects(api.create('users', { name: 'Test', email: 'student@device.invalid', role: 'student' }));
  await assert.rejects(api.create('causalityLinks', { fromEventId: 'e1', toEventId: 'e1', label: 'Invalid' }));
  await assert.rejects(api.create('quizQuestions', { prompt: 'Invalid key', options: ['a', 'b'], correctIndex: 8 }));
  await assert.rejects(api.update('events', 'missing', { name: 'Test' }));
  await assert.rejects(api.list('__proto__'));
  assert.equal((await api.list('events')).length, seed.events.length);
});

test('invalid imports leave the database unchanged and valid imports persist', async () => {
  const { api, store } = await repository();
  await assert.rejects(api.importData('{broken JSON'));
  const bad = await api.exportData();
  bad.timelines[0].eventIds = ['missing'];
  await assert.rejects(api.importData(bad));
  assert.equal((await api.get('events', 'e1')).name, 'Chiến thắng Bạch Đằng');
  const duplicate = await api.exportData();
  duplicate.events.push(duplicate.events[0]);
  await assert.rejects(api.importData(duplicate));
  const good = await api.exportData();
  good.events[0].name = 'Nhãn được nhập trong bài kiểm thử';
  await api.importData(JSON.stringify(good));
  const reloaded = (await repository(store)).api;
  assert.equal((await reloaded.get('events', 'e1')).name, good.events[0].name);
});

test('empty/error/loading modes are reversible and reset restores seed data', async () => {
  const { api } = await repository();
  const notices = [];
  const unsubscribe = api.subscribe((detail) => notices.push(detail.type));
  api.stateMode('empty');
  assert.deepEqual(await api.list('events'), []);
  assert.equal(await api.get('events', 'e1'), null);
  api.stateMode('error');
  await assert.rejects(api.list('events'), { code: 'MOCK_NETWORK_ERROR' });
  api.stateMode('loading');
  assert.equal((await api.get('events', 'e1')).id, 'e1');
  api.stateMode('normal');
  await api.update('events', 'e1', { name: 'Changed for reset check' });
  await api.reset();
  assert.equal((await api.get('events', 'e1')).name, 'Chiến thắng Bạch Đằng');
  assert.equal(api.getMode(), 'normal');
  assert.ok(notices.includes('mode'));
  assert.ok(notices.includes('update'));
  assert.ok(notices.includes('reset'));
  unsubscribe();
});
