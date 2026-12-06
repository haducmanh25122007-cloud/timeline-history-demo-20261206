import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { setMediaManifest, curatedEventMedia, eventImage, eventImageAlt, imageCreditMarkup } from '../js/event-media.js';
const root = fileURLToPath(new URL('../',import.meta.url));
const manifest = JSON.parse(await readFile(new URL('../assets/data/media-manifest.json',import.meta.url),'utf8'));

test('selected local assets contain licensed real images and accurate portable paths',async()=>{
  assert.ok(manifest.items.length >= 20);
  assert.equal(new Set(manifest.items.map(item=>item.id)).size,manifest.items.length);
  let bytes = 0;
  for (const item of manifest.items) {
    assert.match(item.url,/^\.\/assets\/history-media\/[a-z0-9-]+\.webp$/);
    assert.match(item.source,/^https:\/\/(?:commons\.wikimedia\.org|www\.nasa\.gov)\//);
    assert.match(item.licenseUrl,/^https:\/\//);
    assert.ok(item.caption.length > 60);
    assert.ok(item.author.length > 2);
    assert.ok(item.width > 0 && item.width <= 1120 && item.height > 0 && item.height <= 1120);
    const filename = path.join(root,item.url.slice(2));
    const buffer = await readFile(filename);
    assert.equal(buffer.subarray(0,4).toString(),'RIFF');
    assert.equal(buffer.subarray(8,12).toString(),'WEBP');
    assert.equal((await stat(filename)).size,item.bytes);
    bytes += buffer.length;
  }
  assert.ok(bytes < 3_000_000,`Keep mobile image collection compact: ${bytes}`);
});

test('exact images retain captions and contextual fallback never claims direct evidence',()=>{
  setMediaManifest(manifest);
  const bastille = curatedEventMedia({id:'e85',periodId:'p8',name:'Bastille'});
  assert.equal(bastille.id,'bastille');
  assert.equal(bastille.contextual,false);
  assert.match(bastille.caption,/tranh/i);
  const ancient = curatedEventMedia({id:'not-selected',periodId:'p9',name:'Văn minh cổ đại'});
  assert.equal(ancient.id,'pyramids');
  assert.equal(ancient.contextual,true);
  assert.match(ancient.caption,/không phải ảnh trực tiếp/);
  assert.match(ancient.caption,/2006/);
  assert.equal(curatedEventMedia({id:'custom',mediaId:'steam'}).id,'steam');
  assert.match(eventImage({id:'e102'}),/apollo\.webp$/);
  assert.match(eventImageAlt({id:'e102'}),/Buzz Aldrin/);
  assert.equal(eventImage({id:'missing'}),'./assets/archive.svg');
});

test('credits include source and license and reject unsafe paths and sources',()=>{
  setMediaManifest(manifest);
  const escape = value => String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
  const markup = imageCreditMarkup({id:'e85'},escape);
  assert.match(markup,/Nguồn|Hồ sơ ảnh/);
  assert.match(markup,/creativecommons|Commons:Public_domain/);
  const item=manifest.items[0];
  assert.equal(setMediaManifest({items:[{...item,url:'./assets/../secret.jpg'},{...item,source:'javascript:alert(1)'},{...item,url:'https://evil.example/a.jpg'}]}),0);
  assert.equal(curatedEventMedia({id:'e3'}),null);
});
