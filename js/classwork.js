// Hạn chỉ ghi ngày được tính đến hết ngày học tại Việt Nam.
// Hạn có sẵn giờ và múi giờ được giữ đúng như trong học liệu đã nhập.
export function deadline(value) {
  const stamp = String(value || '');
  const end = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(stamp) ? stamp + 'T23:59:59.999+07:00' : stamp;
  return Number(new Date(end));
}

export function forClass(assignment, student) {
  return student?.role === 'student' && ['published', 'active', 'closed'].includes(assignment.status)
    && (!assignment.className || assignment.className.trim().toLowerCase() === (student.className || '').trim().toLowerCase());
}

export function lockReason(assignment, submission, now = Date.now()) {
  if (submission?.status === 'graded') return 'Đã chấm';
  if (['pending', 'submitted', 'completed'].includes(submission?.status)) return 'Đã nộp';
  if (!['published', 'active'].includes(assignment.status)) return 'Đã đóng';
  if (!assignment.allowLate && !(deadline(assignment.dueDate) >= now)) return 'Đã hết hạn';
  return '';
}

export function pendingForStudent(assignments, submissions, student, now = Date.now()) {
  return assignments.filter(item => {
    if (!forClass(item, student)) return false;
    const submission = submissions.find(row => row.assignmentId === item.id && row.userId === student.id && row.status !== 'archived');
    return !lockReason(item, submission, now);
  }).sort((a, b) => deadline(a.dueDate) - deadline(b.dueDate));
}

// Build seven real calendar days, not a streak inferred from the total score.
export function recentActivity(progress, quizzes, now = Date.now()) {
  const day = 86400000;
  const today = now - ((now + 7 * 3600000) % day);
  const activity = [...progress, ...quizzes].map(row => Number(new Date(row.completedAt || row.updatedAt || row.createdAt)));
  return [6, 5, 4, 3, 2, 1, 0].map(offset => {
    const start = today - offset * day;
    const count = activity.filter(time => time >= start && time < start + day && time <= now).length;
    return { start, count };
  });
}
