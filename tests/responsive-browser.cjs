const {signIn} = require('./support/school.cjs');
/* Check responsive reading surfaces and the actual mobile navigation workflow. */
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = process.env.TIMELINE_BASE || 'http://127.0.0.1:4189/';
const out = process.env.TIMELINE_ARTIFACTS || path.resolve(__dirname, '../.preview/responsive-verification');

(async () => {
  await fs.mkdir(out, { recursive: true });
  const browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHANNEL ? { channel: process.env.PLAYWRIGHT_CHANNEL } : {}) });
  const context = await browser.newContext({ viewport: { width: 320, height: 900 }, reducedMotion: 'reduce', timezoneId: 'Asia/Ho_Chi_Minh', hasTouch: true });
  await context.route('https://commons.wikimedia.org/w/api.php*', route => route.fulfill({ json: { query: { search: [] } } }));
  const page = await context.newPage();
  const errors = [];
  const checks = [];
  page.on('pageerror', error => errors.push(error.message));
  const go = async route => {
    await page.goto(new URL(route, base).href);
    await page.locator('#main-content h1').first().waitFor();
    await page.locator('.loading-state').waitFor({ state: 'detached' });
    assert.equal(await page.locator('[data-retry]').count(), 0, `${route}: content must load`);
  };
  const fit = async label => {
    const geometry = await page.evaluate(() => ({ viewport: document.documentElement.clientWidth, content: document.documentElement.scrollWidth }));
    assert(geometry.content <= geometry.viewport + 1, `${label}: document overflow ${JSON.stringify(geometry)}`);
    checks.push({ label, ...geometry });
  };
  const mobileClosed = async () => {
    assert.equal(await page.locator('.mobile-menu').getAttribute('aria-expanded'), 'false');
    assert(await page.locator('.app-sidebar').evaluate(sidebar => sidebar.inert));
    assert.equal(await page.locator('.app-layout').evaluate(layout => layout.inert), false);
    assert.equal(await page.locator('.nav-scrim').isVisible(), false);
  };

  try {
    for (const [width, height] of [[320, 900], [375, 812], [414, 896], [667, 375], [768, 1024], [1024, 768], [1440, 900], [1920, 1080]]) {
      await page.setViewportSize({ width, height });
      for (const route of ['index.html', 'museum.html?mode=exhibit', 'museum.html?mode=stars', 'museum.html?mode=compare', 'student-timeline.html', 'student-causality.html', 'student-quiz.html', 'practice.html', 'practice.html?set=p9', 'gallery.html', 'login.html', 'settings.html']) {
        await go(route);
        await fit(`${width}×${height} ${route}`);
        if (route.includes('mode=exhibit')) {
          const bounds = await page.locator('.museum-visual,.museum-story,.museum-media-caption').evaluateAll(elements => elements.map(element => {
            const rect = element.getBoundingClientRect();
            return { component: element.className, left: rect.left, right: rect.right, viewport: innerWidth };
          }));
          for (const rect of bounds) assert(rect.left >= -1 && rect.right <= rect.viewport + 1, `Clipped museum content: ${JSON.stringify(rect)}`);
          if (width <= 760) {
            const frame = await page.locator('.museum-visual-media>img').evaluate(image => ({ fit: getComputedStyle(image).objectFit, transform: getComputedStyle(image).transform }));
            assert.deepEqual(frame, { fit: 'contain', transform: 'none' }, 'Mobile historical photographs must retain the full frame');
          }
        }
        if (width <= 760) {
          const buttons = await page.locator('.app-topbar .mobile-menu,.demo-trigger,.motion-toggle,.profile-trigger,.app-topbar [data-theme-toggle]').evaluateAll(elements => elements.map(element => {
            const rect = element.getBoundingClientRect();
            return { name: element.getAttribute('aria-label'), width: rect.width, height: rect.height };
          }));
          for (const button of buttons) assert(button.width >= 44 && button.height >= 44, `Small touch target: ${JSON.stringify(button)}`);
        }
      }
    }

    await page.setViewportSize({ width: 320, height: 568 });
    await go('museum.html?mode=exhibit');
    await page.locator('.museum-exhibit').scrollIntoViewIfNeeded();
    await page.screenshot({ path: path.join(out, 'museum-320.png') });
    await go('student-timeline.html?event=e48');
    await page.locator('#app-dialog .study-event-detail').waitFor();
    await fit('320 event reading dialog');
    const dialog = await page.locator('#app-dialog').boundingBox();
    assert(dialog.x >= 0 && dialog.x + dialog.width <= 321 && dialog.height <= 549, 'Event dialog must fit the small screen');
    await page.getByRole('button', { name: 'Đóng hộp thoại', exact: true }).click();
    await mobileClosed();
    await page.locator('.mobile-menu').click();
    assert.equal(await page.locator('.mobile-menu').getAttribute('aria-expanded'), 'true');
    assert(await page.locator('.app-layout').evaluate(layout => layout.inert));
    assert(await page.locator('.sidebar-close').evaluate(button => document.activeElement === button));
    await page.keyboard.press('Shift+Tab');
    assert(await page.locator('.app-sidebar').evaluate(sidebar => sidebar.contains(document.activeElement)), 'Focus must stay inside the open menu');
    await page.keyboard.press('Tab');
    assert(await page.locator('.sidebar-close').evaluate(button => document.activeElement === button));
    await page.screenshot({ path: path.join(out, 'mobile-menu-320.png') });
    await page.keyboard.press('Escape');
    await mobileClosed();
    assert(await page.locator('.mobile-menu').evaluate(button => document.activeElement === button));
    await page.locator('.mobile-menu').click();
    await page.locator('.nav-scrim').click({ position: { x: 310, y: 80 } });
    await mobileClosed();
    await page.locator('.mobile-menu').click();
    await page.locator('[data-mobile-search]').click();
    await page.locator('#mobile-global-search').fill('1945');
    assert.equal(await page.locator('#mobile-global-search').evaluate(input => getComputedStyle(input).fontSize), '16px');
    await page.getByRole('button', { name: 'Tìm dấu mốc', exact: true }).click();
    await page.locator('.search-result').first().waitFor();
    await fit('320 mobile global search');
    await page.keyboard.press('Escape');
    await page.locator('.mobile-menu').click();
    await page.setViewportSize({ width: 1024, height: 768 });
    assert.equal(await page.locator('.app-sidebar').evaluate(sidebar => sidebar.inert), false);
    assert.equal(await page.locator('.app-layout').evaluate(layout => layout.inert), false);
    assert.equal(await page.locator('.mobile-menu').getAttribute('aria-expanded'), 'false');
    checks.push({ label: 'mobile menu focus loop, inert background, Escape, backdrop, global search and resize cleanup', pass: true });

    for (const [role, routes] of [
      ['student', ['student-dashboard.html', 'student-submission.html', 'notebook.html']],
      ['teacher', ['teacher-dashboard.html', 'teacher-workshop.html', 'teacher-event-manage.html', 'teacher-assignment.html']],
      ['admin', ['admin-dashboard.html', 'admin-user-management.html', 'admin-config.html']],
    ]) {
      await signIn(page,base,role);
      await page.waitForURL(`**/${role}-dashboard.html`);
      await page.locator('#main-content h1').first().waitFor();
      if (role === 'student') {
        await go('notebook.html');
        assert.equal(await page.locator('.study-bookmark-card').count(), 0, 'New learners start with an empty notebook');
        for (const event of ['e48', 'e59']) {
          await go('museum.html?mode=exhibit&event=' + event);
          await page.locator('[data-museum-save]').click();
          await page.locator('[data-museum-save][aria-pressed=true]').waitFor();
        }
      }
      for (const [width, height] of [[320, 568], [667, 375], [768, 1024], [1024, 768]]) {
        await page.setViewportSize({ width, height });
        for (const route of routes) {
          await go(route);
          await fit(`${width}×${height} ${role} ${route}`);
          if (route === 'notebook.html' && width >= 681 && width <= 1100) {
            const columns = await page.locator('.study-bookmark-grid').evaluate(grid => getComputedStyle(grid).gridTemplateColumns.split(' ').length);
            assert.equal(columns, 2, 'Tablet notebook cards must have room to read');
          }
          if (route === 'notebook.html' && width === 768) await page.screenshot({ path: path.join(out, 'notebook-768.png') });
        }
      }
    }
    assert.deepEqual(errors, [], 'browser runtime errors');
    const report = { base, checkedAt: new Date().toISOString(), engine: 'Chromium', checks, errors };
    await fs.writeFile(path.join(out, 'responsive-report.json'), JSON.stringify(report, null, 2));
    console.log(JSON.stringify({ responsiveChecks: checks.length, errors, artifacts: out }, null, 2));
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
