import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, writeFile, cp, rm, readdir } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { createRequestHandler, validatePublicOrigin } from '../qoder-function/handler.mjs';
import { buildQoder } from '../build-qoder.mjs';

const origin = 'https://timeline.example.test';
const key = 'synthetic-qoder-test-key';
const payload = {question:'Apollo 11 năm nào?',eventId:'e102'};
const fixture = () => ({ok:true,status:200,text:async()=>JSON.stringify({candidates:[{finishReason:'STOP',content:{parts:[{text:'Năm 1969. [1]'}]}}]})});
const context = () => ({context:'[1] Apollo 11 năm 1969.',sources:[{title:'Apollo 11',href:'./museum.html?event=e102'}]});
const chat = (body = payload,headers = {}) => new Request(origin+'/functions/v1/app/ai/chat',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json',...headers},body:JSON.stringify(body)});

test('Qoder Function serves the logical and rewritten subroutes without exposing provider credentials',async()=>{
  const seen = [];
  const handler = createRequestHandler({env:{GEMINI_API_KEY:key},publicOrigin:origin,buildContext:context,fetcher:async(url,request)=>{seen.push({url,request});return fixture();}});
  const status = await handler(new Request(origin+'/functions/v1/app/ai/status'));
  assert.equal(status.status,200); assert.equal((await status.json()).configured,true);
  const response = await handler(chat());
  assert.equal(response.status,200);
  const text = await response.text();
  assert.match(text,/1969/); assert.doesNotMatch(text,/synthetic-qoder-test-key/);
  assert.equal(seen[0].request.headers['x-goog-api-key'],key);
  const rewritten = await handler(new Request('https://provider.example.test/physical-application/ai/chat',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify(payload)}));
  assert.equal(rewritten.status,200);
  assert.equal((await handler(new Request(origin+'/functions/v1/app/unknown'))).status,404);
});

test('Qoder Function rejects bad origin, methods and malformed/oversized body before provider use',async()=>{
  let calls = 0;
  const handler = createRequestHandler({env:{GEMINI_API_KEY:key},publicOrigin:origin,fetcher:async()=>{calls++;return fixture();}});
  assert.equal((await handler(chat(payload,{Origin:'https://evil.example.test'}))).status,403);
  assert.equal((await handler(new Request(origin+'/ai/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'}))).status,403);
  assert.equal((await handler(new Request(origin+'/ai/chat'))).status,405);
  assert.equal((await handler(new Request(origin+'/ai/chat',{method:'POST',headers:{Origin:origin,'Content-Type':'text/plain'},body:'hello'}))).status,415);
  assert.equal((await handler(new Request(origin+'/ai/chat',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:'{' }))).status,400);
  assert.equal((await handler(chat({question:'x'.repeat(30000)}))).status,413);
  assert.equal((await handler(chat({question:'x'.repeat(1201)}))).status,400);
  assert.equal(calls,0);
});

test('missing Qoder application Secret returns stable status/error instead of a fabricated answer',async()=>{
  const handler = createRequestHandler({publicOrigin:origin});
  const status = await handler(new Request(origin+'/ai/status'));
  assert.equal((await status.json()).configured,false);
  const response = await handler(chat());
  assert.equal(response.status,503); assert.equal((await response.json()).error.code,'NOT_CONFIGURED');
});

test('Qoder Function applies bounded isolate request limits and resets its minute window',async()=>{
  let clock = 0;
  const handler = createRequestHandler({env:{GEMINI_API_KEY:key},publicOrigin:origin,buildContext:context,fetcher:async()=>fixture(),now:()=>clock});
  for (let index=0;index<12;index++) assert.equal((await handler(chat())).status,200);
  assert.equal((await handler(chat())).status,429);
  clock = 60000;
  assert.equal((await handler(chat())).status,200);
});

test('Qoder Function aborts an in-flight provider call when its request is cancelled',async()=>{
  const abort = new AbortController();
  let started;
  const began = new Promise(resolve=>{started=resolve;});
  const handler = createRequestHandler({env:{GEMINI_API_KEY:key},publicOrigin:origin,buildContext:context,fetcher:async(_url,{signal})=>{
    started();return new Promise((_resolve,reject)=>{signal.addEventListener('abort',()=>reject(new Error('cancelled')),{once:true});});
  }});
  const response = handler(new Request(origin+'/ai/chat',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify(payload),signal:abort.signal}));
  await began;abort.abort();
  const result = await response;
  assert.equal(result.status,499);assert.equal((await result.json()).error.code,'CANCELLED');
});

test('Qoder build packages only public catalog and self-contained edge dependencies, with no local .env',async()=>{
  const temporary = await mkdtemp(path.join(os.tmpdir(),'timeline-qoder-build-'));
  try {
    for (const folder of ['dist/js','assets/data','qoder-function','server']) await mkdir(path.join(temporary,folder),{recursive:true});
    await writeFile(path.join(temporary,'dist/index.html'),'<!doctype html><html lang="vi"></html>');
    await writeFile(path.join(temporary,'dist/js/ai-config.js'),"export const AI_API_PATH_PREFIX = '/api/ai';\n");
    await writeFile(path.join(temporary,'.env'),'GEMINI_API_KEY=must-not-package');
    await writeFile(path.join(temporary,'assets/data/seed.json'),JSON.stringify({users:[{secret:'private'}],events:[{id:'e102',name:'Apollo',status:'published'},{id:'draft',status:'draft'}]}));
    await writeFile(path.join(temporary,'assets/data/curriculum.json'),JSON.stringify({lessons:[{id:'lesson',title:'Published'}]}));
    for (const name of ['qoder-function/handler.mjs','server/ai-service.mjs','server/history-context.mjs']) await cp(new URL('../'+name,import.meta.url),path.join(temporary,name));
    const report = await buildQoder({projectRoot:temporary,origin});
    assert.equal(report.events,1);assert.equal(report.lessons,1);assert.deepEqual(report.secretNames,['GEMINI_API_KEY']);
    const runtime = path.join(temporary,'.preview/qoder-function');
    const catalog = await readFile(path.join(runtime,'catalog.mjs'),'utf8');
    assert.doesNotMatch(catalog,/private|draft|users/);
    assert.match(await readFile(path.join(runtime,'index.ts'),'utf8'),/Deno\.env\.get\('GEMINI_API_KEY'\)/);
    assert.match(await readFile(path.join(temporary,'qoder-dist/js/ai-config.js'),'utf8'),/functions\/v1\/app\/ai/);
    for (const name of report.functionFiles) assert.doesNotMatch(await readFile(path.join(runtime,name),'utf8'),/must-not-package/);
    assert.equal((await readdir(runtime)).includes('.env'),false);
    assert.match(await readFile(path.join(runtime,'config.mjs'),'utf8'),/timeline\.example\.test/);
  } finally { await rm(temporary,{recursive:true,force:true}); }
});

test('Qoder public origin validation rejects ambiguous and insecure deployment targets',()=>{
  assert.equal(validatePublicOrigin(origin),origin);
  assert.equal(validatePublicOrigin(''),'');
  for (const value of ['*','null','http://remote.example.test','https://example.test/path','https://name:secret@example.test','https://example.test?q=1','https://example.test#fragment']) assert.throws(()=>validatePublicOrigin(value));
});
