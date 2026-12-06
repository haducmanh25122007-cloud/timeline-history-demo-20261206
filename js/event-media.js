/** Checked image selections are local assets; optional Commons search is separate. */
let items = [];
let pending;

export function setMediaManifest(manifest) {
  items = (Array.isArray(manifest?.items) ? manifest.items : []).filter(item =>
    typeof item.id === 'string' && /^\.\/assets\/[a-zA-Z0-9_./-]+\.(?:jpg|jpeg|png|webp)$/i.test(item.url || '') &&
    !item.url.includes('..') && /^https:\/\/(?:commons\.wikimedia\.org|www\.nasa\.gov|nasa\.gov)\//.test(item.source || '') &&
    typeof item.caption === 'string' && typeof item.license === 'string');
  return items.length;
}

export async function loadMediaManifest({fetcher = globalThis.fetch} = {}) {
  if (!pending) pending = (async () => {
    try {
      const response = await fetcher('./assets/data/media-manifest.json');
      if (response.ok) setMediaManifest(await response.json());
    } catch { /* Existing local illustration remains available if manifest is unavailable. */ }
    return items;
  })();
  return pending;
}

export function curatedEventMedia(event) {
  if (!event) return null;
  const exact = items.find(item => item.id === event.mediaId) || items.find(item => item.eventIds?.includes(event.id));
  const media = exact || items.find(item => item.periodIds?.includes(event.periodId));
  if (!media) return null;
  return {...media, contextual:!exact,
    caption: exact ? media.caption : `Tư liệu cùng chủ đề của giai đoạn; không phải ảnh trực tiếp của sự kiện “${event.name}”. ${media.caption}`};
}

export function mediaById(id) { return items.find(item => item.id === id) || null; }
export function eventImage(event) { return curatedEventMedia(event)?.url || event?.image || './assets/archive.svg'; }
export function eventImageAlt(event) { return curatedEventMedia(event)?.caption || `Đồ họa minh họa cho ${event?.name || 'sự kiện'}; không phải ảnh tư liệu gốc.`; }

export function imageCreditMarkup(event, escape) {
  const media = curatedEventMedia(event);
  if (!media) return '<p class="study-source-note">Đồ họa minh họa; chưa có ảnh tư liệu tuyển chọn cho hồ sơ này.</p>';
  return `<p class="study-source-note" data-image-credit><strong>${escape(media.kind)}</strong> · ${escape(media.caption)}<br>${escape(media.author)} · <a href="${escape(media.source)}" target="_blank" rel="noopener noreferrer">Hồ sơ ảnh</a> · <a href="${escape(media.licenseUrl)}" target="_blank" rel="noopener noreferrer">${escape(media.license)}</a>. Thu nhỏ theo tỷ lệ; giao diện có thể cắt khung hiển thị.</p>`;
}
