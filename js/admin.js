const userFilters = { search: '', role: '', status: '', className: '' };
const configKey = 'timeline-demo-admin-config-v1';

function live(items) {
  return items.filter((item) => item.status !== 'archived');
}

function normalize(value) {
  return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
}

function selected(a, b) {
  return String(a) === String(b) ? ' selected' : '';
}

function roleName(role) {
  return { student: 'Học sinh', teacher: 'Giáo viên', admin: 'Quản trị viên' }[role] || role;
}

function header(title, description, actions = '') {
  return `<header class="page-heading"><div><p class="eyebrow">QUẢN TRỊ HỆ THỐNG</p><h1>${title}</h1><p class="muted">${description}</p></div><div class="manage-actions">${actions}</div></header>`;
}

function field(label, control, full = false) {
  return `<label class="form-field${full ? ' form-field-wide' : ''}"><span>${label}</span>${control}</label>`;
}

function input(ui, name, value = '', attributes = '') {
  return `<input name="${name}" value="${ui.escape(value)}" ${attributes}>`;
}

function textarea(ui, name, value = '', attributes = '') {
  return `<textarea name="${name}" rows="4" ${attributes}>${ui.escape(value)}</textarea>`;
}

function actions(label = 'Lưu thay đổi') {
  return `<p class="form-error" role="alert" hidden></p><div class="manage-form-actions"><button type="button" class="btn btn-secondary" data-cancel>Hủy</button><button type="submit" class="btn btn-primary">${label}</button></div>`;
}

function openForm(ctx, title, body, save) {
  const { ui } = ctx;
  ui.modal(title, `<form class="manage-form">${body}</form>`, (dialog) => {
    const form = dialog.querySelector('form');
    const error = form.querySelector('.form-error');
    form.querySelector('[data-cancel]').addEventListener('click', () => ui.closeModal());
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (!form.reportValidity() || form.dataset.busy === 'true') return;
      const button = form.querySelector('[type="submit"]');
      const oldText = button.textContent;
      form.dataset.busy = 'true';
      button.disabled = true;
      button.textContent = 'Đang lưu…';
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
        button.disabled = false;
        button.textContent = oldText;
      }
    });
  });
}

async function act(ctx, job, message) {
  try {
    await job();
    if (message) ctx.ui.toast(message);
  } catch (error) {
    ctx.ui.toast(error.message || 'Thao tác chưa thành công.', 'error');
  }
}

function stat(ui, icon, label, value, note) {
  return `<article class="stat-card"><div class="manage-stat-icon">${ui.icon(icon)}</div><p class="muted">${label}</p><strong>${value}</strong><small>${note}</small></article>`;
}

