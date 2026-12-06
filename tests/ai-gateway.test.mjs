import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { once } from 'node:events';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createTimelineServer, loadServerEnv } from '../server.mjs';
import { readGatewayConfig, readListenHost } from '../server/gateway-config.mjs';

const publicOrigin = 'https://timeline-ai.example.test';
const websiteOrigin = 'https://history.example.test';
const answer = {status:'completed',output:[{type:'message',content:[{type:'output_text',text:'Phản hồi từ mô hình kiểm tra.'}]}]};

async function withGateway(run, env = {}) {
  let calls = 0;
  const {server} = await createTimelineServer({
    env:{OPENAI_API_KEY:'synthetic-gateway-key',AI_PUBLIC_ORIGIN:publicOrigin,AI_ALLOWED_ORIGINS:websiteOrigin,...env},
    catalog:{events:[],lessons:[]},
    buildContext:()=>({context:'',sources:[]}),
    fetcher:async()=>{calls++;return {ok:true,status:200,text:async()=>JSON.stringify(answer)};},
  });
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  const port = server.address().port;
  const request = ({method='GET',pathname='/api/ai/status',headers={},body}={}) => new Promise((resolve,reject)=>{
    const connection = http.request({hostname:'127.0.0.1',port,path:pathname,method,headers:{Host:new URL(publicOrigin).host,...headers}},response=>{
      const chunks = [];
      response.on('data',chunk=>chunks.push(chunk));
      response.once('end',()=>resolve({status:response.statusCode,headers:response.headers,text:Buffer.concat(chunks).toString('utf8')}));
    });
    connection.once('error',reject);
    connection.end(body);
  });
  try { await run({request,calls:()=>calls,port}); }
  finally { await new Promise(resolve=>server.close(resolve)); }
}

const chat = (origin=websiteOrigin) => ({method:'POST',pathname:'/api/ai/chat',headers:{Origin:origin,'Content-Type':'application/json','Sec-Fetch-Site':'cross-site'},body:JSON.stringify({question:'Giải thích một sự kiện.'})});

test('gateway configuration accepts explicit public origins and safe bind addresses',()=>{
  assert.equal(readListenHost(),'127.0.0.1');
  for (const host of ['127.0.0.1','0.0.0.0','::','::1','localhost']) assert.equal(readListenHost(host),host);
  for (const host of ['https://example.test','0.0.0.0:4173','example.test','[::1]']) assert.throws(()=>readListenHost(host));
  const config = readGatewayConfig({HOST:'0.0.0.0',AI_PUBLIC_ORIGIN:publicOrigin,AI_ALLOWED_ORIGINS:`${websiteOrigin},https://other.example.test`});
  assert.equal(config.host,'0.0.0.0');
  assert.equal(config.publicHost,'timeline-ai.example.test');
  assert(config.allowedOrigins.has(publicOrigin));
  assert(config.allowedOrigins.has(websiteOrigin));
  assert.equal(readGatewayConfig({RENDER_EXTERNAL_URL:publicOrigin}).publicOrigin,publicOrigin);
  assert.equal(readGatewayConfig({AI_PUBLIC_ORIGIN:websiteOrigin,RENDER_EXTERNAL_URL:publicOrigin}).publicOrigin,websiteOrigin);
  assert.throws(()=>readGatewayConfig({RENDER_EXTERNAL_URL:'https://example.test/path'}));
  assert.equal(readGatewayConfig({AI_PUBLIC_ORIGIN:'http://127.0.0.1:4181'}).publicOrigin,'http://127.0.0.1:4181');
  for (const value of ['*','null','http://remote.example.test','https://name:secret@example.test','https://example.test/path','https://example.test/path/..','https://example.test?token=x','https://example.test#x']) {
    assert.throws(()=>readGatewayConfig({AI_PUBLIC_ORIGIN:value}));
    assert.throws(()=>readGatewayConfig({AI_ALLOWED_ORIGINS:value}));
  }
  assert.throws(()=>readGatewayConfig({AI_ALLOWED_ORIGINS:`${websiteOrigin},`}));
});

test('Render-injected origin enables public health checks and browser chat without custom origin override',async()=>{
  await withGateway(async({request,calls})=>{
    const probe = await request();
    assert.equal(probe.status,200);
    const result = await request(chat(publicOrigin));
    assert.equal(result.status,200);
    assert.equal(result.headers['access-control-allow-origin'],publicOrigin);
    assert.equal(calls(),1);
  },{AI_PUBLIC_ORIGIN:'',RENDER_EXTERNAL_URL:publicOrigin,AI_ALLOWED_ORIGINS:''});
});

