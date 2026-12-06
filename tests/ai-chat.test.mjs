import test from 'node:test';
import assert from 'node:assert/strict';
import { safeAiReference, aiConversationHistory, initAiChat } from '../js/ai-chat.js';
import { AI_API_BASE_URL, aiApiEndpoint } from '../js/ai-config.js';

const base = 'https://example.test/timeline/curriculum.html?lesson=g10-15';

test('AI gateway endpoints preserve a project-relative default and select only a configured origin', () => {
  assert.equal(AI_API_BASE_URL,'');
  assert.equal(aiApiEndpoint('status',{pageUrl:base}),'./api/ai/status');
  assert.equal(aiApiEndpoint('chat',{baseUrl:'  ',pageUrl:base}),'./api/ai/chat');
  assert.equal(aiApiEndpoint('status',{baseUrl:'https://ai.example.test',pageUrl:base}),'https://ai.example.test/api/ai/status');
  assert.equal(aiApiEndpoint('chat',{baseUrl:'https://ai.example.test:8443/',pageUrl:base}),'https://ai.example.test:8443/api/ai/chat');
  assert.throws(()=>aiApiEndpoint('private',{baseUrl:'https://ai.example.test',pageUrl:base}),/chưa hợp lệ/);
  assert.equal(aiApiEndpoint('chat',{pathPrefix:'/functions/v1/app/ai',pageUrl:base}),'./functions/v1/app/ai/chat');
  assert.equal(aiApiEndpoint('status',{pathPrefix:'/functions/v1/app/ai',baseUrl:'https://site.qoder.website',pageUrl:base}),'https://site.qoder.website/functions/v1/app/ai/status');
  assert.throws(()=>aiApiEndpoint('chat',{pathPrefix:'/private',pageUrl:base}),/chưa hợp lệ/);
});

test('AI gateway validation rejects credentials, paths, queries, fragments and insecure public destinations', () => {
  for (const baseUrl of [null,{},'//ai.example.test','./api','https://','javascript:alert(1)','https://user:secret@ai.example.test','https://ai.example.test/prefix','https://ai.example.test/?key=secret','https://ai.example.test/#fragment','https://ai.example.test/../','https://ai.example.test\\path','https://ai.example.test\n/api','http://ai.example.test','http://localhost:4182','http://127.0.0.1:4182','http://[::1]:4182']) {
    // Dot-segments that normalize to an origin are rejected along with other paths.
    assert.throws(()=>aiApiEndpoint('chat',{baseUrl,pageUrl:base}),/chưa hợp lệ/,String(baseUrl));
  }
});

test('the deployed Singapore website uses the Oregon API while local and API-site previews stay same-origin', () => {
  for (const endpoint of ['status','chat']) {
    assert.equal(aiApiEndpoint(endpoint,{pageUrl:'https://timeline-edu.onrender.com/curriculum.html?lesson=g10-15'}),`https://timeline-history-ai-us.onrender.com/api/ai/${endpoint}`);
    for (const pageUrl of ['http://127.0.0.1:4182/','https://timeline-history-ai-us.onrender.com/','https://timeline-edu.onrender.com.evil.test/']) {
      assert.equal(aiApiEndpoint(endpoint,{pageUrl}),`./api/ai/${endpoint}`);
    }
  }
  assert.equal(aiApiEndpoint('chat',{baseUrl:'https://override.example.test',pageUrl:'https://timeline-edu.onrender.com/'}),'https://override.example.test/api/ai/chat');
});

test('HTTP loopback gateway is allowed only while the website is itself HTTP loopback', () => {
  for (const host of ['localhost','127.0.0.1','[::1]']) {
    assert.equal(aiApiEndpoint('chat',{baseUrl:`http://${host}:4182`,pageUrl:'http://127.0.0.1:4181/index.html'}),`http://${host}:4182/api/ai/chat`);
    assert.throws(()=>aiApiEndpoint('chat',{baseUrl:`http://${host}:4182`,pageUrl:'https://localhost/index.html'}),/chưa hợp lệ/);
  }
  assert.throws(()=>aiApiEndpoint('chat',{baseUrl:'http://ai.example.test',pageUrl:'http://localhost:4181/index.html'}),/chưa hợp lệ/);
});

test('AI widget imports without browser state and keeps only bounded conversational roles', () => {
  assert.equal(typeof initAiChat,'function');
  for (const malformed of [null,undefined,{},'question']) assert.deepEqual(aiConversationHistory(malformed),[]);
  const raw = [
    {role:'system',content:'not from UI'},
    ...Array.from({length:12},(_,index)=>({role:index%2 ? 'assistant' : 'user',content:String(index).repeat(2000),extra:'not copied'})),
    {role:'tool',content:'not accepted'},
    {role:'user',content:'   '},
    {role:'assistant',content:123},
  ];
  const copy = JSON.stringify(raw);
  const result = aiConversationHistory(raw);
  assert.equal(result.length,8);
  assert.ok(result.every(message=>['user','assistant'].includes(message.role) && message.content.length<=1600));
  assert.deepEqual(Object.keys(result[0]),['role','content']);
  assert.equal(result[0].content,'4'.repeat(1600));
  assert.equal(JSON.stringify(raw),copy,'History preparation never mutates the transcript');
});

test('AI source links permit HTTPS, reject credentials and active or insecure protocols', () => {
  assert.equal(safeAiReference('https://whc.unesco.org/en/list/949/'),'https://whc.unesco.org/en/list/949/');
  for (const value of ['javascript:alert(1)','data:text/html,x','http://remote.test/a','https://name:secret@example.test/a','https://',null,{},'x'.repeat(2001)]) {
    assert.equal(safeAiReference(value),``,String(value).slice(0,40));
  }
});

test('AI internal references stay inside the current project and public history routes', () => {
  assert.equal(safeAiReference('./museum.html?event=e102&period=p8',{local:true,base}),'https://example.test/timeline/museum.html?event=e102&period=p8');
  assert.equal(safeAiReference('./curriculum.html?lesson=g10-15',{local:true,base}),'https://example.test/timeline/curriculum.html?lesson=g10-15');
  assert.equal(safeAiReference('./visitor-preview.html?event=e48',{local:true,base}),'https://example.test/timeline/visitor-preview.html?event=e48');
  for (const value of ['https://evil.test/timeline/museum.html','../museum.html','./teacher-event-manage.html','./settings.html','https://name:secret@example.test/timeline/museum.html','//evil.test/timeline/curriculum.html','javascript:alert(1)']) {
    assert.equal(safeAiReference(value,{local:true,base}),'',value);
  }
  assert.equal(safeAiReference('./museum.html?event=e102',{local:true,base:'http://127.0.0.1:4181/index.html'}),'http://127.0.0.1:4181/museum.html?event=e102');
});
