// Exercise real forms and the local, isolated school server in separate browsers.
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { randomBytes } = require('node:crypto');
const assert = require('node:assert/strict');
const base = new URL(process.env.TIMELINE_BASE);
assert(['localhost', '127.0.0.1'].includes(base.hostname) && process.env.TIMELINE_TEST_PASSWORD,
  'The school suite requires the test runner’s isolated database.');
const password = randomBytes(20).toString('hex');
const email = role => 'school-' + role + '@example.invalid';
const go = (page, route) => page.goto(new URL(route + '.html', base).href);
const submit = (page, form) => page.locator(form + ' [type=submit]').click();

async function register(page, role) {
  await go(page, 'register');
  await page.fill('#auth-name', role === 'teacher' ? 'Cô giáo Lịch sử' : 'Học sinh Lịch sử');
  await page.fill('#auth-email', email(role));
  await page.fill('#auth-password', password);
  await page.fill('#auth-confirm', password);
  await page.selectOption('#auth-role', role);
  await page.fill('#auth-class', '12C7');
  await submit(page, '#auth-form');
  await page.locator('#recovery-code').waitFor();
  assert.equal(await page.locator('#recovery-code').inputValue().then(v => v.length), 36);
}

async function login(page, role, pending = false) {
  await go(page, 'login');
  await page.fill('#auth-email', email(role));
  await page.fill('#auth-password', password);
  await submit(page, '#auth-form');
  if (pending) {
    const notice = page.locator('#auth-form [role=alert]');
    await notice.waitFor();
    assert.match(await notice.innerText(), /đang chờ/);
  } else {
    await page.waitForURL('**/' + role + '-dashboard.html');
    await page.locator('main h1').first().waitFor();
  }
}

(async () => {
  const browser = await chromium.launch({headless:true,
    ...(process.env.PLAYWRIGHT_CHANNEL ? {channel:process.env.PLAYWRIGHT_CHANNEL} : {})});
  const errors = [];
  async function session(width = 1280) {
    const page = await browser.newPage({viewport:{width, height:850}, locale:'vi-VN', reducedMotion:'reduce'});
    page.setDefaultTimeout(15000);
    page.on('pageerror', error => errors.push(error.message));
    return page;
  }
  try {
    const teacher = await session();
    const admin = await session();
    const phone = await session(375);
    const desktop = await session();
    await register(teacher, 'teacher');
    await login(teacher, 'teacher', true);
    await register(phone, 'student');
    await go(admin, 'login');
    await admin.getByLabel('Email hoặc tên đăng nhập', {exact:true}).fill('admin');
    await admin.fill('#auth-password', process.env.TIMELINE_TEST_PASSWORD);
    await submit(admin, '#auth-form');
    await admin.waitForURL('**/admin-dashboard.html');
    await admin.locator('main h1').first().waitFor();
    await go(admin, 'admin-user-management');
    const row = admin.locator('tbody tr').filter({hasText:email('teacher')});
    await row.locator('[data-decision=active]').click();
    await admin.click('[data-confirm]');
    await row.locator('[data-decision=active]').waitFor({state:'detached'});
    await login(teacher, 'teacher');
    await go(teacher, 'teacher-assignment');
    await teacher.click('#assignment-create');
    assert.equal(await teacher.inputValue('.manage-form [name=className]'), '12C7');
    const title = 'Bước ngoặt tháng Tám';
    await teacher.fill('.manage-form [name=title]', title);
    await teacher.fill('.manage-form [name=description]', 'Hãy phân tích bối cảnh lịch sử, diễn biến và ý nghĩa của sự kiện.');
    await submit(teacher, '.manage-form');
    await teacher.locator('tr').filter({hasText:title}).waitFor();

    await go(phone, 'student-submission');
    const answer = 'Tháng Tám năm 1945, thời cơ của cuộc Tổng khởi nghĩa xuất hiện khi Nhật Bản đầu hàng Đồng minh.';
    await phone.fill('#assignment-writing', answer);
    await phone.click('[data-save-draft]');
    await phone.locator('[data-draft-status]').filter({hasText:'lưu vào tài khoản'}).waitFor();
    await login(desktop, 'student');
    await go(desktop, 'student-submission');
    assert.equal(await desktop.inputValue('#assignment-writing'), answer);
    await submit(desktop, '#submission-form');
    await desktop.locator('.study-sent-note').waitFor();
    await teacher.reload();
    await teacher.click('[data-assignment-tab=grading]');
    await teacher.click('[data-grade]');
    assert.equal(await teacher.innerText('.manage-submission-paper'), answer);
    const feedback = 'Hãy bổ sung thêm một mốc thời gian cụ thể.';
    await teacher.fill('.manage-form [name=score]', '8.5');
    await teacher.fill('.manage-form [name=feedback]', feedback);
    await submit(teacher, '.manage-form');
    await teacher.locator('.manage-form').waitFor({state:'detached'});
    await phone.reload();
    const grade = await phone.innerText('.study-grade-card');
    assert(grade.includes(feedback) && grade.includes('8.5'));
    assert.equal(await phone.locator('#assignment-writing').isEditable(), false);
    await go(phone, 'notifications');
    await phone.getByText('Bạn có phản hồi mới', {exact:true}).first().waitFor();
    assert.deepEqual(errors, []);
    console.log('Passed: admin alias, registration, teacher approval, classroom assignment, cross-device draft, submission, grade and notification.');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
