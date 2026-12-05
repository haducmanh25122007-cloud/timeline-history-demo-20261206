/** Editorial entry point. A contemporary heritage photograph sets the scene;
 * event records and source notes retain their separate historical meaning. */
export async function renderEditorialHome(ctx) {
  const { root, api, ui } = ctx;
  const e = ui.escape;
  const [rawPeriods, rawEvents, progress, credit] = await Promise.all([
    api.list('periods'), api.list('events'), api.list('progress'),
    fetch('./assets/photo-credit.json').then(r => r.ok ? r.json() : null).catch(() => null),
  ]);
  const live = items => items.filter(x => !['archived', 'disabled', 'draft'].includes(x.status));
  const periods = live(rawPeriods);
  const events = live(rawEvents);
  const user = api.currentUser();
  const mine = user ? new Set(progress.filter(x => x.userId === user.id && x.completed && x.status !== 'archived').map(x => x.eventId)) : new Set();
  const learned = events.filter(x => mine.has(x.id)).length;
  const percent = events.length ? Math.round(100 * learned / events.length) : 0;
  root.classList.add('editorial-home');
  root.innerHTML = `
    <div class="ed-kicker"><span>BTL–09 / PHÒNG KHÁM PHÁ LỊCH SỬ</span><span>ẤN BẢN TRẢI NGHIỆM 02</span></div>
    <section class="ed-hero" aria-labelledby="ed-title">
      <img class="ed-hero-photo" src="./assets/museum-editorial.webp" alt="Không gian kiến trúc di sản đương đại, minh họa cho hành trình tham quan" fetchpriority="high" width="2400" height="792">
      <div class="ed-hero-shade"></div>
      <div class="ed-hero-copy"><p class="ed-eyebrow"><span></span> MỘT CHUYẾN ĐI QUA NHỮNG TẦNG KÝ ỨC</p>
      <h1 id="ed-title">Lịch sử,<br>từ một góc nhìn <em>khác.</em></h1>
      <p class="ed-lead">Bước vào những câu chuyện đã định hình đất nước.<br>Nhìn thấy bối cảnh. Lần theo kết nối. Tự tìm lời giải.</p>
      <div class="ed-actions"><a class="btn ed-primary" href="./museum.html">Bước vào triển lãm ${ui.icon('arrow', 18)}</a><a class="ed-quiet-link" href="./visitor-preview.html">Mở trục thời gian ${ui.icon('timeline', 17)}</a></div>
      <div class="ed-hero-facts"><span><strong>${String(periods.length).padStart(2, '0')}</strong> chương lịch sử</span><span><strong>${events.length}</strong> dấu mốc để khám phá</span><span><strong>03</strong> cách nhìn trong triển lãm</span></div></div>
      <div class="ed-photo-caption"><span>DI SẢN / KÝ ỨC / NHỮNG GÓC NHÌN</span><span>Ảnh di sản đương đại · Không phải tư liệu của từng sự kiện</span></div>
    </section>
    <section class="ed-introduction"><div><p class="eyebrow">KHÔNG CHỈ GHI NHỚ MỘT NĂM</p><h2>Đặt câu hỏi.<br><em>Kết nối câu chuyện.</em></h2></div><p>Vì sao một sự kiện xảy ra? Điều gì đã thay đổi sau đó? TimeLine mở nhiều lối vào cùng một câu chuyện: đi theo trình tự, quan sát mạng liên hệ hoặc đối chiếu hai dấu mốc.</p><a class="ed-round-link" href="./museum.html" aria-label="Khám phá bảo tàng số">${ui.icon('arrow', 26)}</a></section>
    <section class="ed-experiences" aria-label="Chọn cách khám phá">${[
      ['01', 'Triển lãm dẫn chuyện', 'Từng dấu mốc hiện ra như một trang trưng bày. Bạn chủ động chuyển cảnh hoặc bật trình chiếu.', 'play', 'exhibit'],
      ['02', 'Chòm sao sự kiện', 'Đặt các sự kiện cạnh nhau và lần theo những mối liên hệ đã có trong dữ liệu.', 'network', 'stars'],
      ['03', 'Đối chiếu hai thời điểm', 'Đọc song song bối cảnh, ý nghĩa và nhân vật; nhận ra sự tiếp nối và khác biệt.', 'book', 'compare'],
    ].map(([n, title, copy, icon, view]) => `<a class="ed-experience" href="./museum.html?mode=${view}"><span class="ed-card-top">${n} / CÁCH NHÌN ${ui.icon(icon, 23)}</span><h3>${title}</h3><p>${copy}</p><span class="ed-explore">Khám phá ${ui.icon('arrow', 17)}</span></a>`).join('')}</section>
    <section aria-labelledby="ed-chapters"><div class="ed-section-title"><div><p class="eyebrow">HỒ SƠ LỊCH SỬ / ${String(periods.length).padStart(2, '0')} CHƯƠNG</p><h2 id="ed-chapters">Bạn muốn bắt đầu từ đâu?</h2></div><a class="text-link" href="./visitor-preview.html">Xem mọi dấu mốc ${ui.icon('arrow', 16)}</a></div>
    <div class="ed-chapters">${periods.map((p, i) => `<a href="./museum.html?period=${encodeURIComponent(p.id)}" class="ed-chapter"><span class="ed-chapter-index">${String(i + 1).padStart(2, '0')}</span><span class="ed-chapter-years">${e(p.startYear)}—${e(p.endYear)}</span><span class="ed-chapter-copy"><h3>${e(p.name)}</h3><p>${e(p.description)}</p></span><span class="ed-chapter-count">${events.filter(x => x.periodId === p.id).length} dấu mốc</span>${ui.icon('arrow', 20)}</a>`).join('') || ui.empty('Chưa có chương trưng bày', 'Thư viện đang chờ nội dung được xuất bản.')}</div></section>
    <section class="ed-return"><div><p class="eyebrow">${user ? 'HÀNH TRÌNH CỦA BẠN' : 'TỰ HỌC THEO NHỊP CỦA MÌNH'}</p><h2>${user ? `${learned} dấu mốc đã khám phá.` : 'Một câu hỏi hôm nay.<br>Một góc nhìn mới ngày mai.'}</h2><p>${user ? `${percent}% thư viện đã được bạn đánh dấu hoàn thành trong trình duyệt này.` : 'Quiz có lời giải và sổ tay giúp bạn ghi lại điều mình hiểu, rồi quay lại những điều còn băn khoăn.'}</p></div><div class="ed-actions"><a href="./student-quiz.html" class="btn btn-primary">Thử thách kiến thức ${ui.icon('sparkles', 17)}</a><a href="./student-dashboard.html" class="btn btn-secondary">Góc học tập ${ui.icon('arrow', 16)}</a></div></section>
    <footer class="ed-footer"><span>TIMELINE / HỌC ĐỂ HIỂU</span><p>${credit ? `Ảnh: ${e(credit.author)} · <a href="${e(credit.sourceUrl)}" target="_blank" rel="noopener noreferrer">${e(credit.title)}</a> · <a href="${e(credit.licenseUrl)}" target="_blank" rel="noopener noreferrer">${e(credit.license)}</a>.` : 'Ảnh di sản đương đại dùng để minh họa không gian tham quan.'} Nội dung sự kiện là học liệu demo; nguồn tham khảo nằm trong từng hồ sơ.</p><a href="./about.html">Về bản trải nghiệm ${ui.icon('arrow', 15)}</a></footer>`;
}
