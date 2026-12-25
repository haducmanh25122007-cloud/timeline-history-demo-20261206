/**
 * TimeLine: local device workspace and versioned public catalogue.
 * All mutations stay inside this browser. This module never sends submissions
 * to a school, LMS, teacher account, or a remote API.
 */
import { upgradeCatalog } from '../../js/catalog-upgrade.js';

const DATABASE_KEY = 'timeline-demo-database-v1';
const SESSION_KEY = 'timeline-demo-session-v1';
const MODE_KEY = 'timeline-demo-mode-v1';
const SCHEMA_VERSION = 1;
const MAX_IMPORT_BYTES = 5_000_000;
const MAX_COLLECTION_RECORDS = 3_000;
const COLLECTIONS = Object.freeze([
  'users',
  'periods',
  'events',
  'timelines',
  'causalityLinks',
  'quizQuestions',
  'quizResults',
  'assignments',
  'submissions',
  'notifications',
  'progress',
  'bookmarks',
]);
const REQUIRED = Object.freeze({
  users: ['name', 'email', 'role'],
  periods: ['name', 'startYear', 'endYear'],
  events: ['name', 'periodId', 'year', 'description'],
  timelines: ['title', 'periodId'],
  causalityLinks: ['fromEventId', 'toEventId', 'label'],
  quizQuestions: ['prompt', 'options', 'correctIndex'],
  quizResults: ['userId', 'score', 'total'],
  assignments: ['title', 'description', 'dueDate'],
  submissions: ['assignmentId', 'userId', 'content'],
  notifications: ['userId', 'title', 'message'],
  progress: ['userId', 'eventId'],
  bookmarks: ['userId', 'eventId'],
});

let database = null;
let seedDatabase = null;
let initPromise = null;
let sessionId = safeRead(SESSION_KEY) || null;
let mode = safeRead(MODE_KEY) || 'normal';
let memoryOnly = false;
let lastStored = null;
const listeners = new Set();

function safeRead(key) {
  try {
    return globalThis.localStorage?.getItem(key) || null;
  } catch {
    return null;
  }
}

