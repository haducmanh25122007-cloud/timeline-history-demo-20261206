import { compareEvents, parseHistoricalDate, historicalDateLabel } from './history.js?v=4.3.0';

export const isExhibited = (item) => !['archived', 'disabled', 'draft', 'cancelled'].includes(item.status);

export function exhibitionEvents(events, periodId = '') {
  return events.filter((event) => isExhibited(event) && (!periodId || event.periodId === periodId)).sort(compareEvents);
}

export function displayDate(event) {
  if (historicalDateLabel(event)) return historicalDateLabel(event);
  const date = parseHistoricalDate(event.date, event.year);
  if (!date.valid) return String(event.year ?? 'Chưa rõ năm');
  const year = date.year < 0 ? `${Math.abs(date.year)} TCN` : String(date.year);
  if (date.day !== null) return `${String(date.day).padStart(2, '0')}.${String(date.month).padStart(2, '0')}.${year}`;
  return date.month !== null ? `${String(date.month).padStart(2, '0')}.${year}` : year;
}

/** A bounded visual projection of existing links; it never creates causal edges. */
export function constellation(events, links, selectedId, limit = 18) {
  const boundedLimit = Math.max(1, Math.min(30, Math.floor(Number(limit)) || 18));
  const eventMap = new Map(events.map((event) => [event.id, event]));
  const validLinks = links.filter((link) => isExhibited(link) && eventMap.has(link.fromEventId) && eventMap.has(link.toEventId) && link.fromEventId !== link.toEventId);
  const selected = eventMap.get(selectedId) || events[0];
  if (!selected) return { nodes: [], links: [], truncated: false };
  const ids = new Set([selected.id]);
  const queue = [selected.id];
  while (queue.length && ids.size < boundedLimit) {
    const id = queue.shift();
    for (const link of validLinks) {
      const neighbor = link.fromEventId === id ? link.toEventId : link.toEventId === id ? link.fromEventId : null;
      if (neighbor && !ids.has(neighbor) && ids.size < boundedLimit) {
        ids.add(neighbor);
        queue.push(neighbor);
      }
    }
  }
  for (const event of events) {
    if (ids.size >= boundedLimit) break;
    ids.add(event.id);
  }
  const listed = events.filter((event) => ids.has(event.id)).sort(compareEvents);
  const outer = listed.filter((event) => event.id !== selected.id);
  const nodes = [{ ...selected, x: 380, y: 240 }, ...outer.map((event, index) => {
    const angle = -Math.PI / 2 + index * 2 * Math.PI / Math.max(1, outer.length);
    return { ...event, x: 380 + Math.cos(angle) * 275, y: 240 + Math.sin(angle) * 170 };
  })];
  return {
    nodes,
    links: validLinks.filter((link) => ids.has(link.fromEventId) && ids.has(link.toEventId)),
    truncated: listed.length < events.length,
  };
}

export function comparePair(left, right, links = []) {
  if (!left || !right || left.id === right.id) return { valid: false, gap: null, links: [], sharedPeople: [] };
  const validYear = (event) => event.year !== null && event.year !== '' && Number.isInteger(Number(event.year));
  const a = Number(left.year);
  const b = Number(right.year);
  const gap = validYear(left) && validYear(right) ? Math.max(0, Math.abs(b - a) - (a * b < 0 ? 1 : 0)) : null;
  return {
    valid: true,
    gap,
    links: links.filter((link) => isExhibited(link) && ((link.fromEventId === left.id && link.toEventId === right.id) || (link.fromEventId === right.id && link.toEventId === left.id))),
    sharedPeople: [...new Set(left.people || [])].filter((person) => (right.people || []).includes(person)),
  };
}

export function safeSource(value) {
  try {
    const url = new URL(String(value));
    return ['https:', 'http:'].includes(url.protocol) ? url.href : '';
  } catch { return ''; }
}
