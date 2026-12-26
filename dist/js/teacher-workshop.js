import { escape as html, icon, empty, toast } from './ui.js?v=5.0.1';
import { addReceipts, isCode, lessonUrl, makeTasks, maxTopics, pickTopics, skills, tally } from './practice-model.js?v=5.0.1';
import { activityStore, loadTopics, validSheets } from './practice-store.js?v=5.0.1';

function report(sheet, tasks) {
  if (!sheet.rows.length) return empty('Chưa có phiếu', 'Khi học sinh làm xong, nhận phiếu qua kênh của lớp rồi dán vào ô nhận bài.');
  const counts = tasks.map((task, index) => ({
    task, index, missed: sheet.rows.filter(row => row.answers[index] !== task.answer).length,
  }));
  const results = sheet.rows.map(row => tally(tasks, row.answers));
  const problem = counts.filter(item => item.missed > 0).sort((a, b) => b.missed - a.missed);
  const metrics = skills.map((skill, i) => {
    const total = results.length * (tasks.length / skills.length);
    const correct = results.reduce((sum, result) => sum + result.bySkill[i], 0);
    return `<div><span>${skill}</span><strong>${correct}/${total}</strong><progress aria-label="${skill}" max="${total}" value="${correct}"></progress></div>`;
  }).join('');
  return `<section class="lab-results"><p class="eyebrow">${results.length} PHIẾU / SỐ CÂU ĐÚNG</p>
    <div class="lab-metrics">${metrics}</div><h2>Điểm cần giảng lại</h2>
    ${problem.map(({ task, index, missed }) => `<details class="lab-detail">
      <summary>${missed}/${results.length} sai · Câu ${index + 1}: ${html(task.topic.title)} / ${task.skill}</summary>
      <p>${html(task.prompt)}</p><p>${html(task.why)}</p>
      <a class="text-link" href="${lessonUrl(task.topic.id)}" target="_blank" rel="noopener">Mở hồ sơ để thảo luận ↗</a></details>`).join('') || '<p>Tất cả các câu trong các phiếu đã nhận đều đúng.</p>'}
    <h2>Phản hồi cá nhân</h2><p>Chọn một mã để đọc bài và soạn nhận xét. Gửi lại nội dung qua kênh lớp sau khi lưu.</p>
    ${sheet.rows.map((row, i) => {
      const result = results[i];
      const feedback = row.feedback || '';
      return `<details class="lab-detail"><summary>${html(row.alias)} · ${result.score}/${tasks.length} đúng · ${feedback ? 'Có nhận xét' : 'Chưa nhận xét'}</summary>
        <p><strong>Cần ôn:</strong> ${result.missed.map(task => html(task.topic.title) + ' / ' + task.skill).join('; ') || 'Đã đúng tất cả'}</p>
        <p class="lab-essay">${html(row.note || 'Không có phần lập luận.')}</p>
        ${sheet.archived ? '' : `<form data-row="${i}"><label class="form-field">Lời nhắn cho ${html(row.alias)}<textarea name="feedback" rows="3" maxlength="800" required>${html(feedback)}</textarea></label><button class="btn btn-secondary">Lưu nhận xét</button></form>`}
        ${feedback ? `<label class="form-field">Nội dung gửi lại<textarea readonly rows="4">${html(sheet.group)} · ${html(row.alias)} · ${result.score}/${tasks.length} đúng. ${html(feedback)}</textarea></label>` : ''}
      </details>`;
    }).join('')}
  </section>`;
}

