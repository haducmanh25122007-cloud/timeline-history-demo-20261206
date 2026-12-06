# Đối chiếu bằng trình duyệt — 06/12/2026

Đã dùng trình duyệt Edge của người dùng để đọc trang TimeLine công khai hiện có, danh mục chủ đề của ba khối và một số hồ sơ ảnh. Trang đang mở vẫn cho thấy tên giai đoạn thế giới cũ; kho LocalStorage là một nguyên nhân khiến chỉ thay seed không đưa học liệu mới tới người đã truy cập.

## Chương trình và phạm vi

- Cổng Chính phủ, Thông tư 13/2022/TT-BGDĐT: https://chinhphu.vn/?pageid=27160&docid=206343 . Đã đọc thông tin văn bản trên trình duyệt, mở bản PDF được liên kết. Không coi việc mở trình xem PDF là đã đọc toàn văn.
- Danh mục SGK Lịch sử 10 Kết nối tri thức: https://thi247.com/sach-giao-khoa-lich-su-10-ket-noi-tri-thuc-voi-cuoc-song/ . Đã đọc 7 chủ đề và 14 bài trong danh mục.
- Danh mục SGK Lịch sử 11 Kết nối tri thức: https://thi247.com/sach-giao-khoa-lich-su-11-ket-noi-tri-thuc-voi-cuoc-song/ . Đã đọc 6 chủ đề và 13 bài trong danh mục.
- Danh mục SGK Lịch sử 12 Kết nối tri thức: https://giaokhoaonline.com/lich-su-lop-12-ket-noi-tri-thuc/ . Đã đọc 6 chủ đề và 17 bài trong danh mục.

Những trang danh mục là nguồn phụ để đối chiếu phạm vi; không sao chép nội dung SGK từ đó. Căn cứ chính là chương trình, thông tin sửa đổi năm 2025 và các nguồn chuyên đề được nêu trong `curriculum-sources.md`. TimeLine chia lại thành 59 mô-đun riêng, không giả định cùng số bài với SGK.

## Hồ sơ ảnh trực tiếp kiểm tra

- https://commons.wikimedia.org/wiki/File:Prise_de_la_Bastille.jpg : đã xem ảnh trên trình duyệt; đọc mô tả tranh màu nước của Jean-Pierre Houël, niên đại 1789, nguồn Gallica và tình trạng public domain. Không ghi là ảnh chụp cuộc tấn công.
- https://commons.wikimedia.org/wiki/File:Asian%E2%80%93African_Conference_at_Bandung_April_1955.jpg : đã xem ảnh hội nghị; đọc niên đại tháng 4/1955, tác giả chưa rõ và thông tin giấy phép trong hồ sơ Commons.
- https://commons.wikimedia.org/wiki/File:Ba_Dinh_Square_September_2nd,_1945.jpg : đã đọc mô tả, niên đại và tác giả chưa rõ trong hồ sơ. Ảnh chưa hiện trong lần chụp trình duyệt đầu; bản ảnh cục bộ sau đó được kiểm tra giải mã trong bài kiểm thử.

Toàn bộ 23 lựa chọn có metadata, tác giả/giấy phép và giới hạn sử dụng trong `image-sources-4.md`; không mặc định mọi ảnh đều đã được kiểm tra trực quan bằng cùng một phương thức. Các bộ kiểm thử xác minh việc giải mã và hiển thị ảnh trong website.

## Kiểm tra nguồn cho sự kiện mới

`catalog-sources-4.json` ghi kết quả GET/tiêu đề của 27 URL tham khảo. Các trang UNESCO/Smithsonian trả cơ chế chống tự động hoặc ASEAN chuyển hướng không bị phân loại thành liên kết chết. Một nguồn Indonesia không kết nối được bằng Node trong lần kiểm tra đó; nội dung tuyên ngôn cũng được đối chiếu qua kết quả công khai. Trạng thái truy cập không chứng minh nội dung đúng và cũng không thay thế việc đối chiếu sử liệu.

Các văn bản lịch sử của Office of the Historian hiện có thông báo kho Milestones không còn cập nhật; dùng như nguồn tra cứu lịch sử, không dẫn làm chính sách hiện hành.
