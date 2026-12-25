import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const derive = promisify(scrypt);
const lifetime = 7 * 24 * 3600;
const cost = {N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024};
const bytes = n => randomBytes(n).toString('hex');
export const digest = value => createHash('sha256').update(value).digest('hex');
export class SchoolError extends Error {
  constructor(message, status = 400) { super(message); this.status = status; }
}
export function check(condition, message, status) {
  if (!condition) throw new SchoolError(message, status);
}
export function text(value, min = 1, max = 180) {
  check(typeof value === 'string' && !value.includes('\0'), 'Trường văn bản chưa hợp lệ.');
  const result = value.trim();
  check(result.length >= min && result.length <= max, `Nội dung cần từ ${min} đến ${max} ký tự.`);
  return result;
}
export function choice(value, options) {
  check(options.includes(value), 'Lựa chọn không hợp lệ.');
  return value;
}
export function className(value) {
  const label = text(value, 1, 30).normalize('NFC').toUpperCase();
  check(/^[\p{L}\p{N}][\p{L}\p{N} ._-]*$/u.test(label), 'Tên lớp không hợp lệ.');
  return label;
}
function emailOf(value) {
  const email = text(value, 5).toLowerCase();
  check(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email), 'Địa chỉ email chưa hợp lệ.');
  return email;
}
function accountFields(input) {
  const role = choice(input.role, ['student','teacher','admin']);
  return { name: text(input.name, 2, 100), email: emailOf(input.email), role,
    className: role === 'admin' ? '' : className(input.className) };
}
async function passwordHash(password) {
  check(typeof password === 'string' && password.trim().length >= 10 && password.length <= 128,
    'Mật khẩu cần từ 10 đến 128 ký tự.');
  const salt = bytes(16);
  const key = await derive(password, salt, 64, cost);
  return 's1:' + salt + ':' + key.toString('hex');
}
async function matches(value, hash) {
  const [,salt,key] = (hash || 's1:unknown:').split(':');
  check(typeof value === 'string' && value.length <= 128, 'Mật khẩu không hợp lệ.');
  const actual = await derive(value, salt, 64, cost);
  return Boolean(key) && timingSafeEqual(actual, Buffer.from(key, 'hex'));
}
function recovery() {
  const code = bytes(18);
  return {code, hash: digest(code)};
}
export function sessionKey(req, secure) {
  const prefix = (secure ? '__Host-' : '') + 'timeline_sid=';
  const raw = (req.headers.cookie || '').split(';').map(v => v.trim()).find(v => v.startsWith(prefix));
  return raw ? digest(raw.slice(prefix.length)) : '';
}
export function cookie(token, secure) {
  const name = (secure ? '__Host-' : '') + 'timeline_sid';
  return `${name}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${token ? lifetime : 0}${secure ? '; Secure' : ''}`;
}
export async function who(sql, key) {
  if (!key) return null;
  const {rows} = await sql(`SELECT profile FROM tl_accounts a JOIN tl_sessions s ON s.user_id=a.id
    WHERE s.digest=$1 AND s.expires_at>now() AND profile->>'status'='active'`, [key]);
  return rows[0]?.profile || null;
}
export function required(user, ...roles) {
  check(user, 'Vui lòng đăng nhập lại để tiếp tục.', 401);
  check(!roles.length || roles.includes(user.role), 'Tài khoản không có quyền thực hiện thao tác này.', 403);
}
async function issueSession(sql, user, previousKey) {
  const token = bytes(32);
  await sql('DELETE FROM tl_sessions WHERE digest=$1 OR expires_at<=now()', [previousKey]);
  await sql('INSERT INTO tl_sessions VALUES ($1,$2,$3)', [digest(token), user.id, new Date(Date.now()+lifetime*1000).toISOString()]);
  return {token, data:{user}};
}
async function insertAccount(sql, input, hash, status, recoveryHash, firstAdmin = false) {
  const now = new Date().toISOString();
  const profile = {id: randomUUID(), ...accountFields(input), status, createdAt: now, updatedAt: now};
  // Only the one-time setup transaction may assign the reserved login name.
  if (firstAdmin) profile.username = 'admin';
  await sql('INSERT INTO tl_accounts VALUES ($1,$2,$3,$4,$5)',
    [profile.id, profile.email, JSON.stringify(profile), hash, recoveryHash]);
  return profile;
}