function composer(catalog) {
  return `<form class="card lab-compose" id="compose-sheet">
    <p class="eyebrow">BÀI MỚI</p><h2>Ghép hồ sơ</h2>
    <label class="form-field">Mã bài (2–16 ký tự)<input name="group" required minlength="2" maxlength="16" placeholder="VD: 12A1-Tuan3" autocomplete="off"></label>
    <p class="lab-note">Dùng chữ không dấu, số, dấu gạch ngang hoặc gạch dưới. Mã sẽ có trong liên kết.</p>
    <fieldset class="lab-topics"><legend>Chọn từ 1 đến ${maxTopics} hồ sơ</legend>
    ${catalog.map(item => `<label><input type="checkbox" name="topic" value="${item.id}"><span>${html(item.title)}</span></label>`).join('')}
    </fieldset><p role="status" data-count>0 hồ sơ</p>
    <p role="alert" class="form-error"></p><button class="btn btn-primary">Tạo liên kết bài học ${icon('arrow', 16)}</button>
  </form>`;
}

export async function renderWorkshop(ctx) {
  const { root, api } = ctx;
  const catalog = await loadTopics(api);
  if (!catalog.length) {
    root.innerHTML = empty('Chưa có hồ sơ để giao', 'Kiểm tra lại dữ liệu học tập.');
    return;
  }
  const store = activityStore(api, 'workshop');
  let sheets = store.read([], value => validSheets(catalog, value));
  if (!sheets) {
    root.innerHTML = empty('Chưa đọc được các phiếu đã lưu', 'Dữ liệu hiện có được giữ nguyên. Kiểm tra quyền lưu trữ của trình duyệt rồi mở lại trang.');
    return;
  }
  root.innerHTML = `<div class="lab"><header class="lab-intro"><div><p class="eyebrow">BÀN GIÁO VIÊN / THỰC HÀNH</p>
    <h1>Giao bài <em>qua liên kết.</em></h1>
    <p>Gửi liên kết cho lớp, nhận phiếu trả lời bằng văn bản và xem phần cần giảng lại. Chỉ lưu trên máy này, không đồng bộ tự động.</p></div>
    <a href="./practice.html" class="text-link">Xem hồ sơ ${icon('arrow', 16)}</a></header>
    <div class="lab-teacher">${composer(catalog)}<section data-sheets></section></div></div>`;
  const form = root.querySelector('#compose-sheet');
  const area = root.querySelector('[data-sheets]');
  const selected = () => [...form.querySelectorAll('[name=topic]:checked')].map(input => input.value);
  function updateCount() {
    const count = selected().length;
    form.querySelector('[data-count]').textContent = `${count} hồ sơ · ${count * 3} câu · khoảng ${count * 3} phút`;
    form.querySelectorAll('[name=topic]').forEach(input => { input.disabled = !input.checked && count >= maxTopics; });
  }
  function commit(next) {
    if (JSON.stringify(store.read([], Array.isArray)) !== JSON.stringify(sheets)) {
      throw new Error('Dữ liệu đã đổi ở thẻ khác. Sao chép nội dung đang nhập rồi tải lại để tiếp tục.');
    }
    if (!store.save(next)) throw new Error('Chưa lưu được. Kiểm tra dung lượng hoặc quyền lưu dữ liệu trên trình duyệt.');
    sheets = next;
  }
  form.addEventListener('change', updateCount);
  form.addEventListener('submit', event => {
    event.preventDefault();
    const error = form.querySelector('[role=alert]');
    const group = form.elements.group.value.trim();
    const set = selected().join(',');
    try {
      if (!isCode(group)) throw new Error('Mã bài chưa đúng quy cách.');
      if (sheets.length >= 60) throw new Error('Đã đạt giới hạn 60 bộ bài trên thiết bị.');
      if (sheets.some(item => item.group.toLowerCase() === group.toLowerCase())) throw new Error('Mã bài đã dùng. Hãy chọn một mã khác.');
      if (!pickTopics(catalog, set).length) throw new Error('Chọn ít nhất một hồ sơ.');
      commit([{ group, set, archived: false, rows: [] }, ...sheets]);
      form.elements.group.value = '';
      form.querySelectorAll('[name=topic]').forEach(input => { input.checked = false; });
      error.textContent = '';
      updateCount();
      draw(0);
      area.querySelector('[data-link]').focus();
    } catch (issue) { error.textContent = issue.message; }
  });
  function draw(index) {
    const sheet = sheets[index];
    if (!sheet) {
      area.innerHTML = empty('Chưa có bài được giao', 'Đặt mã bài rồi chọn hồ sơ để tạo liên kết đầu tiên.');
      return;
    }
    const topics = pickTopics(catalog, sheet.set);
    const tasks = makeTasks(topics);
    const link = new URL(lessonUrl(sheet.set, sheet.group), location.href).href;
    area.innerHTML = `<div class="lab-toolbar"><label class="form-field">Bộ bài đã tạo<select data-sheet>${sheets.map((item, i) => `<option value="${i}" ${i === index ? 'selected' : ''}>${item.archived ? 'Đã lưu trữ · ' : ''}${html(item.group)} (${item.rows.length})</option>`).join('')}</select></label>
      <button class="btn btn-secondary" data-archive>${sheet.archived ? 'Mở lại' : 'Lưu trữ'}</button></div>
      <p>${topics.map(topic => html(topic.title)).join(' · ')}</p>
      ${sheet.archived ? '<p class="lab-note">Bài đã lưu trữ. Học sinh còn liên kết vẫn tự luyện được. Mở lại để nhận thêm phiếu.</p>' : `
      <div class="card lab-return">
        <label class="form-field">Sao chép liên kết này cho lớp<input readonly data-link value="${html(link)}"></label>
        <a class="text-link" href="${html(link)}" target="_blank" rel="noopener">Xem bài như học sinh ↗</a>
        <form data-import><label class="form-field">Phiếu trả lời, mỗi dòng một phiếu<textarea rows="4" required maxlength="500000" name="input" placeholder='["TL1", …]'></textarea></label>
        <p class="lab-note">Mỗi mã học sinh chỉ nhận một lần. Điểm tính lại từ đáp án, dùng cho luyện tập tự báo cáo.</p>
        <p role="alert" class="form-error"></p><button class="btn btn-primary">Nhận phiếu</button></form>
      </div>`}
      ${report(sheet, tasks)}`;
    function replaceSheet(changes) {
      const next = sheets.map(item => item === sheet ? { ...item, ...changes } : item);
      commit(next);
      draw(index);
    }
    area.querySelector('[data-sheet]').addEventListener('change', event => {
      draw(Number(event.target.value));
      area.querySelector('[data-sheet]').focus();
    });
    area.querySelector('[data-archive]').addEventListener('click', () => {
      try {
        replaceSheet({ archived: !sheet.archived });
        area.querySelector('[data-archive]').focus();
      } catch (error) { toast(error.message, 'error'); }
    });
    if (sheet.archived) return;
    const receive = area.querySelector('[data-import]');
    receive.addEventListener('submit', event => {
      event.preventDefault();
      try {
        const rows = addReceipts(receive.elements.input.value, sheet, tasks);
        replaceSheet({ rows });
        toast(`Đã nhận ${rows.length - sheet.rows.length} phiếu.`);
        area.querySelector('[data-import] textarea').focus();
      } catch (error) { receive.querySelector('[role=alert]').textContent = error.message; }
    });
    area.querySelectorAll('[data-row]').forEach(rowForm => {
      rowForm.addEventListener('submit', event => {
        event.preventDefault();
        const feedback = rowForm.elements.feedback.value.trim();
        if (!feedback) return toast('Hãy nhập nhận xét.', 'error');
        const position = Number(rowForm.dataset.row);
        const rows = sheet.rows.map((row, i) => i === position ? { ...row, feedback } : row);
        try {
          replaceSheet({ rows });
          const detail = area.querySelector(`[data-row="${position}"]`).closest('details');
          detail.open = true;
          detail.querySelector('[readonly]').focus();
          toast('Đã lưu nhận xét trên thiết bị.');
        } catch (error) { toast(error.message, 'error'); }
      });
    });
  }
  draw(0);
}
