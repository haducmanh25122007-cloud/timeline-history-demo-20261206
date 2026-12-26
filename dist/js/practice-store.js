import { loadMediaManifest } from './event-media.js?v=5.0.1';
import { isCode, makeTasks, makeTopics, pickTopics, readReceipt, receiptText, validAnswer } from './practice-model.js?v=5.0.1';

export async function loadTopics(api) {
  const [response, events] = await Promise.all([
    fetch('./assets/data/investigations.json?v=1'), api.practiceEvents(), loadMediaManifest(),
  ]);
  if (!response.ok) throw new Error('Không tải được hồ sơ thực hành.');
  return makeTopics(await response.json(), events);
}

// Only short activity state is saved. Images and answers in the catalogue are not copied.
export function activityStore(api, section) {
  const user = api.currentUser();
  const key = 'timeline.practice.v1:' + (user ? user.id : 'guest') + ':' + section;
  return {
    read(fallback, valid) {
      try {
        const raw = localStorage.getItem(key);
        if (!raw) return fallback;
        const state = JSON.parse(raw);
        if (valid(state)) return state;
      } catch { /* A blocked or unreadable store should not prevent practice. */ }
      return null;
    },
    save(value) {
      try {
        localStorage.setItem(key, JSON.stringify(value));
        return true;
      } catch {
        return false;
      }
    },
  };
}

export function newAttempt() {
  return { answers: [], choice: '', checked: false, note: '', alias: '' };
}

export function validAttempt(tasks, state) {
  if (!state || !Array.isArray(state.answers) || state.answers.length > tasks.length) return false;
  if (typeof state.checked !== 'boolean' || (state.checked && !state.answers.length)) return false;
  if (typeof state.note !== 'string' || state.note.length > 600 || typeof state.alias !== 'string' || state.alias.length > 16) return false;
  if (!state.answers.every((answer, i) => validAnswer(tasks[i], answer))) return false;
  if (state.checked || state.answers.length === tasks.length) return state.choice === '';
  return validAnswer(tasks[state.answers.length], state.choice, true);
}

export function validSheets(catalog, sheets) {
  if (!Array.isArray(sheets) || sheets.length > 60) return false;
  return sheets.every((sheet, i) => {
    if (!sheet || !isCode(sheet.group) || typeof sheet.archived !== 'boolean') return false;
    if (sheets.slice(0, i).some(other => other.group.toLowerCase() === sheet.group.toLowerCase())) return false;
    const tasks = makeTasks(pickTopics(catalog, sheet.set));
    if (!tasks.length || !Array.isArray(sheet.rows) || sheet.rows.length > 100) return false;
    return sheet.rows.every((row, j) => {
      readReceipt(receiptText(sheet, row.alias, row.answers, row.note), sheet, tasks);
      return !sheet.rows.slice(0, j).some(other => other.alias.toLowerCase() === row.alias.toLowerCase()) &&
        (row.feedback === undefined || (typeof row.feedback === 'string' && row.feedback.length <= 800));
    });
  });
}
