/** Public gateway origin only. API keys belong in the server environment. */
export const AI_API_BASE_URL = '';
// Qoder Sites packages use /functions/v1/app/ai; local Node keeps /api/ai.
export const AI_API_PATH_PREFIX = '/api/ai';

function httpLoopback(url) {
  return url.protocol === 'http:' && ['localhost','127.0.0.1','[::1]'].includes(url.hostname);
}

/** Keep an empty setting project-relative; reject unsafe or ambiguous gateways. */
export function aiApiEndpoint(endpoint, {baseUrl = AI_API_BASE_URL, pathPrefix = AI_API_PATH_PREFIX, pageUrl = globalThis.location?.href || 'https://timeline.invalid/'} = {}) {
  if (!['status','chat'].includes(endpoint)) throw new TypeError('Yêu cầu kết nối AI chưa hợp lệ.');
  if (!['/api/ai','/functions/v1/app/ai'].includes(pathPrefix)) throw new TypeError('Đường dẫn kết nối AI chưa hợp lệ.');
  if (typeof baseUrl !== 'string') throw new TypeError('Địa chỉ kết nối AI của website chưa hợp lệ.');
  const configured = baseUrl.trim();
  if (!configured) return `.${pathPrefix}/${endpoint}`;
  try {
    if (!/^https?:\/\/[^/?#]+\/?$/i.test(configured) || /[\\\s@]/.test(configured)) throw new Error();
    const gateway = new URL(configured);
    const page = new URL(pageUrl);
    if (gateway.username || gateway.password || gateway.pathname !== '/' || gateway.search || gateway.hash) throw new Error();
    if (gateway.protocol !== 'https:' && !(httpLoopback(gateway) && httpLoopback(page))) throw new Error();
    return `${gateway.origin}${pathPrefix}/${endpoint}`;
  } catch {
    throw new TypeError('Địa chỉ kết nối AI của website chưa hợp lệ.');
  }
}
