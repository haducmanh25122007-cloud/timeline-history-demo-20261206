import { periodForm } from './admin.js?v=5.0.1';
import { renderTeacherInsights } from "./insights.js?v=5.0.1";
import { parseHistoricalDate } from './history.js?v=5.0.1';

const eventFilters = { search: '', periodId: '', status: '' };
const assignmentFilters = { search: '', status: '', tab: 'assignments' };
const timelineFilters = { search: '', periodId: '' };

function live(items) {
  return items.filter((item) => item.status !== 'archived');
}

function heading(ui, eyebrow, title, description, actions = '') {
  return `<header class="page-heading"><div><p class="eyebrow">${eyebrow}</p><h1>${title}</h1><p class="muted">${description}</p></div><div class="manage-actions">${actions}</div></header>`;
}

function field(label, control, full = false) {
  return `<label class="form-field${full ? ' form-field-wide' : ''}"><span>${label}</span>${control}</label>`;
}

function localDate(daysAhead = 0) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(Date.now() + daysAhead * 86400000));
}

export function validateEventDate(value, year) {
  const text = String(value ?? '').trim();
  if (!text) return '';
  const parsed = parseHistoricalDate(text);
  if (!parsed.valid || /[Tt]/.test(text)) {
    throw new Error('Mốc lịch chưa hợp lệ. Nhập DD/MM/YYYY, MM/YYYY hoặc YYYY; chỉ nhập ngày thực sự biết.');
  }
  if (parsed.year !== Number(year)) {
    throw new Error('Năm trong mốc lịch phải trùng với năm diễn ra sự kiện.');
  }
  return text;
}

function selected(a, b) {
  return String(a) === String(b) ? ' selected' : '';
}

function normalize(value) {
  return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
}

function statusOptions(value, options = ['draft', 'published']) {
  const labels = { draft: 'Bản nháp', published: 'Đã công bố', active: 'Đang hoạt động', closed: 'Đã đóng' };
  return options.map((status) => `<option value="${status}"${selected(status, value)}>${labels[status] || status}</option>`).join('');
}

function input(ui, name, value = '', attributes = '') {
  return `<input name="${name}" value="${ui.escape(value)}" ${attributes}>`;
}

function textarea(ui, name, value = '', attributes = '') {
  return `<textarea name="${name}" rows="4" ${attributes}>${ui.escape(value)}</textarea>`;
}

function periodOptions(ui, periods, value) {
  return periods.map((period) => `<option value="${ui.escape(period.id)}"${selected(period.id, value)}>${ui.escape(period.name)}</option>`).join('');
}

function eventOptions(ui, events, value) {
  return [...events].sort((a, b) => a.year - b.year).map((event) => `<option value="${ui.escape(event.id)}"${selected(event.id, value)}>${event.year} · ${ui.escape(event.name)}</option>`).join('');
}

function formActions(label = 'Lưu thay đổi') {
  return `<p class="form-error" role="alert" hidden></p><div class="manage-form-actions"><button class="btn btn-secondary" type="button" data-cancel>Hủy</button><button class="btn btn-primary" type="submit">${label}</button></div>`;
}

function openForm(ctx, title, content, save) {
  const { ui } = ctx;
  ui.modal(title, `<form class="manage-form">${content}</form>`, (dialog) => {
    const form = dialog.querySelector('form');
    const error = form.querySelector('.form-error');
    form.querySelector('[data-cancel]')?.addEventListener('click', () => ui.closeModal());
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (!form.reportValidity() || form.dataset.busy === 'true') return;
      const submit = form.querySelector('[type="submit"]');
      const oldText = submit.textContent;
      form.dataset.busy = 'true';
      submit.disabled = true;
      submit.textContent = 'Đang lưu…';
      error.hidden = true;
      try {
        await save(new FormData(form), form);
        ui.closeModal();
      } catch (failure) {
        error.textContent = failure.message || 'Không thể lưu. Vui lòng thử lại.';
        error.hidden = false;
        error.scrollIntoView({ block: 'nearest' });
      } finally {
        form.dataset.busy = 'false';
        submit.disabled = false;
        submit.textContent = oldText;
      }
    });
  });
}

async function act(ctx, work, message) {
  try {
    await work();
    if (message) ctx.ui.toast(message);
  } catch (error) {
    ctx.ui.toast(error.message || 'Thao tác chưa thành công. Hãy thử lại.', 'error');
  }
}

function countStat(ui, icon, label, value, note) {
  return `<article class="stat-card"><div class="manage-stat-icon">${ui.icon(icon)}</div><p class="muted">${label}</p><strong>${value}</strong><small>${note}</small></article>`;
}

function eventRow(ui, event, periods) {
  const period = periods.find((item) => item.id === event.periodId);
  return `<tr><td><div class="manage-event-name"><span class="manage-year">${event.year}</span><div><strong>${ui.escape(event.name)}</strong><small>${ui.escape(event.location || 'Chưa có địa điểm')}</small></div></div></td><td>${ui.escape(period?.name || 'Chưa phân loại')}</td><td>${ui.badge(event.status || 'published')}</td><td><div class="manage-row-actions"><button class="btn btn-icon" data-edit-event="${ui.escape(event.id)}" aria-label="Sửa ${ui.escape(event.name)}">${ui.icon('edit')}</button><button class="btn btn-icon" data-archive-event="${ui.escape(event.id)}" aria-label="Lưu trữ ${ui.escape(event.name)}">${ui.icon('archive')}</button></div></td></tr>`;
}

