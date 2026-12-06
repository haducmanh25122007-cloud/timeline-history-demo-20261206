/** Self-contained THPT reading room. Lesson summaries are authored for this app. */
import { loadMediaManifest, mediaById } from './event-media.js?v=4.3.0';
import { lessonVideo } from './curated-video.js?v=4.3.0';

const lessonMedia = {
  'g10-02':'temple','g10-03':'temple','g10-04':'temple','g10-05':'pyramids',
  'g10-10':'steam','g10-11':'cern','g10-12':'angkor','g10-13':'angkor',
  'g10-14':'bronze','g10-17':'temple','g10-18':'temple',
  'g11-01':'bastille','g11-02':'meiji','g11-03':'october','g11-04':'china',
  'g11-05':'tourane','g11-06':'bandung','g12-03':'cern','g12-06':'independence',
  'g12-07':'dienbien','g12-08':'saigon','g12-12':'hcm','g12-13':'paris',
  'g12-15':'hcm','g12-16':'hcm','g12-17':'hcm',
  'g10-22':'temple','g11-14':'temple','g11-15':'armistice',
};
export const scopeLabels = Object.freeze({
  world: 'Lịch sử thế giới', 'southeast-asia': 'Đông Nam Á',
  vietnam: 'Lịch sử Việt Nam', skills: 'Sử học & phương pháp',
});

export function normalizeSearch(value) {
  return String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().trim();
}

export function filterLessons(lessons, { grade = '', scope = '', type = '', query = '' } = {}) {
  const phrase = normalizeSearch(query).replace(/\s+/g,' ');
  const terms = phrase.split(/\s+/).filter(Boolean);
  const eligible = lessons.filter(lesson => (!grade || Number(grade) === lesson.grade)
    && (!scope || scope === lesson.scope)
    && (!type || type === lesson.type));
  const text = lesson => normalizeSearch([lesson.title,lesson.topic,lesson.period,lesson.summary,...lesson.keyPoints].join(' '));
  // Prefer a matching multi-word name before broad matches such as "diễn biến".
  if (terms.length > 1) {
    const exact = eligible.filter(lesson => text(lesson).includes(phrase));
    if (exact.length) return exact;
  }
  return eligible.filter(lesson => terms.every(term => text(lesson).includes(term)));
}

export function safeCurriculumSource(value) {
  try { const url = new URL(value); return url.protocol === 'https:' ? url.href : ''; }
  catch { return ''; }
}

export function loadLessonProgress(storage, key) {
  try {
    const saved = JSON.parse(storage.getItem(key) || '[]');
    return new Set(Array.isArray(saved) ? saved.filter(id => typeof id === 'string') : []);
  } catch { return new Set(); }
}

/** Only explicit lesson associations may override the authored image selection. */
export function lessonImage(lesson, manifest = []) {
  return manifest.find(item => item.lessonIds?.includes(lesson?.id)) || mediaById(lessonMedia[lesson?.id]) || null;
}