function safeWrite(key, value) {
  try {
    if (!globalThis.localStorage) return false;
    globalThis.localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function safeRemove(key) {
  try {
    globalThis.localStorage?.removeItem(key);
  } catch {
    // Private browsing can deny storage; the in-memory session still works.
  }
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function fail(message, code = 'VALIDATION_ERROR') {
  const error = new Error(message);
  error.code = code;
  throw error;
}

function assertCollection(collection) {
  if (!COLLECTIONS.includes(collection)) {
    fail('Nhóm dữ liệu không hợp lệ.', 'UNKNOWN_COLLECTION');
  }
}

function normalizeSearch(text) {
  return String(text ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLocaleLowerCase('vi');
}

function notify(type, collection = null, record = null) {
  const detail = {
    type,
    collection,
    record: record ? clone(record) : null,
    memoryOnly,
  };
  for (const listener of listeners) {
    try {
      listener(detail);
    } catch (error) {
      console.warn('TimeLine listener:', error.message);
    }
  }
  if (typeof globalThis.dispatchEvent === 'function') {
    globalThis.dispatchEvent(new CustomEvent('timeline:data', { detail }));
  }
}

function persist(next) {
  if (safeRead(DATABASE_KEY) !== lastStored) {
    fail('Dữ liệu đã thay đổi ở thẻ khác. Sao chép nội dung đang nhập và tải lại trang.', 'STALE_DATA');
  }
  const text = JSON.stringify(next);
  if (!safeWrite(DATABASE_KEY, text)) fail('Không lưu được trên thiết bị. Kiểm tra dung lượng và quyền lưu trữ.', 'STORAGE_ERROR');
  lastStored = text;
  database = next;
  memoryOnly = false;
}

async function simulateRequest() {
  if (mode === 'loading') await new Promise(resolve => setTimeout(resolve, 950));
  if (mode === 'error') {
    fail('Không thể tải dữ liệu mô phỏng. Hãy chuyển sang trạng thái Bình thường rồi thử lại.', 'MOCK_NETWORK_ERROR');
  }
}

function requireNumber(value, label, min, max) {
  if (!Number.isFinite(Number(value)) || Number(value) < min || Number(value) > max) {
    fail(`${label} phải từ ${min} đến ${max}.`);
  }
}

function requireReference(db, collection, id, label) {
  if (!db[collection].some((record) => record.id === String(id))) {
    fail(`${label} không tồn tại. Vui lòng chọn lại.`);
  }
}

function validateRecord(collection, record, db, existingId = null) {
  if (!isObject(record)) fail('Bản ghi phải là một đối tượng dữ liệu.');
  if (typeof record.id !== 'string' || !record.id.trim() || record.id.length > 120) {
    fail('Mã bản ghi phải là chuỗi không rỗng, tối đa 120 ký tự.');
  }
  for (const field of REQUIRED[collection]) {
    const value = record[field];
    if (value === undefined || value === null || (typeof value === 'string' && !value.trim())) {
      fail(`Vui lòng điền trường ${field}.`);
    }
  }
  for (const [key, value] of Object.entries(record)) {
    if (['__proto__', 'constructor', 'prototype'].includes(key)) fail('Tên trường không hợp lệ.');
    if (typeof value === 'string' && value.length > 30_000) fail(`Trường ${key} quá dài.`);
  }
  if (collection === 'users') {
    if (!['student', 'teacher', 'admin'].includes(record.role)) fail('Vai trò không hợp lệ.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(record.email)) fail('Địa chỉ email chưa hợp lệ.');
    if (db.users.some((user) => user.id !== existingId && user.email.toLowerCase() === record.email.toLowerCase())) {
      fail('Email này đã có trong dữ liệu trên thiết bị.');
    }
    if (record.avgScore !== undefined) requireNumber(record.avgScore, 'Điểm trung bình', 0, 10);
  }
  if (collection === 'periods') {
    requireNumber(record.startYear, 'Năm bắt đầu', -4000, 2200);
    requireNumber(record.endYear, 'Năm kết thúc', -4000, 2200);
    if (Number(record.endYear) < Number(record.startYear)) fail('Năm kết thúc phải sau hoặc bằng năm bắt đầu.');
  }
  if (collection === 'events') {
    requireReference(db, 'periods', record.periodId, 'Giai đoạn');
    requireNumber(record.year, 'Năm sự kiện', -4000, 2200);
    if (record.image && !/^(\.?\/assets\/|https:\/\/)/i.test(record.image)) fail('Ảnh cần là tài nguyên nội bộ hoặc URL HTTPS.');
    if (record.source && !/^https:\/\//i.test(record.source)) fail('Nguồn đối chiếu cần dùng HTTPS.');
  }
  if (collection === 'timelines') {
    requireReference(db, 'periods', record.periodId, 'Giai đoạn');
    if (!Array.isArray(record.eventIds)) fail('Trục thời gian cần có danh sách sự kiện.');
    if (record.eventIds.length > 300) fail('Một trục thời gian chỉ nên chứa tối đa 300 sự kiện.');
    for (const id of record.eventIds) requireReference(db, 'events', id, 'Sự kiện');
  }
  if (collection === 'causalityLinks') {
    requireReference(db, 'events', record.fromEventId, 'Sự kiện nguyên nhân');
    requireReference(db, 'events', record.toEventId, 'Sự kiện kết quả');
    if (record.fromEventId === record.toEventId) fail('Hãy chọn hai sự kiện khác nhau.');
  }
  if (collection === 'quizQuestions') {
    if (!Array.isArray(record.options) || record.options.length < 2 || record.options.length > 6) {
      fail('Câu hỏi cần từ 2 đến 6 phương án.');
    }
    if (record.options.some((option) => typeof option !== 'string' || !option.trim())) fail('Các phương án không được để trống.');
    if (!Number.isInteger(Number(record.correctIndex)) || Number(record.correctIndex) < 0 || Number(record.correctIndex) >= record.options.length) {
      fail('Vui lòng chọn một đáp án đúng.');
    }
    if (record.eventId) requireReference(db, 'events', record.eventId, 'Sự kiện');
    if (record.periodId) requireReference(db, 'periods', record.periodId, 'Giai đoạn');
  }
  if (collection === 'quizResults') {
    requireReference(db, 'users', record.userId, 'Học sinh');
    requireNumber(record.total, 'Tổng số câu', 1, 1000);
    requireNumber(record.score, 'Điểm', 0, Number(record.total));
  }
  if (collection === 'assignments') {
    if (Number.isNaN(Date.parse(record.dueDate))) fail('Hạn nộp chưa hợp lệ.');
    if (record.points !== undefined) requireNumber(record.points, 'Điểm tối đa', 1, 100);
  }
  if (collection === 'submissions') {
    requireReference(db, 'assignments', record.assignmentId, 'Bài tập');
    requireReference(db, 'users', record.userId, 'Học sinh');
    if (record.content.trim().length < 10) fail('Bài viết cần ít nhất 10 ký tự.');
    if (record.score !== undefined && record.score !== null && record.score !== '') requireNumber(record.score, 'Điểm', 0, 10);
  }
  if (['notifications', 'progress', 'bookmarks'].includes(collection)) {
    requireReference(db, 'users', record.userId, 'Tài khoản');
  }
  if (['progress', 'bookmarks'].includes(collection)) requireReference(db, 'events', record.eventId, 'Sự kiện');
  return record;
}

function validateDatabase(candidate) {
  if (!isObject(candidate)) fail('Tệp nhập phải chứa đối tượng JSON.');
  if (JSON.stringify(candidate).length > MAX_IMPORT_BYTES) fail('Dữ liệu nhập vượt quá giới hạn 5 MB.');
  const clean = { meta: { ...candidate.meta, schemaVersion: SCHEMA_VERSION } };
  for (const collection of COLLECTIONS) {
    if (!Array.isArray(candidate[collection])) fail(`Thiếu danh sách ${collection}.`);
    if (candidate[collection].length > MAX_COLLECTION_RECORDS) fail(`${collection} có quá nhiều bản ghi.`);
    clean[collection] = candidate[collection].map((record) => clone(record));
    const ids = clean[collection].map((record) => record.id);
    if (new Set(ids).size !== ids.length) fail(`Có mã bản ghi trùng trong ${collection}.`);
  }
  for (const collection of COLLECTIONS) {
    for (const record of clean[collection]) validateRecord(collection, record, clean, record.id);
  }
  return clean;
}

// The seed doubles as a classroom fixture for courses and tests. New learners
// start without the fictional grades, assignments, notifications and bookmarks.
function freshWorkspace() {
  const db = clone(seedDatabase);
  db.meta.workspace = 'personal';
  db.meta.title = 'TimeLine — Không gian trên thiết bị';
  db.meta.disclaimer = 'Học liệu có nguồn riêng. Dữ liệu học tập chỉ lưu trên thiết bị này.';
  const labels = { student: 'Người học', teacher: 'Giáo viên', admin: 'Quản lý thiết bị' };
  db.users = db.users.filter(user => user.id === user.role + '-1').map(user => ({
    ...user, name: labels[user.role], email: user.role + '@device.invalid',
    className: user.role === 'admin' ? '' : 'Lớp chung', avgScore: 0, isDemo: false, deviceProfile: true,
  }));
  for (const name of ['quizResults', 'assignments', 'submissions', 'progress', 'bookmarks', 'notifications']) {
    db[name] = [];
  }
  return db;
}

async function init() {
  if (database) return clone(database);
  if (initPromise) return initPromise;
  initPromise = (async () => {
    const response = await fetch(new URL('../assets/data/seed.json?v=4.2.0', import.meta.url), { cache: 'no-cache' });
    if (!response.ok) fail('Không tìm thấy dữ liệu mẫu. Hãy chạy trang bằng máy chủ HTTP.', 'SEED_LOAD_ERROR');
    seedDatabase = validateDatabase(await response.json());
    const stored = safeRead(DATABASE_KEY);
    lastStored = stored;
    if (stored) {
      try {
        const parsed = JSON.parse(stored);
        const previous = validateDatabase(parsed);
        database = previous;
        try {
          database = validateDatabase(await upgradeCatalog(previous, seedDatabase));
        } catch (upgradeError) {
          // A catalog failure must never erase an existing learner workspace.
          console.warn('TimeLine giữ nguyên dữ liệu học tập:', upgradeError.message);
        }
      } catch (error) {
        console.warn('TimeLine giữ riêng dữ liệu không đọc được:', error.message);
        if (!safeWrite(DATABASE_KEY + ':recovery:' + Date.now(), stored)) {
          fail('Chưa thể sao lưu dữ liệu cũ. Kiểm tra bộ nhớ trên thiết bị rồi thử lại.');
        }
        database = freshWorkspace();
      }
    } else {
      database = freshWorkspace();
    }
    const text = JSON.stringify(database);
    if (text !== stored && safeRead(DATABASE_KEY) === stored) {
      memoryOnly = !safeWrite(DATABASE_KEY, text);
      if (!memoryOnly) lastStored = text;
    }
    return clone(database);
  })().catch((error) => {
    initPromise = null;
    throw error;
  });
  return initPromise;
}

// Shared worksheets must use the same published edition on both devices.
// A teacher's local edits remain in the editable library, never in a shared link.
async function practiceEvents() {
  if (!database) await init();
  await simulateRequest();
  return mode === 'empty' ? [] : clone(seedDatabase.events);
}

async function list(collection, filters = {}) {
  assertCollection(collection);
  if (!database) await init();
  await simulateRequest();
  if (mode === 'empty') return [];
  let records = database[collection];
  if (filters.includeArchived !== true && filters.status !== 'archived') {
    records = records.filter((record) => record.status !== 'archived');
  }
  for (const [key, value] of Object.entries(filters)) {
    if (['search', 'includeArchived', 'limit', 'sortBy', 'order'].includes(key) || value === '' || value === null || value === undefined || value === 'all') continue;
    records = records.filter((record) => String(record[key]) === String(value));
  }
  if (filters.search) {
    const term = normalizeSearch(filters.search);
    records = records.filter((record) => normalizeSearch(Object.values(record).filter((value) => typeof value === 'string' || Array.isArray(value)).join(' ')).includes(term));
  }
  if (filters.sortBy) {
    const direction = filters.order === 'desc' ? -1 : 1;
    records = [...records].sort((a, b) => {
      const left = a[filters.sortBy];
      const right = b[filters.sortBy];
      if (typeof left === 'number' && typeof right === 'number') return (left - right) * direction;
      return String(left ?? '').localeCompare(String(right ?? ''), 'vi', { numeric: true }) * direction;
    });
  }
  if (filters.limit) records = records.slice(0, Math.max(0, Math.min(Number(filters.limit), MAX_COLLECTION_RECORDS)));
  return clone(records);
}

async function get(collection, id) {
  assertCollection(collection);
  if (!database) await init();
  await simulateRequest();
  if (mode === 'empty') return null;
  const record = database[collection].find((item) => item.id === String(id));
  return record ? clone(record) : null;
}

async function create(collection, input) {
  assertCollection(collection);
  if (!database) await init();
  await simulateRequest();
  if (!isObject(input)) fail('Dữ liệu tạo mới chưa hợp lệ.');
  if (database[collection].length >= MAX_COLLECTION_RECORDS) fail('Đã đạt giới hạn dữ liệu trên thiết bị.');
  const now = new Date().toISOString();
  const record = {
    status: 'active',
    ...clone(input),
    id: input.id ? String(input.id) : `${collection}-${globalThis.crypto?.randomUUID?.() || Date.now().toString(36) + Math.random().toString(36).slice(2)}`,
    createdAt: now,
    updatedAt: now,
  };
  if (collection === 'timelines' && !record.eventIds) record.eventIds = [];
  if (database[collection].some((item) => item.id === record.id)) fail('Mã dữ liệu đã tồn tại.');
  validateRecord(collection, record, database);
  persist({ ...database, [collection]: [...database[collection], record] });
  notify('create', collection, record);
  return clone(record);
}

async function update(collection, id, patch) {
  assertCollection(collection);
  if (!database) await init();
  await simulateRequest();
  if (!isObject(patch)) fail('Dữ liệu cập nhật chưa hợp lệ.');
  const index = database[collection].findIndex((record) => record.id === String(id));
  if (index < 0) fail('Không tìm thấy bản ghi cần sửa.', 'NOT_FOUND');
  const previous = database[collection][index];
  const record = {
    ...previous,
    ...clone(patch),
    id: previous.id,
    createdAt: previous.createdAt,
    updatedAt: new Date().toISOString(),
  };
  validateRecord(collection, record, database, previous.id);
  const rows = [...database[collection]];
  rows[index] = record;
  persist({ ...database, [collection]: rows });
  notify('update', collection, record);
  return clone(record);
}

async function archive(collection, id) {
  return update(collection, id, { status: 'archived', archivedAt: new Date().toISOString() });
}

async function reset() {
  await init();
  persist(freshWorkspace());
  mode = 'normal';
  safeWrite(MODE_KEY, mode);
  if (sessionId && !database.users.some((user) => user.id === sessionId)) logout();
  notify('reset');
  return clone(database);
}

async function exportData() {
  await init();
  return clone(database);
}

async function importData(input) {
  await init();
  let candidate;
  try {
    candidate = typeof input === 'string' ? JSON.parse(input) : clone(input);
  } catch {
    fail('Không thể đọc JSON. Hãy kiểm tra định dạng tệp.');
  }
  const validated = validateDatabase(candidate);
  persist(validated);
  if (sessionId && !database.users.some((user) => user.id === sessionId)) logout();
  notify('import');
  return clone(database);
}

function currentUser() {
  if (!database || !sessionId) return null;
  const user = database.users.find((item) => item.id === sessionId && !['archived', 'disabled'].includes(item.status));
  return user ? clone(user) : null;
}

function setUser(id) {
  if (!database) fail('Vui lòng chờ dữ liệu sẵn sàng.', 'NOT_READY');
  const user = database.users.find((item) => item.id === String(id));
  if (!user || ['archived', 'disabled'].includes(user.status)) fail('Hồ sơ không khả dụng.');
  if (!safeWrite(SESSION_KEY, user.id)) fail('Trình duyệt đang chặn lưu hồ sơ. Hãy bật lưu trữ trên thiết bị.');
  sessionId = user.id;
  notify('session');
  return clone(user);
}

function logout() {
  sessionId = null;
  safeRemove(SESSION_KEY);
  notify('session');
}

function stateMode(value = 'normal') {
  if (!['normal', 'loading', 'error', 'empty'].includes(value)) fail('Trạng thái mô phỏng không hợp lệ.');
  mode = value;
  safeWrite(MODE_KEY, mode);
  notify('mode');
  return mode;
}

function getMode() {
  return mode;
}

function subscribe(listener) {
  if (typeof listener !== 'function') fail('Hàm theo dõi chưa hợp lệ.');
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const api = Object.freeze({
  init,
  practiceEvents,
  list,
  get,
  create,
  update,
  archive,
  remove: archive,
  reset,
  exportData,
  importData,
  currentUser,
  setUser,
  logout,
  stateMode,
  getMode,
  subscribe,
  collections: COLLECTIONS,
  hasExamples: () => database?.meta?.workspace !== 'personal' && database?.users.some(user => user.isDemo),
  isMemoryOnly: () => memoryOnly,
});

export default api;
