# TimeLine — Chạm vào dòng lịch sử

Bản demo Frontend cho BTL-09, học phần CSE122. Nguyên mẫu giúp khám phá lịch sử bằng trục thời gian, sơ đồ nhân quả và quiz có giải thích.

**Trạng thái: bản demo để xem và chỉnh sửa. Chưa nộp lên hệ thống môn học.**

## Bản nâng cấp 3.0 — Archive 03

Phản hồi về phông chữ, màu sắc và chuyển động được xử lý bằng hệ thị giác mới: Playfair Display + Be Vietnam Pro tự lưu trong dự án, nền obsidian, gold/ember/mineral mint, hero toàn khung và thanh điều hướng gọn ở không gian triển lãm.

Có reveal khi cuộn, parallax ảnh, hover nghiêng thẻ, CTA magnetic, spotlight, marquee, chuyển trang curtain và chuyển cảnh ảnh/năm/nội dung trong bảo tàng. Nút chuyển động trên thanh đầu trang lưu lựa chọn; thiết bị bật giảm chuyển động được tôn trọng.

Tài liệu thiết kế và kiểm chứng: `docs/visual-design-3.md`. Kiểm tra chuyển động thực: `tests/motion-browser.cjs`. Các luồng học, sổ tay, quiz, giáo viên và quản trị tiếp tục dùng cùng dữ liệu cục bộ.

## Bản nâng cấp 2.0 — 06/12/2026

- Trang chủ mang phong cách triển lãm với ảnh Ngọ Môn đương đại của Lưu Ly, giấy phép CC BY-SA 3.0. Ảnh có nguồn, thông tin thay đổi và giấy phép hiển thị trên giao diện; không được dùng như ảnh bằng chứng của từng sự kiện.
- Trang `museum.html`: Triển lãm dẫn chuyện, Chòm sao sự kiện và Đối chiếu hai hồ sơ. Có chuyển bằng bàn phím, chọn giai đoạn, trình chiếu tự động 14 giây (bật chủ động), toàn màn hình, lưu sổ tay và đánh dấu đã học.
- Đường nối trong chòm sao lấy từ `causalityLinks`; tối đa 18 nút, không tạo quan hệ nhân quả từ việc đứng gần nhau.
- Bàn đọc thông minh trong hồ sơ sự kiện: ý chính, bối cảnh, tự kiểm tra và các liên hệ đã biên tập. Đây là công cụ theo quy tắc từ dữ liệu hiện có, không phải chatbot hoặc AI sinh nội dung.
- Báo cáo giáo viên theo lớp: độ phủ học liệu, tỷ lệ quiz theo tổng số câu, điểm tự luận quy đổi, bài quá hạn, gợi ý ôn và xuất CSV. Dữ liệu thiếu được phân biệt với điểm 0.
- 27 màn hình HTML, tiếp tục dùng LocalStorage và giữ nguyên các luồng học sinh/giáo viên/quản trị trước đó.

Vào **Bảo tàng số** trong menu hoặc **Bước vào triển lãm** ở trang chủ. Nguồn ảnh: `docs/image-sources.md`. Kết quả kiểm tra bản nâng cấp: `docs/upgrade-2-verification.md`.


## Chạy tại máy

Yêu cầu Node.js 20 trở lên. Không cần npm install, không cần tài khoản hay API key.

```powershell
cd timeline-history-demo-20261206
npm run build
npm test
npm start
```

Mở `http://127.0.0.1:4173`. Server chỉ lắng nghe loopback. Đổi cổng bằng `node server.mjs --port 4200`.

```powershell
npm run preview
```

Lệnh preview phục vụ thư mục `dist`. Build tạo đủ các tệp HTML độc lập theo bảng kiểm kê. Module dùng lại để điều hướng và thiết kế nhất quán.

## Trải nghiệm nhanh

Nút **Bản demo** trên thanh đầu trang mở ba góc nhìn:

