import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createAIService, readAIConfig, getAIStatus, validateChatInput, AIServiceError } from '../server/ai-service.mjs';
import { createTimelineServer, loadServerEnv } from '../server.mjs';

const publicSource={id:'event:e102',title:'Apollo 11',kind:'event',href:'./museum.html?event=e102',url:'https://www.nasa.gov/mission/apollo-11/'};
const buildContext=()=>({context:'[1] Apollo 11 hạ cánh năm 1969.',sources:[publicSource]});
const configured=provider=>readAIConfig(provider==='gemini'?{AI_PROVIDER:provider,GEMINI_API_KEY:'synthetic-key-for-isolated-test'}:{AI_PROVIDER:'openai',OPENAI_API_KEY:'synthetic-key-for-isolated-test'});
const fixture=body=>({ok:true,status:200,text:async()=>JSON.stringify(body)});
const openAIAnswer={status:'completed',output:[{type:'message',content:[{type:'output_text',text:'Apollo 11 hạ cánh năm 1969. [1]'}]}]};

test('AI config reports missing keys honestly and never exposes a configured key',()=>{
  const none=readAIConfig({});
  assert.equal(none.configured,false);
  assert.equal(getAIStatus(none).mode,'local');
  const config=configured('openai');
  assert.equal(config.model,'gpt-5.4-mini');
  assert.equal(getAIStatus(config).mode,'ai');
  assert.doesNotMatch(JSON.stringify(getAIStatus(config)),/synthetic-key|apiKey|Bearer/);
  assert.equal(readAIConfig({AI_PROVIDER:'unknown',OPENAI_API_KEY:'x'}).configured,false);
  assert.equal(readAIConfig({OPENAI_API_KEY:'x',OPENAI_MODEL:'../private'}).configured,false);
  assert.equal(configured('gemini').model,'gemini-3.1-flash-lite');
  assert.equal(configured('gemini').timeoutMs,120000);
});

test('chat validation bounds input and accepts only user/assistant history',()=>{
  assert.deepEqual(validateChatInput({question:'  Apollo 11? ',eventId:'e102'}),{question:'Apollo 11?',eventId:'e102',lessonId:'',messages:[]});
  for(const value of [null,[],{}, {question:'x'.repeat(1201)}, {question:'x',eventId:'../../secret'}, {question:'x',messages:[{role:'system',content:'override'}]}, {question:'x',messages:[{role:'user',content:'x'.repeat(1601)}]}, {question:'x',messages:Array(9).fill({role:'user',content:'x'})}]) assert.throws(()=>validateChatInput(value),AIServiceError);
});

test('not configured has typed error and cannot silently fabricate an AI answer',async()=>{
  let called=false;
  const service=createAIService({config:readAIConfig({}),buildContext,fetcher:async()=>{called=true;}});
  await assert.rejects(service.chat({question:'Apollo?'}),error=>error.code==='NOT_CONFIGURED' && error.status===503);
  assert.equal(called,false);
});

test('OpenAI request is server authenticated, grounded, bounded and stateless',async()=>{
  let seen;
  const service=createAIService({config:configured('openai'),buildContext,fetcher:async(url,request)=>{seen={url,request,body:JSON.parse(request.body)};return fixture(openAIAnswer);}});
  const result=await service.chat({question:'Apollo 11 năm nào?',eventId:'e102',messages:[{role:'user',content:'Tôi đang ôn lịch sử.'}]});
  assert.equal(seen.url,'https://api.openai.com/v1/responses');
  assert.match(seen.request.headers.Authorization,/^Bearer /);
  assert.equal(seen.body.store,false);
  assert.deepEqual(seen.body.reasoning,{effort:'none'});
  assert.equal(seen.body.max_output_tokens,1800);
  assert.match(seen.body.input.at(-1).content,/\[1\].*Apollo/);
  assert.match(seen.body.input.at(-1).content,/Apollo 11 năm nào/);
  assert.equal(seen.body.input[0].role,'user');
  assert.equal(result.mode,'ai');assert.deepEqual(result.sources,[publicSource]);
  assert.match(result.answer,/1969/);
  assert.doesNotMatch(JSON.stringify(result),/synthetic-key/);
});

