import { SchoolError, check, who, required, sessionKey, cookie, authenticate, manageAccount } from './accounts.mjs';
import { configure, list, mutate, settings } from './school-data.mjs';

async function input(req) {
  check(/^application\/json(?:;|$)/i.test(req.headers['content-type'] || ''), 'Cần gửi JSON.',415);
  const chunks = [];
  let size = 0;
  for await (const part of req) {
    size += part.length;
    check(size <= 160000,'Dữ liệu quá dài.',413);
    chunks.push(part);
  }
  let body;
  try { body = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { check(false,'JSON không hợp lệ.'); }
  check(body && typeof body === 'object' && !Array.isArray(body),'Yêu cầu không hợp lệ.');
  return body;
}
function limiter() {
  const recent = new Map();
  return (id, limit) => {
    const now = Date.now();
    for (const [k,slot] of recent) if (slot.until < now) recent.delete(k);
    const slot = recent.get(id) || {until:now+60000,count:0};
    check(++slot.count<=limit && recent.size<10000, 'Quá nhiều yêu cầu. Vui lòng thử lại sau một phút.',429);
    recent.set(id,slot);
  };
}
const actions = ['register','setup','login','password','recover','logout'];
export function schoolHandler(db, env, send) {
  const publicURL = env.RENDER_EXTERNAL_URL || env.SCHOOL_ORIGIN;
  const secure = Boolean(publicURL);
  const limit = limiter();
  let busy = 0;
  return async (req,res,url) => {
    let hashing = false;
    try {
      const host = req.headers.host;
      const port = req.socket.localPort;
      const origin = secure ? new URL(publicURL).origin : 'http://' + host;
      const allowed = secure ? new URL(origin).host === host : ['127.0.0.1','localhost','[::1]'].some(h=>host === h+':'+port);
      check(allowed && (!secure || origin.startsWith('https://')), 'Địa chỉ máy chủ không hợp lệ.',403);
      check(!req.headers.origin || req.headers.origin === origin, 'Chỉ nhận yêu cầu cùng website.',403);
      check(!['cross-site','same-site'].includes(req.headers['sec-fetch-site']), 'Chỉ nhận yêu cầu cùng website.',403);
      check(db, 'Dịch vụ lớp học chưa kết nối cơ sở dữ liệu.',503);
      const path = url.pathname.slice('/api/school/'.length);
      const key = sessionKey(req,secure);
      const ok = data => send(res,200,data);
      if (req.method === 'GET') {
        if (path === 'health') {
          await db.sql('SELECT 1');
          return ok({ready:true});
        }
        const user = await who(db.sql,key);
        if (path === 'session') return ok({user,settings:await settings(db.sql)});
        if (path === 'list') return ok(await list(db.sql,user,url.searchParams.get('type')));
        if (path === 'export') {
          required(user,'admin');
          const data = {settings:await settings(db.sql)};
          for (const bucket of ['users','events','periods','timelines','causalityLinks','assignments','submissions','quizQuestions','quizResults','progress']) {
            data[bucket] = await list(db.sql,user,bucket);
          }
          return ok(data);
        }
        check(false,'Không tìm thấy dữ liệu.',404);
      }
      check(req.method === 'POST','Phương thức không hỗ trợ.',405);
      check(req.headers.origin === origin,'Thiếu địa chỉ gửi yêu cầu.',403);
      const body = await input(req);
      const ip = env.RENDER && req.headers['x-forwarded-for'] ? String(req.headers['x-forwarded-for']).split(',').at(-1).trim() : req.socket.remoteAddress;
      const accountWrite = body.type === 'users' && path === 'save';
      if (actions.includes(path) && path !== 'logout' || (accountWrite && !body.id)) {
        limit('account:'+ip,60);
        if (typeof body.email === 'string') limit('email:'+body.email.toLowerCase().trim().slice(0,180),12);
        check(busy < 4,'Máy chủ đang bận. Vui lòng thử lại.',429);
        busy++;
        hashing = true;
      }
      if (actions.includes(path)) {
        const result = await authenticate(db,key,path,body,env.TIMELINE_SETUP_HASH);
        if (result.token !== undefined) res.setHeader('Set-Cookie',cookie(result.token,secure));
        return ok(result.data);
      }
      check(path === 'settings' || path === 'save','Không tìm thấy thao tác.',404);
      const user = await who(db.sql,key);
      required(user);
      limit('write:'+user.id,150);
      check(body.fields && typeof body.fields === 'object' && !Array.isArray(body.fields),'Dữ liệu không hợp lệ.');
      if (accountWrite) return ok(await manageAccount(db,key,body.id,body.fields));
      const result = await db.write(async sql => {
        const current = await who(sql,key);
        required(current);
        if (path === 'settings') return configure(sql,current,body.fields);
        return mutate(sql,current,body.type,body.id,body.fields);
      });
      return ok(result);
    } catch (err) {
      if (!req.readableEnded) req.resume();
      if (err instanceof SchoolError) return send(res,err.status,{error:{message:err.message}});
      if (err.code === '23505') return send(res,409,{error:{message:err.constraint === 'tl_accounts_email_key' ? 'Email đã được đăng ký.' : 'Đã có bản ghi này. Vui lòng tải lại trang.'}});
      console.error('TimeLine school request:', err.code || err.name);
      return send(res,500,{error:{message:'Máy chủ chưa thể xử lý. Vui lòng thử lại.'}});
    } finally {
      if (hashing) busy--;
    }
  };
}