async function dashboard(ctx) {
  const { api, ui, root, navigate } = ctx;
  const [users, events, timelines, assignments, submissions, quizResults] = await Promise.all([
    api.list('users'), api.list('events'), api.list('timelines'), api.list('assignments'), api.list('submissions'), api.list('quizResults'),
  ]);
  const students = live(users).filter((user) => user.role === 'student');
  const pending = submissions.filter((submission) => submission.status === 'pending');
  const graded = submissions.filter((submission) => submission.status === 'graded');
  const score = graded.length ? (graded.reduce((sum, submission) => sum + Number(submission.score || 0), 0) / graded.length).toFixed(1) : '—';
  const classes = [...new Set(students.map((student) => student.className).filter(Boolean))];
  const classData = classes.map((name) => ({ name, count: students.filter((student) => student.className === name).length }));
  const maxClass = Math.max(1, ...classData.map((item) => item.count));
  const bars = classData.slice(0, 6).map((item, index) => `<g><text x="0" y="${index * 43 + 19}" class="manage-chart-label">${ui.escape(item.name)}</text><rect x="68" y="${index * 43 + 3}" width="${(item.count / maxClass) * 270}" height="24" rx="5" fill="${index % 2 ? '#b8824d' : '#9a3c3a'}"/><text x="${78 + (item.count / maxClass) * 270}" y="${index * 43 + 20}" class="manage-chart-value">${item.count} HS</text></g>`).join('');
  root.innerHTML = `<div class="manage-page">
    ${heading(ui, 'KHÔNG GIAN GIÁO VIÊN', 'Mỗi bài học, một hành trình.', 'Kết nối học liệu, học sinh và những câu chuyện lịch sử.', `<a class="btn btn-secondary" href="./teacher-workshop.html">Giao bài qua liên kết</a><button class="btn btn-primary" data-go="teacher-event-manage">${ui.icon('plus')} Tạo học liệu</button>`)}
    <section class="grid-4 manage-stats" aria-label="Tổng quan giảng dạy">
      ${countStat(ui, 'users', 'Học sinh', students.length, `${classes.length} lớp học đang đồng hành`)}
      ${countStat(ui, 'book', 'Sự kiện trong thư viện', live(events).length, `${live(timelines).length} trục thời gian`)}
      ${countStat(ui, 'clipboard', 'Bài cần phản hồi', pending.length, 'Từ bài tập tự luận của học sinh')}
      ${countStat(ui, 'award', 'Điểm tự luận trung bình', score, `${graded.length} bài đã chấm · thang 10`)}
    </section>
    <div class="manage-dashboard-grid">
      <section class="card manage-panel"><div class="section-heading"><div><p class="eyebrow">ƯU TIÊN HÔM NAY</p><h2>Chờ thầy cô phản hồi</h2></div><button class="btn btn-secondary" data-go="teacher-assignment">Xem tất cả ${ui.icon('arrow-right')}</button></div>
        ${pending.length ? `<div class="manage-review-list">${pending.slice(0, 4).map((submission) => {
          const student = users.find((user) => user.id === submission.userId);
          const assignment = assignments.find((item) => item.id === submission.assignmentId);
          return `<article class="manage-review-row"><span class="avatar">${ui.escape((student?.name || 'HS').split(' ').slice(-1)[0].slice(0, 2).toUpperCase())}</span><div><strong>${ui.escape(student?.name || 'Học sinh')}</strong><p>${ui.escape(assignment?.title || 'Bài tập đã lưu trữ')}</p><small>${ui.escape(student?.className || 'Chưa có lớp')} · ${ui.formatDate(submission.createdAt)}</small></div><button class="btn btn-secondary" data-grade="${ui.escape(submission.id)}">Chấm bài</button></article>`;
        }).join('')}</div>` : ui.empty('Đã phản hồi tất cả!', 'Học sinh đã nhận đủ phản hồi cho các bài đã nộp.')}
      </section>
      <section class="card manage-panel"><p class="eyebrow">LỚP HỌC CỦA BẠN</p><h2>Học sinh theo lớp</h2><p class="muted">Số học sinh đang hoạt động trong lớp phụ trách</p>${classData.length ? `<svg class="manage-bar-chart" viewBox="0 0 410 ${Math.max(100, classData.slice(0, 6).length * 43)}" role="img" aria-label="Biểu đồ số học sinh theo lớp">${bars}</svg>` : ui.empty('Chưa có lớp', 'Quản trị viên có thể gán lớp cho học sinh.')}<div class="manage-chart-footer"><span class="manage-dot"></span> Dữ liệu được tính trực tiếp từ tài khoản</div></section>
    </div>
    <section class="card manage-panel"><div class="section-heading"><div><p class="eyebrow">ĐI TỪ Ý TƯỞNG ĐẾN BÀI HỌC</p><h2>Bàn làm việc của giáo viên</h2></div></div><div class="grid-3">${[
      ['calendar', 'Thư viện sự kiện', 'Thêm bối cảnh, ý nghĩa và tư liệu cho từng cột mốc.', 'teacher-event-manage', `${live(events).length} sự kiện`],
      ['timeline', 'Dựng trục thời gian', 'Kết nối các cột mốc thành một câu chuyện có trình tự.', 'teacher-timeline-build', `${live(timelines).length} trục thời gian`],
      ['network', 'Sơ đồ nhân quả', 'Làm rõ vì sao sự kiện xảy ra và điều gì tiếp nối.', 'teacher-causality-build', 'Nối sự kiện · kiểm tra chu trình'],
    ].map(([icon, title, detail, page, footer]) => `<button class="manage-work-card" data-go="${page}"><span class="manage-work-icon">${ui.icon(icon, 26)}</span><h3>${title}</h3><p>${detail}</p><span>${footer} ${ui.icon('arrow-right')}</span></button>`).join('')}</div></section>
    <div class="manage-disclosure">${ui.icon('info')} Bài tự luận và điểm được lưu theo lớp. Mục tiêu trả bài: ${api.settings().feedbackDays} ngày. Phiếu thực hành dùng liên kết và mã kết quả riêng.</div>
  </div>`;
  root.querySelectorAll('[data-go]').forEach((button) => button.addEventListener('click', () => navigate(button.dataset.go)));
  root.querySelectorAll('[data-grade]').forEach((button) => button.addEventListener('click', () => openGrade(ctx, submissions.find((item) => item.id === button.dataset.grade), assignments, users, () => dashboard(ctx))));
  await renderTeacherInsights(ctx);
}

function openEvent(ctx, event, periods, refresh) {
  const { api, ui } = ctx;
  if (!periods.length) {
    ui.toast('Hãy tạo ít nhất một giai đoạn trong trang quản trị trước.', 'error');
    return;
  }
  const value = event || { status: 'draft', periodId: periods[0].id };
  openForm(ctx, event ? 'Biên tập sự kiện' : 'Thêm một cột mốc mới', `<div class="form-grid">
    ${field('Tên sự kiện *', input(ui, 'name', value.name, 'required minlength="5" maxlength="180" placeholder="Ví dụ: Cách mạng tháng Tám"'), true)}
    ${field('Giai đoạn *', `<select name="periodId" required>${periodOptions(ui, periods, value.periodId)}</select>`)}
    ${field('Năm diễn ra *', input(ui, 'year', value.year, 'type="number" required min="-3000" max="2100" placeholder="1945"'))}
    ${field('Mốc lịch (nếu biết ngày/tháng)', `${input(ui, 'date', value.date, 'type="text" maxlength="20" placeholder="19/08/1945, 08/1945 hoặc 1945" autocomplete="off" spellcheck="false"')}<small class="manage-form-note">Dùng DD/MM/YYYY, MM/YYYY hoặc YYYY. Có thể để trống; không tự thêm ngày/tháng chưa biết.</small>`)}
    ${field('Địa điểm', input(ui, 'location', value.location, 'maxlength="160" placeholder="Hà Nội, Việt Nam"'))}
    ${field('Mô tả sự kiện *', textarea(ui, 'description', value.description, 'required minlength="30" maxlength="5000" placeholder="Sự kiện đã diễn ra như thế nào?"'), true)}
    ${field('Bối cảnh lịch sử', textarea(ui, 'context', value.context, 'maxlength="3000" placeholder="Những điều kiện dẫn đến sự kiện…"'), true)}
    ${field('Ý nghĩa', textarea(ui, 'significance', value.significance, 'maxlength="3000" placeholder="Sự kiện làm thay đổi điều gì?"'), true)}
    ${field('Nhân vật (ngăn cách bằng dấu phẩy)', input(ui, 'people', (value.people || []).join(', '), 'maxlength="500"'))}
    ${field('Từ khóa (ngăn cách bằng dấu phẩy)', input(ui, 'tags', (value.tags || []).join(', '), 'maxlength="500"'))}
    ${field('Nguồn tham khảo', input(ui, 'source', value.source, 'type="url" maxlength="1000" placeholder="https://baotanglichsu.vn/…"'), true)}
    ${field('Trạng thái', `<select name="status">${statusOptions(value.status)}</select>`)}
    <p class="manage-form-note">Sự kiện mới dùng tranh di sản minh họa. ${api.settings().sourceReminder ? 'Ngày tháng cần được đối chiếu với nguồn trước khi dùng giảng dạy.' : ''}</p>
  </div>${formActions(event ? 'Lưu sự kiện' : 'Tạo sự kiện')}`, async (data) => {
    const year = Number(data.get('year'));
    const period = periods.find((item) => item.id === data.get('periodId'));
    if (!period) throw new Error('Giai đoạn không còn tồn tại. Hãy tải lại trang.');
    if (year < Number(period.startYear) || year > Number(period.endYear)) throw new Error(`Năm phải nằm trong giai đoạn ${period.startYear}–${period.endYear}.`);
    const exactDate = validateEventDate(data.get('date'), year);
    const split = (name) => String(data.get(name) || '').split(',').map((item) => item.trim()).filter(Boolean).slice(0, 12);
    const record = {
      name: String(data.get('name')).trim(),
      periodId: String(data.get('periodId')),
      year,
      date: exactDate,
      location: String(data.get('location')).trim(),
      description: String(data.get('description')).trim(),
      context: String(data.get('context')).trim(),
      significance: String(data.get('significance')).trim(),
      people: split('people'),
      tags: split('tags'),
      source: String(data.get('source')).trim(),
      status: String(data.get('status')),
      image: value.image || './assets/heritage.svg',
    };
    if (record.name.length < 5 || record.description.length < 30) throw new Error('Tên cần ít nhất 5 ký tự và mô tả ít nhất 30 ký tự thực.');
    if (event) await api.update('events', event.id, record);
    else await api.create('events', record);
    ui.toast(event ? 'Đã lưu thay đổi sự kiện.' : 'Đã thêm sự kiện vào thư viện.');
    await refresh();
  });
}

