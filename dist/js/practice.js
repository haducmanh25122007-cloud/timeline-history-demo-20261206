import { escape as html, icon, empty, confirm as ask } from './ui.js?v=5.0.1';
import { mediaById } from './event-media.js?v=5.0.1';
import { skills, dateOf, pickTopics, makeTasks, isCode, validAnswer, tally, lessonUrl, receiptText } from './practice-model.js?v=5.0.1';
import { loadTopics, activityStore, newAttempt, validAttempt } from './practice-store.js?v=5.0.1';

function cover(topic) {
  const media = mediaById(topic.media);
  return media ? `<img src="${html(media.url)}" alt="" loading="lazy">` : '<span class="lab-fallback">TimeLine</span>';
}

function viewLibrary(ctx, catalog) {
  const { root, api } = ctx;
  const summary = catalog.map(topic => {
    const tasks = makeTasks([topic]);
    const attempt = activityStore(api, 'solo:' + topic.id).read(newAttempt(), state => validAttempt(tasks, state));
    const answered = attempt ? attempt.answers.length : 0;
    const finished = answered === tasks.length && !attempt.checked;
    const score = finished ? tally(tasks, attempt.answers).score : 0;
    const started = attempt && (answered || attempt.choice);
    const label = finished ? `Đã làm · ${score}/3 đúng` : started ? 'Tiếp tục' : 'Mở hồ sơ';
    return { topic, finished, started, score, label };
  });
  const done = summary.filter(item => item.finished).length;
  const next = summary.find(item => item.started && !item.finished) || summary.find(item => !item.finished) || summary.find(item => item.score < 3) || summary[0];
  const teacher = api.currentUser()?.role === 'teacher';
  root.innerHTML = `<div class="lab">
    <header class="lab-intro"><div><p class="eyebrow">PHÒNG THỰC HÀNH / LỊCH SỬ</p>
      <h1>Đọc dấu vết, <em>tìm lời giải.</em></h1>
      <p>Quan sát một tư liệu, xếp ba mốc thời gian và giải thích mối liên hệ. Mỗi hồ sơ mất khoảng 3 phút.</p></div>
      <div class="lab-counter"><strong>${done}<small> / ${catalog.length}</small></strong><span>Hồ sơ đã hoàn thành</span>
      <progress aria-label="Tiến độ tự luyện" value="${done}" max="${catalog.length}"></progress></div>
    </header>
    <div class="lab-toolbar"><a class="btn btn-primary" href="${lessonUrl(next.topic.id)}">${next.started ? 'Mở lại' : 'Bắt đầu'}: ${html(next.topic.title)} ${icon('arrow', 16)}</a>
    <a class="text-link" href="${teacher ? './teacher-workshop.html' : './login.html?role=teacher'}">Giao bài cho lớp ${icon('arrow',16)}</a></div>
    <div class="lab-toolbar"><label class="form-field">Xem hồ sơ<select id="lab-filter"><option value="all">Tất cả giai đoạn</option><option value="todo">Chưa hoàn thành</option><option value="review">Còn câu sai</option><option value="done">Đã hoàn thành</option></select></label>
    <span class="muted" role="status" data-lab-count></span></div>
    <section class="lab-grid" aria-label="Hồ sơ tự luyện"></section>
    <p class="lab-note">Tiến độ tự luyện lưu riêng trên trình duyệt này. Để mở bài được giao, dùng liên kết giáo viên gửi. Xem nguồn và giấy phép ảnh trong từng hồ sơ.</p>
  </div>`;
  const filter = root.querySelector('#lab-filter');
  function draw() {
    const visible = summary.filter(item => {
      if (filter.value === 'todo') return !item.finished;
      if (filter.value === 'review') return item.finished && item.score < 3;
      if (filter.value === 'done') return item.finished;
      return true;
    });
    root.querySelector('[data-lab-count]').textContent = visible.length + ' hồ sơ';
    root.querySelector('.lab-grid').innerHTML = visible.map(({ topic, label }) => `
      <a class="lab-tile" href="${lessonUrl(topic.id)}">
        <div class="lab-photo">${cover(topic)}</div>
        <div class="lab-tile-copy"><small>${html(dateOf(topic.stops[0]))} — ${html(dateOf(topic.stops[2]))}</small>
        <h2>${html(topic.title)}</h2><span>${label} ${icon('arrow', 17)}</span></div>
      </a>`).join('') || '<p>Không có hồ sơ trong nhóm này. Chọn “Tất cả giai đoạn” để xem lại.</p>';
  }
  filter.addEventListener('change', draw);
  draw();
}

