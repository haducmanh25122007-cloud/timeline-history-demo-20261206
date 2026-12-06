import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {upgradeCatalog} from '../js/catalog-upgrade.js';

const current = JSON.parse(await readFile(new URL('../assets/data/seed.json', import.meta.url), 'utf8'));
// Exact previous public edition, usable without Git in an exported source zip.
const previous = JSON.parse(await readFile(new URL('./fixtures/catalog-v3.json', import.meta.url), 'utf8'));

test('old shipped data receives the expanded catalog without losing personal collections', async () => {
  const stored = structuredClone(previous);
  stored.bookmarks.push({id:'my-bookmark',userId:'student-1',eventId:'e48',personalNote:'Ghi chú của tôi'});
  stored.submissions[0].content = 'Bài viết riêng cần được bảo toàn khi cập nhật.';
  stored.users[0].name = 'Tài khoản tự chỉnh';
  const result = await upgradeCatalog(stored, current);
  assert.equal(result.events.length, current.events.length);
  assert.equal(result.periods.length, current.periods.length);
  for (const key of ['users','bookmarks','submissions','progress','quizResults']) assert.deepEqual(result[key], stored[key]);
  assert.equal(result.meta.catalogVersion, 4);
  assert.ok(result.meta.lastCatalogUpgrade.added >= 28);
  assert.deepEqual(await upgradeCatalog(result, current), result, 'upgrades are idempotent');
});

test('whole-record comparisons update untouched catalog entries and preserve edits and archives', async () => {
  const stored = structuredClone(previous);
  stored.events.find(event => event.id === 'e48').description = 'Nội dung giáo viên đã hiệu đính.';
  stored.events.find(event => event.id === 'e49').status = 'archived';
  const seed = structuredClone(current);
  seed.events.find(event => event.id === 'e85').sourceNote = 'Nguồn đã được kiểm tra lại.';
  const result = await upgradeCatalog(stored, seed);
  assert.equal(result.events.find(event => event.id === 'e48').description, 'Nội dung giáo viên đã hiệu đính.');
  assert.equal(result.events.find(event => event.id === 'e49').status, 'archived');
  assert.equal(result.events.find(event => event.id === 'e85').sourceNote, 'Nguồn đã được kiểm tra lại.');
});

test('new catalog IDs colliding with custom topics do not acquire unrelated quizzes', async () => {
  const stored = structuredClone(previous);
  stored.events.push({...stored.events[0],id:'e105',name:'Sự kiện tự tạo của giáo viên'});
  const result = await upgradeCatalog(stored, current);
  assert.equal(result.events.find(event => event.id === 'e105').name, 'Sự kiện tự tạo của giáo viên');
  assert.equal(result.quizQuestions.some(question => question.id === 'q105'), false);
  assert.equal(result.timelines.some(timeline => timeline.id === 'tl9'), false);
});

test('a non-demo imported workspace is never modified by automatic catalog migration', async () => {
  const stored = structuredClone(previous);
  stored.meta.isDemo = false;
  assert.deepEqual(await upgradeCatalog(stored, current), stored);
});
