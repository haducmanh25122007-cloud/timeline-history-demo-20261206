/**
 * Human-selected films. IDs were read from the named official source pages on
 * 2026-12-06. No search result is automatically assigned to an event or lesson.
 * UNESCO films remain hosted by their rights holders; they are not redistributed.
 * Consumers must create the iframe only after an explicit play action.
 */
const selections = [
  {
    id: 'hue-unesco', title: 'Cố đô Huế · UNESCO / TBS',
    youtubeId: 'v5XQ59fiSVY',
    source: 'https://whc.unesco.org/en/list/678/video/',
    caption: 'Phim giới thiệu di sản Cố đô Huế do UNESCO/TBS công bố; là góc nhìn di sản đương đại, không phải phim quay thời Nguyễn hoặc buổi ghi danh năm 1993.',
    kind: 'Phim giới thiệu di sản', author: 'UNESCO / TBS',
    license: '© TBS · xem qua trình phát gốc', licenseUrl: 'https://whc.unesco.org/en/disclaimer/',
    poster: './assets/history-media/hue.webp', eventIds: ['e80'],
    lessonIds: ['g10-17', 'g10-18', 'g11-11'], contextual: true,
  },
  {
    id: 'hoian-unesco', title: 'Phố cổ Hội An · UNESCO / NHK',
    youtubeId: 'N0BIcOTSD9k',
    source: 'https://whc.unesco.org/en/list/948/video/',
    caption: 'UNESCO/NHK giới thiệu kiến trúc và dấu ấn giao thương của Hội An. Phim di sản đương đại; không phải bản ghi buổi ghi danh UNESCO năm 1999.',
    kind: 'Phim giới thiệu di sản', author: 'UNESCO / NHK',
    license: '© NHK · xem qua trình phát gốc', licenseUrl: 'https://whc.unesco.org/en/disclaimer/',
    poster: './assets/history-media/hoian.webp', eventIds: ['e84'],
    lessonIds: ['g10-04', 'g10-22'], contextual: true,
  },
  {
    id: 'myson-unesco', title: 'Thánh địa Mỹ Sơn · UNESCO / NHK',
    youtubeId: 'ZNkXdSmTJkQ',
    source: 'https://whc.unesco.org/en/list/949/video/',
    caption: 'Phim di sản UNESCO/NHK về đền tháp Mỹ Sơn và văn minh Chăm-pa; hình ảnh các di tích còn lại, không phải phim quay trong thế kỷ IV–XIII.',
    kind: 'Phim giới thiệu di sản', author: 'UNESCO / NHK',
    license: '© NHK · xem qua trình phát gốc', licenseUrl: 'https://whc.unesco.org/en/disclaimer/',
    poster: './assets/history-media/myson.webp', eventIds: ['e132'],
    lessonIds: ['g10-15', 'g11-14'], contextual: true,
  },
  {
    id: 'angkor-unesco', title: 'Angkor · UNESCO / TBS',
    youtubeId: 'KKEW_etByJo',
    source: 'https://whc.unesco.org/en/list/668/video/',
    caption: 'UNESCO/TBS giới thiệu di sản Angkor, trong đó có Angkor Wat. Phim quan sát và diễn giải di tích đương đại; không phải hình ảnh thời xây dựng.',
    kind: 'Phim giới thiệu di sản', author: 'UNESCO / TBS',
    license: '© TBS · xem qua trình phát gốc', licenseUrl: 'https://whc.unesco.org/en/disclaimer/',
    poster: './assets/history-media/angkor.webp', eventIds: ['e124'],
    lessonIds: ['g10-12', 'g10-13'], contextual: true,
  },
  {
    id: 'nubia-unesco', title: 'Bảo tồn Abu Simbel · UNESCO',
    youtubeId: 'xjvDueIYnqc',
    source: 'https://whc.unesco.org/en/list/88/video/',
    caption: 'Phim UNESCO về chiến dịch bảo tồn các đền Abu Simbel ở Ai Cập. Dùng như trường hợp nghiên cứu bảo tồn di sản; không mô tả việc xây kim tự tháp Giza.',
    kind: 'Phim giải thích về bảo tồn', author: 'UNESCO',
    license: '© UNESCO · xem qua trình phát gốc', licenseUrl: 'https://whc.unesco.org/en/disclaimer/',
    poster: './assets/history-media/abusimbel.webp', eventIds: [],
    lessonIds: ['g10-03', 'g10-05'], contextual: true,
  },
  {
    id: 'apollo-nasa', title: 'Apollo 11 · Tư liệu hạ cánh Mặt Trăng',
    youtubeId: 'FlpstXNjImY',
    source: 'https://www.youtube.com/watch?v=FlpstXNjImY',
    caption: 'NASA phát lại tư liệu hạ cánh Apollo 11 năm 1969 vào ngày 20/7/2019. Phim tiếng Anh; ngày tải lên không phải ngày diễn ra sự kiện.',
    kind: 'Phim tư liệu được phát lại', author: 'NASA',
    license: 'NASA · phạm vi công cộng tại Hoa Kỳ, trừ nội dung có ghi riêng',
    licenseUrl: 'https://www.nasa.gov/nasa-brand-center/images-and-media/',
    poster: './assets/history-media/apollo.webp', eventIds: ['e102'],
    lessonIds: ['g10-11'], contextual: false,
  },
];

export const curatedVideos = Object.freeze(selections.map((film) => Object.freeze({
  ...film,
  type: 'youtube',
  embedUrl: `https://www.youtube-nocookie.com/embed/${film.youtubeId}?rel=0`,
  watchUrl: `https://www.youtube.com/watch?v=${film.youtubeId}`,
  checkedAt: '2026-12-06',
  eventIds: Object.freeze([...film.eventIds]),
  lessonIds: Object.freeze([...film.lessonIds]),
})));

/** Exact IDs only: sharing a period is never enough to attach a film. */
export function eventVideo(event) {
  return event?.id ? curatedVideos.find((film) => film.eventIds.includes(event.id)) || null : null;
}

/** A film is shown only for an explicitly edited lesson or its linked event. */
export function lessonVideo(lesson, events = []) {
  if (!lesson?.id) return null;
  const exact = curatedVideos.find((film) => film.lessonIds.includes(lesson.id));
  if (exact) return exact;
  const ids = Array.isArray(lesson.eventIds) ? lesson.eventIds : [];
  return curatedVideos.find((film) => film.eventIds.some((id) => ids.includes(id) && events.some((event) => event.id === id))) || null;
}