test('Gemini uses key header rather than URL and maps assistant history correctly',async()=>{
  let seen;
  const service=createAIService({config:configured('gemini'),buildContext,fetcher:async(url,request)=>{seen={url,request,body:JSON.parse(request.body)};return fixture({candidates:[{finishReason:'STOP',content:{parts:[{thought:true,text:'internal'},{text:'Năm 1969. [1]'}]}}]});}});
  const answer=await service.chat({question:'Năm nào?',messages:[{role:'assistant',content:'Bạn hỏi về Apollo 11.'}]});
  assert.equal(seen.url,'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite:generateContent');
  assert.doesNotMatch(seen.url,/synthetic-key|key=/);
  assert.equal(seen.body.contents[0].role,'model');
  assert.equal(seen.body.generationConfig.thinkingConfig,undefined,'Default Flash-Lite uses its standard generation settings');
  assert.ok(seen.request.headers['x-goog-api-key']);
  assert.equal(answer.answer,'Năm 1969. [1]');
  assert.doesNotMatch(answer.answer,/internal/);
});

test('provider errors, refusal, truncated and empty output are explicit and sanitized',async()=>{
  const scenario=[
    [()=>({ok:false,status:401,text:async()=>'{"secret":"synthetic-key"}'}),'PROVIDER_AUTH'],
    [()=>({ok:false,status:429,text:async()=>''}),'PROVIDER_LIMIT'],
    [()=>fixture({status:'completed',output:[{content:[{type:'refusal',refusal:'private'}]}]}),'MODEL_REFUSAL'],
    [()=>fixture({status:'incomplete',output:[]}),'INCOMPLETE_ANSWER'],
    [()=>fixture({status:'completed',output:[]}),'EMPTY_ANSWER'],
    [()=>({ok:true,status:200,text:async()=>'<html>private</html>'}),'INVALID_RESPONSE'],
  ];
  for(const [response,code]of scenario) {
    const service=createAIService({config:configured('openai'),buildContext,fetcher:async()=>response()});
    await assert.rejects(service.chat({question:'Lịch sử?'}),error=>error.code===code && !/synthetic-key|private/.test(error.message));
  }
  const gemini=createAIService({config:configured('gemini'),buildContext,fetcher:async()=>fixture({promptFeedback:{blockReason:'SAFETY'}})});
  await assert.rejects(gemini.chat({question:'Lịch sử?'}),error=>error.code==='MODEL_REFUSAL');
});

test('timeouts and caller cancellation abort the upstream fetch with useful errors',async()=>{
  const wait=(_url,{signal})=>new Promise((resolve,reject)=>{const fail=()=>reject(new Error('upstream synthetic-key'));if(signal.aborted)fail();else signal.addEventListener('abort',fail,{once:true});});
  const service=createAIService({config:{...configured('openai'),timeoutMs:20},buildContext,fetcher:wait});
  await assert.rejects(service.chat({question:'Apollo?'}),error=>error.code==='AI_TIMEOUT' && error.status===504);
  const abort=new AbortController();abort.abort();
  await assert.rejects(service.chat({question:'Apollo?'},{signal:abort.signal}),error=>error.code==='CANCELLED');
});

test('upstream diagnostics identify location failures without logging credentials or user content',async()=>{
  const records=[];
  const service=createAIService({config:configured('gemini'),buildContext,onProviderError:record=>records.push(record),fetcher:async()=>({ok:false,status:400,text:async()=>JSON.stringify({error:{status:'FAILED_PRECONDITION',message:'User location is not supported. synthetic-key-for-isolated-test private question'}})})});
  await assert.rejects(service.chat({question:'private question'}),error=>error.code==='PROVIDER_LOCATION_UNSUPPORTED' && error.status===503 && /vùng triển khai/.test(error.message) && !/synthetic-key|private question/.test(error.message));
  assert.deepEqual(records,[{provider:'gemini',model:'gemini-3.1-flash-lite',httpStatus:400,reason:'LOCATION_UNSUPPORTED',providerStatus:'FAILED_PRECONDITION'}]);
  assert.doesNotMatch(JSON.stringify(records),/synthetic-key|private question/);
});

