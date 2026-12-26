import { activityWindow } from './admin-activity.js?v=5.0.1';
import { curatedEventMedia, loadMediaManifest } from './event-media.js?v=5.0.1';
const userFilters = { search: '', role: '', status: '', className: '' };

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

async function exportDatabase(ctx, report) {
  return act(ctx, async () => {
    const data = report ?? await ctx.api.exportData();
    const json = typeof data === 'string' ? data : JSON.stringify(data, null, 2);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const href = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = href;
    anchor.download = `timeline-${report ? "report" : "backup"}-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(href), 1000);
  }, report ? 'Đã xuất báo cáo JSON.' : 'Đã xuất dữ liệu học tập thành tệp JSON.');
}

async function dashboard(ctx) {
  const { api, ui, root, navigate } = ctx;
  const [allUsers, allEvents, allPeriods, links, submissions, quizResults] = await Promise.all([
    api.list('users'), api.list('events'), api.list('periods'), api.list('causalityLinks'), api.list('submissions'), api.list('quizResults'), loadMediaManifest(),
  ]);
  const users = live(allUsers);
  const events = live(allEvents);
  const periods = live(allPeriods);

  const active = users.filter((user) => (user.status || 'active') === 'active');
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
  const attempts = [
    ...live(quizResults).map(q => ({type:'Trắc nghiệm', time:q.completedAt || q.createdAt, user:q.userId})),
    ...submissions.filter(s => ['submitted','graded'].includes(s.status)).map(s => ({type:'Tự luận', time:s.submittedAt || s.createdAt, user:s.userId})),
  ];
  const linked = new Set(live(links).flatMap(l => [l.fromEventId,l.toEventId]));
  const lists = {
    pending: ['Giáo viên chờ duyệt',users.filter(u=>u.role==='teacher' && u.status==='pending')],
    events: ['Sự kiện lịch sử', events],
    photos: ['Mốc chưa có ảnh riêng', events.filter(e => { const m = curatedEventMedia(e); return !m || m.contextual; })],
    missing: ['Mốc chưa có liên hệ', events.filter(e => !linked.has(e.id))],
    grading: ['Bài tự luận chờ chấm', submissions.filter(s => s.status === 'submitted')],
  };
  const periodStats = periods.map(period => {
    const rows = events.filter(e => e.periodId === period.id);
    lists['period-'+period.id] = [period.name, rows];
    return {period, count:rows.length};
  });
  const maxEvents = Math.max(1, ...periodStats.map(item => item.count));
  const person = id => users.find(u => u.id === id)?.name || 'Tài khoản đã lưu trữ';
  function draw(days) {
    const {rows, bins, includes} = activityWindow(attempts, days);
    const range = days ? days+' ngày qua' : 'Toàn thời gian';
    lists.attempts = ['Lượt làm bài · '+range, rows];
    const activity = [
      ...rows.map(r => ({type:r.type, title:person(r.user), detail:'Đã hoàn thành', timestamp:r.time, icon:'clipboard'})),
      ...allUsers.map(u => ({type:'Tài khoản',title:u.name,detail:roleName(u.role),timestamp:u.updatedAt || u.createdAt,icon:'users'})),
      ...allEvents.map(e => ({type:'Học liệu',title:e.name,detail:'Năm '+e.year,timestamp:e.updatedAt || e.createdAt,icon:'book'})),
    ].filter(a => a.timestamp && includes(a.timestamp)).sort((a,b) => Date.parse(b.timestamp)-Date.parse(a.timestamp)).slice(0,5);
    const peak = Math.max(1,...bins.map(b => b.count));
    const metric = (key,icon,label,value,note) => `<button class="stat-card" data-list="${key}"><span class="manage-stat-icon">${ui.icon(icon)}</span><span class="muted">${label}</span><strong>${value}</strong><small>${note}</small></button>`;
    root.innerHTML = `<div class="manage-page overview">
    ${header('Tổng quan hệ thống', 'Tài khoản và học liệu hiện có trên hệ thống.', `<select id="report-range" aria-label="Thời gian hoạt động">${[7,30,0].map(n=>`<option value="${n}"${selected(n,days)}>${n?n+' ngày qua':'Toàn thời gian'}</option>`).join('')}</select><button class="btn btn-primary" id="admin-export">${ui.icon('download')} Xuất báo cáo</button>`)}
    <section class="grid-4 manage-stats" aria-label="Số liệu hệ thống">
      ${roleCounts.slice(0,2).map(({role,count},i)=>metric(role,i?'users':'graduation',roleName(role),count,active.filter(u=>u.role===role).length+' đang hoạt động')).join('')}
      ${metric('events','book','Sự kiện',events.length,periods.length+' giai đoạn')}
      ${metric('attempts','award','Lượt làm bài',rows.length,range)}
    </section>
    <div class="manage-dashboard-grid">
      <section class="card manage-panel"><p class="eyebrow">${range}</p><h2>Hoạt động học tập</h2>
      ${bins.length ? `<div class="day-chart">${bins.map(b=>`<div><b>${b.count}</b><i style="height:${b.count/peak*96}px"></i><small>${b.label}</small></div>`).join('')}</div>` : '<p class="muted chart-empty">Chưa có lượt làm bài có ngày hoàn thành trong khoảng này.</p>'}
      <p class="muted">${rows.filter(r=>r.type==='Trắc nghiệm').length} lượt trắc nghiệm · ${rows.filter(r=>r.type==='Tự luận').length} bài tự luận đã nộp</p></section>
      <section class="card manage-panel tasks"><p class="eyebrow">Hiện tại</p><h2>Cần xử lý</h2>${['pending','photos','missing','grading'].map(k=>`<button data-list="${k}">${lists[k][0]}<b>${lists[k][1].length}</b>${ui.icon('arrow',16)}</button>`).join('')}</section>
    </div>

    <div class="manage-dashboard-grid">
      <section class="card manage-panel"><div class="section-heading"><div><p class="eyebrow">HỌC LIỆU</p><h2>Thư viện theo giai đoạn</h2></div><button class="btn btn-icon" data-admin-go="admin-config" aria-label="Quản lý giai đoạn">${ui.icon('arrow-right')}</button></div>${periodStats.length ? `<div class="manage-period-bars">${periodStats.map(({ period, count }) => `<div><div><button class="period-open" data-list="period-${ui.escape(period.id)}">${ui.escape(period.name)}</button><strong>${count}</strong></div><div class="manage-progress-track"><span style="width:${(count / maxEvents) * 100}%;background:${/^#[0-9a-f]{3,8}$/i.test(period.color || '') ? period.color : '#9a3c3a'}"></span></div><small>${period.startYear}–${period.endYear}</small></div>`).join('')}</div>` : ui.empty('Chưa có giai đoạn', 'Thêm các giai đoạn để tổ chức nội dung học tập.')}</section>
      <section class="card manage-panel"><p class="eyebrow">CỘNG ĐỒNG HỌC TẬP</p><h2>Người dùng theo vai trò</h2><div class="manage-role-chart"><svg viewBox="0 0 200 200" role="img" aria-label="Phân bố người dùng: ${roleCounts.map((item) => `${roleName(item.role)} ${item.count}`).join(', ')}"><circle cx="100" cy="100" r="71" fill="none" stroke="#eee6d9" stroke-width="22"/>${segments}<text x="100" y="99" text-anchor="middle" class="manage-donut-total">${users.length}</text><text x="100" y="120" text-anchor="middle" class="manage-donut-caption">tài khoản</text></svg></div><div class="manage-role-legend">${roleCounts.map((item, index) => `<div><span class="manage-dot" style="background:${colors[index]}"></span><span>${roleName(item.role)}</span><strong>${item.count}</strong></div>`).join('')}</div></section>
    </div>
    <section class="card manage-panel"><div class="section-heading"><div><p class="eyebrow">${range}</p><h2>Cập nhật gần đây</h2></div><span class="pill">Tối đa 5 cập nhật</span></div>${activity.length ? `<div class="manage-activity-list">${activity.map((item) => `<article><span class="manage-activity-icon">${ui.icon(item.icon)}</span><div><strong>${ui.escape(item.title)}</strong><p>${ui.escape(item.type)} · ${ui.escape(item.detail)}</p></div><time>${ui.formatDate(item.timestamp)}</time></article>`).join('')}</div>` : ui.empty('Chưa có hoạt động', 'Các bản ghi có thời gian cập nhật sẽ xuất hiện ở đây.')}</section>
  </div>`;
    root.querySelector('#report-range').onchange = e => {
      draw(Number(e.target.value));
      root.querySelector('#report-range').focus();
    };
    root.querySelector('#admin-export').onclick = () => exportDatabase(ctx, {
      range, generatedAt:new Date().toISOString(), roleCounts, events: events.length,
      periods:periodStats.map(({period,count})=>({name:period.name,count})),
      attempts:rows.length, bins, tasks:['pending','photos','missing','grading'].map(k=>({name:lists[k][0],count:lists[k][1].length})),
    });
    root.querySelector('[data-admin-go]').onclick = () => navigate('admin-config');
    root.querySelectorAll('[data-list]').forEach(button => button.onclick = () => {
      const key = button.dataset.list;
      if(key==='pending') return navigate('admin-user-management',{role:'teacher',status:'pending'});
      if (['student','teacher'].includes(key)) return navigate('admin-user-management',{role:key});
      const [title,items] = lists[key];
      ui.modal(title,items.length ? `<div class="review-list">${items.map(item=>{
        if(key==='attempts' || key==='grading') return `<p>${ui.escape(person(item.user || item.userId))} · ${item.type || 'Tự luận'} · ${ui.formatDate(item.time || item.submittedAt)}</p>`;
        return `<a href="./student-timeline.html?period=${encodeURIComponent(item.periodId)}&event=${encodeURIComponent(item.id)}"><span>${ui.escape(item.year)}</span>${ui.escape(item.name)}${ui.icon('arrow',15)}</a>`;
      }).join('')}</div>` : '<p>Không có bản ghi phù hợp.</p>');
    });
  }
  draw(0);
}

function userForm(ctx, user, users, refresh) {
  const { api, ui } = ctx;
  const item = user || { role: 'student', status: 'active', className: '', avgScore: 0 };
  const currentUser = api.currentUser();
  const isCurrent = user?.id === currentUser?.id;
  openForm(ctx, user ? 'Biên tập hồ sơ' : 'Thêm thành viên mới', `<div class="manage-info-strip small">${ui.icon('info')} Đổi lớp, trạng thái hoặc quyền sẽ kết thúc phiên cũ của thành viên.</div><div class="form-grid">
    ${field('Họ và tên *', input(ui, 'name', item.name, 'required minlength="2" maxlength="100" autocomplete="off"'), true)}
    ${field('Email *', input(ui, 'email', item.email, 'type="email" required maxlength="180" autocomplete="off"'), true)}
    ${user ? '' : field('Mật khẩu ban đầu *', input(ui,'password','','type="password" required minlength="10" maxlength="128" autocomplete="new-password" placeholder="Ít nhất 10 ký tự"'),true)}
    ${field('Vai trò *', `<select name="role"${isCurrent ? ' disabled' : ''}>${['student', 'teacher', 'admin'].map((role) => `<option value="${role}"${selected(role, item.role)}>${roleName(role)}</option>`).join('')}</select>${isCurrent ? `<input type="hidden" name="role" value="${ui.escape(item.role)}">` : ''}`)}
    ${field('Lớp', input(ui, 'className', item.className, 'maxlength="30" placeholder="Ví dụ: 11A1"'))}
    ${field('Trạng thái', `<select name="status"${isCurrent ? ' disabled' : ''}>${user?.role === 'teacher' ? `<option value="pending"${selected('pending',item.status)}>Chờ duyệt</option><option value="rejected"${selected('rejected',item.status)}>Từ chối</option>` : ''}<option value="active"${selected('active', item.status)}>Đang hoạt động</option><option value="disabled"${selected('disabled', item.status)}>Vô hiệu hóa</option></select>${isCurrent ? '<input type="hidden" name="status" value="active">' : ''}`)}
    <p class="manage-form-note">${isCurrent ? 'Bạn đang chỉnh sửa chính tài khoản quản trị hiện tại. Vai trò và trạng thái được bảo vệ để tránh mất quyền quản lý.' : 'Học sinh cần có lớp để nhìn thấy bài tập được giao. Giáo viên có thể nhập lớp phụ trách.'}</p>
  </div>${actions(user ? 'Lưu tài khoản' : 'Tạo hồ sơ')}`, async (data) => {
    const name = String(data.get('name')).trim();
    const email = String(data.get('email')).trim().toLowerCase();
    const role = String(data.get('role'));
    const status = String(data.get('status'));
    const className = String(data.get('className')).trim();
    if (name.length < 2) throw new Error('Họ tên cần ít nhất hai ký tự thực.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Địa chỉ email không hợp lệ.');
    if (users.some((existing) => existing.id !== user?.id && String(existing.email).toLowerCase() === email)) throw new Error('Email này đã được dùng bởi một tài khoản khác.');
    if (!['student', 'teacher', 'admin'].includes(role)) throw new Error('Vai trò không hợp lệ.');
    if (role !== 'admin' && !className) throw new Error('Hãy nhập lớp cho học sinh hoặc giáo viên.');
    const activeAdmins = users.filter((existing) => existing.role === 'admin' && !['disabled', 'archived'].includes(existing.status));
    if (user?.role === 'admin' && (role !== 'admin' || status !== 'active') && activeAdmins.length <= 1) throw new Error('Cần giữ ít nhất một quản trị viên đang hoạt động.');
    const payload = { name, email, role, status, className, avgScore: item.avgScore || 0 };
    if (user) await api.update('users', user.id, payload);
    else await api.create('users', {...payload, password: data.get('password')});
    ui.toast('Đã lưu hồ sơ.');
    await refresh();
  });
}

async function userManage(ctx) {
  const { api, ui, root } = ctx;
  const allUsers = await api.list('users');
  const users = live(allUsers);
  const currentUser = api.currentUser();
  const url = new URL(location.href);
  if (userFilters.role) url.searchParams.set('role',userFilters.role);
  else url.searchParams.delete('role');
  if(userFilters.status) url.searchParams.set('status',userFilters.status);
  else url.searchParams.delete('status');
  history.replaceState(null,'',url);
  const classes = [...new Set(users.map((user) => user.className).filter(Boolean))].sort();
  const filtered = users.filter((user) =>
    (!userFilters.search || normalize(`${user.name} ${user.email}`).includes(normalize(userFilters.search))) &&
    (!userFilters.role || user.role === userFilters.role) &&
    (!userFilters.status || (user.status || 'active') === userFilters.status) &&
    (!userFilters.className || user.className === userFilters.className),
  );
  root.innerHTML = `<div class="manage-page">
    ${header('Quản lý tài khoản', 'Quản lý vai trò, lớp học và quyền truy cập hệ thống.', `<button class="btn btn-primary" id="new-user">${ui.icon('plus')} Thêm tài khoản</button>`)}
    <section class="grid-3 manage-user-summary">${['student', 'teacher', 'admin'].map((role) => `<button class="card" data-role-filter="${role}" aria-pressed="${userFilters.role === role}"><span class="manage-stat-icon">${ui.icon(role === 'student' ? 'graduation' : role === 'teacher' ? 'book' : 'shield')}</span><div><strong>${users.filter((user) => user.role === role).length}</strong><p>${roleName(role)}</p></div></button>`).join('')}</section>
    <section class="card manage-panel"><div class="toolbar manage-filter-bar">
      <label class="manage-search">${ui.icon('search')}<input id="user-search" class="search-input" aria-label="Tìm tài khoản" placeholder="Tìm họ tên hoặc email…" value="${ui.escape(userFilters.search)}"></label>
      <select id="user-role" aria-label="Lọc vai trò"><option value="">Tất cả vai trò</option>${['student', 'teacher', 'admin'].map((role) => `<option value="${role}"${selected(role, userFilters.role)}>${roleName(role)}</option>`).join('')}</select>
      <select id="user-class" aria-label="Lọc lớp"><option value="">Tất cả lớp</option>${classes.map((name) => `<option${selected(name, userFilters.className)}>${ui.escape(name)}</option>`).join('')}</select>
      <select id="user-status" aria-label="Lọc trạng thái"><option value="">Mọi trạng thái</option><option value="pending"${selected('pending', userFilters.status)}>Chờ duyệt</option><option value="rejected"${selected('rejected',userFilters.status)}>Bị từ chối</option><option value="active"${selected('active', userFilters.status)}>Đang hoạt động</option><option value="disabled"${selected('disabled', userFilters.status)}>Vô hiệu hóa</option></select>
    </div><div class="manage-table-caption"><span>${filtered.length} tài khoản phù hợp</span><span>${users.filter(item => item.status === 'pending').length} yêu cầu chờ duyệt</span></div>
    ${filtered.length ? `<div class="table-wrap"><table class="data-table"><thead><tr><th>Thành viên</th><th>Vai trò</th><th>Lớp</th><th>Trạng thái</th><th><span class="sr-only">Thao tác</span></th></tr></thead><tbody>${filtered.map((user) => `<tr><td><div class="manage-user-cell"><span class="avatar">${ui.escape((user.name || 'TL').split(' ').slice(-1)[0].slice(0, 2).toUpperCase())}</span><div><strong>${ui.escape(user.name)}${user.id === currentUser?.id ? '<span class="manage-you">Bạn</span>' : ''}</strong><small>${ui.escape(user.email)}</small></div></div></td><td><span class="manage-role-tag ${user.role}">${roleName(user.role)}</span></td><td>${ui.escape(user.className || '—')}</td><td>${user.status === 'pending' ? '<span class="pill">Chờ duyệt</span>' : ui.badge(user.status || 'active')}</td><td><div class="manage-row-actions">${user.status === 'pending' ? `<button class="btn btn-primary btn-small" data-decision="active" data-account="${ui.escape(user.id)}">Duyệt</button><button class="btn btn-secondary btn-small" data-decision="rejected" data-account="${ui.escape(user.id)}">Từ chối</button>` : ''}<button class="btn btn-icon" data-user-edit="${ui.escape(user.id)}" aria-label="Sửa ${ui.escape(user.name)}">${ui.icon('edit')}</button><button class="btn btn-icon" data-user-toggle="${ui.escape(user.id)}" aria-label="${user.status === 'disabled' ? 'Kích hoạt' : 'Vô hiệu hóa'} ${ui.escape(user.name)}"${user.id === currentUser?.id ? ' disabled title="Không thể vô hiệu hóa tài khoản hiện tại"' : ''}>${ui.icon(user.status === 'disabled' ? 'check' : 'lock')}</button><button class="btn btn-icon" data-user-archive="${ui.escape(user.id)}" aria-label="Lưu trữ ${ui.escape(user.name)}"${user.id === currentUser?.id ? ' disabled' : ''}>${ui.icon('archive')}</button></div></td></tr>`).join('')}</tbody></table></div>` : ui.empty('Không tìm thấy thành viên', 'Thay đổi bộ lọc hoặc thêm hồ sơ mới.', '<button class="btn btn-secondary" id="reset-user-filters">Bỏ bộ lọc</button>')}
    </section><div class="manage-disclosure">${ui.icon('info')} Kiểm tra họ tên, email và lớp trước khi duyệt giáo viên. Khóa tài khoản sẽ đăng xuất người dùng trên các thiết bị.</div>
  </div>`;
  root.querySelectorAll('[data-decision]').forEach(button => {
    button.onclick = () => {
      const person = users.find(item => item.id === button.dataset.account);
      const approve = button.dataset.decision === 'active';
      ui.confirm(approve ? 'Duyệt giáo viên?' : 'Từ chối yêu cầu?', `${person.name} · ${person.email} · Lớp ${person.className}`, () => act(ctx, async () => {
        await api.update('users',person.id,{status:button.dataset.decision});
        await userManage(ctx);
      }, approve ? 'Đã cấp quyền giáo viên.' : 'Đã từ chối yêu cầu.'));
    };
  });
  root.querySelectorAll('[data-role-filter]').forEach(button => button.onclick = async () => {
    const role = button.dataset.roleFilter;
    userFilters.role = userFilters.role === role ? '' : role;
    await userManage(ctx);
    root.querySelector(`[data-role-filter="${role}"]`).focus();
  });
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
    ui.confirm(status === 'active' ? 'Kích hoạt tài khoản?' : 'Vô hiệu hóa tài khoản?', `Cập nhật trạng thái của “${user.name}” trên hệ thống. Các bài nộp cũ vẫn được giữ lại.`, () => act(ctx, async () => { await api.update('users', user.id, { status }); await userManage(ctx); }, 'Đã cập nhật trạng thái tài khoản.'));
  }));
  root.querySelectorAll('[data-user-archive]').forEach((button) => button.addEventListener('click', () => {
    const user = users.find((item) => item.id === button.dataset.userArchive);
    if (user.id === currentUser?.id) return;
    const admins = users.filter((item) => item.role === 'admin' && item.status !== 'disabled');
    if (user.role === 'admin' && admins.length <= 1) return ui.toast('Không thể lưu trữ quản trị viên hoạt động cuối cùng.', 'error');
    ui.confirm('Lưu trữ thành viên?', `“${user.name}” được ẩn khỏi danh sách đang hoạt động. Dữ liệu học tập trước đây vẫn được bảo toàn.`, () => act(ctx, async () => { await api.archive('users', user.id); await userManage(ctx); }, 'Đã lưu trữ tài khoản.'));
  }));
}

export function periodForm(ctx, period, periods, refresh) {
  const { api, ui } = ctx;
  const item = period || { color: '#9a3c3a', grade: '11', status: 'active' };
  openForm(ctx, period ? 'Biên tập giai đoạn lịch sử' : 'Mở một chương lịch sử mới', `<div class="form-grid">
    ${field('Tên giai đoạn *', input(ui, 'name', item.name, 'required minlength="5" maxlength="180" placeholder="Việt Nam trong một thời kỳ lịch sử"'), true)}
    ${field('Năm bắt đầu *', input(ui, 'startYear', item.startYear, 'required type="number" min="-4000" max="2100"'))}
    ${field('Năm kết thúc *', input(ui, 'endYear', item.endYear, 'required type="number" min="-4000" max="2100"'))}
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
  const settings = api.settings();
  root.innerHTML = `<div class="manage-page">
    ${header('Giai đoạn và cấu hình', 'Tổ chức giai đoạn, thiết lập cách dạy và quản lý dữ liệu lớp học.', `<button class="btn btn-primary" id="add-period">${ui.icon('plus')} Thêm giai đoạn</button>`)}
    <section class="card manage-panel"><div class="section-heading"><div><p class="eyebrow">CẤU TRÚC NỘI DUNG</p><h2>Giai đoạn & chủ đề</h2></div><span class="pill">${periods.length} giai đoạn</span></div>${periods.length ? `<div class="table-wrap"><table class="data-table"><thead><tr><th>Giai đoạn</th><th>Khoảng năm</th><th>Khối lớp</th><th>Sự kiện</th><th><span class="sr-only">Thao tác</span></th></tr></thead><tbody>${periods.map((period) => `<tr><td><div class="manage-period-cell"><span class="manage-period-color" style="background:${/^#[0-9a-f]{3,8}$/i.test(period.color || '') ? period.color : '#9a3c3a'}"></span><div><strong>${ui.escape(period.name)}</strong><small>${ui.escape(period.description || '').slice(0, 105)}${String(period.description || '').length > 105 ? '…' : ''}</small></div></div></td><td><span class="manage-year">${period.startYear}–${period.endYear}</span></td><td>${ui.escape(period.grade || 'Liên khối')}</td><td>${events.filter((event) => event.periodId === period.id).length}</td><td><div class="manage-row-actions"><button class="btn btn-icon" data-period-edit="${ui.escape(period.id)}" aria-label="Sửa ${ui.escape(period.name)}">${ui.icon('edit')}</button><button class="btn btn-icon" data-period-archive="${ui.escape(period.id)}" aria-label="Lưu trữ ${ui.escape(period.name)}">${ui.icon('archive')}</button></div></td></tr>`).join('')}</tbody></table></div>` : ui.empty('Chưa có giai đoạn đang hoạt động', 'Thêm giai đoạn đầu tiên để giáo viên phân loại sự kiện.')}</section>
    <div class="manage-config-grid">
      <section class="card manage-panel"><p class="eyebrow">THIẾT LẬP HỌC TẬP</p><h2>Quy ước lớp học</h2><p class="muted">Lưu quy ước chung cho các lớp. Thay đổi áp dụng khi người học mở lại trang.</p><form id="admin-settings" class="manage-form"><div class="form-grid">
        ${field('Tên không gian học tập', input(ui, 'schoolName', settings.schoolName, 'required minlength="3" maxlength="100"'), true)}
        ${field('Lớp mặc định gợi ý', input(ui, 'defaultClass', settings.defaultClass, 'required maxlength="30"'))}
        ${field('Mục tiêu phản hồi trong (ngày)', input(ui, 'feedbackDays', settings.feedbackDays, 'type="number" min="1" max="30" required'))}
        ${field('Độ dài quiz mong muốn (câu)', input(ui, 'quizLength', settings.quizLength, 'type="number" min="3" max="30" required'))}
      </div><label class="manage-setting-toggle"><div><strong>Cho phép nộp muộn</strong><p>Cho phép nộp sau hạn nếu giáo viên chưa đóng bài.</p></div><input type="checkbox" name="allowLate"${settings.allowLate ? ' checked' : ''}></label><label class="manage-setting-toggle"><div><strong>Nhắc kiểm chứng nguồn</strong><p>Ghi nhớ yêu cầu kiểm tra tư liệu trước khi công bố học liệu.</p></div><input type="checkbox" name="sourceReminder"${settings.sourceReminder ? ' checked' : ''}></label><p class="form-error" role="alert" hidden></p><div class="manage-form-actions"><button class="btn btn-primary" type="submit">${ui.icon('check')} Lưu quy ước</button></div></form></section>
      <div class="stack"><section class="card manage-panel"><span class="manage-stat-icon">${ui.icon('database', 24)}</span><h2>Xuất dữ liệu lớp học</h2><p class="muted">Tải học liệu, hồ sơ, điểm và bài nộp dạng JSON. Tệp không chứa mật khẩu, mã khôi phục, phiên hoặc ghi chú riêng.</p><div class="manage-data-actions"><button class="btn btn-secondary" id="config-export">${ui.icon('download')} Xuất JSON</button></div></section></div>
    </div>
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
  root.querySelector('#admin-settings').addEventListener('submit', async (event) => {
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
      await api.configure(payload);
      error.hidden = true;
      ui.toast('Đã lưu quy ước học tập.');
    } catch (failure) {
      error.textContent = failure.message;
      error.hidden = false;
    }
  });
  root.querySelector('#config-export').addEventListener('click', () => exportDatabase(ctx));
}

export async function renderAdmin(page, ctx) {
  switch (page.replace(/\.html$/, '')) {
    case 'admin-dashboard':
      return dashboard(ctx);
    case 'admin-user-management':
      userFilters.role = ['student','teacher','admin'].find(role => role === new URLSearchParams(location.search).get('role')) || '';
      userFilters.status = ['active','disabled','pending','rejected'].find(status => status === new URLSearchParams(location.search).get('status')) || '';
      return userManage(ctx);
    case 'admin-config':
      return config(ctx);
    default:
      ctx.root.innerHTML = ctx.ui.empty('Không tìm thấy trang quản trị', 'Chọn chức năng từ thanh điều hướng để tiếp tục.');
  }
}
