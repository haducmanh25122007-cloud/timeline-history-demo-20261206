# Dạo một vòng TimeLine trong khoảng 5 phút

Tài liệu cho bản demo ngày 06/12/2026. Mở website đã triển khai hoặc chạy tại máy theo `README.md`. Giữ nguyên **một trình duyệt và một địa chỉ website** trong cả hành trình để các vai trò cùng nhìn thấy dữ liệu LocalStorage vừa tạo.

**Đây là buổi xem thử sản phẩm. Không thực hiện thao tác nộp bài lên LMS hoặc trang môn học.** Nút “Gửi vào bản demo” trong chính TimeLine chỉ lưu bản ghi ở trình duyệt hiện tại.

## 00:00–00:30 — Khách: chạm vào một câu chuyện

1. Tại `index.html`, xem phần giới thiệu và các giai đoạn lịch sử.
2. Chọn **Học thử miễn phí** để vào `visitor-preview.html`.
3. Kéo ngang trục thời gian, chọn một mốc và mở phần bối cảnh/ý nghĩa.

Điều cần quan sát: học liệu được dẫn dắt bằng trình tự, hình minh họa và lời giải thích, thay vì chỉ là bảng ngày tháng. Tranh trong demo là SVG minh họa, không phải ảnh tư liệu gốc.

## 00:30–01:40 — Học sinh: từ nhìn thấy đến tự kiểm tra

1. Bấm **Bản demo** trên thanh đầu trang, chọn **Học sinh**. Tài khoản mẫu chính thuộc lớp **12A1**.
2. Vào **Trục thời gian**. Lọc một giai đoạn, gõ từ khóa hoặc năm; thử phóng to/thu nhỏ và kéo dải thời gian.
3. Mở chi tiết một sự kiện, đánh dấu đã học và lưu lại. Vào **Sổ tay lịch sử** để xem dấu trang; thử ghi một nhận xét bằng lời của bạn.
4. Vào **Sơ đồ nhân quả**, chọn một sự kiện và truy vết chuỗi liên hệ. Đọc lời giải thích giữa các nút.
5. Vào **Thử thách kiến thức**, chọn **5 câu · Khởi động**. Trả lời và đọc giải thích trước khi sang câu tiếp theo. Hoàn thành để xem kết quả được lưu.

Điều cần quan sát: tiến độ và kết quả quay về dashboard; đáp án quiz luôn đi kèm lý giải; dữ liệu vẫn còn sau khi tải lại trang trên cùng địa chỉ.

## 01:40–03:30 — Một vòng giao bài → viết bài → phản hồi

### Giáo viên giao nhiệm vụ

1. Bấm **Bản demo → Giáo viên**, mở **Giao & chấm bài**.
2. Bấm **Giao bài tập**. Nhập tên **Bước ngoặt năm 1945 — bản thử**.
3. Nhập đề bài có ít nhất 30 ký tự, ví dụ: “Phân tích một điều kiện và một ý nghĩa của Cách mạng tháng Tám. Giải thích bằng dẫn chứng thay vì chỉ liệt kê mốc thời gian.”
4. Chọn lớp **12A1**, một hạn nộp trong tương lai và trạng thái **Đã công bố**. Lưu bài.

### Học sinh viết vào dữ liệu demo

1. Đổi lại **Học sinh**, mở **Bài tập của tôi** và chọn nhiệm vụ vừa tạo.
2. Soạn một đoạn từ 80 ký tự trở lên. Có thể dùng đoạn thử: “Em cho rằng cần đặt sự kiện vào bối cảnh cụ thể để giải thích ý nghĩa. Thứ tự thời gian cho thấy diễn biến, nhưng khi phân tích còn phải nêu các điều kiện và lực lượng tham gia. Em sẽ đối chiếu thêm sách giáo khoa trước khi đưa ra kết luận.”
3. Thử **Lưu bản nháp demo**. Sau đó chọn **Gửi vào bản demo** và đọc nội dung xác nhận.

### Giáo viên phản hồi, học sinh xem lại

1. Đổi **Giáo viên**, vào **Giao & chấm bài → Chờ chấm**.
2. Mở bài của tài khoản học sinh mẫu, nhập **8.5/10** và một phản hồi từ 10 ký tự trở lên, ví dụ: “Lập luận có hướng rõ. Em cần bổ sung một dẫn chứng cụ thể và phân biệt điều kiện với nguyên nhân trực tiếp.”
3. Lưu điểm và phản hồi. Đổi lại **Học sinh** để xem nhận xét trong bài làm và thông báo mới.

Điều cần quan sát: dữ liệu đi qua các vai trò bằng cùng một bộ mock API; trạng thái chuyển từ nháp sang chờ phản hồi rồi đã chấm. Không có bài nào được gửi đến hệ thống của trường.

## 03:30–04:20 — Giáo viên và quản trị: thử sự nhất quán của dữ liệu

