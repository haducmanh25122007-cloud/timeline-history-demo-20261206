import test from 'node:test';
import assert from 'node:assert/strict';
import { learningBrief } from '../js/learning-helper.js';

test('reading aid reports missing context and rejects non-HTTP reference protocols', () => {
  const brief = learningBrief({ id: 'a', name: 'A', year: 1945, source: 'javascript:alert(1)' });
  assert.match(brief.context, /chưa có/);
  assert.equal(brief.source, null);
  assert.deepEqual(brief.connections, []);
  assert.match(brief.answer, /1945/);
});

test('reading connections use only published existing endpoints and preserve direction', () => {
  const a = { id: 'a', name: 'A', date: '02/09/1945' };
  const b = { id: 'b', name: 'B', status: 'published' };
  const c = { id: 'c', name: 'C', status: 'draft' };
  const links = [
    { fromEventId: 'b', toEventId: 'a', label: 'incoming', status: 'active' },
    { fromEventId: 'a', toEventId: 'b', label: 'outgoing', status: 'active' },
    { fromEventId: 'a', toEventId: 'c', status: 'active' },
    { fromEventId: 'a', toEventId: 'missing', status: 'active' },
    { fromEventId: 'a', toEventId: 'b', status: 'archived' },
  ];
  const brief = learningBrief(a, [a, b, c], links);
  assert.deepEqual(brief.connections.map(x => x.link.label), ['incoming', 'outgoing']);
  assert.match(brief.connections[0].direction, /Trước/);
  assert.match(brief.connections[1].direction, /Tiếp nối/);
  assert.match(brief.question, /A/);
  assert.equal(brief.summary[1], '02/09/1945');
});
