# Bảng kiểm kê màn hình TimeLine

Ngày lập: 06/12/2026. Nguồn danh sách: `js/routes.js`. Có **26 route**, mỗi route được `build.mjs` tạo một tệp HTML cùng tên ở thư mục gốc và trong `dist/`.

Đây là kiểm kê chức năng **đã có trong mã nguồn của bản demo frontend**, không phải biên bản giảng viên duyệt đề hoặc xác nhận đã đủ điều kiện nộp. Mọi dữ liệu nghiệp vụ qua `js/api.js` được lưu vào LocalStorage của cùng trình duyệt và cùng địa chỉ website. Không kết nối LMS, không gửi bài lên trường, không gửi email, không có backend phân quyền thật.

Quy ước: **C** tạo; **R** xem; **U** sửa; **A** lưu trữ/vô hiệu hóa; **D** xóa ghi chú cá nhân khi có. “Đang tải/rỗng/lỗi” dưới đây chỉ trạng thái mô phỏng dữ liệu hoặc nội dung thực sự trống, không chứng nhận dịch vụ máy chủ thật.

## Khách và giới thiệu

| Tệp HTML / route | Vai trò | Mục tiêu và thao tác đã hiện thực | CRUD / dữ liệu | Trạng thái và giới hạn thực tế | Nơi xử lý |
|---|---|---|---|---|---|
| `index.html` | Khách, mọi vai trò | Trang khám phá; chọn giai đoạn; mở học liệu nổi bật; tìm kiếm; mở bộ chọn vai trò demo | R `periods`, `events`, tiến độ của người dùng hiện tại | Tải/lỗi theo API; nội dung và tiến độ là demo cục bộ | `app.js` → `renderHome()` |
| `visitor-preview.html` | Khách | Học thử trục thời gian công khai; tìm/lọc và mở chi tiết sự kiện | R `events`, `periods`, `timelines` | Có giới thiệu học thử; thao tác tiến độ yêu cầu chọn vai trò phù hợp; không phải khóa học đăng ký thật | `student.js` → `renderTimeline(ctx, true)` |
| `about.html` | Khách, mọi vai trò | Giới thiệu mục tiêu, cách truyền đạt tri thức, bản đồ màn hình và giới hạn học thuật | R nội dung tĩnh và danh sách route | Nêu rõ tranh SVG là minh họa, dữ liệu rút gọn và những minh chứng học phần chưa có | `app.js` → `renderAbout()` |

## Tài khoản và màn hình dùng chung

| Tệp HTML / route | Vai trò | Mục tiêu và thao tác đã hiện thực | CRUD / dữ liệu | Trạng thái và giới hạn thực tế | Nơi xử lý |
|---|---|---|---|---|---|
| `login.html` | Dùng chung | Đăng nhập tài khoản mẫu hoặc hồ sơ đã tạo trong trình duyệt; chọn nhanh vai trò | R tài khoản; U phiên cục bộ | Kiểm tra email/mật khẩu; lỗi đăng nhập; lối vào vai trò demo có chủ đích, không là cơ chế bảo mật production | `app.js` → `renderAuth()` |
| `register.html` | Học sinh/giáo viên mới | Tạo hồ sơ demo; nhập tên, email, mật khẩu, vai trò, lớp | C `users`; thông tin xác thực băm cục bộ | Validation biểu mẫu/email trùng; mật khẩu băm PBKDF2; không tạo tài khoản trên trường | `app.js` → `renderAuth()` |
| `forgot-password.html` | Dùng chung | Kiểm tra một email có trong bộ dữ liệu cục bộ và mở tài khoản mẫu | R `users` | Có/không tìm thấy email; không gửi thư và không đổi mật khẩu | `app.js` → `renderAuth()` |
| `profile.html` | Người đã chọn vai trò | Xem, sửa hồ sơ hiển thị; xem thông tin cá nhân và tiến độ | R/U `users`; R tiến độ và kết quả | Chưa có phiên → lời mời chọn vai trò; dữ liệu chỉ ở thiết bị hiện tại | `app.js` → `renderProfile()` |
| `settings.html` | Dùng chung | Giao diện sáng/tối, chữ lớn, giảm chuyển động; xuất/nhập JSON; khôi phục mẫu; bật trạng thái API | U tùy chọn trải nghiệm; C/R/U cơ sở dữ liệu cục bộ khi nhập/xuất | Bình thường/mạng chậm/rỗng/lỗi; có nút tắt mô phỏng; nhập thay dữ liệu và có xác nhận | `app.js` → `renderSettings()` |
| `notifications.html` | Người đã chọn vai trò | Xem thông báo phù hợp người dùng; đánh dấu đã đọc | R/U `notifications` | Chưa đăng nhập/rỗng/chưa đọc/đã đọc; thông báo không phải email hay push thật | `app.js` → `renderNotifications()` |
| `403.html` | Dùng chung | Giải thích giới hạn vai trò, mở lựa chọn phù hợp | R nội dung hướng dẫn | Trạng thái không đủ quyền trong frontend; không thay backend authorization | `app.js` → `renderAccess()` |
| `404.html` | Dùng chung | Trang không tìm thấy, quay lại chức năng có sẵn | R nội dung hướng dẫn | Route ngoài kiểm kê dẫn tới trạng thái không tìm thấy; truy cập HTML trực tiếp vẫn cần máy chủ phục vụ đúng tệp | `app.js` → `renderAccess()` |

