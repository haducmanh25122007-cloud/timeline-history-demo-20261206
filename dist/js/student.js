import { forClass, lockReason, pendingForStudent, recentActivity } from './classwork.js?v=5.0.0';
import { mountLearningHelper } from "./learning-helper.js?v=5.0.0";
/*
 * TimeLine learner workspace.
 * All writes below target this browser's workspace.
 * This module does not call or submit to an LMS.
 */

import { compareEvents, formatHistoricalYear, historicalDateLabel } from './history.js?v=5.0.0';
import { loadMediaManifest, curatedEventMedia, eventImage, eventImageAlt, imageCreditMarkup } from './event-media.js?v=5.0.0';
import { eventVideo } from './curated-video.js?v=5.0.0';

const DRAFT_KEY = 'timeline.study.drafts.v1';
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

function active(items) {
  return items.filter((item) => !['archived', 'disabled', 'draft', 'cancelled'].includes(item.status));
}

function userId(api) {
  return api.currentUser()?.id || null;
}

function getStorage(key, fallback) {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
}

function setStorage(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function lower(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase();
}

function matchesSearch(item, query) {
  if (!query.trim()) return true;
  const content = [
    item.name,
    item.year,
    item.location,
    item.description,
    ...(item.people || []),
    ...(item.tags || []),
  ].join(' ');
  return lower(content).includes(lower(query));
}

function dateLabel(event) {
  if (historicalDateLabel(event)) return historicalDateLabel(event);
  if (!event.date || /^-\d+$/.test(event.date)) return formatHistoricalYear(event.year);
  const parts = String(event.date).split('-');
  if (parts.length === 3 && parts[0].length === 4) {
    return `${parts[2]}.${parts[1]}.${parts[0]}`;
  }
  return event.date;
}

function sortEvents(events) {
  return [...events].sort(compareEvents);
}

function periodOptions(periods, selected = '', allLabel = 'Tất cả giai đoạn') {
  const escape = (value) => String(value || '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[char]));
  return `<option value="">${allLabel}</option>${periods.map((period) => `
    <option value="${escape(period.id)}" ${period.id === selected ? 'selected' : ''}>
      ${escape(period.name)}
    </option>
  `).join('')}`;
}

function heading(ui, eyebrow, title, description, actions = '') {
  return `
    <div class="page-heading study-page-heading">
      <div>
        <p class="eyebrow">${ui.escape(eyebrow)}</p>
        <h1>${ui.escape(title)}</h1>
        <p class="muted">${ui.escape(description)}</p>
      </div>
      ${actions ? `<div class="study-heading-actions">${actions}</div>` : ''}
    </div>
  `;
}

function stat(ui, label, value, note, icon, color = '') {
  return `
    <article class="stat-card study-stat ${color}">
      <span class="study-stat-icon">${ui.icon(icon)}</span>
      <p class="muted">${ui.escape(label)}</p>
      <strong>${ui.escape(value)}</strong>
      <small>${ui.escape(note)}</small>
    </article>
  `;
}

function chip(ui, text, type = '') {
  return `<span class="study-chip ${type}">${ui.escape(text)}</span>`;
}

function bindEvents(container, selector, handler) {
  container.querySelectorAll(selector).forEach((element) => {
    element.addEventListener('click', () => handler(element.dataset.event));
  });
}

async function setEventCompleted(event, ctx, button) {
  const { api, ui } = ctx;
  if (!api.currentUser()) {
    ui.toast('Đăng nhập bằng tài khoản học sinh để lưu tiến độ.', 'info');
    return;
  }
  button.disabled = true;
  try {
    const records = await api.list('progress');
    const exists = records.find((item) => item.userId === userId(api) && item.eventId === event.id);
    if (exists) {
      await api.update('progress', exists.id, { completed: true });
    } else {
      await api.create('progress', { userId: userId(api), eventId: event.id, completed: true });
    }
    button.innerHTML = `${ui.icon('check')} Đã học sự kiện này`;
    ui.toast('Đã ghi nhận tiến độ học tập.');
  } catch (error) {
    button.disabled = false;
    ui.toast(error.message || 'Chưa lưu được tiến độ. Hãy thử lại.', 'error');
  }
}

async function toggleBookmark(event, ctx, button) {
  const { api, ui } = ctx;
  if (!api.currentUser()) {
    ui.toast('Đăng nhập bằng tài khoản học sinh để lưu sự kiện.', 'info');
    return;
  }
  button.disabled = true;
  try {
    const records = await api.list('bookmarks');
    const exists = records.find((item) => item.userId === userId(api) && item.eventId === event.id && item.status !== 'archived');
    if (exists) {
      await api.archive('bookmarks', exists.id);
      button.innerHTML = `${ui.icon('bookmark')} Lưu vào sổ tay`;
      button.setAttribute('aria-pressed', 'false');
      ui.toast('Đã bỏ lưu sự kiện.');
    } else {
      await api.create('bookmarks', { userId: userId(api), eventId: event.id, status: 'active' });
      button.innerHTML = `${ui.icon('check')} Đã lưu vào sổ tay`;
      button.setAttribute('aria-pressed', 'true');
      ui.toast('Sự kiện đã có trong sổ tay của bạn.');
    }
  } catch (error) {
    ui.toast(error.message || 'Chưa thể lưu sự kiện.', 'error');
  } finally {
    button.disabled = false;
  }
}

async function showEvent(event, ctx, allEvents = []) {
  const { api, ui } = ctx;
  const film = eventVideo(event);
  const related = allEvents.filter((item) => item.periodId === event.periodId && item.id !== event.id).slice(0, 3);
  const dialog = ui.modal('Hồ sơ sự kiện', `
    <article class="study-event-detail">
      <div class="study-detail-art">
        <img src="${ui.escape(eventImage(event))}" alt="${ui.escape(eventImageAlt(event))}" />
        <span>${ui.escape(dateLabel(event))}</span>
      </div>
      <p class="eyebrow">${ui.escape(event.location || 'Tư liệu học tập')}</p>
      <h2>${ui.escape(event.name)}</h2>
      <p class="study-detail-lead">${ui.escape(event.description)}</p>
      ${film ? `<section class="study-insight"><h3>${ui.icon('play',17)} Phim đi cùng hồ sơ</h3><p>${ui.escape(film.caption)}</p><div class="study-detail-actions"><a class="btn btn-secondary" href="./museum.html?event=${encodeURIComponent(event.id)}&period=${encodeURIComponent(event.periodId || 'all')}&mode=exhibit">${ui.icon('play',16)}Mở phim trong bảo tàng</a>${/^https:\/\//.test(film.source || '') ? `<a class="study-source" href="${ui.escape(film.source)}" target="_blank" rel="noopener noreferrer">Nguồn phim ${ui.icon('external-link',14)}</a>` : ''}</div></section>` : ''}
      ${event.context ? `<section><h3>Bối cảnh</h3><p>${ui.escape(event.context)}</p></section>` : ''}
      ${event.significance ? `<section class="study-insight"><h3>${ui.icon('sparkles')} Vì sao sự kiện này quan trọng?</h3><p>${ui.escape(event.significance)}</p></section>` : ''}
      ${event.people?.length ? `<section><h3>Nhân vật liên quan</h3><div class="study-chip-row">${event.people.map((name) => chip(ui, name)).join('')}</div></section>` : ''}
      ${event.tags?.length ? `<div class="study-chip-row">${event.tags.map((tag) => chip(ui, `#${tag}`, 'subtle')).join('')}</div>` : ''}
      <section data-learning-helper></section>
      <div class="study-detail-actions">
        <button class="btn btn-primary" data-complete>${ui.icon('check')} Đánh dấu đã học</button>
        <button class="btn btn-secondary" data-bookmark aria-pressed="false">${ui.icon('bookmark')} Lưu vào sổ tay</button>
      </div>
      ${imageCreditMarkup(event, ui.escape)}
      ${event.source && /^https?:\/\//i.test(event.source) ? `<a class="study-source" href="${ui.escape(event.source)}" target="_blank" rel="noopener noreferrer">${ui.icon('external-link', 15)} Mở nguồn tham khảo</a>` : ''}
      ${related.length ? `<section><h3>Khám phá tiếp cùng giai đoạn</h3><div class="study-related">${related.map((item) => `<button data-related="${ui.escape(item.id)}"><strong>${ui.escape(item.year)}</strong><span>${ui.escape(item.name)}</span>${ui.icon('arrow-right', 16)}</button>`).join('')}</div></section>` : ''}
    </article>
  `);
  mountLearningHelper(dialog.querySelector('[data-learning-helper]'), event, ctx, allEvents);
  const complete = dialog.querySelector('[data-complete]');
  const bookmark = dialog.querySelector('[data-bookmark]');
  complete?.addEventListener('click', () => setEventCompleted(event, ctx, complete));
  bookmark?.addEventListener('click', () => toggleBookmark(event, ctx, bookmark));
  dialog.querySelectorAll('[data-related]').forEach((button) => {
    button.addEventListener('click', () => {
      const next = allEvents.find((item) => item.id === button.dataset.related);
      if (next) {
        ui.closeModal();
        showEvent(next, ctx, allEvents);
      }
    });
  });
  if (api.currentUser()) {
    Promise.all([api.list('progress'), api.list('bookmarks')]).then(([progress, bookmarks]) => {
      if (!dialog.isConnected) return;
      if (progress.some((item) => item.userId === userId(api) && item.eventId === event.id && item.completed)) {
        complete.disabled = true;
        complete.innerHTML = `${ui.icon('check')} Đã học sự kiện này`;
      }
      if (bookmarks.some((item) => item.userId === userId(api) && item.eventId === event.id && item.status !== 'archived')) {
        bookmark.innerHTML = `${ui.icon('check')} Đã lưu vào sổ tay`;
        bookmark.setAttribute('aria-pressed', 'true');
      }
    }).catch(() => {});
  }
}

async function renderDashboard(ctx) {
  const { root, api, ui } = ctx;
  const [rawEvents, periods, allProgress, rawResults, assignments, submissions] = await Promise.all([
    api.list('events'),
    api.list('periods'),
    api.list('progress'),
    api.list('quizResults'),
    api.list('assignments'),
    api.list('submissions'),
  ]);
  const events = active(rawEvents);
  const progress = allProgress.filter(item => item.userId === userId(api) && item.completed && events.some(event => event.id === item.eventId));
  const results = rawResults.filter((item) => item.userId === userId(api));
  const learned = new Set(progress.map((item) => item.eventId));
  const rate = events.length ? Math.round(learned.size / events.length * 100) : 0;
  const average = results.length ? (results.reduce((sum, item) => sum + Number(item.score || 0) / Math.max(1, Number(item.total || 1)) * 10, 0) / results.length).toFixed(1) : '—';
  const pending = pendingForStudent(assignments, submissions, api.currentUser());
  const week = recentActivity(progress, results);
  const featuredPeriod = periods.find((period) => period.id === 'p4') || periods[0];
  const nextEvent = events.find((event) => event.periodId === featuredPeriod?.id && !learned.has(event.id)) || events[0];
  const recent = [...results].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))).slice(0, 5);
  const firstName = api.currentUser()?.name?.split(' ').at(-1) || 'bạn';
  root.innerHTML = `
    ${heading(ui, 'Góc học tập của bạn', `Một ngày mới, một khám phá mới.`, `Chào ${firstName}, tiếp tục ghép những mảnh lịch sử thành câu chuyện của riêng bạn.`, `<a class="btn btn-secondary" href="notebook.html">${ui.icon('bookmark')} Sổ tay của tôi</a>`)}
    <section class="study-dashboard-hero">
      <div class="study-dashboard-copy">
        <span class="study-chip light">CHUYẾN ĐI ĐANG TIẾP DIỄN</span>
        <h2>Hiểu quá khứ.<br>Nhìn rõ hôm nay.</h2>
        <p>${ui.escape(nextEvent ? `Điểm dừng tiếp theo: ${nextEvent.name}.` : 'Khám phá lịch sử Việt Nam qua từng mốc thời gian.')}</p>
        <a class="btn study-btn-cream" href="student-timeline.html${featuredPeriod ? `?period=${encodeURIComponent(featuredPeriod.id)}` : ''}">${ui.icon('play')} Tiếp tục hành trình ${ui.icon('arrow-right')}</a>
      </div>
      <img src="./assets/museum-editorial.webp" alt="Ảnh di sản đương đại minh họa không gian, không phải ảnh của sự kiện" />
      <div class="study-hero-stamp">LỊCH SỬ<br><strong>VIỆT NAM</strong><br>KHÁM PHÁ & KẾT NỐI</div>
    </section>
    <section class="grid-4 study-stats" aria-label="Thống kê học tập">
      ${stat(ui, 'Sự kiện đã khám phá', `${learned.size}/${events.length}`, `${rate}% hành trình học tập`, 'flag')}
      ${stat(ui, 'Điểm quiz trung bình', average, `${results.length} lượt luyện tập`, 'award', 'study-sage')}
      ${stat(ui, 'Bài tập đang chờ', String(pending.length), 'Hoàn thành theo nhịp của bạn', 'book-open', 'study-gold')}
      ${stat(ui, 'Giai đoạn lịch sử', String(periods.length), 'Từ Việt Nam đến thế giới', 'compass')}
    </section>
    <div class="study-dashboard-columns">
      <section>
        <div class="section-heading"><div><p class="eyebrow">MỞ BẢN ĐỒ TRI THỨC</p><h2>Hành trình theo giai đoạn</h2></div><a href="student-timeline.html">Xem tất cả ${ui.icon('arrow-right', 16)}</a></div>
        <div class="study-period-list">
          ${periods.map((period, index) => {
            const total = events.filter((event) => event.periodId === period.id).length;
            const done = events.filter((event) => event.periodId === period.id && learned.has(event.id)).length;
            const percent = total ? Math.round(done / total * 100) : 0;
            return `<a class="card study-period-row" href="student-timeline.html?period=${encodeURIComponent(period.id)}"><span class="study-period-number">${String(index + 1).padStart(2, '0')}</span><div class="study-period-info"><div class="row"><h3>${ui.escape(period.name)}</h3>${chip(ui, `${formatHistoricalYear(period.startYear)}–${formatHistoricalYear(period.endYear)}`)}</div><p>${total} sự kiện <span>·</span> ${done} đã học</p><div class="study-progress-track"><span style="width:${percent}%"></span></div></div><span class="study-percent">${percent}%</span>${ui.icon('arrow-up-right')}</a>`;
          }).join('')}
        </div>
      </section>
      <aside class="study-side-stack">
        <section class="card study-week-card">
          <div class="section-heading"><h3>7 ngày gần đây</h3>${ui.icon('sun')}</div>
          <p class="muted">Sự kiện đã đánh dấu và lượt quiz hoàn thành.</p>
          <div class="study-week-days">${week.map(day => `<div title="${ui.formatDate(day.start)}: ${day.count} hoạt động"><span>${ui.formatDate(day.start).slice(0,2)}</span><i class="${day.count ? 'done' : ''}">${day.count || '·'}</i></div>`).join('')}</div>
          <div class="study-week-caption">${ui.formatDate(week[0].start)} – ${ui.formatDate(week[6].start)} · giờ Việt Nam</div>
          <a class="text-link" href="./practice.html">Mở phòng thực hành ${ui.icon('arrow',16)}</a>
        </section>
        <a class="study-quiz-promo" href="student-quiz.html"><span class="study-quiz-orbit">?</span><p class="eyebrow">THỬ THÁCH NHỎ</p><h3>Bạn nhớ được<br>bao nhiêu?</h3><p>5 câu hỏi. Một góc nhìn mới.</p><span class="btn study-btn-cream">Ôn tập ngay ${ui.icon('arrow-right', 16)}</span></a>
        <section class="card"><div class="section-heading"><h3>Bài tập cần hoàn thành</h3>${ui.icon('clipboard')}</div>${pending.slice(0, 3).map((assignment) => `<a class="study-assignment-mini" href="student-submission.html?assignment=${encodeURIComponent(assignment.id)}"><strong>${ui.escape(assignment.title)}</strong><small>${ui.icon('clock', 13)} ${ui.formatDate(assignment.dueDate)}</small></a>`).join('') || '<p class="muted">Bạn đã hoàn thành các bài tập hiện có.</p>'}</section>
      </aside>
    </div>
    <section class="card study-results-card"><div class="section-heading"><h2>Dấu chân gần đây</h2><a href="student-quiz.html">Luyện tập thêm ${ui.icon('arrow-right', 16)}</a></div>${recent.length ? `<div class="table-wrap"><table class="data-table"><thead><tr><th>Lượt ôn tập</th><th>Thời gian</th><th>Kết quả</th><th>Đánh giá</th></tr></thead><tbody>${recent.map((result, index) => `<tr><td>Quiz ôn tập ${recent.length - index}</td><td>${ui.formatDate(result.createdAt)}</td><td><strong>${Number(result.score || 0)}/${Number(result.total || 0)}</strong> câu đúng</td><td>${chip(ui, Number(result.score) / Number(result.total) >= 0.8 ? 'Rất tốt' : 'Tiếp tục cố gắng', 'sage')}</td></tr>`).join('')}</tbody></table></div>` : ui.empty('Hành trình đang chờ bạn', 'Hoàn thành một quiz để ghi lại kết quả đầu tiên.', '<a class="btn btn-primary" href="student-quiz.html">Bắt đầu quiz</a>')}</section>
  `;
}

async function renderTimeline(ctx, preview = false) {
  const { root, api, ui } = ctx;
  const [rawEvents, rawPeriods, allProgress] = await Promise.all([
    api.list('events'), api.list('periods'), api.list('progress'),
  ]);
  const events = sortEvents(active(rawEvents));
  const periods = active(rawPeriods);
  const params = new URLSearchParams(location.search);
  let currentPeriod = periods.some((period) => period.id === params.get('period')) ? params.get('period') : (periods.find((period) => period.id === 'p4')?.id || periods[0]?.id || '');
  let query = '';
  let zoom = 1;
  let view = 'timeline';
  const completed = new Set(allProgress.filter((item) => item.userId === userId(api) && item.completed).map((item) => item.eventId));
  root.innerHTML = `
    ${heading(ui, preview ? 'Một chuyến ghé thăm lịch sử' : 'Khám phá lịch sử', 'Mỗi cột mốc, một câu chuyện.', 'Kéo dải thời gian, chạm vào sự kiện và khám phá những điều đã làm nên hôm nay.', `<a href="student-causality.html" class="btn btn-secondary">${ui.icon('git-branch')} Kết nối nhân quả</a>`)}
    ${preview ? '<div class="study-preview-note">Bạn đang xem học liệu công khai. Mở không gian học sinh để lưu tiến độ và ghi chú.</div>' : ''}
    <div class="study-period-tabs" role="group" aria-label="Chọn giai đoạn">${periods.map((period) => `<button class="study-period-tab ${period.id === currentPeriod ? 'active' : ''}" data-period="${ui.escape(period.id)}"><span>${formatHistoricalYear(period.startYear)}–${formatHistoricalYear(period.endYear)}</span><strong>${ui.escape(period.name.replace(/^Lịch sử Việt Nam\s*/i, ''))}</strong></button>`).join('')}</div>
    <section class="study-timeline-summary" data-period-summary></section>
    <section class="card study-timeline-card">
      <div class="study-timeline-toolbar">
        <div class="study-search-wrap">${ui.icon('search', 18)}<input class="search-input" id="timeline-search" type="search" placeholder="Tìm sự kiện, nhân vật, địa điểm…" aria-label="Tìm sự kiện" /></div>
        <div class="study-view-switch" role="group" aria-label="Kiểu hiển thị"><button class="active" data-view="timeline" aria-pressed="true">${ui.icon('git-commit', 17)} Trục thời gian</button><button data-view="list" aria-pressed="false">${ui.icon('list', 17)} Danh sách</button></div>
        <label class="study-zoom-label">${ui.icon('zoom-in', 16)}<input id="timeline-zoom" aria-label="Phóng to trục thời gian" type="range" min="0.7" max="1.8" step="0.1" value="1"/><output data-zoom-output>100%</output></label>
      </div>
      <div data-timeline-content></div>
      <div class="study-timeline-footer"><span>${ui.icon('move-horizontal', 16)} Kéo ngang để du hành · Chọn một mốc để xem chi tiết</span><span data-event-count></span></div>
    </section>
    <section class="study-learning-callout"><span class="study-callout-icon">${ui.icon('lightbulb', 26)}</span><div><h3>Đừng chỉ nhớ “khi nào”. Hãy hỏi “vì sao”.</h3><p>Mỗi sự kiện là một phần trong chuỗi chuyển biến. Khám phá sơ đồ nhân quả để nhìn thấy những kết nối.</p></div><a href="student-causality.html" class="btn btn-secondary">Xem sơ đồ ${ui.icon('arrow-right', 17)}</a></section>
    <section><div class="section-heading"><div><p class="eyebrow">GÓC NHÌN TRỰC QUAN</p><h2>Những lát cắt của thời gian</h2></div><a href="gallery.html">Mở phòng tư liệu ${ui.icon('arrow-right', 16)}</a></div><div class="grid-3" data-timeline-gallery></div></section>
  `;
  const container = root.querySelector('[data-timeline-content]');
  function refresh() {
    const period = periods.find((item) => item.id === currentPeriod);
    const filtered = events.filter((event) => (!currentPeriod || event.periodId === currentPeriod) && matchesSearch(event, query));
    const summary = root.querySelector('[data-period-summary]');
    summary.innerHTML = `<div><p class="eyebrow">${ui.escape(period ? `${formatHistoricalYear(period.startYear)} — ${formatHistoricalYear(period.endYear)}` : 'XUYÊN SUỐT LỊCH SỬ')}</p><h2>${ui.escape(period?.name || 'Tất cả giai đoạn')}</h2><p>${ui.escape(period?.description || 'Khám phá các sự kiện theo trình tự thời gian.')}</p></div><span class="study-summary-seal">${ui.icon('landmark', 32)}<strong>${filtered.length}</strong><small>SỰ KIỆN</small></span>`;
    root.querySelector('[data-event-count]').textContent = `${filtered.length} sự kiện · ${filtered.filter((event) => completed.has(event.id)).length} đã học`;
    if (!filtered.length) {
      container.innerHTML = ui.empty('Chưa tìm thấy mốc thời gian', 'Thử từ khóa khác hoặc chọn một giai đoạn khác.');
    } else if (view === 'list') {
      container.innerHTML = `<div class="study-event-list">${filtered.map((event) => `<button class="study-event-list-item" data-event="${ui.escape(event.id)}"><span class="study-list-year">${ui.escape(formatHistoricalYear(event.year))}</span><div><span class="study-list-date">${ui.escape(dateLabel(event))}</span><h3>${ui.escape(event.name)}</h3><p>${ui.escape(event.description)}</p></div><span class="study-list-mark">${completed.has(event.id) ? ui.icon('check-circle') : ui.icon('arrow-up-right')}</span></button>`).join('')}</div>`;
    } else {
      const width = Math.max(1040, filtered.length * 245 * zoom);
      container.innerHTML = `<div class="study-timeline-scroll" tabindex="0" aria-label="Dải thời gian tương tác, cuộn ngang để khám phá"><div class="study-timeline-track" style="width:${width}px"><div class="study-timeline-line"></div>${filtered.map((event, index) => {
        const x = 100 + index * ((width - 200) / Math.max(1, filtered.length - 1));
        return `<article class="study-timeline-stop ${index % 2 ? 'bottom' : 'top'}" style="left:${x}px"><span class="study-stop-dot ${completed.has(event.id) ? 'learned' : ''}">${completed.has(event.id) ? ui.icon('check', 11) : ''}</span><span class="study-stop-year">${ui.escape(formatHistoricalYear(event.year))}</span><button data-event="${ui.escape(event.id)}" class="study-stop-card"><span class="study-stop-date">${ui.escape(dateLabel(event))}</span><h3>${ui.escape(event.name)}</h3><p>${ui.escape(event.description)}</p><span class="study-stop-link">Khám phá ${ui.icon('arrow-up-right', 14)}</span></button></article>`;
      }).join('')}<span class="study-timeline-start">BẮT ĐẦU</span><span class="study-timeline-end">TIẾP DIỄN</span></div></div>`;
      const scroll = container.querySelector('.study-timeline-scroll');
      let drag = null;
      let moved = false;
      scroll.addEventListener('pointerdown', (event) => {
        if (event.button !== 0) return;
        drag = { x: event.clientX, scroll: scroll.scrollLeft };
        moved = false;
      });
      scroll.addEventListener('pointermove', (event) => {
        if (!drag || event.buttons !== 1) return;
        const distance = event.clientX - drag.x;
        if (Math.abs(distance) > 6) {
          moved = true;
          scroll.classList.add('dragging');
          scroll.scrollLeft = drag.scroll - distance;
        }
      });
      const stopDrag = () => { drag = null; scroll.classList.remove('dragging'); };
      scroll.addEventListener('pointerup', stopDrag);
      scroll.addEventListener('pointerleave', stopDrag);
      scroll.addEventListener('click', (event) => { if (moved) { event.preventDefault(); event.stopImmediatePropagation(); moved = false; } }, true);
    }
    bindEvents(container, '[data-event]', (id) => {
      const event = events.find((item) => item.id === id);
      if (event) showEvent(event, ctx, events);
    });
    const gallery = root.querySelector('[data-timeline-gallery]');
    gallery.innerHTML = filtered.slice(0, 3).map((event, index) => `<button class="study-gallery-preview" data-event="${ui.escape(event.id)}"><div class="study-gallery-art art-${index}"><img src="${ui.escape(eventImage(event))}" alt=""/><span>${ui.escape(formatHistoricalYear(event.year))}</span></div><div><p class="eyebrow">${ui.escape(event.location || 'TƯ LIỆU LỊCH SỬ')}</p><h3>${ui.escape(event.name)}</h3><span>Đọc câu chuyện ${ui.icon('arrow-up-right', 15)}</span></div></button>`).join('');
    bindEvents(gallery, '[data-event]', (id) => showEvent(events.find((event) => event.id === id), ctx, events));
  }
  root.querySelectorAll('[data-period]').forEach((button) => {
    button.addEventListener('click', () => {
      currentPeriod = button.dataset.period;
      root.querySelectorAll('[data-period]').forEach((item) => item.classList.toggle('active', item === button));
      refresh();
    });
  });
  root.querySelector('#timeline-search').addEventListener('input', (event) => { query = event.target.value; refresh(); });
  root.querySelector('#timeline-zoom').addEventListener('input', (event) => {
    zoom = Number(event.target.value);
    root.querySelector('[data-zoom-output]').textContent = `${Math.round(zoom * 100)}%`;
    refresh();
  });
  root.querySelectorAll('[data-view]').forEach((button) => {
    button.addEventListener('click', () => {
      view = button.dataset.view;
      root.querySelectorAll('[data-view]').forEach((item) => {
        item.classList.toggle('active', item === button);
        item.setAttribute('aria-pressed', String(item === button));
      });
      refresh();
    });
  });
  refresh();
  const target = events.find((event) => event.id === params.get('event'));
  if (target) showEvent(target, ctx, events);
}

function descendants(startId, links, direction = 'forward') {
  const visited = new Set([startId]);
  const queue = [startId];
  while (queue.length && visited.size < 300) {
    const id = queue.shift();
    links.forEach((link) => {
      const from = direction === 'forward' ? link.fromEventId : link.toEventId;
      const to = direction === 'forward' ? link.toEventId : link.fromEventId;
      if (from === id && !visited.has(to)) {
        visited.add(to);
        queue.push(to);
      }
    });
  }
  return visited;
}

function graphLayout(events, links) {
  const ids = new Set(events.map((event) => event.id));
  const levels = new Map(events.map((event) => [event.id, 0]));
  for (let pass = 0; pass < Math.min(events.length, 8); pass += 1) {
    let changed = false;
    links.forEach((link) => {
      if (!ids.has(link.fromEventId) || !ids.has(link.toEventId)) return;
      const next = Math.min(7, levels.get(link.fromEventId) + 1);
      if (next > levels.get(link.toEventId)) {
        levels.set(link.toEventId, next);
        changed = true;
      }
    });
    if (!changed) break;
  }
  const rows = new Map();
  return events.map((event) => {
    const column = levels.get(event.id);
    const row = rows.get(column) || 0;
    rows.set(column, row + 1);
    return { ...event, x: 50 + column * 300, y: 70 + row * 205 };
  });
}

async function renderCausality(ctx) {
  const { root, api, ui } = ctx;
  const [rawEvents, rawLinks, rawPeriods] = await Promise.all([
    api.list('events'), api.list('causalityLinks'), api.list('periods'),
  ]);
  const events = sortEvents(active(rawEvents));
  const links = active(rawLinks);
  const periods = active(rawPeriods);
  let selectedPeriod = '';
  let selectedId = links[0]?.fromEventId || events[0]?.id || '';
  let trace = 'forward';
  let zoom = 1;
  root.innerHTML = `
    ${heading(ui, 'Nhìn lịch sử qua những kết nối', 'Vì sao điều đó xảy ra?', 'Chọn một sự kiện để truy vết nguyên nhân và những chuyển biến mà nó góp phần tạo nên.', '<a href="student-timeline.html" class="btn btn-secondary">'+ui.icon('git-commit')+' Trở về trục thời gian</a>')}
    <div class="study-cause-intro"><span>${ui.icon('git-branch', 28)}</span><div><strong>Lịch sử là một mạng lưới những mối liên hệ.</strong><p>Mũi tên minh họa quan hệ được biên soạn trong học liệu, không có nghĩa một sự kiện chỉ có duy nhất một nguyên nhân.</p></div></div>
    <div class="study-causality-layout">
      <section class="card study-graph-card">
        <div class="study-graph-toolbar"><label><span class="sr-only">Giai đoạn</span><select id="cause-period">${periodOptions(periods)}</select></label><div class="study-view-switch"><button data-trace="backward">${ui.icon('arrow-left', 16)} Nguyên nhân</button><button data-trace="forward" class="active">Hệ quả ${ui.icon('arrow-right', 16)}</button></div><div class="study-graph-zoom"><button class="btn btn-icon" data-graph-out aria-label="Thu nhỏ">${ui.icon('minus', 16)}</button><output data-graph-zoom>100%</output><button class="btn btn-icon" data-graph-in aria-label="Phóng to">${ui.icon('plus', 16)}</button></div></div>
        <div class="study-graph-scroll" tabindex="0" aria-label="Sơ đồ nhân quả có thể cuộn"><div data-graph></div></div>
        <div class="study-graph-legend"><span><i></i> Sự kiện đang chọn</span><span><i></i> Trong chuỗi đang truy vết</span><span>→ Quan hệ được biên soạn</span></div>
      </section>
      <aside class="card study-cause-inspector" data-inspector></aside>
    </div>
    <section class="card study-cause-reading"><p class="eyebrow">HỌC SÂU HƠN MỘT CHÚT</p><h2>Từ một mốc thời gian đến một lập luận</h2><div class="grid-3"><div><span>01</span><h3>Quan sát bối cảnh</h3><p>Điều gì đã tồn tại trước sự kiện? Chú ý yếu tố kinh tế, xã hội và quốc tế.</p></div><div><span>02</span><h3>Đối chiếu mối liên hệ</h3><p>Phân biệt nguyên nhân, điều kiện thuận lợi và kết quả. Đọc nhãn trên từng mũi tên.</p></div><div><span>03</span><h3>Tự diễn đạt lại</h3><p>Thử giải thích một chuỗi sự kiện bằng lời của mình. Sổ tay sẽ giúp bạn lưu lại ý tưởng.</p></div></div></section>
  `;
  function refresh() {
    const periodEvents = selectedPeriod ? events.filter((event) => event.periodId === selectedPeriod) : events;
    const periodIds = new Set(periodEvents.map((event) => event.id));
    const relevantLinks = links.filter((link) => periodIds.has(link.fromEventId) && periodIds.has(link.toEventId));
    const linkedIds = new Set(relevantLinks.flatMap((link) => [link.fromEventId, link.toEventId]));
    const visibleEvents = periodEvents.filter((event) => linkedIds.has(event.id)).slice(0, 28);
    if (!visibleEvents.some((event) => event.id === selectedId)) selectedId = visibleEvents[0]?.id || '';
    const graph = root.querySelector('[data-graph]');
    const inspector = root.querySelector('[data-inspector]');
    if (!visibleEvents.length) {
      graph.style.cssText = '';
      graph.innerHTML = ui.empty('Chưa có liên kết trong giai đoạn này', 'Chọn tất cả giai đoạn hoặc thêm quan hệ từ tài khoản giáo viên.');
      inspector.innerHTML = '<p class="eyebrow">HỒ SƠ KẾT NỐI</p><h3>Chưa chọn sự kiện</h3><p class="muted">Các sự kiện có quan hệ sẽ xuất hiện ở sơ đồ bên trái.</p>';
      return;
    }
    const layout = graphLayout(visibleEvents, relevantLinks);
    const positions = new Map(layout.map((event) => [event.id, event]));
    const width = Math.max(900, ...layout.map((event) => event.x + 290));
    const height = Math.max(480, ...layout.map((event) => event.y + 200));
    const traced = descendants(selectedId, relevantLinks, trace);
    graph.style.width = `${width * zoom}px`;
    graph.style.height = `${height * zoom}px`;
    graph.innerHTML = `<div class="study-graph-board" style="width:${width}px;height:${height}px;transform:scale(${zoom});transform-origin:top left"><svg class="study-graph-lines" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" aria-hidden="true"><defs><marker id="study-arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 Z" fill="#a59d8e"/></marker><marker id="study-arrow-active" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 Z" fill="#9c382f"/></marker></defs>${relevantLinks.filter((link) => positions.has(link.fromEventId) && positions.has(link.toEventId)).map((link) => {
      const start = positions.get(link.fromEventId);
      const end = positions.get(link.toEventId);
      const x1 = start.x + 230;
      const y1 = start.y + 67;
      const x2 = end.x - 6;
      const y2 = end.y + 67;
      const mid = (x1 + x2) / 2;
      const highlighted = traced.has(link.fromEventId) && traced.has(link.toEventId);
      return `<g><path d="M${x1},${y1} C${mid},${y1} ${mid},${y2} ${x2},${y2}" fill="none" stroke="${highlighted ? '#9c382f' : '#c3bcaf'}" stroke-width="${highlighted ? 2.4 : 1.5}" marker-end="url(#${highlighted ? 'study-arrow-active' : 'study-arrow'})"/><title>${ui.escape(link.label || 'Dẫn tới')}</title></g>`;
    }).join('')}</svg>${layout.map((event) => `<button class="study-graph-node ${event.id === selectedId ? 'selected' : ''} ${traced.has(event.id) ? 'traced' : 'faded'}" data-node="${ui.escape(event.id)}" style="left:${event.x}px;top:${event.y}px"><span>${ui.escape(formatHistoricalYear(event.year))} ${event.id === selectedId ? ui.icon('focus', 14) : ''}</span><strong>${ui.escape(event.name)}</strong><small>${ui.escape(event.location || 'Sự kiện lịch sử')}</small></button>`).join('')}</div>`;
    graph.querySelectorAll('[data-node]').forEach((button) => button.addEventListener('click', () => { selectedId = button.dataset.node; refresh(); }));
    const selected = events.find((event) => event.id === selectedId);
    const connections = relevantLinks.filter((link) => trace === 'forward' ? link.fromEventId === selectedId : link.toEventId === selectedId);
    inspector.innerHTML = `<p class="eyebrow">ĐANG KHÁM PHÁ</p><span class="study-inspector-year">${ui.escape(formatHistoricalYear(selected.year))}</span><h2>${ui.escape(selected.name)}</h2><p>${ui.escape(selected.description)}</p><button class="btn btn-secondary" data-inspector-detail>Đọc hồ sơ sự kiện ${ui.icon('arrow-up-right', 16)}</button><hr/><p class="eyebrow">${trace === 'forward' ? 'NHỮNG CHUYỂN BIẾN TIẾP THEO' : 'NHỮNG YẾU TỐ ĐI TRƯỚC'}</p><div class="study-connection-list">${connections.map((link) => {
      const next = events.find((event) => event.id === (trace === 'forward' ? link.toEventId : link.fromEventId));
      return next ? `<button data-connection="${ui.escape(next.id)}"><span>${ui.escape(link.label || 'Có liên hệ với')}</span><strong>${ui.escape(next.name)}</strong><small>${ui.escape(link.description || '')}</small>${ui.icon('arrow-right', 16)}</button>` : '';
    }).join('') || '<p class="muted">Đây là điểm đầu hoặc cuối của chuỗi học liệu đang chọn.</p>'}</div><div class="study-trace-count">${traced.size} sự kiện trong chuỗi truy vết</div>`;
    inspector.querySelector('[data-inspector-detail]').addEventListener('click', () => showEvent(selected, ctx, events));
    inspector.querySelectorAll('[data-connection]').forEach((button) => button.addEventListener('click', () => { selectedId = button.dataset.connection; refresh(); }));
  }
  root.querySelector('#cause-period').addEventListener('change', (event) => { selectedPeriod = event.target.value; refresh(); });
  root.querySelectorAll('[data-trace]').forEach((button) => button.addEventListener('click', () => {
    trace = button.dataset.trace;
    root.querySelectorAll('[data-trace]').forEach((item) => item.classList.toggle('active', item === button));
    refresh();
  }));
  const changeZoom = (delta) => {
    zoom = Math.round(Math.min(1.5, Math.max(0.5, zoom + delta)) * 10) / 10;
    root.querySelector('[data-graph-zoom]').textContent = `${Math.round(zoom * 100)}%`;
    refresh();
  };
  root.querySelector('[data-graph-in]').addEventListener('click', () => changeZoom(0.1));
  root.querySelector('[data-graph-out]').addEventListener('click', () => changeZoom(-0.1));
  refresh();
}

function shuffled(items) {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const target = Math.floor(Math.random() * (index + 1));
    [result[index], result[target]] = [result[target], result[index]];
  }
  return result;
}

async function renderQuiz(ctx) {
  const { root, api, ui } = ctx;
  const [rawQuestions, periods, events] = await Promise.all([
    api.list('quizQuestions'), api.list('periods'), api.list('events'),
  ]);
  const questions = active(rawQuestions);
  let chosen = [];
  let index = 0;
  let selected = null;
  let checked = false;
  let answers = [];
  let startedAt = 0;
  let saved = false;
  let saving = false;
  const configuredLength = Number(api.settings().quizLength ?? 10);
  const defaultLength = Number.isInteger(configuredLength) && configuredLength >= 3 && configuredLength <= 30 ? configuredLength : 10;
  const requestedPeriod = new URLSearchParams(location.search).get('period');
  let quizSettings = { period: periods.some(p => p.id === requestedPeriod) ? requestedPeriod : '', count: defaultLength, difficulty: '' };
  root.innerHTML = heading(ui, 'Luyện tập chủ động', 'Một thử thách nhỏ. Một trí nhớ tốt hơn.', 'Chọn đáp án, đọc lời giải và kết nối kiến thức với các sự kiện bạn vừa khám phá.') + '<div data-quiz-stage></div>';
  const stage = root.querySelector('[data-quiz-stage]');
  function showSetup() {
    stage.innerHTML = `<div class="study-quiz-setup"><section class="card study-quiz-setup-form"><span class="study-setup-icon">${ui.icon('sparkles', 32)}</span><p class="eyebrow">THIẾT KẾ LƯỢT ÔN TẬP CỦA BẠN</p><h2>Sẵn sàng kết nối các mảnh ghép?</h2><p class="muted">Không áp lực thời gian. Mỗi câu hỏi có giải thích để bạn hiểu sâu và ghi nhớ lâu hơn.</p><form id="quiz-setup"><label class="form-field">Giai đoạn lịch sử<select name="period">${periodOptions(periods, quizSettings.period, 'Khám phá tất cả giai đoạn')}</select></label><div class="form-grid"><label class="form-field">Số câu hỏi<select name="count"><option value="5">5 câu · Khởi động</option><option value="10">10 câu · Luyện tập</option><option value="15">15 câu · Thử thách</option></select></label><label class="form-field">Mức độ<select name="difficulty"><option value="">Tất cả mức độ</option><option value="easy">Nhận biết</option><option value="medium">Thông hiểu</option><option value="hard">Vận dụng</option></select></label></div><p class="study-form-error" aria-live="polite" data-quiz-setup-error></p><button class="btn btn-primary study-quiz-start" type="submit">Bắt đầu hành trình ôn tập ${ui.icon('arrow-right')}</button></form><div class="study-quiz-assurance">${ui.icon('shield-check', 16)} Đăng nhập bằng tài khoản học sinh để lưu kết quả.</div></section><aside class="study-quiz-setup-art"><div class="study-quiz-art-circle">?</div><span class="study-floating-date">1945</span><span class="study-floating-date second">1954</span><p>Không chỉ là<br><em>những con số.</em></p><div>Mỗi mốc thời gian đều có một câu chuyện.</div></aside></div><section class="grid-3 study-quiz-benefits"><article><span>01</span><h3>Nhớ bằng liên hệ</h3><p>Đặt sự kiện vào bối cảnh, thay vì ghi nhớ từng con số riêng lẻ.</p></article><article><span>02</span><h3>Hiểu qua giải thích</h3><p>Nhận lời giải ngay sau mỗi câu và biết vì sao đáp án phù hợp.</p></article><article><span>03</span><h3>Theo dõi tiến bộ</h3><p>Kết quả được ghi nhận để bạn tự quan sát hành trình học của mình.</p></article></section>`;
    const setup = stage.querySelector('#quiz-setup');
    if (![5, 10, 15].includes(quizSettings.count)) {
      const configuredOption = document.createElement('option');
      configuredOption.value = String(quizSettings.count);
      configuredOption.textContent = `${quizSettings.count} câu · Theo cấu hình quản trị`;
      setup.elements.count.append(configuredOption);
    }
    setup.elements.count.value = String(quizSettings.count);
    setup.elements.difficulty.value = quizSettings.difficulty;
    setup.addEventListener('submit', (event) => {
      event.preventDefault();
      const form = new FormData(setup);
      quizSettings = { period: form.get('period'), count: Number(form.get('count')), difficulty: form.get('difficulty') };
      const available = questions.filter((question) => (!quizSettings.period || question.periodId === quizSettings.period) && (!quizSettings.difficulty || question.difficulty === quizSettings.difficulty));
      if (!available.length) {
        stage.querySelector('[data-quiz-setup-error]').textContent = 'Chưa có câu hỏi phù hợp. Hãy chọn giai đoạn hoặc mức độ khác.';
        return;
      }
      chosen = shuffled(available).slice(0, quizSettings.count);
      index = 0;
      selected = null;
      checked = false;
      answers = [];
      startedAt = Date.now();
      saved = false;
      showQuestion();
    });
  }
  function showQuestion() {
    const question = chosen[index];
    const associated = events.find((event) => event.id === question.eventId);
    const correct = Number(question.correctIndex);
    const good = selected === correct;
    stage.innerHTML = `<div class="study-quiz-session"><div class="study-quiz-session-top"><a href="student-quiz.html">${ui.icon('arrow-left', 17)} Chọn lại chủ đề</a><span>${chip(ui, `${chosen.length} câu hỏi`)} ${chip(ui, 'Học theo nhịp của bạn', 'sage')}</span></div><section class="card study-question-card"><div class="study-question-progress"><span>Câu ${index + 1} <small>/ ${chosen.length}</small></span><div class="study-progress-track"><span style="width:${(index + (checked ? 1 : 0)) / chosen.length * 100}%"></span></div><span>${Math.round((index + (checked ? 1 : 0)) / chosen.length * 100)}%</span></div><div class="study-question-body"><p class="eyebrow">${ui.escape(question.difficulty === 'hard' ? 'VẬN DỤNG' : question.difficulty === 'medium' ? 'THÔNG HIỂU' : 'NHẬN BIẾT')}</p><h2 id="quiz-question">${ui.escape(question.prompt)}</h2><fieldset class="study-answer-options" aria-labelledby="quiz-question"><legend class="sr-only">Chọn một đáp án</legend>${question.options.map((option, optionIndex) => `<label class="study-answer ${selected === optionIndex ? 'selected' : ''} ${checked && optionIndex === correct ? 'correct' : ''} ${checked && selected === optionIndex && optionIndex !== correct ? 'incorrect' : ''}"><input type="radio" name="quiz-answer" value="${optionIndex}" ${selected === optionIndex ? 'checked' : ''} ${checked ? 'disabled' : ''}/><span class="study-answer-letter">${LETTERS[optionIndex]}</span><span>${ui.escape(option)}</span>${checked && optionIndex === correct ? ui.icon('check-circle', 20) : checked && selected === optionIndex ? ui.icon('x-circle', 20) : '<i></i>'}</label>`).join('')}</fieldset><p class="study-form-error" data-answer-error aria-live="polite"></p>${checked ? `<div class="study-quiz-explanation ${good ? 'good' : 'retry'}" role="status"><strong>${ui.icon(good ? 'check-circle' : 'lightbulb', 21)} ${good ? 'Chính xác! Bạn đã kết nối đúng.' : `Đáp án phù hợp là ${LETTERS[correct]}. Cùng tìm hiểu nhé.`}</strong><p>${ui.escape(question.explanation || 'Đối chiếu lại sự kiện trong trục thời gian để ghi nhớ bối cảnh.')}</p>${associated ? `<button class="study-inline-button" data-quiz-event>${ui.icon('book-open', 16)} Đọc lại: ${ui.escape(associated.name)}</button>` : ''}</div>` : ''}<div class="study-question-bottom"><span>${ui.icon('lightbulb', 17)} ${checked ? 'Đọc lời giải giúp ghi nhớ lâu hơn.' : 'Chọn đáp án bạn cho là phù hợp nhất.'}</span><button class="btn btn-primary" data-quiz-next>${checked ? index === chosen.length - 1 ? 'Xem kết quả' : 'Câu tiếp theo' : 'Kiểm tra đáp án'} ${ui.icon('arrow-right', 18)}</button></div></div></section><div class="study-quiz-dots" aria-label="Tiến trình trả lời">${chosen.map((_, dot) => `<span class="${dot === index ? 'current' : dot < index ? 'done' : ''}">${dot < index ? ui.icon('check', 12) : dot + 1}</span>`).join('')}</div></div>`;
    stage.querySelectorAll('input[name="quiz-answer"]').forEach((radio) => radio.addEventListener('change', () => {
      selected = Number(radio.value);
      stage.querySelectorAll('.study-answer').forEach((label) => label.classList.toggle('selected', label.contains(radio)));
      stage.querySelector('[data-answer-error]').textContent = '';
    }));
    stage.querySelector('[data-quiz-next]').addEventListener('click', () => {
      if (!checked) {
        if (selected === null) {
          stage.querySelector('[data-answer-error]').textContent = 'Chọn một đáp án trước khi kiểm tra.';
          return;
        }
        checked = true;
        answers.push({ questionId: question.id, selectedIndex: selected, correctIndex: correct, correct: selected === correct });
        showQuestion();
      } else if (index < chosen.length - 1) {
        index += 1;
        selected = null;
        checked = false;
        showQuestion();
      } else {
        showResult();
      }
    });
    stage.querySelector('[data-quiz-event]')?.addEventListener('click', () => showEvent(associated, ctx, events));
  }
  async function persistResult() {
    if (saved || saving || api.currentUser()?.role !== 'student') return;
    saving = true;
    try {
      await api.create('quizResults', {
        userId: userId(api),
        score: answers.filter((answer) => answer.correct).length,
        total: chosen.length,
        answers,
        durationSeconds: Math.round((Date.now() - startedAt) / 1000),
        periodId: quizSettings.period || null,
      });
      saved = true;
      const status = stage.querySelector('[data-result-save]');
      if (status) status.innerHTML = `${ui.icon('check-circle', 16)} Đã lưu kết quả vào tiến độ học tập.`;
    } catch (error) {
      const status = stage.querySelector('[data-result-save]');
      if (status) {
        status.innerHTML = `Chưa lưu được kết quả. <button class="study-inline-button" data-retry-save>Thử lưu lại</button>`;
        status.querySelector('[data-retry-save]').addEventListener('click', persistResult);
      }
      ui.toast(error.message || 'Chưa lưu được kết quả.', 'error');
    } finally {
      saving = false;
    }
  }
  function showResult() {
    const score = answers.filter((answer) => answer.correct).length;
    const percent = Math.round(score / Math.max(1, chosen.length) * 100);
    const seconds = Math.round((Date.now() - startedAt) / 1000);
    stage.innerHTML = `<div class="study-quiz-result"><section class="card study-result-hero"><div class="study-result-laurel">${ui.icon(percent >= 80 ? 'award' : 'flag', 45)}</div><p class="eyebrow">THÊM MỘT BƯỚC TRÊN HÀNH TRÌNH</p><h2>${percent >= 80 ? 'Bạn đã kết nối rất tốt!' : 'Mỗi lần ôn tập là một lần hiểu sâu hơn.'}</h2><p class="muted">${percent >= 80 ? 'Tiếp tục mở rộng bản đồ tri thức của bạn nhé.' : 'Đọc lại những câu chưa đúng, rồi thử một lượt mới.'}</p><div class="study-result-numbers"><div><strong>${score}<small>/${chosen.length}</small></strong><span>Câu trả lời đúng</span></div><div><strong>${percent}<small>%</small></strong><span>Độ chính xác</span></div><div><strong>${Math.floor(seconds / 60)}<small>p ${seconds % 60}s</small></strong><span>Thời gian ôn tập</span></div></div><p class="study-result-save" data-result-save>${api.currentUser()?.role === 'student' ? 'Đang ghi nhận kết quả…' : 'Đăng nhập bằng tài khoản học sinh trước khi làm bài để ghi lại kết quả.'}</p><div class="study-detail-actions"><button class="btn btn-primary" data-quiz-again>${ui.icon('rotate-ccw')} Ôn tập một lượt mới</button><a href="student-dashboard.html" class="btn btn-secondary">Về góc học tập</a></div></section><section class="study-quiz-review"><div class="section-heading"><h2>Cùng nhìn lại các câu trả lời</h2><span>${chosen.length} câu hỏi</span></div>${chosen.map((question, questionIndex) => {
      const answer = answers[questionIndex];
      return `<details class="card study-review-item"><summary><span class="study-review-indicator ${answer.correct ? 'correct' : 'incorrect'}">${ui.icon(answer.correct ? 'check' : 'x', 17)}</span><div><small>CÂU ${questionIndex + 1}</small><strong>${ui.escape(question.prompt)}</strong></div>${ui.icon('chevron-down', 19)}</summary><div class="study-review-answer"><p>Bạn chọn: <strong>${ui.escape(question.options[answer.selectedIndex])}</strong></p><p>Đáp án: <strong>${ui.escape(question.options[Number(question.correctIndex)])}</strong></p><div>${ui.escape(question.explanation)}</div></div></details>`;
    }).join('')}</section></div>`;
    stage.querySelector('[data-quiz-again]').addEventListener('click', showSetup);
    persistResult();
  }
  showSetup();
}

async function renderSubmissions(ctx) {
  const { root, api, ui } = ctx;
  const [rawAssignments, rawSubmissions] = await Promise.all([
    api.list('assignments'), api.list('submissions'),
  ]);
  const assignments = rawAssignments.filter(item => forClass(item, api.currentUser()));
  let submissions = rawSubmissions.filter((submission) => submission.userId === userId(api) && submission.status !== 'archived');
  const params = new URLSearchParams(location.search);
  let current = assignments.find((assignment) => assignment.id === params.get('assignment')) || assignments[0];
  root.innerHTML = `${heading(ui, 'Biến kiến thức thành lập luận', 'Viết nên góc nhìn của bạn.', 'Đọc yêu cầu, lập luận bằng dẫn chứng và nhận phản hồi từ giáo viên.')}<div class="study-demo-boundary">${ui.icon('info', 19)} Bấm Lưu bản nháp để viết tiếp trên thiết bị khác. Sau khi nộp, bạn sẽ nhận điểm và nhận xét tại đây. Nếu nhận liên kết Phiếu thực hành, hãy mở trực tiếp liên kết đó.</div><div class="study-submission-layout"><aside class="card study-assignment-picker"><p class="eyebrow">BÀI TẬP CỦA BẠN</p><div data-assignment-list></div></aside><section data-assignment-detail></section></div>`;
  function refreshList() {
    const list = root.querySelector('[data-assignment-list]');
    list.innerHTML = assignments.map((assignment) => {
      const submission = submissions.find((item) => item.assignmentId === assignment.id);
      return `<button class="study-assignment-choice ${current?.id === assignment.id ? 'active' : ''}" data-assignment="${ui.escape(assignment.id)}"><span>${ui.escape(assignment.className || 'MỌI LỚP')}</span><strong>${ui.escape(assignment.title)}</strong><small>${ui.icon('clock', 13)} ${ui.formatDate(assignment.dueDate)}</small>${submission ? ui.badge(submission.status) : ui.badge(lockReason(assignment) ? 'closed' : 'open')}</button>`;
    }).join('') || '<p class="muted">Chưa có bài tập. Kiểm tra tên lớp trong hồ sơ của bạn.</p>';
    list.querySelectorAll('[data-assignment]').forEach((button) => button.addEventListener('click', () => {
      current = assignments.find((assignment) => assignment.id === button.dataset.assignment);
      refreshList();
      showCurrent();
    }));
  }
  function showCurrent() {
    const detail = root.querySelector('[data-assignment-detail]');
    if (!current) {
      detail.innerHTML = ui.empty('Chưa có bài tập', 'Bài tập sẽ xuất hiện ở đây khi giáo viên giao bài cho lớp của bạn.');
      return;
    }
    const submission = submissions.find((item) => item.assignmentId === current.id);
    const drafts = getStorage(DRAFT_KEY, {});
    const draftId = `${userId(api)}:${current.id}`;
    const newerDraft = drafts[draftId] && (!submission || (submission.status === 'draft' && drafts[draftId].updatedAt > submission.updatedAt));
    const content = newerDraft ? drafts[draftId].content : submission?.content || '';
    const reason = lockReason(current, submission);
    const locked = Boolean(reason);
    detail.innerHTML = `<article class="card study-assignment-detail"><div class="study-assignment-meta">${chip(ui, current.className || 'Mọi lớp')}${chip(ui, `${Number(current.points || 10)} điểm`, 'sage')}${ui.badge(submission?.status || (locked ? 'closed' : 'open'))}</div><h2>${ui.escape(current.title)}</h2><p class="muted">Hạn nộp: ${ui.formatDate(current.dueDate)} · giờ Việt Nam</p><section class="study-assignment-prompt"><p class="eyebrow">YÊU CẦU BÀI TẬP</p><p>${ui.escape(current.description)}</p></section><div class="study-writing-tips"><strong>${ui.icon('lightbulb', 18)} Một lập luận tốt có gì?</strong><span>Luận điểm rõ ràng</span><span>Dẫn chứng lịch sử</span><span>Giải thích mối liên hệ</span></div>${submission?.status === 'graded' ? `<section class="study-grade-card"><div><p class="eyebrow">PHẢN HỒI TỪ GIÁO VIÊN</p><h3>Bài viết của bạn đã được nhận xét</h3><p>${ui.escape(submission.feedback || 'Giáo viên đã ghi nhận bài thực hành của bạn.')}</p></div><strong>${Number(submission.score || 0)}<small>/${Number(current.points || 10)}</small></strong></section>` : ''}<form id="submission-form"><label class="form-field" for="assignment-writing">Bài viết của bạn<textarea id="assignment-writing" name="content" rows="13" minlength="80" maxlength="20000" placeholder="Bắt đầu bằng luận điểm của bạn. Sau đó bổ sung mốc thời gian và dẫn chứng phù hợp…" ${locked ? 'readonly' : ''}>${ui.escape(content)}</textarea></label><div class="study-writing-status"><span data-draft-status>${locked ? reason : newerDraft ? 'Nháp tự lưu trên máy' : submission ? 'Nháp đã lưu vào tài khoản' : 'Nháp tự lưu trên máy · Bấm Lưu bản nháp để xem trên máy khác'}</span><span data-word-count>${content.trim() ? content.trim().split(/\s+/).length : 0} từ</span></div><p class="study-form-error" data-submission-error aria-live="polite"></p><div class="study-submission-actions">
          ${locked ? `<div class="study-sent-note">${ui.icon('info', 19)} ${reason === 'Đã nộp' ? 'Đã gửi tới giáo viên. Bạn có thể xem phản hồi tại đây.' : reason + ' · Chỉ xem'}</div>` : `
          <button class="btn btn-secondary" type="button" data-save-draft>${ui.icon('save', 17)} Lưu bản nháp</button>
          <button class="btn btn-primary" type="submit">Nộp cho giáo viên ${ui.icon('arrow-right', 17)}</button>`}
        </div>
      </form></article>`;
    const textarea = detail.querySelector('#assignment-writing');
    const form = detail.querySelector('#submission-form');
    textarea.addEventListener('input', () => {
      const draftsNow = getStorage(DRAFT_KEY, {});
      draftsNow[draftId] = { content: textarea.value, updatedAt: new Date().toISOString() };
      try {
        setStorage(DRAFT_KEY, draftsNow);
        detail.querySelector('[data-draft-status]').textContent = 'Đã tự lưu bản nháp trên thiết bị';
      } catch {
        detail.querySelector('[data-draft-status]').textContent = 'Bộ nhớ đầy. Hãy sao chép bài viết trước khi rời trang.';
      }
      detail.querySelector('[data-word-count]').textContent = `${textarea.value.trim() ? textarea.value.trim().split(/\s+/).length : 0} từ`;
    });
    async function save(status) {
      if (!api.currentUser()) {
        ui.toast('Đăng nhập bằng tài khoản học sinh để lưu bài viết.', 'info');
        return;
      }
      const reasonNow = lockReason(current, submission);
      if (reasonNow) {
        detail.querySelector('[data-submission-error]').textContent = reasonNow + '. Bạn vẫn có thể sao chép bài viết.';
        return;
      }
      const text = textarea.value.trim();
      if (text.length < 10 || (status === 'pending' && text.length < 80)) {
        detail.querySelector('[data-submission-error]').textContent = status === 'pending' ? 'Hãy viết ít nhất 80 ký tự trước khi gửi bản thực hành.' : 'Bản nháp cần có ít nhất 10 ký tự.';
        textarea.focus();
        return;
      }
      const buttons = [...form.querySelectorAll('button')];
      buttons.forEach((button) => { button.disabled = true; });
      try {
        const data = { assignmentId: current.id, userId: userId(api), content: text, status, score: null, feedback: '', submittedAt: status === 'pending' ? new Date().toISOString() : null };
        const result = submission ? await api.update('submissions', submission.id, data) : await api.create('submissions', data);
        try {
          const local = getStorage(DRAFT_KEY, {});
          delete local[draftId];
          setStorage(DRAFT_KEY, local);
        } catch { /* Bản trên máy chủ đã lưu. */ }
        const found = submissions.findIndex((item) => item.id === result.id);
        if (found >= 0) submissions[found] = result;
        else submissions.push(result);
        ui.toast(status === 'pending' ? 'Đã nộp bài cho giáo viên.' : 'Đã lưu bản nháp.');
        refreshList();
        showCurrent();
      } catch (error) {
        buttons.forEach((button) => { button.disabled = false; });
        detail.querySelector('[data-submission-error]').textContent = error.message || 'Chưa lưu được bài viết. Bản nháp vẫn còn trên thiết bị.';
      }
    }
    detail.querySelector('[data-save-draft]')?.addEventListener('click', () => save('draft'));
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      if (locked) return;
      save('pending');
    });
  }
  refreshList();
  showCurrent();
}

async function renderGallery(ctx) {
  const { root, api, ui } = ctx;
  const [rawEvents, rawPeriods] = await Promise.all([api.list('events'), api.list('periods')]);
  const events = sortEvents(active(rawEvents)).sort((a,b) => Number(!!curatedEventMedia(b) && !curatedEventMedia(b).contextual) - Number(!!curatedEventMedia(a) && !curatedEventMedia(a).contextual));
  const periods = active(rawPeriods);
  let period = '';
  let query = '';
  let limit = 12;
  root.innerHTML = `${heading(ui, 'Phòng tư liệu trực quan', 'Nhìn lại những lát cắt thời gian.', 'Ảnh tư liệu, tranh, bản đồ và ảnh di sản có nguồn. Mở từng hồ sơ để đọc chú thích, tác giả và giấy phép.')}<div class="study-gallery-banner"><div><p class="eyebrow">BỘ SƯU TẬP HỌC LIỆU</p><h2>Lịch sử không chỉ<br>nằm trong trang sách.</h2><p>Chạm vào một hình ảnh để mở câu chuyện phía sau cột mốc.</p></div><img src="./assets/museum-editorial.webp" alt="Ảnh di sản đương đại minh họa không gian, không phải ảnh của sự kiện"/></div><div class="toolbar study-gallery-toolbar"><div class="study-search-wrap">${ui.icon('search', 18)}<input id="gallery-search" type="search" class="search-input" placeholder="Tìm trong phòng tư liệu…" aria-label="Tìm tư liệu"/></div><select id="gallery-period" aria-label="Lọc tư liệu theo giai đoạn">${periodOptions(periods)}</select><span class="muted" data-gallery-count></span></div><div class="study-gallery-grid" data-gallery-grid></div><div class="study-load-more"><button class="btn btn-secondary" data-load-more>Xem thêm câu chuyện ${ui.icon('plus', 17)}</button></div><p class="study-source-note">Ảnh được tuyển chọn và lưu cùng website, không cần chờ dịch vụ tìm ảnh. Nhãn tư liệu phân biệt ảnh sự kiện, tranh, bản đồ và ảnh cùng chủ đề. Mở hồ sơ để xem nguồn và giấy phép; ảnh cùng chủ đề không phải bằng chứng trực tiếp của mọi sự kiện.</p>`;
  function refresh() {
    const filtered = events.filter((event) => (!period || event.periodId === period) && matchesSearch(event, query));
    const grid = root.querySelector('[data-gallery-grid]');
    root.querySelector('[data-gallery-count]').textContent = `${filtered.length} câu chuyện`;
    grid.innerHTML = filtered.slice(0, limit).map((event, index) => `<button class="study-gallery-tile ${index % 7 === 0 ? 'featured' : ''}" data-event="${ui.escape(event.id)}"><div class="study-gallery-tile-art art-${index % 4}"><img loading="lazy" src="${ui.escape(eventImage(event))}" alt="${ui.escape(eventImageAlt(event))}"/><span>${ui.escape(formatHistoricalYear(event.year))}</span><i>${ui.icon('arrow-up-right', 22)}</i></div><div class="study-gallery-tile-copy"><p class="eyebrow">${ui.escape(event.location || 'LỊCH SỬ VIỆT NAM')}</p><h3>${ui.escape(event.name)}</h3><p>${ui.escape(event.description)}</p><small>${ui.escape(dateLabel(event))} · ${ui.escape(curatedEventMedia(event)?.kind || 'Đồ họa minh họa')}${curatedEventMedia(event)?.contextual ? ' · Cùng chủ đề' : ''}</small></div></button>`).join('') || ui.empty('Chưa tìm thấy tư liệu', 'Thử thay đổi từ khóa hoặc giai đoạn bạn đang chọn.');
    root.querySelector('[data-load-more]').hidden = limit >= filtered.length;
    bindEvents(grid, '[data-event]', (id) => showEvent(events.find((event) => event.id === id), ctx, events));
  }
  root.querySelector('#gallery-search').addEventListener('input', (event) => { query = event.target.value; limit = 12; refresh(); });
  root.querySelector('#gallery-period').addEventListener('change', (event) => { period = event.target.value; limit = 12; refresh(); });
  root.querySelector('[data-load-more]').addEventListener('click', () => { limit += 12; refresh(); });
  refresh();
}

async function renderNotebook(ctx) {
  const { root, api, ui } = ctx;
  const [rawEvents, rawBookmarks] = await Promise.all([api.list('events'), api.list('bookmarks')]);
  const events = active(rawEvents);
  let bookmarks = rawBookmarks.filter((item) => item.userId === userId(api) && item.status !== 'archived');
  let notes = await api.list('notes');
  let tab = 'bookmarks';
  let query = '';
  root.innerHTML = `${heading(ui, 'Bản đồ tri thức của riêng bạn', 'Sổ tay của người khám phá.', 'Lưu lại cột mốc đáng nhớ, tự viết lại kiến thức và kết nối các ý tưởng.', `<button class="btn btn-secondary" data-export-notes>${ui.icon('download')} Xuất sổ tay</button><button class="btn btn-primary" data-new-note>${ui.icon('plus')} Viết ghi chú</button>`)}<section class="study-notebook-banner"><span>${ui.icon('notebook-pen', 50)}</span><div><p class="eyebrow">GHI LẠI ĐỂ HIỂU SÂU HƠN</p><h2>Điều bạn tự diễn đạt,<br>là điều bạn thực sự ghi nhớ.</h2></div><div><strong data-notebook-total>${bookmarks.length + notes.length}</strong><small>MẢNH GHÉP ĐÃ LƯU</small></div></section><div class="study-notebook-toolbar"><div class="study-view-switch"><button data-note-tab="bookmarks" class="active">${ui.icon('bookmark', 17)} Sự kiện đã lưu <span data-bookmark-count>${bookmarks.length}</span></button><button data-note-tab="notes">${ui.icon('pencil', 17)} Ghi chú của tôi <span data-notes-count>${notes.length}</span></button></div><div class="study-search-wrap">${ui.icon('search', 18)}<input class="search-input" id="notebook-search" type="search" placeholder="Tìm trong sổ tay…" aria-label="Tìm trong sổ tay"/></div></div><div data-notebook-content></div>`;
  function editNote(note = null) {
    const dialog = ui.modal(note ? 'Chỉnh sửa ghi chú' : 'Thêm một mảnh ghép tri thức', `<form id="note-form" class="study-note-form"><label class="form-field">Tiêu đề<input name="title" required maxlength="150" placeholder="Điều mình muốn ghi nhớ…" value="${ui.escape(note?.title || '')}"/></label><label class="form-field">Gắn với sự kiện<select name="eventId"><option value="">Ghi chú chung</option>${events.map((event) => `<option value="${ui.escape(event.id)}" ${note?.eventId === event.id ? 'selected' : ''}>${ui.escape(`${event.year} · ${event.name}`)}</option>`).join('')}</select></label><label class="form-field">Ý tưởng của bạn<textarea name="content" rows="8" required minlength="10" maxlength="12000" placeholder="Thử giải thích bằng lời của chính bạn…">${ui.escape(note?.content || '')}</textarea></label><p class="study-form-error" data-note-error aria-live="polite"></p><div class="study-detail-actions"><button type="button" class="btn btn-secondary" data-cancel-note>Hủy</button><button type="submit" class="btn btn-primary">${ui.icon('save', 17)} Lưu ghi chú</button></div></form>`);
    dialog.querySelector('[data-cancel-note]').addEventListener('click', ui.closeModal);
    dialog.querySelector('#note-form').addEventListener('submit', async (event) => {
      event.preventDefault();
      const form = new FormData(event.target);
      const title = String(form.get('title')).trim();
      const content = String(form.get('content')).trim();
      if (!title || content.length < 10) {
        dialog.querySelector('[data-note-error]').textContent = 'Nhập tiêu đề và ít nhất 10 ký tự nội dung.';
        return;
      }
      const fields = {title,content,eventId:form.get('eventId') || null};
      const saveButton = event.target.querySelector('[type=submit]');
      if (saveButton.disabled) return;
      saveButton.disabled = true;
      try {
        const record = note ? await api.update('notes',note.id,fields) : await api.create('notes',fields);
        notes = [record,...notes.filter(item=>item.id !== record.id)];
        ui.closeModal();
        ui.toast('Đã lưu ghi chú vào tài khoản.');
        tab = 'notes';
        refresh();
      } catch (failure) {
        saveButton.disabled = false;
        dialog.querySelector('[data-note-error]').textContent = failure.message;
      }
    });
  }
  function refresh() {
    root.querySelector('[data-bookmark-count]').textContent = bookmarks.length;
    root.querySelector('[data-notes-count]').textContent = notes.length;
    root.querySelector('[data-notebook-total]').textContent = bookmarks.length + notes.length;
    root.querySelectorAll('[data-note-tab]').forEach((button) => button.classList.toggle('active', button.dataset.noteTab === tab));
    const content = root.querySelector('[data-notebook-content]');
    if (tab === 'bookmarks') {
      const saved = bookmarks.map((bookmark) => ({ bookmark, event: events.find((event) => event.id === bookmark.eventId) })).filter((item) => item.event && matchesSearch(item.event, query));
      content.innerHTML = saved.length ? `<div class="grid-3 study-bookmark-grid">${saved.map(({ bookmark, event }) => `<article class="card study-bookmark-card"><div class="study-bookmark-card-head"><span>${ui.escape(formatHistoricalYear(event.year))}</span><button class="btn btn-icon" aria-label="Bỏ lưu ${ui.escape(event.name)}" data-remove-bookmark="${ui.escape(bookmark.id)}">${ui.icon('bookmark-minus', 18)}</button></div><p class="eyebrow">${ui.escape(event.location || 'SỰ KIỆN ĐÃ LƯU')}</p><h3>${ui.escape(event.name)}</h3><p>${ui.escape(event.description)}</p><button class="study-inline-button" data-event="${ui.escape(event.id)}">Mở lại câu chuyện ${ui.icon('arrow-up-right', 16)}</button></article>`).join('')}</div>` : ui.empty(query ? 'Không tìm thấy sự kiện phù hợp' : 'Sổ tay đang chờ câu chuyện đầu tiên', 'Mở một sự kiện trong trục thời gian và chọn “Lưu vào sổ tay”.', '<a class="btn btn-primary" href="student-timeline.html">Khám phá trục thời gian</a>');
      bindEvents(content, '[data-event]', (id) => showEvent(events.find((event) => event.id === id), ctx, events));
      content.querySelectorAll('[data-remove-bookmark]').forEach((button) => button.addEventListener('click', async () => {
        button.disabled = true;
        try {
          await api.archive('bookmarks', button.dataset.removeBookmark);
          bookmarks = bookmarks.filter((bookmark) => bookmark.id !== button.dataset.removeBookmark);
          refresh();
          ui.toast('Đã bỏ lưu sự kiện.');
        } catch (error) {
          button.disabled = false;
          ui.toast(error.message || 'Chưa thể bỏ lưu.', 'error');
        }
      }));
    } else {
      const filtered = notes.filter((note) => lower(`${note.title} ${note.content}`).includes(lower(query)));
      content.innerHTML = filtered.length ? `<div class="study-notes-grid">${filtered.map((note) => {
        const linked = events.find((event) => event.id === note.eventId);
        return `<article class="study-note-card"><div class="study-note-top"><span>${ui.formatDate(note.updatedAt)}</span><div><button class="btn btn-icon" data-edit-note="${ui.escape(note.id)}" aria-label="Sửa ${ui.escape(note.title)}">${ui.icon('pencil', 16)}</button><button class="btn btn-icon" data-remove-note="${ui.escape(note.id)}" aria-label="Xóa ghi chú ${ui.escape(note.title)}">${ui.icon('trash-2', 16)}</button></div></div><h3>${ui.escape(note.title)}</h3><p>${ui.escape(note.content)}</p>${linked ? `<button class="study-note-event" data-event="${ui.escape(linked.id)}">${ui.icon('link', 14)} ${ui.escape(linked.name)}</button>` : ''}</article>`;
      }).join('')}</div>` : ui.empty(query ? 'Không tìm thấy ghi chú' : 'Viết bằng lời của bạn', 'Một câu hỏi hay, một mối liên hệ mới hay một điều còn băn khoăn đều xứng đáng được lưu lại.', '<button class="btn btn-primary" data-empty-note>Viết ghi chú đầu tiên</button>');
      content.querySelector('[data-empty-note]')?.addEventListener('click', () => editNote());
      content.querySelectorAll('[data-edit-note]').forEach((button) => button.addEventListener('click', () => editNote(notes.find((note) => note.id === button.dataset.editNote))));
      content.querySelectorAll('[data-remove-note]').forEach((button) => button.addEventListener('click', () => {
        ui.confirm('Xóa ghi chú này?', 'Ghi chú sẽ được gỡ khỏi sổ tay trên các thiết bị.', async () => {
          try {
            await api.archive('notes',button.dataset.removeNote);
            notes = notes.filter(note=>note.id !== button.dataset.removeNote);
            refresh();
            ui.toast('Đã xóa ghi chú.');
          } catch {
            ui.toast('Chưa thể cập nhật sổ tay.', 'error');
          }
        });
      }));
      bindEvents(content, '[data-event]', (id) => showEvent(events.find((event) => event.id === id), ctx, events));
    }
  }
  root.querySelector('[data-new-note]').addEventListener('click', () => editNote());
  root.querySelectorAll('[data-note-tab]').forEach((button) => button.addEventListener('click', () => { tab = button.dataset.noteTab; refresh(); }));
  root.querySelector('#notebook-search').addEventListener('input', (event) => { query = event.target.value; refresh(); });
  root.querySelector('[data-export-notes]').addEventListener('click', () => {
    const selected = bookmarks.map((bookmark) => events.find((event) => event.id === bookmark.eventId)).filter(Boolean);
    const markdown = [`# Sổ tay TimeLine`, ``, `Xuất ngày ${new Date().toLocaleDateString('vi-VN')}. Dữ liệu sổ tay cá nhân.`, ``, `## Sự kiện đã lưu`, ``, ...selected.flatMap((event) => [`### ${event.year} — ${event.name}`, '', event.description || '', '', event.significance || '', '']), `## Ghi chú của tôi`, '', ...notes.flatMap((note) => [`### ${note.title}`, '', note.content, '', `Cập nhật: ${note.updatedAt}`, ''])].join('\n');
    const url = URL.createObjectURL(new Blob([markdown], { type: 'text/markdown;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'timeline-so-tay.md';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    ui.toast('Đã xuất sổ tay Markdown.');
  });
  refresh();
}

export async function renderStudent(page, ctx) {
  await loadMediaManifest();
  switch (page) {
    case 'student-dashboard':
      return renderDashboard(ctx);
    case 'student-timeline':
      return renderTimeline(ctx, false);
    case 'visitor-preview':
      return renderTimeline(ctx, true);
    case 'student-causality':
      return renderCausality(ctx);
    case 'student-quiz':
      return renderQuiz(ctx);
    case 'student-submission':
      return renderSubmissions(ctx);
    case 'gallery':
      return renderGallery(ctx);
    case 'notebook':
      return renderNotebook(ctx);
    default:
      ctx.root.innerHTML = ctx.ui.empty('Trang học tập chưa tồn tại', 'Chọn một mục trong thanh điều hướng để tiếp tục.');
  }
}
