import test from 'node:test';
import assert from 'node:assert/strict';
import { lessonImage, lessonMediaMarkup } from '../js/curriculum.js';

const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const lesson = {id:'g10-05',title:'Văn minh Ai Cập và Lưỡng Hà'};
const image = {id:'rosetta',lessonIds:['g10-05'],url:'./assets/history-media/rosetta.webp',caption:'Một hiện vật; không phải ảnh chụp thời cổ đại.',kind:'Ảnh hiện vật',width:800,height:1000,source:'https://commons.wikimedia.org/wiki/File:Rosetta_Stone.jpg',license:'CC BY-SA 4.0',licenseUrl:'https://creativecommons.org/licenses/by-sa/4.0/',author:'Museum photographer'};
const film = {id:'test-film',title:'Phim về di sản',caption:'Phim đương đại; không phải hình ảnh thời cổ đại.',kind:'Phim giới thiệu di sản',source:'https://whc.unesco.org/en/list/678/video/',type:'youtube',youtubeId:'v5XQ59fiSVY',author:'UNESCO'};

test('lesson image selection uses explicit lesson IDs rather than period similarity', () => {
  assert.equal(lessonImage(lesson,[{...image,lessonIds:['g10-08']},image]),image);
  assert.equal(lessonImage({id:'unknown'},[image]),null);
});

test('image-only lessons retain source and rights without a dead film button', () => {
  const markup = lessonMediaMarkup(lesson,image,null,escape);
  assert.match(markup,/data-lesson-image-zoom/);
  assert.match(markup,/Nguồn ảnh & quyền sử dụng/);
  assert.match(markup,/Chưa có phim được kiểm chứng/);
  assert.doesNotMatch(markup,/data-lesson-film-play|data-lesson-media-mode="film"/);
  assert.equal(lessonMediaMarkup(lesson,null,null,escape),'');
});

test('verified lesson film loads only on deliberate playback and retains an official source fallback', () => {
  const markup = lessonMediaMarkup(lesson,image,film,escape);
  assert.match(markup,/data-lesson-media-mode="film" aria-pressed="false"/);
  assert.match(markup,/data-lesson-film-panel hidden/);
  assert.match(markup,/data-lesson-film-play/);
  assert.match(markup,/Chỉ tải phim khi bạn nhấn phát/);
  assert.match(markup,/https:\/\/whc\.unesco\.org\/en\/list\/678\/video\//);
  assert.doesNotMatch(markup,/<iframe|<video|youtube-nocookie|autoplay/);
});

test('source-only films open official host and do not pretend to be an embedded player', () => {
  const markup = lessonMediaMarkup(lesson,null,{...film,type:'external',url:undefined},escape);
  assert.match(markup,/Xem tại nguồn chính thức/);
  assert.doesNotMatch(markup,/data-lesson-film-play|data-lesson-media-mode|data-lesson-image-panel/);
});

test('media content is escaped and unsafe film sources expose no playback action', () => {
  const markup = lessonMediaMarkup(lesson,image,{...film,title:'<script>alert(1)</script>',caption:'<img onerror="x">'},escape);
  assert.match(markup,/&lt;script&gt;/);
  assert.doesNotMatch(markup,/<script>|<img onerror/);
  assert.doesNotMatch(lessonMediaMarkup(lesson,image,{...film,source:'javascript:alert(1)'},escape),/data-lesson-film-play|href="javascript:/);
});