function sourcePanel(topic) {
  const image = mediaById(topic.media);
  if (!image) return '<p class="lab-note">Không tải được thông tin nguồn ảnh. Hãy tải lại trang để đọc tư liệu.</p>';
  return `<figure class="lab-source">
    <a href="${html(image.url)}" target="_blank" rel="noopener" aria-label="Mở ảnh lớn ở thẻ mới"><img src="${html(image.url)}" alt="${html(image.caption)}"></a>
    <figcaption><strong>${html(image.kind)}</strong><p>${html(image.caption)}</p>
      <small>${html(image.author)} · <a href="${html(image.source)}" target="_blank" rel="noopener">Nguồn ảnh</a> · <a href="${html(image.licenseUrl)}" target="_blank" rel="noopener">${html(image.license)}</a></small>
    </figcaption></figure>`;
}

function sequenceMarkup(topic, order, showDates) {
  return `<ol class="lab-line">${order.split('').map(digit => {
    const stop = topic.stops[Number(digit)];
    return `<li>${showDates ? `<strong>${html(dateOf(stop))}</strong><a href="./museum.html?mode=exhibit&amp;period=${topic.id}&amp;event=${html(stop.id)}" target="_blank" rel="noopener">${html(stop.name)} ↗</a>` : html(stop.name)}</li>`;
  }).join('')}</ol>`;
}

function controls(task, choice) {
  if (task.layout) {
    return `<div class="lab-picks">${task.layout.split('').map(digit => {
      const position = choice.split('').findIndex(value => value === digit);
      return `<button type="button" class="lab-option" data-pick="${digit}" aria-pressed="${position >= 0}"><b>${position < 0 ? '·' : position + 1}</b><span>${html(task.topic.stops[Number(digit)].name)}</span></button>`;
    }).join('')}</div>
    <p class="lab-note" aria-live="polite">Đã xếp ${choice.length}/3. Chọn lại một mốc để bỏ khỏi thứ tự.</p>
    <div data-order>${sequenceMarkup(task.topic, choice, false)}</div>`;
  }
  return `<fieldset class="lab-picks"><legend class="sr-only">Chọn một đáp án</legend>${task.options.map((option, i) => `
    <label class="lab-option"><input type="radio" name="answer" value="${i}" ${choice === String(i) ? 'checked' : ''}><span>${html(option)}</span></label>`).join('')}</fieldset>`;
}

function feedback(task, choice) {
  const correct = choice === task.answer;
  const response = task.layout
    ? `${correct ? '' : `<p>Thứ tự bạn chọn:</p>${sequenceMarkup(task.topic, choice, false)}`}<p>Trình tự theo sử liệu:</p>${sequenceMarkup(task.topic, task.answer, true)}`
    : `${correct ? '' : `<p>Bạn chọn: ${html(task.options[Number(choice)])}</p>`}<p><b>Đáp án:</b> ${html(task.options[Number(task.answer)])}</p>`;
  return `<div class="lab-feedback ${correct ? 'is-right' : ''}"><h3 tabindex="-1">${correct ? 'Chính xác' : 'Cùng xem lại'}</h3>${response}<p>${html(task.why)}</p></div>`;
}

function mountReceipt(section, sheet, attempt, save) {
  section.innerHTML = `<form class="lab-return card">
    <p class="eyebrow">TRẢ BÀI / ${html(sheet.group)}</p><h2>Tạo phiếu cho giáo viên</h2>
    <p>Chỉ nhập mã quy ước, không cần tên hay email. Phiếu chứa mã, đáp án và lập luận bên dưới. Hãy chuyển phiếu qua kênh lớp đang dùng.</p>
    <label class="form-field">Mã học sinh<input required minlength="2" maxlength="16" name="alias" autocomplete="off" placeholder="VD: HS08" value="${html(attempt.alias)}"></label>
    <label class="form-field">Lập luận của bạn (tùy chọn)<textarea name="note" rows="4" maxlength="600">${html(attempt.note)}</textarea></label>
    <button class="btn btn-primary">Tạo phiếu trả lời</button><p role="alert" class="form-error"></p>
    <label class="form-field" hidden>Sao chép toàn bộ dòng này và gửi cho giáo viên<textarea readonly rows="4" name="receipt"></textarea></label>
  </form>`;
  const form = section.querySelector('form');
  const { alias, note, receipt } = form.elements;
  const error = form.querySelector('[role=alert]');
  form.addEventListener('input', () => {
    receipt.closest('label').hidden = true;
    error.textContent = '';
    attempt.alias = alias.value;
    attempt.note = note.value;
    save();
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (!isCode(alias.value.trim())) {
      error.textContent = 'Mã gồm 2–16 chữ không dấu, số, dấu gạch ngang hoặc gạch dưới.';
      alias.focus();
      return;
    }
    receipt.value = receiptText(sheet, alias.value.trim(), attempt.answers, note.value.trim());
    receipt.closest('label').hidden = false;
    receipt.focus();
  });
}

