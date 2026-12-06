import test from 'node:test';
import assert from 'node:assert/strict';
import {validatePractice, safeExamSource, createExamAttempt, restoreExamAttempt, finishExamAttempt,
  scorePractice, remainingSeconds, countAnswered, questionAnswered, practiceRevision} from '../js/exam-model.js';

const now = 1800000000000;
function fixture(curriculum = '2018') {
  const multiple = Array.from({length:curriculum === '2006' ? 40 : 24},(_,index) => ({
    id:`q-${index+1}`,type:'mcq',prompt:`Câu hỏi thử nghiệm ${index+1}?`,options:['A','B','C','D'],answer:index%4,
  }));
  const groups = curriculum === '2018' ? Array.from({length:4},(_,index) => ({
    id:`tf-${index+1}`,type:'true-false',prompt:`Đối chiếu tư liệu ${index+1}`,
    statements:[true,false,true,false].map((answer,part) => ({text:`Ý ${part+1}`,answer})),
  })) : [];
  return {id:`fixture-${curriculum}`,title:'Đề kiểm thử',kind:'authored',curriculum,durationMinutes:50,questions:[...multiple,...groups]};
}
const correctAnswers = practice => practice.questions.map(question => question.type === 'mcq' ? question.answer : question.statements.map(item => item.answer));

test('both full exam structures produce exactly ten points and 0.25 per MCQ',() => {
  for (const curriculum of ['2006','2018']) {
    const practice = fixture(curriculum);
    const result = scorePractice(practice,correctAnswers(practice));
    assert.equal(result.score,10);
    assert.equal(result.maxScore,10);
    assert.equal(result.correct,practice.questions.length);
    assert.equal(result.answered,practice.questions.length);
    assert.equal(result.details[0].points,0.25);
  }
});

test('2018 true-false groups use the nonlinear official scale, not equal statement weights',() => {
  const practice = fixture();
  const answers = correctAnswers(practice);
  for (let group = 0; group < 4; group++) answers[24+group] = answers[24+group].map((value,index) => index <= group ? value : !value);
  const result = scorePractice(practice,answers);
  assert.deepEqual(result.details.slice(24).map(item => item.points),[0.1,0.25,0.5,1]);
  assert.equal(result.score,7.85);
  assert.equal(result.correct,25);
});

test('an unanswered false statement earns nothing; partial groups keep the points for explicitly correct selections',() => {
  const practice = fixture();
  const attempt = createExamAttempt(practice,now);
  assert.equal(scorePractice(practice,attempt.answers).score,0);
  attempt.answers[24] = [null,false,null,null];
  assert.equal(scorePractice(practice,attempt.answers).score,0.1);
  assert.equal(countAnswered(practice,attempt.answers),0);
  assert.equal(questionAnswered(practice.questions[24],attempt.answers[24]),false);
  attempt.answers[0] = 0;
  assert.equal(countAnswered(practice,attempt.answers),1);
  assert.equal(scorePractice(practice,attempt.answers).score,0.35);
});

test('legacy forty-question practice does not penalize incorrect or empty choices',() => {
  const practice = fixture('2006');
  const answers = Array(40).fill(null);
  answers[0] = 0;
  answers[1] = 0;
  const result = scorePractice(practice,answers);
  assert.equal(result.score,0.25);
  assert.equal(result.correct,1);
  assert.equal(result.answered,2);
});

test('snapshots preserve responses across reload and cannot extend their original deadline',() => {
  const practice = fixture();
  const original = createExamAttempt(practice,now);
  original.answers[2] = 1;
  original.answers[24][0] = false;
  original.flags[3] = true;
  const restored = restoreExamAttempt(practice,JSON.parse(JSON.stringify(original)),now+100000);
  assert.deepEqual(restored,original);
  assert.equal(remainingSeconds(restored,now+100000),2900);
  restored.answers[24][0] = true;
  assert.equal(original.answers[24][0],false,'A restored attempt owns its nested response arrays.');
  const extended = {...original,deadline:original.deadline+1};
  assert.equal(restoreExamAttempt(practice,extended,now),null);
});

