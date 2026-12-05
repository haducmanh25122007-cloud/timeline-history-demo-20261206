import test from 'node:test';
import assert from 'node:assert/strict';
import { commonsSearchUrl, normalizeCommonsMedia, searchCommonsMedia } from '../js/commons-media.js';

test('Commons search is limited to Wikimedia and the requested kind', () => {
  const url = new URL(commonsSearchUrl('Apollo 11 moon landing', 'video'));
  assert.equal(url.origin, 'https://commons.wikimedia.org');
  assert.equal(url.searchParams.get('origin'), '*');
  assert.match(url.searchParams.get('srsearch'), /filetype:video/);
});

test('Commons metadata keeps only safe media, source, and licenses', () => {
  assert.equal(normalizeCommonsMedia({ title:'File:test.svg', imageinfo:[{mime:'image/svg+xml'}] }), null);
  assert.equal(normalizeCommonsMedia({ title:'File:clip.webm', imageinfo:[{mime:'video/webm', url:'https://evil.example/video.webm', descriptionurl:'https://commons.wikimedia.org/wiki/File:clip.webm'}] }), null);
  const media = normalizeCommonsMedia({ title:'File:Archive.jpg', pageid:41, imageinfo:[{mime:'image/jpeg',thumburl:'https://upload.wikimedia.org/thumb.jpg',url:'https://upload.wikimedia.org/archive.jpg',descriptionurl:'https://commons.wikimedia.org/wiki/File:Archive.jpg',extmetadata:{LicenseShortName:{value:'CC BY-SA 4.0'},Artist:{value:'<a>Photo Author</a>'},ImageDescription:{value:'A documented archival photograph'}}}] });
  assert.equal(media.title,'Archive.jpg');
  assert.equal(media.license,'CC BY-SA 4.0');
  assert.equal(media.author,'Photo Author');
  assert.equal(media.type,'image');
});

test('search returns a relevant image result and tolerates unavailable video results', async () => {
  const responses = [
    { query:{search:[{title:'File:Wrong.svg',pageid:1},{title:'File:Photo.jpg',pageid:2}] } },
    { query:{pages:{2:{title:'File:Photo.jpg',pageid:2,imageinfo:[{mime:'image/jpeg',thumburl:'https://upload.wikimedia.org/thumb.jpg',url:'https://upload.wikimedia.org/photo.jpg',descriptionurl:'https://commons.wikimedia.org/wiki/File:Photo.jpg',extmetadata:{LicenseShortName:{value:'Public domain'},Artist:{value:'Archive'}}}]}}} },
  ];
  const fetcher=async()=>({ok:true,json:async()=>responses.shift()});
  const photo=await searchCommonsMedia('historical event',{fetcher,kind:'image'});
  assert.equal(photo?.pageid,2);
  const unavailable=await searchCommonsMedia('no footage',{fetcher:async()=>({ok:true,json:async()=>({query:{search:[]}})}),kind:'video'});
  assert.equal(unavailable,null);
});

test('cancelled exhibit requests do not fetch or return late media', async () => {
  const cancelled = new AbortController();
  cancelled.abort();
  let calls = 0;
  assert.equal(await searchCommonsMedia('cancelled event', {
    signal:cancelled.signal,
    fetcher:async () => { calls++; return { ok:true, json:async () => ({}) }; },
  }), null);
  assert.equal(calls, 0);

  const active = new AbortController();
  let requestSignal;
  const pending = searchCommonsMedia('Apollo 11', {
    signal:active.signal,
    fetcher:(_url, options) => new Promise((_resolve, reject) => {
      requestSignal = options.signal;
      options.signal.addEventListener('abort', () => reject(new Error('aborted')), { once:true });
    }),
  });
  active.abort();
  assert.equal(requestSignal.aborted, true);
  assert.equal(await pending, null);
});
