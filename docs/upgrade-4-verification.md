# Kiểm chứng bản 4.0 — 06/12/2026

## Phạm vi đã thực hiện

- 28 trang, gồm phòng đọc `curriculum.html` công khai, có liên kết trong menu và trang chủ.
- 59 bài tự biên soạn: 50 nội dung cốt lõi, 9 tổng quan chuyên đề lựa chọn; phân bố lớp 10/11/12 là 23/16/20. Có 16 bài thế giới, 6 Đông Nam Á, 32 Việt Nam, 5 sử học/phương pháp.
- 132 sự kiện, 132 câu hỏi và 13 giai đoạn. Các khoảng niên đại ước định giữ nhãn riêng; số âm được trình bày TCN.
- 23 ảnh WebP cục bộ, tổng 2.700.910 byte. Nguồn/giấy phép, bản chất tư liệu và các hạn chế có trong manifest và giao diện.

## Kiểm tra tự động đã quan sát

- `npm test`: **66 kiểm tra đạt**, gồm dữ liệu, nhập/xuất, tham chiếu, ngày lịch sử, chỉnh sửa sự kiện, module/build, retrieval, ảnh và curriculum. Sau thay đổi thuật toán tìm kiếm, chạy riêng `node --test tests/curriculum.test.mjs`: **6/6 đạt**.
- `browser-upgrade.cjs`: 12 kiểm tra luồng người dùng/khung hình đạt; bảo tàng bàn phím, đồ thị, đối chiếu, tự chạy 14 giây, lưu học và sổ tay, CSV giáo viên, điện thoại; không lỗi JavaScript.
- `browser-media.cjs`: 8 kiểm tra đạt với fixture có chủ đích cho nhà cung cấp từ xa: ảnh lỗi/chậm, đổi sự kiện khi ảnh đang tải, video chỉ tải sau thao tác, tự dừng trình chiếu và fallback.
- `browser-curated.cjs`: 4 kiểm tra đạt cho ảnh cục bộ thật: ảnh Bastille và credit không gọi Commons; 12 ảnh gallery đã giải mã với ít nhất 8 ảnh khác nhau; ba ảnh trang chủ khác nhau; Apollo và chú thích ở điện thoại.
- `responsive-browser.cjs`: **119 kiểm tra đạt**, các cỡ 320, 375, 414, 667 ngang, 768, 1024, 1440, 1920; gồm khách/học sinh/giáo viên/quản trị, menu, Escape, focus, tìm kiếm mobile, bảng cuộn và modal. Ảnh bảo tàng giữ đủ khung trên điện thoại; sổ tay không tràn máy tính bảng.
- `browser-catalog.cjs`: nạp bản công khai cũ **96 sự kiện**, quan sát nâng lên **132 sự kiện/13 giai đoạn**, sửa tên/mốc giai đoạn thế giới cũ, giữ hiệu đính giáo viên, tài khoản, bài làm, bookmarks, progress, kết quả quiz, ghi chú và phiên đăng nhập. Tải lại không nhân đôi dữ liệu.
- `curriculum-browser.cjs`: **17 kiểm tra đạt**; mở cả 59 bài, kết hợp bộ lọc, tìm không dấu, phục hồi khi rỗng, đúng/sai có giải thích, reload tiến độ/deep link, ảnh và nguồn, in, khung 320/375/768/1024/1440; không lỗi JavaScript.
- `npm run test:motion`: **7 kiểm tra đạt**, quan sát animation thực, parallax/reveal, giảm chuyển động, chuyển trang, nút Back và hiệu ứng bảo tàng.

Các suite chạy trên trình duyệt Chromium/Edge được cài trong môi trường, có context riêng và server loopback tự dọn. Kiểm tra không thao tác dữ liệu người dùng thật. Kết quả trong `.preview/` được tạo từ thực thi, không đưa vào bản phát hành.

## Kiểm tra thị giác

Đã xem ảnh gallery, Apollo 375 px và phòng đọc 375/1440 px. Kiểm tra đối chiếu thêm bảo tàng 320 px, menu 320 px, sổ tay 768 px. Không lấy việc tài liệu không tràn ngang làm bằng chứng duy nhất: đo cả khung hình và nội dung bên trong vì bản trước có trường hợp nội dung bị cắt dù chiều rộng toàn trang vẫn đúng.

## Giới hạn

Các kiểm tra thực thi không phải phản biện học thuật. Nội dung là tóm tắt/khái quát theo chủ đề, không phải toàn văn các bộ SGK. Không tuyên bố mọi thiết bị, trình duyệt hoặc công nghệ hỗ trợ đều đã được thử trên phần cứng thật. Không có backend đồng bộ tài khoản/tiến độ giữa thiết bị; dữ liệu học cá nhân vẫn ở trình duyệt hiện tại. API Commons và video là phần bổ sung tùy mạng; ảnh cốt lõi không phụ thuộc API đó.

Hai lỗi được phát hiện và sửa trong vòng rà soát nội dung: phân biệt tuyên bố độc lập Indonesia 17/08/1945 với Việt Nam 02/09/1945; gắn Borobudur/Angkor về nội dung lớp 10 thay vì suy nhãn lớp 12 từ giai đoạn tổng hợp.