1. Ở vai trò **Giáo viên**, mở **Thư viện sự kiện** và tìm một năm. Bấm sửa để xem các trường bối cảnh, ý nghĩa và nguồn tham khảo. Có thể thay một mô tả thử rồi lưu.
2. Mở **Dựng trục thời gian**: xem trước một trục, nhân bản và mở bản nháp vừa tạo. Danh sách chọn sự kiện được sắp theo năm và yêu cầu ít nhất hai mốc.
3. Đổi sang **Quản trị**, vào **Quản lý tài khoản**. Thử lọc **Học sinh → 12A1** và mở form sửa một tài khoản mẫu.
4. Vào **Giai đoạn & cấu hình**. Xem khoảng năm và số sự kiện. Thử xuất JSON nếu muốn giữ bản sao buổi demo.

Điều cần quan sát: tài khoản quản trị hiện tại không thể tự bị vô hiệu hóa; giai đoạn còn sự kiện đang hoạt động không được lưu trữ ngay; mối liên hệ nhân quả mới không thể tự nối hoặc tạo chu trình.

## 04:20–05:00 — Kiểm tra trải nghiệm khi dữ liệu không thuận lợi

1. Vào **Cài đặt trải nghiệm**, thử **Buổi tối**, **Chữ lớn dễ đọc** hoặc **Giảm chuyển động**.
2. Tại mục trạng thái mock API, chọn **Dữ liệu rỗng** rồi **Áp dụng & xem thử**. Xem hướng dẫn khi danh sách không có nội dung.
3. Bấm **Tắt mô phỏng** để quay lại bình thường. Có thể thử **Lỗi tải dữ liệu** hoặc **Mạng chậm** rồi tắt lại.
4. Nếu cần buổi trình diễn mới, xuất JSON trước, sau đó dùng **Đặt lại dữ liệu mẫu**. Chỉ xác nhận khi không cần giữ các thay đổi vừa làm.

## Đường đi trong mã để tự giải thích hoặc sửa lại

| Muốn hiểu điều gì? | Tệp và điểm bắt đầu | Luồng xử lý chính |
|---|---|---|
| Một địa chỉ HTML đi tới màn hình nào? | `js/routes.js`, `build.mjs`, `js/app.js` | Danh sách route → sinh HTML có cùng khung → đọc tên route → chọn renderer theo vai trò |
| Vì sao đổi vai trò nhìn thấy cùng bài vừa tạo? | `js/api.js` | Các collection chung được nạp từ seed rồi lưu vào một khóa LocalStorage; đổi vai trò chỉ đổi phiên demo |
| Dữ liệu nào là nguồn mẫu? | `assets/data/seed.json` | Các thực thể có ID/timestamps; `db.json` là bản sao khi build, không phải API máy chủ thật |
| Timeline được tạo từ đâu? | `js/student.js` → `renderTimeline()`; `js/teacher.js` → `timelineForm()` | Lọc danh sách → sắp theo năm → render mốc; giáo viên lưu danh sách `eventIds` |
| Kiểm tra một liên kết nhân quả ở đâu? | `js/teacher.js` → `linkForm()`, `hasCycle()` | Kiểm tra hai đầu khác nhau, không trùng, đúng thứ tự năm; duyệt đồ thị để chặn chu trình |
| Quiz biết đáp án và lời giải ở đâu? | `js/student.js` → `renderQuiz()`; collection `quizQuestions` | Câu hỏi chứa options/correctIndex/explanation; kết thúc tạo `quizResults` |
| Một bài viết chuyển thành phản hồi ra sao? | `js/student.js` → `renderSubmissions()`; `js/teacher.js` → `openGrade()` | Soạn nháp → `submissions.status=pending` → giáo viên cập nhật score/feedback/status=graded → thêm thông báo |
| Ai chặn dữ liệu không hợp lệ? | Form ở renderer và `js/api.js` → `validateRecord()` | Trình duyệt kiểm tra trường bắt buộc; JavaScript kiểm tra nghiệp vụ; API mock kiểm tra kiểu/giới hạn/tham chiếu |
| Modal, toast và chữ hiển thị lấy ở đâu? | `js/ui.js` | Hàm dùng lại cho dialog, thông báo, escape dữ liệu, icon, badge và định dạng ngày |
| Màn hình nhỏ thay đổi thế nào? | `css/style.css`, `css/student.css`, `css/manage.css` | Media query chuyển số cột, cuộn bảng, bố trí form và điều hướng theo chiều rộng |

## Giới hạn cần nói đúng khi trình diễn

- Vai trò, tài khoản, lớp và bài làm là dữ liệu mẫu. Bộ chọn vai trò không phải đăng nhập an toàn cho sản phẩm thật.
- Link public không đồng bộ dữ liệu giữa hai máy hoặc hai địa chỉ website. Muốn chuyển phiên demo phải xuất/nhập JSON.
- Đăng ký tạo hồ sơ cục bộ; quên mật khẩu chỉ kiểm tra dữ liệu mẫu; không gửi email.
- Quy ước giảng dạy trong trang quản trị được lưu để ghi nhớ phương án tổ chức; không thay một hệ thống chính sách ở backend.
- Lịch sử được rút gọn cho demo giao diện. Cần kiểm chứng lại với SGK, nguồn gốc và giáo viên trước khi dùng học thuật.
- Chưa có bằng chứng Figma/Canva, Trello, Git PR/review, video OBS của sinh viên hoặc sự duyệt đề. Không trình bày những mục này như đã hoàn thành.
- Việc public bản demo không đồng nghĩa đã nộp bài. Chỉ người dùng mới có thể cho phép bước nộp tiếp theo.
