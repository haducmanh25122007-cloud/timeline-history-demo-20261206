import { groundedHistoryAnswer, normalizeHistoryText } from './history-assistant.js?v=4.3.0';
import { aiApiEndpoint } from './ai-config.js?v=4.3.0';

const MAX_QUESTION = 1200;
const MAX_TURNS = 8;
const MAX_SESSION_MESSAGES = 32;

/** Only public history routes and HTTPS sources may be shown as chat references. */
export function safeAiReference(value, { local = false, base = globalThis.location?.href || 'https://timeline.invalid/' } = {}) {
  if (typeof value !== 'string' || value.length > 2000) return '';
  try {
    const current = new URL(base);
    const url = new URL(value, current);
    if (url.username || url.password) return '';
    if (local) {
      const folder = current.pathname.slice(0, current.pathname.lastIndexOf('/') + 1);
      if (url.origin !== current.origin || !url.pathname.startsWith(folder) || !['museum.html','curriculum.html','visitor-preview.html'].includes(url.pathname.slice(folder.length))) return '';
      return url.href;
    }
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : '';
  } catch { return ''; }
}

export function aiConversationHistory(messages) {
  return (Array.isArray(messages) ? messages : [])
    .filter(message => ['user','assistant'].includes(message?.role) && typeof message.content === 'string' && message.content.trim())
    .slice(-MAX_TURNS)
    .map(({role,content}) => ({role,content:content.slice(0,1600)}));
}

/** This reads IDs and public lesson headings; it never inspects account or teacher forms. */
function publicContext() {
  const params = new URLSearchParams(location.search);
  const page = document.body.dataset.page;
  const eventId = ['museum','visitor-preview','student-timeline'].includes(page) ? params.get('event') || '' : '';
  const lessonId = page === 'curriculum' ? params.get('lesson') || '' : '';
  const title = lessonId ? document.querySelector('[data-reader-title]')?.textContent : eventId ? document.querySelector('.museum-story h2, .study-event-detail h2')?.textContent : '';
  return {eventId:eventId.slice(0,80),lessonId:lessonId.slice(0,80),title:title?.trim().slice(0,150) || ''};
}

