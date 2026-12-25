# Triển khai TimeLine 5 trên Render

Dịch vụ web [timeline-edu](https://timeline-edu.onrender.com/) và cơ sở dữ liệu PostgreSQL nằm tại Singapore. Dùng dịch vụ hiện có; không tạo bản sao từ Blueprint nếu chỉ cần phát hành phiên bản mới.

| Thiết lập | Giá trị |
| --- | --- |
| Nhánh GitHub | `codex/render-ai` |
| Môi trường | Node.js 22, `HOST=0.0.0.0`, cổng do Render cấp |
| Build | `npm ci --omit=dev && node build.mjs` |
| Start | `node server.mjs --dist` |
| Kiểm tra dữ liệu | `GET /api/school/health` → HTTP 200, `{"ready":true}` |
| Biến riêng | `DATABASE_URL` là Internal Database URL của Postgres cùng vùng; `TIMELINE_SETUP_HASH` chỉ dùng khi khởi tạo |

## Khởi tạo lần đầu trên một cơ sở dữ liệu mới

1. Tạo mã ngẫu nhiên 32 byte và băm SHA-256 trên máy chủ sở hữu. Lưu mã ngoài thư mục dự án. Ví dụ sau chạy trong thư mục riêng và không ghi đè mã hiện có:

```sh
node -e "const c=require('node:crypto'),code=c.randomBytes(32).toString('hex');require('node:fs').writeFileSync('setup.key',code,{flag:'wx',mode:0o600});console.log(c.createHash('sha256').update(code).digest('hex'))"
```

2. Chỉ nhập chuỗi băm vào `TIMELINE_SETUP_HASH`. Với máy cục bộ, dùng `.env` và chạy lại Node. Với Render, đặt biến môi trường trên dịch vụ web và triển khai. Không ghi thông tin kết nối, mật khẩu hay mã gốc vào Git hoặc nội dung tĩnh.
3. Trên máy của chủ sở hữu, mở `/login.html?setup=1` tại website vừa cài. Nhập họ tên, email chưa đăng ký, mã trong `setup.key` và mật khẩu từ 10 đến 128 ký tự. Chỉ điền mã vào biểu mẫu, không đặt trên URL. Lưu riêng mã khôi phục hiện một lần. Máy chủ từ chối khởi tạo lần hai. Gỡ biến khởi tạo sau khi xác nhận đăng nhập.
4. Quản trị viên đầu tiên có thể dùng `admin` hoặc email của mình khi đăng nhập và khôi phục mật khẩu. Tên `admin` gắn với tài khoản đã khởi tạo và chỉ có hiệu lực khi tài khoản còn quyền quản trị. Các tài khoản khác dùng email.
5. Vào **Đăng nhập → Quản lý tài khoản** để duyệt giáo viên, gán lớp và tạo thêm quản trị viên. Không đăng ký quyền quản trị bằng biểu mẫu công khai.

## Kiểm tra và vận hành

- Kiểm tra commit đang Live trùng với nhánh phát hành. Xem health, sau đó kiểm tra phiên khách ở `/api/school/session`, đăng ký học sinh và đăng nhập lại trên trình duyệt khác. Không dùng dữ liệu học sinh thật trong kiểm thử tự động.
- Bản dựng chỉ sao chép tài nguyên và giao diện. Bảng được tạo trong PostgreSQL khi Node khởi động; học liệu công khai chỉ được khởi tạo một lần. Không đưa tài khoản và bài làm mẫu vào PostgreSQL.
- Gói miễn phí có thể ngủ khi không sử dụng. Theo dõi ngày hết hạn của Postgres trong Dashboard, chủ động sao lưu và chuyển sang cơ sở dữ liệu hoạt động trước thời hạn. Xuất JSON trong giao diện không thay thế sao lưu PostgreSQL.
- Khi cần quay lại bản trước, chọn commit tương thích trong Deploys của dịch vụ web. Giữ nguyên cơ sở dữ liệu. Bản 4.x không đọc các tài khoản 5.x; không dùng làm bản thay thế lâu dài.

## Gateway AI

`js/ai-config.js` ánh xạ đúng nguồn `https://timeline-edu.onrender.com` đến `https://timeline-history-ai-us.onrender.com` ở Oregon. Giữ nguyên cấu hình riêng và `AI_ALLOWED_ORIGINS` của gateway. Không sao chép biến PostgreSQL, khóa AI hoặc cookie của ứng dụng sang phía trình duyệt. Trạng thái AI không thay cho kiểm tra cơ sở dữ liệu. Xem [cấu hình AI](ai-setup.md).