async function eventManage(ctx) {
  const { api, ui, root } = ctx;
  const [allEvents, allPeriods] = await Promise.all([api.list('events'), api.list('periods')]);
  const events = live(allEvents);
  const periods = live(allPeriods);
  const filtered = events.filter((event) =>
    (!eventFilters.search || normalize(`${event.name} ${event.year} ${event.location} ${(event.tags || []).join(' ')}`).includes(normalize(eventFilters.search))) &&
    (!eventFilters.periodId || event.periodId === eventFilters.periodId) &&
    (!eventFilters.status || (event.status || 'published') === eventFilters.status),
  ).sort((a, b) => a.year - b.year);
  root.innerHTML = `<div class="manage-page">
    ${heading(ui, 'BIÊN SOẠN HỌC LIỆU', 'Thư viện sự kiện', 'Mỗi mốc thời gian đều có bối cảnh, nhân vật và ý nghĩa riêng.', `<button class="btn btn-secondary" id="add-teacher-period">Thêm giai đoạn</button><button class="btn btn-primary" id="add-event">${ui.icon('plus')} Thêm sự kiện</button>`)}
    <section class="card manage-panel"><div class="toolbar manage-filter-bar">
      <label class="manage-search">${ui.icon('search')}<input class="search-input" id="event-search" placeholder="Tìm sự kiện, năm, địa điểm…" aria-label="Tìm sự kiện" value="${ui.escape(eventFilters.search)}"></label>
      <select id="event-period" aria-label="Lọc giai đoạn"><option value="">Tất cả giai đoạn</option>${periodOptions(ui, periods, eventFilters.periodId)}</select>
      <select id="event-status" aria-label="Lọc trạng thái"><option value="">Tất cả trạng thái</option>${statusOptions(eventFilters.status)}</select>
      <span class="manage-result-count">${filtered.length} sự kiện</span>
    </div>
    ${filtered.length ? `<div class="table-wrap"><table class="data-table"><thead><tr><th>Sự kiện</th><th>Giai đoạn</th><th>Trạng thái</th><th><span class="sr-only">Thao tác</span></th></tr></thead><tbody>${filtered.map((event) => eventRow(ui, event, periods)).join('')}</tbody></table></div>` : ui.empty('Chưa tìm thấy sự kiện', 'Thử một từ khóa khác, bỏ bộ lọc hoặc tạo sự kiện mới.', '<button class="btn btn-secondary" id="clear-event-filters">Bỏ bộ lọc</button>')}
    </section><p class="manage-disclosure">${ui.icon('archive')} Lưu trữ giúp giữ lại dữ liệu liên quan. Các trục thời gian cũ vẫn giữ tham chiếu đến sự kiện đã được lưu trữ.</p>
  </div>`;
  root.querySelector('#add-teacher-period').onclick = () => periodForm(ctx,null,periods,()=>eventManage(ctx));
  root.querySelector('#add-event').addEventListener('click', () => openEvent(ctx, null, periods, () => eventManage(ctx)));
  const search = root.querySelector('#event-search');
  let timer;
  search.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(async () => {
      eventFilters.search = search.value;
      const cursor = search.selectionStart;
      await eventManage(ctx);
      const next = root.querySelector('#event-search');
      next.focus();
      next.setSelectionRange(cursor, cursor);
    }, 240);
  });
  root.querySelector('#event-period').addEventListener('change', (event) => { eventFilters.periodId = event.target.value; eventManage(ctx); });
  root.querySelector('#event-status').addEventListener('change', (event) => { eventFilters.status = event.target.value; eventManage(ctx); });
  root.querySelector('#clear-event-filters')?.addEventListener('click', () => { Object.assign(eventFilters, { search: '', periodId: '', status: '' }); eventManage(ctx); });
  root.querySelectorAll('[data-edit-event]').forEach((button) => button.addEventListener('click', () => openEvent(ctx, events.find((event) => event.id === button.dataset.editEvent), periods, () => eventManage(ctx))));
  root.querySelectorAll('[data-archive-event]').forEach((button) => button.addEventListener('click', () => {
    const event = events.find((item) => item.id === button.dataset.archiveEvent);
    ui.confirm('Lưu trữ sự kiện?', `“${event.name}” sẽ được ẩn khỏi thư viện đang hoạt động. Dữ liệu không bị xóa vĩnh viễn.`, () => act(ctx, async () => { await api.archive('events', event.id); await eventManage(ctx); }, 'Đã lưu trữ sự kiện.'));
  }));
}