async function lookup(sql, identifier) {
  if (identifier === 'admin') {
    return (await sql(`SELECT * FROM tl_accounts WHERE profile->>'username'='admin'
      AND profile->>'role'='admin'`)).rows[0];
  }
  return (await sql('SELECT * FROM tl_accounts WHERE email=$1', [identifier])).rows[0];
}
export async function authenticate(db, key, action, body, setupHash) {
  if (action === 'logout') {
    await db.sql('DELETE FROM tl_sessions WHERE digest=$1', [key]);
    return {token:'', data:{user:null}};
  }
  if (action === 'register' || action === 'setup') {
    const setup = action === 'setup';
    if (setup) check(setupHash && typeof body.code === 'string' && digest(body.code) === setupHash,
      'Không thể khởi tạo quản trị.', 403);
    const role = setup ? 'admin' : choice(body.role, ['student','teacher']);
    const status = role === 'teacher' ? 'pending' : 'active';
    const fields = accountFields({...body,role});
    const hash = await passwordHash(body.password);
    const backup = recovery();
    return db.write(async sql => {
      if (setup) {
        const result = await sql(`SELECT 1 FROM tl_accounts WHERE profile->>'role'='admin' LIMIT 1`);
        check(!result.rows.length, 'Quản trị viên đã được khởi tạo.', 409);
      }
      const user = await insertAccount(sql, fields, hash, status, backup.hash, setup);
      const result = status === 'active' ? await issueSession(sql,user,key) : {data:{pending:true}};
      result.data.recoveryCode = backup.code;
      return result;
    });
  }
  const changing = action === 'password';
  const current = changing ? await who(db.sql,key) : null;
  if (changing) required(current);
  const value = current?.email ?? text(body.email, 5).toLowerCase();
  const identifier = value === 'admin' ? value : emailOf(value);
  const previous = await lookup(db.sql,identifier);
  if (action === 'recover') {
    const code = text(body.code, 1, 128).toLowerCase();
    check(previous && previous.recovery_hash === digest(code), 'Tài khoản hoặc mã khôi phục không đúng.', 400);
  } else {
    const valid = await matches(changing ? body.currentPassword : body.password, previous?.password_hash);
    check(valid, 'Tên đăng nhập, email hoặc mật khẩu không đúng.', 401);
  }
  const hash = action === 'login' ? null : await passwordHash(body.password);
  return db.write(async sql => {
    const row = await lookup(sql, identifier);
    check(row && row.id === previous.id && row.password_hash === previous.password_hash &&
      row.recovery_hash === previous.recovery_hash, 'Thông tin đã thay đổi. Hãy thử lại.', 409);
    if (changing) check((await who(sql,key))?.id === row.id,'Phiên đăng nhập đã hết hạn.',401);
    const user = row.profile;
    if (action !== 'recover') {
      check(user.status !== 'pending', 'Tài khoản giáo viên đang chờ quản trị viên duyệt.', 403);
      check(user.status !== 'rejected', 'Yêu cầu đăng ký đã bị từ chối. Hãy liên hệ quản trị viên.', 403);
      check(user.status === 'active', 'Tài khoản đã ngừng hoạt động. Hãy liên hệ quản trị viên.', 403);
    }
    if (action === 'login') return issueSession(sql,user,key);
    const backup = recovery();
    await sql('UPDATE tl_accounts SET password_hash=$1,recovery_hash=$2 WHERE id=$3',[hash,backup.hash,row.id]);
    await sql('DELETE FROM tl_sessions WHERE user_id=$1',[row.id]);
    const result = changing ? await issueSession(sql,user,key) : {token:'', data:{}};
    result.data.recoveryCode = backup.code;
    return result;
  });
}

export async function manageAccount(db, key, id, body) {
  const actor = await who(db.sql,key);
  required(actor);
  if (actor.id !== id) required(actor,'admin');
  const hash = !id ? await passwordHash(body.password) : null;
  return db.write(async sql => {
    const manager = await who(sql,key);
    required(manager);
    if (manager.id !== id) required(manager, 'admin');
    if (!id) {
      const status = choice(body.status, ['active','disabled']);
      return insertAccount(sql,body,hash,status,null);
    }
    const found = await sql('SELECT profile FROM tl_accounts WHERE id=$1',[id]);
    const old = found.rows[0]?.profile;
    check(old, 'Không tìm thấy tài khoản.',404);
    check(!body.version || old.updatedAt === body.version,'Hồ sơ vừa thay đổi. Hãy tải lại trang.',409);
    if (manager.id === id) {
      check((!body.role || body.role === old.role) && (!body.status || body.status === 'active'),
        'Không thể tự thay đổi vai trò hoặc khóa tài khoản hiện tại.',403);
      check(body.className === undefined || body.className === old.className, 'Liên hệ quản trị viên để chuyển lớp.',403);
    }
    const changes = accountFields({...old,...body});
    const status = choice(body.status ?? old.status, ['active','pending','rejected','disabled','archived']);
    if (status === 'pending' || status === 'rejected') check(changes.role === 'teacher', 'Chỉ giáo viên cần duyệt.');
    if (old.role === 'admin' && (changes.role !== 'admin' || status !== 'active')) {
      const others = await sql(`SELECT 1 FROM tl_accounts WHERE id<>$1 AND profile->>'role'='admin'
        AND profile->>'status'='active' LIMIT 1`, [id]);
      check(others.rows.length, 'Cần giữ một quản trị viên hoạt động.',409);
    }
    const profile = {...old,...changes,status,updatedAt:new Date().toISOString()};
    if (manager.id === id) {
      profile.bio = text(body.bio ?? old.bio ?? '',0,500);
      profile.interest = text(body.interest ?? old.interest ?? '',0,120);
    }
    await sql('UPDATE tl_accounts SET email=$1,profile=$2 WHERE id=$3', [profile.email,JSON.stringify(profile),id]);
    if (status !== old.status || profile.role !== old.role || profile.className !== old.className || profile.email !== old.email) {
      await sql('DELETE FROM tl_sessions WHERE user_id=$1 AND digest<>$2', [id,key]);
    }
    return profile;
  });
}