export function lessonMediaMarkup(lesson, image, film, escape, icon = () => '') {
  if (!image && !film) return '';
  const e = escape;
  const source = film && safeCurriculumSource(film.source);
  const youtube = source && film.type === 'youtube' && /^[A-Za-z0-9_-]{11}$/.test(film.youtubeId || '');
  const playable = youtube || source && ['video/mp4','video/webm'].includes(film.type) && safeCurriculumSource(film.url);
  const hasFilm = !!source;
  const poster = film?.poster || image?.url || '';
  const imageMarkup = image ? `<figure class="curriculum-topic-media" data-lesson-image-panel><div class="curriculum-image-screen"><img data-lesson-media-image src="${e(image.url)}" width="${Number(image.width)}" height="${Number(image.height)}" alt="${e(image.caption)}" decoding="async"><button type="button" class="curriculum-image-zoom" data-lesson-image-zoom aria-label="Phóng to ảnh tư liệu">${icon('fullscreen',16)}<span>Phóng ảnh</span></button><p class="curriculum-media-error" data-lesson-image-error role="status" hidden>Ảnh chưa tải được. Bạn có thể mở hồ sơ nguồn bên dưới để xem tư liệu.</p></div><figcaption><strong>${e(image.kind || 'TƯ LIỆU GỢI MỞ CHỦ ĐỀ')}</strong><p>${e(image.caption)}</p><details><summary>Nguồn ảnh & quyền sử dụng</summary><span>${e(image.author)} · <a href="${e(safeCurriculumSource(image.source))}" target="_blank" rel="noopener noreferrer">Hồ sơ ảnh</a> · <a href="${e(safeCurriculumSource(image.licenseUrl))}" target="_blank" rel="noopener noreferrer">${e(image.license)}</a>. ${e(image.changes || 'Ảnh được thu nhỏ cho giao diện.')}</span></details></figcaption></figure>` : '';
  const filmMarkup = hasFilm ? `<section class="curriculum-film-panel" data-lesson-film-panel ${image ? 'hidden' : ''} aria-label="Phim liên quan bài ${e(lesson.title)}"><div class="curriculum-film-screen" data-lesson-film-screen><div class="curriculum-film-cover" data-lesson-film-cover>${poster ? `<img src="${e(poster)}" alt="" loading="lazy" decoding="async">` : ''}<div><span>${e(film.kind || 'PHIM TƯ LIỆU')}</span><h3>${e(film.title)}</h3>${playable ? `<button type="button" class="btn btn-primary" data-lesson-film-play>${icon('play',18)}Phát phim tư liệu</button>` : `<a class="btn btn-primary" href="${e(source)}" target="_blank" rel="noopener noreferrer">${icon('play',18)}Xem tại nguồn chính thức ${icon('external-link',14)}</a>`}<small>${playable ? 'Chỉ tải phim khi bạn nhấn phát.' : 'Mở trang nguồn trong tab mới; website không tự phát video.'}</small></div></div></div><div class="curriculum-film-caption"><strong>${e(film.kind || 'Phim tư liệu')}</strong><p>${e(film.caption)}</p>${film.posterCaption ? `<p class="curriculum-film-poster-note">Ảnh bìa: ${e(film.posterCaption)}</p>` : ''}<span>${e(film.author || '')}${film.license ? ` · ${safeCurriculumSource(film.licenseUrl) ? `<a href="${e(safeCurriculumSource(film.licenseUrl))}" target="_blank" rel="noopener noreferrer">${e(film.license)}</a>` : e(film.license)}` : ''} · <a href="${e(source)}" target="_blank" rel="noopener noreferrer">Nguồn phim ${icon('external-link',13)}</a></span><button type="button" class="curriculum-film-stop" data-lesson-film-stop hidden>Đóng phim</button><p data-lesson-film-status role="status" hidden></p></div></section>` : '';
  return `<section class="curriculum-media-desk" aria-label="Tư liệu cho bài đọc"><div class="curriculum-media-heading"><div><span class="eyebrow">GÓC NHÌN TƯ LIỆU</span><h3>Nhìn gần hơn. Hiểu sâu hơn.</h3></div>${image && hasFilm ? `<div class="curriculum-media-switch" role="group" aria-label="Chọn loại tư liệu"><button type="button" data-lesson-media-mode="image" aria-pressed="true">${icon('image',15)}Ảnh</button><button type="button" data-lesson-media-mode="film" aria-pressed="false">${icon('play',15)}Phim</button></div>` : ''}</div>${imageMarkup}${filmMarkup}${!hasFilm ? '<p class="curriculum-film-unavailable">Chưa có phim được kiểm chứng cho bài đọc này.</p>' : ''}</section>`;
}