test('public same-origin and allowed static website can read status and chat without seeing model key',async()=>{
  await withGateway(async({request,calls})=>{
    for (const origin of [publicOrigin,websiteOrigin]) {
      const status = await request({headers:{Origin:origin,'Sec-Fetch-Site':origin===publicOrigin?'same-origin':'cross-site'}});
      assert.equal(status.status,200);
      assert.equal(status.headers['access-control-allow-origin'],origin);
      assert.equal(status.headers.vary,'Origin');
      assert.equal(status.headers['access-control-allow-credentials'],undefined);
      assert.equal(JSON.parse(status.text).configured,true);
      assert.doesNotMatch(status.text,/synthetic-gateway-key|Bearer/);
      const result = await request(chat(origin));
      assert.equal(result.status,200);
      assert.equal(result.headers['access-control-allow-origin'],origin);
      assert.match(JSON.parse(result.text).answer,/mô hình kiểm tra/);
      assert.doesNotMatch(result.text,/synthetic-gateway-key|Bearer/);
    }
    assert.equal(calls(),2);
  });
});

test('CORS preflight validates method and headers and never consumes model quota or request slots',async()=>{
  await withGateway(async({request,calls})=>{
    for (let index=0;index<14;index++) {
      const preflight = await request({method:'OPTIONS',pathname:'/api/ai/chat',headers:{Origin:websiteOrigin,'Sec-Fetch-Site':'cross-site','Access-Control-Request-Method':'POST','Access-Control-Request-Headers':'content-type'}});
      assert.equal(preflight.status,204);
      assert.equal(preflight.headers['access-control-allow-origin'],websiteOrigin);
      assert.equal(preflight.headers['access-control-allow-methods'],'GET, POST, OPTIONS');
      assert.equal(preflight.headers['access-control-allow-credentials'],undefined);
    }
    const statusPreflight = await request({method:'OPTIONS',headers:{Origin:websiteOrigin,'Access-Control-Request-Method':'GET'}});
    assert.equal(statusPreflight.status,204);
    const unsupportedMethod = await request({method:'OPTIONS',pathname:'/api/ai/chat',headers:{Origin:websiteOrigin,'Access-Control-Request-Method':'DELETE'}});
    assert.equal(unsupportedMethod.status,405);
    const unsupportedHeader = await request({method:'OPTIONS',pathname:'/api/ai/chat',headers:{Origin:websiteOrigin,'Access-Control-Request-Method':'POST','Access-Control-Request-Headers':'authorization, content-type'}});
    assert.equal(unsupportedHeader.status,403);
    assert.equal(calls(),0);
    assert.equal((await request(chat())).status,200);
    assert.equal(calls(),1);
  });
});

test('untrusted hosts and origins cannot call model or receive a permissive CORS header',async()=>{
  await withGateway(async({request,calls})=>{
    for (const origin of ['https://unrelated.example.test','null','https://history.example.test.evil.test',`${websiteOrigin}/path`]) {
      const result = await request(chat(origin));
      assert.equal(result.status,403,origin);
      assert.equal(result.headers['access-control-allow-origin'],undefined);
      assert.equal(result.headers.vary,'Origin');
    }
    const wrongHost = await request({...chat(),headers:{...chat().headers,Host:'unrelated.example.test','X-Forwarded-Host':new URL(publicOrigin).host}});
    assert.equal(wrongHost.status,403);
    assert.equal(wrongHost.headers['access-control-allow-origin'],undefined);
    const noOrigin = chat();delete noOrigin.headers.Origin;
    assert.equal((await request(noOrigin)).status,403);
    assert.equal((await request({method:'OPTIONS',pathname:'/api/ai/chat',headers:{'Access-Control-Request-Method':'POST'}})).status,403);
    assert.equal(calls(),0);
    assert.equal((await request()).status,200,'Status accepts public health probes without Origin');
  });
});

test('loopback defaults keep existing same-origin behavior and reject cross-site requests',async()=>{
  await withGateway(async({request,calls,port})=>{
    const host = `127.0.0.1:${port}`;
    const localChat = chat(`http://${host}`);
    localChat.headers = {...localChat.headers,Host:host,'Sec-Fetch-Site':'same-origin'};
    assert.equal((await request(localChat)).status,200);
    const crossing = await request({...localChat,headers:{...localChat.headers,'Sec-Fetch-Site':'cross-site'}});
    assert.equal(crossing.status,403);
    assert.equal(calls(),1);
  },{AI_PUBLIC_ORIGIN:'',AI_ALLOWED_ORIGINS:''});
});

test('.env loader recognizes only the new allowlisted gateway values',async()=>{
  const temp = await mkdtemp(path.join(os.tmpdir(),'timeline-gateway-env-'));
  try {
    const filename = path.join(temp,'.env');
    await writeFile(filename,`HOST=0.0.0.0\nAI_PUBLIC_ORIGIN=${publicOrigin}\nAI_ALLOWED_ORIGINS=${websiteOrigin}\nHTTP_PROXY=ignored\n`);
    const target = {};
    await loadServerEnv(filename,target);
    assert.deepEqual(target,{HOST:'0.0.0.0',AI_PUBLIC_ORIGIN:publicOrigin,AI_ALLOWED_ORIGINS:websiteOrigin});
  } finally { await rm(temp,{recursive:true,force:true}); }
});
