# Khai báo hỗ trợ AI

- Công cụ: trợ lý Codex, với các phần dữ liệu, giao diện học sinh và quản lý được thực hiện song song trong cùng workspace.
- Đầu vào: yêu cầu công khai của BTL-09 TimeLine và yêu cầu tạo bản demo để người dùng xem; chưa được phép nộp bài.
- Phần AI sinh: cấu trúc dự án, HTML/CSS/JavaScript, seed JSON, đồ họa SVG, kiểm thử repository và tài liệu.
- Phần người dùng tự sửa: chưa có bằng chứng trong phiên tạo bản demo; không gán tác giả hoặc đóng góp giả cho sinh viên.
- Cách kiểm chứng: kiểm tra cú pháp, kiểm thử tự động dữ liệu/API, build và tương tác trình duyệt được ghi ở verification.md.
- Tính năng mô phỏng: đăng nhập, chuyển vai trò, repository, bài làm, thông báo, biểu đồ tiến độ và tài khoản.
- Chat AI: tùy chọn kết nối OpenAI/Gemini qua gateway máy chủ, dùng câu hỏi, lịch sử hội thoại có giới hạn và học liệu công khai. Chỉ gọi nhà cung cấp sau khi người dùng gửi câu hỏi ở chế độ AI. Khóa API ở máy chủ; đã nhận phản hồi Gemini thật với khóa người dùng cung cấp. Chế độ tra cứu học liệu chạy riêng, không gọi mô hình.
- Tính năng thật trong phạm vi frontend: DOM tương tác, zoom/cuộn, lọc, validation, CRUD, PBKDF2 cho hồ sơ tự tạo, lưu LocalStorage, xuất/nhập JSON và static hosting.
- Học thuật: dữ liệu là bản rút gọn để dựng nguyên mẫu; cần nhóm và giáo viên kiểm chứng nguồn gốc trước khi dùng chính thức.
- Trách nhiệm trước khi nộp: nhóm phải hiểu và làm lại được logic, hoàn thành mockup, chia việc, Git/PR review và video OBS của chính sinh viên.

## Prompt chính (diễn đạt lại)

Tạo web demo cho TimeLine theo đề BTL-09: đủ vai trò, màn hình và luồng nghiệp vụ; nhấn mạnh trục thời gian, nhân quả và quiz; hỗ trợ dữ liệu giả lập, responsive và trạng thái lỗi/rỗng. Chỉ public bản demo để xem. Không nộp bài khi chưa được phép.

## Điều cần tự học và trình bày

1. Vì sao entity liên kết qua ID thay vì sao chép tên.
2. Cách dữ liệu được sắp và chuyển thành vị trí trên timeline.
3. Cách duyệt graph và tránh chu trình.
4. Cách tính quiz và lưu kết quả.
5. Khác biệt giữa mock login/frontend guard và phân quyền backend.
6. Cách xử lý dữ liệu hỏng, lỗi quota LocalStorage và khôi phục seed.
