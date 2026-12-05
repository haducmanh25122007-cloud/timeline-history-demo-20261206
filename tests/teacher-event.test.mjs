import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { renderTeacher, validateEventDate } from '../js/teacher.js';
import * as ui from '../js/ui.js';

const seed = JSON.parse(await readFile(new URL('../assets/data/seed.json', import.meta.url), 'utf8'));

test('historical event editor preserves full and partial dates without inventing precision', () => {
  assert.equal(validateEventDate('19/08/1945', 1945), '19/08/1945');
  assert.equal(validateEventDate('08/1945', 1945), '08/1945');
  assert.equal(validateEventDate('1945', 1945), '1945');
  assert.equal(validateEventDate('  8/1945  ', 1945), '8/1945');
  assert.equal(validateEventDate('1945-08-19', 1945), '1945-08-19');
  assert.equal(validateEventDate('', 1945), '');
  assert.equal(validateEventDate(null, 1945), '');
});

test('event editor rejects nonexistent calendar dates, invalid formats and a mismatched year', () => {
  for (const value of ['31/04/1945', '29/02/1900', '00/08/1945', '19/13/1945', '13/1945', 'không rõ', '1945-08-19Tbad']) {
    assert.throws(() => validateEventDate(value, 1945), /Mốc lịch chưa hợp lệ/);
  }
  assert.equal(validateEventDate('29/02/2000', 2000), '29/02/2000');
  assert.throws(() => validateEventDate('19/08/1945', 1946), /phải trùng/);
  assert.throws(() => validateEventDate('08/1945', 1946), /phải trùng/);
  assert.throws(() => validateEventDate('1945', 1946), /phải trùng/);
});

test('every seeded historical date survives a name-only editor round trip', () => {
  for (const event of seed.events) {
    assert.equal(validateEventDate(event.date, event.year), String(event.date ?? '').trim(), event.id);
  }
});

test('teacher event list renders every active seed event rather than silently truncating at 80', async () => {
  const active = seed.events.filter((event) => event.status !== 'archived');
  const inert = { addEventListener() {} };
  const root = { innerHTML: '', querySelector: () => inert, querySelectorAll: () => [] };
  const api = {
    list: async (collection) => structuredClone(seed[collection]),
    currentUser: () => seed.users.find((user) => user.id === 'teacher-1'),
  };
  await renderTeacher('teacher-event-manage', { root, api, ui, navigate() {} });
  assert.equal((root.innerHTML.match(/data-edit-event="/g) || []).length, active.length);
  assert.equal((root.innerHTML.match(/data-archive-event="/g) || []).length, active.length);
  assert.ok(active.length > 80, 'regression fixture must contain more than 80 events');
});
