/* Upgrade the exact 96-event public edition in an isolated browser profile. */
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = process.env.TIMELINE_BASE || 'http://127.0.0.1:4189/';

(async () => {
  const browser = await chromium.launch({headless:true,...(process.env.PLAYWRIGHT_CHANNEL ? {channel:process.env.PLAYWRIGHT_CHANNEL} : {})});
  const old = JSON.parse(await fs.readFile(path.join(__dirname,'fixtures/catalog-legacy-96.json'),'utf8'));
  assert.equal(old.events.length,96);
  old.events.find(event => event.id === 'e48').description = 'Ghi chú hiệu đính riêng của giáo viên.';
  const context = await browser.newContext({viewport:{width:1280,height:900},reducedMotion:'reduce'});
  await context.addInitScript(data => {
    if (!localStorage.getItem('timeline-demo-database-v1')) {
      localStorage.setItem('timeline-demo-database-v1',JSON.stringify(data));
      localStorage.setItem('timeline-demo-session-v1','student-1');
      localStorage.setItem('timeline.study.notes.v1',JSON.stringify([{id:'personal-note',title:'Ghi chú cần giữ'}]));
    }
  },old);
  await context.route('https://commons.wikimedia.org/w/api.php*',route => route.fulfill({json:{query:{search:[]}}}));
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror',error => errors.push(error.message));
  try {
    await page.goto(new URL('student-timeline.html?period=p9',base).href);
    await page.locator('.study-period-tab').first().waitFor();
    assert.equal(await page.locator('.study-period-tab').count(),13);
    const result = await page.evaluate(() => ({
      db:JSON.parse(localStorage.getItem('timeline-demo-database-v1')),
      notes:JSON.parse(localStorage.getItem('timeline.study.notes.v1')),
      session:localStorage.getItem('timeline-demo-session-v1'),
    }));
    assert.equal(result.db.events.length,132);
    assert.equal(result.db.meta.catalogVersion,4);
    assert.equal(result.db.periods.find(p => p.id === 'p8').startYear,1776);
    assert.equal(result.db.periods.find(p => p.id === 'p8').name,'Lịch sử thế giới cận – hiện đại');
    assert.equal(result.db.events.find(e => e.id === 'e48').description,'Ghi chú hiệu đính riêng của giáo viên.');
    for(const collection of ['users','submissions','bookmarks','progress','quizResults']) assert.deepEqual(result.db[collection],old[collection]);
    assert.equal(result.notes[0].title,'Ghi chú cần giữ');
    assert.equal(result.session,'student-1');
    assert.match(await page.locator('[data-period-summary]').innerText(),/Văn minh thế giới cổ/);
    await page.reload();
    await page.locator('.study-period-tab').first().waitFor();
    assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('timeline-demo-database-v1')).events.length),132);
    assert.deepEqual(errors,[]);
    const report = {checkedAt:new Date().toISOString(),base,fromEvents:96,toEvents:132,periods:13,
      preserved:['teacher edit','users','submissions','bookmarks','progress','quizResults','notes','session'],idempotent:true,errors};
    await fs.mkdir(path.join(__dirname,'../.preview/catalog-verification'),{recursive:true});
    await fs.writeFile(path.join(__dirname,'../.preview/catalog-verification/report.json'),JSON.stringify(report,null,2));
    console.log(JSON.stringify(report,null,2));
  } finally {await context.close();await browser.close();}
})().catch(error => {console.error(error);process.exitCode=1;});