## Không gian học sinh

| Tệp HTML / route | Vai trò | Mục tiêu và thao tác đã hiện thực | CRUD / dữ liệu | Trạng thái và giới hạn thực tế | Nơi xử lý |
|---|---|---|---|---|---|
| `student-dashboard.html` | Học sinh | Tổng quan sự kiện đã học, tiến độ, kết quả quiz; lối vào bài học và bài tập | R `events`, `progress`, `quizResults`, `assignments`, `submissions` | Chưa có tiến độ/kết quả → lời mời bắt đầu; số liệu tính từ dữ liệu người dùng demo | `student.js` → `renderDashboard()` |
| `student-timeline.html` | Học sinh | Trục thời gian ngang; kéo cuộn; phóng to/thu nhỏ; lọc giai đoạn; tìm từ khóa; mở sự kiện; đánh dấu đã học/lưu | R `events`, `periods`, `timelines`; C/U `progress`, `bookmarks` | Đang tải/rỗng/lỗi; không có kết quả lọc; đã/chưa học; đã/chưa lưu | `student.js` → `renderTimeline()` |
| `student-causality.html` | Học sinh | Xem đồ thị nút–mũi tên; chọn sự kiện; truy vết chuỗi; điều chỉnh mức phóng to | R `events`, `causalityLinks` | Có/không có liên kết; nhánh đang chọn; mũi tên là mô hình giải thích sư phạm, không là khẳng định nguyên nhân duy nhất | `student.js` → `renderCausality()` |
| `student-quiz.html` | Học sinh | Chọn giai đoạn, độ khó, số câu; trả lời; đọc giải thích; xem tổng kết và lịch sử | R `quizQuestions`; C/R `quizResults` | Thiết lập → làm bài → kiểm tra đáp án → giải thích → kết quả; thiếu câu hỏi khi bộ lọc quá hẹp | `student.js` → `renderQuiz()` |
| `student-submission.html` | Học sinh | Xem nhiệm vụ được giao cùng lớp; viết tự luận; lưu nháp; gửi vào demo; mở lại nháp; xem điểm và phản hồi | R `assignments`; C/R/U `submissions`; nháp viết cục bộ | Nháp/chờ phản hồi/đã chấm; validation nội dung; thao tác gửi chỉ ghi LocalStorage, không nộp LMS | `student.js` → `renderSubmissions()` |
| `gallery.html` | Học sinh | Duyệt thẻ minh họa, lọc giai đoạn/tìm kiếm; mở chi tiết sự kiện và xem nguồn đối chiếu | R `events`, `periods` | Có/không có kết quả; minh họa SVG không phải ảnh tư liệu gốc | `student.js` → `renderGallery()` |
| `notebook.html` | Học sinh | Xem dấu trang và ghi chú; thêm/sửa/xóa ghi chú; gắn ghi chú với sự kiện; tìm lại ý đã học | R/C/U/D ghi chú cá nhân; R/U `bookmarks` | Chưa có ghi chú/đã lưu; form bắt buộc nội dung; ghi chú chỉ lưu trên cùng trình duyệt | `student.js` → `renderNotebook()` |

