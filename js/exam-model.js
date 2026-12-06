/** Pure exam rules. Browser storage is a convenience, never an official record. */
export const EXAM_STORAGE_VERSION = 1;
export const EXAM_HISTORY_LIMIT = 20;
const plain = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const identifier = value => typeof value === 'string' && /^[a-zA-Z0-9_-]{1,100}$/.test(value);
const text = value => typeof value === 'string' && value.trim().length > 0 && value.length <= 14000;

export function safeExamSource(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : '';
  } catch { return ''; }
}

export function validatePractice(practice) {
  if (!plain(practice) || !identifier(practice.id) || !text(practice.title)
    || !['official','authored'].includes(practice.kind) || !['2006','2018'].includes(practice.curriculum)
    || !Number.isInteger(practice.durationMinutes) || practice.durationMinutes < 1 || practice.durationMinutes > 180
    || !Array.isArray(practice.questions)) throw new TypeError('Thông tin đề luyện chưa hợp lệ.');
  const seen = new Set();
  let multiple = 0, groups = 0;
  for (const question of practice.questions) {
    if (!plain(question) || !identifier(question.id) || seen.has(question.id) || !text(question.prompt)) throw new TypeError('Nội dung câu hỏi chưa hợp lệ.');
    seen.add(question.id);
    if (question.type === 'mcq') {
      multiple++;
      if (!Array.isArray(question.options) || question.options.length !== 4 || !question.options.every(text)
        || !Number.isInteger(question.answer) || question.answer < 0 || question.answer > 3) throw new TypeError('Đáp án trắc nghiệm chưa hợp lệ.');
    } else if (question.type === 'true-false') {
      groups++;
      if (!Array.isArray(question.statements) || question.statements.length !== 4
        || !question.statements.every(statement => plain(statement) && text(statement.text) && typeof statement.answer === 'boolean')) throw new TypeError('Câu đúng/sai cần đủ bốn ý và đáp án.');
    } else throw new TypeError('Loại câu hỏi chưa được hỗ trợ.');
  }
  if (practice.curriculum === '2006' ? multiple !== 40 || groups !== 0 : multiple !== 24 || groups !== 4) throw new TypeError('Đề luyện chưa đủ câu theo cấu trúc đã chọn.');
  if (practice.kind === 'official' && (!plain(practice.source) || !safeExamSource(practice.source.url))) throw new TypeError('Đề chính thức cần liên kết nguồn để đối chiếu.');
  if (practice.revisionAliases !== undefined && (practice.kind !== 'official' || !Array.isArray(practice.revisionAliases) || practice.revisionAliases.length > 4
    || !practice.revisionAliases.every(alias => plain(alias) && /^[a-f0-9]{1,8}$/.test(alias.from) && /^[a-f0-9]{1,8}$/.test(alias.to)))) throw new TypeError('Thông tin chuyển đổi bản đề chưa hợp lệ.');
  return practice;
}

export function practiceRevision(practice) {
  // Bind a saved attempt to the exact questions and keys currently on the site.
  const content = JSON.stringify([practice.id,practice.curriculum,practice.durationMinutes,practice.questions]);
  let value = 2166136261;
  for (let index = 0; index < content.length; index++) value = Math.imul(value ^ content.charCodeAt(index),16777619);
  return (value >>> 0).toString(16);
}

export function createExamAttempt(practice, now = Date.now()) {
  validatePractice(practice);
  if (!Number.isSafeInteger(now) || now <= 0) throw new TypeError('Thời gian bắt đầu chưa hợp lệ.');
  return {version:EXAM_STORAGE_VERSION,practiceId:practice.id,revision:practiceRevision(practice),
    startedAt:now,deadline:now + practice.durationMinutes * 60000,submittedAt:null,reason:null,
    answers:practice.questions.map(question => question.type === 'mcq' ? null : [null,null,null,null]),
    flags:practice.questions.map(() => false)};
}

function validAnswer(question, value) {
  return question.type === 'mcq'
    ? value === null || Number.isInteger(value) && value >= 0 && value < 4
    : Array.isArray(value) && value.length === 4 && value.every(item => item === null || typeof item === 'boolean');
}

