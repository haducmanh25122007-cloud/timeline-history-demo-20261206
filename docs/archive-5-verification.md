# TimeLine 4.1 — Tư liệu kể chuyện

Ngày thực hiện: 06/12/2026. Thay đổi được thực hiện tại bản làm việc `timeline-history-demo-20261206`. Những thay đổi phòng đọc có sẵn trước phiên này được giữ lại.

## Nghiên cứu bằng trình duyệt

- [The Museum of the World, Google Arts & Culture / British Museum](https://artsandculture.google.com/experiment/the-museum-of-the-world/zgGAGPpSNAynjg): đã đọc trang chính thức, quan sát bản đồ hiện vật và mô tả khám phá theo thời gian, châu lục, văn hóa. Áp dụng nguyên tắc đi từ tư liệu tới bối cảnh; giữ ảnh và nguồn cạnh nhau. Trang chính thức ghi trải nghiệm WebGL chỉ dành cho desktop; TimeLine vẫn có bố cục điện thoại riêng.
- [Histography](https://histography.io/): đã mở bằng trình duyệt và đọc hướng dẫn trục thời gian, phân loại, mỗi điểm là một sự kiện. Phiên mở trực tiếp dừng tại màn hình loading, nên không khẳng định đã chạy được toàn bộ tương tác của trang. Áp dụng cách chọn điểm dừng rõ ràng, không sao chép dữ liệu, mã hoặc hiệu ứng âm thanh.
- Đã xem giao diện đang phát hành của TimeLine trước khi sửa: hero bảo tàng chiếm phần lớn chiều cao màn hình, tư liệu bị đẩy xuống dưới. Sau sửa, phần mở đầu, bộ lọc và điều khiển gọn hơn; ảnh cùng niên đại và tên hồ sơ có mặt ngay ở phần đầu trang trên desktop.

## Thay đổi chính

1. Bảo tàng dùng ảnh nguyên khung, thanh công cụ ảnh/phim, niên đại nổi bật và thẻ điều hướng sự kiện. Giữ chòm sao, đối chiếu, sổ tay, học xong và trình chiếu theo yêu cầu.
2. Trang chủ bổ sung bốn điểm khám phá bằng ảnh, có ID sự kiện và giai đoạn cụ thể, phân biệt tranh/ảnh/di sản đương đại. Niên đại ước định giữ nhãn của hồ sơ.
3. Phòng đọc có bàn tư liệu: chuyển ảnh/phim, phóng ảnh bằng dialog, tác giả/giấy phép/nguồn, xem phim chủ động và tháo player khi đóng, đổi bài hoặc chuyển về ảnh.
4. Bộ sưu tập có 35 ảnh WebP, 4.545.298 byte; 12 ảnh mới. Các file ảnh không tải như một gói duy nhất; ảnh dưới trang dùng lazy loading khi phù hợp. Giới hạn kiểm tra tổng bộ sưu tập là 5 MB, cạnh tối đa 1280 px.
5. Sáu phim UNESCO/NASA chỉ gắn theo ID biên tập. Không chọn phim vì cùng giai đoạn; không tải hoặc tái phát hành các phim UNESCO giữ bản quyền. Chi tiết tại [Tuyển chọn ảnh và phim](media-upgrade-5.md).
6. Tìm kiếm Commons chuyển thành hành động chủ động, có nhãn kết quả tự động cần đối chiếu. Ảnh theo giai đoạn có nhãn nổi bật “CÙNG CHỦ ĐỀ” và chú thích nói rõ không phải ảnh trực tiếp của hồ sơ.

## Các lỗi được xác nhận và sửa

- Khi video native có focus, ArrowLeft trước đây đổi sự kiện từ e102 sang e101 và hủy trình phát. Xử lý phím triển lãm hiện bỏ qua các điều khiển tương tác, video/audio và nội dung có thể chỉnh sửa.
- `event.mediaId` trước đây có thể bị ảnh tự ánh xạ theo event ID đứng trước trong manifest ghi đè. Tra cứu nay ưu tiên ID ảnh được chỉ định, sau đó mới tới event ID và fallback cùng chủ đề.
- e42 dùng ảnh Pác Bó năm 2016 có chú thích đương đại, thay cho chân dung chụp muộn dễ gây hiểu nhầm.
- Bản build tăng lên 4.1.0, cập nhật chuỗi import và URL CSS/data của phòng đọc để tách cache module của bản 4.0.

## Kiểm chứng quan sát trực tiếp

- Chrome, server nguồn `http://127.0.0.1:4181`: mở e102, ảnh Buzz Aldrin và nguồn NASA hiển thị đúng. Nhấn “Xem phim tư liệu” tạo iframe NASA “Historic Apollo 11 Moon Landing Footage”; trình phát báo đang tạm dừng được, thời gian đã trôi qua 1 giây / 29:05. Về ảnh tháo player.
- Phòng đọc g10-15: ảnh Mỹ Sơn 2009, chuyển sang phim hiện “My Son Sanctuary (UNESCO/NHK)” từ kênh UNESCO, nguồn và chú thích khớp chủ đề. Đã mở trình phát, nhấn play, chuyển về ảnh và mở/đóng ảnh phóng to.
- Đã quan sát desktop bảo tàng sau sửa và dải ảnh mới trên trang chủ bằng trình duyệt. Bản ảnh và phim có nguồn ở cạnh nội dung.
- Đã kiểm tra phát thực cả sáu phim bằng Chrome: NASA Apollo 11 đạt thời gian đã chạy 1 giây; Hội An 20,21 giây; Huế 10,16 giây; Angkor 1 giây; Mỹ Sơn 11,02 giây; Abu Simbel 15,49 giây. Các lần đọc trực tiếp thẻ video đã có dữ liệu trả `paused:false`, `readyState:4` và không có `MediaError` (các ảnh chụp trình phát NASA/Angkor cũng thể hiện phim đang chạy). Đây là xác minh bắt đầu phát trong môi trường đang dùng, không phải chứng nhận xem hết phim.
- Đã xem ảnh kiểm tra 320 px của bảo tàng và phòng đọc. Một ảnh chụp phòng đọc ban đầu được chụp trước khi ảnh giải mã xong; đã kiểm tra lại ảnh 1280×960, kích thước hiển thị 248×186 ở 320 px, chụp lại sau `image.decode()` và quan sát ảnh hiển thị đúng. Trình duyệt desktop cũng xác nhận ảnh Mỹ Sơn hiện rõ trong phòng đọc và dialog phóng to.

Xác minh ID, tiêu đề, tác giả và oEmbed của cả sáu phim không thay thế kiểm tra phát mọi video tại mọi quốc gia, trạng thái tài khoản hoặc điều kiện mạng. Liên kết nguồn chính thức luôn được giữ làm lối xem dự phòng. Không khẳng định đã xem hết các phim.

## Kiểm tra tự động

`npm run build` cuối tạo bản 4.1.0 với 28 route, 132 sự kiện và 132 câu hỏi; xác nhận CSS/manifest của source và dist đồng nhất và bundle chứa nhãn niên đại ước định mới. Lượt `npm test` cuối: **77/77 đạt**, gồm bốn bài kiểm tra về video tuyển chọn.

- `npm run test:browser`: 6/6 suite thành công — nâng cấp 12 checks, media tùy chọn 8, ảnh tuyển chọn 4, migration catalog từ 96 lên 132 sự kiện bảo toàn dữ liệu, phòng đọc 18 checks và responsive 119 checks. Không lỗi JavaScript trong các báo cáo.
- `npm run test:motion`: 7/7 checks thành công, có bản ghi minh họa 23,4 giây. Trình chiếu và hiệu ứng tôn trọng giảm chuyển động.
- `node tests/browser-archive5.cjs`: 23/23 checks thành công — đủ sáu ánh xạ phim/bài học, năm ánh xạ phim/sự kiện, không có iframe/request YouTube trước thao tác phát, đóng/đổi bài giải phóng player, phóng ảnh giải mã được và bốn thẻ trang chủ dẫn đúng event/period. Hai màn hình bảo tàng/phòng đọc kiểm tra tại 320, 390, 768 và 1440 px. Lần chụp cuối đợi ảnh giải mã và xác nhận kích thước hiển thị lớn hơn 0.

Suite archive5 cũng được nối vào `tests/run-browser.cjs` để các lần `npm run test:browser` và CI tiếp theo chạy cả phần mới. Chạy riêng bằng `node tests/run-browser.cjs --only=browser-archive5.cjs` để runner tự tạo/dừng server dist.

Suite archive5 dùng fixture cho iframe để kiểm tra vòng đời giao diện độc lập nhà cung cấp; kiểm tra phim trực tiếp được ghi riêng ở trên. Báo cáo nằm tại `.preview/archive5/report.json`, `.preview/media-verification/media-browser-report.json`, `.preview/motion-verification/motion-browser-report.json` và các thư mục kiểm tra tương ứng.

## Trạng thái bàn giao

Mã nguồn và `dist` được cập nhật tại máy. Server xem trước chỉ lắng nghe loopback. Không commit, push hoặc thay đổi website công khai trong phiên này.