function timelineForm(ctx, timeline, periods, events, refresh) {
  const { api, ui } = ctx;
  if (!periods.length || events.length < 2) {
    ui.toast('Cần ít nhất một giai đoạn và hai sự kiện để dựng trục thời gian.', 'error');
    return;
  }
  const record = timeline || { periodId: periods[0].id, eventIds: [], status: 'draft' };
  openForm(ctx, timeline ? 'Biên tập trục thời gian' : 'Dựng một hành trình mới', `<div class="form-grid">
    ${field('Tên trục thời gian *', input(ui, 'title', record.title, 'required minlength="5" maxlength="160" placeholder="Ví dụ: Hành trình giành độc lập"'), true)}
    ${field('Giai đoạn chính *', `<select name="periodId" required>${periodOptions(ui, periods, record.periodId)}</select>`)}
    ${field('Trạng thái', `<select name="status">${statusOptions(record.status)}</select>`)}
    ${field('Lời dẫn', textarea(ui, 'description', record.description, 'maxlength="1500" placeholder="Người học sẽ khám phá điều gì?"'), true)}
  </div><fieldset class="manage-checkbox-fieldset"><legend>Chọn ít nhất 2 sự kiện</legend><p class="muted">Có thể kết nối nhiều giai đoạn. Sự kiện được sắp tự động theo năm.</p><input class="manage-check-search" aria-label="Tìm trong danh sách sự kiện" placeholder="Lọc danh sách sự kiện…"><div class="manage-event-checklist">${[...events].sort((a, b) => a.year - b.year).map((event) => `<label class="manage-check-row" data-event-text="${ui.escape(normalize(`${event.name} ${event.year}`))}"><input type="checkbox" name="eventIds" value="${ui.escape(event.id)}"${record.eventIds?.includes(event.id) ? ' checked' : ''}><span class="manage-year">${event.year}</span><span>${ui.escape(event.name)}</span></label>`).join('')}</div><p class="manage-selection-count" aria-live="polite">${record.eventIds?.length || 0} sự kiện đã chọn</p></fieldset>${formActions(timeline ? 'Lưu trục thời gian' : 'Tạo trục thời gian')}`, async (data) => {
    const eventIds = [...new Set(data.getAll('eventIds').map(String))];
    if (eventIds.length < 2) throw new Error('Hãy chọn ít nhất 2 sự kiện để thể hiện trình tự thời gian.');
    const title = String(data.get('title')).trim();
    if (title.length < 5) throw new Error('Tên trục thời gian cần ít nhất 5 ký tự.');
    const payload = { title, periodId: String(data.get('periodId')), description: String(data.get('description')).trim(), eventIds, status: String(data.get('status')) };
    if (timeline) await api.update('timelines', timeline.id, payload);
    else await api.create('timelines', payload);
    ui.toast('Đã lưu trục thời gian.');
    await refresh();
  });
  const dialog = document.querySelector('dialog[open]') || document.querySelector('.modal');
  if (dialog) {
    dialog.querySelector('.manage-check-search')?.addEventListener('input', (event) => {
      const text = normalize(event.target.value);
      dialog.querySelectorAll('[data-event-text]').forEach((row) => { row.hidden = !row.dataset.eventText.includes(text); });
    });
    dialog.querySelectorAll('[name="eventIds"]').forEach((checkbox) => checkbox.addEventListener('change', () => {
      dialog.querySelector('.manage-selection-count').textContent = `${dialog.querySelectorAll('[name="eventIds"]:checked').length} sự kiện đã chọn`;
    }));
  }
}

async function timelineBuild(ctx) {
  const { api, ui, root } = ctx;
  const [allTimelines, allPeriods, allEvents] = await Promise.all([api.list('timelines'), api.list('periods'), api.list('events')]);
  const timelines = live(allTimelines);
  const periods = live(allPeriods);
  const events = live(allEvents);
  const filtered = timelines.filter((timeline) => (!timelineFilters.search || normalize(timeline.title).includes(normalize(timelineFilters.search))) && (!timelineFilters.periodId || timeline.periodId === timelineFilters.periodId));
  root.innerHTML = `<div class="manage-page">
    ${heading(ui, 'XÂY DỰNG HỌC LIỆU', 'Dựng trục thời gian', 'Biến những cột mốc riêng lẻ thành một câu chuyện liền mạch.', `<button class="btn btn-primary" id="new-timeline">${ui.icon('plus')} Tạo trục thời gian</button>`)}
    <div class="manage-info-strip">${ui.icon('lightbulb')} <div><strong>Mẹo kể chuyện lịch sử</strong><p>Chọn một câu hỏi dẫn dắt, thêm các bước ngoặt và kết thúc bằng ý nghĩa. Trục thời gian sẽ tự sắp xếp sự kiện theo năm.</p></div></div>
    <div class="toolbar manage-filter-bar"><label class="manage-search">${ui.icon('search')}<input id="timeline-search" class="search-input" aria-label="Tìm trục thời gian" placeholder="Tìm trục thời gian…" value="${ui.escape(timelineFilters.search)}"></label><select id="timeline-period" aria-label="Lọc giai đoạn"><option value="">Tất cả giai đoạn</option>${periodOptions(ui, periods, timelineFilters.periodId)}</select><span class="manage-result-count">${filtered.length} học liệu</span></div>
    <section class="grid-2 manage-timeline-grid">${filtered.map((timeline, index) => {
      const linked = (timeline.eventIds || []).map((id) => allEvents.find((event) => event.id === id)).filter(Boolean).sort((a, b) => a.year - b.year);
      const period = periods.find((item) => item.id === timeline.periodId);
      return `<article class="card manage-timeline-card"><div class="manage-timeline-card-top"><span class="manage-resource-number">TRỤC THỜI GIAN / ${String(index + 1).padStart(2, '0')}</span>${ui.badge(timeline.status || 'published')}</div><h2>${ui.escape(timeline.title)}</h2><p class="muted">${ui.escape(timeline.description || period?.description || 'Khám phá các sự kiện theo trình tự thời gian.')}</p><div class="manage-mini-timeline">${linked.slice(0, 5).map((event) => `<div><span></span><strong>${event.year}</strong><small>${ui.escape(event.name)}</small></div>`).join('')}</div><div class="manage-card-bottom"><span>${linked.length} sự kiện · ${ui.escape(period?.name || 'Liên giai đoạn')}</span><div class="manage-row-actions"><button class="btn btn-icon" data-preview-timeline="${ui.escape(timeline.id)}" aria-label="Xem trước ${ui.escape(timeline.title)}">${ui.icon('eye')}</button><button class="btn btn-icon" data-edit-timeline="${ui.escape(timeline.id)}" aria-label="Sửa ${ui.escape(timeline.title)}">${ui.icon('edit')}</button><button class="btn btn-icon" data-copy-timeline="${ui.escape(timeline.id)}" aria-label="Nhân bản ${ui.escape(timeline.title)}">${ui.icon('copy')}</button><button class="btn btn-icon" data-archive-timeline="${ui.escape(timeline.id)}" aria-label="Lưu trữ ${ui.escape(timeline.title)}">${ui.icon('archive')}</button></div></div></article>`;
    }).join('')}</section>
    ${filtered.length ? '' : ui.empty('Chưa có trục thời gian phù hợp', 'Tạo một trục thời gian hoặc điều chỉnh bộ lọc để bắt đầu.')}
  </div>`;
  root.querySelector('#new-timeline').addEventListener('click', () => timelineForm(ctx, null, periods, events, () => timelineBuild(ctx)));
  root.querySelector('#timeline-search').addEventListener('change', (event) => { timelineFilters.search = event.target.value; timelineBuild(ctx); });
  root.querySelector('#timeline-period').addEventListener('change', (event) => { timelineFilters.periodId = event.target.value; timelineBuild(ctx); });
  root.querySelectorAll('[data-edit-timeline]').forEach((button) => button.addEventListener('click', () => timelineForm(ctx, timelines.find((timeline) => timeline.id === button.dataset.editTimeline), periods, events, () => timelineBuild(ctx))));
  root.querySelectorAll('[data-copy-timeline]').forEach((button) => button.addEventListener('click', () => act(ctx, async () => {
    const original = timelines.find((timeline) => timeline.id === button.dataset.copyTimeline);
    await api.create('timelines', { title: `${original.title} (bản sao)`, periodId: original.periodId, eventIds: [...original.eventIds], status: 'draft', description: original.description || '' });
    await timelineBuild(ctx);
  }, 'Đã tạo bản sao ở trạng thái nháp.')));
  root.querySelectorAll('[data-archive-timeline]').forEach((button) => button.addEventListener('click', () => {
    ui.confirm('Lưu trữ trục thời gian?', 'Các sự kiện gốc vẫn được giữ lại trong thư viện.', () => act(ctx, async () => { await api.archive('timelines', button.dataset.archiveTimeline); await timelineBuild(ctx); }, 'Đã lưu trữ trục thời gian.'));
  }));
  root.querySelectorAll('[data-preview-timeline]').forEach((button) => button.addEventListener('click', () => {
    const timeline = timelines.find((item) => item.id === button.dataset.previewTimeline);
    const linked = (timeline.eventIds || []).map((id) => allEvents.find((event) => event.id === id)).filter(Boolean).sort((a, b) => a.year - b.year);
    ui.modal(timeline.title, `<p class="muted">Bản xem trước nội dung · ${linked.length} sự kiện</p><ol class="manage-preview-list">${linked.map((event) => `<li><span class="manage-year">${event.year}</span><div><h3>${ui.escape(event.name)}</h3><p>${ui.escape(event.description)}</p>${event.status === 'archived' ? ui.badge('archived') : ''}</div></li>`).join('')}</ol>`);
  }));
}