function bindLessonMedia(reader, image, film, ui) {
  const cover = reader.querySelector('[data-lesson-film-cover]');
  const stop = reader.querySelector('[data-lesson-film-stop]');
  const status = reader.querySelector('[data-lesson-film-status]');
  const stopFilm = () => {
    const video = reader.querySelector('[data-lesson-video]');
    if (video) { video.pause(); video.removeAttribute('src'); video.load(); video.remove(); }
    reader.querySelector('[data-lesson-video-frame]')?.remove();
    if (cover) cover.hidden = false;
    if (stop) stop.hidden = true;
    if (status) { status.hidden = true; status.textContent = ''; }
  };
  reader.querySelectorAll('[data-lesson-media-mode]').forEach(button => {
    button.onclick = () => {
      const mode = button.dataset.lessonMediaMode;
      if (mode === 'image') stopFilm();
      reader.querySelectorAll('[data-lesson-media-mode]').forEach(item => item.setAttribute('aria-pressed',String(item === button)));
      const imagePanel = reader.querySelector('[data-lesson-image-panel]');
      const filmPanel = reader.querySelector('[data-lesson-film-panel]');
      if (imagePanel) imagePanel.hidden = mode !== 'image';
      if (filmPanel) filmPanel.hidden = mode !== 'film';
    };
  });
  if (stop) stop.onclick = () => { stopFilm(); reader.querySelector('[data-lesson-film-play]')?.focus(); };
  const play = reader.querySelector('[data-lesson-film-play]');
  if (play) play.onclick = async () => {
    if (!film) return;
    const youtube = film.type === 'youtube' && /^[A-Za-z0-9_-]{11}$/.test(film.youtubeId || '');
    if (!youtube && (!['video/mp4','video/webm'].includes(film.type) || !safeCurriculumSource(film.url))) return;
    stopFilm();
    if (youtube) {
      const frame = document.createElement('iframe');
      frame.dataset.lessonVideoFrame = '';
      frame.title = film.title;
      frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
      frame.allowFullscreen = true;
      frame.referrerPolicy = 'strict-origin-when-cross-origin';
      frame.src = `https://www.youtube-nocookie.com/embed/${film.youtubeId}?rel=0&autoplay=1`;
      reader.querySelector('[data-lesson-film-screen]').append(frame);
      cover.hidden = true;
      stop.hidden = false;
      status.hidden = false;
      status.textContent = 'Nếu trình phát không khả dụng, mở nguồn phim chính thức bên dưới.';
      return;
    }
    const video = document.createElement('video');
    video.dataset.lessonVideo = '';
    video.controls = true;
    video.playsInline = true;
    video.preload = 'none';
    video.setAttribute('aria-label',film.title);
    if (film.poster || image?.url) video.poster = film.poster || image.url;
    video.addEventListener('error', () => {
      if (!video.isConnected) return;
      stopFilm();
      status.hidden = false;
      status.textContent = 'Chưa tải được phim. Thử phát lại hoặc mở liên kết nguồn phim bên dưới.';
    },{once:true});
    reader.querySelector('[data-lesson-film-screen]').append(video);
    cover.hidden = true;
    stop.hidden = false;
    video.src = film.url;
    try { await video.play(); }
    catch {
      if (!video.isConnected) return;
      status.hidden = false;
      status.textContent = 'Nhấn nút phát trong trình phát để tiếp tục xem.';
      video.focus();
    }
  };
  const zoom = reader.querySelector('[data-lesson-image-zoom]');
  const picture = reader.querySelector('[data-lesson-media-image]');
  picture?.addEventListener('error', () => {
    picture.hidden = true;
    if (zoom) zoom.hidden = true;
    reader.querySelector('[data-lesson-image-error]').hidden = false;
  },{once:true});
  if (zoom && image) zoom.onclick = () => {
    const dialog = document.createElement('dialog');
    dialog.className = 'curriculum-image-dialog';
    dialog.setAttribute('aria-label','Ảnh tư liệu phóng to');
    dialog.innerHTML = `<button type="button" class="btn btn-secondary" data-close-image>${ui.icon('close',16)}Đóng ảnh</button><img src="${ui.escape(image.url)}" alt="${ui.escape(image.caption)}"><p>${ui.escape(image.caption)}</p>`;
    reader.append(dialog);
    dialog.addEventListener('close',() => { dialog.remove(); zoom.focus(); },{once:true});
    dialog.querySelector('[data-close-image]').onclick = () => dialog.close();
    dialog.addEventListener('click',event => { if (event.target === dialog) { const bounds = dialog.getBoundingClientRect(); if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close(); } });
    dialog.showModal();
  };
}

