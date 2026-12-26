import { historicalDateLabel, formatHistoricalYear } from './history.js?v=5.0.1';

export const skills = ['Đọc tư liệu', 'Xếp mốc', 'Giải thích'];
export const maxTopics = 5;
const sequences = ['102', '120', '201', '210', '021'];

// Each file has three tasks. A sequence stores positions, not calendar years.
export function makeTopics(files, events) {
  return files.map((file, index) => {
    const stops = file.events.map(id => events.find(event => event.id === id));
    if (stops.some(stop => !stop || stop.status !== 'published')) return null;
    const order = {
      prompt: 'Chọn ba sự kiện theo thứ tự bắt đầu, từ sớm đến muộn.',
      layout: sequences[index % sequences.length],
      answer: '012',
      why: 'Đọc từ trái sang phải theo thời gian. Mốc bắt đầu không nhất thiết là lúc giai đoạn trước đã kết thúc.',
    };
    return { ...file, stops, tasks: [file.evidence, order, file.reason] };
  }).filter(Boolean);
}

export function dateOf(stop) {
  return historicalDateLabel(stop) || stop.date || formatHistoricalYear(stop.year);
}

export function pickTopics(catalog, set) {
  if (typeof set !== 'string' || set.length > 32) return [];
  const ids = set.split(',');
  if (ids.length > maxTopics || ids.some((id, i) => ids.slice(0, i).includes(id))) return [];
  const topics = ids.map(id => catalog.find(item => item.id === id));
  return topics.every(Boolean) ? topics : [];
}

export function makeTasks(topics) {
  return topics.flatMap(topic => topic.tasks.map((item, index) => ({
    ...item, topic, skill: skills[index], answer: String(item.answer), index,
  })));
}

export function isCode(text) {
  return typeof text === 'string' && /^[A-Za-z0-9_-]{2,16}$/.test(text);
}

export function validAnswer(task, choice, partial = false) {
  if (!task || typeof choice !== 'string') return false;
  if (!task.layout) return ['0', '1', '2'].includes(choice) || (partial && choice === '');
  if (choice.length > 3 || (!partial && choice.length !== 3)) return false;
  return choice.split('').every((digit, i) => '012'.includes(digit) && !choice.slice(0, i).includes(digit));
}

export function tally(tasks, answers) {
  const correct = tasks.filter((task, i) => task.answer === answers[i]);
  return {
    score: correct.length,
    missed: tasks.filter((task, i) => task.answer !== answers[i]),
    bySkill: skills.map(skill => correct.filter(task => task.skill === skill).length),
  };
}

export function lessonUrl(set, group = '') {
  const params = new URLSearchParams();
  params.set('set', set);
  if (group) params.set('group', group);
  return './practice.html?' + params.toString();
}

// Never trust a score from a pasted receipt. Reconstruct it from the answer list.
export function receiptText(sheet, alias, answers, note) {
  return JSON.stringify(['TL1', sheet.group, sheet.set, alias, answers, note]);
}

export function readReceipt(text, sheet, tasks) {
  if (typeof text !== 'string' || text.length > 5000) throw new Error('Phiếu quá dài.');
  let parts;
  try { parts = JSON.parse(text); } catch { throw new Error('Hãy dán đủ một dòng phiếu, kể cả hai dấu ngoặc vuông.'); }
  if (!Array.isArray(parts) || parts.length !== 6 || parts[0] !== 'TL1') throw new Error('Không đúng định dạng phiếu TimeLine.');
  const [, group, set, alias, answers, note] = parts;
  if (group !== sheet.group || set !== sheet.set) throw new Error('Phiếu thuộc bài khác. Hãy kiểm tra mã bài và danh sách hồ sơ.');
  if (!isCode(alias)) throw new Error('Mã học sinh không hợp lệ.');
  if (!Array.isArray(answers) || answers.length !== tasks.length || !answers.every((a, i) => validAnswer(tasks[i], a))) {
    throw new Error('Thiếu câu hoặc câu trả lời không hợp lệ.');
  }
  if (typeof note !== 'string' || note.length > 600) throw new Error('Lập luận chỉ được dài tối đa 600 ký tự.');
  return { alias, answers, note };
}

export function addReceipts(text, sheet, tasks) {
  const rows = text.trim().split('\n').filter(row => row.trim());
  if (!rows.length || sheet.rows.length + rows.length > 100) throw new Error('Mỗi bài nhận từ 1 đến 100 phiếu.');
  const result = [...sheet.rows];
  rows.forEach((row, index) => {
    try {
      const item = readReceipt(row, sheet, tasks);
      if (result.some(old => old.alias.toLowerCase() === item.alias.toLowerCase())) {
        throw new Error('Trùng mã học sinh ' + item.alias + '. Không ghi đè phiếu đã nhận.');
      }
      result.push(item);
    } catch (error) {
      throw new Error(`Dòng ${index + 1}: ${error.message}`);
    }
  });
  return result;
}
