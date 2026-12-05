/** Opt-in motion for TimeLine. Importing this module never touches the DOM. */
const engines = new WeakMap();
const PREFERENCE_KEY = 'timeline-preferences-v1';
const LIMITS = Object.freeze({ reveal: 160, parallax: 24, spotlight: 24, magnetic: 20, tilt: 20 });

export const clampMotion = (value, min, max) => Math.min(max, Math.max(min, Number(value) || 0));

export function parallaxOffset(top, height, viewportHeight, strength = 24) {
  if (!(viewportHeight > 0) || !(height > 0)) return 0;
  const distance = (Number(top) + Number(height) / 2 - viewportHeight / 2) / ((viewportHeight + height) / 2);
  return clampMotion(distance, -1, 1) * clampMotion(strength, -65, 65);
}

export function pointerMotion(x, y, width, height) {
  const nx = width > 0 ? clampMotion((x / width - 0.5) * 2, -1, 1) : 0;
  const ny = height > 0 ? clampMotion((y / height - 0.5) * 2, -1, 1) : 0;
  return { magnetX: nx * 5, magnetY: ny * 4, tiltX: -ny * 3.2, tiltY: nx * 4 };
}

/** Decide without changing native link behavior, including project subpaths. */
export function transitionURL(href, current, activation = {}) {
  if (activation.defaultPrevented || activation.button !== undefined && activation.button !== 0
    || activation.metaKey || activation.ctrlKey || activation.shiftKey || activation.altKey
    || activation.download || activation.target && activation.target !== '_self') return null;
  try {
    const from = new URL(current);
    const to = new URL(href, from);
    const directory = new URL('.', from).pathname;
    if (!/^https?:$/.test(from.protocol) || to.origin !== from.origin
      || !to.pathname.startsWith(directory) || !/\.html$/i.test(to.pathname)
      || to.hash || to.href === from.href) return null;
    return to.href;
  } catch { return null; }
}

/**
 * Attribute contract:
 * data-reveal / h1 .reveal-line; data-reveal-delay="0..700" (ms)
 * data-parallax="24" (maximum pixel offset), data-spotlight, data-magnetic,
 * data-tilt, and optional data-motion-toggle with data-motion-label child.
 * Put reveal on an outer wrapper when media also has parallax or tilt.
 */
