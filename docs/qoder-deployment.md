# TimeLine — triển khai Qoder Sites

## Trạng thái ngày 06/12/2026

Đã yêu cầu triển khai bản đầy đủ có AI qua Qoder Sites CLI và các Sites skills chính thức. Qoder từ chối cấp backend vì tài khoản hiện chỉ hỗ trợ website tĩnh (`backend_sites`, `limit: 0`). Chưa xuất bản nội dung hoặc chuyển website sang công khai. Khóa Gemini chưa được gửi lên Qoder.

Kiểm tra lại tài khoản sau lỗi xác nhận Qoder đã tạo một project/địa chỉ riêng tư trước khi bị chặn cấp backend. Đây là tài nguyên chưa có bản xuất bản, không phải website đã hoạt động:

- Project: `01a24ae1-ceda-7f13-8f68-afd62fbc979e`.
- Site: `01a24ae1-cedd-7e33-bbba-7b4b3a288377`.
- Host đã cấp: `timeline-history-5bchhs8flat.qoder.website`.
- Backend: disabled; chưa có Function hoặc application Secret.

Giữ project này khi tiếp tục; không tạo website thay thế để thử vượt hạn mức. Trạng thái và input đã lưu trong `.preview/qoder-deploy-state.json` và `.preview/qoder-prepare-input.json`.

## Mã đã chuẩn bị

```text
build-qoder.mjs
qoder-function/
  handler.mjs
qoder-dist/                 giao diện công khai được tạo khi build
.preview/qoder-function/    app Edge Function được tạo khi build
  index.ts
  catalog.mjs
  config.mjs
  qoder-function/handler.mjs
  server/ai-service.mjs
  server/history-context.mjs
```

Giao diện gọi cùng origin `/functions/v1/app/ai/status` và `/functions/v1/app/ai/chat`. Cookie phiên được gửi cho cùng website, không gửi cho gateway khác origin. Function dùng Gemini Flash-Lite qua application Secret `GEMINI_API_KEY`, đọc bằng `Deno.env.get`; chỉ cần capability Functions, không cần database, storage hoặc Qoder Cloud Agents.

## Build và kiểm tra

```powershell
npm run build
node build-qoder.mjs --origin https://timeline-history-5bchhs8flat.qoder.website
node --test tests/qoder-function.test.mjs tests/ai-chat.test.mjs
npx --yes deno check .preview/qoder-function/index.ts
node tests/run-browser.cjs --only=ai-chat-browser.cjs
```

Đã build giao diện 28 trang, đóng gói 132 sự kiện/59 bài, kiểm thử Function 7/7 đạt và kiểm tra Deno 2.9.6 thành công. Kiểm thử trình duyệt dùng phản hồi giả lập; không chứng minh Function chạy trên Qoder vì platform chưa cấp backend.

Không đưa `.env`, tài khoản học sinh, bài làm hoặc khóa vào Function package. `secretNames` khi chuẩn bị chỉ chứa tên `GEMINI_API_KEY`; giá trị chỉ nhập qua Secret editor của Qoder Sites Settings khi backend được cấp.

## Điều kiện để tiếp tục

Tài khoản cần được bật quyền triển khai backend/Functions. Sau đó dùng Sites workflow kiểm tra lại project hiện có và phục hồi action đã lưu; giữ nguyên input cho action đang dở, không đổi project hoặc xóa tài nguyên. Bản cuối phải có origin đúng như lệnh build trên, tên Secret đã đồng bộ, backend sẵn sàng rồi mới xuất bản.

Chỉ báo triển khai thành công sau khi trạng thái Qoder xác nhận `published: true` và câu hỏi thật từ giao diện nhận được câu trả lời qua Function đã xuất bản. Quyền truy cập công khai phải được thiết lập theo phạm vi người dùng yêu cầu. Hiện các bước phụ thuộc backend còn bị chặn.

Tài liệu: [Qoder Sites](https://docs.qoder.com/cli/sites).
