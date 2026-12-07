import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
  exhibitionEvents,
  resolveExhibitionSelection,
  displayDate,
  constellation,
  comparePair,
  safeSource,
} from '../js/museum-model.js';

test('exhibition excludes unpublished events and preserves chronological order', () => {
  assert.deepEqual(
    exhibitionEvents(
      [
        { id: 'later', periodId: 'p', year: 1945, date: '02/09/1945', status: 'published' },
        { id: 'draft', periodId: 'p', year: 1900, status: 'draft' },
        { id: 'earlier', periodId: 'p', year: 1945, date: '19/08/1945' },
        { id: 'other', periodId: 'q', year: 1900 },
      ],
      'p',
    ).map((item) => item.id),
    ['earlier', 'later'],
  );
});

test('dates keep known precision without inventing day or month', () => {
  assert.equal(displayDate({ year: 1945, date: '1945' }), '1945');
  assert.equal(displayDate({ year: 1945, date: '08/1945' }), '08.1945');
  assert.equal(displayDate({ year: 1945, date: '02/09/1945' }), '02.09.1945');
  assert.equal(displayDate({ year: -111, date: '-111' }), '111 TCN');
});

const selectionEvents = [
  { id: 'early', periodId: 'p1', year: 1900 },
  { id: 'first', periodId: 'p4', year: 1945 },
  { id: 'later', periodId: 'p4', year: 1954 },
];
const selectionPeriods = [{ id: 'p1' }, { id: 'p4' }, { id: 'empty' }];

test('exhibition selection gives URL choices priority over saved state', () => {
  const selected = resolveExhibitionSelection(selectionEvents, selectionPeriods, {
    eventId: 'later',
    storedPeriodId: 'p1',
    storedEventId: 'early',
  });
  assert.equal(selected.period, 'p4');
  assert.equal(selected.selectedId, 'later');
  assert.deepEqual(
    selected.filtered.map((event) => event.id),
    ['first', 'later'],
  );

  const explicitPeriod = resolveExhibitionSelection(selectionEvents, selectionPeriods, {
    periodId: 'p1',
    eventId: 'later',
    storedEventId: 'first',
  });
  assert.equal(explicitPeriod.period, 'p1');
  assert.equal(explicitPeriod.selectedId, 'early');
});

test('exhibition selection preserves all-periods links and saved selections', () => {
  for (const periodId of ['all', '']) {
    const selected = resolveExhibitionSelection(selectionEvents, selectionPeriods, {
      periodId,
      storedPeriodId: 'p4',
      storedEventId: 'early',
    });
    assert.equal(selected.period, '');
    assert.equal(selected.selectedId, 'early');
    assert.equal(selected.filtered.length, 3);
  }

  const saved = resolveExhibitionSelection(selectionEvents, selectionPeriods, {
    storedPeriodId: 'p4',
    storedEventId: 'later',
  });
  assert.equal(saved.selectedId, 'later');
});

test('exhibition selection handles missing and empty periods without losing events', () => {
  const fallback = resolveExhibitionSelection(selectionEvents, selectionPeriods, {
    periodId: 'missing',
    eventId: 'missing',
    storedEventId: 'missing',
  });
  assert.equal(fallback.period, 'p4');
  assert.equal(fallback.selectedId, 'first');

  const emptyPeriod = resolveExhibitionSelection(selectionEvents, selectionPeriods, {
    periodId: 'empty',
  });
  assert.equal(emptyPeriod.period, '');
  assert.equal(emptyPeriod.selectedId, 'early');
  assert.deepEqual(emptyPeriod.filtered, selectionEvents);

  assert.equal(resolveExhibitionSelection(selectionEvents, [{ id: 'p1' }]).period, 'p1');
  assert.equal(resolveExhibitionSelection(selectionEvents, []).period, '');
  assert.deepEqual(resolveExhibitionSelection([], selectionPeriods), {
    period: '',
    filtered: [],
    selectedId: undefined,
  });
});

test('constellation is bounded, deterministic and uses only existing valid links', async () => {
  const db = JSON.parse(
    await readFile(new URL('../assets/data/seed.json', import.meta.url), 'utf8'),
  );
  const events = exhibitionEvents(db.events);
  const graph = constellation(
    events,
    [...db.causalityLinks, { id: 'invalid', fromEventId: 'missing', toEventId: 'e1' }],
    'e43',
    12,
  );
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
