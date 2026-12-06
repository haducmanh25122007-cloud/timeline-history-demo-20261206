# Trợ lý TimeLine — chat AI cho người dùng website

Website có nút **Hỏi AI**. Người dùng chat nhiều lượt để giải thích, so sánh, ôn tập theo bài/hồ sơ công khai đang xem, kèm nguồn học liệu để đối chiếu. Chủ website cấu hình **một** nhà cung cấp ở máy chủ; khách không cần nhập khóa riêng.

**Tra cứu học liệu** vẫn hoạt động khi AI chưa khả dụng, chỉ trích nội dung có sẵn và ghi nhãn riêng. Lỗi AI được hiển thị, không tự gửi lại câu hỏi sang chế độ tra cứu.

Khóa người dùng cung cấp đã được lưu riêng trong `.env` của máy chủ. Gemini đã chấp nhận khóa và trả câu trả lời thật. Chưa triển khai gateway công khai; việc đó cần tài khoản hosting hoặc máy chủ Node.

## 1. Lấy một khóa API

- Gemini: [Google AI Studio — API keys](https://aistudio.google.com/apikey).
- OpenAI: [OpenAI — API keys](https://platform.openai.com/api-keys).

Quyền dùng model, hạn mức và giá phụ thuộc tài khoản. Model cấu hình sẵn là `gemini-3.1-flash-lite` hoặc `gpt-5.4-mini`; thay tên model nếu tài khoản dùng model khác. Không nhập khóa vào khung chat website hoặc gửi khóa trong cuộc trò chuyện hỗ trợ.

## 2. Chạy tại máy Windows

Trong PowerShell:

```powershell
cd C:\Users\haduc\OneDrive\Desktop\bandoc\timeline-history-demo-20261206
powershell -NoProfile -ExecutionPolicy Bypass -File .\setup-ai.ps1 -Start
```

Chọn nhà cung cấp, chọn model, nhập khóa ở lời nhắc ẩn. Script giữ các cấu hình khác, ghi khóa vào `.env` đã được Git bỏ qua và chạy tại `http://127.0.0.1:4181`. Nếu cổng đã được server cũ sử dụng, dừng đúng server đó rồi chạy lại. Script ghi cấu hình, chưa gọi API kiểm tra khóa.

Hoặc sao chép `.env.example` thành `.env` nếu chưa có file, điền một bộ:

```dotenv
AI_PROVIDER=gemini
GEMINI_API_KEY=
GEMINI_MODEL=gemini-3.1-flash-lite
```

```dotenv
AI_PROVIDER=openai
OPENAI_API_KEY=
OPENAI_MODEL=gpt-5.4-mini
```

Sau khi lưu:

```powershell
npm run build
node server.mjs --dist --port 4181
```

Mở website, nhấn **Hỏi AI**, đợi **Chế độ AI đã bật · Gemini** (hoặc OpenAI), gửi một câu hỏi. Dòng trạng thái chỉ xác nhận có cấu hình; câu trả lời thành công mới xác nhận khóa/model còn dùng được. Sau khi đổi khóa phải khởi động lại Node. Biến môi trường hệ điều hành được ưu tiên hơn `.env`.

## 3. Cho người dùng Internet chat

### Cách A — triển khai cả website và AI trên cùng máy chủ

Giữ `AI_API_BASE_URL = ''` trong `js/ai-config.js`; website tự gọi API cùng địa chỉ.

Kho nguồn có `render.yaml`, mặc định Gemini. Khi tạo dịch vụ từ Blueprint trên Render, nhập `GEMINI_API_KEY` ở biểu mẫu secret. Nếu chọn OpenAI, đổi `AI_PROVIDER` thành `openai`, thay mục `GEMINI_API_KEY` bằng `OPENAI_API_KEY`, có thể thêm `OPENAI_MODEL`. Dùng kho nguồn có `server.mjs`, `server/`, `build.mjs`, `package.json` và các thư mục giao diện; nhánh chỉ chứa bản tĩnh GitHub Pages không đủ backend.

Nếu tạo dịch vụ Node thủ công:

```text
Build command: node build.mjs
Start command: node server.mjs --dist
Health check: /api/ai/status
```

Đặt biến môi trường nhà cung cấp và `HOST=0.0.0.0`. Node dùng cổng `PORT` của dịch vụ. Render cung cấp `RENDER_EXTERNAL_URL`, server dùng địa chỉ này làm origin công khai. Trên máy chủ khác, đặt `AI_PUBLIC_ORIGIN` bằng origin HTTPS thực tế, ví dụ `https://history.example.org`. TLS được xử lý tại reverse proxy nền tảng. Nếu dùng domain riêng trên Render, đặt `AI_PUBLIC_ORIGIN` thành domain đó.

Sau triển khai, mở **địa chỉ dịch vụ vừa tạo**, nhấn **Hỏi AI** và gửi câu hỏi. Người dùng chat ngay trên địa chỉ này. Khóa nằm trong biến môi trường dịch vụ, không đưa vào HTML, JavaScript hoặc `dist`.

### Cách B — giữ giao diện trên GitHub Pages

GitHub Pages chạy giao diện tĩnh; cần gateway Node công khai như Cách A. Thêm origin website vào biến môi trường gateway:

```dotenv
AI_ALLOWED_ORIGINS=https://haducmanh25122007-cloud.github.io
```

Origin không kèm tên kho hoặc đường dẫn; nhiều origin phân tách bằng dấu phẩy. CORS chỉ cho phép origin đã khai báo, không dùng wildcard; giao diện không gửi cookie website sang gateway.

Trên **mã nguồn giao diện**, sửa giá trị `AI_API_BASE_URL` trong `js/ai-config.js` thành origin HTTPS thực tế của gateway. Ví dụ với gateway `https://history.example.org`:

```javascript
export const AI_API_BASE_URL = 'https://history.example.org';
```

Giữ các hàm còn lại trong file. Đây là địa chỉ công khai, không phải chỗ điền khóa. Chạy `npm run build`, xuất nội dung `dist` lên GitHub Pages. Liên kết nguồn học liệu vẫn mở trên website hiện tại.

Gateway từ chối URL có tài khoản, đường dẫn, query hoặc fragment. HTTP chỉ được dùng thử nghiệm loopback khi trang cũng chạy qua HTTP loopback. Cấu hình sai giữ AI tắt và không gửi câu hỏi đến địa chỉ đó.

## 4. Kiểm tra kết nối

1. Mở `/api/ai/status` ở địa chỉ gateway: cần JSON có `configured: true`, không chứa khóa.
2. Mở website, nhấn **Hỏi AI**: cần thấy chế độ AI đã bật và tên nhà cung cấp. Model có trong JSON trạng thái gateway.
3. Gửi “Giải thích ngắn gọn về Apollo 11”, rồi hỏi “Vì sao sự kiện đó quan trọng?”. Cả hai lượt cần có câu trả lời thật; lượt sau gửi cùng lịch sử có giới hạn.
4. Nếu lỗi khóa/quyền model/hạn mức, sửa biến môi trường rồi khởi động lại dịch vụ. Nút kiểm tra lại chỉ đọc trạng thái, không nạp lại cấu hình.

## 5. Dữ liệu và giới hạn

Máy chủ lấy học liệu công khai từ `assets/data/seed.json` và `assets/data/curriculum.json`. Không tự gửi tài khoản, điểm, bài làm hoặc nội dung biểu mẫu giáo viên. Câu hỏi và lịch sử trò chuyện được gửi đến nhà cung cấp khi người dùng gửi bằng AI. Hội thoại ở bộ nhớ trang, không lưu LocalStorage.

Câu hỏi tối đa 1.200 ký tự, lịch sử tối đa 8 mục, mỗi mục tối đa 1.600 ký tự. Ngữ cảnh tối đa 18.000 ký tự và 6 nguồn. Gemini chờ tối đa 120 giây, OpenAI 30 giây; trình duyệt chờ tối đa 130 giây và cho dừng bất kỳ lúc nào. Gemini 3.1 Flash-Lite được chọn sau khi có phản hồi thật trong khoảng 2 giây; Gemini 3.8 Flash được hỗ trợ với thinking level `low`. Có giới hạn kích thước request và báo lỗi nhà cung cấp.

Gateway demo giới hạn 12 yêu cầu/phút và 2 yêu cầu đồng thời mỗi IP kết nối TCP; tối đa 4 yêu cầu AI đồng thời toàn server. Sau reverse proxy, nhiều khách có thể chung giới hạn IP. CORS không phải đăng nhập hoặc giới hạn ngân sách; gateway không tin `X-Forwarded-For` khách tự gửi. Đặt hạn mức tài khoản tại nhà cung cấp; khi triển khai nhiều người dùng, bổ sung giới hạn tại proxy hoặc xác thực phù hợp.

AI có thể trả lời sai; học liệu tự biên soạn cần đối chiếu với SGK/giáo viên. Kiểm thử mô phỏng không xác nhận hạn mức tài khoản, chất lượng câu trả lời thật hoặc khả năng phục vụ tải lớn.

## Tài liệu nhà cung cấp và triển khai

- [Gemini 3.1 Flash-Lite](https://ai.google.dev/gemini-api/docs/models/gemini-3.1-flash-lite)
- [Gemini generateContent](https://ai.google.dev/api/generate-content)
- [OpenAI Responses API](https://platform.openai.com/docs/api-reference/responses/create)
- [GPT-5.4 mini](https://developers.openai.com/api/docs/models/gpt-5.4-mini)
- [Render Node deployment](https://render.com/docs/deploy-node-express-app)
- [Render Blueprint specification](https://render.com/docs/blueprint-spec)
- [Render environment variables](https://render.com/docs/environment-variables)
