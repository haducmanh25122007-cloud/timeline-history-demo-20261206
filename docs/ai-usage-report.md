# Khai báo hỗ trợ AI — TimeLine 5.0.0

- Đầu vào: đề BTL-09, giáo trình CSE122, mã nguồn các phiên bản trước và yêu cầu vận hành với tài khoản thật trên Render.
- Công cụ: Codex hỗ trợ viết và chỉnh sửa HTML, CSS, JavaScript, dữ liệu học tập, đồ họa minh họa, máy chủ Node.js, truy vấn PostgreSQL, kiểm thử và tài liệu triển khai.
- Phần giao diện: thao tác DOM, sự kiện, mảng, biểu mẫu, kiểm tra dữ liệu và gọi API. Phần bổ sung cho triển khai thật: băm mật khẩu, phiên máy chủ, phân quyền, giao dịch và lưu trữ PostgreSQL. Đây là phần mở rộng ngoài yêu cầu giao diện, không coi mọi API máy chủ là nội dung đã học trên lớp.
- Kiểm chứng: chạy build, kiểm thử dữ liệu, API và cơ sở dữ liệu độc lập; thử các vai trò trên trình duyệt, màn hình hẹp, chuyển động và chế độ giảm chuyển động. Lệnh chạy nằm ở README.
- Trợ lý học tập dùng gateway máy chủ khi người dùng gửi câu hỏi ở chế độ AI. Chế độ tra cứu cục bộ không gọi mô hình. Không đưa khóa vào mã trình duyệt. Học liệu rút gọn cần được đối chiếu với nguồn gốc và giáo viên trước khi dùng trong đánh giá chính thức.
- Không quy kết phần việc cho sinh viên khi chưa có minh chứng. Nhóm tự xác nhận đóng góp, thiết kế, biên bản review, video OBS và khả năng giải thích mã trước khi nộp. Việc phát hành website không phải thao tác nộp bài lên LMS.

## Yêu cầu chính (diễn đạt lại)

Giữ bố cục TimeLine, hoàn thiện các luồng học sinh, giáo viên và quản trị theo BTL-09. Chuyển đăng ký, đăng nhập, phân lớp, giao bài, nộp bài và chấm điểm sang máy chủ. Bổ sung phòng thực hành và phát hành để kiểm thử trên nhiều thiết bị.

## Nội dung nhóm cần trình bày

1. Cách sắp xếp mốc lịch sử và kiểm tra liên kết nhân quả.
2. Phân biệt dữ liệu cá nhân trên máy chủ, bản nháp tự lưu và phiếu tự luyện trên thiết bị.
3. Cách giáo viên được duyệt, phân lớp và nhận bài; cách học sinh xem điểm và phản hồi.
4. Phân biệt giới hạn giao diện và kiểm tra quyền ở máy chủ. Giải thích quy trình khôi phục tài khoản và thu hồi phiên đăng nhập.