function play(ctx, topics, sheet) {
  const { root, api } = ctx;
  const full = makeTasks(topics);
  const key = sheet.group ? 'class:' + sheet.group + ':' + sheet.set : 'solo:' + sheet.set;
  const store = activityStore(api, key);
  let attempt = store.read(newAttempt(), value => validAttempt(full, value));
  let tasks = full;
  let review = null;
  let message = '';
  if (!attempt) {
    message = 'Chưa đọc được lượt trước. Bạn có thể làm bài trong thẻ này; dữ liệu cũ vẫn được giữ.';
    attempt = newAttempt();
  }
  root.innerHTML = `<div class="lab"><div class="lab-toolbar">
    <a class="text-link" href="./practice.html">← Tất cả hồ sơ</a>
    <span>${sheet.group ? 'Bài lớp · ' + html(sheet.group) : 'Tự luyện'}</span></div>
    <p data-save-note role="status" class="lab-note">${message}</p><div data-stage></div></div>`;
  const stage = root.querySelector('[data-stage]');
  function save() {
    if (review || message) return;
    if (!store.save(attempt)) {
      root.querySelector('[data-save-note]').textContent = 'Chưa lưu được tiến độ trên thiết bị. Giữ thẻ này mở cho đến khi bạn đã lấy phiếu.';
    } else root.querySelector('[data-save-note]').textContent = '';
  }
  function draw(focus = true) {
    const state = review || attempt;
    const index = state.answers.length - (state.checked ? 1 : 0);
    if (index === tasks.length) {
      showResult(state);
      if (focus) stage.querySelector('h1').focus();
      return;
    }
    const task = tasks[index];
    const topic = task.topic;
    const checked = state.checked;
    const last = index + 1 === tasks.length;
    const showSource = task.index === 0;
    stage.innerHTML = `<header class="lab-heading"><div><p class="eyebrow">${review ? 'ÔN LẠI' : 'HỒ SƠ'} / ${html(task.skill)} · ${index + 1} / ${tasks.length}</p>
      <h1>${html(topic.title)}</h1></div><progress aria-label="Câu đã kiểm tra" value="${state.answers.length}" max="${tasks.length}"></progress></header>
      <div class="lab-work">
        <aside>${showSource ? sourcePanel(topic) : task.layout ?
          `<div class="lab-visual">${cover(topic)}<p>Chú ý mốc bắt đầu. Hai giai đoạn có thể trùng nhau một phần.</p></div>` :
          `<div class="card lab-context"><p class="eyebrow">BA DẤU MỐC</p>${sequenceMarkup(topic, '012', true)}</div>`}</aside>
        <section class="card lab-question"><h2 tabindex="-1">${html(task.prompt)}</h2>
          ${checked ? feedback(task, state.answers[index]) : controls(task, state.choice)}
          <div class="lab-toolbar"><button class="btn btn-primary" data-advance>${checked ? (last ? 'Xem kết quả' : 'Tiếp theo') : 'Kiểm tra'} ${icon('arrow',16)}</button>
          ${review ? '<button class="btn btn-secondary" data-return>Về kết quả gốc</button>' : ''}</div>
        </section>
      </div>`;
    if (focus) stage.querySelector(checked ? 'h3' : 'h2').focus();
    const advance = stage.querySelector('[data-advance]');
    advance.disabled = !checked && !validAnswer(task, state.choice);
    if (review) stage.querySelector('[data-return]').addEventListener('click', endReview);
    stage.querySelectorAll('[name=answer]').forEach(radio => {
      radio.addEventListener('change', () => {
        state.choice = radio.value;
        advance.disabled = false;
        save();
      });
    });
    stage.querySelectorAll('[data-pick]').forEach(button => {
      button.addEventListener('click', () => {
        const digit = button.dataset.pick;
        state.choice = state.choice.includes(digit) ? state.choice.replace(digit, '') : state.choice + digit;
        save();
        draw(false);
        stage.querySelector(`[data-pick="${digit}"]`).focus();
      });
    });
    advance.addEventListener('click', () => {
      if (!checked) {
        if (!validAnswer(task, state.choice)) return;
        state.answers.push(state.choice);
        state.choice = '';
      }
      state.checked = !checked;
      save();
      draw();
    });
  }

  function endReview() {
    tasks = full;
    review = null;
    draw();
  }

  function showResult(state) {
    const result = tally(tasks, state.answers);
    const progress = skills.map((skill, i) => {
      const total = tasks.filter(task => task.skill === skill).length;
      if (!total) return '';
      return `<div><span>${skill}</span><strong>${result.bySkill[i]}/${total}</strong><progress aria-label="${skill}" value="${result.bySkill[i]}" max="${total}"></progress></div>`;
    }).join('');
    stage.innerHTML = `<section class="lab-results">
      <header class="lab-heading"><div><p class="eyebrow">${review ? 'KẾT QUẢ ÔN LẠI · KHÔNG THAY ĐIỂM GỐC' : 'KẾT QUẢ THỰC HÀNH'}</p>
        <h1 tabindex="-1">Đúng ${result.score}/${tasks.length} câu</h1></div>
        <div class="lab-toolbar">
          ${result.missed.length ? '<button class="btn btn-primary" data-review>Luyện lại câu sai</button>' : ''}
          ${review ? '<button class="btn btn-secondary" data-return>Về kết quả gốc</button>' : '<button class="btn btn-secondary" data-again>Làm lại cả bài</button>'}
        </div>
      </header>
      <div class="lab-metrics">${progress}</div>
      ${review ? '' : `<section class="lab-prompts"><h2>Đến lượt bạn lập luận</h2>
        ${topics.map(topic => `<p><b>${html(topic.title)}:</b> ${html(topic.reflection)}</p>`).join('')}
      </section><div data-receipt></div>`}
      <h2>Xem lại từng câu</h2>
      ${tasks.map((task, i) => `<details class="lab-detail"><summary>${state.answers[i] === task.answer ? 'Đúng' : 'Cần ôn'} · ${html(task.topic.title)} / ${task.skill}</summary>
        <p>${html(task.prompt)}</p>${feedback(task, state.answers[i])}</details>`).join('')}
      <a class="text-link" href="./practice.html">Chọn hồ sơ khác ${icon('arrow', 16)}</a>
    </section>`;
    if (sheet.group && !review) mountReceipt(stage.querySelector('[data-receipt]'), sheet, attempt, save);
    if (review) stage.querySelector('[data-return]').addEventListener('click', endReview);
    else stage.querySelector('[data-again]').addEventListener('click', () => {
      ask('Làm lại cả bài?', 'Lượt mới sẽ thay thế kết quả và phần lập luận trên máy này. Bạn có thể chọn luyện câu sai để giữ kết quả.', () => {
        attempt = newAttempt();
        save();
        draw();
      });
    });
    if (result.missed.length) stage.querySelector('[data-review]').addEventListener('click', () => {
      tasks = result.missed;
      review = newAttempt();
      draw();
    });
  }
  draw(false);
}

export async function renderPractice(ctx) {
  const catalog = await loadTopics(ctx.api);
  const params = new URLSearchParams(location.search);
  const set = params.get('set');
  const group = params.get('group');
  if (!catalog.length) {
    ctx.root.innerHTML = empty('Chưa có hồ sơ', 'Kiểm tra dữ liệu học tập rồi mở lại phòng thực hành.');
    return;
  }
  if (set === null && group === null) return viewLibrary(ctx, catalog);
  const topics = pickTopics(catalog, set);
  if (!topics.length || (group !== null && !isCode(group)) || (!group && topics.length !== 1)) {
    ctx.root.innerHTML = empty('Liên kết bài chưa hợp lệ', 'Kiểm tra lại liên kết giáo viên gửi hoặc chọn hồ sơ tự luyện.', '<a class="btn btn-primary" href="./practice.html">Mở phòng thực hành</a>');
    return;
  }
  play(ctx, topics, { group, set });
}
