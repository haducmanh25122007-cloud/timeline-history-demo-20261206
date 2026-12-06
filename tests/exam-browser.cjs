/* Isolated browsers; text exams must not load images or call a live AI provider. */
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

const root = path.resolve(__dirname,'..');
const base = process.env.TIMELINE_BASE || 'http://127.0.0.1:4173/';
const origin = new URL(base).origin;
const out = path.join(root,'.preview','exam');
const ACTIVE = 'timeline-exam-active-v1';
const HISTORY = 'timeline-exam-history-v1';
const checks = [], errors = [], contexts = [];
const ok = name => { checks.push(name); console.log(`PASS ${name}`); };
const examImageRequests = [];

(async()=>{
  await fs.mkdir(out,{recursive:true});
  const data = JSON.parse(await fs.readFile(path.join(root,'assets/data/exams.json'),'utf8'));
  const {createExamAttempt,scorePractice} = await import(pathToFileURL(path.join(root,'js/exam-model.js')).href);
  const official = data.practices.find(item => item.kind === 'official');
  const authored = data.practices.find(item => item.kind === 'authored' && item.curriculum === '2018');
  const legacy = data.practices.find(item => item.kind === 'authored' && item.curriculum === '2006');
  assert(official && authored && legacy,'The shipped inventory must contain the official and both authored structures.');
  assert(!official.answerSheet,'The official paper must use complete text, not an image answer sheet.');
  let aiPosts = 0;
  const browser = await chromium.launch({headless:true,...(process.env.PLAYWRIGHT_CHANNEL ? {channel:process.env.PLAYWRIGHT_CHANNEL} : {})});

  async function fresh({snapshot,storageBlocked=false}={}) {
    const context = await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'reduce'});
    contexts.push(context);
    await context.route('**/*',route=>{
      const request = route.request(), url = new URL(request.url());
      if (request.resourceType() === 'image' && new URL(request.frame().url()).pathname.endsWith('/exam-prep.html')) examImageRequests.push(request.url());
      if (/\/api\/ai\/chat$/.test(url.pathname)) { aiPosts++; return route.fulfill({status:503,json:{error:{code:'TEST_BLOCKED',message:'No provider calls in exam tests.'}}}); }
      if (/\/api\/ai\/status$/.test(url.pathname)) return route.fulfill({json:{configured:false,provider:'gemini',mode:'local'}});
      if (url.origin !== origin && ['http:','https:'].includes(url.protocol)) {
        return route.abort('blockedbyclient');
      }
      return route.continue();
    });
    if (storageBlocked) await context.addInitScript(()=>{
      const originalGet = Storage.prototype.getItem;
      const originalSet = Storage.prototype.setItem;
      const originalRemove = Storage.prototype.removeItem;
      const deny = key => String(key).startsWith('timeline-exam-');
      Storage.prototype.getItem = function(key) { if (deny(key)) throw new DOMException('Blocked fixture','SecurityError'); return originalGet.call(this,key); };
      Storage.prototype.setItem = function(key,value) { if (deny(key)) throw new DOMException('Blocked fixture','QuotaExceededError'); return originalSet.call(this,key,value); };
      Storage.prototype.removeItem = function(key) { if (deny(key)) throw new DOMException('Blocked fixture','SecurityError'); return originalRemove.call(this,key); };
    });
    const page = await context.newPage();
    page.setDefaultTimeout(15000);
    page.on('pageerror',error=>errors.push(error.message));
    if (snapshot) {
      // Set storage from a neutral page: an existing exam's pagehide must not
      // overwrite the deliberately prepared, validated snapshot.
      await page.goto(new URL('index.html',base).href);
      await page.evaluate(({key,value})=>localStorage.setItem(key,JSON.stringify(value)),{key:ACTIVE,value:snapshot});
    }
    await page.goto(new URL('exam-prep.html',base).href);
    await page.locator('.exam-tabs').waitFor();
    return {context,page};
  }

  const readActive = page => page.evaluate(key=>JSON.parse(localStorage.getItem(key)),ACTIVE);
  const readHistory = page => page.evaluate(key=>JSON.parse(localStorage.getItem(key) || '[]'),HISTORY);
  const jump = (page,index) => page.locator(`[data-exam-jump="${index}"]`).click();
  const submit = async page => {
    await page.locator('[data-exam-submit]').click();
    await page.locator('.exam-confirm-dialog[open]').waitFor();
    await page.locator('[data-exam-confirm]').click();
    await page.locator('.exam-score').waitFor();
  };
  async function fits(page,state) {
    for (const width of [320,390,768,1440]) {
      await page.setViewportSize({width,height:950});
      const geometry = await page.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth,
        escaped:[...document.querySelectorAll('.exam-page button,.exam-page select,.exam-question-panel')].filter(element=>{
          const rect=element.getBoundingClientRect();return rect.width && (rect.left < -1 || rect.right > innerWidth+1);
        }).map(element=>element.outerHTML.slice(0,140))}));
      assert(geometry.scroll <= width+1,`${state} ${width}px overflows: ${JSON.stringify(geometry)}`);
      assert.deepEqual(geometry.escaped,[],`${state} ${width}px has offscreen controls`);
      if (width === 320 || width === 1440) await page.screenshot({path:path.join(out,`${state}-${width}.png`),fullPage:true});
    }
    await page.setViewportSize({width:1440,height:1000});
    ok(`${state} fits 320, 390, 768 and 1440px with accessible controls inside the viewport`);
  }

  try {
    const {page} = await fresh();
    assert.equal(await page.locator('.exam-paper-card').count(),5);
    assert.deepEqual(await page.locator('.exam-paper-card .exam-year').allTextContents(),['2026','2025','2024','2023','2022']);
    assert.equal(await page.locator('.nav-item[href="./exam-prep.html"]').count(),1);
    assert.equal(await page.getByRole('combobox',{name:'Năm thi'}).count(),1);
    for (let index=0;index<data.papers.length;index++) {
      const card = page.locator('.exam-paper-card').nth(index), paper = data.papers[index];
      assert.equal(await card.getByRole('link',{name:'Mở đề gốc',exact:true}).getAttribute('href'),paper.source.url);
      assert.equal(await card.getByRole('link',{name:paper.answerKind === 'reference' ? 'Đáp án tham khảo' : 'Đáp án chính thức',exact:true}).getAttribute('href'),paper.answerSource.url);
    }
    await page.getByRole('combobox',{name:'Năm thi'}).selectOption('2026');
    assert.equal(await page.locator('.exam-paper-card').count(),1);
    assert.match(await page.locator('.exam-filter-count').innerText(),/1 hồ sơ.*2026/);
    await page.getByRole('combobox',{name:'Năm thi'}).selectOption('');
    ok('Five yearly source records, official/reference answer labels and 2026 filter render correctly');
    await fits(page,'archive');

    await page.locator(`[data-exam-paper-practice="${official.id}"]`).click();
    assert.equal(await page.locator('[data-exam-choose]').count(),3);
    assert.match(await page.locator('.exam-start-panel').innerText(),/VĂN BẢN/);
    await page.locator('[data-exam-start]').click();
    await page.locator('[data-exam-clock]').waitFor();
    assert.equal(await page.locator('[data-exam-jump]').count(),28);
    assert.equal(await page.getByRole('group',{name:'Chọn một đáp án cho câu 1'}).count(),1);
    for (let index=0;index<official.questions.length;index++) {
      const question = official.questions[index];
      await jump(page,index);
      assert.equal(await page.locator('[data-exam-question-heading]').textContent(),question.prompt,`Question ${index+1} must render its complete prompt.`);
      assert.equal(await page.locator('.exam-page img').count(),0,'The exam page must not use images for question content.');
      assert.equal(await page.locator('[data-exam-paper-page], [data-exam-original]').count(),0);
      assert.equal(await page.locator('.exam-explanation, .exam-statement-feedback').count(),0,'Answers and explanations stay hidden until submission.');
      if (question.type === 'mcq') {
        assert.deepEqual(await page.locator('.exam-option > span').allTextContents(),question.options);
        assert(question.options.every(option=>option.length > 1),'Bare A/B/C/D option placeholders are not full text.');
      } else {
        assert.equal(await page.locator('.exam-passage').textContent(),question.passage,'Every quoted passage and attribution must be included.');
        assert.deepEqual(await page.locator('.exam-statement legend').allTextContents(),question.statements.map((statement,part)=>`${String.fromCharCode(97+part)}. ${statement.text}`));
      }
      assert.doesNotMatch(await page.locator('[data-exam-question]').innerText(),/Phương án [A-D]|Xem mệnh đề trong đề gốc/);
    }
    assert.deepEqual(examImageRequests,[],'Reading all official questions must not request any exam images.');
    await jump(page,0);
    ok('All 28 official questions render full text, all choices and attributed passages without images or pre-submission answers');
    await fits(page,'official-active');

    await page.locator(`[data-exam-answer][value="${official.questions[0].answer}"]`).check();
    await page.locator('[data-exam-flag]').click();
    assert.equal(await page.locator('[data-exam-flag]').getAttribute('aria-pressed'),'true');
    const beforeReload = await readActive(page);
    await page.reload();
    await page.locator('[data-exam-clock]').waitFor();
    const afterReload = await readActive(page);
    assert.equal(afterReload.deadline,beforeReload.deadline,'Reload never grants a new duration.');
    assert.equal(afterReload.startedAt,beforeReload.startedAt);
    assert.equal(afterReload.answers[0],official.questions[0].answer);
    assert.equal(afterReload.flags[0],true);
    assert.equal(await page.locator(`[data-exam-answer][value="${official.questions[0].answer}"]`).isChecked(),true);
    assert.match(await page.locator('[data-exam-jump="0"]').getAttribute('aria-label'),/đã đánh dấu/);
    await jump(page,1);
    await page.locator(`[data-exam-answer][value="${(official.questions[1].answer+1)%4}"]`).check();
    await jump(page,24);
    for (const part of [0,1]) await page.locator(`[data-exam-part="${part}"][value="${official.questions[24].statements[part].answer}"]`).check();
    assert.equal(await page.locator('.exam-statement legend').count(),4);
    assert.match(await page.locator('[data-exam-answer-count]').innerText(),/^2\/28/);
    const partialAttempt = await readActive(page);
    const expectedPartial = scorePractice(official,partialAttempt.answers);
    assert.equal(expectedPartial.score,0.5);
    ok('MCQ, partial true/false and flag persist across reload while keeping the original deadline');

    await page.locator('[data-exam-submit]').click();
    assert.match(await page.locator('.exam-confirm-dialog').innerText(),/26 câu chưa chọn đủ/);
    assert.equal(await page.locator('.exam-confirm-dialog').getAttribute('aria-labelledby'),'exam-confirm-title');
    await page.locator('[data-exam-cancel]').click();
    assert.equal(await page.locator('[data-exam-submit]').evaluate(element=>document.activeElement===element),true);
    assert.equal((await readActive(page)).submittedAt,null);
    await submit(page);
    assert.equal(await page.locator('.exam-score>b').innerText(),'0,5');
    assert.equal(await readActive(page),null);
    const history = await readHistory(page);
    assert.equal(history.length,1);
    assert.equal(history[0].reason,'manual');
    assert.equal(scorePractice(official,history[0].answers).score,expectedPartial.score);
    assert.equal(await page.locator('[data-exam-part]').first().isDisabled(),true);
    assert.equal(await page.locator('[data-exam-flag]').count(),0);
    await jump(page,1);
    assert.equal(await page.locator('[data-exam-answer]').first().isDisabled(),true);
    assert.equal(await page.locator('.exam-option.is-incorrect').count(),1);
    assert.equal(await page.locator('.exam-option.is-correct').count(),1);
    assert.equal(await page.locator('.exam-print-question').count(),28);
    for (let index=0;index<official.questions.length;index++) {
      const question = official.questions[index], printed = page.locator('.exam-print-question').nth(index);
      assert.equal(await printed.locator('h3').textContent(),`${index+1}. ${question.prompt}`);
      if (question.type === 'mcq') assert.deepEqual(await printed.locator('ol > li').allTextContents(),question.options,'Printed MCQ includes all four full options.');
      else {
        assert((await printed.textContent()).includes(question.passage),'Printed true/false includes the full passage and attribution.');
        for (const statement of question.statements) assert((await printed.textContent()).includes(statement.text),'Printed true/false includes every full statement.');
      }
    }
    assert.equal(await page.locator('[data-exam-ask-ai]').count(),0,'Official answer review must not invent AI explanations.');
    assert.equal(await page.locator('.exam-print-sheet').isVisible(),false);
    await page.emulateMedia({media:'print'});
    assert.equal(await page.locator('.exam-print-sheet').isVisible(),true);
    assert.equal(await page.locator('.exam-print-question').last().isVisible(),true);
    assert.match(await page.locator('.exam-print-question').last().innerText(),/28\./);
    await page.emulateMedia({media:'screen'});
    await page.evaluate(()=>{window.print=()=>{window.__examPrintCalls=(window.__examPrintCalls || 0)+1;};});
    await page.locator('[data-exam-print]').click();
    assert.equal(await page.evaluate(()=>window.__examPrintCalls),1);
    ok('Submission confirms incomplete responses, locks answers, matches nonlinear scoring and prints all 28 reviews');
    await fits(page,'official-result');

    await page.locator('[data-exam-view="history"]').click();
    assert.equal(await page.locator('.exam-history-item').count(),1);
    await page.locator('[data-exam-history="0"]').click();
    assert.equal(await page.locator('.exam-score>b').innerText(),'0,5');
    await page.locator('[data-exam-new-choice]').click();
    await page.locator(`[data-exam-choose="${authored.id}"]`).click();
    assert.match(await page.locator('.exam-start-panel').innerText(),/không phải đề thi chính thức/);
    await page.locator('[data-exam-start]').click();
    assert.equal(await page.locator('.exam-page img').count(),0);
    assert.equal(await page.locator('[data-exam-jump]').count(),28);
    await page.locator('[data-exam-answer][value="0"]').check();
    await page.locator('[data-exam-back-archive]').click();
    assert.equal(await page.locator('.exam-resume-banner').isVisible(),true);
    await page.locator('[data-exam-resume]').click();
    assert.equal(await page.locator('[data-exam-answer][value="0"]').isChecked(),true);
    const activeAuthored = await readActive(page);
    await page.locator('[data-exam-back-archive]').click();
    await page.locator(`[data-exam-paper-practice="${official.id}"]`).click();
    assert.equal(await page.locator('.exam-working-header h2').innerText(),authored.title);
    assert.equal(await page.locator('[data-exam-answer][value="0"]').isChecked(),true);
    assert.match(await page.locator('#toast-host').innerText(),/nộp bài hiện tại trước khi chọn đề khác/);
    const protectedAuthored = await readActive(page);
    assert.equal(protectedAuthored.practiceId,authored.id);
    assert.equal(protectedAuthored.deadline,activeAuthored.deadline);
    assert.deepEqual(protectedAuthored.answers,activeAuthored.answers);
    ok('Choosing a different archive paper during an active attempt resumes the existing answers and deadline with guidance');
    await submit(page);
    const previousAuthored = (await readHistory(page))[0];
    await page.locator('[data-exam-view="archive"]').click();
    await page.locator(`[data-exam-paper-practice="${official.id}"]`).click();
    await page.locator('[data-exam-start]').waitFor();
    assert.equal(await page.locator('.exam-start-panel h3').innerText(),official.title);
    assert.equal(await page.locator(`[data-exam-choose="${official.id}"]`).getAttribute('aria-pressed'),'true');
    assert.equal(await page.locator('.exam-score').count(),0,'An explicit new archive choice must not reopen the previous submitted result.');
    assert.equal(await readActive(page),null,'Selecting another paper does not start its timer until the user presses Start.');
    assert.equal((await readHistory(page))[0].startedAt,previousAuthored.startedAt);
    ok('Choosing the official paper after submitting an authored paper opens its start panel and preserves the previous result');
    await page.locator('[data-exam-view="history"]').click();
    await page.locator('[data-exam-history="0"]').click();
    assert.equal(await page.locator('.exam-working-header h2').innerText(),authored.title);
    await page.locator('[data-exam-redo]').click();
    const redone = await readActive(page);
    assert.equal(redone.practiceId,authored.id);
    assert(redone.startedAt > previousAuthored.startedAt);
    assert(redone.answers.every(value=>value === null || value.every(item=>item === null)));
    assert(redone.flags.every(value=>value === false));
    assert.equal((await readHistory(page)).length,2);
    ok('History reopens locked results; authored practice resumes and redo starts blank without deleting prior scores');

    for (const practice of [official,authored,legacy]) {
      const snapshot = createExamAttempt(practice,Date.now()-10000);
      snapshot.answers = practice.questions.map(question=>question.type === 'mcq' ? question.answer : question.statements.map(item=>item.answer));
      const {page:perfect} = await fresh({snapshot});
      await perfect.locator('[data-exam-clock]').waitFor();
      assert.equal(await perfect.locator('[data-exam-jump]').count(),practice.questions.length);
      await submit(perfect);
      assert.equal(await perfect.locator('.exam-score>b').innerText(),'10');
      assert.equal(await perfect.locator('.exam-print-question').count(),practice.questions.length);
      assert.equal((await readHistory(perfect))[0].practiceId,practice.id);
    }
    ok('Validated full-response snapshots submit through the real UI for 10/10 in all three practice structures');

    const expired = createExamAttempt(authored,Date.now()-authored.durationMinutes*60000-2000);
    expired.answers[0] = authored.questions[0].answer;
    const {page:timeout} = await fresh({snapshot:expired});
    await timeout.locator('.exam-score').waitFor();
    assert.match(await timeout.locator('.exam-result-summary').innerText(),/Đã tự nộp khi hết giờ/);
    assert.equal(await timeout.locator('.exam-score>b').innerText(),'0,25');
    const expiredHistory = await readHistory(timeout);
    assert.equal(expiredHistory[0].reason,'timeout');
    assert.equal(expiredHistory[0].submittedAt,expired.deadline);
    assert.equal(await readActive(timeout),null);
    ok('Reloading an expired saved attempt auto-submits once at its original deadline');

    const {page:blocked} = await fresh({storageBlocked:true});
    assert.equal(await blocked.locator('[data-exam-storage]').isVisible(),true);
    await blocked.locator('[data-exam-view="practice"]').click();
    await blocked.locator(`[data-exam-choose="${authored.id}"]`).click();
    await blocked.locator('[data-exam-start]').click();
    await blocked.locator('[data-exam-answer][value="0"]').check();
    assert.equal(await blocked.locator('[data-exam-answer][value="0"]').isChecked(),true);
    await submit(blocked);
    assert.equal(await blocked.locator('.exam-score').isVisible(),true);
    assert.equal(await blocked.locator('[data-exam-storage]').isVisible(),true);
    ok('Blocked exam storage shows a warning while in-memory answering and scoring remain usable');

    assert.equal(aiPosts,0,'Exam reading, answering and scoring must never call AI.');
    assert.deepEqual(examImageRequests,[],'Archive, active and submitted exam views never request images.');
    assert.deepEqual(errors,[]);
    const report = {checkedAt:new Date().toISOString(),base,textMode:true,examImageRequests,aiPosts,checks,errors};
    await fs.writeFile(path.join(out,'report.json'),JSON.stringify(report,null,2));
    console.log(JSON.stringify(report,null,2));
  } finally {
    for (const context of contexts) await context.close().catch(()=>{});
    await browser.close();
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