## Không gian giáo viên

| Tệp HTML / route | Vai trò | Mục tiêu và thao tác đã hiện thực | CRUD / dữ liệu | Trạng thái và giới hạn thực tế | Nơi xử lý |
|---|---|---|---|---|---|
| `teacher-dashboard.html` | Giáo viên | Tổng quan tài khoản học sinh, thư viện, bài chờ chấm; biểu đồ học sinh theo lớp; mở chấm nhanh | R `users`, `events`, `timelines`, `assignments`, `submissions`, `quizResults` | Có/không có bài chờ phản hồi; số liệu tính từ các bản ghi mẫu, chưa giới hạn phạm vi theo giáo viên thật | `teacher.js` → `dashboard()` |
| `teacher-event-manage.html` | Giáo viên | Tìm/lọc sự kiện; thêm/sửa tên, năm, ngày, giai đoạn, mô tả, bối cảnh, ý nghĩa, nhân vật, từ khóa, nguồn; lưu trữ | C/R/U/A `events` | Nháp/đã công bố/lưu trữ; yêu cầu năm nằm trong giai đoạn; ngày/năm đồng nhất; mô tả đủ dài; dữ liệu không xóa vĩnh viễn | `teacher.js` → `eventManage()`, `openEvent()` |
| `teacher-timeline-build.html` | Giáo viên | Tạo/sửa trục thời gian; chọn nhiều sự kiện; tìm trong checklist; xem trước; nhân bản; lưu trữ | C/R/U/A `timelines`; R `events`, `periods` | Nháp/đã công bố/lưu trữ; tối thiểu hai sự kiện; sắp trình tự tự động theo năm | `teacher.js` → `timelineBuild()`, `timelineForm()` |
| `teacher-causality-build.html` | Giáo viên | Nối hai sự kiện; chọn loại quan hệ; viết giải thích; sửa/lưu trữ liên kết | C/R/U/A `causalityLinks`; R `events` | Chặn tự nối, liên kết trùng, chu trình và nguyên nhân có năm sau hệ quả; diễn giải vẫn cần con người kiểm chứng | `teacher.js` → `causalityBuild()`, `linkForm()`, `hasCycle()` |
| `teacher-assignment.html` | Giáo viên | Ba tab: bài tự luận, chờ chấm, ngân hàng câu hỏi; giao/sửa/lưu trữ bài; xem bài nộp; chấm 0–10 và phản hồi; CRUD câu hỏi quiz | C/R/U/A `assignments`, `quizQuestions`; R/U `submissions`; C `notifications` | Nháp/đã công bố/đã đóng/lưu trữ; bài chờ chấm/đã chấm; câu hỏi bốn lựa chọn, một đáp án đúng và giải thích; không gửi bài hay điểm lên trường | `teacher.js` → `assignmentManage()`, `assignmentForm()`, `openGrade()`, `questionForm()` |

## Không gian quản trị

