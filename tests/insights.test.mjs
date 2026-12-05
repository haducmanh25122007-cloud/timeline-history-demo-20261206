import test from 'node:test';
import assert from 'node:assert/strict';
import { buildClassInsights, csvCell, classReportCSV, quizPercent } from '../js/insights-model.js';

const data = {
  users: [
    { id: 's1', name: 'An', role: 'student', className: '12A', status: 'active' },
    { id: 's2', name: 'Bình', role: 'student', className: '12B', status: 'active' },
    { id: 's3', name: 'Chi', role: 'student', className: '12A', status: 'active' },
    { id: 's4', name: 'Disabled', role: 'student', className: '12A', status: 'disabled' },
  ],
  periods: [{ id: 'p1', name: 'First', startYear: 1900 }, { id: 'p2', name: 'Second', startYear: 1950 }],
  events: [{ id: 'e1', periodId: 'p1', status: 'published' }, { id: 'e2', periodId: 'p2', status: 'published' }, { id: 'e3', periodId: 'p2', status: 'draft' }],
  progress: [
    { userId: 's1', eventId: 'e1', completed: true },
    { userId: 's1', eventId: 'e1', completed: true },
    { userId: 's1', eventId: 'e3', completed: true },
    { userId: 's1', eventId: 'missing', completed: true },
    { userId: 's2', eventId: 'e2', completed: true },
  ],
  quizResults: [
    { userId: 's1', periodId: 'p1', score: 1, total: 2 },
    { userId: 's1', periodId: 'p2', score: 2, total: 8 },
    { userId: 's2', periodId: 'p2', score: 10, total: 10 },
    { userId: 's1', periodId: 'p1', score: null, total: 5 },
  ],
  assignments: [{ id: 'a1', className: '12A', points: 20, dueDate: '2026-01-01', status: 'published' }, { id: 'a2', className: '12B', points: 10, dueDate: '2026-01-01', status: 'published' }],
  submissions: [{ userId: 's1', assignmentId: 'a1', status: 'graded', score: 8, submittedAt: '2025-12-29' }],
};

test('insights scope every metric to selected active students and published events', () => {
  const report = buildClassInsights(data, { className: '12A', now: Date.parse('2026-02-01') });
  assert.equal(report.students, 2);
  assert.equal(report.eventCount, 2);
  assert.equal(report.coverage, 25);
  assert.equal(report.quiz, 30);
  assert.equal(report.quizAttempts, 2);
  assert.equal(report.rows.find((row) => row.id === 's1').completed, 1);
  assert.equal(report.periods.find((row) => row.id === 'p2').coverage, 0);
  assert.equal(report.recommendation.id, 'p2');
});

test('insights normalize essay scores and distinguish missing from low results', () => {
  const report = buildClassInsights(data, { className: '12A', now: Date.parse('2025-01-01') });
  const an = report.rows.find((row) => row.id === 's1');
  const chi = report.rows.find((row) => row.id === 's3');
  assert.equal(an.essayAverage, 4);
  assert.equal(an.state, 'support');
  assert.equal(chi.quiz, null);
  assert.equal(chi.essayAverage, null);
  assert.equal(chi.state, 'no-data');
  assert.equal(report.noData, 1);
});

test('insights overdue work respects class, due date and actual sent status', () => {
  const report = buildClassInsights(data, { className: '12A', now: Date.parse('2026-02-01') });
  assert.equal(report.rows.find((row) => row.id === 's1').overdue, 0);
  const chi = report.rows.find((row) => row.id === 's3');
  assert.equal(chi.overdue, 1);
  assert.equal(chi.state, 'support');
  assert.equal(chi.quiz, null);
  assert.equal(report.noData, 1, 'overdue work does not invent learning activity');
});

test('insights quiz percentages use total question counts and reject invalid scores', () => {
  assert.equal(quizPercent([{ score: 1, total: 2 }, { score: 2, total: 8 }]), 30);
  assert.equal(quizPercent([{ score: null, total: 2 }, { score: 2, total: 0 }, { score: 7, total: 2 }]), null);
  assert.equal(quizPercent([{ score: 0, total: 2 }]), 0);
});

test('insights empty class has no fabricated zeros or recommendation', () => {
  const report = buildClassInsights(data, { className: 'missing' });
  assert.equal(report.students, 0);
  assert.equal(report.coverage, null);
  assert.equal(report.quiz, null);
  assert.equal(report.recommendation, null);
});

test('insights CSV protects formulas and preserves commas, quotes and newlines', () => {
  assert.equal(csvCell(' =SUM(A1:A2)'), '"\' =SUM(A1:A2)"');
  assert.equal(csvCell('An, "Bình"\nChi'), '"An, ""Bình""\nChi"');
  assert.equal(csvCell('@danger'), '"\'@danger"');
  const report = buildClassInsights(data, { className: '12A' });
  const csv = classReportCSV(report);
  assert.ok(csv.startsWith('\uFEFF'));
  assert.ok(csv.includes('"An"'));
  assert.ok(!csv.includes('"Bình"'));
  assert.ok(csv.includes('""'));
});
