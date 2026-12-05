# Kiểm chứng hoàn thiện TimeLine — 06/12/2026 (Việt Nam)

## Thay đổi đã hoàn tất

- 104 sự kiện, 104 câu hỏi, 8 giai đoạn và 27 trang HTML.
- Ảnh theo hồ sơ qua Wikimedia Commons, chú thích tác giả/giấy phép cạnh ảnh; giữ minh họa cục bộ nếu mạng hoặc giải mã ảnh lỗi.
- Hủy yêu cầu và loại kết quả cũ khi đổi sự kiện/chế độ. Phóng ảnh dùng đúng khung toàn màn hình.
- Phim Apollo chỉ tải khi bấm phát. Có nút đóng, phục hồi ảnh khi phim lỗi và giải phóng nguồn khi đổi cảnh/rời trang. Mở phim hoặc phóng ảnh dừng trình chiếu.
- Trợ lý tìm trong hồ sơ đã xuất bản, chỉ trả trích đoạn hiện có; từ chối câu hỏi khớp yếu và giữ ràng buộc năm được hỏi.
- Giảm chuyển động của ứng dụng lẫn hệ điều hành áp dụng cho ảnh và trợ lý. Chuyển trang đợi View Transition sẵn sàng, có đường dự phòng khi API treo.
- Playwright được khóa phiên bản; runner tự mở/dọn server thử nghiệm; CI chạy build, unit test, luồng trình duyệt và chuyển động.

## Kiểm tra đã thực hiện

Windows x64, Node.js v24.22.1, Playwright 1.62.1, Chrome headless và Chromium 151 của Playwright độc lập. Đã chạy được `npm ci` và cài Chromium từ lockfile. Không điều khiển phiên trình duyệt của người dùng.

- `npm run build`: thành công, đủ 27 route và 104/104 bản ghi sự kiện/câu hỏi.
- `npm test`: **53/53 đạt**; bao gồm hồi quy hủy media, tra cứu trên seed thật và thời điểm điều hướng khi View Transition bị chậm/treo.
- `browser-upgrade.cjs`: 12 nhóm kiểm tra đạt: bàn phím, chòm sao, đối chiếu, trình chiếu 14 giây, URL/tải lại, sổ tay/tiến độ, bàn đọc, quiz deep link, CSV theo lớp và responsive. Không có console error hoặc pageerror.
- `browser-media.cjs`: 8 nhóm đạt: provider mất kết nối; ảnh và nguồn; phát/đóng phim thực với clip VP8 tổng hợp; phim lỗi; trợ lý đúng/không có kết quả; phóng ảnh/giảm chuyển động; ảnh không giải mã được; đổi cảnh khi ảnh đang tải; viewport 390px không tràn. Không có pageerror.
- `npm run test:motion`: 7 nhóm đạt: parallax, reveal, lưu tùy chọn, OS reduced motion, curtain trước điều hướng, Back qua bfcache/điều hướng thường và chuyển cảnh bảo tàng. Không có console error/pageerror. Chromium của Playwright đã ghi được clip thao tác khoảng 23,5 giây (2.547.150 byte); đây là ghi hình tự động, không thay thế video thuyết trình của sinh viên.
- Đã xem ảnh chụp mobile và phóng ảnh; nguồn/chú thích, bố cục hồ sơ và hàng điều khiển hiển thị trong viewport.
- Tra API Wikimedia thật trả ảnh Apollo 11 (NASA), ảnh Hội nghị Bandung và phim Apollo 11 (NASA) cùng nguồn/giấy phép. Đây là kiểm tra khả dụng tại thời điểm thử; không xác nhận tự động độ phù hợp của mọi ảnh tìm kiếm.

Các suite trình duyệt dùng fixture cho Commons để không phụ thuộc mạng. Clip test chỉ là một giây màu đơn, không phải phim lịch sử. Báo cáo, ảnh chụp và video thử nghiệm nằm trong `.preview/` đã ignore; không lẫn vào bộ seed hoặc bản phát hành.

## Chạy lại

```powershell
npm ci
npx playwright install chromium
npm run build
npm test
npm run test:browser
npm run test:motion
```

## Giới hạn

Ứng dụng vẫn là demo lưu dữ liệu cục bộ. Kiểm tra này không chứng minh backend xác thực, đồng bộ nhiều thiết bị hoặc mọi trình duyệt/trình đọc màn hình. Chưa tạo minh chứng cá nhân của nhóm (Figma, board phân công, review thật, video sinh viên) và không nộp LMS. Bộ nguồn lịch sử mới có báo cáo riêng `world-source-check-20261206.json`; URL hoạt động không thay thế đối chiếu học thuật.
