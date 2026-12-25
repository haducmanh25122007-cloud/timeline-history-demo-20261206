import { buildClassInsights, classReportCSV } from './insights-model.js?v=5.0.0';

export async function renderTeacherInsights(ctx) {
  const { root, api, ui } = ctx;
  root.querySelector('#class-insights')?.remove();
  const section = document.createElement('section');
  section.id = 'class-insights';
  section.className = 'insights';
  section.setAttribute('aria-labelledby', 'insights-title');
  section.innerHTML = '<div class="card insights-loading" role="status">Đang tổng hợp tín hiệu học tập…</div>';
  root.append(section);
  const e = ui.escape;
  const format = (value, suffix = '') => value === null ? '—' : `${value}${suffix}`;
  let className = null;
  let report;
  let data;

  const controls = () => `<div class="insights-controls"><label for="insights-class">Lớp đang xem<select id="insights-class"><option value="all">Tất cả lớp</option>${report.classes.map((name, index) => `<option value="class-${index}"${className === name ? ' selected' : ''}>${e(name || 'Chưa gán lớp')}</option>`).join('')}</select></label><button class="btn btn-secondary" data-insights-export${report.rows.length ? '' : ' disabled'}>${ui.icon('download', 17)} Xuất báo cáo CSV</button><button class="btn btn-secondary" data-insights-refresh aria-label="Tải lại báo cáo lớp">${ui.icon('rotate-ccw', 17)}</button></div>`;

  function draw() {
    report = buildClassInsights(data, { className });
    if (className !== null && !report.classes.includes(className)) {
      className = null;
      report = buildClassInsights(data);
    }
    const recommendation = report.recommendation;
    section.innerHTML = `<header class="insights-heading"><div><p class="eyebrow">BÀN QUAN SÁT HỌC TẬP</p><h2 id="insights-title">Nhìn rõ từng bước tiến.</h2><p>Từ dữ liệu đã ghi nhận, chọn một việc nhỏ để hỗ trợ lớp hôm nay.</p></div>${controls()}</header>
      <div class="insights-metrics" aria-label="Các chỉ số của lớp đang chọn">
        <article><span>Độ phủ học liệu</span><strong>${format(report.coverage, '%')}</strong><small>${report.students} học sinh · ${report.eventCount} sự kiện đang công bố</small></article>
        <article><span>Tỷ lệ trả lời đúng</span><strong>${format(report.quiz, '%')}</strong><small>${report.quizAttempts} lượt quiz hợp lệ · tính theo tổng câu hỏi</small></article>
        <article class="insights-metric-support"><span>Cần trao đổi thêm</span><strong>${report.support.toString().padStart(2, '0')}</strong><small>Dựa trên điểm đã có hoặc bài quá hạn</small></article>
        <article><span>Chưa có hoạt động</span><strong>${report.noData.toString().padStart(2, '0')}</strong><small>Chưa ghi nhận học, quiz hay gửi bài</small></article>
      </div>
      <div class="insights-columns"><section class="card insights-chart" aria-labelledby="insights-period-title"><div class="insights-panel-title"><div><p class="eyebrow">ĐỌC THEO GIAI ĐOẠN</p><h3 id="insights-period-title">Lớp đang đi đến đâu?</h3></div><span class="insights-legend"><i></i> Đã đánh dấu học</span></div>
        ${report.periods.length ? `<ol class="insights-periods">${report.periods.map((period) => `<li><div class="insights-period-label"><a href="./museum.html?period=${encodeURIComponent(period.id)}">${e(period.name)}</a><strong>${format(period.coverage, '%')}</strong></div><div class="insights-bar" role="meter" aria-label="Độ phủ ${e(period.name)}" aria-valuemin="0" aria-valuemax="100"${period.coverage === null ? ' aria-valuetext="Chưa có học sinh hoặc học liệu"' : ` aria-valuenow="${period.coverage}"`}><span style="width:${period.coverage || 0}%"></span></div><div class="insights-period-foot"><span>${period.completed}/${period.denominator} lượt học có thể ghi nhận</span><span>Quiz ${format(period.quiz, '%')} · ${period.quizAttempts} lượt</span></div></li>`).join('')}</ol>` : ui.empty('Chưa có giai đoạn', 'Thêm giai đoạn và sự kiện để bắt đầu quan sát tiến độ.')}
        <p class="insights-method">Độ phủ = số cặp học sinh–sự kiện đã đánh dấu học / tổng số cặp có thể học. Đây là hoạt động tự ghi nhận, chưa đo mức độ hiểu.</p>
      </section><aside class="insights-recommendation"><span class="insights-spark">${ui.icon('compass', 30)}</span><p class="eyebrow">MỘT GỢI Ý CHO TIẾT HỌC TỚI</p><h3>${recommendation ? e(recommendation.name) : 'Bắt đầu bằng một câu chuyện.'}</h3><p>${recommendation ? recommendation.quiz !== null ? `Giai đoạn có tỷ lệ trả lời đúng thấp nhất trong dữ liệu lớp đang xem: ${recommendation.quiz}% qua ${recommendation.quizAttempts} lượt. Có thể cùng lớp đọc lại bối cảnh rồi thử một lượt ôn tập.` : `Chưa có kết quả quiz theo giai đoạn. Chủ đề này có độ phủ học liệu thấp nhất (${recommendation.coverage}%), phù hợp để mở một hoạt động khám phá chung.` : 'Chưa đủ dữ liệu để chọn chủ đề. Thử ghi nhận một hoạt động học hoặc tạo học liệu cho lớp.'}</p>${recommendation ? `<a class="btn" href="./student-quiz.html?period=${encodeURIComponent(recommendation.id)}">Mở bộ ôn tập ${ui.icon('arrow-right', 16)}</a><a class="insights-recommendation-link" href="./museum.html?period=${encodeURIComponent(recommendation.id)}">Khám phá bối cảnh trong bảo tàng ${ui.icon('arrow-up-right', 15)}</a>` : '<a class="btn" href="./teacher-event-manage.html">Mở thư viện sự kiện</a>'}<small>Gợi ý theo quy tắc từ dữ liệu của lớp, không dự đoán kết quả học tập.</small></aside></div>
      <section class="card insights-student-panel" aria-labelledby="insights-students-title"><div class="insights-panel-title"><div><p class="eyebrow">TỪ TỔNG QUAN ĐẾN TỪNG NGƯỜI</p><h3 id="insights-students-title">Những cuộc trao đổi có căn cứ</h3></div><span class="pill">${report.rows.length} học sinh</span></div>
        <p class="insights-method">“Cần trao đổi” khi quiz &lt; 60%, tự luận &lt; 5/10, hoặc có bài quá hạn chưa gửi. Dấu — là chưa có dữ liệu; không quy đổi thành điểm 0. Tự luận được quy về thang 10 theo điểm tối đa của bài.</p>
        ${report.rows.length ? `<div class="insights-table-wrap" tabindex="0" role="region" aria-label="Bảng báo cáo học sinh có thể cuộn ngang"><table class="insights-table"><thead><tr><th scope="col">Học sinh</th><th scope="col">Học liệu đã học</th><th scope="col">Quiz đúng</th><th scope="col">Tự luận /10</th><th scope="col">Ghi nhận</th><th scope="col">Hoạt động gần nhất</th></tr></thead><tbody>${report.rows.map((row) => `<tr><th scope="row"><strong>${e(row.name)}</strong><small>${e(row.className || 'Chưa gán lớp')}</small></th><td><strong>${row.completed}/${row.eventCount}</strong><small>${format(row.coverage, '%')} độ phủ</small></td><td><strong>${format(row.quiz, '%')}</strong><small>${row.quizAttempts} lượt</small></td><td><strong>${format(row.essayAverage)}</strong><small>${row.gradedCount} bài đã chấm</small></td><td><span class="insights-state insights-state-${row.state}">${row.state === 'support' ? 'Cần trao đổi' : row.state === 'no-data' ? 'Chưa có hoạt động' : 'Đã có hoạt động'}</span><small>${e(row.reasons.join(' · ') || (row.state === 'no-data' ? 'Chưa đủ dữ liệu để nhận xét' : 'Chưa chạm ngưỡng nhắc trao đổi'))}</small></td><td>${row.lastActivity ? ui.formatDate(row.lastActivity) : '—'}</td></tr>`).join('')}</tbody></table></div>` : ui.empty('Chưa có học sinh trong lựa chọn này', 'Thử chọn lớp khác hoặc thêm tài khoản học sinh trong trang quản trị.')}
      </section><p class="insights-disclosure">${ui.icon('info', 15)} Báo cáo dùng dữ liệu lớp học trên máy chủ. Không có chuỗi thời gian đủ dài để suy ra xu hướng; không dùng các chỉ số này để xếp hạng học sinh.</p>`;
    section.querySelector('#insights-class').addEventListener('change', (event) => {
      const value = event.target.value;
      className = value === 'all' ? null : report.classes[Number(value.slice(6))] ?? null;
      draw();
      section.querySelector('#insights-class').focus();
    });
    section.querySelector('[data-insights-export]').addEventListener('click', () => {
      const blob = new Blob([classReportCSV(report)], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      const safeName = (className || 'tat-ca-lop').replace(/[^a-zA-Z0-9_-]/g, '-');
      anchor.download = `TimeLine-bao-cao-${safeName}.csv`;
      anchor.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      ui.toast(`Đã xuất báo cáo ${report.rows.length} học sinh.`);
    });
    section.querySelector('[data-insights-refresh]').addEventListener('click', load);
  }

  async function load() {
    const button = section.querySelector('[data-insights-refresh]');
    if (button) button.disabled = true;
    try {
      const names = ['users', 'periods', 'events', 'progress', 'quizResults', 'assignments', 'submissions'];
      const records = await Promise.all(names.map((name) => api.list(name)));
      data = Object.fromEntries(names.map((name, index) => [name, records[index]]));
      draw();
    } catch (error) {
      section.innerHTML = `<div class="card insights-loading" role="alert"><h2>Chưa tổng hợp được báo cáo</h2><p>${e(error.message || 'Dữ liệu chưa sẵn sàng.')}</p><button class="btn btn-secondary" data-insights-retry>Thử lại báo cáo</button></div>`;
      section.querySelector('[data-insights-retry]').addEventListener('click', load);
    }
  }
  await load();
}