export function initAiChat({api,ui}) {
  if (document.querySelector('[data-ai-chat-open]') || ['login','register','forgot-password','403','404'].includes(document.body.dataset.page)) return;
  const escape = ui.escape;
  const launcher = document.createElement('button');
  launcher.type = 'button';
  launcher.className = 'ai-chat-launcher';
  launcher.dataset.aiChatOpen = '';
  launcher.setAttribute('aria-haspopup','dialog');
  launcher.setAttribute('aria-controls','timeline-ai-chat');
  launcher.setAttribute('aria-expanded','false');
  launcher.innerHTML = `${ui.icon('sparkles',21)}<span>Hỏi AI</span><i aria-hidden="true"></i>`;
  const dialog = document.createElement('dialog');
  dialog.id = 'timeline-ai-chat';
  dialog.className = 'ai-chat-dialog';
  dialog.dataset.aiChatDialog = '';
  dialog.setAttribute('aria-labelledby','ai-chat-title');
  dialog.innerHTML = `<header class="ai-chat-header"><span class="ai-chat-emblem" aria-hidden="true">${ui.icon('sparkles',21)}</span><div><span class="ai-chat-eyebrow">BẠN ĐỒNG HÀNH HỌC LỊCH SỬ</span><h2 id="ai-chat-title">Trợ lý TimeLine</h2></div><button type="button" class="ai-chat-icon" data-ai-chat-close aria-label="Đóng trợ lý">${ui.icon('close',19)}</button></header>
    <div class="ai-chat-toolbar"><div class="ai-chat-modes" role="group" aria-label="Chọn chế độ trợ lý"><button type="button" data-ai-mode="ai" aria-pressed="false" disabled>${ui.icon('sparkles',14)}AI</button><button type="button" data-ai-mode="local" aria-pressed="true">${ui.icon('book',14)}Tra cứu học liệu</button></div><button type="button" class="ai-chat-icon" data-ai-clear aria-label="Xóa hội thoại">${ui.icon('trash',16)}</button></div>
    <div class="ai-chat-connection"><p data-ai-status role="status">Đang kiểm tra kết nối AI…</p><button type="button" data-ai-recheck aria-label="Kiểm tra lại kết nối AI">${ui.icon('refresh',14)}</button></div>
    <div class="ai-chat-context" data-ai-context hidden></div>
    <div class="ai-chat-messages" data-ai-messages role="log" aria-label="Hội thoại trợ lý" aria-live="polite" aria-relevant="additions text"></div>
    <div class="ai-chat-suggestions" data-ai-suggestions aria-label="Gợi ý câu hỏi"></div>
    <form class="ai-chat-form" data-ai-form><label class="ai-chat-label" for="ai-chat-question">Câu hỏi của bạn</label><div class="ai-chat-input-row"><textarea id="ai-chat-question" data-ai-question rows="2" maxlength="${MAX_QUESTION}" placeholder="Hỏi về một bài học, sự kiện, nhân vật…" required></textarea><button type="submit" data-ai-send aria-label="Gửi câu hỏi">${ui.icon('arrow',19)}</button><button type="button" data-ai-stop aria-label="Dừng trả lời" hidden>${ui.icon('close',18)}</button></div><div class="ai-chat-compose-note"><span>Enter để gửi · Shift + Enter xuống dòng</span><span data-ai-count>0/${MAX_QUESTION}</span></div></form>
    <footer class="ai-chat-privacy">Câu hỏi và các lượt trao đổi được gửi tới nhà cung cấp khi dùng AI. Không gửi dữ liệu cá nhân. Hội thoại chỉ giữ trong trang này.</footer>`;
  document.body.append(launcher,dialog);
  const log = dialog.querySelector('[data-ai-messages]');
  const input = dialog.querySelector('[data-ai-question]');
  const send = dialog.querySelector('[data-ai-send]');
  const stop = dialog.querySelector('[data-ai-stop]');
  const statusLine = dialog.querySelector('[data-ai-status]');
  const recheck = dialog.querySelector('[data-ai-recheck]');
  const modeButtons = [...dialog.querySelectorAll('[data-ai-mode]')];
  let mode = 'local';
  let modeChosen = false;
  let status = {configured:false,provider:'',model:''};
  let request = null;
  let checking = null;
  let eventsPromise;
  let lessonsPromise;
  let messages = [];
  let destroyed = false;
  let sequence = 0;

  function welcome() {
    log.replaceChildren();
    const intro = document.createElement('div');
    intro.className = 'ai-chat-welcome';
    intro.innerHTML = `<span aria-hidden="true">${ui.icon('book',26)}</span><h3>Mỗi câu hỏi mở<br>một góc nhìn.</h3><p>Giải thích bối cảnh, kết nối sự kiện hoặc cùng ôn một bài vừa đọc.</p><small>AI có thể nhầm. Luôn đối chiếu nguồn và hướng dẫn của giáo viên.</small>`;
    log.append(intro);
  }
  welcome();

  function scrollLog() { log.scrollTop = log.scrollHeight; }

  function addMessage(role, text, {label='',sources=[],error=false,pending=false} = {}) {
    log.querySelector('.ai-chat-welcome')?.remove();
    const article = document.createElement('article');
    article.className = `ai-chat-message ai-chat-message-${role}${error ? ' is-error' : ''}${pending ? ' is-pending' : ''}`;
    const heading = document.createElement('span');
    heading.className = 'ai-chat-speaker';
    heading.textContent = label || (role === 'user' ? 'BẠN' : mode === 'ai' ? 'TIMELINE / AI' : 'TRA CỨU HỌC LIỆU');
    const copy = document.createElement('div');
    copy.className = 'ai-chat-answer';
    copy.textContent = String(text || '');
    article.append(heading,copy);
    if (sources.length) {
      const references = document.createElement('div');
      references.className = 'ai-chat-references';
      const title = document.createElement('strong');
      title.textContent = 'Học liệu dùng để đối chiếu';
      references.append(title);
      for (const [sourceIndex,source] of sources.slice(0,6).entries()) {
        if (!source || typeof source !== 'object') continue;
        const localHref = safeAiReference(source.href,{local:true});
        const externalHref = safeAiReference(source.url);
        if (!localHref && !externalHref) continue;
        const row = document.createElement('div');
        const link = document.createElement('a');
        link.textContent = `[${sourceIndex + 1}] ${String(source.title || 'Mở hồ sơ tư liệu').slice(0,180)}`;
        link.href = localHref || externalHref;
        if (!localHref) { link.target = '_blank'; link.rel = 'noopener noreferrer'; }
        row.append(link);
        if (localHref && externalHref) {
          const external = document.createElement('a');
          external.textContent = 'Nguồn gốc ↗';
          external.href = externalHref;
          external.target = '_blank'; external.rel = 'noopener noreferrer';
          external.className = 'ai-chat-external-source';
          row.append(external);
        }
        references.append(row);
      }
      if (references.children.length > 1) article.append(references);
    }
    log.append(article);
    while (log.children.length > MAX_SESSION_MESSAGES) log.firstElementChild.remove();
    scrollLog();
    return article;
  }

  function busy(value) {
    send.hidden = value;
    stop.hidden = !value;
    input.disabled = value;
    modeButtons.forEach(button => button.disabled = value || button.dataset.aiMode === 'ai' && !status.configured);
    dialog.querySelector('[data-ai-clear]').disabled = value;
    dialog.querySelectorAll('[data-ai-suggestion]').forEach(button => button.disabled = value || button.dataset.aiNeedsContext === 'true' && !publicContext().title);
    log.setAttribute('aria-busy',String(value));
  }

  function drawContext() {
    const context = publicContext();
    const label = dialog.querySelector('[data-ai-context]');
    label.hidden = !context.title;
    label.textContent = context.title ? `ĐANG XEM · ${context.title}` : '';
    const suggestions = dialog.querySelector('[data-ai-suggestions]');
    const choices = mode === 'ai' ? [
      [context.title ? `Giải thích ngắn gọn bài “${context.title}”, nêu 3 ý chính.` : '', 'Giải thích bài đang xem',true],
      ['So sánh bối cảnh Cách mạng tháng Tám năm 1945 và chiến thắng Điện Biên Phủ năm 1954.','So sánh hai sự kiện',false],
      [context.title ? `Tạo 3 câu hỏi ôn tập về “${context.title}”. Đặt câu hỏi trước, chờ tôi trả lời rồi mới giải thích.` : 'Tạo 3 câu hỏi ôn tập về Tuyên ngôn Độc lập năm 1945. Đặt câu hỏi trước, chờ tôi trả lời rồi mới giải thích.','Tự kiểm tra 3 câu',false],
    ] : [
      [context.title || '', 'Tra bài đang xem',true],
      ['Apollo 11','Apollo 11',false],
      ['Tuyên ngôn Độc lập','Tuyên ngôn Độc lập',false],
    ];
    suggestions.innerHTML = choices.map(([question,label,needsContext]) => `<button type="button" data-ai-suggestion="${escape(question)}" data-ai-needs-context="${needsContext}" ${needsContext && !context.title ? 'disabled' : ''}>${escape(label)}</button>`).join('');
    suggestions.querySelectorAll('button').forEach(button => {
      button.onclick = () => { input.value = button.dataset.aiSuggestion; updateCount(); input.focus(); };
    });
  }

  function setMode(value,{chosen=false} = {}) {
    if (value === 'ai' && !status.configured) return;
    if (chosen) modeChosen = true;
    mode = value;
    modeButtons.forEach(button => button.setAttribute('aria-pressed',String(button.dataset.aiMode === mode)));
    input.placeholder = mode === 'ai' ? 'Nhờ AI giải thích, so sánh hoặc gợi ý ôn tập…' : 'Nhập tên sự kiện, bài học, nhân vật hoặc năm…';
    drawContext();
  }

  async function checkConnection() {
    if (checking) return checking;
    let endpoint;
    try { endpoint = aiApiEndpoint('status'); }
    catch {
      status = {configured:false};
      statusLine.textContent = 'Kết nối AI của website chưa hợp lệ. Bạn vẫn có thể tra cứu học liệu.';
      setMode('local');
      busy(!!request);
      return;
    }
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(),8000);
    recheck.disabled = true;
    statusLine.textContent = 'Đang kiểm tra kết nối AI…';
    checking = (async () => {
      try {
        const response = await fetch(endpoint,{headers:{Accept:'application/json'},signal:controller.signal,cache:'no-store',credentials:'same-origin',redirect:'error'});
        const data = response.ok ? await response.json() : null;
        status = data && typeof data.configured === 'boolean' ? data : {configured:false};
        if (destroyed) return;
        if (status.configured) {
          const provider = status.provider === 'gemini' ? 'Gemini' : status.provider === 'openai' ? 'OpenAI' : 'Nhà cung cấp AI';
          statusLine.textContent = `Chế độ AI đã bật · ${provider}`;
          if (!modeChosen) setMode('ai');
        } else {
          statusLine.textContent = 'AI hiện chưa khả dụng. Bạn vẫn có thể tra cứu học liệu.';
          setMode('local');
        }
      } catch {
        if (destroyed) return;
        status = {configured:false};
        statusLine.textContent = 'Tạm thời chưa kết nối được AI. Bạn vẫn có thể tra cứu học liệu.';
        setMode('local');
      } finally {
        clearTimeout(timeout);
        checking = null;
        if (!destroyed) { recheck.disabled = false; busy(!!request); }
      }
    })();
    return checking;
  }

  async function localLookup(question, context, signal) {
    eventsPromise ||= api.list('events').catch(error => { eventsPromise = null; throw error; });
    lessonsPromise ||= fetch('./assets/data/curriculum.json').then(response => response.ok ? response.json() : {lessons:[]}).then(data => Array.isArray(data.lessons) ? data.lessons : []).catch(() => []);
    const [events,lessons] = await Promise.all([eventsPromise,lessonsPromise]);
    if (signal.aborted) throw new DOMException('Stopped','AbortError');
    const phrase = normalizeHistoryText(question);
    const selectedLesson = lessons.find(item => item.id === context.lessonId && (normalizeHistoryText(item.title) === phrase || /bai dang xem|bai nay/.test(phrase)));
    const selectedEvent = events.find(item => item.id === context.eventId && item.status === 'published' && (normalizeHistoryText(item.name) === phrase || /bai dang xem|su kien nay|ho so nay/.test(phrase)));
    const matchedLesson = selectedLesson || lessons.find(item => phrase.length > 4 && normalizeHistoryText(item.title).includes(phrase));
    if (matchedLesson) {
      return {answer:`${matchedLesson.title}\n\n${matchedLesson.summary}\n\n${(matchedLesson.keyPoints || []).map(point=>`• ${point}`).join('\n')}\n\nĐây là trích đoạn học liệu có sẵn, chưa phải câu trả lời do AI tạo.`,sources:[{id:matchedLesson.id,title:matchedLesson.title,href:`./curriculum.html?lesson=${encodeURIComponent(matchedLesson.id)}`,url:matchedLesson.sources?.find(source => safeAiReference(source.url))?.url}]};
    }
    const result = selectedEvent ? {matches:[{event:selectedEvent,source:selectedEvent.source}]} : groundedHistoryAnswer(question,events);
    if (!result.matches.length) return {answer:'Chưa tìm thấy hồ sơ đủ gần. Thử tên sự kiện, nhân vật, địa danh hoặc năm cụ thể. Chế độ tra cứu chỉ lấy đoạn học liệu có sẵn; cần kết nối AI để giải thích hoặc tạo câu hỏi mới.',sources:[]};
    return {answer:`${result.matches.map(({event}) => `${event.name}${event.dateLabel || event.year ? ` · ${event.dateLabel || event.year}` : ''}\n${event.description || ''}${event.significance ? `\nÝ nghĩa: ${event.significance}` : ''}`).join('\n\n')}\n\nĐây là trích đoạn học liệu có sẵn, chưa phải câu trả lời do AI tạo.`,sources:result.matches.map(({event,source})=>({id:event.id,title:event.name,url:source,href:`./museum.html?event=${encodeURIComponent(event.id)}&period=${encodeURIComponent(event.periodId || '')}&mode=exhibit`}))};
  }

  function updateCount() { dialog.querySelector('[data-ai-count]').textContent = `${input.value.length}/${MAX_QUESTION}`; }

  async function ask(questionOverride) {
    const question = String(questionOverride ?? input.value).trim();
    if (!question || question.length > MAX_QUESTION || request) return;
    const requestMode = mode;
    const context = publicContext();
    const history = aiConversationHistory(messages);
    const controller = new AbortController();
    const id = ++sequence;
    request = controller;
    const timeout = setTimeout(() => controller.abort('timeout'),130000);
    addMessage('user',question);
    const waiting = addMessage('assistant',requestMode === 'ai' ? 'Đang đọc học liệu và soạn câu trả lời…' : 'Đang tìm trong học liệu…',{pending:true,label:requestMode === 'ai' ? 'AI ĐANG TRẢ LỜI' : 'ĐANG TRA CỨU'});
    input.value = ''; updateCount(); busy(true);
    try {
      let result;
      if (requestMode === 'local') result = await localLookup(question,context,controller.signal);
      else {
        const response = await fetch(aiApiEndpoint('chat'),{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify({question,eventId:context.eventId,lessonId:context.lessonId,messages:history}),signal:controller.signal,credentials:'same-origin',redirect:'error'});
        let data;
        try { data = await response.json(); } catch { throw new Error('Máy chủ chưa trả về dữ liệu AI hợp lệ. Thử kiểm tra lại kết nối.'); }
        if (!response.ok) {
          if (data?.error?.code === 'NOT_CONFIGURED') {
            status.configured = false;
            statusLine.textContent = 'AI hiện chưa khả dụng. Đã chọn Tra cứu học liệu cho câu hỏi tiếp theo.';
            setMode('local');
          }
          throw new Error(typeof data?.error?.message === 'string' ? data.error.message.slice(0,500) : response.status === 429 ? 'Đã đạt giới hạn yêu cầu. Chờ một lúc rồi thử lại.' : 'Chưa nhận được phản hồi từ AI. Vui lòng thử lại.');
        }
        if (data?.mode !== 'ai' || typeof data.answer !== 'string' || !data.answer.trim()) throw new Error('AI chưa trả về câu trả lời đầy đủ. Vui lòng thử lại.');
        result = data;
      }
      if (destroyed || id !== sequence || controller.signal.aborted) return;
      waiting.remove();
      addMessage('assistant',result.answer.slice(0,18000),{sources:Array.isArray(result.sources) ? result.sources : [],label:requestMode === 'ai' ? 'TIMELINE / AI' : 'TRA CỨU HỌC LIỆU · KHÔNG DÙNG AI'});
      if (requestMode === 'ai') messages = [...messages,{role:'user',content:question},{role:'assistant',content:result.answer}].slice(-MAX_TURNS);
    } catch (error) {
      if (destroyed || id !== sequence) return;
      waiting.remove();
      const cancelled = controller.signal.aborted;
      const message = cancelled ? controller.signal.reason === 'timeout' ? 'Yêu cầu đã quá thời gian chờ. Bạn có thể thử lại.' : 'Đã dừng yêu cầu. Chưa nhận được câu trả lời hoàn chỉnh.' : error.message || 'Chưa kết nối được trợ lý. Hãy thử lại.';
      const article = addMessage('assistant',message,{error:true,label:cancelled ? 'YÊU CẦU ĐÃ DỪNG' : 'CHƯA THỂ TRẢ LỜI'});
      const retry = document.createElement('button');
      retry.type = 'button'; retry.className = 'ai-chat-retry'; retry.dataset.aiRetry = '';
      retry.textContent = 'Điền lại câu hỏi';
      retry.onclick = () => { input.value = question; updateCount(); input.focus(); };
      article.append(retry);
    } finally {
      clearTimeout(timeout);
      if (id === sequence) { request = null; busy(false); input.focus(); scrollLog(); }
    }
  }

  function openChat(question = '') {
    drawContext();
    if (!dialog.open) dialog.showModal();
    launcher.setAttribute('aria-expanded','true');
    if (question) { input.value = String(question).slice(0,MAX_QUESTION); updateCount(); }
    input.focus();
    void checkConnection();
  }
  launcher.onclick = () => openChat();
  const askFromPage = event => openChat(typeof event.detail?.question === 'string' ? event.detail.question : '');
  document.addEventListener('timeline:ask-ai',askFromPage);
  dialog.querySelector('[data-ai-chat-close]').onclick = () => dialog.close();
  dialog.addEventListener('close',() => { request?.abort(); launcher.setAttribute('aria-expanded','false'); launcher.focus(); });
  dialog.addEventListener('click',event => { if (event.target === dialog) { const bounds = dialog.getBoundingClientRect(); if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close(); } });
  dialog.querySelector('[data-ai-form]').onsubmit = event => { event.preventDefault(); void ask(); };
  input.oninput = updateCount;
  input.onkeydown = event => { if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) { event.preventDefault(); void ask(); } };
  stop.onclick = () => request?.abort();
  recheck.onclick = () => void checkConnection();
  modeButtons.forEach(button => { button.onclick = () => { if (!request) setMode(button.dataset.aiMode,{chosen:true}); }; });
  dialog.querySelector('[data-ai-clear]').onclick = () => { messages = []; welcome(); input.value = ''; updateCount(); input.focus(); };
  window.addEventListener('pagehide',event => { if (!event.persisted) destroyed = true; request?.abort(); });
  drawContext();
  return () => { destroyed = true; sequence++; request?.abort(); document.removeEventListener('timeline:ask-ai',askFromPage); dialog.close(); dialog.remove(); launcher.remove(); };
}
