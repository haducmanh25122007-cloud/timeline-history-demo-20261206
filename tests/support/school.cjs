const {randomBytes,createHash} = require('node:crypto');
const assert = require('node:assert/strict');
const password = randomBytes(24).toString('hex');
const setup = randomBytes(32).toString('hex');
const schoolEnv = {
  TIMELINE_TEST_DB:'memory', TIMELINE_SETUP_HASH:createHash('sha256').update(setup).digest('hex'),
  HOST:'127.0.0.1', DATABASE_URL:'', RENDER_EXTERNAL_URL:'', SCHOOL_ORIGIN:'',
};
const accounts = {
  admin:{email:'owner@example.invalid',name:'Quản trị lớp'},
  teacher:{email:'teacher@example.invalid',name:'Giáo viên lớp'},
  student:{email:'student@example.invalid',name:'Học sinh lớp'},
};
async function prepare(base) {
  assert(['localhost','127.0.0.1'].includes(new URL(base).hostname));
  const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
  const browser = await chromium.launch({headless:true,
    ...(process.env.PLAYWRIGHT_CHANNEL ? {channel:process.env.PLAYWRIGHT_CHANNEL} : {})});
  try {
    const page = await browser.newPage({reducedMotion:'reduce'});
    await page.goto(new URL('login.html?setup=1',base).href);
    await page.fill('#auth-name',accounts.admin.name);
    await page.fill('#auth-email',accounts.admin.email);
    await page.fill('#auth-setup',setup);
    await page.fill('#auth-password',password);
    await page.fill('#auth-confirm',password);
    await page.click('#auth-form [type=submit]');
    await page.locator('#recovery-code').waitFor();
    await page.click('.auth-form a[href="./admin-dashboard.html"]');
    await page.waitForURL('**/admin-dashboard.html');
    await page.locator('main h1').first().waitFor();
  } finally { await browser.close(); }
  const headers = {Origin:new URL(base).origin, 'Content-Type':'application/json'};
  const post = async (path,body) => {
    const response = await fetch(new URL('api/school/'+path,base),{method:'POST',headers,body:JSON.stringify(body)});
    const data = await response.json();
    assert(response.ok,data.error?.message);
    if (response.headers.has('set-cookie')) headers.Cookie = response.headers.get('set-cookie').split(';')[0];
  };
  await post('login',{email:accounts.admin.email,password});
  for (const role of ['student','teacher']) await post('save',{type:'users',fields:{...accounts[role],password,role,status:'active',className:'11A1'}});
  await post('logout',{});
  return password;
}
async function signIn(page,base,role) {
  const value = process.env.TIMELINE_TEST_PASSWORD;
  assert(value && ['localhost','127.0.0.1'].includes(new URL(base).hostname),'Account suites require an isolated local server.');
  await page.goto(new URL('login.html',base).href);
  await page.locator('#auth-email').fill(accounts[role].email);
  await page.locator('#auth-password').fill(value);
  await page.locator('#auth-form [type=submit]').click();
  await page.waitForURL('**/' + role + '-dashboard.html');
  await page.locator('main h1').first().waitFor();
}
module.exports = {schoolEnv,prepare,signIn};