export function initMotion(root = document) {
  const doc = root.nodeType === 9 ? root : root.ownerDocument;
  const win = doc?.defaultView;
  if (!win || !doc.body || typeof root.querySelectorAll !== 'function') return () => {};
  engines.get(doc)?.();

  const html = doc.documentElement;
  const body = doc.body;
  const scope = root.nodeType === 9 ? html : root;
  const reducedMedia = win.matchMedia('(prefers-reduced-motion: reduce)');
  const fineMedia = win.matchMedia('(hover: hover) and (pointer: fine)');
  const items = { reveal: new Set(), parallax: new Set(), spotlight: new Set(), magnetic: new Set(), tilt: new Set() };
  const revealed = new WeakSet();
  const pointerStates = new Map();
  const removers = [];
  let destroyed = false;
  let suspended = false;
  let reduced = true;
  let pointerAllowed = false;
  let frame = 0;
  let scanFrame = 0;
  let navTimer = 0;
  let transitionTimer = 0;
  let enterTimer = 0;
  let escapeTimer = 0;
  let navigating = false;
  let navigationId = 0;
  let scrollDirty = true;
  let previousFrame = 0;
  let revealObserver;
  let revealFallback = 0;
  let viewTransition;

  const progress = doc.createElement('div');
  progress.className = 'motion-scroll-progress';
  progress.setAttribute('aria-hidden', 'true');
  progress.innerHTML = '<span></span>';
  const curtain = doc.createElement('div');
  curtain.className = 'motion-transition-screen';
  curtain.setAttribute('aria-hidden', 'true');
  curtain.innerHTML = '<span class="motion-transition-rule"></span><span class="motion-transition-word">TimeLine<span>.</span></span>';
  const announcer = doc.createElement('span');
  announcer.className = 'motion-sr-only';
  announcer.setAttribute('role', 'status');
  announcer.setAttribute('aria-live', 'polite');
  body.append(progress, curtain, announcer);

  const listen = (target, type, handler, options) => {
    target.addEventListener(type, handler, options);
    removers.push(() => target.removeEventListener(type, handler, options));
  };
  const inScope = (element) => element?.isConnected && (scope === element || scope.contains(element));
  const mediaListen = (media, handler) => {
    if (media.addEventListener) listen(media, 'change', handler);
    else {
      media.addListener(handler);
      removers.push(() => media.removeListener(handler));
    }
  };
  const setVar = (element, name, value, unit = 'px') => element.style.setProperty(name, `${value.toFixed(2)}${unit}`);

  function reveal(element) {
    if (!element?.isConnected) return;
    revealed.add(element);
    element.classList.remove('motion-pending');
    element.classList.add('motion-revealed');
    revealObserver?.unobserve(element);
  }

  function resetPointer(element, immediate = false) {
    const state = pointerStates.get(element);
    if (!state) return;
    state.active = false;
    state.targetOpacity = 0;
    state.mx = state.my = state.rx = state.ry = 0;
    element.classList.remove('motion-pointer-active');
    if (immediate) {
      for (const name of ['--motion-magnet-x', '--motion-magnet-y', '--motion-tilt-x', '--motion-tilt-y', '--motion-spotlight-opacity']) element.style.removeProperty(name);
      pointerStates.delete(element);
    }
  }

  function clearNavigation() {
    navigationId++;
    win.clearTimeout(navTimer);
    win.clearTimeout(transitionTimer);
    win.clearTimeout(escapeTimer);
    navTimer = transitionTimer = escapeTimer = 0;
    navigating = false;
    html.classList.remove('motion-leaving');
    viewTransition?.skipTransition?.();
    viewTransition = null;
  }

  function schedule() {
    if (destroyed || suspended || doc.hidden || reduced || frame) return;
    frame = win.requestAnimationFrame(tick);
  }

  function tick(time) {
    frame = 0;
    if (destroyed || suspended || doc.hidden || reduced) return;
    const amount = 1 - Math.exp(-Math.min(40, previousFrame ? time - previousFrame : 16) / 65);
    previousFrame = time;
    if (scrollDirty) {
      scrollDirty = false;
      const viewportHeight = win.innerHeight;
      const scrollable = Math.max(0, html.scrollHeight - viewportHeight);
      progress.firstElementChild.style.transform = `scaleX(${scrollable ? clampMotion(win.scrollY / scrollable, 0, 1) : 0})`;
      // Geometry fallback keeps visible text readable if observer delivery stalls.
      for (const element of items.reveal) {
        if (!inScope(element) || revealed.has(element)) continue;
        const bounds = element.getBoundingClientRect();
        if (bounds.top < viewportHeight * .96 && bounds.bottom > 0) reveal(element);
      }
      for (const element of items.parallax) {
        if (!inScope(element)) continue;
        const bounds = element.getBoundingClientRect();
        if (bounds.bottom < -80 || bounds.top > viewportHeight + 80) continue;
        const strength = element.dataset.parallax === '' ? 24 : Number(element.dataset.parallax);
        setVar(element, '--motion-parallax', parallaxOffset(bounds.top, bounds.height, viewportHeight, strength));
      }
    }
    let settling = false;
    for (const [element, state] of pointerStates) {
      if (!inScope(element)) { pointerStates.delete(element); continue; }
      for (const [current, target] of [['x', 'tx'], ['y', 'ty'], ['cmx', 'mx'], ['cmy', 'my'], ['crx', 'rx'], ['cry', 'ry'], ['opacity', 'targetOpacity']]) {
        state[current] += (state[target] - state[current]) * amount;
        if (Math.abs(state[target] - state[current]) > 0.05) settling = true;
      }
      if (items.spotlight.has(element)) {
        setVar(element, '--motion-pointer-x', state.x);
        setVar(element, '--motion-pointer-y', state.y);
        element.style.setProperty('--motion-spotlight-opacity', state.opacity.toFixed(3));
      }
      if (items.magnetic.has(element)) {
        setVar(element, '--motion-magnet-x', state.cmx);
        setVar(element, '--motion-magnet-y', state.cmy);
      }
      if (items.tilt.has(element)) {
        setVar(element, '--motion-tilt-x', state.crx, 'deg');
        setVar(element, '--motion-tilt-y', state.cry, 'deg');
      }
      if (!state.active && !settling) pointerStates.delete(element);
    }
    if (settling) schedule();
  }

  function scan() {
    scanFrame = 0;
    if (destroyed) return;
    for (const [kind, set] of Object.entries(items)) {
      for (const element of set) {
        if (!inScope(element)) {
          revealObserver?.unobserve(element);
          pointerStates.delete(element);
          set.delete(element);
        }
      }
      const selector = kind === 'reveal' ? '[data-reveal],h1 .reveal-line' : `[data-${kind}]`;
      const found = [...(scope.matches?.(selector) ? [scope] : []), ...scope.querySelectorAll(selector)].slice(0, LIMITS[kind]);
      for (const [index, element] of found.entries()) {
        if (set.has(element)) continue;
        set.add(element);
        if (kind !== 'reveal') continue;
        const delay = element.hasAttribute('data-reveal-delay') ? Number(element.dataset.revealDelay) : element.classList.contains('reveal-line') ? index % 5 * 95 : index % 4 * 65;
        element.style.setProperty('--motion-delay', `${clampMotion(delay, 0, 700)}ms`);
        if (reduced || revealed.has(element) || !revealObserver) reveal(element);
        else {
          element.classList.add('motion-pending');
          revealObserver.observe(element);
        }
      }
    }
    updateToggles();
    scrollDirty = true;
    schedule();
  }

  function queueScan() {
    if (!scanFrame && !destroyed && !suspended) scanFrame = win.requestAnimationFrame(scan);
  }

  function updateToggles() {
    const buttons = [...doc.querySelectorAll('[data-motion-toggle]')].slice(0, 32);
    for (const button of buttons) {
      button.setAttribute('aria-pressed', String(reduced));
      button.setAttribute('aria-label', reducedMedia.matches ? 'Thiết bị đang bật giảm chuyển động' : reduced ? 'Bật chuyển động' : 'Giảm chuyển động');
      button.title = reducedMedia.matches ? 'Đang theo tùy chọn giảm chuyển động của thiết bị' : reduced ? 'Bật chuyển động' : 'Giảm chuyển động';
      const label = button.querySelector('[data-motion-label]');
      const text = reduced ? 'Chuyển động: tối giản' : 'Chuyển động: đầy đủ';
      // Reassigning equal text still replaces its node and re-triggers our
      // childList observer. Keep the scan path inert once labels are current.
      if (label && label.textContent !== text) label.textContent = text;
    }
  }

  function syncPreferences() {
    const nextReduced = reducedMedia.matches || body.classList.contains('reduce-motion');
    pointerAllowed = fineMedia.matches && !nextReduced;
    const changed = nextReduced !== reduced;
    reduced = nextReduced;
    html.classList.toggle('motion-reduced', reduced);
    html.classList.toggle('motion-enabled', !reduced);
    if (reduced) {
      win.cancelAnimationFrame(frame);
      frame = 0;
      clearNavigation();
      html.classList.remove('motion-entering');
      for (const element of items.reveal) reveal(element);
      for (const element of items.parallax) element.style.removeProperty('--motion-parallax');
    }
    if (!pointerAllowed) for (const element of pointerStates.keys()) resetPointer(element, true);
    if (changed && !reduced) { previousFrame = 0; scrollDirty = true; schedule(); }
    updateToggles();
  }

  function handlePointer(event) {
    if (!pointerAllowed || event.pointerType === 'touch' || suspended || doc.hidden) return;
    const target = event.target?.nodeType === 1 ? event.target : event.target?.parentElement;
    if (!target) return;
    const hovered = new Set();
    for (const kind of ['spotlight', 'magnetic', 'tilt']) {
      const element = target.closest(`[data-${kind}]`);
      if (element && items[kind].has(element)) hovered.add(element);
    }
    for (const element of pointerStates.keys()) if (!hovered.has(element)) resetPointer(element);
    for (const element of hovered) {
      const box = element.getBoundingClientRect();
      const x = clampMotion(event.clientX - box.left, 0, box.width);
      const y = clampMotion(event.clientY - box.top, 0, box.height);
      const values = pointerMotion(x, y, box.width, box.height);
      const state = pointerStates.get(element) || { x, y, cmx: 0, cmy: 0, crx: 0, cry: 0, opacity: 0 };
      Object.assign(state, { tx: x, ty: y, mx: values.magnetX, my: values.magnetY, rx: values.tiltX, ry: values.tiltY, targetOpacity: 1, active: true });
      pointerStates.set(element, state);
      element.classList.add('motion-pointer-active');
    }
    schedule();
  }

  function leavePointer() {
    for (const [element, state] of pointerStates) { state.targetOpacity = 0; resetPointer(element); }
    schedule();
  }

  function handleToggle(event) {
    const button = event.target?.closest?.('[data-motion-toggle]');
    if (!button) return;
    event.preventDefault();
    if (reducedMedia.matches) {
      announcer.textContent = 'Thiết bị đang bật giảm chuyển động. TimeLine tôn trọng tùy chọn này.';
      return;
    }
    const userReduced = !body.classList.contains('reduce-motion');
    body.classList.toggle('reduce-motion', userReduced);
    try {
      const stored = JSON.parse(win.localStorage.getItem(PREFERENCE_KEY) || '{}');
      const preferences = stored && typeof stored === 'object' && !Array.isArray(stored) ? stored : {};
      preferences.reducedMotion = userReduced;
      win.localStorage.setItem(PREFERENCE_KEY, JSON.stringify(preferences));
    } catch { /* The preference continues to work for this page if storage is denied. */ }
    syncPreferences();
    doc.dispatchEvent(new win.CustomEvent('timeline:motion-change', { detail: { reducedMotion: userReduced } }));
    announcer.textContent = userReduced ? 'Đã giảm chuyển động.' : 'Đã bật chuyển động.';
  }

  function handleNavigation(event) {
    if (reduced || suspended || navigating) return;
    const anchor = event.target?.closest?.('a[href]');
    if (!anchor || anchor.closest('[data-no-transition]') || anchor.getAttribute('rel')?.split(/\s+/).includes('external')) return;
    const href = transitionURL(anchor.getAttribute('href'), win.location.href, {
      defaultPrevented: event.defaultPrevented, button: event.button,
      metaKey: event.metaKey, ctrlKey: event.ctrlKey, shiftKey: event.shiftKey, altKey: event.altKey,
      download: anchor.hasAttribute('download'), target: anchor.getAttribute('target'),
    });
    if (!href) return;
    event.preventDefault();
    navigating = true;
    const requestId = ++navigationId;
    let departureScheduled = false;
    const isCurrent = () => requestId === navigationId && navigating && !destroyed && !suspended && !reduced;
    const depart = () => { if (isCurrent()) html.classList.add('motion-leaving'); };
    const scheduleDeparture = () => {
      if (!isCurrent() || departureScheduled) return;
      departureScheduled = true;
      win.clearTimeout(transitionTimer);
      transitionTimer = 0;
      depart();
      // A view-transition update may be delayed while the browser captures its
      // old state. Only count the curtain's visible interval once it is ready.
      navTimer = win.setTimeout(() => {
        navTimer = 0;
        if (!isCurrent()) return;
        try { win.location.assign(href); }
        catch { clearNavigation(); }
      }, 220);
    };
    const fallback = () => {
      if (!isCurrent()) return;
      viewTransition?.skipTransition?.();
      scheduleDeparture();
    };
    if (typeof doc.startViewTransition === 'function') {
      // The optional API must not trap a click if its callback/ready promise
      // stalls. Late callbacks are guarded by the navigation request identity.
      transitionTimer = win.setTimeout(fallback, 300);
      try {
        viewTransition = doc.startViewTransition(depart);
        viewTransition.ready.then(scheduleDeparture, fallback);
        viewTransition.finished.catch(() => {});
      } catch { fallback(); }
    } else scheduleDeparture();
    // A denied or interrupted navigation must never leave a curtain over the UI.
    escapeTimer = win.setTimeout(clearNavigation, 1800);
  }

  function restore() {
    suspended = false;
    previousFrame = 0;
    clearNavigation();
    html.classList.remove('motion-entering');
    syncPreferences();
    scan();
  }

  function suspend() {
    suspended = true;
    win.cancelAnimationFrame(frame);
    win.cancelAnimationFrame(scanFrame);
    frame = scanFrame = 0;
    leavePointer();
    clearNavigation();
  }

  function cleanup() {
    if (destroyed) return;
    destroyed = true;
    suspend();
    win.clearTimeout(enterTimer);
    win.clearTimeout(revealFallback);
    revealObserver?.disconnect();
    contentObserver.disconnect();
    preferenceObserver.disconnect();
    removers.forEach((remove) => remove());
    for (const element of items.reveal) {
      element.classList.remove('motion-pending', 'motion-revealed');
      element.style.removeProperty('--motion-delay');
    }
    for (const set of Object.values(items)) for (const element of set) {
      element.classList.remove('motion-pointer-active');
      for (const name of ['--motion-parallax', '--motion-magnet-x', '--motion-magnet-y', '--motion-tilt-x', '--motion-tilt-y', '--motion-pointer-x', '--motion-pointer-y', '--motion-spotlight-opacity']) element.style.removeProperty(name);
    }
    pointerStates.clear();
    html.classList.remove('motion-enabled', 'motion-reduced', 'motion-entering', 'motion-leaving');
    progress.remove(); curtain.remove(); announcer.remove();
    engines.delete(doc);
  }

  syncPreferences();
  if ('IntersectionObserver' in win) {
    revealObserver = new win.IntersectionObserver((entries) => {
      for (const entry of entries) if (entry.isIntersecting) reveal(entry.target);
    }, { rootMargin: '0px 0px -4% 0px', threshold: 0.08 });
  }
  scan();
  if (!reduced) {
    html.classList.add('motion-entering');
    enterTimer = win.setTimeout(() => html.classList.remove('motion-entering'), 1000);
  }
  // Fail open even if an observer is throttled or a page is restored off-screen.
  revealFallback = win.setTimeout(() => {
    for (const element of items.reveal) {
      const bounds = element.getBoundingClientRect();
      if (bounds.top < win.innerHeight && bounds.bottom > 0) reveal(element);
    }
  }, 12000);
  const contentObserver = new win.MutationObserver(queueScan);
  contentObserver.observe(scope, { childList: true, subtree: true });
  const preferenceObserver = new win.MutationObserver(syncPreferences);
  preferenceObserver.observe(body, { attributes: true, attributeFilter: ['class'] });
  listen(win, 'scroll', () => { scrollDirty = true; schedule(); }, { passive: true });
  listen(win, 'resize', () => { scrollDirty = true; leavePointer(); schedule(); }, { passive: true });
  listen(scope, 'pointermove', handlePointer, { passive: true });
  listen(scope, 'pointerleave', leavePointer, { passive: true });
  listen(doc, 'focusin', leavePointer);
  listen(doc, 'click', handleToggle);
  listen(doc, 'click', handleNavigation);
  listen(win, 'pagehide', suspend);
  listen(win, 'pageshow', restore);
  listen(doc, 'visibilitychange', () => {
    if (doc.hidden) {
      win.cancelAnimationFrame(frame); frame = 0; leavePointer();
    } else { previousFrame = 0; scrollDirty = true; schedule(); }
  });
  listen(win, 'storage', (event) => {
    if (event.key !== PREFERENCE_KEY) return;
    try { body.classList.toggle('reduce-motion', !!JSON.parse(event.newValue || '{}').reducedMotion); } catch { /* Invalid external preferences are ignored. */ }
    syncPreferences();
  });
  mediaListen(reducedMedia, syncPreferences);
  mediaListen(fineMedia, () => { syncPreferences(); leavePointer(); });
  engines.set(doc, cleanup);
  return cleanup;
}
