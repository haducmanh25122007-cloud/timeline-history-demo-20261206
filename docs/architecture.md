# Kiến trúc và cách giải thích khi bảo vệ

## Luồng dữ liệu

HTML nạp `app.js` → `api.init()` đọc seed/LocalStorage → shell chọn route → module theo vai trò đọc repository → render DOM → sự kiện biểu mẫu kiểm tra dữ liệu → repository ghi LocalStorage → render lại phần thay đổi.

`routes.js` là bảng tên trang và vai trò. Mỗi tên trang có tệp HTML thật do `build.mjs` tạo. Mỗi trang dùng cùng shell, CSS token và các thành phần modal/toast.

## Trục thời gian

Sự kiện được sắp tăng dần theo năm. Các mốc được đặt lên dải ngang, có thể đổi tỷ lệ và kéo vùng cuộn. Nhấp mốc mở modal với bối cảnh/ý nghĩa. Bộ lọc giai đoạn và từ khóa thay dữ liệu trước khi vẽ. Không dùng canvas ảnh tĩnh giả trục tương tác.

## Nhân quả

`causalityLinks` tham chiếu hai sự kiện qua ID. SVG vẽ nút, đường nối và marker mũi tên. Khi truy vết, thuật toán duyệt các liên kết với tập đã thăm để tránh lặp vô hạn. Giáo viên có kiểm tra không tự nối chính mình, không tạo liên kết trùng và không tạo vòng chu trình trong mô hình dạy học.

## Quiz

Câu hỏi có bốn lựa chọn và một `correctIndex`. UI giữ lựa chọn hiện tại, khóa câu sau kiểm tra, hiển thị giải thích rồi chuyển câu. Kết quả ghi vào `quizResults`; điểm được tính từ câu trả lời, không phải số cố định trên màn hình.

## Giao và chấm bài

`assignments` mô tả bài giao. `submissions` lưu bản nháp hoặc bài đã gửi trong demo. Giáo viên sửa `score`, `feedback`, `status`; học sinh đọc cùng bản ghi sau khi đổi vai trò. Không có kết nối nộp bài đến LMS.

## Repository

Mọi thao tác dữ liệu tập trung ở `api.js`; dữ liệu trả về là bản sao để tránh sửa ngầm. API kiểm tra trường bắt buộc, phạm vi số và khóa ngoại. LocalStorage là nơi lưu thử nghiệm; nó không có phân quyền hoặc an toàn tương đương database/server thật.

## Các điểm dễ sửa tại chỗ

- Thêm bộ lọc: bổ sung biến filter rồi lọc mảng trước render.
- Đổi bảng sang card: giữ repository, đổi template và CSS.
- Thêm field: thêm seed + input + validate trong form/API.
- Đổi breakpoint: sửa các media query cuối CSS.
- Trạng thái lỗi/rỗng: Cài đặt → trạng thái mock API.

## Triển khai dùng thật sau demo

Cần backend xác thực và phân quyền bắt buộc ở server, database, chính sách bảo vệ dữ liệu học sinh, khôi phục tài khoản thật và kiểm thử đầy đủ. Không mở rộng nguyên mẫu bằng cách chỉ ẩn nút trên frontend rồi gọi đó là bảo mật.
