import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { routes } from '../js/routes.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const requiredPages = [
  'exam-prep',
  'index', 'visitor-preview', 'register', 'login', 'forgot-password',
  'student-dashboard', 'student-timeline', 'student-causality',
  'student-quiz', 'student-submission',
  'teacher-dashboard', 'teacher-event-manage', 'teacher-timeline-build',
  'teacher-causality-build', 'teacher-assignment',
  'admin-dashboard', 'admin-user-management', 'admin-config',
  'profile', 'settings', 'notifications', '403', '404',
];

async function filesWithin(folder, extensions) {
  const files = [];
  for (const entry of await readdir(folder, { withFileTypes: true })) {
    const full = path.join(folder, entry.name);
    if (entry.isDirectory()) files.push(...await filesWithin(full, extensions));
    else if (extensions.has(path.extname(entry.name))) files.push(full);
  }
  return files;
}

function isExternal(reference) {
  return /^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(reference);
}

function resolveWithin(baseFolder, reference, label) {
  const clean = decodeURIComponent(reference.split(/[?#]/, 1)[0]);
  const resolved = path.resolve(baseFolder, clean);
  assert.ok(resolved.startsWith(root + path.sep), `${label}: reference escapes the project`);
  return resolved;
}

async function regularFile(filename, label) {
  const info = await stat(filename).catch(() => null);
  assert.ok(info?.isFile(), `${label}: missing file ${path.relative(root, filename)}`);
  assert.ok(info.size > 0, `${label}: empty file`);
}

test('route inventory contains all required workflows and unique safe filenames', () => {
  const ids = routes.map((route) => route.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of requiredPages) assert.ok(ids.includes(id), `Missing screen ${id}`);
  for (const route of routes) {
    assert.match(route.id, /^[a-z0-9-]+$/);
    assert.ok(route.title.length > 2);
    assert.ok(['guest', 'student', 'teacher', 'admin', 'shared'].includes(route.role));
  }
});

test('every route has actual source and built HTML with accessible boot structure and relative entrypoints', async () => {
  const titles = new Set();
  for (const route of routes) {
    for (const folder of [root, dist]) {
      const filename = path.join(folder, `${route.id}.html`);
      await regularFile(filename, route.id);
      const html = await readFile(filename, 'utf8');
      assert.match(html, /<!doctype html>/i);
      assert.match(html, /<html\s+lang="vi"/);
      assert.match(html, /name="viewport"/);
      assert.match(html, /id="app"/);
      assert.match(html, /aria-live="polite"/);
      assert.match(html, /<noscript>/);
      assert.ok(html.includes(`<title>${route.title} · TimeLine</title>`));
      const scripts = [...html.matchAll(/<script\b[^>]*src="([^"]+)"[^>]*>/g)];
      assert.ok(scripts.length > 0);
      assert.ok(scripts.every(([tag, src]) => tag.includes('type="module"') && src.startsWith('./')));
      const styles = [...html.matchAll(/<link\b[^>]*rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/g)];
      assert.ok(styles.length > 0);
      for (const [, reference] of [...scripts, ...styles]) {
        assert.ok(reference.startsWith('./'), `${route.id}: use project-relative asset paths`);
        await regularFile(resolveWithin(folder, reference, route.id), route.id);
        const underProject = new URL(reference, `https://example.test/timeline-demo/${route.id}.html`);
        assert.ok(underProject.pathname.startsWith('/timeline-demo/'));
      }
    }
    titles.add(route.title);
  }
  assert.equal(titles.size, routes.length, 'Routes should have distinct page titles');
  assert.equal((await stat(path.join(dist, '.nojekyll'))).isFile(), true);
});

test('all local ES module imports and import-meta data URLs resolve in source and built output', async () => {
  for (const folder of [root, dist]) {
    const scripts = await filesWithin(path.join(folder, 'js'), new Set(['.js', '.mjs']));
    assert.ok(scripts.length > 5);
    let imports = 0;
    for (const filename of scripts) {
      const source = await readFile(filename, 'utf8');
      const dependencies = [
        ...[...source.matchAll(/^\s*import(?:[^'"\n]+?\sfrom\s*)?\s*['"]([^'"]+)['"]/gm)].map((match) => match[1]),
        ...[...source.matchAll(/\bimport\(\s*['"]([^'"]+)['"]\s*\)/g)].map((match) => match[1]),
        ...[...source.matchAll(/new URL\(\s*['"]([^'"]+)['"]\s*,\s*import\.meta\.url\s*\)/g)].map((match) => match[1]),
      ];
      for (const dependency of dependencies) {
        imports++;
        assert.match(dependency, /^\.{1,2}\//, `${path.basename(filename)}: avoid bare or root-absolute imports`);
        await regularFile(resolveWithin(path.dirname(filename), dependency, filename), filename);
      }
    }
    assert.ok(imports >= 7, 'Check module graph, not just entrypoint HTML');
  }
});

test('CSS URLs and literal markup links/assets resolve without depending on a domain root', async () => {
  const routeNames = new Set(routes.map((route) => `${route.id}.html`));
  for (const folder of [root, dist]) {
    const styles = await filesWithin(path.join(folder, 'css'), new Set(['.css']));
    for (const filename of styles) {
      const css = await readFile(filename, 'utf8');
      for (const [, raw] of css.matchAll(/url\(\s*['"]?([^)'"\s]+)['"]?\s*\)/g)) {
        if (isExternal(raw)) continue;
        assert.ok(!raw.startsWith('/'), `${filename}: CSS asset must remain below deployment prefix`);
        await regularFile(resolveWithin(path.dirname(filename), raw, filename), filename);
      }
    }
    const scripts = await filesWithin(path.join(folder, 'js'), new Set(['.js']));
    const htmlFiles = routes.map((route) => path.join(folder, `${route.id}.html`));
    for (const filename of [...scripts, ...htmlFiles]) {
      const source = await readFile(filename, 'utf8');
      for (const [, raw] of source.matchAll(/\b(?:href|src)\s*=\s*['"]([^'"]+)['"]/g)) {
        if (raw.includes('${') || isExternal(raw)) continue;
        assert.ok(!raw.startsWith('/'), `${filename}: ${raw} escapes GitHub project prefix`);
        const resolved = resolveWithin(folder, raw, filename);
        await regularFile(resolved, filename);
        if (/\.html(?:[?#]|$)/.test(raw)) {
          assert.ok(routeNames.has(path.basename(raw.split(/[?#]/, 1)[0])), `${filename}: unknown route ${raw}`);
        }
      }
    }
  }
});

test('seed event illustrations exist in source and deployment bundle', async () => {
  const seed = JSON.parse(await readFile(path.join(root, 'assets/data/seed.json'), 'utf8'));
  const illustrations = new Set(seed.events.map((event) => event.image).filter(Boolean));
  assert.ok(illustrations.size > 0);
  for (const image of illustrations) {
    assert.match(image, /^(?:\.\/|\/)?assets\//);
    const relative = image.replace(/^(?:\.\/|\/)/, '');
    for (const folder of [root, dist]) {
      await regularFile(resolveWithin(folder, relative, 'Event illustration'), image);
    }
  }
});

test('deployable runtime contains no LMS host, remote submission endpoint or hidden network writer', async () => {
  for (const folder of [root, dist]) {
    const runtime = [
      ...await filesWithin(path.join(folder, 'js'), new Set(['.js'])),
      ...routes.map((route) => path.join(folder, `${route.id}.html`)),
      path.join(folder, 'assets/data/seed.json'),
    ];
    for (const filename of runtime) {
      const source = await readFile(filename, 'utf8');
      assert.doesNotMatch(source, /vietcodedi\.id\.vn/i, `${filename}: actual LMS host in runtime`);
      assert.doesNotMatch(source, /\bfetch\(\s*['"]https?:\/\//i, `${filename}: remote fetch endpoint`);
      assert.doesNotMatch(source, /\b(?:XMLHttpRequest|WebSocket)\b|navigator\.sendBeacon\s*\(/, `${filename}: unexpected network writer`);
      assert.doesNotMatch(source, /<form\b[^>]*action\s*=\s*['"]https?:\/\//i, `${filename}: remote form action`);
    }
  }
});
