import test from 'node:test';
import assert from 'node:assert/strict';
import { clampMotion, parallaxOffset, pointerMotion, transitionURL, initMotion } from '../js/motion.js';

test('motion module imports safely without a document or animation loop', () => {
  assert.equal(typeof initMotion, 'function');
  assert.equal(clampMotion('bad', -2, 2), 0);
  assert.equal(clampMotion(200, -2, 2), 2);
});

test('parallax stays bounded, centers media and rejects missing geometry', () => {
  assert.equal(parallaxOffset(300, 200, 800, 24), 0);
  assert.equal(parallaxOffset(-10000, 200, 800, 24), -24);
  assert.equal(parallaxOffset(10000, 200, 800, 24), 24);
  assert.equal(parallaxOffset(10000, 200, 800, 9000), 65);
  assert.equal(parallaxOffset(0, 0, 800), 0);
  assert.equal(parallaxOffset(0, 100, 0), 0);
});

test('pointer effects remain subtle even outside the element bounds', () => {
  assert.deepEqual(pointerMotion(50, 50, 100, 100), { magnetX: 0, magnetY: 0, tiltX: -0, tiltY: 0 });
  assert.deepEqual(pointerMotion(-100, 999, 100, 100), { magnetX: -5, magnetY: 4, tiltX: -3.2, tiltY: -4 });
  assert.equal(pointerMotion(999, 5, 0, 0).magnetX, 0);
});

const current = 'https://example.org/timeline/index.html';
test('page transitions only intercept ordinary same-project HTML destinations', () => {
  assert.equal(transitionURL('./museum.html?period=p2', current), 'https://example.org/timeline/museum.html?period=p2');
  assert.equal(transitionURL('./teacher-dashboard.html', current, { button: 0 }), 'https://example.org/timeline/teacher-dashboard.html');
  for (const href of ['#chapter', './museum.html#chapter', './index.html', '../other.html', '/another/museum.html', 'https://other.org/museum.html', './archive.zip', 'mailto:a@example.org', 'javascript:alert(1)']) assert.equal(transitionURL(href, current), null, href);
});

test('modified clicks, targets and downloads keep native browser behavior', () => {
  for (const activation of [{ button: 1 }, { button: 2 }, { ctrlKey: true }, { metaKey: true }, { shiftKey: true }, { altKey: true }, { defaultPrevented: true }, { target: '_blank' }, { target: 'lesson' }, { download: true }]) assert.equal(transitionURL('./museum.html', current, activation), null);
  assert.equal(transitionURL('./museum.html', current, { target: '_self' }), 'https://example.org/timeline/museum.html');
  assert.equal(transitionURL('./museum.html', 'not a URL'), null);
});
