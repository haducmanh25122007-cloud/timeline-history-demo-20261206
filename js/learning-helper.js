/** A deterministic reading aid. It never invents content or calls a remote AI. */
export function learningBrief(event, events = [], links = []) {
  const liveLinks = links.filter(x => !['archived', 'draft', 'disabled'].includes(x.status));
  const outgoing = liveLinks.filter(x => x.fromEventId === event.id);
  const incoming = liveLinks.filter(x => x.toEventId === event.id);
  const byId = new Map(events.filter(x => !['archived', 'draft', 'disabled'].includes(x.status)).map(x => [x.id, x]));
  return {
    summary: [event.name, event.date || event.year, event.location, event.description].filter(x => x !== null && x !== undefined && x !== ''),
    context: event.context || 'Hồ sơ này chưa có phần bối cảnh.',
    significance: event.significance || 'Hồ sơ này chưa có phân tích ý nghĩa.',
    people: Array.isArray(event.people) ? event.people : [],
    question: `Không nhìn hồ sơ: sự kiện “${event.name}” diễn ra khi nào và có ý nghĩa gì?`,
    answer: [event.date || event.year, event.significance || event.description].filter(Boolean).join(' · '),
    connections: [...incoming.map(x => ({ direction: 'Trước sự kiện này', link: x, event: byId.get(x.fromEventId) })), ...outgoing.map(x => ({ direction: 'Tiếp nối sự kiện này', link: x, event: byId.get(x.toEventId) }))].filter(x => x.event).slice(0, 8),
    source: /^https?:\/\//i.test(event.source || '') ? event.source : null,
  };
}

export async function mountLearningHelper(host, event, ctx, events = []) {
  if (!host || !event) return;
  const { ui, api } = ctx;
  const e = ui.escape;
  let links = [];
  try { links = await api.list('causalityLinks'); } catch { /* The reading aid remains useful without graph data. */ }
  if (!host.isConnected) return;
  const data = learningBrief(event, events, links);
  host.classList.add('learning-helper');
  host.innerHTML = `<h3>${ui.icon('sparkles', 19)} Bàn đọc thông minh</h3><p class="helper-intro">Công cụ đọc có cấu trúc từ hồ sơ hiện có. Không phải AI sinh nội dung; không gửi dữ liệu ra ngoài.</p><div class="helper-modes" role="group" aria-label="Công cụ đọc sự kiện">${[['summary', 'Nắm ý chính'], ['context', 'Đặt vào bối cảnh'], ['recall', 'Tự kiểm tra'], ['connections', 'Lần theo liên hệ']].map(([key, label]) => `<button type="button" data-helper-mode="${key}" aria-pressed="${key === 'summary'}">${label}</button>`).join('')}</div><div class="helper-output" aria-live="polite" data-helper-output></div><p class="helper-source">Dữ liệu: hồ sơ “${e(event.name)}”. ${e(event.sourceNote || 'Đối chiếu lại tài liệu của chương trình học trước khi sử dụng chính thức.')} ${data.source ? `<a href="${e(data.source)}" target="_blank" rel="noopener noreferrer">${e(event.sourceLabel || 'Mở cổng tham khảo')}</a>` : ''}</p>`;
  const show = mode => {
    let html;
    if (mode === 'context') html = `<h4>Bối cảnh được ghi trong hồ sơ</h4><p>${e(data.context)}</p><h4>Ý nghĩa</h4><p>${e(data.significance)}</p>${data.people.length ? `<p><strong>Nhân vật / tổ chức:</strong> ${e(data.people.join(', '))}</p>` : ''}`;
    else if (mode === 'recall') html = `<h4>Đóng hồ sơ trong trí nhớ, rồi thử trả lời</h4><p>${e(data.question)}</p><details class="helper-answer"><summary>Mở gợi ý từ hồ sơ</summary><p>${e(data.answer)}</p></details><p><a href="./student-quiz.html?period=${encodeURIComponent(event.periodId || '')}">Luyện tập thêm giai đoạn này ${ui.icon('arrow', 14)}</a></p>`;
    else if (mode === 'connections') html = `<h4>Liên hệ có trong thư viện</h4>${data.connections.length ? `<ul>${data.connections.map(x => `<li><strong>${e(x.direction)}:</strong> <a href="./museum.html?event=${encodeURIComponent(x.event.id)}&mode=stars">${e(x.event.name)}</a> — ${e(x.link.label)}${x.link.description ? `<p>${e(x.link.description)}</p>` : ''}</li>`).join('')}</ul><p class="helper-source">Các liên hệ là mô hình sư phạm của học liệu, không khẳng định nguyên nhân duy nhất.</p>` : '<p>Chưa có liên hệ trực tiếp được biên tập cho sự kiện này. Công cụ không suy đoán mối liên hệ mới.</p>'}`;
    else html = `<h4>Bốn điểm để bắt đầu</h4><ul><li><strong>Sự kiện:</strong> ${e(event.name)}</li><li><strong>Thời điểm:</strong> ${e(event.date || event.year)}</li><li><strong>Diễn biến:</strong> ${e(event.description || 'Chưa có mô tả.')}</li><li><strong>Ý nghĩa:</strong> ${e(data.significance)}</li></ul>`;
    host.querySelector('[data-helper-output]').innerHTML = html;
    host.querySelectorAll('[data-helper-mode]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.helperMode === mode)));
  };
  host.querySelectorAll('[data-helper-mode]').forEach(button => button.addEventListener('click', () => show(button.dataset.helperMode)));
  show('summary');
}
