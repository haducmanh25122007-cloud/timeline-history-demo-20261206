import { catalogBaselines } from './catalog-baselines.js?v=4.4.1';

const CATALOGS = ['periods', 'events', 'timelines', 'quizQuestions', 'causalityLinks'];
const copy = value => JSON.parse(JSON.stringify(value));

export function canonicalCatalogRecord(value) {
  if (Array.isArray(value)) return `[${value.map(canonicalCatalogRecord).join(',')}]`;
  if (value && typeof value === 'object') {
    return `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${canonicalCatalogRecord(value[key])}`).join(',')}}`;
  }
  return JSON.stringify(value);
}

async function fingerprint(record) {
  if (!globalThis.crypto?.subtle || typeof TextEncoder !== 'function') return null;
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(canonicalCatalogRecord(record)));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}

/** Update shipped learning material without clearing a learner's local work.
 * Existing records are replaced only when their entire contents match a known
 * shipped edition. Edited, archived, and independently imported records survive.
 * Accounts, answers, notebooks, submissions, and sessions are never replaced.
 */
export async function upgradeCatalog(stored, seed) {
  const targetVersion = Number(seed.meta?.catalogVersion || 0);
  if (!stored.meta?.isDemo || Number(stored.meta?.catalogVersion || 0) >= targetVersion) return copy(stored);
  const result = copy(stored);
  const changes = { added: 0, updated: 0, preserved: 0 };
  const conflicts = new Set();
  const dependsOnConflict = (collection, record) => {
    if (record.periodId && conflicts.has(`periods:${record.periodId}`)) return true;
    if (record.eventId && conflicts.has(`events:${record.eventId}`)) return true;
    if (collection === 'timelines' && record.eventIds?.some(id => conflicts.has(`events:${id}`))) return true;
    return collection === 'causalityLinks' && [record.fromEventId, record.toEventId].some(id => conflicts.has(`events:${id}`));
  };
  for (const collection of CATALOGS) {
    const entries = result[collection];
    const indices = new Map(entries.map((record, index) => [record.id, index]));
    for (const record of seed[collection]) {
      if (dependsOnConflict(collection, record)) {
        changes.preserved++;
        continue;
      }
      const index = indices.get(record.id);
      if (index === undefined) {
        indices.set(record.id, entries.length);
        entries.push(copy(record));
        changes.added++;
        continue;
      }
      const existing = entries[index];
      if (canonicalCatalogRecord(existing) === canonicalCatalogRecord(record)) continue;
      const known = catalogBaselines[collection]?.[record.id] || [];
      const digest = known.length ? await fingerprint(existing) : null;
      if (digest && known.includes(digest)) {
        entries[index] = copy(record);
        changes.updated++;
      } else {
        changes.preserved++;
        // A user-created record can use the same ID as new learning material.
        // Do not attach new quizzes or timelines to a different historical topic.
        if (existing.name !== record.name) conflicts.add(`${collection}:${record.id}`);
      }
    }
  }
  result.meta = {
    ...result.meta,
    catalogVersion: targetVersion,
    catalogTitle: seed.meta.catalogTitle,
    catalogUpdatedAt: seed.meta.catalogUpdatedAt,
    lastCatalogUpgrade: changes,
  };
  return result;
}