test('restoring rejects a changed paper, invalid answer types, extra responses and forged dates',() => {
  const practice = fixture();
  const original = createExamAttempt(practice,now);
  const variants = [
    {...original,version:0}, {...original,practiceId:'different'}, {...original,revision:'changed'},
    {...original,startedAt:now+6000,deadline:now+6000+3000000},
    {...original,submittedAt:original.deadline+1,reason:'manual'},
    {...original,submittedAt:now+10000,reason:'manual'},
    {...original,answers:[...original.answers,0]},
    {...original,answers:original.answers.map((value,index) => index === 0 ? '0' : value)},
    {...original,answers:original.answers.map((value,index) => index === 24 ? [true,false,'false',null] : value)},
    {...original,flags:Array(28).fill(1)},
  ];
  for (const saved of variants) assert.equal(restoreExamAttempt(practice,saved,now),null);
  const edited = structuredClone(practice); edited.questions[0].answer = 3;
  assert.notEqual(practiceRevision(edited),practiceRevision(practice));
  assert.equal(restoreExamAttempt(edited,original,now),null);
});

test('deadline calculations survive background time and expire with no time remaining',() => {
  const practice = fixture();
  const attempt = createExamAttempt(practice,now);
  assert.equal(remainingSeconds(attempt,attempt.deadline-1),1);
  assert.equal(remainingSeconds(attempt,attempt.deadline),0);
  assert.equal(remainingSeconds(attempt,attempt.deadline+600000),0);
  const expired = finishExamAttempt(practice,attempt,'manual',attempt.deadline+600000);
  assert.equal(expired.reason,'timeout');
  assert.equal(expired.submittedAt,attempt.deadline);
  assert.equal(scorePractice(practice,expired.answers).score,0);
});

test('submission is idempotent and never changes the input snapshot',() => {
  const practice = fixture();
  const attempt = createExamAttempt(practice,now);
  attempt.answers[0] = 0;
  const submitted = finishExamAttempt(practice,attempt,'manual',now+60000);
  assert.equal(submitted.reason,'manual');
  assert.equal(submitted.submittedAt,now+60000);
  assert.equal(attempt.submittedAt,null);
  assert.deepEqual(finishExamAttempt(practice,submitted,'timeout',now+120000),submitted);
});

test('malformed exam formats and revision aliases are refused before starting',() => {
  const old = fixture('2006');
  const missing = {...old,questions:old.questions.slice(0,-1)};
  const duplicate = structuredClone(old); duplicate.questions[1].id = duplicate.questions[0].id;
  const badKey = structuredClone(old); badKey.questions[0].answer = 4;
  const unofficial = {...old,kind:'official'};
  for (const practice of [missing,duplicate,badKey,unofficial]) assert.throws(() => validatePractice(practice),TypeError);
  const official = {...old,kind:'official',source:{url:'https://education.example.test/exam'}};
  assert.equal(validatePractice(official),official);
  assert.throws(() => validatePractice({...official,revisionAliases:[{from:'unknown',to:'unknown'}]}),TypeError);
  assert.throws(() => validatePractice({...old,revisionAliases:[{from:'a',to:'b'}]}),TypeError);
});

test('a verified text conversion preserves saved answers and deadline without accepting a subsequent key change',() => {
  const previous = {...fixture(),kind:'official',source:{url:'https://education.example.test/exam'}};
  const saved = createExamAttempt(previous,now);
  saved.answers[0] = 2; saved.answers[24] = [true,false,null,true]; saved.flags[8] = true;
  const converted = structuredClone(previous);
  converted.questions[0].prompt = 'Full question transcribed from the original paper';
  converted.revisionAliases = [{from:practiceRevision(previous),to:practiceRevision(converted)}];
  const restored = restoreExamAttempt(converted,saved,now+60000);
  assert.equal(restored.revision,practiceRevision(converted));
  assert.equal(restored.deadline,saved.deadline);
  assert.equal(restored.startedAt,saved.startedAt);
  assert.deepEqual(restored.answers,saved.answers);
  assert.deepEqual(restored.flags,saved.flags);
  const result = finishExamAttempt(previous,saved,'manual',now+30000);
  assert.equal(restoreExamAttempt(converted,result,now+60000).submittedAt,result.submittedAt);
  const changedKey = structuredClone(converted); changedKey.questions[0].answer = 3;
  assert.equal(restoreExamAttempt(changedKey,saved,now+60000),null);
});

test('source links reject credentials and active protocols',() => {
  assert.equal(safeExamSource('https://education.example.test/exam.pdf'),'https://education.example.test/exam.pdf');
  for (const source of ['http://example.test','javascript:alert(1)','data:text/html,x','https://user:secret@example.test/exam',null,{}]) assert.equal(safeExamSource(source),'');
});
