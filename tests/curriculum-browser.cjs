/* Own isolated browser context. Run against a built preview via TIMELINE_BASE. */
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = process.env.TIMELINE_BASE || 'http://127.0.0.1:4173/';
const out = path.resolve(__dirname,'../.preview/curriculum');
const checks=[];const errors=[];
const ok=(name,detail={})=>checks.push({name,...detail});

(async()=>{
  await fs.mkdir(out,{recursive:true});
  const data=JSON.parse(await fs.readFile(path.resolve(__dirname,'../assets/data/curriculum.json'),'utf8'));
  const browser=await chromium.launch({headless:true,...(process.env.PLAYWRIGHT_CHANNEL?{channel:process.env.PLAYWRIGHT_CHANNEL}:{})});
  const context=await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'reduce'});
  const page=await context.newPage();page.on('pageerror',error=>errors.push(error.message));
  try{
    await page.goto(new URL('curriculum.html',base).href);
    await page.locator('[data-open-lesson]').first().waitFor();
    assert.equal(await page.locator('[data-open-lesson]').count(),59);
    assert.ok(await page.locator('.nav-item[href="./curriculum.html"]').count());
    ok('Public route and navigation show all 59 lessons');
    await page.locator('[data-open-lesson="g10-02"]').click();
    await page.waitForFunction(()=>new URL(location.href).searchParams.get('lesson')==='g10-02');
    await page.waitForFunction(()=>getComputedStyle(document.querySelector('[data-reader-title]')).outlineStyle!=='none');
    assert.equal(await page.locator('[data-reader-title]').innerText(),'Tri thức lịch sử trong đời sống');
    await page.evaluate(()=>history.back());
    await page.waitForFunction(()=>new URL(location.href).searchParams.get('lesson')==='g10-01');
    assert.equal(await page.locator('[data-reader-title]').innerText(),'Hiện thực lịch sử và nhận thức lịch sử');
    await page.evaluate(()=>history.forward());
    await page.waitForFunction(()=>new URL(location.href).searchParams.get('lesson')==='g10-02');
    await page.locator('[data-grade="10"]').click();
    await page.waitForFunction(()=>new URL(location.href).searchParams.get('grade')==='10');
    await page.evaluate(()=>history.back());
    await page.waitForFunction(()=>!new URL(location.href).searchParams.has('grade'));
    assert.equal(await page.locator('[data-open-lesson]').count(),59);
    assert.equal(await page.locator('[data-reader-title]').innerText(),'Tri thức lịch sử trong đời sống');
    await page.evaluate(()=>history.forward());
    await page.waitForFunction(()=>new URL(location.href).searchParams.get('grade')==='10');
    ok('Lesson and filter Back/Forward restore content with a visible focus cue');
    for(const [grade,count]of[['10',23],['11',16],['12',20]]){
      await page.locator(`[data-grade="${grade}"]`).click();
      assert.equal(await page.locator('[data-open-lesson]').count(),count);
      assert.equal(await page.locator(`[data-grade="${grade}"]`).getAttribute('aria-pressed'),'true');
    }
    ok('Grade filters return23/16/20 modules');
    await page.locator('[data-lesson-type="elective"]').click();
    assert.equal(await page.locator('[data-open-lesson]').count(),3);
    assert.ok((await page.locator('[data-lesson-reader]').innerText()).includes('CHUYÊN ĐỀ LỰA CHỌN'));
    await page.locator('[data-grade=""]').click();
    assert.equal(await page.locator('[data-open-lesson]').count(),9);
    ok('Elective filter shows nine modules, three per grade, with visible badge');
    await page.locator('[data-lesson-type=""]').click();
    await page.locator('[data-lesson-scope]').selectOption('world');
    assert.equal(await page.locator('[data-open-lesson]').count(),16);
    await page.locator('[data-grade="12"]').click();
    assert.equal(await page.locator('[data-open-lesson]').count(),4);
    ok('World and grade filters combine');
    await page.locator('[data-lesson-scope]').selectOption('');
    await page.locator('[data-lesson-search]').fill('dien bien phu');
    await page.waitForFunction(()=>document.querySelectorAll('[data-open-lesson]').length===1);
    assert.equal(await page.locator('[data-open-lesson]').getAttribute('data-open-lesson'),'g12-07');
    await page.evaluate(()=>history.back());
    await page.waitForFunction(()=>!new URL(location.href).searchParams.has('q'));
    assert.equal(await page.locator('[data-open-lesson]').count(),20);
    await page.evaluate(()=>history.forward());
    await page.waitForFunction(()=>new URL(location.href).searchParams.get('q')==='dien bien phu');
    assert.equal(await page.locator('[data-open-lesson]').count(),1);
    ok('Vietnamese search without accents finds Điện Biên Phủ');
    await page.locator('[data-lesson-search]').fill('not-a-real-history-topic-983827');
    await page.locator('[data-clear-filters]').waitFor();
    await page.locator('[data-clear-filters]').click();
    assert.equal(await page.locator('[data-open-lesson]').count(),59);
    ok('No-result state and clear filters recover all content');
    for(const lesson of data.lessons){
      await page.locator(`[data-open-lesson="${lesson.id}"]`).click();
      assert.equal(await page.locator('[data-reader-title]').innerText(),lesson.title);
      assert.equal(await page.locator('.curriculum-key-points li').count(),3);
      assert.equal(await page.locator('[data-self-check] input[type="radio"]').count(),4);
      assert.equal(await page.locator('.curriculum-chronology li').count(),lesson.chronology.length);
      assert.ok((await page.locator('.curriculum-lesson-sources a').count())>=1);
    }
    ok('All59modules open with full body, dates, self-check and sources');
    const lesson=data.lessons.find(item=>item.id==='g12-08');
    await page.locator(`[data-open-lesson="${lesson.id}"]`).click();
    await page.locator(`[name="lesson-answer"][value="${lesson.check.answer}"]`).check();
    await page.locator('[data-self-check] button[type="submit"]').click();
    assert.ok(await page.locator('.curriculum-feedback.is-correct').isVisible());
    assert.ok((await page.locator('[data-answer-feedback]').innerText()).includes(lesson.check.explanation));
    await page.locator(`[name="lesson-answer"][value="${(lesson.check.answer+1)%4}"]`).check();
    await page.locator('[data-self-check] button[type="submit"]').click();
    assert.ok(await page.locator('.curriculum-feedback.is-review').isVisible());
    ok('Self-check gives correct and incorrect feedback with explanation');
    await page.locator('[data-lesson-complete]').click();
    assert.equal(await page.locator('[data-lesson-complete]').getAttribute('aria-pressed'),'true');
    await page.reload();await page.locator('[data-reader-title]').waitFor();
    assert.equal(await page.locator('[data-reader-title]').innerText(),lesson.title);
    assert.equal(await page.locator('[data-lesson-complete]').getAttribute('aria-pressed'),'true');
    assert.equal(await page.locator('[data-open-lesson]').count(),59,'Reload preserves all-grade filter as well as selection');
    ok('Selected lesson deep link and local completion survive reload');
    await page.locator('.curriculum-topic-media img').waitFor();
    assert.ok(await page.locator('.curriculum-topic-media img').evaluate(image=>image.complete&&image.naturalWidth>0));
    for(const link of await page.locator('.curriculum-topic-media a,.curriculum-lesson-sources a').all()){
      assert.equal(await link.getAttribute('target'),'_blank');
      assert.match(await link.getAttribute('rel'),/noopener/);
      assert.match(await link.getAttribute('href'),/^https:/);
    }
    ok('Local image decodes and external credits are safe links');
    for(const width of[320,375,768,1024,1440]){
      await page.setViewportSize({width,height:950});await page.evaluate(()=>document.fonts.ready);
      await page.evaluate(()=>window.scrollTo(0,0));
      const sizes=await page.evaluate(()=>({client:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth,body:document.body.scrollWidth}));
      assert.ok(sizes.scroll<=sizes.client+1,`${width}px horizontal overflow ${JSON.stringify(sizes)}`);
      assert.ok(await page.locator('[data-lesson-search]').isVisible());
      assert.ok(await page.locator('[data-lesson-type="elective"]').isVisible());
      await page.screenshot({path:path.join(out,`curriculum-${width}.png`),fullPage:true});
      ok('Responsive viewport fits',{width,...sizes});
    }
    await page.emulateMedia({media:'print'});
    assert.equal(await page.locator('.curriculum-index').isVisible(),false);
    assert.equal(await page.locator('[data-lesson-reader]').isVisible(),true);
    ok('Print view keeps current lesson and hides navigation');
    await page.emulateMedia({media:'screen'});
    assert.deepEqual(errors,[]);
    ok('No uncaught browser errors');
    const report={testedAt:new Date().toISOString(),base,passed:true,checks,errors};
    await fs.writeFile(path.join(out,'report.json'),JSON.stringify(report,null,2));
    console.log(JSON.stringify(report,null,2));
  }finally{await context.close();await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
