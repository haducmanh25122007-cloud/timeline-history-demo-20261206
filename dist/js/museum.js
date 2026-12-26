import { formatHistoricalYear } from './history.js?v=5.0.1';
import {
  exhibitionEvents,
  resolveExhibitionSelection,
  displayDate,
  constellation,
  comparePair,
  safeSource,
  isExhibited,
} from './museum-model.js?v=5.0.1';
import { searchCommonsMedia } from './commons-media.js?v=5.0.1';
import { loadMediaManifest, curatedEventMedia, eventImage, eventImageAlt } from './event-media.js?v=5.0.1';
import { groundedHistoryAnswer } from './history-assistant.js?v=5.0.1';
import { eventVideo } from './curated-video.js?v=5.0.1';

const STORAGE_KEY = 'timeline-museum-v2';
const AUTOPLAY_DELAY_MS = 14000;
const IMAGE_PRELOAD_TIMEOUT_MS = 12000;
const MODES = [
  ['exhibit', 'Triển lãm', 'image'],
  ['stars', 'Chòm sao sự kiện', 'network'],
  ['compare', 'Đối chiếu', 'timeline'],
];

function readState() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') || {};
  } catch {
    return {};
  }
}

export async function renderMuseum(ctx) {
  const { root, api, ui } = ctx;
  const escapeHtml = ui.escape;
  const [allEvents, rawPeriods, allLinks] = await Promise.all([
    api.list('events'),
    api.list('periods'),
    api.list('causalityLinks'),
    loadMediaManifest(),
  ]);
  const events = exhibitionEvents(allEvents);
  const periods = rawPeriods.filter(isExhibited);
  const links = allLinks.filter(isExhibited);
  const user = api.currentUser();
  if (!events.length) {
    root.innerHTML = ui.empty(
      'Phòng triển lãm đang được chuẩn bị',
      'Chưa có sự kiện đã xuất bản để trưng bày.',
      '<a href="./settings.html" class="btn btn-secondary">Kiểm tra dữ liệu</a>',
    );
    return;
  }
  const stored = readState();
  const params = new URLSearchParams(location.search);
  let { period, filtered, selectedId } = resolveExhibitionSelection(events, periods, {
    eventId: params.get('event'),
    periodId: params.get('period'),
    storedPeriodId: stored.period,
    storedEventId: stored.event,
  });
  let mode = MODES.some(([id]) => id === params.get('mode')) ? params.get('mode') : 'exhibit';
  let compareLeft = selectedId;
  let compareRight = filtered.find((item) => item.id !== compareLeft)?.id || '';
  let playing = false;
  let timer = null;
  let destroyed = false;
  let progress = [];
  let bookmarks = [];
  const control = new AbortController();
  const signal = control.signal;
  let stageControl = new AbortController();
  const motionQuery = matchMedia('(prefers-reduced-motion: reduce)');
  const reducedMotion = () =>
    motionQuery.matches || document.body.classList.contains('reduce-motion');
  let sceneKey = '';
  let sceneDirection = 1;
  let sceneAnimations = [];
  const mediaCache = new Map();
  const usedMediaIds = new Set();
  let mediaRequestId = 0;

  root.classList.add('museum-page');
  root.innerHTML = `
    <section class="museum" aria-label="Bảo tàng TimeLine">
      <header class="museum-heading">
        <div><p class="museum-kicker"><span></span> TIMELINE / BẢO TÀNG SỐ</p><h1>Lịch sử, <em>ngay trước mắt.</em></h1><p>Nhìn tư liệu. Lần theo câu chuyện. Tìm góc nhìn của bạn.</p></div>
        <div class="museum-heading-aside"><span class="museum-edition">${events.length} HỒ SƠ / ${periods.length} GIAI ĐOẠN</span><button class="museum-button museum-fullscreen" data-museum-fullscreen>${ui.icon('fullscreen', 17)}<span>Toàn màn hình</span></button></div>
      </header>
      <div class="museum-console">
        <div class="museum-mode-tabs" role="tablist" aria-label="Góc nhìn bảo tàng"><span class="museum-tab-indicator" aria-hidden="true"></span>${MODES.map(([id, label, icon], index) => `<button role="tab" id="museum-tab-${id}" aria-label="${label}" aria-controls="museum-stage" data-mode="${id}"><small aria-hidden="true">0${index + 1}</small>${ui.icon(icon, 17)}<span>${label}</span></button>`).join('')}</div>
        <label class="museum-period"><span>GIAI ĐOẠN</span><select aria-label="Giai đoạn triển lãm" data-museum-period><option value="">Toàn bộ bộ sưu tập</option>${periods.map((item) => `<option value="${escapeHtml(item.id)}" ${item.id === period ? 'selected' : ''}>${escapeHtml(item.name)}</option>`).join('')}</select></label>
      </div>
      <div id="museum-stage" class="museum-stage" role="tabpanel" tabindex="0"></div>
      <details class="museum-history-assistant"><summary><span><strong>Tra cứu học liệu cục bộ</strong><small>Tìm trong ${events.length} hồ sơ · không cần khóa API</small></span>${ui.icon('search', 17)}</summary><div class="museum-history-assistant-body"><p>Phần tra cứu này lấy trích đoạn đã biên tập, không sinh câu trả lời bằng AI. Để trò chuyện và nhờ giải thích bài, mở Trợ lý TimeLine.</p><button class="museum-button" type="button" data-museum-ask-ai>${ui.icon('sparkles', 16)}Hỏi AI về hồ sơ đang xem</button><form data-history-assistant-form><label class="museum-sr-only" for="museum-history-question">Câu hỏi lịch sử</label><input id="museum-history-question" name="question" maxlength="180" placeholder="Ví dụ: Apollo 11 đã mở ra điều gì?" required><button class="museum-button" type="submit">Tra cứu ${ui.icon('arrow', 15)}</button></form><div class="museum-history-answer" data-history-answer aria-live="polite"></div></div></details>
      <footer class="museum-footnote"><span>${ui.icon('info', 14)} Ảnh và phim có nguồn, giấy phép và chú thích riêng; tranh tái hiện không phải ảnh chụp trực tiếp sự kiện.</span><a data-lesson href="./practice.html">Thực hành theo giai đoạn ${ui.icon('arrow', 15)}</a></footer>
      <details class="museum-credit"><summary>Nguồn ảnh & giấy phép</summary><div data-museum-credit><p>Bộ ảnh tuyển chọn được lưu cùng website; tác giả, giấy phép, nguồn và bản chất tư liệu hiển thị cạnh ảnh. Tìm thêm qua Wikimedia Commons chỉ dùng khi chưa có ảnh tuyển chọn.</p></div></details>
      <p class="museum-announcement museum-sr-only" aria-live="polite" aria-atomic="true"></p>
    </section>`;
  const museum = root.querySelector('.museum');
  const stage = root.querySelector('#museum-stage');
  const announce = (text) => {
    root.querySelector('.museum-announcement').textContent = text;
  };
  // Stage controls are replaced on each draw; page controls live until cleanup.
  const on = (element, type, listener) => {
    const isStageControl = element instanceof Node && element !== stage && stage.contains(element);
    element?.addEventListener(type, listener, {
      signal: isStageControl ? stageControl.signal : signal,
    });
  };
  on(root.querySelector('[data-history-assistant-form]'), 'submit', (submitEvent) => {
    submitEvent.preventDefault();
    const form = submitEvent.currentTarget;
    const question = form.elements.question.value.trim();
    const result = groundedHistoryAnswer(question, events);
    const output = root.querySelector('[data-history-answer]');
    if (!output) return;
    output.innerHTML = `<p>${escapeHtml(result.note)}</p>${result.matches.length ? `<ol>${result.matches.map(({ event, source }) => `<li><strong>${escapeHtml(event.name)} · ${escapeHtml(displayDate(event))}</strong><p>${escapeHtml(event.description || 'Hồ sơ chưa có diễn biến.')}</p>${event.context ? `<p><span>Bối cảnh:</span> ${escapeHtml(event.context)}</p>` : ''}${event.significance ? `<p><span>Ý nghĩa:</span> ${escapeHtml(event.significance)}</p>` : ''}${source ? `<a href="${escapeHtml(source)}" target="_blank" rel="noopener noreferrer">${escapeHtml(event.sourceLabel || 'Mở nguồn tham khảo')}</a>` : '<span>Chưa có đường dẫn HTTPS trong hồ sơ này.</span>'}</li>`).join('')}</ol>` : ''}`;
  });
  const selected = () => filtered.find((event) => event.id === selectedId) || filtered[0];
  on(root.querySelector('[data-museum-ask-ai]'), 'click', () => {
    const event = selected();
    if (!event) return;
    document.dispatchEvent(
      new CustomEvent('timeline:ask-ai', {
        detail: {
          question: `Giải thích bối cảnh và ý nghĩa của sự kiện “${event.name}”.`,
          eventId: event.id,
        },
      }),
    );
  });
  const currentPeriod = () => periods.find((item) => item.id === period);
  const isComplete = (id) =>
    progress.some(
      (item) =>
        item.userId === user?.id &&
        item.eventId === id &&
        item.completed &&
        item.status !== 'archived',
    );
  const isSaved = (id) =>
    bookmarks.some(
      (item) => item.userId === user?.id && item.eventId === id && item.status !== 'archived',
    );

  function syncTabIndicator() {
    const consoleBar = root.querySelector('.museum-console');
    if (consoleBar && !destroyed)
      museum.style.setProperty(
        '--museum-console-height',
        `${Math.ceil(consoleBar.getBoundingClientRect().height)}px`,
      );
    const tab = root.querySelector('[data-mode][aria-selected="true"]');
    const indicator = root.querySelector('.museum-tab-indicator');
    if (!tab || !indicator || destroyed) return;
    indicator.style.width = `${tab.offsetWidth}px`;
    indicator.style.transform = `translate3d(${tab.offsetLeft}px,0,0)`;
  }

  function stopSceneAnimations() {
    sceneAnimations.forEach((animation) => animation.cancel());
    sceneAnimations = [];
  }

  function animateScene() {
    const nextKey = `${mode}:${period}:${selectedId}:${compareLeft}:${compareRight}`;
    const changed = sceneKey !== nextKey;
    sceneKey = nextKey;
    if (!changed || reducedMotion() || !stage.animate) return;
    const play = (element, keyframes, options = {}) => {
      if (!element?.animate) return;
      sceneAnimations.push(
        element.animate(keyframes, {
          duration: 720,
          easing: 'cubic-bezier(.22,1,.36,1)',
          fill: 'backwards',
          ...options,
        }),
      );
    };
    play(stage, [{ opacity: 0.18 }, { opacity: 1 }], { duration: 460 });
    play(
      stage.querySelector('.museum-visual img'),
      [{ transform: 'scale(1.075)' }, { transform: 'scale(1)' }],
      { duration: 1600 },
    );
    play(
      stage.querySelector('.museum-visual-year'),
      [
        { opacity: 0, transform: `translateX(${sceneDirection * 42}px)` },
        { opacity: 1, transform: 'translateX(0)' },
      ],
      { duration: 1100, delay: 70 },
    );
    const story =
      stage.querySelector('.museum-story') || stage.querySelector('.museum-star-detail');
    if (story)
      [...story.children].slice(0, 11).forEach((element, index) => {
        play(
          element,
          [
            { opacity: 0, transform: `translateY(${20 + (index % 3) * 3}px)` },
            { opacity: 1, transform: 'translateY(0)' },
          ],
          { delay: 90 + index * 48, duration: 760 },
        );
      });
    stage
      .querySelectorAll('.museum-compare-card,.museum-compare-insights>div,.museum-comparison-note')
      .forEach((element, index) => {
        play(
          element,
          [
            { opacity: 0, transform: `translateY(${25 + (index % 2) * 8}px)` },
            { opacity: 1, transform: 'translateY(0)' },
          ],
          { delay: Math.min(index * 85, 400), duration: 880 },
        );
      });
    stage.querySelectorAll('.museum-edge').forEach((path, index) => {
      const length = path.getTotalLength?.() || 800;
      play(
        path,
        [
          { strokeDasharray: `${length}`, strokeDashoffset: `${length}`, opacity: 0.1 },
          { strokeDasharray: `${length}`, strokeDashoffset: '0', opacity: 1 },
        ],
        { delay: index * 35 + 220, duration: 1300 },
      );
    });
    stage
      .querySelectorAll('.museum-node')
      .forEach((node, index) =>
        play(node, [{ opacity: 0 }, { opacity: 1 }], { delay: index * 34, duration: 600 }),
      );
    stage.querySelectorAll('.museum-orbit').forEach((orbit, index) =>
      play(
        orbit,
        [
          { opacity: 0, strokeDashoffset: '120' },
          { opacity: 1, strokeDashoffset: '0' },
        ],
        { duration: 1800, delay: index * 100 },
      ),
    );
  }

  function persist() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ period, event: selectedId }));
    } catch {
      /* Storage is optional for viewing. */
    }
    const url = new URL(location.href);
    url.searchParams.set('period', period || 'all');
    if (filtered.length) url.searchParams.set('event', selectedId);
    else url.searchParams.delete('event');
    url.searchParams.set('mode', mode);
    history.replaceState(null, '', url.href);
  }

  function updatePlayback() {
    const button = root.querySelector('[data-museum-play]');
    if (button) {
      const label = playing ? 'Dừng trình chiếu' : 'Trình chiếu tự động';
      button.innerHTML = `${ui.icon(playing ? 'close' : 'play', 16)}${label}`;
      button.setAttribute('aria-label', label);
      button.title = label;
      button.setAttribute('aria-pressed', String(playing));
    }
    const indicator = root.querySelector('.museum-playback');
    indicator?.classList.toggle('is-playing', playing);
  }

  function pause() {
    playing = false;
    clearTimeout(timer);
    timer = null;
    updatePlayback();
  }

  function schedule() {
    clearTimeout(timer);
    if (!playing || destroyed || document.hidden) return;
    timer = setTimeout(() => {
      if (!root.isConnected) {
        cleanup();
        return;
      }
      const index = filtered.findIndex((event) => event.id === selectedId);
      if (index >= filtered.length - 1) {
        pause();
        announce('Đã đến cuối giai đoạn. Bạn có thể chọn giai đoạn khác để tiếp tục.');
        return;
      }
      selectedId = filtered[index + 1].id;
      draw();
      schedule();
    }, AUTOPLAY_DELAY_MS);
  }

  function sourceMarkup(event) {
    const source = safeSource(event.source);
    return `${source ? `<a class="museum-source" href="${escapeHtml(source)}" target="_blank" rel="noopener noreferrer">${ui.icon('external-link', 14)} ${escapeHtml(event.sourceLabel || 'Mở nguồn tham khảo')}</a>` : '<span class="museum-source">Chưa có đường dẫn nguồn tham khảo.</span>'}<p class="museum-source-note">${escapeHtml(event.sourceNote || 'Học liệu tóm lược. Đối chiếu nguồn trước khi sử dụng chính thức.')}</p>`;
  }

  function actionMarkup(event) {
    if (!user)
      return `<a class="museum-button" href="./login.html">${ui.icon('bookmark', 16)} Đăng nhập để lưu hành trình</a>`;
    return `<button class="museum-button ${isSaved(event.id) ? 'is-selected' : ''}" data-museum-save="${escapeHtml(event.id)}" aria-pressed="${isSaved(event.id)}">${ui.icon('bookmark', 16)}${isSaved(event.id) ? 'Đã lưu sổ tay' : 'Lưu sổ tay'}</button><button class="museum-button" data-museum-complete="${escapeHtml(event.id)}" ${isComplete(event.id) ? 'disabled' : ''}>${ui.icon('check', 16)}${isComplete(event.id) ? 'Đã khám phá' : 'Đánh dấu đã học'}</button>`;
  }

  function eventOptions(chosen) {
    return filtered
      .map(
        (event) =>
          `<option value="${escapeHtml(event.id)}" ${event.id === chosen ? 'selected' : ''}>${escapeHtml(displayDate(event))} · ${escapeHtml(event.name)}</option>`,
      )
      .join('');
  }

  function eventCopy(event, compact = false) {
    return `<p class="museum-kicker">${escapeHtml(event.location || 'HỒ SƠ SỰ KIỆN')} / ${escapeHtml(displayDate(event))}</p><h2>${escapeHtml(event.name)}</h2><p class="museum-lead">${escapeHtml(event.description)}</p>${!compact && event.context ? `<section class="museum-reading"><h3>Bối cảnh</h3><p>${escapeHtml(event.context)}</p></section>` : ''}${event.significance ? `<section class="museum-reading museum-insight"><h3>Điều gì đã thay đổi?</h3><p>${escapeHtml(event.significance)}</p></section>` : ''}${event.people?.length ? `<div class="museum-people">${event.people.map((person) => `<span>${escapeHtml(person)}</span>`).join('')}</div>` : ''}${sourceMarkup(event)}`;
  }

  async function loadExhibitMedia(event, { search = false } = {}) {
    const requestId = ++mediaRequestId;
    const mediaSignal = stageControl.signal;
    const image = stage.querySelector('[data-museum-media]');
    const label = stage.querySelector('[data-museum-media-label]');
    const credit = stage.querySelector('[data-museum-media-credit]');
    const sourceLink = stage.querySelector('[data-museum-media-source]');
    const videoSource = stage.querySelector('[data-museum-video-source]');
    const videoButton = stage.querySelector('[data-museum-video-open]');
    const externalVideo = stage.querySelector('[data-museum-video-external]');
    const film = eventVideo(event);
    if (film && !search) {
      if (videoSource) {
        videoSource.href = film.source;
        videoSource.textContent = `${film.title} · ${film.author} · ${film.license}`;
        videoSource.hidden = false;
      }
      const note = stage.querySelector('[data-museum-film-note]');
      if (note) {
        note.textContent = film.caption;
        note.hidden = false;
      }
      if (film.type === 'external') {
        if (externalVideo) {
          externalVideo.href = film.source;
          externalVideo.hidden = false;
        }
      } else if (videoButton && (film.url || film.type === 'youtube')) {
        if (film.type === 'youtube' && /^[a-zA-Z0-9_-]{11}$/.test(film.youtubeId || ''))
          videoButton.dataset.youtubeId = film.youtubeId;
        else if (film.url) videoButton.dataset.mediaUrl = film.url;
        videoButton.textContent = 'Xem phim tư liệu';
        videoButton.hidden = false;
      }
    }
    if (!image || !label || !credit) return;
    const isCurrent = () =>
      !destroyed &&
      !mediaSignal.aborted &&
      requestId === mediaRequestId &&
      selectedId === event.id &&
      mode === 'exhibit' &&
      image.isConnected;
    const showFallback = () => {
      image.src = './assets/archive.svg';
      image.alt = `Đồ họa minh họa cho ${event.name}; chưa phải ảnh tư liệu xác minh.`;
      label.textContent = 'Đồ họa minh họa · không phải ảnh tư liệu';
      credit.textContent =
        event.mediaLabel ||
        'Ảnh minh họa chung; chưa có tư liệu riêng được xác minh cho hồ sơ này.';
      if (sourceLink) sourceLink.hidden = true;
    };
    const preloadImage = (url) =>
      new Promise((resolve) => {
        const preload = new Image();
        let settled = false;
        const finish = (loaded) => {
          if (settled) return;
          settled = true;
          clearTimeout(timeout);
          preload.onload = preload.onerror = null;
          mediaSignal.removeEventListener('abort', cancel);
          if (!loaded) preload.src = '';
          resolve(loaded);
        };
        const cancel = () => finish(false);
        const timeout = setTimeout(cancel, IMAGE_PRELOAD_TIMEOUT_MS);
        preload.onload = () => finish(preload.naturalWidth > 0);
        preload.onerror = cancel;
        mediaSignal.addEventListener('abort', cancel, { once: true });
        if (mediaSignal.aborted) cancel();
        else preload.src = url;
      });
    label.textContent = 'Đồ họa minh họa · không phải ảnh tư liệu';
    credit.textContent =
      event.mediaLabel || 'Ảnh minh họa chung; chưa có tư liệu riêng được xác minh cho hồ sơ này.';
    const query =
      event.mediaQuery || [event.name, event.location, event.year].filter(Boolean).join(' ');
    const curated = curatedEventMedia(event);
    if (curated) {
      image.src = curated.url;
      image.alt = curated.caption;
      image.addEventListener('error', showFallback, { once: true, signal: mediaSignal });
      label.textContent = `${curated.contextual ? 'CÙNG CHỦ ĐỀ · ' : ''}${curated.kind} · ${curated.license}`;
      credit.textContent = `${curated.caption} · ${curated.author}`;
      if (sourceLink) {
        sourceLink.href = curated.source;
        sourceLink.textContent = 'Nguồn ảnh & giấy phép';
        sourceLink.hidden = false;
      }
    }
    if (search && query) {
      let still = mediaCache.get(`image:${event.id}`);
      if (still === undefined) {
        still = await searchCommonsMedia(query, {
          kind: 'image',
          excludeIds: [...usedMediaIds],
          signal: mediaSignal,
        });
        if (!isCurrent()) return;
        mediaCache.set(`image:${event.id}`, still || null);
      }
      if (!isCurrent()) return;
      const ready = still ? await preloadImage(still.url) : false;
      if (!isCurrent()) return;
      if (still && ready) {
        usedMediaIds.add(still.pageid);
        image.addEventListener('error', showFallback, { once: true, signal: mediaSignal });
        image.src = still.url;
        image.alt = `${still.description}; tư liệu Wikimedia Commons, không mặc định là ảnh chụp trực tiếp sự kiện.`;
        label.textContent = `Kết quả tra cứu tự động · ${still.license}`;
        credit.textContent = `${still.title} · ${still.author}`;
        if (sourceLink) {
          sourceLink.href = still.source;
          sourceLink.textContent = 'Nguồn ảnh & giấy phép';
          sourceLink.hidden = false;
        }
      }
    }
    if (search && !film && event.videoQuery && videoButton) {
      let film = mediaCache.get(`video:${event.id}`);
      if (film === undefined) {
        film = await searchCommonsMedia(event.videoQuery, { kind: 'video', signal: mediaSignal });
        if (!isCurrent()) return;
        mediaCache.set(`video:${event.id}`, film || null);
      }
      if (!isCurrent()) return;
      if (film) {
        videoButton.dataset.mediaUrl = film.url;
        videoButton.textContent = `Phim tìm thêm · ${film.license}`;
        videoButton.hidden = false;
        if (videoSource) {
          videoSource.href = film.source;
          videoSource.textContent = `Nguồn phim: ${film.title} · ${film.author}`;
          videoSource.hidden = false;
        }
      }
    }
  }

  function releaseExhibitVideo() {
    stage.querySelector('[data-museum-embed]')?.remove();
    const video = stage.querySelector('[data-museum-video]');
    if (video) {
      video.pause();
      video.removeAttribute('src');
      video.load();
      video.hidden = true;
    }
    const open = stage.querySelector('[data-museum-video-open]');
    if (open) open.hidden = !(open.dataset.mediaUrl || open.dataset.youtubeId);
    const close = stage.querySelector('[data-museum-video-close]');
    if (close) close.hidden = true;
  }

  function drawExhibition() {
    const event = selected();
    const index = filtered.findIndex((item) => item.id === event.id);
    stage.innerHTML = `
      <div class="museum-exhibit">
        <figure class="museum-visual">
          <div class="museum-document-bar"><span>${ui.icon('image', 14)}<b>PHÒNG TƯ LIỆU</b></span><div class="museum-media-actions"><button class="museum-button" type="button" data-museum-video-close hidden>${ui.icon('image', 14)}Về ảnh</button><button class="museum-button" type="button" data-museum-video-open hidden>${ui.icon('play', 14)}Xem phim tư liệu</button><a class="museum-button" data-museum-video-external hidden target="_blank" rel="noopener noreferrer">${ui.icon('play', 14)}Xem phim tại nguồn ${ui.icon('external-link', 13)}</a><button class="museum-button" type="button" data-museum-media-fullscreen aria-label="Phóng ảnh toàn màn hình">${ui.icon('fullscreen', 15)}</button></div></div>
          <div class="museum-visual-media"><img src="${escapeHtml(eventImage(event))}" data-museum-media alt="${escapeHtml(eventImageAlt(event))}" fetchpriority="high"><video data-museum-video controls playsinline preload="none" hidden aria-label="Phim tư liệu cho ${escapeHtml(event.name)}"></video></div>
          <figcaption class="museum-media-caption"><div><span class="museum-media-label" data-museum-media-label>Đồ họa minh họa · không phải ảnh tư liệu</span><p data-museum-media-credit>${escapeHtml(event.mediaLabel || 'Ảnh minh họa chung; chưa có tư liệu riêng được xác minh cho hồ sơ này.')}</p><a data-museum-media-source hidden target="_blank" rel="noopener noreferrer"></a><p class="museum-film-note" data-museum-film-note hidden></p><a data-museum-video-source hidden target="_blank" rel="noopener noreferrer"></a><details class="museum-search-disclosure"><summary>Tra cứu thêm tư liệu</summary><p>Kết quả tự động từ Wikimedia Commons cần được đối chiếu với hồ sơ đang đọc.</p><button class="museum-button" type="button" data-museum-search-media>Tìm ảnh & phim trên Commons ${ui.icon('search', 13)}</button></details></div></figcaption>
        </figure>
        <article class="museum-story">
          <div class="museum-story-number"><span>${escapeHtml(currentPeriod()?.name || 'BỘ SƯU TẬP MỞ')}</span><span>${String(index + 1).padStart(2, '0')} / ${String(filtered.length).padStart(2, '0')}</span></div>
          <p class="museum-scene-year" aria-hidden="true">${escapeHtml(formatHistoricalYear(event.year))}</p>
          ${eventCopy(event)}
          <div class="museum-actions">${actionMarkup(event)}<a class="museum-text-link" href="./visitor-preview.html?event=${encodeURIComponent(event.id)}">Xem trên trục thời gian ${ui.icon('arrow', 15)}</a></div>
        </article>
      </div>
      <div class="museum-exhibit-controls">
        <div class="museum-prev-next"><button class="museum-button" data-museum-prev data-magnetic ${index === 0 ? 'disabled' : ''} aria-label="Sự kiện trước">${ui.icon('arrow-left', 20)}</button><span><b>${String(index + 1).padStart(2, '0')}</b> <i>/</i> ${String(filtered.length).padStart(2, '0')}</span><button class="museum-button" data-museum-next data-magnetic ${index === filtered.length - 1 ? 'disabled' : ''} aria-label="Sự kiện tiếp theo">${ui.icon('arrow', 20)}</button></div>
        <label class="museum-jump"><span class="museum-sr-only">Chuyển đến sự kiện</span><select aria-label="Chuyển đến sự kiện" data-museum-jump>${eventOptions(event.id)}</select></label>
        <button class="museum-button" data-museum-play aria-pressed="${playing}" ${filtered.length < 2 ? 'disabled' : ''}></button>
      </div>
      <div class="museum-playback ${playing ? 'is-playing' : ''}" aria-hidden="true"><span></span></div>
      <div class="museum-filmstrip" aria-label="Danh mục sự kiện triển lãm">${filtered.map((item, position) => `<button class="museum-frame ${item.id === event.id ? 'is-current' : ''}" data-museum-frame="${escapeHtml(item.id)}" ${item.id === event.id ? 'aria-current="true"' : ''}><small>${String(position + 1).padStart(2, '0')}</small><strong>${escapeHtml(item.year)}</strong><span>${escapeHtml(item.name)}</span>${isComplete(item.id) ? ui.icon('check', 13) : ''}</button>`).join('')}</div>
      <p class="museum-instruction">Dùng ← → khi đang ở trong triển lãm để đổi hồ sơ. Trình chiếu tự động: 14 giây mỗi hồ sơ, dừng khi rời tab hoặc đến cuối giai đoạn.</p>`;
    stage.prepend(stage.querySelector('.museum-exhibit-controls'));
    void loadExhibitMedia(event);
    on(stage.querySelector('[data-museum-search-media]'), 'click', async (clickEvent) => {
      const button = clickEvent.currentTarget;
      button.disabled = true;
      button.textContent = 'Đang tra cứu…';
      try {
        await loadExhibitMedia(event, { search: true });
      } finally {
        if (button.isConnected) {
          button.disabled = false;
          button.textContent = 'Tra cứu lại trên Commons';
          announce('Đã tra cứu. Kết quả có sẵn và nguồn được hiển thị cạnh ảnh.');
        }
      }
    });
    on(stage.querySelector('[data-museum-prev]'), 'click', () => step(-1));
    on(stage.querySelector('[data-museum-next]'), 'click', () => step(1));
    on(stage.querySelector('[data-museum-jump]'), 'change', (event) =>
      chooseEvent(event.target.value),
    );
    on(stage.querySelector('[data-museum-media-fullscreen]'), 'click', async () => {
      const figure = stage.querySelector('.museum-visual');
      if (!figure) return;
      pause();
      try {
        if (document.fullscreenElement === figure) await document.exitFullscreen();
        else if (figure.requestFullscreen) await figure.requestFullscreen();
      } catch {
        announce('Không thể mở toàn màn hình trên thiết bị này.');
      }
    });
    const videoError = () => {
      releaseExhibitVideo();
      const message =
        'Không tải được phim tư liệu. Ảnh đã được khôi phục; bạn có thể thử phát lại hoặc mở nguồn phim.';
      announce(message);
      ui.toast(message, 'error');
    };
    on(stage.querySelector('[data-museum-video]'), 'error', videoError);
    on(stage.querySelector('[data-museum-video-close]'), 'click', () => {
      releaseExhibitVideo();
      stage.querySelector('[data-museum-video-open]')?.focus();
      announce('Đã đóng phim và trở về ảnh tư liệu.');
    });
    on(stage.querySelector('[data-museum-video-open]'), 'click', async (clickEvent) => {
      const button = clickEvent.currentTarget;
      const video = stage.querySelector('[data-museum-video]');
      if (!video || !(button.dataset.mediaUrl || button.dataset.youtubeId)) return;
      pause();
      button.hidden = true;
      stage.querySelector('[data-museum-video-close]').hidden = false;
      if (button.dataset.youtubeId) {
        const iframe = document.createElement('iframe');
        iframe.dataset.museumEmbed = '';
        iframe.title = `Phim tư liệu: ${event.name}`;
        iframe.src = `https://www.youtube-nocookie.com/embed/${button.dataset.youtubeId}?rel=0&autoplay=1`;
        iframe.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
        iframe.referrerPolicy = 'strict-origin-when-cross-origin';
        iframe.allowFullscreen = true;
        stage.querySelector('.museum-visual-media').append(iframe);
        announce('Đã mở phim. Nếu nguồn không cho phép nhúng, dùng liên kết nguồn phim bên dưới.');
        return;
      }
      video.src = button.dataset.mediaUrl;
      video.poster = stage.querySelector('[data-museum-media]')?.currentSrc || '';
      video.hidden = false;
      video.load();
      try {
        await video.play();
      } catch (error) {
        if (!video.isConnected || video.hidden || !video.hasAttribute('src')) return;
        if (video.error || error.name === 'NotSupportedError') videoError();
        else {
          video.focus();
          announce('Phim đã sẵn sàng. Nhấn nút phát trong trình phát để xem.');
        }
      }
    });
    on(stage.querySelector('[data-museum-play]'), 'click', () => {
      if (playing) {
        pause();
        announce('Đã dừng trình chiếu.');
        return;
      }
      if (filtered.findIndex((item) => item.id === selectedId) === filtered.length - 1) {
        selectedId = filtered[0].id;
        draw();
      }
      playing = true;
      updatePlayback();
      schedule();
      announce('Đã bật trình chiếu. Mỗi hồ sơ được giữ trong 14 giây.');
    });
    stage
      .querySelectorAll('[data-museum-frame]')
      .forEach((button) => on(button, 'click', () => chooseEvent(button.dataset.museumFrame)));
    const strip = stage.querySelector('.museum-filmstrip');
    const currentFrame = strip.querySelector('.is-current');
    if (currentFrame)
      strip.scrollLeft = Math.max(
        0,
        currentFrame.offsetLeft -
          strip.offsetLeft -
          strip.clientWidth / 2 +
          currentFrame.offsetWidth / 2,
      );
    updatePlayback();
  }

  function drawStars() {
    const event = selected();
    const nodeLimit = matchMedia('(max-width:640px)').matches ? 9 : 18;
    const graph = constellation(filtered, links, event.id, nodeLimit);
    const positions = new Map(graph.nodes.map((node) => [node.id, node]));
    const ids = new Set(filtered.map(item => item.id));
    const inPeriod = links.filter(l => ids.has(l.fromEventId) && ids.has(l.toEventId));
    const related = inPeriod.filter(
      (link) => link.fromEventId === event.id || link.toEventId === event.id,
    );
    const neighbors = new Set(related.flatMap((link) => [link.fromEventId, link.toEventId]));
    stage.innerHTML = `
      <div class="museum-stars-layout">
        <section class="museum-starfield" aria-label="Bản đồ liên hệ sự kiện">
          <div class="museum-starfield-heading"><div><p class="museum-kicker">CONSTELLATION / ${graph.nodes.length} NÚT</p><h2>Một dấu mốc.<br>Nhiều mạch kết nối.</h2></div><span class="museum-live-dot">${inPeriod.length} LIÊN HỆ TRONG BỘ LỌC</span></div>
          <svg class="museum-constellation" viewBox="0 0 760 480" role="group" aria-label="Chòm sao sự kiện; chọn một nút để xem liên hệ">
            <defs><marker id="museum-arrow" viewBox="0 0 10 10" refX="20" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0 10 5 0 10Z" fill="currentColor"/></marker><pattern id="museum-star-dots" width="37" height="37" patternUnits="userSpaceOnUse"><circle cx="3" cy="3" r=".65" fill="#b6c4bd" opacity=".35"/></pattern></defs>
            <rect width="760" height="480" fill="url(#museum-star-dots)"/>
            <ellipse cx="380" cy="240" rx="275" ry="170" class="museum-orbit"/><ellipse cx="380" cy="240" rx="160" ry="97" class="museum-orbit"/>
            ${graph.links
              .map((link) => {
                const a = positions.get(link.fromEventId);
                const b = positions.get(link.toEventId);
                return `<path class="museum-edge ${related.includes(link) ? 'is-connected' : ''}" d="M${a.x} ${a.y} Q380 240 ${b.x} ${b.y}" marker-end="url(#museum-arrow)"><title>${escapeHtml(link.label)}</title></path>`;
              })
              .join('')}
            ${graph.nodes.map((node) => `<g class="museum-node ${node.id === event.id ? 'is-current' : neighbors.has(node.id) ? 'is-connected' : ''}" transform="translate(${node.x} ${node.y})" role="button" tabindex="0" aria-label="${escapeHtml(displayDate(node))}: ${escapeHtml(node.name)}" aria-pressed="${node.id === event.id}" data-museum-node="${escapeHtml(node.id)}"><title>${escapeHtml(node.name)}</title><circle class="museum-node-hit" r="${nodeLimit === 9 ? 60 : 40}"/><circle class="museum-node-halo" r="25"/><circle class="museum-node-dot" r="${node.id === event.id ? 9 : 5}"/><text y="${node.id === event.id ? 47 : 33}" text-anchor="middle">${escapeHtml(node.year)}</text></g>`).join('')}
          </svg>
          <div class="museum-node-tooltip" id="museum-node-tooltip" role="tooltip" hidden></div>
          <div class="museum-star-legend"><span><i></i>Hồ sơ đang chọn</span><span><i></i>Liên hệ được biên soạn</span><span>${graph.truncated ? `Đang hiển thị tối đa ${nodeLimit}/${filtered.length} sự kiện. Chọn hồ sơ bên dưới để đổi tâm.` : 'Mỗi nút là một hồ sơ trong giai đoạn.'}</span></div>
          <label class="museum-jump"><span>CHỌN TÂM CHÒM SAO</span><select aria-label="Chọn sự kiện trung tâm" data-museum-center>${eventOptions(event.id)}</select></label>
        </section>
        <article class="museum-star-detail">${eventCopy(event, true)}<div class="museum-actions">${actionMarkup(event)}</div><h3 class="museum-relations-title">Liên hệ trực tiếp · ${related.length}</h3><div class="museum-relations">${
          related.length
            ? related
                .map((link) => {
                  const next = filtered.find(
                    (item) =>
                      item.id ===
                      (link.fromEventId === event.id ? link.toEventId : link.fromEventId),
                  );
                  return `<button data-museum-related="${escapeHtml(next.id)}"><span>${link.fromEventId === event.id ? 'DẪN TỚI' : 'TỪ BỐI CẢNH'} / ${escapeHtml(next.year)}</span><strong>${escapeHtml(next.name)}</strong><em>${escapeHtml(link.label)}</em><small>${escapeHtml(link.description || '')}</small>${ui.icon('arrow', 16)}</button>`;
                })
                .join('')
            : inPeriod.length
              ? `<p class="museum-empty-copy">Mốc này chưa có liên hệ trực tiếp trong bộ lọc đang chọn.</p><button data-museum-related="${escapeHtml(inPeriod[0].fromEventId)}"><span>XEM MỐC CÓ LIÊN HỆ</span><strong>${escapeHtml(filtered.find(item => item.id === inPeriod[0].fromEventId).name)}</strong></button>`
              : '<p class="museum-empty-copy">Chưa có liên hệ giữa các mốc trong bộ lọc này. Hãy mở rộng phạm vi tìm kiếm.</p>'
        }</div></article>
      </div>
      <p class="museum-instruction">Các đường nối lấy từ bộ sơ đồ nhân quả của học liệu; chúng gợi mở thảo luận, không khẳng định một nguyên nhân duy nhất. Vị trí nút là bố cục trực quan, không phải bản đồ địa lý.</p>`;
    on(stage.querySelector('[data-museum-center]'), 'change', (event) =>
      chooseEvent(event.target.value),
    );
    const tip = stage.querySelector('.museum-node-tooltip');
    const field = stage.querySelector('.museum-starfield');
    stage.querySelectorAll('[data-museum-node]').forEach((node) => {
      const showTip = () => {
        const entry = filtered.find((item) => item.id === node.dataset.museumNode);
        if (!entry) return;
        tip.textContent = `${displayDate(entry)} — ${entry.name}`;
        tip.hidden = false;
        const bounds = field.getBoundingClientRect();
        const anchor = node.getBoundingClientRect();
        tip.style.left = `${Math.max(12, Math.min(bounds.width - tip.offsetWidth - 12, anchor.left - bounds.left + anchor.width / 2 - tip.offsetWidth / 2))}px`;
        const above = anchor.top - bounds.top - tip.offsetHeight - 12;
        tip.style.top = `${above > 80 ? above : anchor.bottom - bounds.top + 12}px`;
        node.setAttribute('aria-describedby', 'museum-node-tooltip');
      };
      const hideTip = () => {
        tip.hidden = true;
        node.removeAttribute('aria-describedby');
      };
      on(node, 'pointerenter', showTip);
      on(node, 'pointerleave', hideTip);
      on(node, 'focus', showTip);
      on(node, 'blur', hideTip);
      on(node, 'click', () => {
        chooseEvent(node.dataset.museumNode);
        stage.querySelector('[data-museum-node].is-current')?.focus();
      });
      on(node, 'keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          node.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        }
      });
    });
    stage.querySelectorAll('[data-museum-related]').forEach((button) =>
      on(button, 'click', () => {
        chooseEvent(button.dataset.museumRelated);
        stage
          .querySelector('.museum-star-detail h2')
          ?.scrollIntoView({ block: 'nearest', behavior: reducedMotion() ? 'instant' : 'smooth' });
      }),
    );
  }

  function drawCompare() {
    const left = filtered.find((event) => event.id === compareLeft) || filtered[0];
    const right = filtered.find((event) => event.id === compareRight);
    const pair = comparePair(left, right, links);
    stage.innerHTML = `
      <header class="museum-compare-heading"><p class="museum-kicker">THE COMPARATIVE LENS</p><h2>Đặt hai dấu mốc<br><em>cạnh nhau để hiểu sâu hơn.</em></h2><p>Đọc bối cảnh, nhận ra thay đổi và kiểm tra những điều bạn đang liên tưởng.</p></header>
      <div class="museum-compare-selects"><label><span>HỒ SƠ A</span><select aria-label="Sự kiện đối chiếu A" data-compare-left>${eventOptions(left.id)}</select></label><span class="museum-compare-symbol" aria-hidden="true">↔</span><label><span>HỒ SƠ B</span><select aria-label="Sự kiện đối chiếu B" data-compare-right>${eventOptions(right?.id)}</select></label></div>
      ${pair.valid ? `<div class="museum-compare-insights"><div><strong>${pair.gap === null ? '—' : pair.gap}</strong><span>năm chênh lệch<br><small>tính theo năm được ghi nhận</small></span></div><div><strong>${left.periodId === right.periodId ? '01' : '02'}</strong><span>giai đoạn lịch sử<br><small>${left.periodId === right.periodId ? 'cùng một bối cảnh thời kỳ' : 'hai bối cảnh thời kỳ khác nhau'}</small></span></div><div><strong>${String(pair.links.length).padStart(2, '0')}</strong><span>liên hệ trực tiếp<br><small>đã có trong bộ học liệu</small></span></div></div><div class="museum-compare-grid">${[left, right].map((event, index) => `<article class="museum-compare-card"><div class="museum-compare-card-id"><span>HỒ SƠ ${index ? 'B' : 'A'}</span><strong>${escapeHtml(formatHistoricalYear(event.year))}</strong></div>${eventCopy(event)}<div class="museum-actions">${actionMarkup(event)}</div><a class="museum-text-link" href="./visitor-preview.html?event=${encodeURIComponent(event.id)}">Đặt lên trục thời gian ${ui.icon('arrow', 15)}</a></article>`).join('')}</div><section class="museum-comparison-note"><h3>${ui.icon('network', 18)} Kết nối nào được ghi nhận?</h3>${pair.links.length ? pair.links.map((link) => `<p><strong>${escapeHtml(link.label)}</strong> — ${escapeHtml(link.description || '')}</p>`).join('') : '<p>Chưa có liên kết trực tiếp giữa hai hồ sơ trong bộ học liệu. Việc xảy ra trước hoặc sau nhau chưa đủ để kết luận quan hệ nhân quả.</p>'}${pair.sharedPeople.length ? `<p>Nhân vật xuất hiện trong cả hai hồ sơ: <strong>${pair.sharedPeople.map(escapeHtml).join(', ')}</strong>.</p>` : ''}<div class="museum-question"><span>GỢI Ý TỰ SUY NGẪM</span><p>Bối cảnh của hai thời điểm khác nhau ở đâu? Điều gì đã thay đổi, điều gì còn tiếp nối? Bằng chứng nào giúp bảo vệ cách giải thích của bạn?</p></div></section>` : '<div class="museum-empty-copy museum-compare-empty"><h3>Chọn hai sự kiện khác nhau</h3><p>Hãy đổi hồ sơ A hoặc B để bắt đầu đối chiếu. Giai đoạn chỉ có một sự kiện sẽ cần mở rộng bộ lọc.</p></div>'}`;
    on(stage.querySelector('[data-compare-left]'), 'change', (event) => {
      compareLeft = event.target.value;
      draw();
      stage.querySelector('[data-compare-left]')?.focus();
    });
    on(stage.querySelector('[data-compare-right]'), 'change', (event) => {
      compareRight = event.target.value;
      draw();
      stage.querySelector('[data-compare-right]')?.focus();
    });
  }

  function bindActions() {
    stage.querySelectorAll('[data-museum-save]').forEach((button) =>
      on(button, 'click', async () => {
        if (!user || button.disabled) return;
        pause();
        const id = button.dataset.museumSave;
        button.disabled = true;
        try {
          const existing = bookmarks.find(
            (item) => item.userId === user.id && item.eventId === id && item.status !== 'archived',
          );
          if (existing) {
            await api.archive('bookmarks', existing.id);
            existing.status = 'archived';
          } else
            bookmarks.push(
              await api.create('bookmarks', { userId: user.id, eventId: id, status: 'active' }),
            );
          if (destroyed) return;
          draw();
          ui.toast(existing ? 'Đã bỏ lưu hồ sơ.' : 'Đã lưu hồ sơ vào sổ tay.');
        } catch (error) {
          ui.toast(error.message, 'error');
          button.disabled = false;
        }
      }),
    );
    stage.querySelectorAll('[data-museum-complete]').forEach((button) =>
      on(button, 'click', async () => {
        if (!user || button.disabled) return;
        pause();
        const id = button.dataset.museumComplete;
        button.disabled = true;
        try {
          const existing = progress.find((item) => item.userId === user.id && item.eventId === id);
          if (existing) {
            await api.update('progress', existing.id, { completed: true, status: 'active' });
            existing.completed = true;
            existing.status = 'active';
          } else
            progress.push(
              await api.create('progress', {
                userId: user.id,
                eventId: id,
                completed: true,
                status: 'active',
              }),
            );
          if (destroyed) return;
          draw();
          ui.toast('Đã ghi nhận một dấu mốc trên hành trình.');
        } catch (error) {
          ui.toast(error.message, 'error');
          button.disabled = false;
        }
      }),
    );
  }

  function revealManualScene() {
    if (mode !== 'exhibit') return;
    const consoleHeight = root.querySelector('.museum-console').getBoundingClientRect().height;
    const topbarHeight =
      parseFloat(getComputedStyle(museum).getPropertyValue('--museum-topbar-height')) || 0;
    const viewportTop = topbarHeight + consoleHeight + 8;
    const sceneTop = stage.getBoundingClientRect().top;
    if (sceneTop >= viewportTop - 8) return;
    const inFullscreen = document.fullscreenElement === museum;
    const scrollRoot = inFullscreen ? museum : window;
    const currentTop = inFullscreen ? museum.scrollTop : window.scrollY;
    const containerTop = inFullscreen ? museum.getBoundingClientRect().top : 0;
    scrollRoot.scrollTo({
      top: Math.max(0, currentTop + sceneTop - containerTop - viewportTop),
      behavior: reducedMotion() ? 'instant' : 'smooth',
    });
  }

  function chooseEvent(id) {
    if (!filtered.some((event) => event.id === id)) return;
    sceneDirection =
      filtered.findIndex((event) => event.id === id) >=
      filtered.findIndex((event) => event.id === selectedId)
        ? 1
        : -1;
    pause();
    selectedId = id;
    draw();
    revealManualScene();
    announce(`${displayDate(selected())}. ${selected().name}`);
  }

  function step(direction) {
    const index = filtered.findIndex((item) => item.id === selectedId);
    const next = filtered[index + direction];
    if (next) {
      chooseEvent(next.id);
      stage.focus({ preventScroll: true });
    }
  }

  function draw() {
    if (destroyed) return;
    mediaRequestId++;
    releaseExhibitVideo();
    stopSceneAnimations();
    stageControl.abort();
    stageControl = new AbortController();
    root.querySelectorAll('[data-mode]').forEach((button) => {
      const active = button.dataset.mode === mode;
      button.setAttribute('aria-selected', String(active));
      button.tabIndex = active ? 0 : -1;
    });
    syncTabIndicator();
    stage.setAttribute('aria-labelledby', `museum-tab-${mode}`);
    stage.dataset.mode = mode;
    const lessonId = selected()?.periodId;
    root.querySelector('[data-lesson]').href = /^p([1-9]|1[0-3])$/.test(lessonId) ? './practice.html?set=' + lessonId : './practice.html';
    if (!filtered.length) {
      stage.innerHTML =
        '<div class="museum-empty-copy museum-compare-empty"><h2>Giai đoạn này chưa có hồ sơ đã xuất bản.</h2><p>Chọn giai đoạn khác để tiếp tục khám phá.</p></div>';
      persist();
      return;
    }
    if (mode === 'exhibit') drawExhibition();
    else if (mode === 'stars') drawStars();
    else drawCompare();
    bindActions();
    persist();
    animateScene();
  }

  on(root.querySelector('[data-museum-period]'), 'change', (event) => {
    pause();
    period = event.target.value;
    filtered = exhibitionEvents(events, period);
    if (!filtered.length) {
      draw();
      return;
    }
    selectedId = filtered[0].id;
    compareLeft = selectedId;
    compareRight = filtered[1]?.id || selectedId;
    draw();
    announce(`${filtered.length} hồ sơ trong giai đoạn được chọn.`);
  });
  root.querySelectorAll('[data-mode]').forEach((button, index, buttons) => {
    const selectMode = () => {
      pause();
      mode = button.dataset.mode;
      draw();
    };
    on(button, 'click', selectMode);
    on(button, 'keydown', (event) => {
      let next;
      if (event.key === 'ArrowRight') next = (index + 1) % buttons.length;
      if (event.key === 'ArrowLeft') next = (index + buttons.length - 1) % buttons.length;
      if (event.key === 'Home') next = 0;
      if (event.key === 'End') next = buttons.length - 1;
      if (next !== undefined) {
        event.preventDefault();
        buttons[next].click();
        buttons[next].focus();
      }
    });
  });
  on(stage, 'keydown', (event) => {
    if (
      mode !== 'exhibit' ||
      event.target.closest(
        'input,select,textarea,button,a,video,audio,summary,[contenteditable="true"]',
      ) ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey
    )
      return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      step(event.key === 'ArrowLeft' ? -1 : 1);
    }
  });
  on(root.querySelector('[data-museum-fullscreen]'), 'click', async () => {
    try {
      if (document.fullscreenElement === museum) await document.exitFullscreen();
      else if (museum.requestFullscreen) await museum.requestFullscreen();
      else ui.toast('Trình duyệt này chưa hỗ trợ toàn màn hình.', 'info');
    } catch {
      ui.toast('Chưa thể mở toàn màn hình trong trình duyệt này.', 'info');
    }
  });
  on(document, 'fullscreenchange', () => {
    const button = root.querySelector('[data-museum-fullscreen] span');
    if (button)
      button.textContent = document.fullscreenElement === museum ? 'Thu gọn' : 'Toàn màn hình';
  });
  on(document, 'visibilitychange', () => {
    if (document.hidden) pause();
  });
  function cleanup() {
    if (destroyed) return;
    destroyed = true;
    mediaRequestId++;
    releaseExhibitVideo();
    clearTimeout(timer);
    control.abort();
    stageControl.abort();
    stopSceneAnimations();
    tabResizeObserver?.disconnect();
    preferenceObserver.disconnect();
    observer.disconnect();
  }
  const observer = new MutationObserver(() => {
    if (!museum.isConnected) cleanup();
  });
  observer.observe(root, { childList: true });
  const tabResizeObserver =
    typeof ResizeObserver === 'function' ? new ResizeObserver(syncTabIndicator) : null;
  tabResizeObserver?.observe(root.querySelector('.museum-mode-tabs'));
  tabResizeObserver?.observe(root.querySelector('.museum-console'));
  const preferenceObserver = new MutationObserver(() => {
    if (reducedMotion()) stopSceneAnimations();
  });
  preferenceObserver.observe(document.body, { attributes: true, attributeFilter: ['class'] });
  on(motionQuery, 'change', () => {
    if (reducedMotion()) stopSceneAnimations();
  });
  on(window, 'pagehide', (event) => {
    if (event.persisted) pause();
    else cleanup();
  });
  draw();
  document.fonts?.ready.then(() => {
    if (!destroyed) syncTabIndicator();
  });
  if (user) {
    try {
      [progress, bookmarks] = await Promise.all([api.list('progress'), api.list('bookmarks')]);
      if (!destroyed) draw();
    } catch {
      ui.toast('Chưa tải được trạng thái sổ tay; bạn vẫn có thể xem triển lãm.', 'info');
    }
  }
  return cleanup;
}