function hasCycle(links, from, to, editingId) {
  const adjacency = new Map();
  links.filter((link) => link.id !== editingId).forEach((link) => {
    if (!adjacency.has(link.fromEventId)) adjacency.set(link.fromEventId, []);
    adjacency.get(link.fromEventId).push(link.toEventId);
  });
  const visited = new Set();
  const pending = [to];
  while (pending.length) {
    const current = pending.pop();
    if (current === from) return true;
    if (visited.has(current)) continue;
    visited.add(current);
    pending.push(...(adjacency.get(current) || []));
  }
  return false;
}

function linkForm(ctx, link, events, links, refresh) {
  const { api, ui } = ctx;
  if (events.length < 2) return ui.toast('Cần ít nhất hai sự kiện để tạo liên kết.', 'error');
  const item = link || { fromEventId: events[0].id, toEventId: events[1].id, label: 'tạo điều kiện cho' };
  openForm(ctx, link ? 'Biên tập quan hệ nhân quả' : 'Kết nối hai sự kiện', `<div class="manage-info-strip small">${ui.icon('network')} Quan hệ nhân quả là cách diễn giải có căn cứ. Hãy nêu rõ bối cảnh và tránh suy luận chỉ từ thứ tự thời gian.</div><div class="form-grid">
    ${field('Sự kiện nguyên nhân *', `<select name="fromEventId" required>${eventOptions(ui, events, item.fromEventId)}</select>`, true)}
    ${field('Loại quan hệ *', `<select name="label">${[...new Set([item.label, 'tạo điều kiện cho', 'dẫn đến', 'thúc đẩy', 'là tiền đề của', 'tác động đến', 'góp phần hình thành'].filter(Boolean))].map((label) => `<option${selected(label, item.label)}>${ui.escape(label)}</option>`).join('')}</select>`, true)}
    ${field('Sự kiện hệ quả *', `<select name="toEventId" required>${eventOptions(ui, events, item.toEventId)}</select>`, true)}
    ${field('Giải thích mối liên hệ *', textarea(ui, 'description', item.description, 'required minlength="20" maxlength="2000" placeholder="Vì sao sự kiện A góp phần dẫn tới sự kiện B?"'), true)}
  </div>${formActions(link ? 'Lưu liên kết' : 'Tạo liên kết')}`, async (data) => {
    const fromEventId = String(data.get('fromEventId'));
    const toEventId = String(data.get('toEventId'));
    if (fromEventId === toEventId) throw new Error('Một sự kiện không thể là nguyên nhân của chính nó.');
    if (links.some((existing) => existing.id !== link?.id && existing.fromEventId === fromEventId && existing.toEventId === toEventId)) throw new Error('Hai sự kiện này đã có liên kết. Hãy biên tập liên kết hiện có.');
    if (hasCycle(links, fromEventId, toEventId, link?.id)) throw new Error('Liên kết tạo thành chu trình nhân quả. Hãy chọn một nhánh khác.');
    const from = events.find((event) => event.id === fromEventId);
    const to = events.find((event) => event.id === toEventId);
    if (Number(from.year) > Number(to.year)) throw new Error('Trong sơ đồ học tập này, nguyên nhân cần diễn ra trước hoặc cùng năm với hệ quả.');
    const description = String(data.get('description')).trim();
    if (description.length < 20) throw new Error('Giải thích cần ít nhất 20 ký tự thực.');
    const payload = { fromEventId, toEventId, label: String(data.get('label')), description, status: 'published' };
    if (link) await api.update('causalityLinks', link.id, payload);
    else await api.create('causalityLinks', payload);
    ui.toast('Đã lưu mối liên hệ nhân quả.');
    await refresh();
  });
}

