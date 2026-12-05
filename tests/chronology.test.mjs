import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { parseHistoricalDate, compareEvents } from '../js/history.js';

test('calendar parser recognizes Vietnamese and ISO full dates without locale guessing', () => {
  assert.deepEqual(parseHistoricalDate('02/09/1945'), {
    year: 1945, month: 9, day: 2, precision: 'day', valid: true,
  });
  assert.deepEqual(parseHistoricalDate('1945-09-02'), parseHistoricalDate('02/09/1945'));
  assert.deepEqual(parseHistoricalDate('27.09.1940'), {
    year: 1940, month: 9, day: 27, precision: 'day', valid: true,
  });
});

test('partial dates preserve uncertainty and malformed calendar dates use only the evidenced year', () => {
  assert.deepEqual(parseHistoricalDate('1945'), {
    year: 1945, month: null, day: null, precision: 'year', valid: true,
  });
  assert.deepEqual(parseHistoricalDate('08/1945'), {
    year: 1945, month: 8, day: null, precision: 'month', valid: true,
  });
  assert.deepEqual(parseHistoricalDate('31/02/1945', 1945), {
    year: 1945, month: null, day: null, precision: 'year', valid: false,
  });
  assert.equal(parseHistoricalDate('29/02/1944').valid, true);
  assert.equal(parseHistoricalDate('29/02/1900').valid, false);
});

test('same-year Vietnamese dates sort by month/day rather than the first date digits', () => {
  const events = [
    { name: 'Tuyên ngôn Độc lập', year: 1945, date: '02/09/1945' },
    { name: 'Giành chính quyền ở Huế', year: 1945, date: '23/08/1945' },
    { name: 'Nhật đảo chính Pháp', year: 1945, date: '09/03/1945' },
    { name: 'Giành chính quyền ở Hà Nội', year: 1945, date: '19/08/1945' },
    { name: 'Khởi nghĩa Nam Kỳ', year: 1940, date: '23/11/1940' },
    { name: 'Khởi nghĩa Bắc Sơn', year: 1940, date: '27/09/1940' },
  ];
  assert.deepEqual(events.sort(compareEvents).map((event) => event.name), [
    'Khởi nghĩa Bắc Sơn',
    'Khởi nghĩa Nam Kỳ',
    'Nhật đảo chính Pháp',
    'Giành chính quyền ở Hà Nội',
    'Giành chính quyền ở Huế',
    'Tuyên ngôn Độc lập',
  ]);
});

test('year-only events stay stable after dated events in that year', () => {
  const records = [
    { name: 'Z record', year: 1945, date: '1945' },
    { name: 'A record', year: 1945 },
    { name: 'Dated record', year: 1945, date: '1945-12-31' },
  ];
  assert.deepEqual(records.sort(compareEvents).map((event) => event.name), [
    'Dated record', 'Z record', 'A record',
  ]);
});

test('declared year remains authoritative when a date string disagrees with it', () => {
  const records = [
    { name: 'Conflicting date', year: 1945, date: '01/01/1940' },
    { name: 'Known date', year: 1945, date: '31/12/1945' },
  ];
  assert.equal(records.sort(compareEvents)[0].name, 'Known date');
});

test('actual seed sequence places March and August 1945 before independence declaration', async () => {
  const seed = JSON.parse(await readFile(new URL('../assets/data/seed.json', import.meta.url), 'utf8'));
  const names = seed.events.filter((event) => event.year === 1945).sort(compareEvents).map((event) => event.name);
  assert.ok(names.indexOf('Nhật đảo chính Pháp ở Đông Dương') < names.indexOf('Giành chính quyền ở Hà Nội'));
  assert.ok(names.indexOf('Giành chính quyền ở Hà Nội') < names.indexOf('Giành chính quyền ở Huế'));
  assert.ok(names.indexOf('Giành chính quyền ở Huế') < names.indexOf('Tuyên ngôn Độc lập'));
});
