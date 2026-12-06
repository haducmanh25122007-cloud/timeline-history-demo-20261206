/* Isolated browser checks: Commons metadata, photos and video are fixtures, not live historical evidence. */
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = process.env.TIMELINE_BASE || 'http://127.0.0.1:4189/';
const out = process.env.TIMELINE_ARTIFACTS || path.resolve(__dirname, '../.preview/media-verification');
const fixturePhoto = path.resolve(__dirname, '../assets/museum-editorial.webp');
const checks = [];
const errors = [];

(async () => {
  await fs.mkdir(out, { recursive:true });
  const browser = await chromium.launch({headless:true,...(process.env.PLAYWRIGHT_CHANNEL ? {channel:process.env.PLAYWRIGHT_CHANNEL} : {})});
  const context = await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'no-preference'});
  // Isolate the optional remote provider from the separately tested curated local collection.
  await context.route('**/assets/data/media-manifest.json', route => route.fulfill({json:{items:[]}}));
  await context.route('**/js/curated-video.js*', route => route.fulfill({contentType:'text/javascript',body:'export const curatedVideos = []; export const eventVideo = () => null; export const lessonVideo = () => null;'}));
  let scenario = 'empty';
  let releasePhoto;
  let photoRequested;
  let videoBytes;
  let videoRequests = 0;
  let providerRequests = 0;
  const metadata = (kind, key) => ({query:{pages:{7:{pageid:7,title:`File:${key}.${kind === 'video' ? 'webm' : 'jpg'}`,imageinfo:[{
    mime:kind === 'video' ? 'video/webm' : 'image/jpeg',
    url:`https://upload.wikimedia.org/timeline-fixture-${key}.${kind === 'video' ? 'webm' : 'jpg'}`,
    descriptionurl:`https://commons.wikimedia.org/wiki/File:${key}.${kind === 'video' ? 'webm' : 'jpg'}`,
    extmetadata:{LicenseShortName:{value:'CC BY-SA 4.0'},Artist:{value:'Fixture archive'},ImageDescription:{value:'Media fixture for browser verification; not historical evidence'}}
  }]}}}});
  await context.route('https://commons.wikimedia.org/w/api.php*', async route => {
    providerRequests++;
    const url = new URL(route.request().url());
    if (scenario === 'empty') return route.fulfill({json:{query:{search:[]}}});
    if (url.searchParams.get('list') === 'search') {
      const search = url.searchParams.get('srsearch') || '';
      const video = search.startsWith('filetype:video');
      const key = video ? 'clip' : scenario === 'broken' ? 'broken' : search.includes('Apollo') ? 'apollo' : 'archive';
      return route.fulfill({json:{query:{search:[{pageid:video?8:key==='apollo'?7:9,title:`File:${key}.${video?'webm':'jpg'}`} ]}}});
    }
    const title = url.searchParams.get('titles') || '';
    const kind = title.endsWith('.webm') ? 'video' : 'image';
    const key = title.replace(/^File:/,'').replace(/\.[^.]+$/,'');
    return route.fulfill({json:metadata(kind,key)});
  });
  await context.route('https://upload.wikimedia.org/timeline-fixture-*', async route => {
    const url = route.request().url();
    if (url.endsWith('.webm')) {
      videoRequests++;
      return route.fulfill({contentType:'video/webm',body:videoBytes});
    }
    if (scenario === 'delayed' && url.includes('apollo')) {
      photoRequested?.();
      await new Promise(resolve => { releasePhoto=resolve; });
    }
    if (url.includes('broken')) return route.fulfill({contentType:'image/jpeg',body:'invalid image bytes'});
    await route.fulfill({contentType:'image/webp',path:fixturePhoto}).catch(() => {});
  });
  const page = await context.newPage();
  page.on('pageerror', error => errors.push(error.message));
  const go = async (event='e102') => {
    await page.goto(new URL(`museum.html?event=${event}&mode=exhibit`,base).href);
    await page.locator('.museum-exhibit').waitFor();
  };
  const imageReady = () => page.waitForFunction(() => {
    const image=document.querySelector('[data-museum-media]');
    return image?.complete && image.naturalWidth > 0;
  });
  const searchMedia = async () => {
    const disclosure = page.locator('.museum-search-disclosure');
    if (!await disclosure.evaluate(element => element.open)) await disclosure.locator('summary').click();
    await page.locator('[data-museum-search-media]').click();
  };
  const frame = () => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  try {
    await go();
    await imageReady();
    assert.match(await page.locator('[data-museum-media]').getAttribute('src'), /assets\/archive\.svg/);
    assert.match(await page.locator('[data-museum-media-label]').textContent(), /Đồ họa minh họa/);
    assert.equal(await page.locator('[data-museum-media-source]').isVisible(),false);
    assert.doesNotMatch(await page.locator('[data-museum-credit]').innerText(), /Ngọ Môn/);
    assert.equal(providerRequests,0, 'Unverified Commons results are not requested automatically');
    await searchMedia();
    await page.waitForFunction(() => !document.querySelector('[data-museum-search-media]')?.disabled);
    assert(providerRequests > 0);
    checks.push({name:'Unverified provider is opt-in; unavailable search retains a loaded, clearly labelled local illustration',pass:true});

    // Synthetic one-second VP8 solid-colour clip; no archive footage or external media dependency.
    videoBytes=await fs.readFile(path.join(__dirname,'fixtures/media.webm'));

    scenario='success';
    await go();
    await searchMedia();
    await page.waitForFunction(() => document.querySelector('[data-museum-media]')?.src.includes('timeline-fixture-apollo'));
    await imageReady();
    assert.match(await page.locator('[data-museum-media-label]').innerText(), /CC BY-SA 4.0/);
    assert.match(await page.locator('[data-museum-media-credit]').innerText(), /Fixture archive/);
    assert.match(await page.locator('[data-museum-media-source]').getAttribute('href'), /commons\.wikimedia\.org\/wiki\/File:apollo/);
    assert.doesNotMatch(await page.locator('[data-museum-credit]').innerText(), /Ngọ Môn/);
    await page.locator('[data-museum-video-open]').waitFor({state:'visible'});
    assert.equal(videoRequests,0);
    assert.equal(await page.locator('[data-museum-video]').getAttribute('src'),null);
    await page.locator('[data-museum-play]').click();
    await page.locator('[data-museum-video-open]').click();
    await page.waitForFunction(() => {
      const video=document.querySelector('[data-museum-video]');
      return video?.readyState >= 2 && video.currentTime > 0 && !video.error;
    });
    assert(videoRequests>0);
    assert.equal(await page.locator('[data-museum-play]').getAttribute('aria-pressed'),'false');
    assert.match(await page.locator('[data-museum-video-source]').innerText(), /Fixture archive/);
    const filmEvent = new URL(page.url()).searchParams.get('event');
    await page.locator('[data-museum-video]').focus();
    await page.keyboard.press('ArrowLeft');
    assert.equal(new URL(page.url()).searchParams.get('event'), filmEvent, 'Native video seek keys must not change the museum event');
    await page.keyboard.press('ArrowRight');
    assert.equal(new URL(page.url()).searchParams.get('event'), filmEvent, 'Native video seek keys must not change the museum event');
    await page.locator('[data-museum-video-close]').click();
    assert.equal(await page.locator('[data-museum-video]').getAttribute('src'),null);
    assert.equal(await page.locator('[data-museum-video]').isVisible(),false);
    assert.equal(await page.locator('[data-museum-video-open]').isVisible(),true);
    checks.push({name:'Decoded Commons image has its own attribution; video loads only after a click, stops slideshow and preserves native seek keys',pass:true});

    const validClip=videoBytes;
    videoBytes=Buffer.from('invalid video bytes');
    await page.locator('[data-museum-video-open]').click();
    await page.locator('[data-museum-video-close]').waitFor({state:'hidden'});
    assert.equal(await page.locator('[data-museum-video]').isVisible(),false);
    assert.equal(await page.locator('[data-museum-video]').getAttribute('src'),null);
    assert.equal(await page.locator('[data-museum-video-open]').isVisible(),true);
    assert.match(await page.locator('.museum-announcement').textContent(),/phim/i);
    videoBytes=validClip;
    checks.push({name:'Unplayable video releases its source and returns to the image with a clear message',pass:true});

    await page.locator('.museum-history-assistant > summary').click();
    await page.locator('#museum-history-question').fill('Apollo 11 Mặt Trăng');
    await page.locator('[data-history-assistant-form]').evaluate(form=>form.requestSubmit());
    assert.match(await page.locator('[data-history-answer] li').first().innerText(), /Apollo 11/);
    await page.locator('#museum-history-question').fill('zzzxqv ẩm thực zzzxqv');
    await page.locator('[data-history-assistant-form]').evaluate(form=>form.requestSubmit());
    assert.equal(await page.locator('[data-history-answer] li').count(),0);
    assert.match(await page.locator('[data-history-answer]').innerText(), /Chưa tìm thấy/);
    checks.push({name:'History lookup returns existing Apollo record and abstains for unmatched input',pass:true});

    await page.locator('[data-museum-media-fullscreen]').click();
    await page.waitForFunction(() => document.fullscreenElement?.classList.contains('museum-visual'));
    assert.equal(await page.locator('[data-museum-media]').evaluate(image=>getComputedStyle(image).objectFit),'contain');
    await page.screenshot({path:path.join(out,'media-fullscreen.png')});
    await page.evaluate(()=>document.exitFullscreen());
    await page.locator('[data-motion-toggle]').click();
    await page.waitForFunction(()=>document.documentElement.classList.contains('motion-reduced'));
    assert.equal(await page.locator('[data-museum-media]').evaluate(image=>getComputedStyle(image).animationName),'none');
    assert.equal(await page.locator('.museum-history-assistant-body').evaluate(element=>getComputedStyle(element).animationName),'none');
    checks.push({name:'Photo fullscreen uses contain; application reduced-motion disables photo and assistant animations',pass:true});

    scenario='broken';
    const brokenResponse=page.waitForResponse(response=>response.url().includes('timeline-fixture-broken'));
    await go();
    await searchMedia();
    await brokenResponse;await frame();await imageReady();
    assert.match(await page.locator('[data-museum-media]').getAttribute('src'), /assets\/archive\.svg/);
    assert.match(await page.locator('[data-museum-media-label]').textContent(), /Đồ họa minh họa/);
    assert.equal(await page.locator('[data-museum-media-source]').isVisible(),false);
    checks.push({name:'Undecodable remote image preserves working local fallback and its honest caption',pass:true});

    scenario='delayed';
    const photoStarted=new Promise(resolve=>{photoRequested=resolve;});
    await go();
    await searchMedia();
    await photoStarted;
    const nextEvent=await page.locator('[data-museum-jump]').evaluate(select=>select.options[select.selectedIndex+1].value);
    await page.locator('[data-museum-next]').click();
    assert.equal(new URL(page.url()).searchParams.get('event'),nextEvent);
    releasePhoto();
    await searchMedia();
    await page.waitForFunction(()=>document.querySelector('[data-museum-media]')?.src.includes('timeline-fixture-archive'));
    assert.doesNotMatch(await page.locator('[data-museum-media]').getAttribute('src'),/apollo/);
    checks.push({name:'Changing event during a delayed photo prevents stale media from replacing the current event',pass:true});

    await page.setViewportSize({width:390,height:844});
    await frame();
    const size=await page.evaluate(()=>({client:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));
    assert(size.scroll<=size.client+1,JSON.stringify(size));
    await page.screenshot({path:path.join(out,'media-mobile.png'),fullPage:true});
    checks.push({name:'Media captions and lookup fit mobile viewport',...size,pass:true});
    assert.deepEqual(errors,[]);
    const report={checkedAt:new Date().toISOString(),base,provider:'deterministic local fixtures; no claim of live Commons relevance or availability',checks,errors};
    await fs.writeFile(path.join(out,'media-browser-report.json'),JSON.stringify(report,null,2));
    console.log(JSON.stringify(report,null,2));
  } catch(error) {
    console.error(JSON.stringify({videoRequests,videoBytes:videoBytes?.length,state:await page.locator('[data-museum-video]').evaluate(video=>({readyState:video.readyState,error:video.error?.message,src:video.src})).catch(()=>null),checks},null,2));
    await page.screenshot({path:path.join(out,'failure.png'),fullPage:true}).catch(()=>{});
    throw error;
  } finally {releasePhoto?.();await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
