# TimeLine 2.0 — kiểm chứng 06/12/2026, giờ Việt Nam

## Đã viết và dựng

- Thêm Bảo tàng số với ba góc nhìn, làm mới trang chủ, thêm bàn đọc và báo cáo lớp học.
- Build thành công: 27 trang HTML, 96 sự kiện, 96 câu hỏi. Thư mục dist được tạo từ nguồn.
- npm test: **37/37 đạt**; kiểm tra dữ liệu/API, ngày tháng, route/asset, chòm sao/đối chiếu, tổng hợp theo lớp, CSV và bàn đọc.
- Kiểm tra cú pháp các module bằng node --check. git diff --check không có lỗi whitespace.
- Ảnh thật có nguồn và giấy phép tại image-sources.md. Công cụ tạo ảnh nhận HTTP 403 và không trả về ảnh.

## Đã thực thi và quan sát trên Chrome

Playwright khởi chạy Chrome headless riêng với browser context mới, không điều khiển phiên duyệt cá nhân. Báo cáo JSON: upgrade-browser-report.json.

- Trang chủ tải ảnh thành công, có tám chương và ghi nguồn ảnh.
- Chòm sao: Enter trên nút đổi hồ sơ trung tâm, chỉ một nút được chọn.
- Đối chiếu: hai hồ sơ cạnh nhau; chọn trùng hiện hướng dẫn chọn khác.
- Triển lãm: nút tiếp theo, phím trái/phải, trình chiếu chuyển thật sau 14 giây, dừng, URL và reload giữ hồ sơ.
- Học sinh: lưu/bỏ lưu sổ tay; đánh dấu đã học còn sau reload; mở bàn đọc và gợi ý tự kiểm tra.
- Link quiz với period=p4 chọn đúng giai đoạn.
- Giáo viên: lọc lớp 11A2 còn ba học sinh; tải CSV thật, số dòng tương ứng số học sinh đang xem.
- Desktop 1512px: trang chủ, triển lãm, đối chiếu, báo cáo không tràn ngang.
- Mobile 390×844: trang chủ, ba chế độ bảo tàng, dashboard giáo viên có scrollWidth = clientWidth = 390px.
- Đổi theme ở desktop rồi quan sát giao diện tối trên mobile.
- Không ghi nhận lỗi JavaScript/console trong lượt browser thành công.

Lượt browser đầu dừng vì phép kiểm tra tìm nút theme đang bị ẩn trên mobile theo thiết kế cũ. Đã sửa cách kiểm tra: đổi theme ở desktop rồi xem mobile. Không mô tả đây là lỗi ứng dụng đã sửa.

## Giới hạn

- Chưa kiểm chứng trên mọi browser/trình đọc màn hình. Toàn màn hình phụ thuộc hỗ trợ của trình duyệt.
- Xử lý pagehide được sửa để tạm dừng khi vào bfcache và giữ listener cho lúc trở lại; đã kiểm tra cú pháp. Chưa tuyên bố bao phủ mọi trường hợp bfcache thực tế.
- Nội dung lịch sử vẫn là học liệu demo; nguồn sự kiện là cổng tra cứu, không phải trích dẫn bài riêng.
- Bàn đọc dùng dữ liệu và quy tắc, không kết nối mô hình AI. Dữ liệu lớp, tài khoản và bài làm lưu trong trình duyệt.
- Không thao tác nộp bài lên hệ thống môn học.

## Chạy lại

```powershell
npm run build
npm test
npm start
```

Kiểm tra browser tùy chọn: cung cấp Playwright ở môi trường phát triển, phục vụ preview cổng 4189, rồi npm run test:browser. Có thể đặt PLAYWRIGHT_MODULE đến module có sẵn, TIMELINE_BASE đến URL thử nghiệm và TIMELINE_ARTIFACTS đến thư mục lưu ảnh/report. Script dùng context riêng; các thao tác chỉ đổi LocalStorage trong context đó.

## Phát hành

Chỉ ghi thành công công khai sau khi GitHub Pages báo dựng xong và URL được kiểm tra.

### Kết quả public đã xác nhận

- GitHub Pages báo built cho commit c98682205840a2d58a0455a7b209ca7264eb2d84.
- Chrome đã mở trang chủ v2, tải ảnh thật, chuyển sang triển lãm, đổi sự kiện, mở chòm sao (12 nút ở p4), mở đối chiếu và đổi vai trò giáo viên.
- Bộ lọc lớp trên bản public hiển thị ba học sinh lớp 11A2.
- Public mobile 390px: scrollWidth = clientWidth = 390px; không ghi nhận lỗi JavaScript.
- Bằng chứng máy đọc: upgrade-public-report.json. Kiểm tra lúc 01:57 ngày 06/12/2026, giờ Việt Nam.
