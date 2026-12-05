/** Pure calculations for the demonstration class report. No inferred trends. */
const alive = (item) => item && !['archived', 'disabled', 'inactive', 'draft', 'cancelled'].includes(item.status);
const round = (value) => Math.round(value * 10) / 10;
const finite = (value) => value !== null && value !== '' && Number.isFinite(Number(value));

export function validQuiz(result) {
  return alive(result) && finite(result.score) && finite(result.total)
    && Number(result.total) > 0 && Number(result.score) >= 0
    && Number(result.score) <= Number(result.total);
}

export function quizPercent(results) {
  const valid = results.filter(validQuiz);
  const total = valid.reduce((sum, item) => sum + Number(item.total), 0);
  return total ? round(100 * valid.reduce((sum, item) => sum + Number(item.score), 0) / total) : null;
}

export function buildClassInsights(data, { className = null, now = Date.now() } = {}) {
  const users = (data.users || []).filter((item) => alive(item) && item.role === 'student');
  const classes = [...new Set(users.map((item) => item.className || ''))].sort((a, b) => a.localeCompare(b, 'vi'));
  const students = users.filter((item) => className === null || (item.className || '') === className);
  const periods = (data.periods || []).filter(alive).sort((a, b) => Number(a.startYear) - Number(b.startYear));
  const periodIds = new Set(periods.map((item) => item.id));
  const events = (data.events || []).filter((item) => alive(item) && periodIds.has(item.periodId));
  const eventIds = new Set(events.map((item) => item.id));
  const assignments = (data.assignments || []).filter(alive);
  const assignmentMap = new Map(assignments.map((item) => [item.id, item]));
  const clock = now instanceof Date ? now.getTime() : Number(now);

  const rows = students.map((student) => {
    const progress = (data.progress || []).filter((item) => alive(item) && item.userId === student.id && item.completed && eventIds.has(item.eventId));
    const completed = new Set(progress.map((item) => item.eventId));
    const quizzes = (data.quizResults || []).filter((item) => item.userId === student.id && validQuiz(item));
    const assigned = assignments.filter((item) => !item.className || item.className === student.className);
    const assignedIds = new Set(assigned.map((item) => item.id));
    const submissions = (data.submissions || []).filter((item) => alive(item) && item.userId === student.id && assignedIds.has(item.assignmentId));
    const sent = submissions.filter((item) => ['submitted', 'pending', 'graded', 'completed'].includes(item.status));
    const sentIds = new Set(sent.map((item) => item.assignmentId));
    const overdue = assigned.filter((item) => Number.isFinite(Date.parse(item.dueDate)) && Date.parse(item.dueDate) < clock && !sentIds.has(item.id)).length;
    const graded = sent.filter((item) => {
      const points = Number(assignmentMap.get(item.assignmentId)?.points);
      return item.status === 'graded' && finite(item.score) && points > 0 && Number(item.score) >= 0 && Number(item.score) <= points;
    });
    const essayAverage = graded.length ? round(graded.reduce((sum, item) => sum + 10 * Number(item.score) / Number(assignmentMap.get(item.assignmentId).points), 0) / graded.length) : null;
    const quiz = quizPercent(quizzes);
    const reasons = [];
    if (quiz !== null && quiz < 60) reasons.push(`Quiz ${quiz}% < 60%`);
    if (essayAverage !== null && essayAverage < 5) reasons.push(`Tự luận ${essayAverage}/10 < 5`);
    if (overdue) reasons.push(`${overdue} bài đã quá hạn chưa gửi`);
    const hasActivity = completed.size > 0 || quizzes.length > 0 || sent.length > 0;
    const state = reasons.length ? 'support' : hasActivity ? 'active' : 'no-data';
    const timestamps = [...progress.map((item) => item.completedAt), ...quizzes.map((item) => item.completedAt), ...sent.map((item) => item.submittedAt)]
      .map((value) => Date.parse(value)).filter(Number.isFinite);
    return {
      id: student.id, name: student.name, className: student.className || '',
      completed: completed.size, eventCount: events.length,
      coverage: events.length ? round(100 * completed.size / events.length) : null,
      quiz, quizAttempts: quizzes.length, essayAverage, gradedCount: graded.length,
      submittedCount: sentIds.size, overdue, state, reasons, hasActivity,
      lastActivity: timestamps.length ? new Date(Math.max(...timestamps)).toISOString() : null,
      periods: periods.map((period) => {
        const periodEvents = events.filter((item) => item.periodId === period.id);
        const count = periodEvents.filter((item) => completed.has(item.id)).length;
        const periodQuizzes = quizzes.filter((item) => item.periodId === period.id);
        return { id: period.id, completed: count, eventCount: periodEvents.length, quiz: quizPercent(periodQuizzes), quizAttempts: periodQuizzes.length };
      }),
    };
  }).sort((a, b) => a.name.localeCompare(b.name, 'vi'));

  const selectedIds = new Set(rows.map((item) => item.id));
  const quizzes = (data.quizResults || []).filter((item) => selectedIds.has(item.userId) && validQuiz(item));
  const periodRows = periods.map((period) => {
    const total = events.filter((item) => item.periodId === period.id).length;
    const completed = rows.reduce((sum, row) => sum + (row.periods.find((item) => item.id === period.id)?.completed || 0), 0);
    const denominator = rows.length * total;
    const periodQuizzes = quizzes.filter((item) => item.periodId === period.id);
    return {
      id: period.id, name: period.name, startYear: period.startYear, endYear: period.endYear,
      eventCount: total, completed, denominator,
      coverage: denominator ? round(100 * completed / denominator) : null,
      quiz: quizPercent(periodQuizzes), quizAttempts: periodQuizzes.length,
    };
  });
  const attemptedPeriods = periodRows.filter((item) => item.quiz !== null);
  const recommendation = attemptedPeriods.length
    ? [...attemptedPeriods].sort((a, b) => a.quiz - b.quiz || a.startYear - b.startYear)[0]
    : [...periodRows].filter((item) => item.coverage !== null).sort((a, b) => a.coverage - b.coverage || a.startYear - b.startYear)[0] || null;
  const denominator = rows.length * events.length;
  return {
    classes, rows, periods: periodRows, recommendation,
    students: rows.length, eventCount: events.length,
    coverage: denominator ? round(100 * rows.reduce((sum, row) => sum + row.completed, 0) / denominator) : null,
    quiz: quizPercent(quizzes), quizAttempts: quizzes.length,
    support: rows.filter((item) => item.state === 'support').length,
    noData: rows.filter((item) => !item.hasActivity).length,
  };
}

/** Escape quotes/newlines and neutralize spreadsheet formula prefixes. */
export function csvCell(value) {
  let text = String(value ?? '');
  if (/^[\s\uFEFF]*[=+@-]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

export function classReportCSV(report) {
  const labels = { support: 'Cần trao đổi', active: 'Đã có hoạt động', 'no-data': 'Chưa có hoạt động' };
  const records = [
    ['Họ tên', 'Lớp', 'Sự kiện đã học', 'Tổng sự kiện', 'Độ phủ học liệu (%)', 'Quiz đúng (%)', 'Lượt quiz', 'Tự luận /10', 'Bài đã chấm', 'Bài quá hạn chưa gửi', 'Ghi nhận', 'Căn cứ', 'Hoạt động gần nhất (UTC)'],
    ...report.rows.map((row) => [row.name, row.className || 'Chưa gán lớp', row.completed, row.eventCount, row.coverage, row.quiz, row.quizAttempts, row.essayAverage, row.gradedCount, row.overdue, labels[row.state], row.reasons.join('; '), row.lastActivity]),
  ];
  return '\uFEFF' + records.map((row) => row.map(csvCell).join(',')).join('\r\n');
}