async function causalityBuild(ctx) {
  const { api, ui, root } = ctx;
  const [allEvents, allLinks] = await Promise.all([api.list('events'), api.list('causalityLinks')]);
  const events = live(allEvents);
  const links = live(allLinks);
  root.innerHTML = `<div class="manage-page">
    ${heading(ui, 'KẾT NỐI TRI THỨC', 'Dựng sơ đồ nhân quả', 'Không chỉ biết điều gì đã xảy ra — hãy giúp người học hiểu vì sao.', `<button class="btn btn-primary" id="new-causal-link">${ui.icon('plus')} Kết nối sự kiện</button>`)}
    <section class="card manage-panel"><div class="section-heading"><div><p class="eyebrow">CẤU TRÚC MỘT LỜI GIẢI THÍCH</p><h2>Từ nguyên nhân đến hệ quả</h2></div><span class="pill">${links.length} liên kết</span></div><div class="manage-causal-guide"><div>${ui.icon('flag', 26)}<strong>Bối cảnh / nguyên nhân</strong><p>Điều kiện và sự kiện mở đầu</p></div><span class="manage-guide-arrow">${ui.icon('arrow-right', 30)}</span><div>${ui.icon('network', 26)}<strong>Quan hệ có giải thích</strong><p>Tác động nào tạo ra thay đổi?</p></div><span class="manage-guide-arrow">${ui.icon('arrow-right', 30)}</span><div>${ui.icon('sparkles', 26)}<strong>Diễn biến / hệ quả</strong><p>Kết quả và bước ngoặt tiếp theo</p></div></div></section>
    <section class="manage-causal-links">${links.map((link, index) => {
      const from = allEvents.find((event) => event.id === link.fromEventId);
      const to = allEvents.find((event) => event.id === link.toEventId);
      return `<article class="card manage-causal-link"><div class="manage-link-index">${String(index + 1).padStart(2, '0')}</div><div class="manage-causal-end"><span class="manage-year">${from?.year || '—'}</span><h3>${ui.escape(from?.name || 'Sự kiện không còn tồn tại')}</h3>${from?.status === 'archived' ? ui.badge('archived') : ''}</div><div class="manage-causal-middle"><span>${ui.escape(link.label)}</span><svg viewBox="0 0 160 20" role="img" aria-label="dẫn tới"><path d="M0 10H151M144 3l9 7-9 7" fill="none" stroke="currentColor" stroke-width="1.7"/></svg></div><div class="manage-causal-end"><span class="manage-year">${to?.year || '—'}</span><h3>${ui.escape(to?.name || 'Sự kiện không còn tồn tại')}</h3>${to?.status === 'archived' ? ui.badge('archived') : ''}</div><div class="manage-row-actions"><button class="btn btn-icon" data-edit-link="${ui.escape(link.id)}" aria-label="Sửa liên kết ${index + 1}">${ui.icon('edit')}</button><button class="btn btn-icon" data-archive-link="${ui.escape(link.id)}" aria-label="Lưu trữ liên kết ${index + 1}">${ui.icon('archive')}</button></div><p class="manage-causal-explanation">${ui.icon('info', 16)} ${ui.escape(link.description || 'Chưa có diễn giải chi tiết.')}</p></article>`;
    }).join('')}</section>
    ${links.length ? '' : ui.empty('Câu chuyện đang chờ được kết nối', 'Thêm hai sự kiện và giải thích quan hệ giữa chúng để bắt đầu sơ đồ.')}
    <p class="manage-disclosure">${ui.icon('shield')} Bộ kiểm tra chặn liên kết trùng, tự nối, ngược thứ tự năm và chu trình. Nội dung diễn giải vẫn cần giáo viên kiểm chứng.</p>
  </div>`;
  root.querySelector('#new-causal-link').addEventListener('click', () => linkForm(ctx, null, events, links, () => causalityBuild(ctx)));
  root.querySelectorAll('[data-edit-link]').forEach((button) => button.addEventListener('click', () => linkForm(ctx, links.find((link) => link.id === button.dataset.editLink), events, links, () => causalityBuild(ctx))));
  root.querySelectorAll('[data-archive-link]').forEach((button) => button.addEventListener('click', () => ui.confirm('Lưu trữ liên kết?', 'Thao tác này gỡ mối liên hệ khỏi sơ đồ đang học. Hai sự kiện gốc được giữ lại.', () => act(ctx, async () => { await api.archive('causalityLinks', button.dataset.archiveLink); await causalityBuild(ctx); }, 'Đã lưu trữ liên kết.'))));
}

function assignmentForm(ctx, assignment, classes, refresh) {
  const { api, ui } = ctx;
  const item = assignment || { status: 'published', points: 10, className: api.currentUser().className, dueDate: localDate(7) };
  openForm(ctx, assignment ? 'Biên tập bài tập' : 'Giao một nhiệm vụ học tập', `<div class="form-grid">
    ${field('Tên bài tập *', input(ui, 'title', item.title, 'required minlength="5" maxlength="180" placeholder="Phân tích một bước ngoặt lịch sử"'), true)}
    ${field('Đề bài & yêu cầu *', textarea(ui, 'description', item.description, 'required minlength="30" maxlength="6000" rows="6" placeholder="Nêu câu hỏi, yêu cầu lập luận và nguồn tham khảo…"'), true)}
    ${field('Lớp được giao *', input(ui, 'className', item.className, 'required readonly maxlength="30" list="assignment-classes"'))}
    ${field('Hạn nộp *', input(ui, 'dueDate', String(item.dueDate || '').slice(0, 10), 'type="date" required'))}
    ${field('Điểm tối đa (thang 10)', input(ui, 'points', 10, 'type="number" min="10" max="10" readonly required'))}
    ${field('Trạng thái', `<select name="status">${statusOptions(item.status, ['draft', 'published', 'closed'])}</select>`)}
  </div><datalist id="assignment-classes">${classes.map((name) => `<option value="${ui.escape(name)}"></option>`).join('')}</datalist><p class="manage-form-note">Bài ở trạng thái công bố sẽ xuất hiện trong không gian học sinh cùng lớp. Điểm chấm được quy đổi về thang 10 để thống kê.</p>${formActions(assignment ? 'Lưu bài tập' : 'Giao bài tập')}`, async (data) => {
    const title = String(data.get('title')).trim();
    const description = String(data.get('description')).trim();
    const className = String(data.get('className')).trim();
    if (title.length < 5 || description.length < 30 || !className) throw new Error('Hãy nhập đầy đủ tên, lớp và đề bài có nội dung.');
    const dueDate = String(data.get('dueDate'));
    if (!assignment && dueDate < localDate()) throw new Error('Hạn nộp của bài mới không thể ở trong quá khứ.');
    const payload = { title, description, className, dueDate, points: 10, status: String(data.get('status')), teacherId: api.currentUser().id };
    if (assignment) await api.update('assignments', assignment.id, payload);
    else await api.create('assignments', payload);
    ui.toast('Đã lưu bài tập.');
    await refresh();
  });
}

function openGrade(ctx, submission, assignments, users, refresh) {
  const { api, ui } = ctx;
  if (!submission) return;
  const assignment = assignments.find((item) => item.id === submission.assignmentId);
  const student = users.find((user) => user.id === submission.userId);
  openForm(ctx, `Phản hồi bài của ${student?.name || 'học sinh'}`, `<div class="manage-grading-intro"><span class="pill">${ui.escape(student?.className || 'Chưa có lớp')}</span><h3>${ui.escape(assignment?.title || 'Bài tập')}</h3><p class="muted">Nộp ngày ${ui.formatDate(submission.createdAt)}</p></div><div class="manage-submission-paper">${ui.escape(submission.content || '(Không có nội dung văn bản)').replace(/\n/g, '<br>')}</div><div class="form-grid">
    ${field('Điểm (thang 10) *', input(ui, 'score', submission.score ?? '', 'type="number" min="0" max="10" step="0.1" required placeholder="8.5"'))}
    ${field('Trạng thái', '<input value="Đã chấm · gửi phản hồi" disabled>')}
    ${field('Phản hồi cho học sinh *', textarea(ui, 'feedback', submission.feedback, 'required minlength="10" maxlength="4000" placeholder="Điểm làm tốt, điều cần bổ sung và gợi ý ôn tập…"'), true)}
  </div>${formActions('Lưu điểm & phản hồi')}`, async (data) => {
    const feedback = String(data.get('feedback')).trim();
    const score = Number(data.get('score'));
    if (!Number.isFinite(score) || score < 0 || score > 10) throw new Error('Điểm phải nằm từ 0 đến 10.');
    if (feedback.length < 10) throw new Error('Phản hồi cần ít nhất 10 ký tự để học sinh có thể cải thiện.');
    await api.update('submissions', submission.id, { score, feedback, status: 'graded' });
    ui.toast('Đã lưu điểm và thông báo cho học sinh.');
    await refresh();
  });
}