| Tệp HTML / route | Vai trò | Mục tiêu và thao tác đã hiện thực | CRUD / dữ liệu | Trạng thái và giới hạn thực tế | Nơi xử lý |
|---|---|---|---|---|---|
| `admin-dashboard.html` | Quản trị | Tổng quan tài khoản/học liệu/quiz; biểu đồ phân bố vai trò và nội dung theo giai đoạn; cập nhật gần đây; xuất JSON | R dữ liệu nghiệp vụ; R/xuất cơ sở dữ liệu | Thống kê và hoạt động được suy từ bản ghi/timestamps, không phải log kiểm toán máy chủ | `admin.js` → `dashboard()` |
| `admin-user-management.html` | Quản trị | Tìm/lọc họ tên/email/vai trò/lớp/trạng thái; thêm/sửa thành viên; đổi vai trò/lớp; vô hiệu hóa/kích hoạt; lưu trữ | C/R/U/A `users` | Hoạt động/vô hiệu hóa/lưu trữ; chặn email trùng; học sinh phải có lớp; bảo vệ tài khoản hiện tại và quản trị viên hoạt động cuối cùng | `admin.js` → `userManage()`, `userForm()` |
| `admin-config.html` | Quản trị | Thêm/sửa/lưu trữ giai đoạn; tên, khoảng năm, màu, khối; lưu quy ước học tập; xuất/nhập JSON; khôi phục mẫu | C/R/U/A `periods`; U quy ước cục bộ; nhập/xuất cơ sở dữ liệu | Chặn khoảng năm sai và thu hẹp làm sự kiện ra ngoài giai đoạn; cần chuyển/lưu trữ sự kiện trước khi lưu trữ giai đoạn; nhập tối đa 5 MB; các quy ước là cấu hình ghi nhớ, chưa ép quy tắc máy chủ | `admin.js` → `config()`, `periodForm()` |

## Dữ liệu, trạng thái và cấu trúc dùng lại

- `js/api.js`: khởi tạo bộ mẫu; kiểm tra dữ liệu/khóa ngoại; CRUD; phiên demo; xuất/nhập; độ trễ; trạng thái lỗi/rỗng; lưu LocalStorage. Không có dịch vụ API bên ngoài.
- `js/ui.js`: icon SVG, escape văn bản, hộp thoại native `dialog`, thông báo nổi, xác nhận, badge, trạng thái rỗng, định dạng ngày.
- `js/app.js`: khung điều hướng, kiểm tra vai trò ở frontend, trang chung và bộ chọn trải nghiệm.
- `css/style.css`, `css/student.css`, `css/manage.css`: bố cục, responsive, trạng thái và thành phần dùng lại.
- `assets/data/seed.json`: bộ dữ liệu minh họa gốc. `db.json` là bản sao do build tạo, không phải máy chủ CSDL đang chạy.
- Nút **Bản demo** cho phép đổi vai trò trong cùng trình duyệt. Đây là chức năng trình diễn được công khai, không phải lỗ hổng xác thực được che giấu.
- Loading/error chung do `app.js` và API mô phỏng xử lý. Các danh sách có empty state khi không còn bản ghi phù hợp. Kết quả mô phỏng không làm mất dữ liệu đã lưu.

## Minh chứng học phần cần người thực hiện bổ sung

Chưa có căn cứ để đánh dấu hoàn tất các mục dưới đây:

- Giảng viên duyệt bảng kiểm kê và phạm vi đề tài.
- Mockup Figma/Canva do nhóm kiểm tra, kèm liên kết và lịch sử chỉnh sửa.
- Phân công sinh viên cụ thể và xác nhận mỗi người hiểu phần mình làm.
- Repo GitHub, nhánh, commit, PR, review và merge của nhóm thực hiện.
- Bảng Trello/Jira/Notion cùng các liên kết minh chứng thật.
- Video OBS có khuôn mặt, giọng nói, giải thích từng màn hình và thay đổi trực tiếp.
- Kiểm chứng nội dung lịch sử với SGK, tư liệu gốc và giáo viên.
- Quyết định của người dùng cho phép nộp bài. Hiện tại chỉ được triển khai demo để xem.

## Xác minh kỹ thuật đã ghi nhận khi lập bảng

- `teacher.js` và `admin.js` đã được kiểm tra cú pháp bằng `node --check`.
- Cả tám route giáo viên/quản trị đã chạy smoke render trong Node với API/UI/seed thật và DOM stub; có H1 và không phát sinh chuỗi `undefined` trong HTML.
- Smoke render không phải kiểm thử bố cục trình duyệt. Kết quả kiểm tra trình duyệt và public cần đối chiếu báo cáo QA cuối của phiên triển khai.
