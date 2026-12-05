const API = 'https://commons.wikimedia.org/w/api.php';

export function commonsSearchUrl(query, kind = 'image') {
  const url = new URL(API);
  url.searchParams.set('action','query');
  url.searchParams.set('list','search');
  url.searchParams.set('srnamespace','6');
  url.searchParams.set('srlimit','8');
  url.searchParams.set('srsearch',`${kind === 'video' ? 'filetype:video ' : 'filetype:bitmap '}${String(query || '').trim()}`);
  url.searchParams.set('format','json');
  url.searchParams.set('origin','*');
  return url.href;
}

const plain = value => String(value || '').replace(/<[^>]*>/g,' ').replace(/&nbsp;/gi,' ').replace(/&amp;/gi,'&').replace(/&#39;|&apos;/gi,"'").replace(/&quot;/gi,'"').replace(/\s+/g,' ').trim();
const safeUrl = (value, allowedHosts) => {
  try { const url = new URL(String(value)); return url.protocol === 'https:' && allowedHosts.includes(url.hostname) ? url.href : ''; }
  catch { return ''; }
};

export function normalizeCommonsMedia(page) {
  const info=page?.imageinfo?.[0];
  if (!page?.title || !info) return null;
  const video=/\.(?:webm|ogv|mp4)$/i.test(page.title) || /^video\//i.test(info.mime || '');
  const image=/\.(?:jpe?g|png|webp|gif)$/i.test(page.title) || /^image\//i.test(info.mime || '');
  if (!video && !image) return null;
  const file=safeUrl(video ? info.url : info.thumburl || info.url,['upload.wikimedia.org','thumb.wikimedia.org']);
  const source=safeUrl(info.descriptionurl,['commons.wikimedia.org']);
  if (!file || !source) return null;
  return {
    pageid:Number(page.pageid), title:plain(page.title.replace(/^File:/,'')),
    url:file, source, type:video?'video':'image', mime:String(info.mime || ''),
    license:plain(info.extmetadata?.LicenseShortName?.value || info.extmetadata?.UsageTerms?.value || 'Kiểm tra giấy phép trên trang nguồn'),
    author:plain(info.extmetadata?.Artist?.value || info.extmetadata?.Credit?.value || 'Chưa ghi tác giả'),
    description:plain(info.extmetadata?.ImageDescription?.value || page.title.replace(/^File:/,'')),
    duration:Number(info.duration) || null,
  };
}

export async function searchCommonsMedia(query, { fetcher=globalThis.fetch, kind='image', excludeIds=[], signal } = {}) {
  const term=String(query || '').trim();
  if (!term || typeof fetcher !== 'function' || signal?.aborted) return null;
  const fetchJson = async url => {
    const controller = new AbortController();
    const abort = () => controller.abort();
    if (signal?.aborted) return null;
    signal?.addEventListener('abort', abort, { once:true });
    const timeout = setTimeout(abort, 9000);
    try {
      const response = await fetcher(url, { signal:controller.signal });
      return response.ok ? await response.json() : null;
    } finally {
      clearTimeout(timeout);
      signal?.removeEventListener('abort', abort);
    }
  };
  try {
    const searchResponse=await fetchJson(commonsSearchUrl(term,kind));
    const results=searchResponse?.query?.search || [];
    const extensions=kind === 'video' ? /\.(?:webm|ogv|mp4)$/i : /\.(?:jpe?g|png|webp|gif)$/i;
    const candidates=results.filter(result=>extensions.test(result.title || '') && !excludeIds.includes(Number(result.pageid))).slice(0,3);
    for (const candidate of candidates) {
      if (signal?.aborted) return null;
      const infoUrl=new URL(API);
      infoUrl.searchParams.set('action','query'); infoUrl.searchParams.set('titles',candidate.title);
      infoUrl.searchParams.set('prop','imageinfo'); infoUrl.searchParams.set('iiprop','url|extmetadata|size');
      if (kind === 'image') infoUrl.searchParams.set('iiurlwidth','1600');
      infoUrl.searchParams.set('format','json'); infoUrl.searchParams.set('origin','*');
      const response=await fetchJson(infoUrl.href);
      if (!response || signal?.aborted) continue;
      const pages=response.query?.pages || {};
      const page=Object.values(pages).find(item=>Array.isArray(item.imageinfo));
      const normalized=normalizeCommonsMedia(page);
      if (normalized && normalized.type === kind) return normalized;
    }
  } catch { /* Commons is optional; local illustration remains available offline. */ }
  return null;
}