function questionForm(ctx, question, events, periods, refresh) {
  const { api, ui } = ctx;
  const item = question || { correctIndex: 0, difficulty: 'medium', options: ['', '', '', ''], periodId: periods[0]?.id || '', eventId: events[0]?.id || '' };
  openForm(ctx, question ? 'Biên tập câu hỏi ôn tập' : 'Thêm câu hỏi ôn tập', `<div class="form-grid">
    ${field('Câu hỏi *', textarea(ui, 'prompt', item.prompt, 'required minlength="10" maxlength="1000"'), true)}
    ${field('Giai đoạn', `<select name="periodId">${periodOptions(ui, periods, item.periodId)}</select>`)}
    ${field('Sự kiện liên quan', `<select name="eventId"><option value="">Không gắn sự kiện</option>${eventOptions(ui, events, item.eventId)}</select>`)}
    ${[0, 1, 2, 3].map((index) => field(`Đáp án ${'ABCD'[index]} *`, input(ui, `option${index}`, item.options?.[index], 'required maxlength="500"'))).join('')}
    ${field('Đáp án đúng', `<select name="correctIndex">${[0, 1, 2, 3].map((index) => `<option value="${index}"${selected(index, item.correctIndex)}>Đáp án ${'ABCD'[index]}</option>`).join('')}</select>`)}
    ${field('Độ khó', `<select name="difficulty">${[['easy', 'Nhận biết'], ['medium', 'Thông hiểu'], ['hard', 'Vận dụng']].map(([value, label]) => `<option value="${value}"${selected(value, item.difficulty)}>${label}</option>`).join('')}</select>`)}
    ${field('Giải thích sau khi trả lời *', textarea(ui, 'explanation', item.explanation, 'required minlength="20" maxlength="2000"'), true)}
  </div>${formActions('Lưu câu hỏi')}`, async (data) => {
    const options = [0, 1, 2, 3].map((index) => String(data.get(`option${index}`)).trim());
    if (options.some((option) => !option)) throw new Error('Bốn đáp án đều phải có nội dung.');
    if (new Set(options.map(normalize)).size !== 4) throw new Error('Các đáp án cần khác nhau.');
    const prompt = String(data.get('prompt')).trim();
    const explanation = String(data.get('explanation')).trim();
    if (prompt.length < 10 || explanation.length < 20) throw new Error('Câu hỏi và giải thích cần đủ nội dung.');
    const payload = { prompt, options, correctIndex: Number(data.get('correctIndex')), explanation, periodId: String(data.get('periodId')), eventId: String(data.get('eventId')), difficulty: String(data.get('difficulty')), status: 'published' };
    if (question) await api.update('quizQuestions', question.id, payload);
    else await api.create('quizQuestions', payload);
    ui.toast('Đã lưu câu hỏi vào ngân hàng ôn tập.');
    await refresh();
  });
}