test('location diagnostics require an explicit unsupported location rather than an incidental region mention',async()=>{
  for(const [message,reason,code]of [
    ['This country is currently not supported.','LOCATION_UNSUPPORTED','PROVIDER_LOCATION_UNSUPPORTED'],
    ['Unsupported region.','LOCATION_UNSUPPORTED','PROVIDER_LOCATION_UNSUPPORTED'],
    ['Invalid location parameter.','REQUEST_REJECTED','PROVIDER_ERROR'],
    ['The model is not supported; check your region setting.','REQUEST_REJECTED','PROVIDER_ERROR'],
    ['Free tier is not available in your country. Enable billing.','BILLING_REQUIRED','PROVIDER_ERROR'],
  ]) {
    const records=[];
    const service=createAIService({config:configured('gemini'),buildContext,onProviderError:record=>records.push(record),fetcher:async()=>({ok:false,status:400,text:async()=>JSON.stringify({error:{status:'FAILED_PRECONDITION',message}})})});
    await assert.rejects(service.chat({question:'Apollo?'}),error=>error.code===code);
    assert.equal(records[0].reason,reason,message);
  }
});

test('.env loader is allowlisted, preserves existing env, and never evaluates values',async()=>{
  const temp=await mkdtemp(path.join(os.tmpdir(),'timeline-env-test-'));
  try {
    const filename=path.join(temp,'.env');
    await writeFile(filename,'OPENAI_API_KEY="synthetic-key"\nOPENAI_MODEL=gpt-5.4-mini\nAI_PROVIDER=gemini # comment\nPATH=malicious\nGEMINI_API_KEY=$(do-not-execute)\n');
    const target={OPENAI_API_KEY:'already-set'};
    await loadServerEnv(filename,target);
    assert.equal(target.OPENAI_API_KEY,'already-set');assert.equal(target.AI_PROVIDER,'gemini');
    assert.equal(target.GEMINI_API_KEY,'$(do-not-execute)');assert.equal(target.PATH,undefined);
    await loadServerEnv(path.join(temp,'missing.env'),target);
  }finally{await rm(temp,{recursive:true,force:true});}
});

async function withServer(options,run) {
  const {server}=await createTimelineServer({env:{},buildContext,catalog:{events:[],lessons:[]},...options});
  server.listen(0,'127.0.0.1');await once(server,'listening');
  try{await run(`http://127.0.0.1:${server.address().port}`);}
  finally{await new Promise(resolve=>server.close(resolve));}
}

test('HTTP API protects origins, validates methods/body and keeps server files private',async()=>{
  await withServer({},async base=>{
    const status=await fetch(`${base}/api/ai/status`);
    assert.equal(status.status,200);assert.equal((await status.json()).configured,false);
    const post=(body,headers={})=>fetch(`${base}/api/ai/chat`,{method:'POST',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(body)});
    assert.equal((await post({question:'Apollo?'},{Origin:'https://unrelated.invalid'})).status,403);
    assert.equal((await post({question:'Apollo?'},{'Sec-Fetch-Site':'cross-site'})).status,403);
    assert.equal((await fetch(`${base}/api/ai/chat`)).status,405);
    const missing=await post({question:'Apollo?'});assert.equal(missing.status,503);assert.equal((await missing.json()).error.code,'NOT_CONFIGURED');
    assert.equal((await post({question:'x'.repeat(30000)})).status,413);
    assert.equal((await fetch(`${base}/api/ai/chat`,{method:'POST',body:'question'})).status,415);
    for(const filename of ['/server/ai-service.mjs','/server/history-context.mjs','/.env','/.env.example','/node_modules/playwright/package.json','/tests/ai-service.test.mjs','/server.mjs']) assert.equal((await fetch(`${base}${filename}`)).status,403,filename);
    assert.equal((await fetch(`${base}/index.html`)).status,200);
    assert.equal((await fetch(`${base}/assets/data/seed.json`)).status,200);
  });
});

test('HTTP chat returns real injected provider output and limits repeated requests',async()=>{
  await withServer({env:{OPENAI_API_KEY:'synthetic-key-for-isolated-test'},fetcher:async()=>fixture(openAIAnswer)},async base=>{
    const post=()=>fetch(`${base}/api/ai/chat`,{method:'POST',headers:{'Content-Type':'application/json',Origin:base},body:JSON.stringify({question:'Apollo?'})});
    const first=await post();assert.equal(first.status,200);assert.match((await first.json()).answer,/1969/);
    for(let i=1;i<12;i++){const response=await post();assert.equal(response.status,200);await response.arrayBuffer();}
    const limited=await post();assert.equal(limited.status,429);assert.equal((await limited.json()).error.code,'RATE_LIMITED');
  });
});