export function restoreExamAttempt(practice, saved, now = Date.now()) {
  try {
    validatePractice(practice);
    const revision = practiceRevision(practice);
    const matchesRevision = saved?.revision === revision || practice.revisionAliases?.some(alias => alias.from === saved?.revision && alias.to === revision);
    if (!plain(saved) || saved.version !== EXAM_STORAGE_VERSION || saved.practiceId !== practice.id
      || !matchesRevision || !Number.isSafeInteger(saved.startedAt) || saved.startedAt <= 0
      || saved.startedAt > now + 5000 || saved.deadline !== saved.startedAt + practice.durationMinutes * 60000
      || !Array.isArray(saved.answers) || saved.answers.length !== practice.questions.length
      || !saved.answers.every((value,index) => validAnswer(practice.questions[index],value))
      || !Array.isArray(saved.flags) || saved.flags.length !== practice.questions.length || !saved.flags.every(value => typeof value === 'boolean')
      || !(saved.submittedAt === null || Number.isSafeInteger(saved.submittedAt) && saved.submittedAt >= saved.startedAt && saved.submittedAt <= saved.deadline && saved.submittedAt <= now + 5000)
      || !(saved.submittedAt === null ? saved.reason === null : ['manual','timeout'].includes(saved.reason))) return null;
    return {version:EXAM_STORAGE_VERSION,practiceId:practice.id,revision,startedAt:saved.startedAt,
      deadline:saved.deadline,submittedAt:saved.submittedAt,reason:saved.reason,
      answers:saved.answers.map(value => Array.isArray(value) ? [...value] : value),flags:[...saved.flags]};
  } catch { return null; }
}

export function questionAnswered(question, answer) {
  return question.type === 'mcq' ? Number.isInteger(answer) && answer >= 0 && answer < 4
    : Array.isArray(answer) && answer.length === 4 && answer.every(value => typeof value === 'boolean');
}

export function countAnswered(practice, answers) {
  return practice.questions.reduce((count,question,index) => count + Number(questionAnswered(question,answers?.[index])),0);
}

export function remainingSeconds(attempt, now = Date.now()) {
  return Math.max(0,Math.ceil((attempt.deadline - now) / 1000));
}

export function finishExamAttempt(practice, attempt, reason = 'manual', now = Date.now()) {
  const checked = restoreExamAttempt(practice,attempt,now);
  if (!checked) throw new TypeError('Bài làm đã lưu không khớp đề hiện tại.');
  if (checked.submittedAt !== null) return checked;
  if (!['manual','timeout'].includes(reason)) throw new TypeError('Lý do nộp bài chưa hợp lệ.');
  checked.submittedAt = Math.max(checked.startedAt,Math.min(now,checked.deadline));
  checked.reason = now >= checked.deadline ? 'timeout' : reason;
  return checked;
}

export function scorePractice(practice, answers) {
  validatePractice(practice);
  const details = practice.questions.map((question,index) => {
    const answer = answers?.[index];
    if (!validAnswer(question,answer)) throw new TypeError('Bài làm chứa lựa chọn chưa hợp lệ.');
    if (question.type === 'mcq') {
      const correct = answer === question.answer;
      return {id:question.id,correct,answered:questionAnswered(question,answer),points:correct ? 0.25 : 0,maxPoints:0.25,correctStatements:null};
    }
    const correctStatements = question.statements.map((statement,part) => typeof answer[part] === 'boolean' && answer[part] === statement.answer);
    const count = correctStatements.filter(Boolean).length;
    return {id:question.id,correct:count === 4,answered:questionAnswered(question,answer),points:[0,0.1,0.25,0.5,1][count],maxPoints:1,correctStatements};
  });
  return {score:Math.round(details.reduce((total,item) => total + item.points,0) * 100) / 100,
    maxScore:10,correct:details.filter(item => item.correct).length,answered:details.filter(item => item.answered).length,
    total:details.length,details};
}