- **Học sinh:** khám phá, xem nhân quả, quiz, sổ tay, bài làm và phản hồi.
- **Giáo viên:** quản lý sự kiện, dựng timeline, nối nhân quả, giao bài, chấm và quản lý câu hỏi.
- **Quản trị:** tài khoản, vai trò, lớp, giai đoạn và cấu hình dữ liệu.

Khách có thể xem trang giới thiệu và các học liệu mẫu. Đăng nhập bằng biểu mẫu: `student@timeline.demo` / `Timeline@2026`; cũng có `teacher@timeline.demo` và `admin@timeline.demo`. Các nút chọn vai trò là lối vào có chủ đích của nguyên mẫu, không phải hệ thống phân quyền dùng thật.

Tài khoản tự tạo lưu mật khẩu băm PBKDF2-SHA256 với salt ngẫu nhiên trong trình duyệt. Không dùng mật khẩu thật cho demo. Không có backend xác thực, email khôi phục, đồng bộ đa thiết bị hay bảo mật production.

## Các tương tác chính

1. Chọn giai đoạn hoặc tìm kiếm một dấu mốc trên trục thời gian.
2. Kéo ngang, đổi mức phóng to, mở chi tiết và đánh dấu đã học/lưu sổ tay.
3. Xem sơ đồ nhân quả, chọn nút và truy vết chuỗi liên hệ.
4. Làm quiz; đọc giải thích rồi xem kết quả đã lưu.
5. Đổi vai trò giáo viên, tạo một bài tập mẫu.
6. Đổi vai trò học sinh, soạn nháp và gửi **vào dữ liệu demo cục bộ**.
7. Đổi lại giáo viên, chấm điểm và viết phản hồi; học sinh có thể xem lại.
8. Thử thêm/sửa/lưu trữ sự kiện, trục thời gian, liên kết và tài khoản.
9. Trong Cài đặt, thử dữ liệu rỗng/lỗi/mạng chậm; xuất/nhập JSON hoặc đặt lại bộ mẫu.

Không có yêu cầu HTTP nào gửi bài làm, email, mật khẩu hoặc hồ sơ đến trường. Các hành động “gửi bài” bên trong nguyên mẫu chỉ sửa LocalStorage của trình duyệt.

## Dữ liệu

`assets/data/seed.json` là nguồn mẫu; `db.json` là bản sao được tạo khi build để tiện dùng JSON Server nếu muốn mở rộng. Có 104 sự kiện, 8 thời kỳ và 104 câu hỏi; giai đoạn lịch sử thế giới được mở rộng lên 20 mốc từ 1776 đến 1991.

Triển lãm tra cứu ảnh theo hồ sơ từ Wikimedia Commons và hiển thị chú thích nguồn/giấy phép; ảnh dự phòng được ghi rõ là đồ họa minh họa. Một đoạn phim Apollo 11 chỉ tải khi người xem chủ động phát. Trợ lý lịch sử hiện tìm trong hồ sơ cục bộ, không phải mô hình AI được huấn luyện và không tự sinh sự kiện.

`js/api.js` mô phỏng độ trễ, lỗi và trạng thái rỗng; thực hiện kiểm tra tham chiếu, dữ liệu nhập và lưu cục bộ. Cấu trúc và giới hạn nằm trong một module để có thể thay bằng API thật sau này.

Ngày tháng hạn bài mẫu được dựng quanh 06/12/2026. Tất cả tài khoản, lớp và bài làm là giả lập. Các địa chỉ nguồn trong dữ liệu dẫn đến cổng tra cứu; không được coi là xác minh từng bài viết lịch sử. Cần đối chiếu SGK và nguồn gốc trước khi sử dụng học thuật.

Tranh SVG là đồ họa minh họa do dự án dựng, không phải ảnh tư liệu gốc. Mũi tên nhân quả dùng cho thảo luận sư phạm; không diễn đạt một nguyên nhân duy nhất hoặc quan hệ tất định.

