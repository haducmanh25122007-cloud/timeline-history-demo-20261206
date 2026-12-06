/* Isolated local regression. YouTube iframes are fixtures, not live playback evidence. */
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = process.env.TIMELINE_BASE || 'http://127.0.0.1:4181/';
const out = path.resolve(__dirname,'../.preview/archive5');
const checks=[];
const errors=[];
const mediaRequests=[];
const failedLocal=[];
const record=(name,detail={})=>checks.push({name,...detail});

(async()=>{
  await fs.mkdir(out,{recursive:true});
  const {curatedVideos}=await import(pathToFileURL(path.resolve(__dirname,'../js/curated-video.js')).href);
  const events=JSON.parse(await fs.readFile(path.resolve(__dirname,'../assets/data/seed.json'),'utf8')).events;
  const browser=await chromium.launch({headless:true,...(process.env.PLAYWRIGHT_CHANNEL?{channel:process.env.PLAYWRIGHT_CHANNEL}:{})});
  const context=await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'reduce'});
  await context.route(/^https:\/\/(?:www\.)?youtube-nocookie\.com\/embed\//,route=>route.fulfill({contentType:'text/html',body:'<!doctype html><html lang="en"><title>Isolated archive video fixture</title><body><p>Fixture player. No remote media requested.</p></body></html>'}));
  await context.route('https://commons.wikimedia.org/w/api.php*',route=>route.abort());
  const page=await context.newPage();
  page.on('pageerror',error=>errors.push(error.message));
  page.on('request',request=>{if(/youtube|googlevideo|ytimg\.com/i.test(request.url()))mediaRequests.push(request.url());});
  page.on('requestfailed',request=>{if(request.url().startsWith(base))failedLocal.push({url:request.url(),failure:request.failure()?.errorText});});
  const goto=async target=>{await page.goto(new URL(target,base).href);await page.locator('#main-content').waitFor();};
  const assertLazy=async label=>{
    assert.equal(await page.locator('iframe').count(),0,label);
    const nativeSources=await page.locator('video').evaluateAll(videos=>videos.map(video=>video.getAttribute('src')).filter(Boolean));
    assert.deepEqual(nativeSources,[],label);
  };
  try {
    for(const film of curatedVideos){
      const count=mediaRequests.length;
      await goto(`curriculum.html?lesson=${encodeURIComponent(film.lessonIds[0])}`);
      await page.locator('[data-lesson-reader] .curriculum-media-desk').waitFor();
      await assertLazy(film.id);
      assert.equal(mediaRequests.length,count,`${film.id}: no YouTube request before play`);
      assert.ok((await page.locator('[data-lesson-film-panel]').innerText()).includes(film.title),film.id);
      assert.equal(await page.locator('.curriculum-film-caption a').last().getAttribute('href'),film.source);
      record('Lesson resolves exact curated film with no early player request',{film:film.id,lesson:film.lessonIds[0]});
      for(const id of film.eventIds){
        const event=events.find(item=>item.id===id);
        await goto(`museum.html?event=${id}&period=${event.periodId}&mode=exhibit`);
        await page.locator('.museum-exhibit').waitFor();
        await page.locator('[data-museum-video-open]').waitFor({state:'visible'});
        await assertLazy(id);
        assert.equal(await page.locator('[data-museum-video-open]').getAttribute('data-youtube-id'),film.youtubeId,id);
        assert.equal(await page.locator('[data-museum-video-source]').getAttribute('href'),film.source,id);
        assert.equal(mediaRequests.length,count,`${id}: no YouTube request before play`);
        record('Museum resolves exact event film and official source',{event:id,film:film.id});
      }
    }

    await goto('curriculum.html?lesson=g10-15');
    await page.locator('[data-lesson-media-mode="film"]').waitFor();
    await page.locator('[data-lesson-media-mode="film"]').click();
    assert.equal(await page.locator('[data-lesson-image-panel]').isVisible(),false);
    assert.equal(await page.locator('[data-lesson-film-panel]').isVisible(),true);
    await assertLazy('Film tab alone keeps player unloaded');
    const beforePlay=mediaRequests.length;
    await page.locator('[data-lesson-film-play]').click();
    await page.locator('[data-lesson-video-frame]').waitFor();
    const myson=curatedVideos.find(film=>film.id==='myson-unesco');
    const playerUrl=new URL(await page.locator('[data-lesson-video-frame]').getAttribute('src'));
    assert.equal(playerUrl.origin,'https://www.youtube-nocookie.com');
    assert.equal(playerUrl.pathname,`/embed/${myson.youtubeId}`);
    assert.equal(playerUrl.searchParams.get('rel'),'0');
    assert.equal(await page.locator('[data-lesson-video-frame]').getAttribute('title'),myson.title);
    assert.ok(mediaRequests.length>beforePlay,'Explicit play loads fixture iframe');
    await page.locator('[data-lesson-film-stop]').click();
    assert.equal(await page.locator('[data-lesson-video-frame]').count(),0);
    assert.equal(await page.locator('[data-lesson-film-cover]').isVisible(),true);
    await page.locator('[data-lesson-film-play]').click();
    await page.locator('[data-lesson-video-frame]').waitFor();
    await page.locator('[data-lesson-media-mode="image"]').click();
    assert.equal(await page.locator('[data-lesson-video-frame]').count(),0);
    assert.equal(await page.locator('[data-lesson-image-panel]').isVisible(),true);
    record('My Son film tab stays lazy; play loads exact iframe; stop and return-to-image remove it');

    await page.locator('[data-lesson-image-zoom]').click();
    await page.locator('.curriculum-image-dialog[open]').waitFor();
    await page.locator('.curriculum-image-dialog img').evaluate(image=>image.decode());
    await page.locator('[data-close-image]').click();
    // The native dialog close event removes the node in a queued browser task.
    await page.locator('.curriculum-image-dialog').waitFor({state:'detached'});
    record('Image zoom opens a decoded local picture and closes cleanly');

    await page.locator('[data-lesson-media-mode="film"]').click();
    await page.locator('[data-lesson-film-play]').click();
    await page.locator('[data-lesson-video-frame]').waitFor();
    await page.locator('[data-open-lesson="g10-16"]').click();
    assert.equal(await page.locator('[data-lesson-video-frame]').count(),0);
    assert.equal(new URL(page.url()).searchParams.get('lesson'),'g10-16');
    record('Switching lessons removes the prior player');

    for(const width of [320,390,768,1440]){
      await page.setViewportSize({width,height:950});
      for(const [name,target,ready] of [
        ['museum','museum.html?event=e102&mode=exhibit','.museum-exhibit'],
        ['curriculum','curriculum.html?lesson=g10-15','[data-lesson-media-image]'],
      ]){
        await goto(target);await page.locator(ready).waitFor();await page.evaluate(()=>document.fonts.ready);
        const picture=page.locator(name==='museum'?'[data-museum-media]':'[data-lesson-media-image]');
        const decoded=await picture.evaluate(async image=>{await image.decode();const css=getComputedStyle(image),box=image.getBoundingClientRect();return{naturalWidth:image.naturalWidth,naturalHeight:image.naturalHeight,display:css.display,opacity:css.opacity,visibility:css.visibility,paintWidth:box.width,paintHeight:box.height};});
        assert.ok(decoded.naturalWidth>0&&decoded.naturalHeight>0&&decoded.paintWidth>0&&decoded.paintHeight>0,`${name} ${width}px main image decoded and sized`);
        assert.equal(decoded.display,'block');assert.equal(decoded.opacity,'1');assert.equal(decoded.visibility,'visible');
        const geometry=await page.evaluate(()=>({width:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));
        assert.ok(geometry.scroll<=geometry.width+1,`${name} ${width}px overflow: ${JSON.stringify(geometry)}`);
        if(width===320||width===1440)await page.screenshot({path:path.join(out,`${name}-${width}.png`),fullPage:true});
        record('Responsive media view has decoded visible main image and no page overflow',{view:name,width,...geometry,image:decoded});
      }
    }

    await page.setViewportSize({width:1440,height:1000});
    await goto('index.html');await page.locator('.ed-visual-stop').first().waitFor();
    assert.equal(await page.locator('.ed-visual-stop').count(),4);
    const expected=['e106','e48','e85','e102'];
    const stops=await page.locator('.ed-visual-stop').all();
    for(let i=0;i<stops.length;i++){
      const href=await stops[i].getAttribute('href');
      const url=new URL(href,base);const event=events.find(item=>item.id===expected[i]);
      assert.equal(url.searchParams.get('event'),expected[i]);
      assert.equal(url.searchParams.get('period'),event.periodId);
      assert.equal(url.searchParams.get('mode'),'exhibit');
      await stops[i].scrollIntoViewIfNeeded();
      const image=stops[i].locator('img');await image.evaluate(image=>image.decode());
      assert.ok(await image.evaluate(image=>image.complete&&image.naturalWidth>0));
    }
    record('Four home visual stories decode local images and link exact event/period pairs',{events:expected});
    assert.deepEqual(errors,[]);
    assert.deepEqual(failedLocal,[]);
    const report={checkedAt:new Date().toISOString(),base,passed:true,fixturePlayback:true,checks,errors,failedLocal,requestedPlayers:mediaRequests};
    await fs.writeFile(path.join(out,'report.json'),JSON.stringify(report,null,2));
    console.log(JSON.stringify(report,null,2));
  } finally {await context.close();await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
