/* Real browser UI, deterministic provider fixtures. No paid or live model calls. */
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = process.env.TIMELINE_BASE || 'http://127.0.0.1:4181/';
const out = path.resolve(__dirname,'../.preview/ai-chat');

(async()=>{
  await fs.mkdir(out,{recursive:true});
  const browser = await chromium.launch({headless:true,...(process.env.PLAYWRIGHT_CHANNEL ? {channel:process.env.PLAYWRIGHT_CHANNEL} : {})});
  const context = await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'reduce'});
  await context.addCookies([{name:'timeline-session-fixture',value:'synthetic-session',url:new URL(base).origin}]);
  let configured=false;
  let scenario='success';
  let release;
  let statusRequests=0;
  let gatewayOrigin='';
  const statusUrls=[];
  const postRequests=[];
  const posted=[];
  const checks=[];
  const errors=[];
  const answer='Câu trả lời AI kiểm tra. Đối chiếu học liệu [1] và [6].\n<img src=x onerror="window.__aiInjected=1">';
  const sources=Array.from({length:6},(_,index)=>({id:`e${index+1}`,title:`Nguồn kiểm tra ${index+1}`,kind:'event',href:`./museum.html?event=e${index+1}`,url:'https://baotanglichsu.vn/vi'}));
  const configSource=await fs.readFile(path.resolve(__dirname,'../js/ai-config.js'),'utf8');
  const corsHeaders={'Access-Control-Allow-Origin':new URL(base).origin,'Access-Control-Allow-Methods':'GET, POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type'};
  await context.route('**/js/ai-config.js*',route=>route.fulfill({contentType:'text/javascript; charset=utf-8',body:configSource.replace("export const AI_API_BASE_URL = '';",`export const AI_API_BASE_URL = ${JSON.stringify(gatewayOrigin)};`)}));
  await context.route('**/api/ai/status',route=>{statusRequests++;statusUrls.push(route.request().url());return route.fulfill({headers:corsHeaders,json:{configured,provider:'openai',model:'fixture-model',mode:configured?'ai':'local'}});});
  await context.route('**/api/ai/chat',async route=>{
    if(route.request().method()==='OPTIONS')return route.fulfill({status:204,headers:corsHeaders});
    postRequests.push({url:route.request().url(),headers:route.request().headers()});
    posted.push(route.request().postDataJSON());
    if(scenario==='delay')await new Promise(resolve=>{release=resolve;});
    if(scenario==='quota')return route.fulfill({status:429,headers:corsHeaders,json:{error:{code:'RATE_LIMIT',message:'Đã đạt giới hạn yêu cầu. Chờ một lúc rồi thử lại.'}}});
    if(scenario==='unconfigured')return route.fulfill({status:503,headers:corsHeaders,json:{error:{code:'NOT_CONFIGURED',message:'AI hiện chưa khả dụng. Bạn có thể tra cứu học liệu.'}}});
    return route.fulfill({headers:corsHeaders,json:{mode:'ai',answer,sources,provider:'openai',model:'fixture-model'}}).catch(()=>{});
  });
  const page=await context.newPage();
  page.on('pageerror',error=>errors.push(error.message));
  const open=async()=>{
    await page.locator('[data-ai-chat-open]').click();
    await page.locator('[data-ai-chat-dialog][open]').waitFor();
    await page.locator('[data-ai-recheck]:not([disabled])').waitFor();
  };
  const send=async question=>{
    await page.locator('[data-ai-question]').fill(question);
    await page.locator('[data-ai-send]').click();
    await page.locator('[data-ai-messages][aria-busy="false"]').waitFor();
  };
  try{
    await page.goto(new URL('museum.html?event=e102&mode=exhibit',base).href);
    await page.locator('.museum-story h2').waitFor();
    await page.locator('[data-ai-chat-open]').waitFor();
    assert.equal(statusRequests,0,'Opening a page never calls AI status or sends a conversation');
    assert.equal(posted.length,0);
    await open();
    assert.equal(await page.locator('[data-ai-mode="ai"]').isDisabled(),true);
    assert.equal(await page.locator('[data-ai-mode="local"]').getAttribute('aria-pressed'),'true');
    await send('Apollo 11');
    assert.match(await page.locator('[data-ai-messages]').innerText(),/Apollo 11[\s\S]*chưa phải câu trả lời do AI tạo/);
    assert.equal(posted.length,0,'Local retrieval never invokes the provider endpoint');
    checks.push('Missing API configuration remains honest and supports explicitly labelled local retrieval');
    await page.locator('[data-ai-clear]').click();
    assert.equal(await page.locator('.ai-chat-message').count(),0);
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('[data-ai-chat-dialog]').evaluate(dialog=>dialog.open),false);
    assert.equal(await page.locator('[data-ai-chat-open]').evaluate(button=>document.activeElement===button),true);
    checks.push('Clear removes transcript; Escape closes native dialog and restores launch-button focus');

    configured=true;
    await page.goto(new URL('curriculum.html?lesson=g10-15',base).href);
    await page.locator('[data-reader-title]').waitFor();
    await open();
    assert.equal(await page.locator('[data-ai-mode="ai"]').getAttribute('aria-pressed'),'true');
    assert.match(await page.locator('[data-ai-context]').textContent(),/Văn minh Chăm-pa/);
    await page.evaluate(()=>{const field=document.createElement('input');field.name='private-teacher-grade';field.value='PRIVATE_TEACHER_GRADE';document.body.append(field);});
    await page.locator('[data-ai-suggestion]').first().click();
    assert.match(await page.locator('[data-ai-question]').inputValue(),/Văn minh Chăm-pa/);
    assert.equal(posted.length,0,'Question suggestions only prefill for review');
    await send('Giải thích văn minh Chăm-pa.');
    assert.match(postRequests[0].headers.cookie || '',/timeline-session-fixture=synthetic-session/,'Same-origin gateway calls preserve the website session required by Qoder');
    assert.match(await page.locator('[data-ai-messages]').innerText(),/Câu trả lời AI kiểm tra/);
    assert.deepEqual(Object.keys(posted[0]).sort(),['eventId','lessonId','messages','question']);
    assert.equal(posted[0].lessonId,'g10-15');
    assert.equal(posted[0].eventId,'');
    assert.deepEqual(posted[0].messages,[]);
    assert(!JSON.stringify(posted[0]).includes('PRIVATE_TEACHER_GRADE'));
    assert.equal(await page.evaluate(()=>window.__aiInjected),undefined);
    assert.equal(await page.locator('.ai-chat-answer img').count(),0);
    assert.equal(await page.locator('.ai-chat-references>div').count(),6);
    assert.match(await page.locator('.ai-chat-references>div').last().innerText(),/^\[6\] Nguồn kiểm tra 6/);
    checks.push('Configured chat sends only reviewed question, bounded history and selected public IDs; all six citations render and model HTML stays text');

    await send('Vì sao?');
    assert.equal(posted[1].messages.length,2);
    assert.equal(posted[1].messages[0].role,'user');
    assert.equal(posted[1].messages[1].role,'assistant');
    assert(posted[1].messages.every(message=>message.content.length<=1600));
    checks.push('Follow-up replays only bounded user and assistant messages');

    scenario='quota';
    await send('Thử giới hạn');
    assert.match(await page.locator('.ai-chat-message.is-error').last().innerText(),/Đã đạt giới hạn yêu cầu/);
    await page.locator('[data-ai-retry]').last().click();
    assert.equal(await page.locator('[data-ai-question]').inputValue(),'Thử giới hạn');
    assert.equal(posted.length,3,'Retry fills the question rather than making another request');
    checks.push('Provider failure stays visible without a silent local fallback; retry remains a deliberate action');

    scenario='unconfigured';
    await send('Câu hỏi khi AI mất kết nối');
    assert.match(await page.locator('.ai-chat-message.is-error').last().innerText(),/AI hiện chưa khả dụng/);
    assert.equal(await page.locator('[data-ai-mode="ai"]').isDisabled(),true);
    assert.equal(await page.locator('[data-ai-mode="local"]').getAttribute('aria-pressed'),'true');
    assert.equal(await page.locator('.ai-chat-speaker').filter({hasText:'TRA CỨU HỌC LIỆU · KHÔNG DÙNG AI'}).count(),0,'The failed AI question is not silently looked up locally');
    const postsAfterUnconfigured=posted.length;
    await send('Apollo 11');
    assert.equal(posted.length,postsAfterUnconfigured,'The next explicit submission uses the selected local mode');
    assert.match(await page.locator('[data-ai-messages]').innerText(),/Apollo 11[\s\S]*chưa phải câu trả lời do AI tạo/);
    checks.push('Losing AI configuration shows the current failure and selects local mode only for the next user submission');
    scenario='success';
    await page.locator('[data-ai-recheck]').click();
    await page.locator('[data-ai-mode="ai"]:not([disabled])').waitFor();
    await page.locator('[data-ai-mode="ai"]').click();

    scenario='delay';
    await page.locator('[data-ai-question]').fill('Yêu cầu cần dừng');
    await page.locator('[data-ai-send]').click();
    await page.waitForFunction(()=>document.querySelector('[data-ai-messages]').getAttribute('aria-busy')==='true');
    while(!release)await new Promise(resolve=>setTimeout(resolve,20));
    await page.locator('[data-ai-stop]').click();
    await page.locator('[data-ai-messages][aria-busy="false"]').waitFor();
    assert.match(await page.locator('.ai-chat-message.is-error').last().innerText(),/Đã dừng yêu cầu/);
    release();release=null;
    assert.equal(await page.locator('[data-ai-question]').isEnabled(),true);
    checks.push('Stopping aborts the request and returns input controls to an editable state');

    scenario='success';
    await page.locator('[data-ai-clear]').click();
    await send('Bắt đầu lại');
    assert.deepEqual(posted.at(-1).messages,[]);
    await page.keyboard.press('Escape');
    await page.locator('[data-open-lesson="g10-05"]').click();
    await open();
    await send('Tóm tắt bài này');
    assert.equal(posted.at(-1).lessonId,'g10-05','Changing lessons updates context rather than reusing a stale ID');
    await page.keyboard.press('Escape');
    await page.evaluate(()=>document.dispatchEvent(new CustomEvent('timeline:ask-ai',{detail:{question:'Câu hỏi từ hồ sơ',eventId:'ignored-stale'}})));
    assert.equal(await page.locator('[data-ai-question]').inputValue(),'Câu hỏi từ hồ sơ');
    assert.equal(await page.locator('[data-ai-chat-dialog]').evaluate(dialog=>dialog.open),true);
    checks.push('Clear resets sent history; changing lesson refreshes IDs; document event opens and prefills without sending');

    for(const width of [320,390,768,1440]){
      await page.setViewportSize({width,height:900});
      const geometry=await page.locator('[data-ai-chat-dialog]').evaluate(dialog=>{const rect=dialog.getBoundingClientRect();return {left:rect.left,right:rect.right,bottom:rect.bottom,top:rect.top,width:innerWidth,height:innerHeight,scroll:document.documentElement.scrollWidth};});
      assert(geometry.left>=0&&geometry.right<=geometry.width+1&&geometry.bottom<=geometry.height+1&&geometry.top>=0,JSON.stringify(geometry));
      assert(geometry.scroll<=geometry.width+1,JSON.stringify(geometry));
      if(width===320||width===1440)await page.screenshot({path:path.join(out,`chat-${width}.png`)});
      checks.push(`Chat dialog fits ${width}px without page overflow`);
    }

    await page.keyboard.press('Escape');
    gatewayOrigin='https://timeline-ai.example.test';
    await context.addCookies([{name:'gateway-session',value:'PRIVATE_GATEWAY_COOKIE',url:gatewayOrigin}]);
    const statusBeforeGateway=statusRequests;
    const postsBeforeGateway=posted.length;
    await page.goto(new URL('curriculum.html?lesson=g10-15',base).href);
    await page.locator('[data-reader-title]').waitFor();
    await page.locator('[data-ai-chat-open]').waitFor();
    assert.equal(statusRequests,statusBeforeGateway,'A configured external gateway is not contacted until chat opens');
    assert.equal(posted.length,postsBeforeGateway);
    await open();
    assert.equal(statusUrls.at(-1),`${gatewayOrigin}/api/ai/status`);
    assert.equal(await page.locator('[data-ai-mode="ai"]').getAttribute('aria-pressed'),'true');
    await page.evaluate(()=>{
      localStorage.setItem('private-gateway-fixture','PRIVATE_LOCAL_STORAGE');
      const field=document.createElement('input');field.name='private-teacher-note';field.value='PRIVATE_TEACHER_NOTE';document.body.append(field);
    });
    await send('Giải thích bài Chăm-pa qua kết nối AI.');
    assert.equal(postRequests.at(-1).url,`${gatewayOrigin}/api/ai/chat`);
    assert.equal(postRequests.at(-1).headers.cookie,undefined,'Gateway cookies are omitted from chat requests');
    assert.deepEqual(Object.keys(posted.at(-1)).sort(),['eventId','lessonId','messages','question']);
    assert.equal(posted.at(-1).lessonId,'g10-15');
    assert.doesNotMatch(JSON.stringify(posted.at(-1)),/PRIVATE_LOCAL_STORAGE|PRIVATE_TEACHER_NOTE|PRIVATE_GATEWAY_COOKIE/);
    const citation=await page.locator('.ai-chat-references>div>a').first().getAttribute('href');
    assert.equal(citation,new URL('museum.html?event=e1',base).href,'Public learning references stay on the website rather than moving to the API origin');
    checks.push('Configured external HTTPS gateway receives only public chat fields after opening; cookies and private page/storage fields are omitted and citations stay on the website');

    await page.keyboard.press('Escape');
    gatewayOrigin='https://timeline-ai.example.test/private?key=invalid';
    const statusBeforeInvalid=statusRequests;
    const postsBeforeInvalid=posted.length;
    await page.goto(new URL('museum.html?event=e102&mode=exhibit',base).href);
    await page.locator('.museum-story h2').waitFor();
    await open();
    assert.match(await page.locator('[data-ai-status]').innerText(),/Kết nối AI của website chưa hợp lệ/);
    assert.equal(await page.locator('[data-ai-mode="ai"]').isDisabled(),true);
    await page.locator('[data-ai-recheck]').click();
    await send('Apollo 11');
    assert.match(await page.locator('[data-ai-messages]').innerText(),/Apollo 11[\s\S]*chưa phải câu trả lời do AI tạo/);
    assert.equal(statusRequests,statusBeforeInvalid,'Invalid gateway configuration never sends even a status request');
    assert.equal(posted.length,postsBeforeInvalid,'Invalid gateway configuration cannot receive a question');
    checks.push('Invalid gateway origin remains disabled with a clear Vietnamese message; repeat checking and local lookup send no API requests');

    assert.deepEqual(errors,[]);
    const report={checkedAt:new Date().toISOString(),base,fixtureProvider:true,checks,errors,providerRequests:posted.length};
    await fs.writeFile(path.join(out,'report.json'),JSON.stringify(report,null,2));
    console.log(JSON.stringify(report,null,2));
  }finally{
    release?.();
    await browser.close();
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