## Cấu trúc

```text
timeline/
  index.html, visitor-preview.html, login.html, register.html, ...
  student-*.html / teacher-*.html / admin-*.html
  assets/
    data/seed.json
    heritage.svg, archive.svg, favicon.svg
  css/
    style.css, student.css, manage.css
  js/
    app.js, ui.js, routes.js, api.js
    student.js, teacher.js, admin.js
    home.js, museum.js, museum-model.js
    learning-helper.js, insights.js, insights-model.js
  docs/
    screen-list.md
    architecture.md
    ai-usage-report.md
    acceptance-checklist.md
  tests/
  build.mjs, server.mjs, package.json
  db.json
  dist/
```

## Bản demo công khai

Web: https://haducmanh25122007-cloud.github.io/timeline-history-demo-20261206/

Mã nguồn: https://github.com/haducmanh25122007-cloud/timeline-history-demo-20261206

Phát hành bằng GitHub Pages từ nhánh `gh-pages`. Nhánh `main` chứa mã nguồn và thư mục build. Link này không cần giữ server localhost đang chạy.

Bản build là web tĩnh; có thể triển khai toàn bộ `dist` trên bất kỳ dịch vụ static hosting nào. Không đưa khóa bí mật vào mã frontend.

Phương án Cloudflare Quick Tunnel không được sử dụng vì môi trường chặn tiến trình đường hầm. Bản công khai cuối cùng dùng static hosting, không mở cổng vào máy tính này.

## Kiểm thử và giới hạn

`npm test` kiểm tra tính toàn vẹn dữ liệu, tham chiếu, repository, nhập dữ liệu và lỗi mô phỏng. `npm run build` tạo các trang HTML và báo số lượng dòng nguồn không tính thư mục dist, node_modules hay bản sao db.json.

Kiểm thử trình duyệt dùng Playwright ở dependency phát triển; ứng dụng chạy thường vẫn không cần cài package. Từ thư mục dự án:

```powershell
npm ci
npx playwright install chromium
npm run build
npm run test:browser
npm run test:motion
```

Runner tự mở server cho `dist` trên một cổng loopback trống và dọn tiến trình sau khi kiểm thử. `test:browser` bao gồm các luồng học, lớp, CSV, mobile và kiểm tra ảnh/phim/trợ lý; Commons dùng fixture để kết quả không phụ thuộc mạng. `test:motion` kiểm tra chuyển động thực và giảm chuyển động. Ảnh, video và báo cáo kiểm thử lưu trong `.preview/` (không đưa lên Git). Có thể đặt `TIMELINE_BASE` để kiểm tra một bản deploy, `PLAYWRIGHT_CHANNEL=chrome` để dùng Chrome đã cài, hoặc `PLAYWRIGHT_MODULE` khi môi trường cung cấp sẵn Playwright.

Kiểm tra trình duyệt được ghi riêng trong `docs/verification.md` sau khi thực hiện. Không suy ra độ đúng khi chạy thật từ kiểm tra cú pháp.

Đã tạo repo công khai để phát hành demo. Chưa có quy trình nhánh/PR review của nhóm, bảng Trello/Jira, Figma/Canva hay video OBS có khuôn mặt/giọng sinh viên. Các minh chứng học phần phải do nhóm tự thực hiện, review và giải thích được trước khi nộp. Không có thao tác nộp bài lên LMS trong công cụ phát triển hoặc ứng dụng này.

Playfair Display và Be Vietnam Pro được lưu kèm dự án; giấy phép nằm trong `assets/fonts/PlayfairDisplay-OFL.txt` và `assets/fonts/BeVietnamPro-OFL.txt`. Nguồn và kiểm tra glyph ở `docs/typography-sources.json`. Các tệp Lora từ bản cũ được giữ lại; giao diện 3.0 dùng cặp font mới. Ứng dụng không cần gọi dịch vụ font bên ngoài khi chạy.
