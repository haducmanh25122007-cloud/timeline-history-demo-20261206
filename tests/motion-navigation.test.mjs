import test from 'node:test';
import assert from 'node:assert/strict';
import { initMotion } from '../js/motion.js';

// Exercise the engine's real event/lifecycle path with a deterministic clock.
// No fake CSS or promise timing is used as evidence of visual browser output.
function harness() {
  const listeners = new Map();
  const timers = new Map();
  const navigations = [];
  let now = 0;
  let nextId = 1;
  const created = [];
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
  const doc = { ...events(), nodeType: 9, defaultView: win, body, documentElement: html, createElement() { const el = element(); created.push(el); return el; }, querySelectorAll: () => [] };
  const cleanup = initMotion(doc);
  const curtain = created.find(el => el.className === 'motion-transition-screen');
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
  function finish(propertyName = 'opacity', target = curtain) {
    dispatch(curtain, 'transitionend', {propertyName, target});
  }
  return {click, advance, finish, cleanup, navigations, html, suspend: () => dispatch(win, 'pagehide')};
}

test('navigation waits for the curtain even if the browser paints late', () => {
  const h = harness();
  h.click();
  h.advance(330);
  assert.equal(h.navigations.length, 0);
  assert(h.html.classList.contains('motion-leaving'));
  h.finish();
  assert.deepEqual(h.navigations, [{ href: 'https://example.org/timeline/museum.html', at: 330, curtain: true }]);
  h.finish(); h.advance(2000);
  assert.equal(h.navigations.length, 1);
  h.cleanup();
});

test('missing animation events still lead to one navigation within a second', () => {
  const h = harness();
  h.click(); h.advance(1000);
  assert.equal(h.navigations.length, 1);
  assert.equal(h.navigations[0].curtain, true);
  h.finish(); h.advance(1000);
  assert.equal(h.navigations.length, 1);
  h.cleanup();
});

test('suspension or teardown cancels navigation and ignores late animation events', () => {
  for (const action of ['suspend', 'cleanup']) {
    const h = harness();
    h.click(); h.advance(100); h[action]();
    h.finish(); h.advance(2000);
    assert.equal(h.navigations.length, 0, action);
    assert.equal(h.html.classList.contains('motion-leaving'), false, action);
    h.cleanup();
  }
});

test('a child animation or another CSS property cannot finish navigation early', () => {
  const h = harness();
  h.click(); h.advance(100);
  h.finish('opacity', {}); h.finish('translate');
  assert.equal(h.navigations.length, 0);
  h.advance(120); h.finish();
  assert.equal(h.navigations.length, 1);
  h.cleanup();
});