async function assignmentManage(ctx) {
  const { api, ui, root } = ctx;
  const [allAssignments, submissions, users, allQuestions, allEvents, allPeriods] = await Promise.all([
    api.list('assignments'), api.list('submissions'), api.list('users'), api.list('quizQuestions'), api.list('events'), api.list('periods'),
  ]);
  const assignments = live(allAssignments);
  const questions = live(allQuestions);
  const events = live(allEvents);
  const periods = live(allPeriods);
  const classes = [...new Set(users.filter((user) => user.role === 'student').map((user) => user.className).filter(Boolean))];
  const pending = submissions.filter((submission) => submission.status === 'pending');
  const tab = assignmentFilters.tab;
  const filteredAssignments = assignments.filter((assignment) => (!assignmentFilters.search || normalize(`${assignment.title} ${assignment.className}`).includes(normalize(assignmentFilters.search))) && (!assignmentFilters.status || assignment.status === assignmentFilters.status));
  root.innerHTML = `<div class="manage-page">
    ${heading(ui, 'ĐÁNH GIÁ & PHẢN HỒI', 'Để mỗi lần ôn tập đều tiến bộ.', 'Giao nhiệm vụ, lắng nghe cách lập luận và phản hồi đúng lúc.', `<button class="btn btn-primary" id="assignment-create">${ui.icon('plus')} ${tab === 'questions' ? 'Thêm câu hỏi' : 'Giao bài tập'}</button>`)}
    <div class="manage-tabs" role="tablist" aria-label="Quản lý đánh giá">${[['assignments', 'Bài tập tự luận', assignments.length], ['grading', 'Chờ chấm', pending.length], ['questions', 'Ngân hàng câu hỏi', questions.length]].map(([id, label, count]) => `<button role="tab" aria-selected="${tab === id}" class="${tab === id ? 'active' : ''}" data-assignment-tab="${id}">${label}<span>${count}</span></button>`).join('')}</div>
    ${tab === 'assignments' ? `<section class="card manage-panel"><div class="toolbar manage-filter-bar"><label class="manage-search">${ui.icon('search')}<input id="assignment-search" class="search-input" aria-label="Tìm bài tập" placeholder="Tìm tên bài tập hoặc lớp…" value="${ui.escape(assignmentFilters.search)}"></label><select id="assignment-status" aria-label="Lọc trạng thái bài tập"><option value="">Tất cả trạng thái</option>${statusOptions(assignmentFilters.status, ['draft', 'published', 'closed'])}</select></div>${filteredAssignments.length ? `<div class="table-wrap"><table class="data-table"><thead><tr><th>Bài tập</th><th>Lớp</th><th>Hạn nộp</th><th>Bài nộp</th><th>Trạng thái</th><th><span class="sr-only">Thao tác</span></th></tr></thead><tbody>${filteredAssignments.map((assignment) => {
      const count = submissions.filter((submission) => submission.assignmentId === assignment.id && submission.status !== 'draft').length;
      return `<tr><td><strong>${ui.escape(assignment.title)}</strong><small>${Number(assignment.points || 10)} điểm tối đa</small></td><td><span class="pill">${ui.escape(assignment.className)}</span></td><td>${ui.formatDate(assignment.dueDate)}</td><td>${count} bài</td><td>${ui.badge(assignment.status || 'published')}</td><td><div class="manage-row-actions"><button class="btn btn-icon" data-edit-assignment="${ui.escape(assignment.id)}" aria-label="Sửa ${ui.escape(assignment.title)}">${ui.icon('edit')}</button><button class="btn btn-icon" data-view-submissions="${ui.escape(assignment.id)}" aria-label="Xem bài nộp ${ui.escape(assignment.title)}">${ui.icon('eye')}</button><button class="btn btn-icon" data-archive-assignment="${ui.escape(assignment.id)}" aria-label="Lưu trữ ${ui.escape(assignment.title)}">${ui.icon('archive')}</button></div></td></tr>`;
    }).join('')}</tbody></table></div>` : ui.empty('Chưa có bài tập phù hợp', 'Thêm một nhiệm vụ hoặc thay đổi điều kiện tìm kiếm.')}</section>` : ''}
    ${tab === 'grading' ? `<section class="card manage-panel"><div class="section-heading"><h2>Bài nộp cần phản hồi</h2><span class="pill">${pending.length} bài</span></div>${pending.length ? `<div class="manage-review-list">${pending.map((submission) => {
      const student = users.find((user) => user.id === submission.userId);
      const assignment = assignments.find((item) => item.id === submission.assignmentId);
      return `<article class="manage-review-row"><span class="avatar">${ui.escape((student?.name || 'HS').split(' ').slice(-1)[0].slice(0, 2).toUpperCase())}</span><div><strong>${ui.escape(student?.name || 'Học sinh')}</strong><p>${ui.escape(assignment?.title || 'Bài tập đã lưu trữ')}</p><small>${ui.escape(student?.className || '')} · ${ui.formatDate(submission.createdAt)} · ${String(submission.content || '').length} ký tự</small></div><button class="btn btn-primary" data-grade="${ui.escape(submission.id)}">Chấm & phản hồi</button></article>`;
    }).join('')}</div>` : ui.empty('Một khoảng nghỉ xứng đáng', 'Không còn bài nộp đang chờ chấm. Hãy quay lại sau khi học sinh hoàn thành bài.')}</section>` : ''}
    ${tab === 'questions' ? `<section class="card manage-panel"><div class="section-heading"><div><h2>Quiz có lời giải</h2><p class="muted">Học sinh nhận giải thích ngay sau mỗi câu trả lời.</p></div><span class="pill">${questions.length} câu hỏi</span></div>${questions.length ? `<div class="manage-question-list">${questions.map((question, index) => `<article class="manage-question-item"><div class="manage-question-number">${String(index + 1).padStart(2, '0')}</div><div><h3>${ui.escape(question.prompt)}</h3><p class="muted">${ui.escape(question.explanation)}</p><div class="manage-question-options">${(question.options || []).map((option, optionIndex) => `<span class="${optionIndex === Number(question.correctIndex) ? 'correct' : ''}">${'ABCD'[optionIndex]}. ${ui.escape(option)}${optionIndex === Number(question.correctIndex) ? ` ${ui.icon('check', 14)}` : ''}</span>`).join('')}</div></div><div class="manage-row-actions"><button class="btn btn-icon" data-edit-question="${ui.escape(question.id)}" aria-label="Sửa câu ${index + 1}">${ui.icon('edit')}</button><button class="btn btn-icon" data-archive-question="${ui.escape(question.id)}" aria-label="Lưu trữ câu ${index + 1}">${ui.icon('archive')}</button></div></article>`).join('')}</div>` : ui.empty('Ngân hàng câu hỏi còn trống', 'Thêm câu hỏi với bốn lựa chọn và một lời giải có bối cảnh.')}</section>` : ''}
  </div>`;
  root.querySelectorAll('[data-assignment-tab]').forEach((button) => button.addEventListener('click', () => { assignmentFilters.tab = button.dataset.assignmentTab; assignmentManage(ctx); }));
  root.querySelector('#assignment-create').addEventListener('click', () => tab === 'questions' ? questionForm(ctx, null, events, periods, () => assignmentManage(ctx)) : assignmentForm(ctx, null, classes, () => assignmentManage(ctx)));
  root.querySelector('#assignment-search')?.addEventListener('change', (event) => { assignmentFilters.search = event.target.value; assignmentManage(ctx); });
  root.querySelector('#assignment-status')?.addEventListener('change', (event) => { assignmentFilters.status = event.target.value; assignmentManage(ctx); });
  root.querySelectorAll('[data-edit-assignment]').forEach((button) => button.addEventListener('click', () => assignmentForm(ctx, assignments.find((assignment) => assignment.id === button.dataset.editAssignment), classes, () => assignmentManage(ctx))));
  root.querySelectorAll('[data-archive-assignment]').forEach((button) => button.addEventListener('click', () => ui.confirm('Lưu trữ bài tập?', 'Bài nộp và phản hồi được giữ nguyên trong dữ liệu. Bài tập sẽ ẩn khỏi danh sách giao mới.', () => act(ctx, async () => { await api.archive('assignments', button.dataset.archiveAssignment); await assignmentManage(ctx); }, 'Đã lưu trữ bài tập.'))));
  root.querySelectorAll('[data-grade]').forEach((button) => button.addEventListener('click', () => openGrade(ctx, submissions.find((submission) => submission.id === button.dataset.grade), assignments, users, () => assignmentManage(ctx))));
  root.querySelectorAll('[data-edit-question]').forEach((button) => button.addEventListener('click', () => questionForm(ctx, questions.find((question) => question.id === button.dataset.editQuestion), events, periods, () => assignmentManage(ctx))));
  root.querySelectorAll('[data-archive-question]').forEach((button) => button.addEventListener('click', () => ui.confirm('Lưu trữ câu hỏi?', 'Câu hỏi được ẩn khỏi các lượt quiz mới. Kết quả ôn tập trước đây vẫn được giữ lại.', () => act(ctx, async () => { await api.archive('quizQuestions', button.dataset.archiveQuestion); await assignmentManage(ctx); }, 'Đã lưu trữ câu hỏi.'))));
  root.querySelectorAll('[data-view-submissions]').forEach((button) => button.addEventListener('click', () => {
    const assignment = assignments.find((item) => item.id === button.dataset.viewSubmissions);
    const records = submissions.filter((submission) => submission.assignmentId === assignment.id);
    ui.modal(`Bài nộp · ${assignment.title}`, records.length ? `<div class="manage-review-list">${records.map((submission) => {
      const student = users.find((user) => user.id === submission.userId);
      return `<article class="manage-submission-summary"><div><strong>${ui.escape(student?.name || 'Học sinh')}</strong><p class="muted">${ui.escape(student?.className || '')} · ${ui.formatDate(submission.createdAt)}</p></div>${ui.badge(submission.status)}<p>${ui.escape(submission.content || 'Bản nháp chưa có nội dung').slice(0, 250)}</p>${submission.status === 'graded' ? `<strong>${submission.score}/10</strong><p>${ui.escape(submission.feedback)}</p>` : ''}<button class="btn btn-secondary" data-dialog-grade="${ui.escape(submission.id)}"${submission.status === 'draft' ? ' disabled' : ''}>${submission.status === 'graded' ? 'Sửa phản hồi' : 'Chấm bài'}</button></article>`;
    }).join('')}</div>` : ui.empty('Chưa có bài nộp', 'Học sinh cùng lớp sẽ nhìn thấy nhiệm vụ khi bài được công bố.'), (dialog) => {
      dialog.querySelectorAll('[data-dialog-grade]').forEach((control) => control.addEventListener('click', () => {
        const submission = submissions.find((item) => item.id === control.dataset.dialogGrade);
        ui.closeModal();
        openGrade(ctx, submission, assignments, users, () => assignmentManage(ctx));
      }));
    });
  }));
}

export async function renderTeacher(page, ctx) {
  switch (page.replace(/\.html$/, '')) {
    case 'teacher-dashboard':
      return dashboard(ctx);
    case 'teacher-event-manage':
      return eventManage(ctx);
    case 'teacher-timeline-build':
      return timelineBuild(ctx);
    case 'teacher-causality-build':
      return causalityBuild(ctx);
    case 'teacher-assignment':
      return assignmentManage(ctx);
    default:
      ctx.root.innerHTML = ctx.ui.empty('Không tìm thấy không gian giáo viên', 'Chọn một chức năng từ thanh điều hướng.');
  }
}
