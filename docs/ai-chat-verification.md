# Chat AI TimeLine 4.3 — kiểm chứng ngày 06/12/2026

## Kết quả

Đã thêm cấu hình gateway cho website công khai, giữ khóa ở máy chủ, script nhập khóa ẩn trên Windows và cấu hình triển khai Node/Render. Theo lựa chọn của người dùng, phiên này chỉ chạy trên máy tại `http://127.0.0.1:4182`; không phát hành lên hosting công khai.

Gemini `gemini-3.1-flash-lite` đang được cấu hình trong `.env` đã ignore. Khóa không được ghi trong tài liệu hoặc mã giao diện. Model này được chọn sau khi kiểm tra danh sách model của tài khoản và đo phản hồi thật nhanh hơn Gemini 3.8 Flash trong cùng mạng.

## Viết và build

- `js/ai-config.js`: chọn gateway mặc định cùng website hoặc origin HTTPS được khai báo.
- `js/ai-chat.js`: gọi gateway, giữ hội thoại, dừng yêu cầu, xử lý lỗi và hiển thị nguồn.
- `server/gateway-config.mjs`, `server.mjs`: kiểm tra Host/Origin, CORS preflight, cấu hình public origin và địa chỉ lắng nghe.
- `server/ai-service.mjs`: cấu hình model và deadline Gemini 120 giây, OpenAI 30 giây. Trình duyệt chờ tối đa 130 giây.
- `setup-ai.ps1`, `.env.example`, `render.yaml`: cấu hình local và triển khai.
- `npm run build`: thành công, 28 trang, 132 sự kiện, 132 câu hỏi.

## Kiểm thử tự động

- `npm test`: 108/108 đạt trong lần kiểm tra toàn bộ; sau thay đổi model/deadline đã chạy lại kiểm thử AI liên quan, 10/10 đạt ở bản cuối.
- `node tests/run-browser.cjs --only=ai-chat-browser.cjs`: 14 nhóm đạt, không có lỗi trang. Dùng dữ liệu mô phỏng để kiểm tra hủy, retry, hết hạn mức, nhiều lượt, chuyển bài, nguồn, gateway khác origin, URL sai và viewport 320/390/768/1440.
- `setup-ai.ps1`: kiểm tra cú pháp và thực thi trên bản sao tạm với khóa tổng hợp, 9 kiểm tra bảo toàn cấu hình/không in khóa đạt.
- Kiểm tra 119 tệp trong `dist`: không có khóa API hoặc các tệp cấu hình/mã máy chủ.

## Quan sát với Gemini thật

Playwright mở chính website local, nhấn **Hỏi AI**, gửi hai lượt liên tiếp qua API Node thật; không chặn request hoặc giả phản hồi:

1. Hỏi Apollo 11 hạ cánh xuống Mặt Trăng năm nào: trả lời năm 1969 và nguồn `[1]`, mất 1.628 ms.
2. Hỏi “Sự kiện đó quan trọng ở điểm nào?”: hiểu ngữ cảnh Apollo, giải thích ý nghĩa, mất 1.549 ms. Request chứa đúng hai mục lịch sử từ lượt trước.

Không có lỗi JavaScript. Đã chụp và xem giao diện chat 1440px và 390px. Dữ liệu kiểm chứng cục bộ trong `.preview/ai-live/report.json`, ảnh `chat-real-1440.png`, `chat-real-390.png`; `.preview` được Git bỏ qua.

Đây là hai lượt quan sát, không chứng minh mọi câu hỏi đúng hoặc mọi lần gọi đều nhanh. Gemini 3.8 Flash trước đó có một lượt 88 giây và một lượt hết thời gian chờ; không dùng kết quả đó làm bằng chứng cho độ nhanh của cấu hình cuối.

## Chạy lại và dừng

Từ thư mục dự án:

```powershell
npm run build
node server.mjs --dist --port 4182
```

Nếu chạy ở terminal, Ctrl+C dừng server. Server được mở trong phiên này chạy ẩn, PID ở `.preview/ai-server.pid`, log ở `.preview/ai-server.log`. Dừng đúng tiến trình đã ghi và kiểm tra đường lệnh:

```powershell
$aiServerPid = [int](Get-Content .preview/ai-server.pid)
$aiProcess = Get-CimInstance Win32_Process -Filter "ProcessId=$aiServerPid"
if ($aiProcess.Name -eq 'node.exe' -and $aiProcess.CommandLine -match 'server\.mjs.+4182') {
  Stop-Process -Id $aiServerPid
}
```

Không cần nhập lại khóa khi khởi động server. Kết nối Internet và hạn mức Gemini cần còn hoạt động. Public hosting chưa được triển khai theo lựa chọn của người dùng.
