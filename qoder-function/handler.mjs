import { createAIService, readAIConfig, AIServiceError, AI_LIMITS } from '../server/ai-service.mjs';
import { buildHistoryContext } from '../server/history-context.mjs';

const responseHeaders = Object.freeze({
  'Content-Type':'application/json; charset=utf-8',
  'Cache-Control':'no-store',
  'X-Content-Type-Options':'nosniff',
  Vary:'Origin',
});

function json(status, value) {
  return new Response(JSON.stringify(value), {status, headers:responseHeaders});
}

export function validatePublicOrigin(value = '') {
  if (!value) return '';
  const url = new URL(value);
  const loopback = ['localhost','127.0.0.1','[::1]'].includes(url.hostname);
  if (!/^https?:\/\/[^/?#]+\/?$/i.test(value) || /[\\\s@]/.test(value) || url.username || url.password ||
      url.pathname !== '/' || url.search || url.hash || !(url.protocol === 'https:' || url.protocol === 'http:' && loopback)) {
    throw new TypeError('Origin của website cần là HTTPS, không kèm đường dẫn hoặc tài khoản.');
  }
  return url.origin;
}

function verifyOrigin(request, url, publicOrigin) {
  const origin = request.headers.get('origin');
  if (origin !== null && origin !== publicOrigin && origin !== url.origin) {
    throw new AIServiceError('FORBIDDEN_ORIGIN','Website gửi yêu cầu AI chưa được cho phép.',403);
  }
  if (request.method === 'POST' || request.method === 'OPTIONS') {
    if (!origin) throw new AIServiceError('FORBIDDEN_ORIGIN','Yêu cầu AI cần được gửi từ website này.',403);
  }
  if (request.headers.get('sec-fetch-site') === 'cross-site' && (!origin || origin !== publicOrigin)) {
    throw new AIServiceError('FORBIDDEN_ORIGIN','Website gửi yêu cầu AI chưa được cho phép.',403);
  }
}

async function readJSON(request) {
  if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type') || '')) {
    throw new AIServiceError('UNSUPPORTED_MEDIA_TYPE','Yêu cầu AI cần dùng application/json.',415);
  }
  const declared = Number(request.headers.get('content-length'));
  if (Number.isFinite(declared) && declared > AI_LIMITS.bodyBytes) {
    await request.body?.cancel().catch(() => {});
    throw new AIServiceError('BODY_TOO_LARGE','Câu hỏi và lịch sử hội thoại vượt giới hạn.',413);
  }
  const reader = request.body?.getReader();
  if (!reader) throw new AIServiceError('INVALID_JSON','Dữ liệu câu hỏi chưa đúng định dạng JSON.',400);
  const chunks = [];
  let size = 0;
  try {
    for (;;) {
      const {done,value} = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > AI_LIMITS.bodyBytes) {
        await reader.cancel().catch(() => {});
        throw new AIServiceError('BODY_TOO_LARGE','Câu hỏi và lịch sử hội thoại vượt giới hạn.',413);
      }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk,offset); offset += chunk.byteLength; }
  try { return JSON.parse(new TextDecoder().decode(bytes)); }
  catch { throw new AIServiceError('INVALID_JSON','Dữ liệu câu hỏi chưa đúng định dạng JSON.',400); }
}

/**
 * Native Fetch handler; no Node server, filesystem access, forwarded identity or browser keys.
 * @param {object} [options]
 * @param {Record<string, string>} [options.env]
 * @param {{events: Array<Record<string, unknown>>, lessons: Array<Record<string, unknown>>}} [options.catalog]
 * @param {string} [options.publicOrigin]
 * @param {typeof globalThis.fetch} [options.fetcher]
 * @param {typeof buildHistoryContext} [options.buildContext]
 * @param {() => number} [options.now]
 */
export function createRequestHandler({env = {}, catalog = {events:[],lessons:[]}, publicOrigin = '',
  fetcher = globalThis.fetch, buildContext = buildHistoryContext, now = Date.now} = {}) {
  const siteOrigin = validatePublicOrigin(publicOrigin);
  const service = createAIService({config:readAIConfig({AI_PROVIDER:'gemini',...env}),catalog,fetcher,buildContext});
  // These are per-isolate demo limits, not durable per-user billing quotas.
  let active = 0;
  let windowStart = now();
  let count = 0;
  return async function handleRequest(request) {
    let reserved = false;
    try {
      const url = new URL(request.url);
      // The Qoder gateway rewrites the logical app name but preserves the suffix.
      const route = url.pathname.match(/\/ai\/(status|chat)$/)?.[1];
      if (!route) throw new AIServiceError('NOT_FOUND','Không có API này.',404);
      verifyOrigin(request,url,siteOrigin);
      const method = route === 'status' ? 'GET' : 'POST';
      if (request.method === 'OPTIONS') {
        if (request.headers.get('access-control-request-method') !== method) {
          throw new AIServiceError('METHOD_NOT_ALLOWED','Phương thức chưa được hỗ trợ.',405);
        }
        const requested = (request.headers.get('access-control-request-headers') || '').toLowerCase().split(',').map(x => x.trim()).filter(Boolean);
        if (requested.some(name => !['content-type','accept'].includes(name))) {
          throw new AIServiceError('FORBIDDEN_ORIGIN','Header yêu cầu trước chưa được cho phép.',403);
        }
        return new Response(null,{status:204,headers:{...responseHeaders,'Access-Control-Allow-Methods':'GET, POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type, Accept'}});
      }
      if (request.method !== method) throw new AIServiceError('METHOD_NOT_ALLOWED','Phương thức chưa được hỗ trợ.',405);
      if (route === 'status') return json(200,service.status());
      const current = now();
      if (current - windowStart >= 60000) { windowStart = current; count = 0; }
      if (count >= 12 || active >= 4) throw new AIServiceError('RATE_LIMITED','Đang có nhiều yêu cầu. Hãy đợi một chút rồi thử lại.',429);
      count++; active++; reserved = true;
      const input = await readJSON(request);
      return json(200,await service.chat(input,{signal:request.signal}));
    } catch (error) {
      const safe = error instanceof AIServiceError ? error : new AIServiceError('INTERNAL_ERROR','Máy chủ AI chưa xử lý được yêu cầu. Vui lòng thử lại.',500);
      return json(safe.status,{error:{code:safe.code,message:safe.message}});
    } finally { if (reserved) active--; }
  };
}
