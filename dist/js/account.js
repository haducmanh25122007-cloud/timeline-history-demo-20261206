import { api } from './api.js?v=5.0.1';
import { dashboardFor } from './routes.js?v=5.0.1';
import { escape, icon } from './ui.js?v=5.0.1';

function passwordField(name,label,existing = false) {
  const hint = existing ? '' : '<small>Từ 10 đến 128 ký tự.</small>';
  return `<div class="form-field"><label for="auth-${name}">${label}</label>
    <input id="auth-${name}" name="${name}" type="password" required maxlength="128"
      autocomplete="${existing ? 'current-password' : 'new-password'}" ${existing ? '' : 'minlength="10"'}>${hint}</div>`;
}
function submit(label) {
  return `<p class="form-error" role="alert" hidden></p>
    <button class="btn btn-primary" type="submit">${label} ${icon('arrow',15)}</button>`;
}
function backup(container,result) {
  const title = result.pending ? 'Đang chờ duyệt tài khoản giáo viên' : 'Lưu mã khôi phục của bạn';
  const next = result.user ? dashboardFor(result.user.role) : 'login';
  container.innerHTML = `<h2 tabindex="-1">${title}</h2>
    <p>${result.pending ? 'Quản trị viên sẽ kiểm tra lớp phụ trách trước khi bạn đăng nhập. ' : ''}
    Mã này chỉ hiện một lần. Hãy cất riêng để đặt lại mật khẩu khi cần. Mã cũ không còn hiệu lực.</p>
    <div class="form-field"><label for="recovery-code">Mã khôi phục</label>
    <input id="recovery-code" readonly value="${escape(result.recoveryCode)}" autocomplete="off"></div>
    <div class="form-actions"><button class="btn btn-secondary" type="button" data-copy-code>Sao chép mã</button>
    <a class="btn btn-primary" href="./${next}.html">${result.user ? 'Vào không gian của tôi' : 'Về đăng nhập'}</a></div>`;
  container.querySelector('h2').focus();
  const code = container.querySelector('#recovery-code');
  const copy = container.querySelector('[data-copy-code]');
  copy.onclick = async () => {
    code.select();
    try { await navigator.clipboard.writeText(code.value); copy.textContent = 'Đã sao chép'; }
    catch { copy.textContent = 'Chọn và sao chép mã phía trên'; }
  };
}
function handle(form,action,container) {
  form.onsubmit = async event => {
    event.preventDefault();
    const submitButton = form.querySelector('[type=submit]');
    const message = form.querySelector('[role=alert]');
    if (submitButton.disabled || !form.reportValidity()) return;
    const fields = Object.fromEntries(new FormData(form));
    message.hidden = true;
    submitButton.disabled = true;
    try {
      if (fields.confirm !== undefined && fields.password !== fields.confirm) throw new Error('Mật khẩu xác nhận chưa khớp.');
      delete fields.confirm;
      const result = await api.auth(action,fields);
      form.reset();
      if (result.recoveryCode) return backup(container,result);
      location.replace('./' + dashboardFor(result.user.role) + '.html');
    } catch (error) {
      message.textContent = error.message;
      message.hidden = false;
      submitButton.disabled = false;
    }
  };
}

export function passwordPanel(root) {
  const panel = document.createElement('section');
  panel.className = 'card';
  panel.style.marginTop = '22px';
  panel.innerHTML = `<h2>Đổi mật khẩu</h2><p class="muted tiny">Các thiết bị khác sẽ được đăng xuất. Bạn sẽ nhận mã khôi phục mới.</p>
    <form id="password-form"><div class="form-grid">${passwordField('currentPassword','Mật khẩu hiện tại',true)}
    ${passwordField('password','Mật khẩu mới')}${passwordField('confirm','Nhập lại mật khẩu mới')}</div>
    ${submit('Đổi mật khẩu')}</form>`;
  root.append(panel);
  handle(panel.querySelector('form'),'password',panel);
}

export function renderAccount(root,page,artwork) {
  const signup = page === 'register';
  const reset = page === 'forgot-password';
  const setup = page === 'login' && new URLSearchParams(location.search).get('setup') === '1';
  const login = !signup && !reset && !setup;
  const useIdentifier = login || reset;
  const action = setup ? 'setup' : reset ? 'recover' : page;
  const label = setup ? 'Khởi tạo quản trị viên' : signup ? 'Tạo tài khoản' : reset ? 'Đặt lại mật khẩu' : 'Đăng nhập';
  const summary = setup ? 'Chỉ chủ website có mã khởi tạo mới tạo được tài khoản quản trị đầu tiên. Nếu đã có tài khoản, hãy quay lại đăng nhập.'
    : signup ? 'Học sinh có thể học ngay. Giáo viên cần quản trị viên duyệt lớp phụ trách.'
    : reset ? 'Nhập mã đã nhận khi đăng ký hoặc đổi mật khẩu. Sau khi đặt lại, hãy lưu mã khôi phục mới.'
    : location.search === '?expired=1' ? 'Phiên đã hết hạn. Hãy đăng nhập lại.' : 'Tiếp tục học tập trên mọi thiết bị.';
  root.innerHTML = `<div class="auth-layout">${artwork}<section class="auth-form">
    <div class="eyebrow">TIMELINE · TÀI KHOẢN</div><h1>${label}</h1><p class="muted tiny">${summary}</p>
    <form id="auth-form">
      ${(signup || setup) ? '<div class="form-field"><label for="auth-name">Họ và tên</label><input id="auth-name" name="name" required autocomplete="name" minlength="2" maxlength="100"></div>' : ''}
      <div class="form-field"><label for="auth-email">${useIdentifier ? 'Email hoặc tên đăng nhập' : 'Email'}</label>
        <input id="auth-email" name="email" type="${useIdentifier ? 'text' : 'email'}" required autocapitalize="none" spellcheck="false" autocomplete="username" maxlength="180" placeholder="${useIdentifier ? 'Email hoặc tên đăng nhập' : 'ban@example.com'}"></div>
      ${setup ? '<div class="form-field"><label for="auth-setup">Mã khởi tạo</label><input id="auth-setup" name="code" type="password" required maxlength="128" autocomplete="off"></div>' : ''}
      ${reset ? '<div class="form-field"><label for="auth-code">Mã khôi phục</label><input id="auth-code" name="code" required maxlength="128" autocomplete="one-time-code"></div>' : ''}
      ${passwordField('password',reset ? 'Mật khẩu mới' : 'Mật khẩu',login)}
      ${login ? '<a href="./forgot-password.html" class="text-link tiny">Quên mật khẩu?</a>' : passwordField('confirm','Xác nhận mật khẩu')}
      ${signup ? `<div class="form-grid"><div class="form-field"><label for="auth-role">Vai trò</label>
        <select id="auth-role" name="role"><option value="student">Học sinh</option><option value="teacher">Giáo viên</option></select></div>
        <div class="form-field"><label for="auth-class">Lớp</label><input id="auth-class" name="className" required maxlength="30" placeholder="${escape(api.settings().defaultClass)}"></div></div>` : ''}
      ${submit(label)}
    </form><p class="auth-bottom">${login ? 'Chưa có tài khoản? <a href="./register.html">Đăng ký</a>' : '<a href="./login.html">Quay lại đăng nhập</a>'}</p>
  </section></div>`;
  handle(root.querySelector('#auth-form'),action,root.querySelector('.auth-form'));
}
