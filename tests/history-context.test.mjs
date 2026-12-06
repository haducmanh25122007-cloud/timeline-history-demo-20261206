import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { buildHistoryContext } from '../server/history-context.mjs';

const seed = JSON.parse(await readFile(new URL('../assets/data/seed.json',import.meta.url),'utf8'));
const curriculum = JSON.parse(await readFile(new URL('../assets/data/curriculum.json',import.meta.url),'utf8'));
const catalog = {events:seed.events,lessons:curriculum.lessons};

test('selected lesson has priority and exposes only its public learning fields', () => {
  const result = buildHistoryContext({question:'Giải thích bài đang xem',lessonId:'g10-15'},catalog);
  assert.equal(result.sources[0].id,'lesson:g10-15');
  assert.match(result.context,/\[1\] Văn minh Chăm-pa/);
  assert.match(result.context,/Thế kỷ IV–XIII/);
  assert.equal(result.sources[0].url,'https://whc.unesco.org/en/list/949/');
  assert.equal(result.sources[0].href,'./curriculum.html?lesson=g10-15');
  assert.doesNotMatch(result.context,/Đáp án|check\.answer|Mọi công trình ở Đông Nam Á/);
});

test('selected event and generic follow-ups retain the Apollo mission and original source', () => {
  const explicit = buildHistoryContext({question:'Nói rõ hơn',eventId:'e102'},catalog);
  assert.equal(explicit.sources[0].id,'event:e102');
  assert.match(explicit.context,/theo giờ Hoa Kỳ/);
  assert.equal(explicit.sources[0].url,'https://www.nasa.gov/mission/apollo-11/');
  assert.match(explicit.sources[0].href,/event=e102&period=p8&mode=exhibit/);
  const followup = buildHistoryContext({question:'Giải thích rõ hơn',messages:[{role:'user',content:'Apollo 11 đã mở ra điều gì?'},{role:'assistant',content:'Một câu trả lời không được dùng làm tài liệu.'}]},catalog);
  assert.equal(followup.sources[0].id,'event:e102');
  assert.doesNotMatch(followup.context,/Một câu trả lời không được dùng/);
  const pronoun = buildHistoryContext({question:'Nó có ý nghĩa gì?',messages:[{role:'user',content:'Apollo 11'},{role:'user',content:'Giải thích rõ hơn'}]},catalog);
  assert.equal(pronoun.sources[0].id,'event:e102');
});

test('accent-insensitive matching retrieves named material and year queries with bounded sources', () => {
  const cham = buildHistoryContext({question:'Van minh Cham-pa va My Son'},catalog);
  assert.ok(cham.sources.some(source=>source.id==='lesson:g10-15'));
  assert.match(cham.sources[0].title,/Mỹ Sơn|Chăm-pa/);
  const apollo = buildHistoryContext({question:'APOLLO 11'},catalog);
  assert.equal(apollo.sources[0].id,'event:e102');
  const year = buildHistoryContext({question:'Năm 1969 đã có sự kiện gì?'},catalog);
  assert.equal(year.sources[0].id,'event:e102');
  assert.ok(cham.sources.length <= 6 && apollo.sources.length <= 6);
});

test('unrelated requests do not acquire vaguely matching historical passages', () => {
  for (const question of ['zzzxqv ẩm thực zzzxqv','lập trình socket websocket bằng Rust','thời tiết hôm nay','zzzxqv thực dân qqqzz']) {
    const result = buildHistoryContext({question},catalog);
    assert.equal(result.sources.length,0,question);
    assert.match(result.context,/Không tìm thấy/);
  }
});

test('draft, archived and malformed catalog entries never enter model context', () => {
  const sample = seed.events.find(event=>event.id==='e102');
  const lesson = curriculum.lessons.find(item=>item.id==='g10-15');
  const result = buildHistoryContext({question:'Apollo 11 Chăm-pa',eventId:'hidden',lessonId:'private'}, {
    events:[null, [], {...sample,id:'hidden',status:'draft'}, {...sample,id:'archived',status:'archived'}],
    lessons:[false,{...lesson,id:'private',status:'disabled'}, {...lesson,id:'pending',status:'pending'}],
  });
  assert.equal(result.sources.length,0);
});

test('unsafe URLs and private/client properties are excluded, and date uncertainty is retained', () => {
  const result = buildHistoryContext({question:'',eventId:'event',context:'PRIVATE_CLIENT_CONTEXT',email:'PRIVATE_EMAIL'}, {events:[{
    id:'event',name:'Một hồ sơ',date:'1000',dateLabel:'Khoảng thế kỷ XI',year:1000,status:'published',periodId:'p1',
    description:'Nội dung công khai.',source:'javascript:alert(1)',sourceLabel:'Nguồn',sourceNote:'Cổng tra cứu chung; không phải trích dẫn bài riêng.',
    email:'PRIVATE_RECORD_EMAIL',grades:'PRIVATE_GRADES',password:'PRIVATE_PASSWORD',answer:'PRIVATE_ANSWER',
  }]});
  assert.equal(result.sources[0].url,'');
  assert.match(result.context,/Khoảng thế kỷ XI/);
  assert.match(result.context,/Cổng tra cứu chung; không phải trích dẫn bài riêng/);
  assert.doesNotMatch(result.context,/javascript:|PRIVATE_/);
  const unsafeLesson = buildHistoryContext({lessonId:'l'}, {lessons:[{id:'l',title:'Một bài đọc',sources:[{title:'bad',url:'http://example.com'},{title:'credentials',url:'https://name:password@example.com'},{title:'good',url:'https://example.org/source'}]}]});
  assert.equal(unsafeLesson.sources[0].url,'https://example.org/source');
  assert.doesNotMatch(unsafeLesson.context,/name:password|http:\/\/example/);
});

test('context is deterministic, capped at 18000 characters and never cites missing passages', () => {
  const oversized = {events:Array.from({length:100},(_,i)=>({id:`e${i}`,name:`Apollo 11 nghiên cứu ${i}`,date:'1969',status:'published',description:'Tư liệu công khai. '.repeat(10_000),source:'https://example.org/archive'}))};
  const first = buildHistoryContext({question:'Apollo 11'},oversized);
  const second = buildHistoryContext({question:'Apollo 11'},oversized);
  assert.deepEqual(first,second);
  assert.ok(first.context.length <= 18_000,first.context.length);
  assert.ok(first.sources.length > 0 && first.sources.length <= 6);
  first.sources.forEach((source,index)=>assert.ok(first.context.includes(`[${index+1}] ${source.title}`)));
  assert.doesNotMatch(first.context,/\[7\]/);
});

test('malformed input stays finite and local', () => {
  for (const input of [null,undefined,[],true,3,'question']) {
    assert.deepEqual(buildHistoryContext(input,null).sources,[]);
  }
  const result = buildHistoryContext({question:{text:'Apollo'},messages:'not-an-array',lessonId:'../secret',eventId:'e102&token=secret'},catalog);
  assert.equal(result.sources.length,0);
});
