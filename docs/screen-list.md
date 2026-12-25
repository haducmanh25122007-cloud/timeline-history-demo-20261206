# Bảng kiểm kê TimeLine · 5.0.0

Phạm vi BTL-09 trước khi tích hợp tài khoản máy chủ. 31 màn hình từ js/routes.js; SV1–SV3 là phân công đề xuất theo đề cương, chưa xác nhận cá nhân hoặc duyệt của giảng viên. C tạo, R đọc, U sửa, A lưu trữ/vô hiệu hóa, D xóa. Màn hình tải dữ liệu cần có trạng thái đang tải, trống, lỗi và thử lại. Biểu mẫu kiểm tra dữ liệu, khóa thao tác đang xử lý và thông báo kết quả.

| Vai trò | Mục tiêu | Nhiệm vụ | Màn hình | Tệp | CRUD / trạng thái | Phụ trách |
|---|---|---|---|---|---|---|
| Khách | Khám phá | Chọn giai đoạn và mở học liệu | Khám phá | index.html | R | SV1 |
| Khách | Bảo tàng số | Xem, đối chiếu sự kiện, lưu dấu trang | Bảo tàng số | museum.html | R, C/U cá nhân | SV1 |
| Khách | Lịch sử THPT | Lọc bài, tự kiểm tra, đánh dấu | Lịch sử THPT | curriculum.html | R, U trên máy | SV1 |
| Khách | Ôn thi tốt nghiệp THPT | Làm đề có thời hạn, xem lời giải | Ôn thi tốt nghiệp THPT | exam-prep.html | C/R trên máy | SV1 |
| Khách | Phòng thực hành | Đọc nguồn, sắp xếp, làm lại câu sai | Phòng thực hành | practice.html | C/R/U trên máy | SV1 |
| Khách | Trục thời gian công khai | Xem sự kiện công khai | Trục thời gian công khai | visitor-preview.html | R | SV1 |
| Dùng chung | Đăng nhập | Xác thực và về đúng trang theo vai trò | Đăng nhập | login.html | C phiên, sai thông tin, chưa duyệt, bị khóa | SV3 |
| Dùng chung | Tạo tài khoản | Tạo tài khoản và lưu mã khôi phục | Tạo tài khoản | register.html | C, trùng email, chờ duyệt | SV3 |
| Dùng chung | Khôi phục tài khoản | Đặt lại mật khẩu bằng mã dùng một lần | Khôi phục tài khoản | forgot-password.html | U, mã sai, thu hồi phiên | SV3 |
| Học sinh | Góc học tập | Xem tiến độ, quiz và bài cần nộp | Góc học tập | student-dashboard.html | R, chưa có kết quả | SV1 |
| Học sinh | Trục thời gian | Lọc sự kiện, phóng to và đánh dấu | Trục thời gian | student-timeline.html | R, C/U tiến độ | SV1 |
| Học sinh | Sơ đồ nhân quả | Chọn nút, truy vết, phóng to | Sơ đồ nhân quả | student-causality.html | R, không có liên kết | SV1 |
| Học sinh | Thử thách kiến thức | Trả lời, đọc giải thích, xem lịch sử | Thử thách kiến thức | student-quiz.html | C/R, hoàn thành | SV1 |
| Học sinh | Bài tập của tôi | Lưu nháp, nộp, xem điểm và phản hồi | Bài tập của tôi | student-submission.html | C/R/U, quá hạn, đã chấm | SV1 |
| Học sinh | Kho tư liệu | Tìm ảnh, đọc chú thích và nguồn | Kho tư liệu | gallery.html | R | SV1 |
| Học sinh | Sổ tay lịch sử | Quản lý dấu trang và ghi chú | Sổ tay lịch sử | notebook.html | C/R/U/D | SV1 |
| Giáo viên | Tổng quan lớp học | Xem lớp, tiến độ, điểm, xuất CSV | Tổng quan lớp học | teacher-dashboard.html | R | SV2 |
| Giáo viên | Phiếu thực hành | Tạo liên kết, nhận phiếu thủ công, phản hồi | Phiếu thực hành | teacher-workshop.html | C/R/U/A trên máy | SV2 |
| Giáo viên | Thư viện sự kiện | Nhập sự kiện, chọn giai đoạn, tìm kiếm | Thư viện sự kiện | teacher-event-manage.html | C/R/U/A, nháp, công bố | SV2 |
| Giáo viên | Dựng trục thời gian | Ghép sự kiện, xem trước, nhân bản | Dựng trục thời gian | teacher-timeline-build.html | C/R/U/A | SV2 |
| Giáo viên | Dựng sơ đồ nhân quả | Nối sự kiện, kiểm tra chu trình | Dựng sơ đồ nhân quả | teacher-causality-build.html | C/R/U/A | SV2 |
| Giáo viên | Giao & chấm bài | Giao theo lớp, đặt hạn, chấm, phản hồi, quản lý quiz | Giao & chấm bài | teacher-assignment.html | C/R/U/A, chờ chấm, đóng | SV2 |
| Quản trị | Tổng quan hệ thống | Xem tài khoản, hoạt động, học liệu | Tổng quan hệ thống | admin-dashboard.html | R | SV3 |
| Quản trị | Quản lý tài khoản | Tạo, duyệt, từ chối, phân vai trò, lớp, khóa tài khoản | Quản lý tài khoản | admin-user-management.html | C/R/U/A | SV3 |
| Quản trị | Giai đoạn & cấu hình | Quản lý giai đoạn và cấu hình chung | Giai đoạn & cấu hình | admin-config.html | C/R/U/A | SV3 |
| Dùng chung | Hồ sơ cá nhân | Cập nhật hồ sơ và đổi mật khẩu | Hồ sơ cá nhân | profile.html | R/U | SV3 |
| Dùng chung | Cài đặt trải nghiệm | Đổi giao diện, cỡ chữ, chuyển động | Cài đặt trải nghiệm | settings.html | R/U trên máy | SV3 |
| Dùng chung | Hộp thông báo | Đọc và đánh dấu thông báo | Hộp thông báo | notifications.html | R/U | SV3 |
| Khách | Về dự án TimeLine | Xem phạm vi, nguồn và điều hướng | Về dự án TimeLine | about.html | R | SV1 |
| Dùng chung | Giới hạn quyền truy cập | Đăng nhập hoặc quay về đúng vai trò | Giới hạn quyền truy cập | 403.html | R, bị từ chối | SV3 |
| Dùng chung | Không tìm thấy trang | Quay về trang đã biết | Không tìm thấy trang | 404.html | R, không tìm thấy | SV3 |

## Luồng nghiệm thu

1. Khách xem học liệu → đăng ký → đăng nhập trên trình duyệt khác → đổi hoặc khôi phục mật khẩu.
2. Quản trị xác nhận giáo viên → phân lớp → giáo viên giao bài → học sinh lưu nháp và nộp → giáo viên chấm → học sinh nhận thông báo và điểm.
3. Giáo viên xuất bản nội dung → học sinh tìm trên trục thời gian, xem nhân quả, làm quiz → đối chiếu báo cáo.
4. Quản trị khóa tài khoản → phiên cũ không còn quyền, dữ liệu bài làm vẫn còn.

Phần vượt yêu cầu frontend: máy chủ xác thực, phân quyền và PostgreSQL. Dữ liệu mẫu dùng để thử riêng, không đưa điểm hoặc người dùng giả vào lớp đang hoạt động. Liên kết phiếu thực hành và mã kết quả là luồng bổ sung, tách khỏi bài tự luận trực tuyến.

Mỗi giao diện đã duyệt cần mockup Figma/Canva, minh chứng công việc, PR được thành viên review và video OBS do sinh viên tự giải thích và sửa trực tiếp. Bảng này không thay thế các minh chứng đó.
