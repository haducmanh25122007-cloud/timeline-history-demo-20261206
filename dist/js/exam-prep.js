import {validatePractice, safeExamSource, createExamAttempt, restoreExamAttempt, finishExamAttempt,
  scorePractice, countAnswered, questionAnswered, remainingSeconds, EXAM_HISTORY_LIMIT} from './exam-model.js?v=4.4.0';

const ACTIVE_KEY = 'timeline-exam-active-v1';
const HISTORY_KEY = 'timeline-exam-history-v1';
const dateLabel = value => new Intl.DateTimeFormat('vi-VN',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'}).format(value);
const scoreLabel = value => Number(value).toLocaleString('vi-VN',{maximumFractionDigits:2});

export async function renderExamPrep({root,ui}) {
  const e = ui.escape;
  root.innerHTML = '<section class="exam-page"><p class="exam-notice" role="status">Đang mở phòng ôn thi…</p></section>';
  let data;
  try {
    const response = await fetch('./assets/data/exams.json',{cache:'no-cache'});
    if (!response.ok) throw new Error();
    data = await response.json();
    if (!data || !Array.isArray(data.papers) || !Array.isArray(data.practices)) throw new Error();
    data.practices.forEach(validatePractice);
  } catch {
    root.innerHTML = '<section class="exam-page"><h1>Chưa mở được kho đề.</h1><p>Kiểm tra kết nối rồi tải lại. Bài làm đã lưu trong trình duyệt vẫn được giữ.</p><button class="btn btn-primary" data-exam-reload>Thử lại</button></section>';
    root.querySelector('[data-exam-reload]').onclick = () => void renderExamPrep({root,ui});
    return;
  }

  const practices = data.practices;
  const byId = new Map(practices.map(item => [item.id,item]));
  const papers = data.papers.filter(item => Number.isInteger(item.year) && safeExamSource(item.source?.url));
  let storage;
  let canSave = true;
  try { storage = window.localStorage; storage.getItem(ACTIVE_KEY); } catch { canSave = false; }
  function readSaved(key,fallback) {
    if (!canSave) return fallback;
    try { return JSON.parse(storage.getItem(key) || 'null') ?? fallback; } catch { return fallback; }
  }
  const saved = readSaved(ACTIVE_KEY,null);
  let practice = byId.get(saved?.practiceId) || null;
  let attempt = practice ? restoreExamAttempt(practice,saved) : null;
  if (attempt?.submittedAt !== null) attempt = null;
  let history = readSaved(HISTORY_KEY,[]);
  history = Array.isArray(history) ? history.map(item => {
    const candidate = byId.get(item?.practiceId);
    return candidate ? restoreExamAttempt(candidate,item) : null;
  }).filter(item => item?.submittedAt !== null && item).slice(0,EXAM_HISTORY_LIMIT) : [];
  const requested = new URL(location.href).searchParams.get('practice');
  let selected = byId.has(requested) ? requested : practices[0]?.id || '';
  if (attempt) selected = practice.id;
  let view = attempt || requested && byId.has(requested) ? 'practice' : 'archive';
  let year = '';
  let currentQuestion = 0;
  let paperPageIndex = 0;
  let showOriginal = true;
  let dialog = null;
  let timer;
  let disposed = false;
  const yearList = [...new Set(papers.map(item => item.year))].sort((a,b) => b-a);

  root.innerHTML = `<section class="exam-page">
    <header class="exam-hero"><div><p class="eyebrow">TIMELINE / PHÒNG ÔN THI</p><h1>Hiểu mạch sử.<br><em>Vững phòng thi.</em></h1><p class="exam-lead">Ôn thi tốt nghiệp THPT môn Lịch sử. Đọc đề các năm, luyện có đồng hồ và nhìn lại từng lựa chọn.</p><div class="exam-hero-links"><a href="./curriculum.html">${ui.icon('book',16)}Ôn lại kiến thức</a><a href="#exam-content">Bắt đầu ôn tập ${ui.icon('arrow',16)}</a></div></div><div class="exam-hero-stamp" aria-label="Mục tiêu mười điểm"><span>THPT · LỊCH SỬ</span><b>10<span>/10</span></b><small>MỖI LẦN LUYỆN<br>MỘT BƯỚC TIẾN</small></div></header>
    <div class="exam-overview"><span><b>${papers.length}</b> hồ sơ đề thi</span><span><b>${yearList.length}</b> năm để đối chiếu</span><span><b>${practices.length}</b> đề luyện trực tiếp</span></div>
    <p class="exam-storage-notice" data-exam-storage role="status" ${canSave ? 'hidden' : ''}>Trình duyệt chưa cho phép lưu. Bài làm chỉ giữ khi trang đang mở.</p>
    <nav class="exam-tabs" aria-label="Khu vực ôn thi"><button type="button" data-exam-view="archive">${ui.icon('archive',17)}Đề các năm</button><button type="button" data-exam-view="practice">${ui.icon('clock',17)}Luyện có đồng hồ</button><button type="button" data-exam-view="history">${ui.icon('chart',17)}Lịch sử làm bài</button></nav>
    <div id="exam-content" class="exam-content" tabindex="-1" data-exam-content></div>
    <p class="exam-footer-note">Điểm trên TimeLine là kết quả tự luyện trên thiết bị này. Đề gốc và đáp án công bố được dẫn nguồn riêng; bài tự biên soạn có nhãn rõ ràng. Đối chiếu thông báo của Bộ GD&ĐT cho kỳ thi bạn dự thi.</p>
  </section>`;
  const content = root.querySelector('[data-exam-content]');
  const setSaved = (key,value) => {
    try {
      if (!storage) throw new Error();
      if (value === null) storage.removeItem(key); else storage.setItem(key,JSON.stringify(value));
    } catch {
      canSave = false;
      root.querySelector('[data-exam-storage]').hidden = false;
    }
  };
  const saveActive = () => { if (attempt && attempt.submittedAt === null) setSaved(ACTIVE_KEY,attempt); };
  const link = (source,label) => safeExamSource(source?.url) ? `<a href="${e(safeExamSource(source.url))}" target="_blank" rel="noopener noreferrer">${e(label || source.name || 'Mở nguồn')}${ui.icon('external-link',14)}</a>` : '';
  const formatLabel = item => item.curriculum === '2018' ? '24 câu chọn đáp án + 4 câu đúng/sai' : '40 câu chọn một đáp án';
  const kindLabel = item => item.kind === 'official' ? item.answerSheet ? 'ĐỀ GỐC · PHIẾU TRẢ LỜI' : 'ĐỀ CHÍNH THỨC · ĐÃ SỐ HÓA' : 'ĐỀ TỰ BIÊN SOẠN';

  function setView(next,focus = false) {
    view = next;
    draw();
    if (focus) content.focus({preventScroll:true});
  }
  root.querySelectorAll('[data-exam-view]').forEach(button => button.onclick = () => setView(button.dataset.examView));

  function renderArchive() {
    const filtered = papers.filter(item => !year || item.year === Number(year));
    content.innerHTML = `<section class="exam-section-heading"><div><span class="eyebrow">01 / ĐỌC ĐỀ, NHẬN RA XU HƯỚNG</span><h2>Kho đề qua các năm.</h2><p>Chọn năm để mở đề và đáp án từ nguồn đã ghi. Cấu trúc chương trình 2006 và 2018 được phân biệt trên từng hồ sơ.</p></div><label class="exam-year-filter">Năm thi<select data-exam-year><option value="">Tất cả các năm</option>${yearList.map(value => `<option value="${value}" ${year === String(value) ? 'selected' : ''}>${value}</option>`).join('')}</select></label></section>
      ${attempt && attempt.submittedAt === null ? `<div class="exam-resume-banner"><div><strong>Bạn có bài đang làm.</strong><span>${e(practice.title)} · Đồng hồ vẫn tiếp tục chạy.</span></div><button class="btn btn-primary" data-exam-resume>Tiếp tục làm bài ${ui.icon('arrow',16)}</button></div>` : ''}
      <p class="exam-filter-count" role="status">${filtered.length} hồ sơ${year ? ` · Năm ${e(year)}` : ''}</p>
      <div class="exam-paper-grid">${filtered.map(paper => `<article class="exam-paper-card"><div class="exam-paper-top"><span class="exam-year">${paper.year}</span><span class="exam-curriculum">CT ${e(paper.curriculum)}</span></div><h3>${e(paper.title)}</h3><p class="exam-paper-meta">${paper.code ? `Mã ${e(paper.code)} · ` : ''}${Number(paper.durationMinutes) || 50} phút${paper.questionCount ? ` · ${Number(paper.questionCount)} câu` : ''}</p><p>${e(paper.format || formatLabel(paper))}</p>${paper.notes ? `<p class="exam-paper-note">${e(paper.notes)}</p>` : ''}<div class="exam-paper-sources">${link(paper.source,'Mở đề gốc')}${link(paper.answerSource,paper.answerKind === 'reference' ? 'Đáp án tham khảo' : 'Đáp án chính thức')}${safeExamSource(paper.pdfUrl) ? link({url:paper.pdfUrl},'Mở tệp đề') : ''}</div>${paper.practiceId && byId.has(paper.practiceId) ? `<button class="btn btn-secondary" data-exam-paper-practice="${e(paper.practiceId)}">Làm đề này trên TimeLine ${ui.icon('arrow',15)}</button>` : '<small>Đọc đề tại nguồn · Chưa số hóa để chấm trực tiếp</small>'}<p class="exam-publisher">Nguồn: ${e(paper.source.name || 'Tài liệu công khai')}</p></article>`).join('')}</div>
      <div class="exam-format-note"><h3>Ôn theo đúng cấu trúc.</h3><p><strong>Chương trình 2006:</strong> 40 câu chọn một đáp án, mỗi câu 0,25 điểm. <strong>Chương trình 2018:</strong> 24 câu chọn một đáp án (6 điểm) và 4 câu đúng/sai (4 điểm). Với mỗi câu đúng/sai, đúng 1 / 2 / 3 / 4 ý tương ứng 0,1 / 0,25 / 0,5 / 1 điểm.</p><button class="btn btn-secondary" data-exam-open-practice>Chọn đề luyện ${ui.icon('arrow',16)}</button></div>`;
    content.querySelector('[data-exam-year]').onchange = event => { year = event.target.value; renderArchive(); };
    content.querySelector('[data-exam-resume]')?.addEventListener('click',() => setView('practice',true));
    content.querySelector('[data-exam-open-practice]').onclick = () => setView('practice',true);
    content.querySelectorAll('[data-exam-paper-practice]').forEach(button => button.onclick = () => {
      const nextId = button.dataset.examPaperPractice;
      if (attempt && attempt.submittedAt === null) {
        if (attempt.practiceId !== nextId) ui.toast('Bạn có bài đang làm. Hãy nộp bài hiện tại trước khi chọn đề khác.');
        setView('practice',true);
        return;
      }
      attempt = null;
      selected = nextId;
      currentQuestion = 0;
      paperPageIndex = 0;
      setView('practice',true);
    });
  }

  function confirmation(title,message,actionLabel,action) {
    dialog?.close();
    const restoreFocus = document.activeElement;
    dialog = document.createElement('dialog');
    dialog.className = 'exam-confirm-dialog';
    dialog.setAttribute('aria-labelledby','exam-confirm-title');
    dialog.innerHTML = `<h2 id="exam-confirm-title">${e(title)}</h2><p>${e(message)}</p><div><button type="button" class="btn btn-secondary" data-exam-cancel>Quay lại</button><button type="button" class="btn btn-primary" data-exam-confirm>${e(actionLabel)}</button></div>`;
    root.append(dialog);
    const current = dialog;
    current.querySelector('[data-exam-cancel]').onclick = () => current.close();
    current.querySelector('[data-exam-confirm]').onclick = () => { current.close(); action(); };
    current.addEventListener('close',() => { current.remove(); if (dialog === current) dialog = null; if (restoreFocus?.isConnected) restoreFocus.focus(); },{once:true});
    current.showModal();
    current.querySelector('[data-exam-cancel]').focus();
  }

  function renderPracticeChoice() {
    const chosen = byId.get(selected) || practices[0];
    if (!chosen) { content.innerHTML = '<p class="exam-notice">Chưa có đề luyện trong kho.</p>'; return; }
    selected = chosen.id;
    content.innerHTML = `<section class="exam-section-heading"><div><span class="eyebrow">02 / TẬP MỘT NHỊP THI THẬT</span><h2>Một đề. Một lần tập trung.</h2><p>Làm bài trong thời gian giới hạn. Đáp án và giải thích chỉ hiện sau khi nộp.</p></div></section><div class="exam-choice-layout"><div class="exam-practice-list" aria-label="Chọn đề luyện">${practices.map(item => `<button type="button" class="exam-choice-card ${item.id === selected ? 'is-selected' : ''}" data-exam-choose="${e(item.id)}" aria-pressed="${item.id === selected}"><span class="exam-badge">${kindLabel(item)}</span><strong>${e(item.title)}</strong><small>CT ${e(item.curriculum)} · ${item.durationMinutes} phút · ${item.questions.length} câu</small></button>`).join('')}</div><article class="exam-start-panel"><span class="eyebrow">${kindLabel(chosen)}</span><h3>${e(chosen.title)}</h3><p>${e(chosen.description || '')}</p><div class="exam-start-facts"><span><b>${chosen.durationMinutes}</b>phút</span><span><b>${chosen.questions.length}</b>câu hỏi</span><span><b>10</b>điểm tối đa</span></div><p>${e(formatLabel(chosen))}.</p><ul><li>Chọn đáp án, đánh dấu câu cần xem lại và chuyển câu bằng bảng số.</li><li>Tự lưu khi chọn đáp án; tải lại trang không đặt lại đồng hồ.</li><li>Hết thời gian, bài được nộp với các lựa chọn đã lưu.</li></ul>${link(chosen.source,'Đối chiếu nguồn đề')}<button type="button" class="btn btn-primary exam-start-button" data-exam-start>Bắt đầu ${chosen.durationMinutes} phút ${ui.icon('arrow',18)}</button><p class="exam-small">${chosen.kind === 'official' ? (chosen.answerSheet ? 'Đọc đề gốc rồi điền phiếu trả lời. Đáp án chính thức được đối chiếu theo đúng mã đề.' : 'Nội dung đã số hóa để luyện tập. Đối chiếu bản gốc khi có khác biệt.') : 'Câu hỏi do TimeLine tự biên soạn theo cấu trúc, không phải đề thi chính thức của Bộ GD&ĐT.'}</p></article></div>`;
    content.querySelectorAll('[data-exam-choose]').forEach(button => button.onclick = () => { selected = button.dataset.examChoose; renderPracticeChoice(); });
    content.querySelector('[data-exam-start]').onclick = () => startPractice(chosen);
  }

  function startPractice(chosen) {
    const start = () => {
      practice = chosen; selected = chosen.id; attempt = createExamAttempt(chosen); currentQuestion = 0; paperPageIndex = 0; showOriginal = true;
      saveActive(); view = 'practice'; draw(); startTimer();
      const url = new URL(location.href); url.searchParams.set('practice',chosen.id); window.history.replaceState(null,'',url);
      content.querySelector('[data-exam-question-heading]')?.focus({preventScroll:true});
    };
    if (attempt && attempt.submittedAt === null) {
      confirmation('Bắt đầu một lượt mới?',`Bài “${practice.title}” đang làm sẽ được thay bằng lượt mới. Kết quả những bài đã nộp vẫn được giữ.`,'Bắt đầu lượt mới',start);
    } else start();
  }

  function renderExam() {
    const finished = attempt.submittedAt !== null;
    const result = finished ? scorePractice(practice,attempt.answers) : null;
    const answered = countAnswered(practice,attempt.answers);
    currentQuestion = Math.max(0,Math.min(currentQuestion,practice.questions.length-1));
    content.innerHTML = `<section class="exam-working-header"><div><span class="eyebrow">${finished ? 'BÀI ĐÃ NỘP' : kindLabel(practice)}</span><h2>${e(practice.title)}</h2><p>CT ${e(practice.curriculum)}${practice.code ? ` · Mã ${e(practice.code)}` : ''} · ${practice.durationMinutes} phút</p></div>${finished ? `<div class="exam-score" aria-label="Điểm ${scoreLabel(result.score)} trên 10"><b>${scoreLabel(result.score)}</b><span>/ 10</span></div>` : `<div class="exam-clock"><span>THỜI GIAN CÒN LẠI</span><strong data-exam-clock aria-label="Thời gian còn lại"></strong><small data-exam-answer-count>${answered}/${practice.questions.length} câu đã chọn đủ</small></div>`}</section>
      ${finished ? `<div class="exam-result-summary" role="status"><div><strong>${attempt.reason === 'timeout' ? 'Đã tự nộp khi hết giờ.' : 'Đã nộp bài.'}</strong><p>${result.correct}/${result.total} câu đúng trọn vẹn · ${result.answered} câu đã chọn đủ · ${Math.floor((attempt.submittedAt-attempt.startedAt)/60000)} phút làm bài</p></div><div><button type="button" class="btn btn-secondary" data-exam-print>${ui.icon('file',15)}In kết quả</button><button type="button" class="btn btn-primary" data-exam-redo>Làm lại</button></div></div>` : '<p class="exam-live-note">Bài làm tự lưu trên thiết bị này. Đồng hồ vẫn chạy khi bạn đổi tab hoặc tải lại.</p>'}
      ${practice.answerSheet ? `<div class="exam-original-notice"><strong>Phiếu trả lời · Đề gốc mã ${e(practice.code || '')}</strong><p>Đọc đề gốc trong khung bên dưới rồi điền phiếu trả lời. Chấm theo đáp án chính thức đúng mã đề; TimeLine không chép lại nội dung câu hỏi.</p>${link(practice.source,'Mở đề và đối chiếu nguồn')}</div>` : ''}
      <div class="exam-working-layout"><aside class="exam-navigation"><div class="exam-navigation-heading"><h3>${finished ? 'Xem từng câu' : 'Bảng câu hỏi'}</h3><span>${practice.questions.length} câu</span></div><div class="exam-number-grid" data-exam-numbers>${practice.questions.map((question,index) => `<button type="button" data-exam-jump="${index}" class="${index === currentQuestion ? 'is-current' : ''} ${finished ? result.details[index].correct ? 'is-correct' : 'is-incorrect' : questionAnswered(question,attempt.answers[index]) ? 'is-answered' : ''} ${attempt.flags[index] ? 'is-flagged' : ''}" aria-label="Câu ${index+1}${finished ? result.details[index].correct ? ', đúng' : ', cần xem lại' : questionAnswered(question,attempt.answers[index]) ? ', đã chọn đủ' : ', chưa chọn đủ'}${attempt.flags[index] ? ', đã đánh dấu' : ''}" ${index === currentQuestion ? 'aria-current="true"' : ''}>${index+1}${attempt.flags[index] ? '<i aria-hidden="true">•</i>' : ''}</button>`).join('')}</div><p class="exam-nav-legend">${finished ? '<span class="is-correct">Đúng trọn vẹn</span><span class="is-incorrect">Cần xem lại</span>' : '<span class="is-answered">Đã chọn đủ</span><span>Chưa chọn đủ</span><span class="is-flagged">• Đã đánh dấu</span>'}</p>${finished ? `<button type="button" class="btn btn-secondary" data-exam-new-choice>Chọn đề khác</button>` : `<button type="button" class="btn btn-primary" data-exam-submit>Nộp bài ${ui.icon('check',16)}</button><button type="button" class="exam-text-button" data-exam-back-archive>Về kho đề (giữ bài)</button>`}</aside><article class="exam-question-panel" data-exam-question></article></div>`;
    content.querySelectorAll('[data-exam-jump]').forEach(button => button.onclick = () => { currentQuestion = Number(button.dataset.examJump); renderQuestion(); updateNav(); content.querySelector('[data-exam-question-heading]')?.focus({preventScroll:true}); });
    if (finished) {
      content.querySelector('[data-exam-print]').onclick = () => window.print();
      content.querySelector('[data-exam-redo]').onclick = () => startPractice(practice);
      content.querySelector('[data-exam-new-choice]').onclick = () => { attempt = null; renderPracticeChoice(); };
    } else {
      content.querySelector('[data-exam-submit]').onclick = requestSubmit;
      content.querySelector('[data-exam-back-archive]').onclick = () => setView('archive');
    }
    renderQuestion(); updateClock();
    if (finished) {
      const sheet = document.createElement('section');
      sheet.className = 'exam-print-sheet';
      sheet.innerHTML = `<h2>Chi tiết bài làm</h2><p>${e(kindLabel(practice))}${practice.code ? ` · Mã ${e(practice.code)}` : ''} · Nộp lúc ${e(dateLabel(attempt.submittedAt))}</p>${link(practice.source,'Nguồn đề')}${practice.questions.map((question,index) => {
        const answer = attempt.answers[index];
        const details = result.details[index];
        const response = question.type === 'mcq' ? `<p>Bạn chọn: <strong>${answer === null ? 'Chưa chọn' : String.fromCharCode(65+answer)}</strong> · Đáp án: <strong>${String.fromCharCode(65+question.answer)}</strong></p>${practice.answerSheet ? '' : `<ol type="A">${question.options.map(option => `<li>${e(option)}</li>`).join('')}</ol>`}`
          : `<ol type="a">${question.statements.map((statement,part) => `<li>${e(statement.text)} — Bạn chọn: ${answer[part] === null ? 'Chưa chọn' : answer[part] ? 'Đúng' : 'Sai'} · Đáp án: <strong>${statement.answer ? 'Đúng' : 'Sai'}</strong>${statement.explanation ? `. ${e(statement.explanation)}` : ''}</li>`).join('')}</ol>`;
        return `<article class="exam-print-question"><h3>${index+1}. ${e(question.prompt)}</h3>${question.passage ? `<p>${e(question.passage)}</p>` : ''}${response}<p>${scoreLabel(details.points)} / ${scoreLabel(details.maxPoints)} điểm.${question.explanation ? ` ${e(question.explanation)}` : ''}</p></article>`;
      }).join('')}`;
      content.append(sheet);
    }
  }

  function updateNav() {
    if (!attempt) return;
    const finished = attempt.submittedAt !== null;
    const result = finished ? scorePractice(practice,attempt.answers) : null;
    content.querySelectorAll('[data-exam-jump]').forEach(button => {
      const index = Number(button.dataset.examJump);
      button.classList.toggle('is-current',index === currentQuestion);
      button.classList.toggle('is-answered',!finished && questionAnswered(practice.questions[index],attempt.answers[index]));
      button.classList.toggle('is-flagged',attempt.flags[index]);
      button.innerHTML = `${index+1}${attempt.flags[index] ? '<i aria-hidden="true">•</i>' : ''}`;
      button.setAttribute('aria-label',`Câu ${index+1}${finished ? result.details[index].correct ? ', đúng' : ', cần xem lại' : questionAnswered(practice.questions[index],attempt.answers[index]) ? ', đã chọn đủ' : ', chưa chọn đủ'}${attempt.flags[index] ? ', đã đánh dấu' : ''}`);
      if (index === currentQuestion) button.setAttribute('aria-current','true'); else button.removeAttribute('aria-current');
    });
    const count = content.querySelector('[data-exam-answer-count]');
    if (count) count.textContent = `${countAnswered(practice,attempt.answers)}/${practice.questions.length} câu đã chọn đủ`;
  }

  function renderQuestion() {
    const panel = content.querySelector('[data-exam-question]');
    if (!panel || !attempt) return;
    const question = practice.questions[currentQuestion];
    const answer = attempt.answers[currentQuestion];
    const finished = attempt.submittedAt !== null;
    const result = finished ? scorePractice(practice,attempt.answers).details[currentQuestion] : null;
    const answerMarkup = question.type === 'mcq' ? `<fieldset class="exam-options" ${finished ? 'disabled' : ''}><legend class="sr-only">Chọn một đáp án cho câu ${currentQuestion+1}</legend>${question.options.map((option,index) => `<label class="exam-option ${answer === index ? 'is-selected' : ''} ${finished && index === question.answer ? 'is-correct' : ''} ${finished && answer === index && index !== question.answer ? 'is-incorrect' : ''}"><input type="radio" name="exam-answer-${currentQuestion}" value="${index}" ${answer === index ? 'checked' : ''} data-exam-answer><b>${String.fromCharCode(65+index)}</b><span>${practice.answerSheet ? `Phương án ${e(option)}` : e(option)}</span>${finished && index === question.answer ? '<em>Đáp án đúng</em>' : ''}</label>`).join('')}</fieldset>`
      : `<div class="exam-statements">${question.statements.map((statement,part) => `<fieldset class="exam-statement" ${finished ? 'disabled' : ''}><legend><b>${String.fromCharCode(97+part)}.</b> ${e(statement.text)}</legend><div>${[true,false].map(value => `<label class="${answer[part] === value ? 'is-selected' : ''} ${finished && statement.answer === value ? 'is-correct' : ''}"><input type="radio" name="exam-tf-${currentQuestion}-${part}" value="${value}" data-exam-part="${part}" ${answer[part] === value ? 'checked' : ''}><span>${value ? 'Đúng' : 'Sai'}</span></label>`).join('')}</div>${finished ? `<p class="exam-statement-feedback">${result.correctStatements[part] ? '✓ Đúng' : '↗ Cần xem lại'} · Đáp án: <strong>${statement.answer ? 'Đúng' : 'Sai'}</strong>${statement.explanation ? ` · ${e(statement.explanation)}` : ''}</p>` : ''}</fieldset>`).join('')}</div>`;
    const original = practice.answerSheet ? `<details class="exam-original-viewer" ${showOriginal ? 'open' : ''} data-exam-original><summary>Đề gốc · mã ${e(practice.code || '')} · Nhấn để ${showOriginal ? 'thu gọn' : 'đọc đề'}</summary><p>Chọn trang đề để đọc, sau đó điền câu trả lời ngay bên dưới.</p><nav class="exam-paper-page-nav" aria-label="Chọn trang đề gốc">${practice.paperPages.map((page,index) => `<button type="button" data-exam-paper-page="${index}" aria-pressed="${paperPageIndex === index}">Trang ${index+1}</button>`).join('')}</nav><a class="exam-original-image-link" href="${e(practice.paperPages[paperPageIndex].url)}" target="_blank" rel="noopener noreferrer" aria-label="Mở lớn trang ${paperPageIndex+1} đề gốc"><img src="${e(practice.paperPages[paperPageIndex].url)}" alt="${e(practice.paperPages[paperPageIndex].alt)}" loading="lazy" decoding="async" referrerpolicy="no-referrer" data-exam-original-image></a><p class="exam-original-image-error" role="status" hidden data-exam-original-error>Ảnh chưa tải được. Dùng liên kết mở lớn hoặc mở nguồn đề để tiếp tục đọc.</p><div class="exam-original-links">${link({url:practice.paperPages[paperPageIndex].url},`Mở lớn trang ${paperPageIndex+1}`)}${link(practice.source,practice.source.name || 'Nguồn đề gốc')}</div></details>` : '';
    panel.innerHTML = `<div class="exam-question-top"><span class="eyebrow">CÂU ${currentQuestion+1} / ${practice.questions.length} · ${question.type === 'mcq' ? 'CHỌN MỘT ĐÁP ÁN' : 'ĐÚNG / SAI'}</span>${!finished ? `<button type="button" class="exam-flag-button" data-exam-flag aria-pressed="${attempt.flags[currentQuestion]}">${ui.icon('bookmark',16)}${attempt.flags[currentQuestion] ? 'Đã đánh dấu' : 'Đánh dấu'}</button>` : `<span class="exam-question-points">${scoreLabel(result.points)} / ${scoreLabel(result.maxPoints)} điểm</span>`}</div><h3 tabindex="-1" data-exam-question-heading>${e(question.prompt)}</h3>${question.passage ? `<blockquote class="exam-passage">${e(question.passage)}</blockquote>` : ''}${original}${answerMarkup}${finished ? `<section class="exam-explanation"><h4>${result.correct ? 'Bạn đã trả lời đúng.' : 'Cùng xem lại lập luận.'}</h4>${question.type === 'mcq' ? `<p><strong>Đáp án ${String.fromCharCode(65+question.answer)}.</strong>${answer === null ? ' Bạn chưa chọn đáp án cho câu này.' : ''}</p>` : `<p>Đúng ${result.correctStatements.filter(Boolean).length}/4 ý · ${scoreLabel(result.points)} điểm.</p>`}<p>${e(question.explanation || (practice.kind === 'official' ? (practice.answerSheet ? 'Đối chiếu bảng đáp án chính thức mã ' + (practice.code || '') + '. Đọc nội dung câu hỏi trong đề gốc để xem lại lựa chọn.' : 'Đáp án được đối chiếu với nguồn của đề. Đọc lại câu hỏi và kiểm tra tài liệu gốc để củng cố lập luận.') : 'Đối chiếu từng phương án với bối cảnh, thời gian và phạm vi được hỏi.'))}</p>${question.lessonId && /^[a-z0-9_-]+$/i.test(question.lessonId) ? `<a href="./curriculum.html?lesson=${encodeURIComponent(question.lessonId)}">Ôn bài liên quan ${ui.icon('arrow',14)}</a>` : ''}</section>` : ''}<nav class="exam-question-actions" aria-label="Chuyển câu hỏi"><button type="button" class="btn btn-secondary" data-exam-prev ${currentQuestion === 0 ? 'disabled' : ''}>← Câu trước</button><span>${currentQuestion+1} / ${practice.questions.length}</span><button type="button" class="btn btn-secondary" data-exam-next ${currentQuestion === practice.questions.length-1 ? 'disabled' : ''}>Câu tiếp →</button></nav>${finished && !practice.answerSheet ? `<button type="button" class="exam-text-button" data-exam-ask-ai>${ui.icon('sparkles',15)}Nhờ AI giải thích câu này</button>` : ''}`;
    panel.querySelector('[data-exam-original]')?.addEventListener('toggle',event => { showOriginal = event.target.open; });
    panel.querySelector('[data-exam-original-image]')?.addEventListener('error',() => { panel.querySelector('[data-exam-original-error]').hidden = false; },{once:true});
    panel.querySelectorAll('[data-exam-paper-page]').forEach(button => button.onclick = () => {
      paperPageIndex = Number(button.dataset.examPaperPage); showOriginal = true; renderQuestion();
    });
    panel.querySelectorAll('[data-exam-answer]').forEach(input => input.onchange = () => {
      if (attempt.submittedAt !== null || remainingSeconds(attempt) === 0) { tick(); return; }
      attempt.answers[currentQuestion] = Number(input.value); saveActive();
      panel.querySelectorAll('.exam-option').forEach(label => label.classList.toggle('is-selected',label.querySelector('input').checked));
      updateNav();
    });
    panel.querySelectorAll('[data-exam-part]').forEach(input => input.onchange = () => {
      if (attempt.submittedAt !== null || remainingSeconds(attempt) === 0) { tick(); return; }
      attempt.answers[currentQuestion][Number(input.dataset.examPart)] = input.value === 'true'; saveActive();
      panel.querySelectorAll('.exam-statement label').forEach(label => label.classList.toggle('is-selected',label.querySelector('input').checked));
      updateNav();
    });
    panel.querySelector('[data-exam-flag]')?.addEventListener('click',() => {
      if (remainingSeconds(attempt) === 0) { tick(); return; }
      attempt.flags[currentQuestion] = !attempt.flags[currentQuestion]; saveActive(); renderQuestion(); updateNav();
      panel.querySelector('[data-exam-flag]')?.focus();
    });
    for (const [selector,delta] of [['[data-exam-prev]',-1],['[data-exam-next]',1]]) panel.querySelector(selector).onclick = () => {
      currentQuestion += delta; renderQuestion(); updateNav(); panel.querySelector('[data-exam-question-heading]').focus({preventScroll:true});
    };
    panel.querySelector('[data-exam-ask-ai]')?.addEventListener('click',() => {
      const questionText = question.type === 'mcq'
        ? `${question.prompt}\n${question.options.map((option,index) => `${String.fromCharCode(65+index)}. ${option}`).join('\n')}\nĐáp án để đối chiếu: ${String.fromCharCode(65+question.answer)}.`
        : `${question.prompt}\n${question.statements.map((statement,index) => `${String.fromCharCode(97+index)}. ${statement.text}: ${statement.answer ? 'Đúng' : 'Sai'}`).join('\n')}`;
      document.dispatchEvent(new CustomEvent('timeline:ask-ai',{detail:{question:`Giải thích giúp tôi câu luyện Lịch sử này; đối chiếu lại nếu đáp án chưa phù hợp:\n${questionText}`.slice(0,1200)}}));
    });
  }

  function requestSubmit() {
    if (!attempt || attempt.submittedAt !== null) return;
    if (remainingSeconds(attempt) === 0) { finish('timeout'); return; }
    const incomplete = practice.questions.length-countAnswered(practice,attempt.answers);
    confirmation('Nộp bài và xem kết quả?',incomplete
      ? `Bạn còn ${incomplete} câu chưa chọn đủ. Các ý chưa chọn không được tính đúng. Nộp bài sẽ khóa các lựa chọn và mở đáp án, giải thích.`
      : 'Bạn đã chọn đủ tất cả câu. Nộp bài sẽ khóa các lựa chọn và mở đáp án, giải thích.','Nộp & xem kết quả',() => finish('manual'));
  }

  function finish(reason) {
    if (!attempt || attempt.submittedAt !== null || disposed) return;
    attempt = finishExamAttempt(practice,attempt,reason);
    clearInterval(timer);
    dialog?.close();
    history = [attempt,...history.filter(item => item.practiceId !== attempt.practiceId || item.startedAt !== attempt.startedAt)].slice(0,EXAM_HISTORY_LIMIT);
    setSaved(HISTORY_KEY,history); setSaved(ACTIVE_KEY,null);
    view = 'practice'; draw();
    content.querySelector('[data-exam-question-heading]')?.focus({preventScroll:true});
  }

  function renderHistory() {
    content.innerHTML = `<section class="exam-section-heading"><div><span class="eyebrow">03 / NHÌN LẠI ĐỂ TIẾN BỘ</span><h2>Mỗi lần luyện để lại một dấu.</h2><p>Lưu tối đa ${EXAM_HISTORY_LIMIT} lượt gần nhất trong trình duyệt này. Mở một lượt để xem đáp án và lựa chọn của bạn.</p></div></section>${history.length ? `<div class="exam-history-list">${history.map((item,index) => { const historicPractice = byId.get(item.practiceId); const result = scorePractice(historicPractice,item.answers); return `<article class="exam-history-item"><div class="exam-history-score">${scoreLabel(result.score)}<small>/10</small></div><div><span>${e(dateLabel(item.submittedAt))}</span><h3>${e(historicPractice.title)}</h3><p>${result.correct}/${result.total} câu đúng trọn vẹn · ${item.reason === 'timeout' ? 'Tự nộp hết giờ' : 'Chủ động nộp'}</p></div><button type="button" class="btn btn-secondary" data-exam-history="${index}">Xem bài ${ui.icon('arrow',15)}</button></article>`; }).join('')}</div>` : `<div class="exam-empty"><span>00</span><h3>Lượt luyện đầu tiên đang chờ bạn.</h3><p>Sau khi nộp bài, điểm và câu trả lời của bạn sẽ xuất hiện ở đây.</p><button type="button" class="btn btn-primary" data-exam-first>Chọn đề luyện ${ui.icon('arrow',16)}</button></div>`}`;
    content.querySelector('[data-exam-first]')?.addEventListener('click',() => { if (attempt?.submittedAt !== null) attempt = null; setView('practice'); });
    content.querySelectorAll('[data-exam-history]').forEach(button => button.onclick = () => {
      if (attempt && attempt.submittedAt === null) {
        ui.toast('Bạn có bài đang làm. Hãy nộp bài trước khi mở kết quả cũ.');
        setView('practice'); return;
      }
      attempt = history[Number(button.dataset.examHistory)]; practice = byId.get(attempt.practiceId); currentQuestion = 0; paperPageIndex = 0; setView('practice',true);
    });
  }

  function draw() {
    root.querySelectorAll('[data-exam-view]').forEach(button => {
      button.setAttribute('aria-pressed',String(button.dataset.examView === view));
      if (button.dataset.examView === view) button.setAttribute('aria-current','page'); else button.removeAttribute('aria-current');
    });
    if (view === 'archive') renderArchive();
    else if (view === 'history') renderHistory();
    else if (attempt) renderExam();
    else renderPracticeChoice();
  }

  function updateClock() {
    if (!attempt || attempt.submittedAt !== null) return;
    const seconds = remainingSeconds(attempt);
    const clock = content.querySelector('[data-exam-clock]');
    if (clock) {
      clock.textContent = `${String(Math.floor(seconds/60)).padStart(2,'0')}:${String(seconds%60).padStart(2,'0')}`;
      clock.closest('.exam-clock').classList.toggle('is-urgent',seconds <= 300);
    }
  }
  function tick() {
    if (disposed || !attempt || attempt.submittedAt !== null) return;
    if (remainingSeconds(attempt) === 0) finish('timeout'); else updateClock();
  }
  function startTimer() { clearInterval(timer); if (!disposed && attempt && attempt.submittedAt === null) { tick(); if (attempt.submittedAt === null) timer = setInterval(tick,1000); } }
  const onVisibility = () => { if (!document.hidden) tick(); };
  const onPageHide = () => { saveActive(); clearInterval(timer); };
  const onPageShow = () => startTimer();
  document.addEventListener('visibilitychange',onVisibility);
  window.addEventListener('pagehide',onPageHide);
  window.addEventListener('pageshow',onPageShow);
  draw(); startTimer();
  return () => {
    saveActive(); disposed = true; clearInterval(timer); dialog?.close();
    document.removeEventListener('visibilitychange',onVisibility);
    window.removeEventListener('pagehide',onPageHide); window.removeEventListener('pageshow',onPageShow);
  };
}
