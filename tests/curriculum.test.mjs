import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { filterLessons, normalizeSearch, safeCurriculumSource, loadLessonProgress, scopeLabels } from '../js/curriculum.js';
import { routes } from '../js/routes.js';

const data = JSON.parse(await readFile(new URL('../assets/data/curriculum.json',import.meta.url),'utf8'));

test('THPT reading room covers three grades with 59 distinct authored modules', () => {
  assert.equal(data.lessons.length,59);
  assert.equal(new Set(data.lessons.map(lesson=>lesson.id)).size,59);
  assert.deepEqual([10,11,12].map(grade=>data.lessons.filter(lesson=>lesson.grade===grade).length),[23,16,20]);
  assert.ok(routes.some(route=>route.id==='curriculum' && route.role==='guest'));
  assert.match(data.scopeNote,/không đánh số|mô-đun/);
  assert.equal(data.lessons.filter(lesson=>lesson.type==='elective').length,9);
  assert.equal(data.lessons.filter(lesson=>lesson.type==='core').length,50);
});

test('every lesson has substantial content, chronology, sources and an explained answer', () => {
  const questions = new Set();
  for (const lesson of data.lessons) {
    assert.ok(Object.hasOwn(scopeLabels,lesson.scope),lesson.id);
    for (const key of ['title','topic','period','summary','context','significance']) assert.ok(typeof lesson[key]==='string' && lesson[key].length>(['summary','context','significance'].includes(key)?90:4),`${lesson.id}:${key}`);
    assert.ok(lesson.keyPoints.length>=3,lesson.id);
    for (const point of lesson.keyPoints) assert.ok(point.length>=45,`${lesson.id}:short key point`);
    assert.ok(lesson.chronology.length>=2,lesson.id);
    for (const point of lesson.chronology) assert.ok(point.date && point.label,lesson.id);
    assert.equal(lesson.check.options.length,4,lesson.id);
    assert.equal(new Set(lesson.check.options).size,4,lesson.id);
    assert.ok(Number.isInteger(lesson.check.answer) && lesson.check.answer>=0 && lesson.check.answer<4,lesson.id);
    assert.ok(lesson.check.explanation.length>65,lesson.id);
    assert.ok(!questions.has(lesson.check.question),`${lesson.id}:duplicate self-check`);
    questions.add(lesson.check.question);
    assert.ok(lesson.sources.length,lesson.id);
    for (const source of lesson.sources) assert.ok(source.title && safeCurriculumSource(source.url),`${lesson.id}:unsafe source`);
    assert.doesNotMatch(JSON.stringify(lesson),/\bTODO\b|lorem ipsum|đang cập nhật/i,lesson.id);
  }
  assert.deepEqual(new Set(data.lessons.map(lesson=>lesson.check.answer)),new Set([0,1,2,3]));
});

test('search is accent-insensitive, case-insensitive and combines all filters', () => {
  assert.equal(normalizeSearch('  Điện Biên PHỦ '),'dien bien phu');
  const found=filterLessons(data.lessons,{grade:12,scope:'vietnam',query:'dien bien phu'});
  assert.ok(found.some(lesson=>lesson.id==='g12-07'));
  assert.deepEqual(found.map(lesson=>lesson.id),['g12-07']);
  assert.ok(found.every(lesson=>lesson.grade===12 && lesson.scope==='vietnam'));
  assert.equal(filterLessons(data.lessons,{scope:'world'}).length,16);
  assert.equal(filterLessons(data.lessons,{scope:'southeast-asia'}).length,6);
  assert.equal(filterLessons(data.lessons,{query:'khong-co-cum-tu-nay-83928'}).length,0);
  assert.equal(filterLessons(data.lessons,{grade:10,scope:'world'}).length,7);
  assert.equal(filterLessons(data.lessons,{type:'elective'}).length,9);
  assert.equal(filterLessons(data.lessons,{grade:12,type:'elective'}).length,3);
  assert.equal(filterLessons(data.lessons,{grade:10,type:'core'}).length,20);
});

test('date-sensitive content separates UN signature, entry into force and ASEAN expansion', () => {
  const un=data.lessons.find(lesson=>lesson.id==='g12-01');
  assert.ok(un.chronology.some(point=>point.date==='26/06/1945'));
  assert.ok(un.chronology.some(point=>point.date==='24/10/1945'));
  const asean=data.lessons.find(lesson=>lesson.id==='g12-04');
  assert.ok(asean.chronology.some(point=>point.date==='26/10/2025' && /11/.test(point.label)));
  assert.match(asean.keyPoints.join(' '),/1999/);
  const independence=data.lessons.find(lesson=>lesson.id==='g11-06');
  assert.match(independence.keyPoints[0],/02\/09\/1945/);
  assert.doesNotMatch(independence.keyPoints[0],/Indonesia và Việt Nam tuyên bố độc lập trong tháng 8/);
  assert.match(data.lessons.find(lesson=>lesson.id==='g12-08').chronology.map(point=>point.date).join(' '),/1976/);
});

test('external sources reject active and insecure protocols', () => {
  assert.equal(safeCurriculumSource('javascript:alert(1)'),'');
  assert.equal(safeCurriculumSource('data:text/html,hi'),'');
  assert.equal(safeCurriculumSource('http://example.com'),'');
  assert.equal(safeCurriculumSource('./local'),'');
  assert.equal(safeCurriculumSource('https://example.com/source'),'https://example.com/source');
});

test('progress tolerates missing, malformed, unavailable and unexpected local storage', () => {
  assert.deepEqual([...loadLessonProgress({getItem:()=>null},'x')],[]);
  assert.deepEqual([...loadLessonProgress({getItem:()=>'{broken'},'x')],[]);
  assert.deepEqual([...loadLessonProgress({getItem:()=>'{}'},'x')],[]);
  assert.deepEqual([...loadLessonProgress({getItem:()=>{throw Error('denied');}},'x')],[]);
  assert.deepEqual([...loadLessonProgress({getItem:()=>'["g10-01",2,"g10-01","g12-04"]'},'x')],['g10-01','g12-04']);
});
