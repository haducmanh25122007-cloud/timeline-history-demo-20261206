# TimeLine / Archive 03

Nâng cấp theo phản hồi ngày 06/12/2026: ưu tiên cá tính chữ, hệ màu và chuyển động nhìn thấy được trên trang thật.

## Hệ thị giác

- Playfair Display normal/italic dùng cho tiêu đề; Be Vietnam Pro 400/500/600/700 dùng cho nội dung và điều khiển.
- Các tệp font tải từ kho Google Fonts chính thức, lưu cục bộ cùng giấy phép OFL. Nguồn, SHA-256 và kiểm tra glyph tiếng Việt: `typography-sources.json`.
- FontTools đã kiểm tra các dấu tiếng Việt, gồm các ký tự hoa có dấu kép. Browser kiểm tra các face ArchiveDisplay/ArchiveSans đã tải, không chỉ kiểm tra tên font trong CSS.
- Bảng màu: obsidian `#0c1012`, bone `#f4ead8`, gold `#e6c793`, ember `#e77c5b`, mineral mint `#a6c6bd`.
- Trang chủ và bảo tàng dùng thanh biểu tượng 82px trên desktop; các màn hình học tập giữ menu có nhãn. Menu mobile vẫn có tên và điều hướng bằng bàn phím.
- Mặc định tối; lựa chọn sáng đã lưu vẫn được giữ. Trang chủ có nền đọc sáng bên dưới hero khi chọn theme sáng.
- Ảnh kiến trúc Ngọ Môn đương đại giữ thông tin tác giả/giấy phép và phân biệt với ảnh tư liệu sự kiện.

## Chuyển động có chủ đích

- Tiêu đề và nhóm nội dung mở theo lớp; các phần bên dưới được tiết lộ theo vị trí cuộn.
- Ảnh có parallax giới hạn, thẻ có tilt nhẹ, CTA có magnetic hover, spotlight có nội suy và thanh tiến độ đọc.
- Marquee chữ, dấu hoa thị xoay và chỉ dẫn cuộn tạo chuyển động nền. Không thay đổi tốc độ cuộn gốc, không thay con trỏ và không tự phát âm thanh.
- Liên kết HTML nội bộ có curtain khoảng 220ms; liên kết ngoài, tải xuống, hash và các tổ hợp phím giữ hành vi gốc.
- Chuyển sự kiện/chế độ trong bảo tàng dùng Web Animations API: ảnh, năm, từng nhóm nội dung và thẻ đối chiếu có nhịp khác nhau; các đường nối được vẽ từ liên hệ thật của dữ liệu.
- Có điều khiển giảm chuyển động ngay trên thanh công cụ. Tùy chọn lưu cùng thiết lập hiện có. Prefers-reduced-motion của thiết bị được tôn trọng.
- Listener, observer, timer và animation có cleanup; bfcache được xử lý. Observer không liên tục ghi lại nhãn đã giống nhau.

## Bằng chứng kiểm tra đã có

- Build tạo 27 HTML; 42/42 kiểm thử Node đạt sau khi chuẩn hóa URI SVG nhúng.
- Browser không giảm chuyển động ghi nhận CSS transitions/animations đang chạy ngay khi mở trang.
- Tilt trên thẻ thay đổi thực: rotateX khoảng 0.95 độ, rotateY khoảng 2.76 độ trong lần đo.
- Không có childList mutation trong cửa sổ đứng yên 700ms sau khi trang ổn định.
- Parallax và reveal khi cuộn, toggle cùng theme/reload, chuyển trang và các animation động trong bảo tàng được kiểm tra riêng bằng `tests/motion-browser.cjs`.
- Regression: nút/phím đổi sự kiện, trình chiếu 14 giây, sổ tay, hoàn thành còn sau reload, bàn đọc, quiz deep link, lọc lớp và CSV đã chạy lại thành công.
- Desktop 1512px và mobile 390px: không tràn ngang ở trang chủ, ba chế độ bảo tàng và dashboard giáo viên trong lượt regression.

Các báo cáo máy đọc và kết quả công khai chỉ được bổ sung sau khi công cụ trả kết quả. Chưa tuyên bố kiểm chứng mọi browser, trình đọc màn hình hoặc mọi cấu hình GPU.

## Tệp chính

`css/visual-system.css`, `css/editorial.css`, `css/museum.css`, `css/motion.css`, `js/home.js`, `js/museum.js`, `js/motion.js`.

Build gắn phiên bản 3.0.0 cho CSS, entry script và các module thị giác để tránh dùng lại tài sản v2 trong cache.

## Kết quả kiểm tra chuyển động thực

7/7 kiểm tra browser motion đạt, không có lỗi console/page: parallax thay đổi thực, reveal có animation đang chạy, lựa chọn giảm chuyển động giữ sau theme/reload, OS media thay đổi trực tiếp, curtain xuất hiện trước điều hướng, Back qua BFCache thật khôi phục tương tác, và chuyển cảnh exhibit/stars/compare có lần lượt 14/29/7 animation đang chạy rồi về 0 khi giảm chuyển động.

Điều khiển sự kiện được đưa lên trước cảnh và giữ ở vị trí sticky. Kiểm tra cuối: desktop controls nằm trong y=189–262px; mobile y=203–264px, nội dung rộng đúng 390px. Hộp xem trước ba bước có nút Trước/Tiếp khóa đúng hai đầu.

Video thực được ghi từ CDP của Chrome riêng và mã hóa H.264 bằng FFmpeg đã có: 20,93 giây, 1440×900, 30fps, 2.891.460 byte. Không có lỗi page khi ghi. Cơ chế Playwright recordVideo không tạo được tệp; video giao kèm được tạo bằng đường ghi CDP riêng, không tuyên bố recorder cũ thành công.

Báo cáo: motion-browser-report.json và archive-3-browser-report.json.

## Xác nhận bản công khai Archive 03

GitHub Pages đã built commit ba30e7ff28a500d1650198dba7cfd1ab843027bc. Chrome đã mở URL thật và xác nhận CSS phiên bản3.0.0, font ArchiveDisplay/ArchiveSans đã tải, marquee đang chạy và 21 animation trong cảnh bảo tàng ở thời điểm lấy mẫu. Mobile390px có scrollWidth=clientWidth=390px và thanh điều khiển ở y≈203px. Không ghi nhận lỗi console/page trong lượt này. Báo cáo: archive-3-public-report.json.
