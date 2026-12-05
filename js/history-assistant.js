const STOP_WORDS = new Set('va la cua cho trong nao khi nhung cac mot ve the gi dien ra tai sao the nao y nghia dien bien tac dong su kien history event da duoc dieu hay toi ban biet tim hieu lich nam ngay when what why how which happened did does is are the of in on at to an'.split(' '));

export function normalizeHistoryText(value) {
  return String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLocaleLowerCase('vi').replace(/[^a-z0-9]+/g, ' ').trim();
}

function terms(value) {
  return normalizeHistoryText(value).split(/\s+/).filter(token => token.length > 1 && !STOP_WORDS.has(token));
}

function safeHttp(value) {
  try { const url = new URL(String(value)); return url.protocol === 'https:' ? url.href : null; }
  catch { return null; }
}

export function historyMatches(question, events = [], limit = 3) {
  const query = normalizeHistoryText(question).replace(/\b(?:xay ra|mo ra)\b/g, ' ');
  const questionTerms = [...new Set(terms(query))];
  const requestedYears = questionTerms.filter(token => /^\d{3,4}$/.test(token));
  if (!questionTerms.length) return [];
  return events.filter(event => event?.status === 'published' && (!requestedYears.length || requestedYears.includes(String(event.year)))).map(event => {
    const name = terms(event.name);
    const people = terms((event.people || []).join(' '));
    const location = terms(event.location);
    const tags = terms((event.tags || []).join(' '));
    const description = terms(event.description);
    const context = terms(event.context);
    const significance = terms(event.significance);
    const scores = new Map();
    for (const [field, tokens] of [['name',name],['person',people],['location',location],['tag',tags],['description',description],['context',context],['significance',significance]]) {
      const weight = field === 'name' ? 5 : field === 'person' || field === 'location' ? 3 : field === 'tag' ? 2 : 1;
      for (const token of tokens) if (questionTerms.includes(token)) scores.set(token, Math.max(scores.get(token) || 0, weight));
    }
    let score = [...scores.values()].reduce((sum, value) => sum + value, 0);
    const yearMatch = requestedYears.includes(String(event.year));
    if (yearMatch) score += 3;
    const matched = [...new Set([...scores.keys(), ...(yearMatch ? [String(event.year)] : [])])];
    const coverage = matched.length / questionTerms.length;
    const anchored = yearMatch || matched.some(token => name.includes(token) || people.includes(token) || location.includes(token) || tags.includes(token));
    const confident = coverage >= 0.75 && (anchored || matched.length >= 2);
    const source = safeHttp(event.source);
    return { event, score, matched, source, confident };
  }).filter(item => item.confident && item.score >= 2).sort((a,b) => b.score-a.score || Number(a.event.year || 0)-Number(b.event.year || 0)).slice(0, Math.max(1, Math.min(5, limit))).map(({confident, ...match}) => match);
}

export function groundedHistoryAnswer(question, events = []) {
  const matches = historyMatches(question, events, 3);
  return { matches, mode:'local-record-retrieval', note:matches.length ? 'Các trích đoạn dưới đây lấy từ hồ sơ dữ liệu; hãy mở nguồn gốc để kiểm tra.' : 'Chưa tìm thấy hồ sơ đủ gần. Thử tên sự kiện, nhân vật, địa danh hoặc năm cụ thể.' };
}
