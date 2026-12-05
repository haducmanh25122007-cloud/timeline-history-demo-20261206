import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { exhibitionEvents, displayDate, constellation, comparePair, safeSource } from '../js/museum-model.js';

test('exhibition excludes unpublished events and preserves chronological order', () => {
  assert.deepEqual(exhibitionEvents([
    { id: 'later', periodId: 'p', year: 1945, date: '02/09/1945', status: 'published' },
    { id: 'draft', periodId: 'p', year: 1900, status: 'draft' },
    { id: 'earlier', periodId: 'p', year: 1945, date: '19/08/1945' },
    { id: 'other', periodId: 'q', year: 1900 },
  ], 'p').map((item) => item.id), ['earlier', 'later']);
});

test('dates keep known precision without inventing day or month', () => {
  assert.equal(displayDate({ year: 1945, date: '1945' }), '1945');
  assert.equal(displayDate({ year: 1945, date: '08/1945' }), '08.1945');
  assert.equal(displayDate({ year: 1945, date: '02/09/1945' }), '02.09.1945');
  assert.equal(displayDate({ year: -111, date: '-111' }), '111 TCN');
});

test('constellation is bounded, deterministic and uses only existing valid links', async () => {
  const db = JSON.parse(await readFile(new URL('../assets/data/seed.json', import.meta.url), 'utf8'));
  const events = exhibitionEvents(db.events);
  const graph = constellation(events, [...db.causalityLinks, { id: 'invalid', fromEventId: 'missing', toEventId: 'e1' }], 'e43', 12);
  assert.equal(graph.nodes.length, 12);
  assert.equal(graph.nodes[0].id, 'e43');
  assert.equal(graph.truncated, true);
  assert.deepEqual(graph, constellation(events, db.causalityLinks, 'e43', 12));
  const ids = new Set(graph.nodes.map((item) => item.id));
  assert.equal(ids.size, graph.nodes.length);
  for (const edge of graph.links) {
    assert.ok(db.causalityLinks.some((item) => item.id === edge.id));
    assert.ok(ids.has(edge.fromEventId) && ids.has(edge.toEventId));
  }
  assert.deepEqual(constellation([], [], 'missing'), { nodes: [], links: [], truncated: false });
});

test('pair comparison avoids inferring causation and handles calendar-year gaps', () => {
  const left = { id: 'a', year: -1, people: ['A', 'A', 'B'] };
  const right = { id: 'b', year: 1, people: ['A'] };
  const pair = comparePair(left, right);
  assert.equal(pair.gap, 1);
  assert.deepEqual(pair.sharedPeople, ['A']);
  assert.deepEqual(pair.links, []);
  assert.equal(comparePair(left, left).valid, false);
  assert.equal(comparePair(left, { id: 'b', year: null }).gap, null);
});

test('source links reject active protocols and malformed URLs', () => {
  assert.equal(safeSource('javascript:alert(1)'), '');
  assert.equal(safeSource('data:text/html,hi'), '');
  assert.equal(safeSource('./relative'), '');
  assert.equal(safeSource('https://example.com/archive'), 'https://example.com/archive');
});
