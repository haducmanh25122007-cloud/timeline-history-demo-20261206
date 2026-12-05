/* Run against an isolated test server. Never controls a user browser. */
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = process.env.TIMELINE_BASE || 'http://127.0.0.1:4190/';
const out = process.env.TIMELINE_ARTIFACTS || path.resolve(__dirname, '../.preview/motion-verification');
const reportFile = path.join(out, 'motion-browser-report.json');
const checks = [];
const errors = [];
const report = { base, checkedAt: new Date().toISOString(), checks, errors, video: null };

const frame = (page) => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
const getRunning = (page, selector) => page.evaluate(selector => document.getAnimations().filter(animation => animation.playState === 'running' && animation.effect?.target?.closest?.(selector)).map(animation => ({ type: animation.constructor.name, target: animation.effect.target.className?.baseVal ?? animation.effect.target.className, duration: animation.effect.getTiming().duration })), selector);

async function ready(page, name = 'index.html') {
  await page.goto(new URL(name, base).href);
  await page.locator('#main-content h1').first().waitFor();
  await page.waitForFunction(() => document.documentElement.matches('.motion-enabled,.motion-reduced'));
  await frame(page);
}

async function recordDemo(browser) {
  let context;
  let page;
  let video;
  try {
    context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'no-preference', timezoneId: 'Asia/Ho_Chi_Minh', recordVideo: { dir: out, size: { width: 1440, height: 900 } } });
    await context.route('https://commons.wikimedia.org/w/api.php*', route => route.fulfill({json:{query:{search:[]}}}));
    page = await context.newPage();
    video = page.video();
  } catch (error) {
    await context?.close().catch(() => {});
    return { available: false, reason: error.message.split('\n')[0] };
  }
  const start = Date.now();
  const holdUntil = async seconds => { const delay = seconds * 1000 - (Date.now() - start); if (delay > 0) await page.waitForTimeout(delay); };
  try {
    await ready(page);
    await holdUntil(2.8);
    const heroCTA = await page.locator('.ed-actions [data-magnetic]').boundingBox();
    await page.mouse.move(heroCTA.x + heroCTA.width * .75, heroCTA.y + heroCTA.height * .5, { steps: 25 });
    await holdUntil(4.2);
    await page.evaluate(() => document.querySelector('.ed-introduction').scrollIntoView({ behavior: 'smooth', block: 'start' }));
    await holdUntil(6.1);
    await page.evaluate(() => document.querySelector('.ed-experiences').scrollIntoView({ behavior: 'smooth', block: 'center' }));
    await holdUntil(7.8);
    const card = await page.locator('.ed-experience').first().boundingBox();
    await page.mouse.move(card.x + card.width * .72, card.y + card.height * .4, { steps: 28 });
    await holdUntil(9.4);
    await page.locator('.ed-experience').first().click();
    await page.locator('.museum-exhibit').waitFor();
    await holdUntil(12);
    await page.locator('#museum-stage').evaluate(element => element.focus({ preventScroll: true }));
    await page.keyboard.press('ArrowRight');
    await holdUntil(14.3);
    await page.getByRole('tab', { name: 'Chòm sao sự kiện', exact: true }).click();
    await page.locator('.museum-constellation').waitFor();
    await holdUntil(16.4);
    await page.locator('[data-museum-node]').nth(1).focus();
    await page.keyboard.press('Enter');
    await holdUntil(18.4);
    await page.getByRole('tab', { name: 'Đối chiếu', exact: true }).click();
    await page.locator('.museum-compare-grid').waitFor();
    await holdUntil(22.2);
    await context.close();
    const videoPath = path.join(out, 'TimeLine-v3-motion-demo.webm');
    await video.saveAs(videoPath);
    const info = await fs.stat(videoPath);
    return { available: true, path: videoPath, bytes: info.size, captureSecondsApprox: Math.round((Date.now() - start) / 100) / 10, description: 'Hero reveal, magnetic CTA, scroll reveal, card hover, page curtain, event transition, constellation and comparison.' };
  } catch (error) {
    await context.close().catch(() => {});
    return { available: false, reason: `Demo capture failed: ${error.message.split('\n')[0]}` };
  }
}