async function exportDatabase(ctx) {
  return act(ctx, async () => {
    const data = await ctx.api.exportData();
    const json = typeof data === 'string' ? data : JSON.stringify(data, null, 2);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const href = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = href;
    anchor.download = `timeline-demo-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(href), 1000);
  }, 'Đã xuất dữ liệu demo thành tệp JSON.');
}

async function dashboard(ctx) {
  const { api, ui, root, navigate } = ctx;
  const [allUsers, allEvents, allPeriods, allTimelines, submissions, quizResults] = await Promise.all([
    api.list('users'), api.list('events'), api.list('periods'), api.list('timelines'), api.list('submissions'), api.list('quizResults'),
  ]);
  const users = live(allUsers);
  const events = live(allEvents);
  const periods = live(allPeriods);
  const timelines = live(allTimelines);
  const active = users.filter((user) => user.status !== 'disabled');
  const roleCounts = ['student', 'teacher', 'admin'].map((role) => ({ role, count: users.filter((user) => user.role === role).length }));
  const totalRoles = Math.max(1, users.length);
  const colors = ['#9a3c3a', '#bd8c52', '#4e6c61'];
  let currentAngle = -90;
  const segments = roleCounts.map((item, index) => {
    const angle = (item.count / totalRoles) * 360;
    const start = currentAngle;
    const end = start + angle;
    currentAngle = end;
    const startX = 100 + 71 * Math.cos(start * Math.PI / 180);
    const startY = 100 + 71 * Math.sin(start * Math.PI / 180);
    const endX = 100 + 71 * Math.cos(end * Math.PI / 180);
    const endY = 100 + 71 * Math.sin(end * Math.PI / 180);
    if (!item.count) return '';
    if (angle >= 359.99) return `<circle cx="100" cy="100" r="71" fill="none" stroke="${colors[index]}" stroke-width="22"/>`;
    return `<path d="M${startX} ${startY} A71 71 0 ${angle > 180 ? 1 : 0} 1 ${endX} ${endY}" fill="none" stroke="${colors[index]}" stroke-width="22"/>`;
  }).join('');
  const activity = [
    ...allUsers.map((user) => ({ type: 'Tài khoản', title: user.name, detail: `${roleName(user.role)} · ${user.className || 'Toàn hệ thống'}`, timestamp: user.updatedAt || user.createdAt, icon: 'users' })),
    ...allEvents.map((event) => ({ type: 'Học liệu', title: event.name, detail: `Sự kiện năm ${event.year}`, timestamp: event.updatedAt || event.createdAt, icon: 'book' })),
    ...submissions.map((submission) => ({ type: 'Bài nộp', title: submission.status === 'graded' ? 'Bài tự luận đã nhận phản hồi' : 'Học sinh đã lưu bài tự luận', detail: `${ui.escape(submission.status === 'graded' ? `${submission.score}/10` : 'Chờ phản hồi')}`, timestamp: submission.updatedAt || submission.createdAt, icon: 'clipboard' })),
  ].filter((item) => item.timestamp).sort((a, b) => String(b.timestamp).localeCompare(String(a.timestamp))).slice(0, 6);
  const periodStats = periods.map((period) => ({ period, count: events.filter((event) => event.periodId === period.id).length }));
  const maxEvents = Math.max(1, ...periodStats.map((item) => item.count));
  root.innerHTML = `<div class="manage-page">
    ${header('Một góc nhìn toàn cảnh.', 'Theo dõi học liệu, người dùng và hoạt động của TimeLine.', `<button class="btn btn-secondary" id="admin-export">${ui.icon('download')} Xuất dữ liệu</button><button class="btn btn-primary" data-admin-go="admin-user-management">${ui.icon('users')} Quản lý người dùng</button>`)}
    <section class="grid-4 manage-stats" aria-label="Số liệu hệ thống">
      ${stat(ui, 'users', 'Tài khoản', users.length, `${active.length} đang hoạt động`)}
      ${stat(ui, 'book', 'Sự kiện lịch sử', events.length, `${periods.length} giai đoạn`)}
      ${stat(ui, 'timeline', 'Trục thời gian', timelines.length, `${timelines.filter((timeline) => timeline.status === 'published').length} đã công bố`)}
      ${stat(ui, 'award', 'Lượt ôn tập', quizResults.length, `${submissions.length} bài tự luận được lưu`)}
    </section>
    <div class="manage-dashboard-grid">
      <section class="card manage-panel"><div class="section-heading"><div><p class="eyebrow">NỘI DUNG ĐƯỢC PHÂN BỔ RA SAO?</p><h2>Thư viện theo giai đoạn</h2></div><button class="btn btn-icon" data-admin-go="admin-config" aria-label="Quản lý giai đoạn">${ui.icon('arrow-right')}</button></div>${periodStats.length ? `<div class="manage-period-bars">${periodStats.map(({ period, count }) => `<div><div><span>${ui.escape(period.name)}</span><strong>${count}</strong></div><div class="manage-progress-track"><span style="width:${(count / maxEvents) * 100}%;background:${/^#[0-9a-f]{3,8}$/i.test(period.color || '') ? period.color : '#9a3c3a'}"></span></div><small>${period.startYear}–${period.endYear}</small></div>`).join('')}</div>` : ui.empty('Chưa có giai đoạn', 'Thêm các giai đoạn để tổ chức nội dung học tập.')}</section>
      <section class="card manage-panel"><p class="eyebrow">CỘNG ĐỒNG HỌC TẬP</p><h2>Người dùng theo vai trò</h2><div class="manage-role-chart"><svg viewBox="0 0 200 200" role="img" aria-label="Phân bố người dùng: ${roleCounts.map((item) => `${roleName(item.role)} ${item.count}`).join(', ')}"><circle cx="100" cy="100" r="71" fill="none" stroke="#eee6d9" stroke-width="22"/>${segments}<text x="100" y="99" text-anchor="middle" class="manage-donut-total">${users.length}</text><text x="100" y="120" text-anchor="middle" class="manage-donut-caption">tài khoản</text></svg></div><div class="manage-role-legend">${roleCounts.map((item, index) => `<div><span class="manage-dot" style="background:${colors[index]}"></span><span>${roleName(item.role)}</span><strong>${item.count}</strong></div>`).join('')}</div></section>
    </div>
    <section class="card manage-panel"><div class="section-heading"><div><p class="eyebrow">DẤU VẾT TRONG DỮ LIỆU DEMO</p><h2>Cập nhật gần đây</h2></div><span class="pill">Theo thời gian cập nhật</span></div>${activity.length ? `<div class="manage-activity-list">${activity.map((item) => `<article><span class="manage-activity-icon">${ui.icon(item.icon)}</span><div><strong>${ui.escape(item.title)}</strong><p>${ui.escape(item.type)} · ${ui.escape(item.detail)}</p></div><time>${ui.formatDate(item.timestamp)}</time></article>`).join('')}</div>` : ui.empty('Chưa có hoạt động', 'Các bản ghi có thời gian cập nhật sẽ xuất hiện ở đây.')}</section>
    <div class="manage-disclosure">${ui.icon('shield')} Đây là bảng điều khiển mô phỏng bằng LocalStorage, không phải hệ thống xác thực hay giám sát máy chủ thật.</div>
  </div>`;
  root.querySelector('#admin-export').addEventListener('click', () => exportDatabase(ctx));
  root.querySelectorAll('[data-admin-go]').forEach((button) => button.addEventListener('click', () => navigate(button.dataset.adminGo)));
}

function userForm(ctx, user, users, refresh) {
  const { api, ui } = ctx;
  const item = user || { role: 'student', status: 'active', className: '', avgScore: 0 };
  const currentUser = api.currentUser();
  const isCurrent = user?.id === currentUser?.id;
  openForm(ctx, user ? 'Biên tập tài khoản demo' : 'Thêm thành viên mới', `<div class="manage-info-strip small">${ui.icon('info')} Tài khoản demo dùng để mô phỏng vai trò, không tạo tài khoản thật trên hệ thống của trường.</div><div class="form-grid">
    ${field('Họ và tên *', input(ui, 'name', item.name, 'required minlength="2" maxlength="100" autocomplete="off"'), true)}
    ${field('Email *', input(ui, 'email', item.email, 'type="email" required maxlength="180" autocomplete="off"'), true)}
    ${field('Vai trò *', `<select name="role"${isCurrent ? ' disabled' : ''}>${['student', 'teacher', 'admin'].map((role) => `<option value="${role}"${selected(role, item.role)}>${roleName(role)}</option>`).join('')}</select>${isCurrent ? `<input type="hidden" name="role" value="${ui.escape(item.role)}">` : ''}`)}
    ${field('Lớp', input(ui, 'className', item.className, 'maxlength="30" placeholder="Ví dụ: 11A1"'))}
    ${field('Trạng thái', `<select name="status"${isCurrent ? ' disabled' : ''}><option value="active"${selected('active', item.status)}>Đang hoạt động</option><option value="disabled"${selected('disabled', item.status)}>Vô hiệu hóa</option></select>${isCurrent ? '<input type="hidden" name="status" value="active">' : ''}`)}
    <p class="manage-form-note">${isCurrent ? 'Bạn đang chỉnh sửa chính tài khoản quản trị hiện tại. Vai trò và trạng thái được bảo vệ để tránh mất quyền truy cập demo.' : 'Học sinh cần có lớp để nhìn thấy bài tập được giao. Giáo viên có thể nhập lớp phụ trách.'}</p>
  </div>${actions(user ? 'Lưu tài khoản' : 'Tạo tài khoản demo')}`, async (data) => {
    const name = String(data.get('name')).trim();
    const email = String(data.get('email')).trim().toLowerCase();
    const role = String(data.get('role'));
    const status = String(data.get('status'));
    const className = String(data.get('className')).trim();
    if (name.length < 2) throw new Error('Họ tên cần ít nhất hai ký tự thực.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Địa chỉ email không hợp lệ.');
    if (users.some((existing) => existing.id !== user?.id && String(existing.email).toLowerCase() === email)) throw new Error('Email này đã được dùng bởi một tài khoản khác.');
    if (!['student', 'teacher', 'admin'].includes(role)) throw new Error('Vai trò không hợp lệ.');
    if (role === 'student' && !className) throw new Error('Hãy nhập lớp cho tài khoản học sinh.');
    const activeAdmins = users.filter((existing) => existing.role === 'admin' && !['disabled', 'archived'].includes(existing.status));
    if (user?.role === 'admin' && (role !== 'admin' || status !== 'active') && activeAdmins.length <= 1) throw new Error('Cần giữ ít nhất một quản trị viên đang hoạt động.');
    const payload = { name, email, role, status, className, avgScore: item.avgScore || 0 };
    if (user) await api.update('users', user.id, payload);
    else await api.create('users', payload);
    ui.toast('Đã lưu tài khoản demo.');
    await refresh();
  });
}

async function userManage(ctx) {
  const { api, ui, root } = ctx;
  const allUsers = await api.list('users');
  const users = live(allUsers);
  const currentUser = api.currentUser();
  const classes = [...new Set(users.map((user) => user.className).filter(Boolean))].sort();
  const filtered = users.filter((user) =>
    (!userFilters.search || normalize(`${user.name} ${user.email}`).includes(normalize(userFilters.search))) &&
    (!userFilters.role || user.role === userFilters.role) &&
    (!userFilters.status || (user.status || 'active') === userFilters.status) &&
    (!userFilters.className || user.className === userFilters.className),
  );
  root.innerHTML = `<div class="manage-page">
    ${header('Những người cùng học lịch sử.', 'Quản lý vai trò, lớp học và trạng thái truy cập trong bản demo.', `<button class="btn btn-primary" id="new-user">${ui.icon('plus')} Thêm tài khoản</button>`)}
    <section class="grid-3 manage-user-summary">${['student', 'teacher', 'admin'].map((role) => `<article class="card"><span class="manage-stat-icon">${ui.icon(role === 'student' ? 'graduation' : role === 'teacher' ? 'book' : 'shield')}</span><div><strong>${users.filter((user) => user.role === role).length}</strong><p>${roleName(role)}</p></div></article>`).join('')}</section>
    <section class="card manage-panel"><div class="toolbar manage-filter-bar">
      <label class="manage-search">${ui.icon('search')}<input id="user-search" class="search-input" aria-label="Tìm tài khoản" placeholder="Tìm họ tên hoặc email…" value="${ui.escape(userFilters.search)}"></label>
      <select id="user-role" aria-label="Lọc vai trò"><option value="">Tất cả vai trò</option>${['student', 'teacher', 'admin'].map((role) => `<option value="${role}"${selected(role, userFilters.role)}>${roleName(role)}</option>`).join('')}</select>
      <select id="user-class" aria-label="Lọc lớp"><option value="">Tất cả lớp</option>${classes.map((name) => `<option${selected(name, userFilters.className)}>${ui.escape(name)}</option>`).join('')}</select>
      <select id="user-status" aria-label="Lọc trạng thái"><option value="">Mọi trạng thái</option><option value="active"${selected('active', userFilters.status)}>Đang hoạt động</option><option value="disabled"${selected('disabled', userFilters.status)}>Vô hiệu hóa</option></select>
    </div><div class="manage-table-caption"><span>${filtered.length} tài khoản phù hợp</span><span>Thông tin minh họa, không phải người học thật</span></div>
    ${filtered.length ? `<div class="table-wrap"><table class="data-table"><thead><tr><th>Thành viên</th><th>Vai trò</th><th>Lớp</th><th>Trạng thái</th><th><span class="sr-only">Thao tác</span></th></tr></thead><tbody>${filtered.map((user) => `<tr><td><div class="manage-user-cell"><span class="avatar">${ui.escape((user.name || 'TL').split(' ').slice(-1)[0].slice(0, 2).toUpperCase())}</span><div><strong>${ui.escape(user.name)}${user.id === currentUser?.id ? '<span class="manage-you">Bạn</span>' : ''}</strong><small>${ui.escape(user.email)}</small></div></div></td><td><span class="manage-role-tag ${user.role}">${roleName(user.role)}</span></td><td>${ui.escape(user.className || '—')}</td><td>${ui.badge(user.status || 'active')}</td><td><div class="manage-row-actions"><button class="btn btn-icon" data-user-edit="${ui.escape(user.id)}" aria-label="Sửa ${ui.escape(user.name)}">${ui.icon('edit')}</button><button class="btn btn-icon" data-user-toggle="${ui.escape(user.id)}" aria-label="${user.status === 'disabled' ? 'Kích hoạt' : 'Vô hiệu hóa'} ${ui.escape(user.name)}"${user.id === currentUser?.id ? ' disabled title="Không thể vô hiệu hóa tài khoản hiện tại"' : ''}>${ui.icon(user.status === 'disabled' ? 'check' : 'lock')}</button><button class="btn btn-icon" data-user-archive="${ui.escape(user.id)}" aria-label="Lưu trữ ${ui.escape(user.name)}"${user.id === currentUser?.id ? ' disabled' : ''}>${ui.icon('archive')}</button></div></td></tr>`).join('')}</tbody></table></div>` : ui.empty('Không tìm thấy thành viên', 'Thay đổi bộ lọc hoặc thêm tài khoản demo mới.', '<button class="btn btn-secondary" id="reset-user-filters">Bỏ bộ lọc</button>')}
    </section><div class="manage-disclosure">${ui.icon('info')} Vô hiệu hóa là trạng thái mô phỏng trong dữ liệu. Bản frontend không thay thế phân quyền và xác thực ở máy chủ.</div>
  </div>`;
  root.querySelector('#new-user').addEventListener('click', () => userForm(ctx, null, users, () => userManage(ctx)));
  let timer;
  root.querySelector('#user-search').addEventListener('input', (event) => {
    const search = event.target;
    clearTimeout(timer);
    timer = setTimeout(async () => {
      userFilters.search = search.value;
      const position = search.selectionStart;
      await userManage(ctx);
      const next = root.querySelector('#user-search');
      next.focus();
      next.setSelectionRange(position, position);
    }, 240);
  });
  [['#user-role', 'role'], ['#user-class', 'className'], ['#user-status', 'status']].forEach(([selector, key]) => root.querySelector(selector).addEventListener('change', (event) => { userFilters[key] = event.target.value; userManage(ctx); }));
  root.querySelector('#reset-user-filters')?.addEventListener('click', () => { Object.assign(userFilters, { search: '', role: '', className: '', status: '' }); userManage(ctx); });
  root.querySelectorAll('[data-user-edit]').forEach((button) => button.addEventListener('click', () => userForm(ctx, users.find((user) => user.id === button.dataset.userEdit), users, () => userManage(ctx))));
  root.querySelectorAll('[data-user-toggle]').forEach((button) => button.addEventListener('click', () => {
    const user = users.find((item) => item.id === button.dataset.userToggle);
    const status = user.status === 'disabled' ? 'active' : 'disabled';
    if (user.id === currentUser?.id) return;
    const admins = users.filter((item) => item.role === 'admin' && item.status !== 'disabled');
    if (user.role === 'admin' && status === 'disabled' && admins.length <= 1) return ui.toast('Cần giữ ít nhất một quản trị viên hoạt động.', 'error');
    ui.confirm(status === 'active' ? 'Kích hoạt tài khoản?' : 'Vô hiệu hóa tài khoản?', `Cập nhật trạng thái của “${user.name}” trong dữ liệu demo. Các bài nộp cũ vẫn được giữ lại.`, () => act(ctx, async () => { await api.update('users', user.id, { status }); await userManage(ctx); }, 'Đã cập nhật trạng thái tài khoản.'));
  }));
  root.querySelectorAll('[data-user-archive]').forEach((button) => button.addEventListener('click', () => {
    const user = users.find((item) => item.id === button.dataset.userArchive);
    if (user.id === currentUser?.id) return;
    const admins = users.filter((item) => item.role === 'admin' && item.status !== 'disabled');
    if (user.role === 'admin' && admins.length <= 1) return ui.toast('Không thể lưu trữ quản trị viên hoạt động cuối cùng.', 'error');
    ui.confirm('Lưu trữ thành viên?', `“${user.name}” được ẩn khỏi danh sách đang hoạt động. Dữ liệu học tập trước đây vẫn được bảo toàn.`, () => act(ctx, async () => { await api.archive('users', user.id); await userManage(ctx); }, 'Đã lưu trữ tài khoản.'));
  }));
}

function readSettings() {
  const defaults = { schoolName: 'TimeLine Learning Studio', defaultClass: '11A1', feedbackDays: 3, quizLength: 10, allowLate: true, sourceReminder: true };
  try {
    return { ...defaults, ...JSON.parse(localStorage.getItem(configKey) || '{}') };
  } catch {
    return defaults;
  }
}

function periodForm(ctx, period, periods, refresh) {
  const { api, ui } = ctx;
  const item = period || { color: '#9a3c3a', grade: '11', status: 'active' };
  openForm(ctx, period ? 'Biên tập giai đoạn lịch sử' : 'Mở một chương lịch sử mới', `<div class="form-grid">
    ${field('Tên giai đoạn *', input(ui, 'name', item.name, 'required minlength="5" maxlength="180" placeholder="Việt Nam trong một thời kỳ lịch sử"'), true)}
    ${field('Năm bắt đầu *', input(ui, 'startYear', item.startYear, 'required type="number" min="-3000" max="2100"'))}
    ${field('Năm kết thúc *', input(ui, 'endYear', item.endYear, 'required type="number" min="-3000" max="2100"'))}
    ${field('Khối lớp gợi ý', `<select name="grade">${['10', '11', '12', 'Liên khối'].map((grade) => `<option${selected(grade, item.grade)}>${grade}</option>`).join('')}</select>`)}
    ${field('Màu nhận diện', input(ui, 'color', item.color || '#9a3c3a', 'type="color"'))}
    ${field('Giới thiệu giai đoạn *', textarea(ui, 'description', item.description, 'required minlength="20" maxlength="2000" placeholder="Những chuyển biến và câu hỏi lớn của giai đoạn…"'), true)}
  </div><p class="manage-form-note">Các giai đoạn có thể giao nhau khi đề cập các khu vực khác nhau. Năm sự kiện mới phải nằm trong giới hạn giai đoạn đã chọn.</p>${actions(period ? 'Lưu giai đoạn' : 'Tạo giai đoạn')}`, async (data) => {
    const name = String(data.get('name')).trim();
    const startYear = Number(data.get('startYear'));
    const endYear = Number(data.get('endYear'));
    const description = String(data.get('description')).trim();
    if (name.length < 5 || description.length < 20) throw new Error('Hãy nhập tên và mô tả có nội dung đầy đủ.');
    if (!Number.isInteger(startYear) || !Number.isInteger(endYear) || startYear > endYear) throw new Error('Năm bắt đầu phải nhỏ hơn hoặc bằng năm kết thúc.');
    if (periods.some((existing) => existing.id !== period?.id && normalize(existing.name) === normalize(name))) throw new Error('Đã có giai đoạn cùng tên. Hãy dùng tên khác.');
    if (period) {
      const events = await api.list('events');
      const outside = events.filter((event) => event.periodId === period.id && event.status !== 'archived' && (event.year < startYear || event.year > endYear));
      if (outside.length) throw new Error(`${outside.length} sự kiện đang nằm ngoài khoảng năm mới. Hãy điều chỉnh sự kiện trước khi thu hẹp giai đoạn.`);
    }
    const payload = { name, startYear, endYear, description, grade: String(data.get('grade')), color: String(data.get('color')), status: period?.status || 'active', image: period?.image || './assets/heritage.svg' };
    if (period) await api.update('periods', period.id, payload);
    else await api.create('periods', payload);
    ui.toast('Đã lưu giai đoạn lịch sử.');
    await refresh();
  });
}

async function config(ctx) {
  const { api, ui, root } = ctx;
  const [allPeriods, allEvents] = await Promise.all([api.list('periods'), api.list('events')]);
  const periods = live(allPeriods).sort((a, b) => a.startYear - b.startYear);
  const events = live(allEvents);
  const settings = readSettings();
  root.innerHTML = `<div class="manage-page">
    ${header('Sắp xếp những chương lịch sử.', 'Tổ chức giai đoạn, thiết lập cách dạy và quản lý dữ liệu demo.', `<button class="btn btn-primary" id="add-period">${ui.icon('plus')} Thêm giai đoạn</button>`)}
    <section class="card manage-panel"><div class="section-heading"><div><p class="eyebrow">CẤU TRÚC NỘI DUNG</p><h2>Giai đoạn & chủ đề</h2></div><span class="pill">${periods.length} giai đoạn</span></div>${periods.length ? `<div class="table-wrap"><table class="data-table"><thead><tr><th>Giai đoạn</th><th>Khoảng năm</th><th>Khối lớp</th><th>Sự kiện</th><th><span class="sr-only">Thao tác</span></th></tr></thead><tbody>${periods.map((period) => `<tr><td><div class="manage-period-cell"><span class="manage-period-color" style="background:${/^#[0-9a-f]{3,8}$/i.test(period.color || '') ? period.color : '#9a3c3a'}"></span><div><strong>${ui.escape(period.name)}</strong><small>${ui.escape(period.description || '').slice(0, 105)}${String(period.description || '').length > 105 ? '…' : ''}</small></div></div></td><td><span class="manage-year">${period.startYear}–${period.endYear}</span></td><td>${ui.escape(period.grade || 'Liên khối')}</td><td>${events.filter((event) => event.periodId === period.id).length}</td><td><div class="manage-row-actions"><button class="btn btn-icon" data-period-edit="${ui.escape(period.id)}" aria-label="Sửa ${ui.escape(period.name)}">${ui.icon('edit')}</button><button class="btn btn-icon" data-period-archive="${ui.escape(period.id)}" aria-label="Lưu trữ ${ui.escape(period.name)}">${ui.icon('archive')}</button></div></td></tr>`).join('')}</tbody></table></div>` : ui.empty('Chưa có giai đoạn đang hoạt động', 'Thêm giai đoạn đầu tiên để giáo viên phân loại sự kiện.')}</section>
    <div class="manage-config-grid">
      <section class="card manage-panel"><p class="eyebrow">THIẾT LẬP HỌC TẬP</p><h2>Quy ước của bản demo</h2><p class="muted">Thiết lập được lưu ở trình duyệt để ghi lại phương án tổ chức dạy học. Các giá trị này chưa thay đổi quy tắc chấm hay bộ đếm quiz.</p><form id="admin-settings" class="manage-form"><div class="form-grid">
        ${field('Tên không gian học tập', input(ui, 'schoolName', settings.schoolName, 'required minlength="3" maxlength="100"'), true)}
        ${field('Lớp mặc định gợi ý', input(ui, 'defaultClass', settings.defaultClass, 'required maxlength="30"'))}
        ${field('Mục tiêu phản hồi trong (ngày)', input(ui, 'feedbackDays', settings.feedbackDays, 'type="number" min="1" max="30" required'))}
        ${field('Độ dài quiz mong muốn (câu)', input(ui, 'quizLength', settings.quizLength, 'type="number" min="3" max="30" required'))}
      </div><label class="manage-setting-toggle"><div><strong>Cho phép nộp muộn</strong><p>Ghi nhận mong muốn cho phép học sinh tiếp tục hoàn thiện bài.</p></div><input type="checkbox" name="allowLate"${settings.allowLate ? ' checked' : ''}></label><label class="manage-setting-toggle"><div><strong>Nhắc kiểm chứng nguồn</strong><p>Ghi nhớ yêu cầu kiểm tra tư liệu trước khi công bố học liệu.</p></div><input type="checkbox" name="sourceReminder"${settings.sourceReminder ? ' checked' : ''}></label><p class="form-error" role="alert" hidden></p><div class="manage-form-actions"><button class="btn btn-primary" type="submit">${ui.icon('check')} Lưu quy ước</button></div></form></section>
      <div class="stack"><section class="card manage-panel"><span class="manage-stat-icon">${ui.icon('database', 24)}</span><h2>Dữ liệu của bạn, trong tầm tay.</h2><p class="muted">Xuất bản sao trước khi thử nghiệm. Nhập lại một tệp JSON đã xuất để khôi phục các thay đổi trên trình duyệt này.</p><div class="manage-data-actions"><button class="btn btn-secondary" id="config-export">${ui.icon('download')} Xuất JSON</button><button class="btn btn-secondary" id="config-import">${ui.icon('upload')} Nhập JSON</button><input id="config-import-file" type="file" accept="application/json,.json" hidden></div><p class="manage-form-note">Chỉ nhập tệp bạn tin cậy, tối đa 5 MB. Việc nhập thay thế dữ liệu demo hiện tại; không gửi tệp đến máy chủ.</p><p id="import-status" class="manage-import-status" role="status"></p></section><section class="card manage-panel manage-reset-card"><h3>Bắt đầu lại buổi trình diễn</h3><p>Khôi phục bộ dữ liệu mẫu để mọi vai trò cùng trở về trạng thái ban đầu. Hãy xuất JSON nếu muốn giữ thay đổi hiện tại.</p><button class="btn btn-secondary" id="config-reset">${ui.icon('refresh')} Khôi phục dữ liệu mẫu</button></section></div>
    </div>
    <div class="manage-disclosure">${ui.icon('shield')} Bản public chỉ phục vụ trình diễn. Không có thao tác nộp bài lên LMS, gửi email hay tạo tài khoản thật.</div>
  </div>`;
  root.querySelector('#add-period').addEventListener('click', () => periodForm(ctx, null, periods, () => config(ctx)));
  root.querySelectorAll('[data-period-edit]').forEach((button) => button.addEventListener('click', () => periodForm(ctx, periods.find((period) => period.id === button.dataset.periodEdit), periods, () => config(ctx))));
  root.querySelectorAll('[data-period-archive]').forEach((button) => button.addEventListener('click', () => {
    const period = periods.find((item) => item.id === button.dataset.periodArchive);
    const count = events.filter((event) => event.periodId === period.id).length;
    if (count) {
      ui.toast(`Giai đoạn còn ${count} sự kiện đang hoạt động. Hãy chuyển hoặc lưu trữ các sự kiện trước.`, 'error');
      return;
    }
    ui.confirm('Lưu trữ giai đoạn?', `“${period.name}” sẽ không còn trong danh sách phân loại mới. Dữ liệu cũ vẫn được giữ lại.`, () => act(ctx, async () => { await api.archive('periods', period.id); await config(ctx); }, 'Đã lưu trữ giai đoạn.'));
  }));
  root.querySelector('#admin-settings').addEventListener('submit', (event) => {
    event.preventDefault();
    const form = event.target;
    if (!form.reportValidity()) return;
    const data = new FormData(form);
    const payload = { schoolName: String(data.get('schoolName')).trim(), defaultClass: String(data.get('defaultClass')).trim(), feedbackDays: Number(data.get('feedbackDays')), quizLength: Number(data.get('quizLength')), allowLate: data.has('allowLate'), sourceReminder: data.has('sourceReminder') };
    const error = form.querySelector('.form-error');
    if (payload.schoolName.length < 3 || !payload.defaultClass) {
      error.textContent = 'Hãy nhập tên không gian và lớp mặc định có nội dung.';
      error.hidden = false;
      return;
    }
    try {
      localStorage.setItem(configKey, JSON.stringify(payload));
      error.hidden = true;
      ui.toast('Đã lưu quy ước học tập của bản demo.');
    } catch {
      error.textContent = 'Trình duyệt không thể lưu thêm dữ liệu. Hãy xuất bản sao và kiểm tra bộ nhớ.';
      error.hidden = false;
    }
  });
  root.querySelector('#config-export').addEventListener('click', () => exportDatabase(ctx));
  root.querySelector('#config-import').addEventListener('click', () => root.querySelector('#config-import-file').click());
  root.querySelector('#config-import-file').addEventListener('change', async (event) => {
    const file = event.target.files?.[0];
    const status = root.querySelector('#import-status');
    if (!file) return;
    if (file.size > 5_000_000) {
      status.textContent = 'Tệp vượt quá 5 MB. Hãy chọn tệp nhỏ hơn.';
      return;
    }
    try {
      const text = await file.text();
      const data = JSON.parse(text);
      if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('Tệp cần chứa một đối tượng dữ liệu JSON.');
      ui.confirm('Thay thế dữ liệu demo?', `Nhập “${file.name}” sẽ thay thế dữ liệu hiện tại trên trình duyệt này. Hãy chắc rằng bạn đã có bản sao cần thiết.`, () => act(ctx, async () => {
        await api.importData(data);
        const importedUsers = await api.list('users');
        const admin = importedUsers.find((user) => user.role === 'admin' && !['disabled', 'archived'].includes(user.status));
        if (admin) api.setUser(admin.id);
        await config(ctx);
      }, 'Đã nhập dữ liệu demo.'));
      status.textContent = `Đã đọc tệp ${file.name}. Đang chờ xác nhận nhập.`;
    } catch (error) {
      status.textContent = `Không thể đọc tệp: ${error.message}`;
      ui.toast('Tệp JSON không hợp lệ.', 'error');
    } finally {
      event.target.value = '';
    }
  });
  root.querySelector('#config-reset').addEventListener('click', () => ui.confirm('Khôi phục toàn bộ dữ liệu mẫu?', 'Các thay đổi trong dữ liệu demo ở trình duyệt này sẽ được thay bằng bộ mẫu. Bạn có thể xuất JSON để giữ bản sao trước khi tiếp tục.', () => act(ctx, async () => {
    await api.reset();
    api.setUser('admin-1');
    await config(ctx);
  }, 'Đã khôi phục bộ dữ liệu mẫu.')));
}

export async function renderAdmin(page, ctx) {
  switch (page.replace(/\.html$/, '')) {
    case 'admin-dashboard':
      return dashboard(ctx);
    case 'admin-user-management':
      return userManage(ctx);
    case 'admin-config':
      return config(ctx);
    default:
      ctx.root.innerHTML = ctx.ui.empty('Không tìm thấy trang quản trị', 'Chọn chức năng từ thanh điều hướng để tiếp tục.');
  }
}
