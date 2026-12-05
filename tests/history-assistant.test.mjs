import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { historyMatches, groundedHistoryAnswer } from '../js/history-assistant.js';

const events=[
 {id:'a',name:'Hội nghị Á–Phi tại Bandung',year:1955,date:'04/1955',periodId:'world',location:'Indonesia',description:'Hội nghị Á–Phi họp tại Bandung.',context:'Trong bối cảnh phi thực dân hóa.',significance:'Nhấn mạnh hợp tác và chủ quyền.',source:'https://example.org/bandung',sourceLabel:'Primary archive',status:'published'},
 {id:'b',name:'Apollo 11',year:1969,date:'20/07/1969',periodId:'world',location:'Mặt Trăng',description:'Apollo 11 hạ cánh trên Mặt Trăng.',context:'Sứ mệnh thám hiểm không gian.',significance:'Lần đầu con người bước trên Mặt Trăng.',source:'javascript:alert(1)',status:'published'},
 {id:'c',name:'Bản nháp',year:2020,status:'draft'},
];

test('history retrieval ranks relevant published records and excludes drafts',()=>{
 const matches=historyMatches('Hội nghị Bandung và phi thực dân hóa',events);
 assert.equal(matches[0].event.id,'a');
 assert.ok(matches.every(x=>x.event.id!=='c'));
});

test('grounded answers return only sourced event facts and abstain when the match is weak',()=>{
 const result=groundedHistoryAnswer('Apollo 11 Mặt Trăng',events);
 assert.equal(result.matches[0].event.id,'b');
 assert.equal(result.matches[0].source,null);
 const miss=groundedHistoryAnswer('ẩm thực hiện đại',events);
 assert.equal(miss.matches.length,0);
});

test('real seed retrieval rejects mostly unmatched questions while preserving named and year lookups', async () => {
 const seed = JSON.parse(await readFile(new URL('../assets/data/seed.json', import.meta.url), 'utf8'));
 assert.equal(groundedHistoryAnswer('zzzxqv ẩm thực zzzxqv', seed.events).matches.length, 0);
 assert.equal(groundedHistoryAnswer('zzzxqv thực dân qqqzz', seed.events).matches.length, 0);
 const apollo = historyMatches('Apollo 11 đã mở ra điều gì?', seed.events);
 assert.match(apollo[0].event.name, /Apollo 11/);
 assert.ok(apollo.every(match => /Apollo 11/.test(match.event.name)));
 const bandung = historyMatches('Hội nghị Bandung và phi thực dân hóa', seed.events);
 assert.match(bandung[0].event.name, /Bandung/);
 assert.ok(bandung.every(match => /Bandung/.test(match.event.name)));
 const year = historyMatches('Năm 1969 đã xảy ra sự kiện gì?', seed.events);
 assert.ok(year.length > 0);
 assert.ok(year.every(match => match.event.year === 1969 && match.matched.includes('1969')));
 const events1945 = historyMatches('1945', seed.events);
 assert.ok(events1945.length > 0);
 assert.ok(events1945.every(match => match.event.year === 1945));
 const unpublished = ['draft', 'archived', 'disabled', 'cancelled', 'pending', undefined].map((status, index) => ({...events[1], id:`hidden-${index}`, status}));
 assert.equal(historyMatches('Apollo 11', unpublished).length, 0);
});