(async () => {
  await fs.mkdir(out, { recursive: true });
  const remaining = process.argv.includes('--remaining');
  const recordOnly = process.argv.includes('--record-only');
  if (remaining || recordOnly) {
    const previous = JSON.parse(await fs.readFile(reportFile, 'utf8'));
    checks.push(...previous.checks.filter(check => check.pass && (recordOnly || !check.name.startsWith('Dynamic museum'))));
    report.previousCheckedAt = previous.checkedAt;
  }
  const browser = await chromium.launch({ ...(process.env.PLAYWRIGHT_CHANNEL ? { channel: process.env.PLAYWRIGHT_CHANNEL } : {}), headless: true, ignoreDefaultArgs: ['--disable-back-forward-cache'] });
  if (recordOnly) {
    report.video = await recordDemo(browser);
    report.pass = checks.length > 0 && checks.every(check => check.pass);
    await browser.close();
    await fs.writeFile(reportFile, JSON.stringify(report, null, 2));
    console.log(JSON.stringify(report, null, 2));
    return;
  }
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'no-preference', timezoneId: 'Asia/Ho_Chi_Minh' });
  await context.route('https://commons.wikimedia.org/w/api.php*', route => route.fulfill({json:{query:{search:[]}}}));
  const page = await context.newPage();
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  await context.addInitScript(() => {
    window.__motionQAPageshow = null;
    addEventListener('pageshow', event => { window.__motionQAPageshow = { persisted: event.persisted, at: performance.now() }; });
  });
  try {
    if (!remaining) {
    await ready(page);
    const initialParallax = await page.locator('.ed-hero-photo').evaluate(element => parseFloat(element.style.getPropertyValue('--motion-parallax')));
    await page.evaluate(() => scrollTo({ top: 360, behavior: 'instant' }));
    await page.waitForFunction(before => Math.abs(parseFloat(document.querySelector('.ed-hero-photo').style.getPropertyValue('--motion-parallax')) - before) > 1, initialParallax);
    const nextParallax = await page.locator('.ed-hero-photo').evaluate(element => parseFloat(element.style.getPropertyValue('--motion-parallax')));
    assert(Math.abs(nextParallax) <= 32);
    const progress = await page.locator('.motion-scroll-progress > span').evaluate(element => getComputedStyle(element).transform);
    checks.push({ name: 'Actual scroll parallax and progress', beforePx: initialParallax, afterPx: nextParallax, progressTransform: progress, pass: true });

    const chapter = page.locator('.ed-chapter').nth(5);
    assert.match(await chapter.getAttribute('class'), /motion-pending/);
    await chapter.scrollIntoViewIfNeeded();
    await page.waitForFunction(() => document.querySelectorAll('.ed-chapter')[5].classList.contains('motion-revealed'));
    const revealAnimations = await chapter.evaluate(element => element.getAnimations().filter(animation => animation.playState === 'running').length);
    assert(revealAnimations > 0, 'Scrolling must trigger an actual reveal animation');
    await page.waitForFunction(() => Number(getComputedStyle(document.querySelectorAll('.ed-chapter')[5]).opacity) > .98);
    checks.push({ name: 'Off-screen chapter becomes visible through a running reveal', runningAnimations: revealAnimations, pass: true });

    await page.locator('[data-motion-toggle]').click();
    await page.waitForFunction(() => document.body.classList.contains('reduce-motion') && document.documentElement.classList.contains('motion-reduced'));
    assert.equal(await page.locator('.ed-hero-photo').evaluate(element => getComputedStyle(element).transform), 'none');
    assert.equal(await page.locator('.ed-reel-track').evaluate(element => getComputedStyle(element).animationName), 'none');
    await page.locator('[data-theme-toggle]').click();
    assert(await page.locator('body').evaluate(element => element.classList.contains('reduce-motion')));
    assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('timeline-preferences-v1')).reducedMotion), true);
    await page.reload();
    await page.locator('.motion-reduced').waitFor({ state: 'attached' });
    assert.equal(await page.locator('[data-motion-toggle]').getAttribute('aria-pressed'), 'true');
    checks.push({ name: 'Motion toggle suppresses transforms and marquee; preference survives theme change and reload', pass: true });

    await page.locator('[data-motion-toggle]').click();
    await page.waitForFunction(() => document.documentElement.classList.contains('motion-enabled'));
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.waitForFunction(() => document.documentElement.classList.contains('motion-reduced'));
    assert.equal(await page.locator('.ed-reel-track').evaluate(element => getComputedStyle(element).animationName), 'none');
    assert.equal((await getRunning(page, '#main-content')).length, 0);
    await page.locator('[data-motion-toggle]').click();
    assert(await page.locator('html').evaluate(element => element.classList.contains('motion-reduced')), 'A site toggle must respect OS reduced motion');
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.waitForFunction(() => document.documentElement.classList.contains('motion-enabled'));
    checks.push({ name: 'Dynamic OS reduced motion suppresses home animation and remains authoritative', pass: true });

    await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
    await page.evaluate(() => {
      sessionStorage.removeItem('motion-qa-transition');
      const observer = new MutationObserver(() => {
        if (!document.documentElement.classList.contains('motion-leaving')) return;
        observer.disconnect();
        const capture = () => {
          const overlay = document.querySelector('.motion-transition-screen');
          const state = { leaving: document.documentElement.classList.contains('motion-leaving'), sourceUrl: location.href, visibility: getComputedStyle(overlay).visibility, opacity: Number(getComputedStyle(overlay).opacity), at: performance.now() };
          sessionStorage.setItem('motion-qa-transition', JSON.stringify(state));
          // View Transition can temporarily suspend painting after its update
          // callback. Observe a rendered curtain frame rather than sampling an
          // arbitrary 80ms after the class mutation.
          if (state.leaving && state.opacity === 0) requestAnimationFrame(capture);
        };
        requestAnimationFrame(capture);
      });
      observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    });
    await page.locator('.ed-actions .ed-primary').click();
    await page.waitForURL(/museum\.html/);
    await page.locator('#museum-stage').waitFor();
    const transition = await page.evaluate(() => JSON.parse(sessionStorage.getItem('motion-qa-transition')));
    assert(transition?.leaving && transition.visibility === 'visible' && transition.opacity > 0,JSON.stringify(transition));
    assert.match(transition.sourceUrl, /index\.html$/);
    checks.push({ name: 'Visible navigation curtain captured before source URL changes', ...transition, destination: page.url(), pass: true });

    // A bfcache restoration intentionally emits no new DOMContentLoaded event.
    await page.evaluate(() => history.back());
    await page.waitForFunction(() => location.pathname.endsWith('/index.html'));
    await page.locator('.ed-hero').waitFor();
    await page.waitForFunction(() => !document.documentElement.classList.contains('motion-leaving') && getComputedStyle(document.querySelector('.motion-transition-screen')).visibility === 'hidden');
    const back = await page.evaluate(() => ({ pageshow: window.__motionQAPageshow, navigationType: performance.getEntriesByType('navigation')[0]?.type, pendingReveals: document.querySelectorAll('.motion-pending').length, overlayPointerEvents: getComputedStyle(document.querySelector('.motion-transition-screen')).pointerEvents }));
    assert.equal(back.overlayPointerEvents, 'none');
    checks.push({ name: 'Real browser Back restores readable interactive home with no navigation curtain', ...back, pass: true });
    }

    await ready(page, 'museum.html?period=p4&mode=exhibit');
    await page.locator('.museum-exhibit').waitFor();
    const eventBefore = new URL(page.url()).searchParams.get('event');
    await page.locator('[data-museum-next]').click();
    const exhibitAnimations = await getRunning(page, '#museum-stage');
    assert.notEqual(new URL(page.url()).searchParams.get('event'), eventBefore);
    assert(exhibitAnimations.length >= 3, 'Changing event must start layered scene animations');
    await page.getByRole('tab', { name: 'Chòm sao sự kiện', exact: true }).click();
    await page.locator('.museum-constellation').waitFor();
    const starsAnimations = await getRunning(page, '#museum-stage');
    assert(starsAnimations.length >= 3, 'Changing mode must animate graph nodes and connections');
    await page.getByRole('tab', { name: 'Đối chiếu', exact: true }).click();
    await page.locator('.museum-compare-grid').waitFor();
    const compareAnimations = await getRunning(page, '#museum-stage');
    assert(compareAnimations.length >= 3, 'Changing mode must animate comparison panels');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.waitForFunction(() => document.documentElement.classList.contains('motion-reduced'));
    await frame(page);
    assert.equal((await getRunning(page, '#museum-stage')).length, 0);
    await page.getByRole('tab', { name: 'Triển lãm', exact: true }).click();
    assert.equal((await getRunning(page, '#museum-stage')).length, 0);
    checks.push({ name: 'Dynamic museum event and mode animation, with live reduced-motion cancellation', exhibit: exhibitAnimations.length, constellation: starsAnimations.length, comparison: compareAnimations.length, reducedRunning: 0, pass: true });
    assert.equal(errors.length, 0, errors.join('\n'));
    await context.close();
    report.video = await recordDemo(browser);
    report.pass = true;
  } catch (error) {
    report.pass = false;
    report.failure = error.stack;
    await page.screenshot({ path: path.join(out, 'motion-qa-failure.png'), fullPage: true }).catch(() => {});
    process.exitCode = 1;
  } finally {
    await browser.close();
    await fs.writeFile(reportFile, JSON.stringify(report, null, 2));
    console.log(JSON.stringify(report, null, 2));
  }
})();
