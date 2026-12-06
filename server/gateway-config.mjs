import { isIP } from 'node:net';
import { AIServiceError } from './ai-service.mjs';

const loopbackNames = new Set(['localhost','127.0.0.1','[::1]']);

function configuredOrigin(value, name) {
  let url;
  try { url = new URL(value); } catch { throw new Error(`${name} cần là origin HTTPS hợp lệ, không kèm đường dẫn.`); }
  if (!/^https?:\/\/[^/?#]+\/?$/i.test(value) || url.username || url.password || url.pathname !== '/' || url.search || url.hash ||
      !(url.protocol === 'https:' || url.protocol === 'http:' && loopbackNames.has(url.hostname))) {
    throw new Error(`${name} cần là origin HTTPS, không kèm tài khoản, đường dẫn, query hoặc fragment; HTTP chỉ dùng tại máy.`);
  }
  return url.origin;
}

export function readListenHost(value = '127.0.0.1') {
  const host = String(value || '127.0.0.1').trim().toLowerCase();
  if (host !== 'localhost' && !isIP(host)) throw new Error('HOST cần là địa chỉ IP hoặc localhost, ví dụ 127.0.0.1 hoặc 0.0.0.0.');
  return host;
}

/** Configuration contains public addresses only; model credentials stay in the AI service. */
export function readGatewayConfig(env = {}) {
  const publicValue = String(env.AI_PUBLIC_ORIGIN || env.RENDER_EXTERNAL_URL || '').trim();
  const publicOrigin = publicValue ? configuredOrigin(publicValue,'AI_PUBLIC_ORIGIN') : '';
  const allowedOrigins = new Set(publicOrigin ? [publicOrigin] : []);
  const extra = String(env.AI_ALLOWED_ORIGINS || '').trim();
  if (extra) {
    for (const entry of extra.split(',')) {
      if (!entry.trim()) throw new Error('AI_ALLOWED_ORIGINS chứa origin trống.');
      allowedOrigins.add(configuredOrigin(entry.trim(),'AI_ALLOWED_ORIGINS'));
    }
  }
  return {host:readListenHost(env.HOST),publicOrigin,publicHost:publicOrigin ? new URL(publicOrigin).host : '',allowedOrigins};
}

const forbidden = message => new AIServiceError('FORBIDDEN_ORIGIN',message,403);

/** Never trust forwarded Host/Origin headers; deployment must name its actual public host. */
export function verifyGatewayRequest(req, res, config) {
  res.setHeader('Vary','Origin');
  const port = req.socket.localPort;
  const localHosts = new Set([`127.0.0.1:${port}`,`localhost:${port}`,`[::1]:${port}`]);
  const host = String(req.headers.host || '').toLowerCase();
  const local = localHosts.has(host);
  if (!local && (!config.publicHost || host !== config.publicHost)) throw forbidden('Địa chỉ máy chủ chưa được cho phép.');

  const origin = req.headers.origin;
  if (origin !== undefined && (typeof origin !== 'string' ||
      !(local && origin === `http://${host}`) && !config.allowedOrigins.has(origin))) {
    throw forbidden('Website gửi yêu cầu AI chưa được cho phép.');
  }
  if (req.headers['sec-fetch-site'] === 'cross-site' && (!origin || !config.allowedOrigins.has(origin))) {
    throw forbidden('Website gửi yêu cầu AI chưa được cho phép.');
  }
  if (!origin && (req.method === 'OPTIONS' || !local && req.method === 'POST')) {
    throw forbidden('Yêu cầu AI cần có origin của website đã cấu hình.');
  }
  if (origin) res.setHeader('Access-Control-Allow-Origin',origin);
}

export function sendGatewayPreflight(req, res, method) {
  if (req.headers['access-control-request-method'] !== method) {
    throw new AIServiceError('METHOD_NOT_ALLOWED','Phương thức yêu cầu trước chưa được hỗ trợ.',405);
  }
  const requestedHeaders = String(req.headers['access-control-request-headers'] || '').toLowerCase().split(',').map(value => value.trim()).filter(Boolean);
  if (requestedHeaders.some(value => value !== 'content-type' && value !== 'accept')) {
    throw forbidden('Header yêu cầu trước chưa được cho phép.');
  }
  res.writeHead(204,{
    'Access-Control-Allow-Methods':'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers':'Content-Type, Accept',
    'Access-Control-Max-Age':'600',
    'Cache-Control':'no-store',
  });
  res.end();
}
