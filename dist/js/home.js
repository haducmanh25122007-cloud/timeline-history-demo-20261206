import { formatHistoricalYear } from './history.js?v=5.0.1';
/** Editorial entry point. A contemporary heritage photograph sets the scene;
 * event records and source notes retain their separate historical meaning. */
import { loadMediaManifest, mediaById } from './event-media.js?v=5.0.1';
export async function renderEditorialHome(ctx) {
  const { root, api, ui } = ctx;
  const e = ui.escape;
  const [rawPeriods, rawEvents, progress, credit] = await Promise.all([
    api.list('periods'), api.list('events'), api.list('progress'),
    fetch('./assets/photo-credit.json').then(r => r.ok ? r.json() : null).catch(() => null), loadMediaManifest(),
  ]);
  const live = items => items.filter(x => !['archived', 'disabled', 'draft'].includes(x.status));
  const periods = live(rawPeriods);
  const events = live(rawEvents);
  const user = api.currentUser();
  const mine = user ? new Set(progress.filter(x => x.userId === user.id && x.completed && x.status !== 'archived').map(x => x.eventId)) : new Set();
  const learned = events.filter(x => mine.has(x.id)).length;
  const percent = events.length ? Math.round(100 * learned / events.length) : 0;
  const visualStops = [
    ['e106','pyramids','01 / VĂN MINH','Từ những công trình','đi qua thiên niên kỷ.'],
    ['e48','independence','02 / VIỆT NAM','Một quảng trường.','Một bước ngoặt.'],
    ['e85','bastille','03 / CÁCH MẠNG','Khi trật tự cũ','bắt đầu thay đổi.'],
    ['e102','apollo','04 / KHÁM PHÁ','Một bước chân.','Một chân trời mới.'],
  ].flatMap(([id,mediaId,kicker,line1,line2]) => {
    const event = events.find(item => item.id === id);
    const media = mediaById(mediaId);
    return event && media ? [{event,media,kicker,line1,line2}] : [];
  });
  root.classList.add('editorial-home');
  const experiences = [
    ['01', 'TRIỂN LÃM DẪN CHUYỆN', 'Đi qua từng', 'lớp ký ức.', 'Từng dấu mốc, từng bối cảnh. Tự chuyển cảnh hoặc bật trình chiếu để đi theo nhịp của câu chuyện.', 'exhibit', 'Khám phá triển lãm'],
    ['02', 'CHÒM SAO SỰ KIỆN', 'Mọi điều đều', 'có kết nối.', 'Lần theo các đường nối nhân quả. Một góc nhìn toàn cảnh về những điều đã dẫn đến nhau.', 'stars', 'Lần theo kết nối'],
    ['03', 'ĐỐI CHIẾU THỜI ĐIỂM', 'Đặt quá khứ', 'cạnh nhau.', 'Hai thời điểm trong cùng một khung nhìn. Đọc bối cảnh, nhân vật và điều gì đã thực sự thay đổi.', 'compare', 'Mở bàn đối chiếu'],
  ];
  root.innerHTML = `
    <section class="ed-hero" aria-labelledby="ed-title">
      <div class="ed-hero-image-wrap"><img class="ed-hero-photo" data-parallax="32" src="./assets/museum-editorial.webp" alt="Ngọ Môn, Huế trong ảnh kiến trúc đương đại của Lưu Ly" fetchpriority="high" width="2400" height="792"></div>
      <div class="ed-hero-shade" aria-hidden="true"></div>
      <div class="ed-hero-grid" aria-hidden="true"></div>
      <div class="ed-kicker"><span><i></i> TIMELINE / BẢO TÀNG KÝ ỨC</span><button class="ed-preview-link" type="button" data-tour-preview>${ui.icon("play",12)} Xem trước hành trình</button></div>
      <div class="ed-hero-copy">
        <p class="ed-eyebrow" data-reveal><span>KHÔNG GIAN 01</span><i></i> BƯỚC QUA NHỮNG TẦNG THỜI GIAN</p>
        <h1 id="ed-title" aria-label="Lịch sử, từ một góc nhìn khác."><span class="ed-title-line" data-reveal>Lịch sử,</span><span class="ed-title-line ed-title-middle" data-reveal>từ một góc nhìn</span><span class="ed-title-line ed-title-final" data-reveal><em>khác.</em><span class="ed-title-star" aria-hidden="true">✳</span></span></h1>
        <div class="ed-hero-bottom" data-reveal><p class="ed-lead">Khám phá ${events.length} sự kiện qua trục thời gian, sơ đồ nhân quả và bài tập tương tác.</p><div class="ed-actions"><a class="btn ed-primary" data-magnetic href="./visitor-preview.html?period=p4&amp;event=e46">Học thử 3 phút ${ui.icon('arrow',17)}</a><a class="ed-preview-link" href="./museum.html">Khám phá bảo tàng ${ui.icon('arrow',16)}</a></div></div>
      </div>
      <aside class="ed-hero-aside" aria-label="Thông tin hành trình"><span class="ed-vertical-label">HỒ SƠ DI SẢN / NGỌ MÔN, HUẾ</span><span class="ed-aside-cross" aria-hidden="true">+</span><p>QUÁ KHỨ<br>VẪN ĐANG<br><em>LÊN TIẾNG.</em></p><a href="#ed-experience-title" class="ed-scroll-cue">CUỘN ĐỂ KHÁM PHÁ <span>↓</span></a></aside>
      <span class="ed-ghost-year" aria-hidden="true" data-parallax="-20">938</span>
      <div class="ed-hero-footer"><span><b>${String(periods.length).padStart(2, '0')}</b> CHƯƠNG LỊCH SỬ <i>/</i> <b>${events.length}</b> DẤU MỐC</span><span>Ảnh kiến trúc đương đại · Không phải ảnh của từng sự kiện</span><span class="ed-coordinates">16°28′ N / 107°34′ E</span></div>
    </section>
    <div class="ed-reel" aria-label="Khám phá, kết nối và đặt câu hỏi về lịch sử"><div class="ed-reel-track" aria-hidden="true">${Array.from({length:4}, () => '<span>KHÁM PHÁ</span><i>✳</i><span class="ed-reel-outline">KẾT NỐI</span><i>✳</i><span>ĐẶT CÂU HỎI</span><i>✳</i>').join('')}</div></div>
    <div class="ed-content">
      <section class="ed-exam-entry lab-entry" aria-label="Phòng thực hành"><div><p class="ed-eyebrow">PHÒNG THỰC HÀNH / 13 HỒ SƠ</p><h2>Đọc ảnh. Xếp mốc. Tìm lời giải.</h2><p>Chọn một hồ sơ, thử sức với ba câu hỏi rồi xem lại những chỗ dễ nhầm. Học ngay, không cần đăng nhập.</p></div><a class="btn btn-primary" href="./practice.html">Vào phòng thực hành ${ui.icon('arrow', 17)}</a></section>
      <section class="ed-curriculum-entry" aria-label="Lịch sử THPT" style="border-bottom:1px solid var(--line);padding:28px 0;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:18px"><div><p class="ed-eyebrow">PHÒNG ĐỌC MỚI / LỚP 10 · 11 · 12</p><p style="font-size:14px;color:var(--muted);margin-top:9px">Lịch sử Việt Nam, thế giới và Đông Nam Á. Đọc bài, xem mạch thời gian, tự kiểm tra.</p></div><a class="btn btn-secondary" href="./curriculum.html">Mở Lịch sử THPT ${ui.icon('arrow',17)}</a></section>
      <section class="ed-exam-entry" aria-label="Ôn thi tốt nghiệp THPT"><div><p class="ed-eyebrow">PHÒNG ÔN THI / LỊCH SỬ</p><h2>Hiểu mạch sử. Vững phòng thi.</h2><p>Đề các năm 2022–2026, đề gốc 2026 có chấm điểm và bộ luyện có giải thích. Làm bài 50 phút, lưu tiến độ và ôn lại câu sai.</p></div><a class="btn btn-primary" href="./exam-prep.html">Vào phòng ôn thi ${ui.icon('arrow',17)}</a></section>
      <section class="ed-introduction" aria-labelledby="ed-experience-title"><div class="ed-section-label" data-reveal><span>01 — CÁCH KHÁM PHÁ</span><i></i><small>CHỌN MỘT GÓC NHÌN</small></div><div><h2 id="ed-experience-title" data-reveal>Đừng chỉ nhớ.<br><em>Hãy nhìn sâu hơn.</em></h2></div><div class="ed-intro-copy" data-reveal><p>Lịch sử không đứng yên trên một đường thẳng. Đi vào bối cảnh, nhìn ra kết nối, đặt những chuyển biến cạnh nhau.</p><a class="ed-text-link" href="./museum.html">Ba lối vào. Một dòng chảy. ${ui.icon('arrow', 18)}</a></div></section>
      <section class="ed-experiences" aria-label="Chọn cách khám phá">${experiences.map(([n,kicker,line1,line2,copy,mode,cta], i) => `<a class="ed-experience ed-experience-${i + 1}" href="./museum.html?mode=${mode}" data-reveal data-tilt data-spotlight><img src="${e(mediaById(['independence','bastille','bandung'][i])?.url || './assets/museum-editorial.webp')}" loading="lazy" alt="${e(mediaById(['independence','bastille','bandung'][i])?.caption || 'Ảnh di sản đương đại')}"><div class="ed-card-shade"></div><div class="ed-card-top"><span>${kicker}</span><span class="ed-card-index">${n}</span></div><div class="ed-experience-copy"><h3>${line1}<br><em>${line2}</em></h3><p>${copy}</p><span class="ed-explore">${cta}<span>${ui.icon('arrow', 19)}</span></span></div></a>`).join('')}</section>
      <section class="ed-visual-stops" aria-labelledby="ed-visual-title"><div class="ed-section-label"><span>02 — LỊCH SỬ QUA ỐNG KÍNH</span><i></i><small>CHỌN MỘT ĐIỂM CHẠM</small></div><div class="ed-visual-heading"><h2 id="ed-visual-title">Để tư liệu<br><em>kể câu chuyện.</em></h2><p>Một bức ảnh, một hiện vật, một câu hỏi.<br>Bắt đầu từ điều khiến bạn tò mò.</p></div><div class="ed-visual-grid">${visualStops.map(({event,media,kicker,line1,line2}) => `<a class="ed-visual-stop" href="./museum.html?event=${encodeURIComponent(event.id)}&period=${encodeURIComponent(event.periodId)}&mode=exhibit"><span class="ed-stop-kicker">${kicker}</span><div class="ed-stop-photo"><img src="${e(media.url)}" alt="${e(media.caption)}" loading="lazy" decoding="async"><span class="ed-stop-arrow" aria-hidden="true">${ui.icon('arrow',22)}</span></div><span class="ed-stop-date">${e(event.dateLabel || formatHistoricalYear(event.year))}</span><h3>${line1}<br><em>${line2}</em></h3><span class="ed-stop-name">${e(event.name)}</span><small>${e(media.kind)} · ${e(media.license)}</small></a>`).join('')}</div><p class="ed-stop-credit">Tranh lịch sử và ảnh di sản đương đại có nhãn riêng. Tác giả, chú thích đầy đủ và liên kết nguồn nằm trong từng hồ sơ.</p></section>
      <section class="ed-chapter-section" aria-labelledby="ed-chapters"><div class="ed-section-label" data-reveal><span>03 — NHỮNG CHƯƠNG SỬ</span><i></i><small>${String(periods.length).padStart(2, '0')} HỒ SƠ / ${events.length} DẤU MỐC</small></div><div class="ed-section-title" data-reveal><h2 id="ed-chapters">Một dòng chảy.<br><em>Nhiều bước ngoặt.</em></h2><p>Chọn nơi bạn muốn bắt đầu.<br>Mỗi chương mở ra một miền ký ức.</p><a class="ed-round-link" data-magnetic href="./visitor-preview.html" aria-label="Xem mọi dấu mốc trên trục thời gian">${ui.icon('arrow', 26)}</a></div>
      <div class="ed-chapters">${periods.map((p,i) => `<a href="./museum.html?period=${encodeURIComponent(p.id)}" class="ed-chapter ${i % 2 ? 'ed-chapter-alternate' : ''}" data-reveal><span class="ed-chapter-index">${String(i + 1).padStart(2, '0')}</span><span class="ed-chapter-copy"><span class="ed-chapter-years">${e(formatHistoricalYear(p.startYear))} <i>—</i> ${e(formatHistoricalYear(p.endYear))}</span><h3>${e(p.name)}</h3><p>${e(p.description)}</p></span><span class="ed-chapter-count"><b>${String(events.filter(x => x.periodId === p.id).length).padStart(2, '0')}</b><small>DẤU MỐC</small></span><span class="ed-chapter-arrow">${ui.icon('arrow', 25)}</span></a>`).join('') || ui.empty('Chưa có chương trưng bày', 'Thư viện đang chờ nội dung được xuất bản.')}</div></section>
      <section class="ed-return" data-reveal><span class="ed-return-symbol" aria-hidden="true">✳</span><div><p class="ed-eyebrow">${user ? 'HÀNH TRÌNH CỦA BẠN' : 'ĐỂ MỖI CHUYẾN ĐI ĐỀU ĐỌNG LẠI'}</p><h2>${user ? `${learned} dấu mốc.<br><em>Một góc nhìn của bạn.</em>` : 'Mang theo một<br><em>điều vừa hiểu.</em>'}</h2><p>${user ? `Bạn đã đánh dấu hoàn thành ${percent}% thư viện trong trình duyệt này. Tiếp tục câu chuyện đang còn mở.` : 'Thử lại điều vừa học. Ghi một ý nghĩ vào sổ tay.<br>Quay lại với một câu hỏi mới.'}</p></div><div class="ed-return-actions"><a href="./student-quiz.html" class="btn ed-primary" data-magnetic>Thử thách kiến thức <span class="ed-button-arrow">${ui.icon('arrow',19)}</span></a><a href="./student-dashboard.html" class="ed-text-link">Góc học tập của bạn ${ui.icon('arrow',17)}</a></div></section>
      <footer class="ed-footer"><div><a class="ed-footer-brand" href="./index.html">TimeLine<span>© BTL–09 · HỌC ĐỂ HIỂU</span></a></div><p>${credit ? `Ảnh: ${e(credit.author)} · <a href="${e(credit.sourceUrl)}" target="_blank" rel="noopener noreferrer">${e(credit.title)}</a> · <a href="${e(credit.licenseUrl)}" target="_blank" rel="noopener noreferrer">${e(credit.license)}</a>. Đã thu nhỏ và chuyển WebP.` : 'Ảnh di sản đương đại dùng để minh họa không gian tham quan.'}<br>Ảnh các thẻ: Ba Đình 1945 (tác giả chưa xác định, phạm vi công cộng); Bastille (Jean-Pierre Houël, phạm vi công cộng); Bandung 1955 (tác giả chưa xác định, phạm vi công cộng). Nguồn và giấy phép trong <a href="./gallery.html">Kho tư liệu</a> và từng hồ sơ.</p><a class="ed-footer-about" href="./about.html">Về TimeLine ${ui.icon('arrow',16)}</a></footer>
    </div>`;
  root.querySelector('[data-tour-preview]').addEventListener('click', () => {
    const steps = [
      ['01 / BƯỚC VÀO', 'Một sự kiện, nhiều lớp nghĩa.', 'Trong Triển lãm, chọn giai đoạn rồi dùng mũi tên để đọc từng dấu mốc. Mở hồ sơ để xem bối cảnh, nhân vật và ý nghĩa.', 'exhibit', 'Mở triển lãm'],
      ['02 / LẦN THEO', 'Tìm điều nối những câu chuyện.', 'Chòm sao sự kiện cho thấy các quan hệ nhân quả đã có trong học liệu. Chọn một điểm để xem các sự kiện liên quan.', 'stars', 'Mở chòm sao'],
      ['03 / ĐỐI CHIẾU', 'Tự hình thành một góc nhìn.', 'Đặt hai sự kiện cạnh nhau, đối chiếu bối cảnh và ý nghĩa. Trở về quiz hoặc sổ tay để lưu lại điều vừa hiểu.', 'compare', 'Bắt đầu đối chiếu'],
    ];
    let index = 0;
    const dialog = ui.modal('Xem trước hành trình', '<div class="ed-guide"><div class="ed-guide-art"><img src="./assets/museum-editorial.webp" alt="Kiến trúc Ngọ Môn, Huế trong ảnh chụp đương đại"></div><div class="ed-guide-copy" data-guide-copy aria-live="polite"></div><div class="ed-guide-controls"><button type="button" class="btn btn-secondary" data-guide-prev>← Trước</button><span data-guide-position></span><button type="button" class="btn btn-secondary" data-guide-next>Tiếp →</button></div></div>');
    const draw = () => {
      const [label,title,copy,mode,cta] = steps[index];
      dialog.querySelector('[data-guide-copy]').innerHTML = `<p class="ed-eyebrow">${label}</p><h3>${title}</h3><p>${copy}</p><a class="btn ed-primary" href="./museum.html?mode=${mode}">${cta} ${ui.icon('arrow',17)}</a>`;
      dialog.querySelector('[data-guide-position]').textContent = `${String(index + 1).padStart(2,'0')} / 03`;
      dialog.querySelector('[data-guide-prev]').disabled = index === 0;
      dialog.querySelector('[data-guide-next]').disabled = index === steps.length - 1;
    };
    dialog.querySelector('[data-guide-prev]').addEventListener('click', () => { index = Math.max(0,index - 1); draw(); });
    dialog.querySelector('[data-guide-next]').addEventListener('click', () => { index = Math.min(steps.length - 1,index + 1); draw(); });
    draw();
  });
}
