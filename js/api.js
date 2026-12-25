// Trình duyệt chỉ giữ hồ sơ công khai của phiên. Máy chủ cấp và kiểm tra cookie.
let user = null;
let settings = {};
const publicLists = ['events','periods','timelines','causalityLinks','quizQuestions'];
const cache = new Map();
let catalog;

async function request(path, body) {
  const options = {credentials:'same-origin', cache:'no-store'};
  if (body) {
    options.method = 'POST';
    options.headers = {'Content-Type':'application/json'};
    options.body = JSON.stringify(body);
  }
  let response;
  try { response = await fetch('./api/school/' + path, options); }
  catch { throw new Error('Chưa thể kết nối máy chủ. Kiểm tra mạng rồi thử lại.'); }
  const data = await response.json().catch(() => null);
  if (response.status === 401 && user && path !== 'login' && path !== 'password') {
    user = null;
    cache.clear();
    location.replace('./login.html?expired=1');
  }
  if (!response.ok || !data) throw new Error(data?.error?.message || 'Chưa tải được dữ liệu. Hãy thử lại.');
  return data;
}
async function init() {
  const session = await request('session');
  user = session.user;
  settings = session.settings;
  cache.clear();
}
async function auth(action, fields) {
  const result = await request(action,fields);
  if ('user' in result) user = result.user;
  cache.clear();
  return result;
}
async function list(type) {
  if (!user && !publicLists.includes(type)) return [];
  if (!cache.has(type)) {
    const promise = request('list?type=' + encodeURIComponent(type)).catch(error=>{
      cache.delete(type);
      throw error;
    });
    cache.set(type,promise);
  }
  const rows = await cache.get(type);
  if (type === 'assignments') return rows.map(row => ({...row,allowLate:settings.allowLate}));
  return rows.slice();
}
async function save(type,id,fields) {
  const rows = id && cache.has(type) ? await cache.get(type) : [];
  const previous = id && (rows.find(row=>row.id === id) || (type==='users' && id===user?.id ? user : null));
  const item = await request('save', {type,id,fields:{...fields,version:previous?.updatedAt}});
  cache.delete(type);
  if (type === 'users' && user?.id === item.id) user = item;
  return item;
}
// A shared worksheet uses a fixed published edition, even after a teacher edits the catalogue.
async function practiceEvents() {
  if (!catalog) {
    const response = await fetch('./assets/data/seed.json');
    if (!response.ok) throw new Error('Không tải được học liệu gốc.');
    catalog = (await response.json()).events;
  }
  return catalog;
}
export const api = {
  init, auth, list, practiceEvents,
  currentUser: () => user,
  settings: () => settings,
  async configure(fields) { settings = await request('settings',{fields}); },
  create: (type,fields) => save(type,null,fields),
  update: save,
  archive: (type,id) => save(type,id,{status:'archived'}),
  exportData: () => request('export'),
  logout: () => auth('logout',{}),
};