export async function renderCurriculum({ root, api, ui }) {
  const e = ui.escape;
  const manifest = await loadMediaManifest();
  if (!document.querySelector('[data-curriculum-styles]')) {
    const style = document.createElement('link');
    style.rel = 'stylesheet'; style.href = './css/curriculum.css?v=4.2.0';
    style.dataset.curriculumStyles = ''; document.head.append(style);
  }
  const response = await fetch('./assets/data/curriculum.json?v=4.2.0');
  if (!response.ok) throw new Error('Chưa mở được học liệu THPT. Vui lòng thử tải lại trang.');
  const data = await response.json();
  if (!Array.isArray(data.lessons) || !data.lessons.length) throw new Error('Học liệu THPT hiện chưa sẵn sàng.');
  const readLocationState = () => {
    const params = new URLSearchParams(location.search);
    return {
      grade: ['10', '11', '12'].includes(params.get('grade')) ? params.get('grade') : '',
      scope: Object.hasOwn(scopeLabels, params.get('scope')) ? params.get('scope') : '',
      type: ['core','elective'].includes(params.get('type')) ? params.get('type') : '',
      query: params.get('q')?.slice(0, 150) || '',
      selectedId: data.lessons.some(lesson => lesson.id === params.get('lesson')) ? params.get('lesson') : '',
    };
  };
  let { grade, scope, type, query, selectedId } = readLocationState();
  const progressKey = `timeline-thpt-progress-v1:${api.currentUser()?.id || 'guest'}`;
  const progress = loadLessonProgress(localStorage, progressKey);
  root.classList.add('curriculum-page');
  root.innerHTML = `<section class="page-heading curriculum-heading"><div><p class="eyebrow">PHÒNG ĐỌC / LỚP 10 · 11 · 12</p><h1>Lịch sử THPT.<br><em>Từ Việt Nam ra thế giới.</em></h1><p>Đọc theo lớp, kết nối bối cảnh và tự kiểm tra cách hiểu. Mỗi bài có ý chính, mạch thời gian và nguồn để đối chiếu.</p></div><div class="curriculum-heading-stat"><b>${data.lessons.length}</b><span>bài đọc biên soạn<br>cho 3 khối lớp</span></div></section>
    <section class="curriculum-controls" aria-label="Lọc học liệu Lịch sử THPT"><div class="curriculum-grades" role="group" aria-label="Chọn khối lớp">${[['','Tất cả'],['10','Lớp 10'],['11','Lớp 11'],['12','Lớp 12']].map(([value,label]) => `<button type="button" data-grade="${value}" aria-pressed="${grade === value}">${label}</button>`).join('')}</div><div class="curriculum-types" role="group" aria-label="Chọn nội dung cốt lõi hoặc chuyên đề">${[['','Mọi nội dung'],['core','Chủ đề cốt lõi'],['elective','Chuyên đề lựa chọn']].map(([value,label]) => `<button type="button" data-lesson-type="${value}" aria-pressed="${type === value}">${label}</button>`).join('')}</div><div class="curriculum-search-row"><label class="curriculum-search">${ui.icon('search',18)}<input type="search" maxlength="150" data-lesson-search aria-label="Tìm bài học THPT" placeholder="Tìm bài, khái niệm hoặc dấu mốc…" value="${e(query)}"></label><label class="curriculum-scope"><span>Phạm vi</span><select data-lesson-scope aria-label="Phạm vi lịch sử"><option value="">Mọi phạm vi</option>${Object.entries(scopeLabels).map(([value,label]) => `<option value="${value}" ${scope === value ? 'selected' : ''}>${label}</option>`).join('')}</select></label></div></section>
    <div class="curriculum-result-status" role="status" aria-live="polite" data-result-status></div><div class="curriculum-layout"><section class="curriculum-index" aria-label="Danh sách bài học" data-lesson-index></section><article class="curriculum-reader" data-lesson-reader aria-label="Nội dung bài học"></article></div>
    <footer class="curriculum-source-note"><strong>Phạm vi học liệu</strong><p>${e(data.scopeNote)} Đây là bản tóm tắt tự biên soạn, không thay thế SGK, chuyên đề học tập hoặc hướng dẫn của giáo viên. Tiến độ chỉ lưu trong trình duyệt này.</p><details><summary>Căn cứ chương trình & cách sử dụng nguồn</summary><p>${e(data.sourceNote)}</p><ul>${data.sources.map(source => safeCurriculumSource(source.url) ? `<li><a href="${e(safeCurriculumSource(source.url))}" target="_blank" rel="noopener noreferrer">${e(source.title)} ${ui.icon('external-link',13)}</a><small>${e(source.scope || '')}</small></li>` : '').join('')}</ul></details></footer>`;
  const index = root.querySelector('[data-lesson-index]');
  const reader = root.querySelector('[data-lesson-reader]');
  const searchInput = root.querySelector('[data-lesson-search]');
  const scopeInput = root.querySelector('[data-lesson-scope]');
  const updateUrl = ({ push = false } = {}) => {
    const url = new URL(location.href);
    for (const [key,value] of Object.entries({grade,scope,type,q:query,lesson:selectedId})) value ? url.searchParams.set(key,value) : url.searchParams.delete(key);
    if (url.href === location.href) return;
    if (push) history.pushState(null,'',url);
    else history.replaceState(null,'',url);
  };
  const renderReader = lesson => {
    reader.querySelectorAll('video').forEach(video => { video.pause(); video.removeAttribute('src'); video.load(); });
    if (!lesson) { reader.innerHTML = '<div class="curriculum-empty"><h2>Thử một hướng tìm khác.</h2><p>Đổi khối lớp, phạm vi hoặc từ khóa để tìm bài đọc.</p><button class="btn btn-secondary" data-clear-filters>Xóa bộ lọc</button></div>'; reader.querySelector('button').onclick = clearFilters; return; }
    const complete = progress.has(lesson.id);
    const media = lessonImage(lesson, manifest);
    const film = lessonVideo(lesson);
    reader.innerHTML = `<header class="curriculum-reader-head"><div class="eyebrow">LỚP ${lesson.grade} / ${e(scopeLabels[lesson.scope])}</div><p class="curriculum-topic">${lesson.type === 'elective' ? '<span class="curriculum-elective-badge">CHUYÊN ĐỀ LỰA CHỌN</span>' : ''}${e(lesson.topic)}</p><h2 tabindex="-1" data-reader-title>${e(lesson.title)}</h2><p class="curriculum-period">${ui.icon('clock',15)}${e(lesson.period)}</p><p class="curriculum-summary">${e(lesson.summary)}</p><div class="curriculum-reader-actions"><button class="btn ${complete ? 'btn-secondary' : 'btn-primary'}" data-lesson-complete aria-pressed="${complete}">${ui.icon(complete ? 'check' : 'book',16)}${complete ? 'Đã hiểu bài' : 'Đánh dấu đã hiểu'}</button><button class="btn btn-secondary" data-print-lesson>${ui.icon('file',16)}In bài đọc</button></div></header>
      ${lessonMediaMarkup(lesson,media,film,e,ui.icon)}<section class="curriculum-reading-section"><h3>01 / Đặt vào bối cảnh</h3><p>${e(lesson.context)}</p></section><section class="curriculum-reading-section"><h3>02 / Những điều cần nắm</h3><ul class="curriculum-key-points">${lesson.keyPoints.map(point => `<li>${e(point)}</li>`).join('')}</ul></section>
      <section class="curriculum-reading-section"><h3>03 / ${lesson.scope === 'skills' ? 'Quy trình thực hành' : 'Mạch thời gian'}</h3><ol class="curriculum-chronology">${lesson.chronology.map(item => `<li><strong>${e(item.date)}</strong><span>${e(item.label)}</span></li>`).join('')}</ol></section><section class="curriculum-reading-section"><h3>04 / Ý nghĩa & liên hệ</h3><p>${e(lesson.significance)}</p></section>
      <section class="curriculum-self-check"><h3>05 / Tự kiểm tra cách hiểu</h3><form data-self-check><fieldset><legend>${e(lesson.check.question)}</legend>${lesson.check.options.map((option,i) => `<label><input type="radio" name="lesson-answer" value="${i}" required><span><b>${String.fromCharCode(65 + i)}.</b> ${e(option)}</span></label>`).join('')}</fieldset><button class="btn btn-primary" type="submit">Kiểm tra & xem giải thích ${ui.icon('arrow',16)}</button><div data-answer-feedback role="status" aria-live="polite"></div></form></section>
      <section class="curriculum-reading-section curriculum-lesson-sources"><h3>Đọc và kiểm chứng thêm</h3><p class="tiny muted">Nguồn chương trình xác định phạm vi chủ đề; hồ sơ tư liệu giúp đối chiếu các vấn đề cụ thể. Liên kết tổng quan không xác minh thay cho mọi chi tiết trong bài.</p><ul>${lesson.sources.map(source => safeCurriculumSource(source.url) ? `<li><a href="${e(safeCurriculumSource(source.url))}" target="_blank" rel="noopener noreferrer">${e(source.title)} ${ui.icon('external-link',14)}</a></li>` : '').join('')}</ul></section><nav class="curriculum-lesson-nav" aria-label="Chuyển bài đọc"><button type="button" class="btn btn-secondary" data-prev-lesson>← Bài trước</button><a class="btn btn-secondary" href="./student-timeline.html">Xem trục thời gian</a><button type="button" class="btn btn-secondary" data-next-lesson>Bài tiếp →</button></nav>`;
    bindLessonMedia(reader,media,film,ui);
    reader.querySelector('[data-lesson-complete]').onclick = () => {
      progress.has(lesson.id) ? progress.delete(lesson.id) : progress.add(lesson.id);
      try { localStorage.setItem(progressKey,JSON.stringify([...progress])); }
      catch { ui.toast('Trình duyệt chưa cho phép lưu tiến độ. Bạn vẫn có thể tiếp tục đọc.','error'); }
      draw();
    };
    reader.querySelector('[data-print-lesson]').onclick = () => window.print();
    reader.querySelector('[data-self-check]').onsubmit = event => {
      event.preventDefault();
      const value = new FormData(event.currentTarget).get('lesson-answer');
      if (value === null) return;
      const correct = Number(value) === lesson.check.answer;
      reader.querySelector('[data-answer-feedback]').innerHTML = `<div class="curriculum-feedback ${correct ? 'is-correct' : 'is-review'}"><strong>${correct ? 'Bạn đã hiểu đúng.' : 'Cùng xem lại lập luận.'}</strong><p>Đáp án ${String.fromCharCode(65 + lesson.check.answer)}: ${e(lesson.check.explanation)}</p></div>`;
    };
    const current = filterLessons(data.lessons,{grade,scope,type,query});
    const position = current.findIndex(item => item.id === lesson.id);
    for (const [selector,step] of [['[data-prev-lesson]',-1],['[data-next-lesson]',1]]) {
      const button = reader.querySelector(selector);
      button.disabled = !current[position + step];
      button.onclick = () => choose(current[position + step]?.id,true);
    }
  };
  function choose(id, focusReader = false) {
    if (!id) return;
    if (!filterLessons(data.lessons,{grade,scope,type,query}).some(item => item.id === id)) { draw(); return; }
    if (id !== selectedId) { selectedId = id; draw({pushHistory:true}); }
    if (focusReader) {
      reader.querySelector('[data-reader-title]')?.focus({preventScroll:true});
      reader.scrollIntoView({behavior:document.body.classList.contains('reduce-motion') ? 'instant' : 'auto',block:'start'});
    }
  }
  function clearFilters() {
    grade = ''; scope = ''; type = ''; query = ''; selectedId = '';
    searchInput.value = '';
    scopeInput.value = ''; draw({pushHistory:true});
  }
  function draw({pushHistory = false} = {}) {
    const filtered = filterLessons(data.lessons,{grade,scope,type,query});
    if (!filtered.some(item => item.id === selectedId)) selectedId = filtered[0]?.id || '';
    root.querySelectorAll('[data-grade]').forEach(button => button.setAttribute('aria-pressed',String(button.dataset.grade === grade)));
    root.querySelectorAll('[data-lesson-type]').forEach(button => button.setAttribute('aria-pressed',String(button.dataset.lessonType === type)));
    const done = filtered.filter(item => progress.has(item.id)).length;
    root.querySelector('[data-result-status]').textContent = `${filtered.length} bài phù hợp · ${done} bài đã đánh dấu hiểu${grade ? ` · Lớp ${grade}` : ' · Lớp 10–11–12'}`;
    index.innerHTML = filtered.length ? filtered.map(lesson => { const image = lessonImage(lesson, manifest); return `<button type="button" class="curriculum-lesson-card ${selectedId === lesson.id ? 'is-current' : ''}" data-open-lesson="${e(lesson.id)}" ${selectedId === lesson.id ? 'aria-current="true"' : ''}>${image ? `<img class="curriculum-card-image" src="${e(image.url)}" alt="" width="320" height="130" loading="lazy" decoding="async">` : ''}<span class="curriculum-card-meta">LỚP ${lesson.grade} <span>${e(scopeLabels[lesson.scope])}</span></span>${lesson.type === 'elective' ? '<span class="curriculum-elective-badge">CHUYÊN ĐỀ LỰA CHỌN</span>' : ''}<strong>${e(lesson.title)}</strong><span class="curriculum-card-summary">${e(lesson.summary)}</span><span class="curriculum-card-footer"><span>${e(lesson.period)}</span>${progress.has(lesson.id) ? ui.icon('check',16) : ui.icon('arrow',16)}</span></button>`; }).join('') : '<p class="curriculum-empty">Không tìm thấy bài phù hợp.</p>';
    index.querySelectorAll('[data-open-lesson]').forEach(button => button.onclick = () => choose(button.dataset.openLesson,true));
    renderReader(filtered.find(item => item.id === selectedId)); updateUrl({push:pushHistory});
  }
  let searchTimer;
  let searchHistoryPending = false;
  searchInput.addEventListener('blur', () => {
    if (searchHistoryPending) updateUrl();
    searchHistoryPending = false;
  });
  searchInput.oninput = event => {
    const nextQuery = event.target.value;
    if (!searchHistoryPending && nextQuery !== query) {
      // Preserve the state from before this search session, then replace the
      // new entry as the debounced query changes so Back remains useful.
      history.pushState(null,'',location.href);
      searchHistoryPending = true;
    }
    query = nextQuery; clearTimeout(searchTimer); searchTimer = setTimeout(() => draw(),130);
  };
  root.querySelectorAll('[data-grade]').forEach(button => button.onclick = () => {grade = button.dataset.grade; selectedId = '';draw({pushHistory:true});});
  root.querySelectorAll('[data-lesson-type]').forEach(button => button.onclick = () => {type = button.dataset.lessonType; selectedId = '';draw({pushHistory:true});});
  scopeInput.onchange = event => {scope = event.target.value;selectedId = '';draw({pushHistory:true});};
  window.addEventListener('popstate', () => {
    clearTimeout(searchTimer);
    searchHistoryPending = false;
    ({grade, scope, type, query, selectedId} = readLocationState());
    searchInput.value = query;
    scopeInput.value = scope;
    draw();
    reader.querySelector('[data-reader-title]')?.focus({preventScroll:true});
    reader.scrollIntoView({behavior:document.body.classList.contains('reduce-motion') ? 'instant' : 'auto',block:'start'});
  });
  draw();
}
