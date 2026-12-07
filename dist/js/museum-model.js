import { compareEvents, parseHistoricalDate, historicalDateLabel } from './history.js?v=4.4.2';

export const isExhibited = (item) =>
  !['archived', 'disabled', 'draft', 'cancelled'].includes(item.status);

export function exhibitionEvents(events, periodId = '') {
  return events
    .filter((event) => isExhibited(event) && (!periodId || event.periodId === periodId))
    .sort(compareEvents);
}

/** Resolve URL and saved selections from already published events and periods. */
export function resolveExhibitionSelection(
  events,
  periods,
  { eventId, periodId, storedPeriodId, storedEventId } = {},
) {
  const requestedEvent = events.find((event) => event.id === eventId);
  const requestedPeriodId = periodId ?? requestedEvent?.periodId ?? storedPeriodId;
  let period = '';

  // An explicit all-periods choice takes precedence over saved state.
  if (requestedPeriodId !== 'all' && requestedPeriodId !== '') {
    if (periods.some((item) => item.id === requestedPeriodId)) {
      period = requestedPeriodId;
    } else {
      period = periods.find((item) => item.id === 'p4')?.id || periods[0]?.id || '';
    }
  }

  let filtered = exhibitionEvents(events, period);
  if (!filtered.length) {
    period = '';
    filtered = events;
  }

  let selectedId = filtered[0]?.id;
  if (filtered.some((event) => event.id === requestedEvent?.id)) {
    selectedId = requestedEvent.id;
  } else if (filtered.some((event) => event.id === storedEventId)) {
    selectedId = storedEventId;
  }

  return { period, filtered, selectedId };
}

export function displayDate(event) {
  if (historicalDateLabel(event)) return historicalDateLabel(event);
  const date = parseHistoricalDate(event.date, event.year);
  if (!date.valid) return String(event.year ?? 'Chưa rõ năm');
  const year = date.year < 0 ? `${Math.abs(date.year)} TCN` : String(date.year);
  if (date.day !== null)
    return `${String(date.day).padStart(2, '0')}.${String(date.month).padStart(2, '0')}.${year}`;
  return date.month !== null ? `${String(date.month).padStart(2, '0')}.${year}` : year;
}

/** A bounded visual projection of existing links; it never creates causal edges. */
export function constellation(events, links, selectedId, limit = 18) {
  const boundedLimit = Math.max(1, Math.min(30, Math.floor(Number(limit)) || 18));
  const eventMap = new Map(events.map((event) => [event.id, event]));
  const validLinks = links.filter(
    (link) =>
      isExhibited(link) &&
      eventMap.has(link.fromEventId) &&
      eventMap.has(link.toEventId) &&
      link.fromEventId !== link.toEventId,
  );
  const selected = eventMap.get(selectedId) || events[0];
  if (!selected) return { nodes: [], links: [], truncated: false };
  const visibleIds = new Set([selected.id]);
  const pendingIds = [selected.id];
  while (pendingIds.length && visibleIds.size < boundedLimit) {
    const id = pendingIds.shift();
    for (const link of validLinks) {
      let neighbor = null;
      if (link.fromEventId === id) neighbor = link.toEventId;
      else if (link.toEventId === id) neighbor = link.fromEventId;
      if (neighbor && !visibleIds.has(neighbor) && visibleIds.size < boundedLimit) {
        visibleIds.add(neighbor);
        pendingIds.push(neighbor);
      }
    }
  }
  for (const event of events) {
    if (visibleIds.size >= boundedLimit) break;
    visibleIds.add(event.id);
  }
  const visibleEvents = events.filter((event) => visibleIds.has(event.id)).sort(compareEvents);
  const surroundingEvents = visibleEvents.filter((event) => event.id !== selected.id);
  const nodes = [
    { ...selected, x: 380, y: 240 },
    ...surroundingEvents.map((event, index) => {
      const angle = -Math.PI / 2 + (index * 2 * Math.PI) / Math.max(1, surroundingEvents.length);
      return { ...event, x: 380 + Math.cos(angle) * 275, y: 240 + Math.sin(angle) * 170 };
    }),
  ];
  return {
    nodes,
    links: validLinks.filter(
      (link) => visibleIds.has(link.fromEventId) && visibleIds.has(link.toEventId),
    ),
    truncated: visibleEvents.length < events.length,
  };
}

export function comparePair(left, right, links = []) {
  if (!left || !right || left.id === right.id)
    return { valid: false, gap: null, links: [], sharedPeople: [] };
  const validYear = (event) =>
    event.year !== null && event.year !== '' && Number.isInteger(Number(event.year));
  const leftYear = Number(left.year);
  const rightYear = Number(right.year);
  const gap =
    validYear(left) && validYear(right)
      ? Math.max(0, Math.abs(rightYear - leftYear) - (leftYear * rightYear < 0 ? 1 : 0))
      : null;
  return {
    valid: true,
    gap,
    links: links.filter(
      (link) =>
        isExhibited(link) &&
        ((link.fromEventId === left.id && link.toEventId === right.id) ||
          (link.fromEventId === right.id && link.toEventId === left.id)),
    ),
    sharedPeople: [...new Set(left.people || [])].filter((person) =>
      (right.people || []).includes(person),
    ),
  };
}

export function safeSource(value) {
  try {
    const url = new URL(String(value));
    return ['https:', 'http:'].includes(url.protocol) ? url.href : '';
  } catch {
    return '';
  }
}
