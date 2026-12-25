import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { makeTopics, makeTasks, pickTopics, dateOf, tally, validAnswer, lessonUrl, addReceipts, receiptText } from '../js/practice-model.js';
import { newAttempt, validAttempt, validSheets } from '../js/practice-store.js';
import { compareEvents } from '../js/history.js';
import { forClass, pendingForStudent, recentActivity, lockReason } from '../js/classwork.js';

const json = async name => JSON.parse(await readFile(new URL('../assets/data/' + name + '.json', import.meta.url), 'utf8'));
const seed = await json('seed');
const files = await json('investigations');
const images = await json('media-manifest');
const topics = makeTopics(files, seed.events);
const sheet = { group: '12A-T3', set: 'p4,p9', rows: [], archived: false };
const tasks = makeTasks(pickTopics(topics, sheet.set));

test('Every period has a sourced investigation and an unambiguous three-stop sequence', () => {
  assert.deepEqual(topics.map(t => t.id).sort(), seed.periods.map(p => p.id).sort());
  for (const topic of topics) {
    const media = images.items.find(image => image.id === topic.media);
    assert(media?.caption && media.source && media.license, topic.id);
    assert.equal(topic.stops.length, 3);
    assert(topic.stops.every(e => e.periodId === topic.id));
    assert(compareEvents(topic.stops[0], topic.stops[1]) < 0, topic.id);
    assert(compareEvents(topic.stops[1], topic.stops[2]) < 0, topic.id);
    assert.notEqual(topic.tasks[1].layout, '012');
    for (const item of [topic.reason, topic.evidence]) {
      assert.equal(new Set(item.options).size, 3);
      assert(item.options[item.answer] && item.why.length > 25);
    }
  }
  assert.match(dateOf(topics.find(t => t.id === 'p9').stops[0]), /Khoảng 3200 TCN/);
});

test('Shared links are portable under a subdirectory and can contain only valid distinct sets', () => {
  const url = new URL(lessonUrl(sheet.set, sheet.group), 'https://example.org/truong/index.html');
  assert.equal(url.pathname, '/truong/practice.html');
  assert.deepEqual([...url.searchParams], [['set', 'p4,p9'], ['group', '12A-T3']]);
  for (const set of [null, '', 'p42', 'p1,p1', 'p1,', 'p1,p2,p3,p4,p5,p6']) assert.deepEqual(pickTopics(topics, set), []);
});

test('Only complete permutations count; restoring a partial choice must not fabricate a score', () => {
  assert(validAnswer(tasks[1], '20', true));
  for (const invalid of ['20', '00', '002', '', 'aaa', 12, '123']) assert(!validAnswer(tasks[1], invalid));
  assert(validAttempt(tasks, { ...newAttempt(), answers: ['1'], choice: '20' }));
  assert(!validAttempt(tasks, { ...newAttempt(), checked: true }));
  assert(!validAttempt(tasks, { ...newAttempt(), answers: ['1', '021', '3'] }));
  const result = tally(tasks, ['1', '210', '0', '0', '012', '0']);
  assert.equal(result.score, 4);
  assert.deepEqual(result.bySkill, [2, 1, 1]);
  assert.deepEqual(result.missed.map(t => t.topic.id), ['p4', 'p9']);
});

test('A mixed batch of answers is atomic, identity is scoped, and pasted scores are not accepted', () => {
  const answers = ['1', '012', '0', '0', '012', '1'];
  const good = receiptText(sheet, 'HS02', answers, 'Hai ý\ntrên hai dòng');
  const second = receiptText(sheet, 'HS03', answers, '');
  const rows = addReceipts(good + '\r\n' + second, sheet, tasks);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].note, 'Hai ý\ntrên hai dòng');
  assert(validSheets(topics, [{ ...sheet, rows }]));
  assert(!validSheets(topics, [{ ...sheet, rows: [...rows, rows[0]] }]));
  for (const corrupted of ['broken', '[]', good.replace('12A-T3', '12B'), good.replace('p4,p9', 'p9,p4'), good.replace('012', '112'), good.replace('HS02', 'HS 02'), good.slice(0, -1) + ',10]', good.replace('HS02','hs02')]) {
    assert.throws(() => addReceipts(good + '\n' + corrupted, sheet, tasks), /Dòng 2/);
    assert.equal(sheet.rows.length, 0);
  }
});

test('Assignments respect class, status and the precise Vietnam deadline; graded work stays read-only', () => {
  const student = { id: 's1', className: '12a', role: 'student' };
  const task = { id: 'a1', className: '12A', status: 'published', dueDate: '2026-12-25' };
  const last = Date.parse('2026-12-25T16:59:59.999Z');
  assert(forClass(task, student));
  assert.equal(lockReason(task, null, last), '');
  assert.equal(lockReason(task, null, last + 1), 'Đã hết hạn');
  assert.equal(lockReason(task, { status: 'graded' }, last + 1), 'Đã chấm');
  assert.equal(lockReason({ ...task, dueDate: '2026-12-25T12:00:00+07:00' }, null, last), 'Đã hết hạn');
  const items = [task, { ...task, id: 'a2', className: '12B' }, { ...task, status: 'closed' }, { ...task, status: 'draft' }];
  assert.deepEqual(pendingForStudent(items, [], student, last), [task]);
  assert.deepEqual(pendingForStudent(items, [{ assignmentId: 'a1', userId: 's1', status: 'pending' }], student, last), []);
});

test('Seven calendar days use actual event times, including midnight in Vietnam', () => {
  const week = recentActivity([{updatedAt:'2026-12-24T16:59:59Z'}, {completedAt:'2026-10-01'}], [{createdAt:'2026-12-24T17:00:00Z'}, {createdAt:'2026-12-25T15:00:00Z'}], Date.parse('2026-12-25T01:00:00Z'));
  assert.deepEqual(week.map(day => day.count), [0, 0, 0, 0, 0, 1, 1]);
});
