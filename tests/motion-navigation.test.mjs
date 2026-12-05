import test from 'node:test';
import assert from 'node:assert/strict';
import { initMotion } from '../js/motion.js';

// Exercise the engine's real event/lifecycle path with a deterministic clock.
// No fake CSS or promise timing is used as evidence of visual browser output.
function harness({ transition = 'pending' } = {}) {
  const listeners = new Map();
  const timers = new Map();
  const navigations = [];
  let now = 0;
  let nextId = 1;
  let update;
  let ready;
  let skipped = 0;
  const events = () => ({
    addEventListener(type, handler) { const handlers = listeners.get(this) || new Map(); handlers.set(type, [...(handlers.get(type) || []), handler]); listeners.set(this, handlers); },
    removeEventListener(type, handler) { const handlers = listeners.get(this); if (handlers) handlers.set(type, (handlers.get(type) || []).filter(item => item !== handler)); },
  });
  const classes = () => {
    const values = new Set();
    return { add: (...names) => names.forEach(name => values.add(name)), remove: (...names) => names.forEach(name => values.delete(name)), contains: name => values.has(name), toggle(name, force) { const add = force ?? !values.has(name); if (add) values.add(name); else values.delete(name); return add; } };
  };
  const element = () => ({ ...events(), classList: classes(), style: { setProperty() {}, removeProperty() {} }, setAttribute() {}, querySelectorAll: () => [], contains: () => false, remove() {}, firstElementChild: { style: {} } });
  const html = element();
  const body = { ...element(), append() {} };
  const win = {
    ...events(), location: { href: 'https://example.org/timeline/index.html', assign(href) { navigations.push({ href, at: now, curtain: html.classList.contains('motion-leaving') }); } },
    matchMedia: () => ({ ...events(), matches: false }),
    setTimeout(callback, delay) { const id = nextId++; timers.set(id, { at: now + delay, callback }); return id; },
    clearTimeout: id => timers.delete(id),
    requestAnimationFrame: () => nextId++, cancelAnimationFrame() {},
    MutationObserver: class { observe() {} disconnect() {} },
  };
  const doc = { ...events(), nodeType: 9, defaultView: win, body, documentElement: html, createElement: element, querySelectorAll: () => [] };
  if (transition !== 'absent') doc.startViewTransition = callback => {
    if (transition === 'throw') throw new Error('Unavailable transition');
    update = callback;
    return { ready: new Promise(resolve => { ready = resolve; }), finished: new Promise(() => {}), skipTransition() { skipped++; } };
  };
  const cleanup = initMotion(doc);
  const dispatch = (target, type, event = {}) => (listeners.get(target)?.get(type) || []).forEach(handler => handler(event));
  const click = () => {
    const anchor = { getAttribute: name => name === 'href' ? './museum.html' : null, hasAttribute: () => false, closest: selector => selector === 'a[href]' ? anchor : null };
    const event = { target: anchor, button: 0, preventDefault() { this.defaultPrevented = true; } };
    dispatch(doc, 'click', event);
    assert.equal(event.defaultPrevented, true);
  };
  const advance = milliseconds => {
    const end = now + milliseconds;
    while (true) {
      const due = [...timers.entries()].filter(([, timer]) => timer.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
      if (!due) break;
      now = due[1].at; timers.delete(due[0]); due[1].callback();
    }
    now = end;
  };
  return { click, advance, cleanup, navigations, html, update: () => update?.(), ready: () => ready?.(), suspend: () => dispatch(win, 'pagehide'), get skipped() { return skipped; } };
}

test('navigation waits for a delayed view-transition callback and ready state before the curtain interval', async () => {
  const h = harness();
  h.click(); h.advance(200);
  assert.equal(h.navigations.length, 0);
  h.update();
  assert(h.html.classList.contains('motion-leaving'));
  h.advance(40);
  assert.equal(h.navigations.length, 0);
  h.ready(); await Promise.resolve();
  h.advance(219); assert.equal(h.navigations.length, 0);
  h.advance(1); assert.deepEqual(h.navigations, [{ href: 'https://example.org/timeline/museum.html', at: 460, curtain: true }]);
  h.cleanup();
});

test('a stalled optional transition falls back to the curtain and still follows the link once', async () => {
  const h = harness();
  h.click(); h.advance(300);
  assert.equal(h.skipped, 1);
  assert(h.html.classList.contains('motion-leaving'));
  h.advance(220); assert.equal(h.navigations.length, 1);
  h.update(); h.ready(); await Promise.resolve();
  h.advance(500); assert.equal(h.navigations.length, 1);
  h.cleanup();
});

test('suspension or teardown cancels timers and invalidates a late transition callback', async () => {
  for (const action of ['suspend', 'cleanup']) {
    const h = harness();
    h.click(); h.advance(100); h[action]();
    h.update(); h.ready(); await Promise.resolve(); h.advance(2000);
    assert.equal(h.navigations.length, 0, action);
    assert.equal(h.html.classList.contains('motion-leaving'), false, action);
    h.cleanup();
  }
});

test('unavailable or throwing view-transition APIs use the same 220ms curtain path', () => {
  for (const transition of ['absent', 'throw']) {
    const h = harness({ transition });
    h.click(); h.advance(219); assert.equal(h.navigations.length, 0, transition);
    h.advance(1); assert.equal(h.navigations.length, 1, transition);
    assert.equal(h.navigations[0].curtain, true);
    h.cleanup();
  }
});
