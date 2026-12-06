import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';
import { curatedVideos, eventVideo, lessonVideo } from '../js/curated-video.js';

const seed = JSON.parse(await readFile(new URL('../assets/data/seed.json',import.meta.url),'utf8'));
const curriculum = JSON.parse(await readFile(new URL('../assets/data/curriculum.json',import.meta.url),'utf8'));

test('six curated films have valid exact IDs, official source metadata and real local posters', async () => {
  assert.equal(curatedVideos.length,6);
  assert.equal(new Set(curatedVideos.map(film=>film.id)).size,6);
  for (const film of curatedVideos) {
    assert.match(film.youtubeId,/^[A-Za-z0-9_-]{11}$/,film.id);
    assert.equal(film.type,'youtube');
    assert.equal(film.embedUrl,`https://www.youtube-nocookie.com/embed/${film.youtubeId}?rel=0`);
    assert.match(film.source,/^https:\/\/(?:whc\.unesco\.org|www\.youtube\.com)\//,film.id);
    assert.match(film.author,/UNESCO|NASA/,film.id);
    assert.ok(film.caption.length>80,film.id);
    assert.ok(film.license && /^https:\/\//.test(film.licenseUrl),film.id);
    assert.match(film.poster,/^\.\/assets\/history-media\/[a-z-]+\.webp$/,film.id);
    await access(new URL(`../${film.poster.slice(2)}`,import.meta.url));
    assert.ok(Object.isFrozen(film) && Object.isFrozen(film.eventIds) && Object.isFrozen(film.lessonIds));
  }
});

test('every curated event and lesson association resolves to the same selected film', () => {
  for (const film of curatedVideos) {
    assert.ok(film.lessonIds.length,film.id);
    for (const id of film.eventIds) {
      const event = seed.events.find(item=>item.id===id);
      assert.ok(event,`${film.id}: event ${id} exists`);
      assert.equal(eventVideo(event),film,`${id}: exact event association`);
    }
    for (const id of film.lessonIds) {
      const lesson = curriculum.lessons.find(item=>item.id===id);
      assert.ok(lesson,`${film.id}: lesson ${id} exists`);
      assert.equal(lessonVideo(lesson),film,`${id}: exact lesson association`);
    }
  }
});

test('sharing a period, title or scope never attaches a film to an unedited profile', () => {
  assert.equal(eventVideo({id:'unmapped',periodId:'p8',name:'Apollo 11'}),null);
  assert.equal(eventVideo({id:'e101',periodId:seed.events.find(item=>item.id==='e102').periodId}),null);
  assert.equal(lessonVideo({id:'unmapped',scope:'vietnam',title:'Cố đô Huế'}),null);
  assert.equal(lessonVideo({id:'unmapped',eventIds:['e102']}),null,'Linked event must also exist in supplied event collection');
  assert.equal(lessonVideo({id:'unmapped',eventIds:['e102']},seed.events),eventVideo({id:'e102'}));
  for (const value of [null,undefined,{}, {id:''}]) {
    assert.equal(eventVideo(value),null);
    assert.equal(lessonVideo(value),null);
  }
});

test('films distinguish documentary footage from contemporary heritage interpretation', () => {
  assert.equal(eventVideo({id:'e102'}).contextual,false);
  for (const film of curatedVideos.filter(item=>item.id!=='apollo-nasa')) {
    assert.equal(film.contextual,true,film.id);
    assert.match(film.caption,/đương đại|bảo tồn|di tích/,film.id);
  }
  const nubia = curatedVideos.find(film=>film.id==='nubia-unesco');
  assert.match(nubia.poster,/abusimbel\.webp$/);
  assert.match(nubia.caption,/không mô tả.*kim tự tháp Giza/);
});
