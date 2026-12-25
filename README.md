# TimeLine — Chạm vào dòng lịch sử

[Website](https://timeline-edu.onrender.com/) · [Đăng ký](https://timeline-edu.onrender.com/register.html) · [Đăng nhập](https://timeline-edu.onrender.com/login.html) · [Bảng kiểm kê BTL-09](docs/screen-list.md)

TimeLine 5.0.0 là ứng dụng hỗ trợ dạy và học Lịch sử. Giao diện nhiều trang dùng HTML, CSS và JavaScript thuần. Để nhiều người sử dụng trên các thiết bị khác nhau, phần máy chủ Node.js và PostgreSQL bổ sung chức năng xác thực, lưu trữ và kiểm tra quyền bên ngoài phần giao diện CSE122.

## Tài khoản và lớp học

1. Khách xem bảo tàng, trục thời gian, tư liệu và phòng thực hành. Học sinh đăng ký bằng email, mật khẩu và tên lớp; lưu mã khôi phục chỉ hiện một lần.
2. Giáo viên đăng ký và chờ duyệt. Trong **Quản lý tài khoản**, quản trị viên kiểm tra lớp, duyệt hoặc từ chối yêu cầu; có thể đổi lớp, phân quyền, khóa và lưu trữ tài khoản.
3. Trong **Giao & chấm bài**, giáo viên công bố bài cho lớp phụ trách. Học sinh mở **Bài tập của tôi**, bấm **Lưu bản nháp** để tiếp tục trên máy khác hoặc nộp bài. Hạn tính đến hết ngày theo giờ Việt Nam.
4. Giáo viên mở **Chờ chấm**, nhập điểm và nhận xét. Học sinh nhận thông báo, mở lại bài để xem phản hồi. Bài đã nộp không sửa được.

Tài khoản, phiên đăng nhập, bài tập, bài nộp, điểm, sổ tay, tiến độ sự kiện và thông báo nằm trên máy chủ. Mật khẩu được băm bằng scrypt với salt ngẫu nhiên. Cookie phiên có HttpOnly, SameSite=Lax và Secure trên HTTPS. Đổi mật khẩu thu hồi các phiên cũ và cấp lại mã khôi phục. Không có mật khẩu quản trị mặc định hoặc chức năng gửi mã qua email.

Đề tự luyện, chế độ đọc và nháp tự lưu trước khi bấm lưu nằm trên thiết bị. [Phòng thực hành](docs/learning-studio.md) có 13 hồ sơ và 39 thử thách; phiếu chia sẻ bằng liên kết và tệp riêng, khác với bài tự luận được nộp trực tiếp. Dữ liệu cục bộ từ các bản cũ không tự chuyển lên máy chủ.

## Chạy và kiểm tra tại máy

Dùng Node.js 22 và npm. Chạy tại thư mục gốc:

```sh
npm ci
npm run build
npm run preview
```

Mở http://127.0.0.1:4173/. Dùng `npm run dev` nếu muốn đọc trực tiếp mã nguồn. Trên loopback, khi không đặt `DATABASE_URL`, PGlite lưu dữ liệu trong `.timeline-data/`. Chỉ mở một tiến trình cho mỗi thư mục dữ liệu. Bản triển khai dùng PostgreSQL riêng. Xem [cấu hình Render và khởi tạo quản trị](docs/render-deployment.md).

```sh
npx playwright install chromium
npm test
npm run test:browser
npm run test:motion
```

Các bộ kiểm thử tự tạo môi trường riêng. Bài kiểm tra lớp học dùng bốn phiên trình duyệt để kiểm chứng đăng ký, duyệt, giao bài, đồng bộ nháp, nộp và chấm. Không trỏ bộ kiểm thử ghi dữ liệu vào dịch vụ đang hoạt động.

## Cấu trúc và nguồn

- `js/routes.js` và `build.mjs` tạo 31 trang và thư mục `dist/`. Bản đầy đủ cần chạy cùng máy chủ Node, không chỉ phục vụ HTML tĩnh.
- `js/api.js` gọi API cùng nguồn. `server/accounts.mjs` xử lý tài khoản; `server/school-http.mjs`, `server/school-data.mjs` và `server/school-db.mjs` kiểm tra quyền và ghi dữ liệu.
- Danh mục ban đầu lấy từ `assets/data/seed.json`. Không nhập tài khoản, mật khẩu hay bài làm mẫu. Kho mô phỏng cũ chỉ có trong kiểm thử. Không thay dữ liệu thật khi build lại.
- Học liệu gồm 13 thời kỳ, 132 sự kiện, 132 câu hỏi và 59 bài đọc. Đối chiếu SGK và tư liệu gốc trước khi dùng để đánh giá chính thức. Xem [nguồn học liệu](docs/curriculum-sources.md), [ảnh và phim](docs/media-upgrade-5.md), [nguồn phông chữ](docs/typography-sources.json) và [khai báo hỗ trợ AI](docs/ai-usage-report.md).

## Bản nâng cấp 4.4.1 — Ôn thi tốt nghiệp THPT môn Lịch sử

- Mục **Ôn thi tốt nghiệp THPT** tại `exam-prep.html`: kho đề **2022–2026**, lọc theo năm, ghi mã đề, chương trình 2006/2018 và liên kết đề/đáp án. Đáp án chính thức và gợi ý tham khảo có nhãn riêng.
- Làm đề thật **2026 mã 0841** với đầy đủ 28 câu dạng chữ: 24 câu trắc nghiệm và 4 câu đúng/sai có tư liệu, nhận định. Đọc, chọn đáp án và in toàn bộ nội dung trực tiếp trên trang, chấm theo PDF đáp án Bộ GD&ĐT đúng mã. Các đề 2022–2025 hiện mở tại nguồn, chưa chấm trực tiếp trên TimeLine.
- Hai bộ **tự biên soạn** có giải thích: 40 câu một đáp án theo cấu trúc 2006; 24 câu một đáp án và 4 nhóm đúng/sai theo cấu trúc 2018. Mỗi lượt 50 phút, có đánh dấu câu, xác nhận nộp, tự nộp hết giờ và xem lại đáp án.
- Lưu bài đang làm để tiếp tục khi tải lại, giữ nguyên thời hạn; tối đa 20 lượt gần nhất trong trình duyệt. Điểm phục vụ tự luyện, không gửi lên trường hoặc đồng bộ thiết bị. Chức năng chấm điểm không cần API AI.

Phạm vi, nguồn đề/khóa đáp án, cách tính điểm và giới hạn: [`docs/exam-prep.md`](docs/exam-prep.md). Dữ liệu kết hợp được tạo khi build bởi `tools/build-exam-catalog.mjs`; bản chữ đề thật nằm tại `assets/data/exam-2026-0841.json`, hai bộ tự biên soạn nằm tại `assets/data/exam-practices.json`.

## Bản nâng cấp 4.3 — Chat AI cho người dùng website

Nút **Hỏi AI** hỗ trợ người dùng chat nhiều lượt theo bài đang xem. Chủ website cấu hình một khóa OpenAI hoặc Gemini ở máy chủ; khách truy cập dùng chung kết nối này, không cần nhập khóa riêng. Có cấu hình triển khai cả website trên Node/Render, hoặc nối bản tĩnh GitHub Pages với một gateway HTTPS riêng.

Thiết lập tại máy bằng `powershell -NoProfile -ExecutionPolicy Bypass -File .\setup-ai.ps1 -Start`: chọn nhà cung cấp, nhập khóa trong ô ẩn rồi mở địa chỉ được in ra. Tên model có thể thay theo quyền truy cập của tài khoản. Bản công khai tại [timeline-edu.onrender.com](https://timeline-edu.onrender.com/) dùng gateway Gemini tại Oregon; khóa chỉ nằm trong biến môi trường máy chủ. Đã quan sát câu trả lời thật và lượt hỏi tiếp qua gateway. Hướng dẫn: [`docs/ai-setup.md`](docs/ai-setup.md), cấu hình triển khai hiện tại: [`docs/render-deployment.md`](docs/render-deployment.md).

## Bản nâng cấp 4.2 — Trợ lý AI có ngữ cảnh

Thêm nút **Hỏi AI** dùng chung ở trang học, bảo tàng và trang giáo viên. Chat có hai chế độ rõ ràng: AI thật qua OpenAI/Gemini, hoặc tra cứu học liệu cục bộ khi chưa có khóa. AI nhận trích đoạn công khai liên quan và mã bài/hồ sơ đang xem, hiển thị nguồn để đối chiếu, hỗ trợ hội thoại tiếp nối, dừng và xóa hội thoại.

Khóa chỉ nằm tại máy chủ trong `.env` hoặc biến môi trường, không nằm trong giao diện hay `dist`. Cần điền khóa và khởi động lại server để kích hoạt mô hình thật. Hướng dẫn: [`docs/ai-setup.md`](docs/ai-setup.md). Cấu hình triển khai công khai được bổ sung ở bản 4.3.

## Bản nâng cấp 4.1 — Tư liệu kể chuyện

- Bảo tàng mở bằng khu xem tư liệu và hồ sơ: đầu trang gọn hơn, ảnh giữ toàn khung, nút phim và phóng ảnh nằm sát ảnh. Niên đại và chương đang xem rõ hơn.
- Trang chủ có bốn điểm khám phá bằng ảnh, đi thẳng tới hồ sơ Giza, Ba Đình 1945, Bastille và Apollo 11.
- Thêm 12 ảnh WebP có nguồn/giấy phép; tổng 35 ảnh khoảng 4,55 MB. Chú thích phân biệt ảnh gốc, tranh, ảnh di tích đương đại và bản sao hiện vật.
- Sáu phim tuyển chọn UNESCO/NASA về Huế, Hội An, Mỹ Sơn, Angkor, bảo tồn Abu Simbel và Apollo 11; gắn theo ID bài/sự kiện, tải trình phát sau khi nhấn phát. Phòng đọc có chuyển Ảnh/Phim, phóng ảnh và mở nguồn.
- Sửa phím mũi tên trong trình phát làm đổi sự kiện. Chọn ảnh tường minh được ưu tiên trước ánh xạ tự động; ảnh Pác Bó dùng đúng hồ sơ. Tìm thêm trên Commons chỉ chạy khi người dùng yêu cầu; kết quả được ghi rõ cần đối chiếu.

Nguồn ảnh/phim và phạm vi kiểm chứng: `docs/media-upgrade-5.md`. Thiết kế, nghiên cứu và kiểm tra tích hợp: `docs/archive-5-verification.md`.

## Bản nâng cấp 4.0 — Lịch sử THPT trên nhiều thiết bị

- Mở `curriculum.html`: 59 bài đọc tự biên soạn theo các mạch chương trình lớp 10–11–12, gồm 50 mô-đun cốt lõi và 9 bài khái quát chuyên đề lựa chọn. Lọc theo lớp, Việt Nam/thế giới/Đông Nam Á/phương pháp, nội dung cốt lõi/chuyên đề; tìm không dấu; tự kiểm tra có giải thích; đánh dấu tiến độ và in bài đọc.
- 132 sự kiện, 132 câu hỏi, 13 giai đoạn; thêm văn minh cổ – trung đại, Phục hưng, công nghiệp, quan hệ quốc tế sau 1945, Đông Nam Á và các nền văn minh cổ trên đất Việt. Niên đại ước định ghi rõ, không biến một quá trình thành ngày tháng chính xác.
- 23 ảnh WebP tuyển chọn lưu cùng website, khoảng 2,7 MB; trang chủ, trục thời gian, phòng đọc và bảo tàng dùng ảnh có nguồn, tác giả và giấy phép. Ảnh cùng chủ đề, tranh, bản đồ hồi cố và ảnh di sản đương đại đều có nhãn riêng.
- Sửa menu, bàn phím, vùng đọc, sổ tay, ảnh tư liệu, bảng quản trị và thao tác cảm ứng trên màn hình hẹp. Bộ kiểm tra trải từ 320 đến 1920 px, có cả chiều ngang và các vai trò học sinh/giáo viên/quản trị.
- Bản mới tự bổ sung học liệu khi mở lại trang. Chỉ thay hồ sơ cũ khớp nguyên vẹn bản đã phát hành; giữ các bản đã chỉnh, bài làm, ghi chú và tài khoản. Toàn bộ chuỗi module được gắn phiên bản khi build để tránh dùng mã cũ trong bộ nhớ đệm.

Nội dung là bài tóm tắt và bài đọc theo chủ đề, không phải bản sao toàn văn SGK hoặc chứng nhận đã kiểm định học thuật từng câu. Chuyên đề lựa chọn hiện ở mức khái quát. Phạm vi, nguồn và kiểm chứng: `docs/curriculum-sources.md`, `docs/browser-research-4.md`, `docs/image-sources-4.md` và `docs/upgrade-4-verification.md`.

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
