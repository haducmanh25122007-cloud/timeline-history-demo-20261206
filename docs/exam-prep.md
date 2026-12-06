# Ôn thi tốt nghiệp THPT môn Lịch sử — 4.4.1

Phạm vi dữ liệu ngày **07/12/2026**, múi giờ Việt Nam. Mở `exam-prep.html` hoặc mục **Ôn thi tốt nghiệp THPT** trong điều hướng; không cần đăng nhập để tự luyện.

## Có gì trong bản này

- Kho năm hồ sơ đề **2022–2026**, lọc theo năm, ghi mã đề và chương trình 2006/2018. Mỗi hồ sơ dẫn riêng tới đề gốc và đáp án; nhãn phân biệt đáp án chính thức với gợi ý tham khảo.
- **Một đề thật làm trực tiếp:** Lịch sử tốt nghiệp THPT **2026, mã 0841**. Toàn bộ 24 câu trắc nghiệm, bốn câu đúng/sai, đoạn tư liệu và 16 nhận định được chép thành văn bản trong `assets/data/exam-2026-0841.json`. Người học đọc và chọn đáp án trực tiếp; trang làm bài không hiển thị hoặc tải ảnh đề. Bản in gồm đầy đủ câu hỏi, phương án, tư liệu và nhận định.
- **Hai bộ tự biên soạn:** `luyen-2018-01` gồm 24 câu chọn một đáp án và 4 nhóm đúng/sai; `luyen-2006-01` gồm 40 câu chọn một đáp án. Cả hai đều 50 phút, có giải thích và nhãn **Đề tự biên soạn**; không gán cho một năm thi thật.
- Đồng hồ, chuyển câu, đánh dấu để xem lại, xác nhận nộp khi còn câu chưa chọn đủ, tự nộp khi hết giờ, chấm điểm, xem lại đáp án và lưu tối đa 20 lượt gần nhất trên trình duyệt.

Các đề **2022–2025 hiện mở tại nguồn**, chưa chép toàn văn để chấm trực tiếp trên TimeLine. Không đồng nhất năm hồ sơ lưu trữ với năm đề đã số hóa tương tác.

## Nguồn đề và đáp án

Các URL dưới đây khớp `EXAM_SOURCES` trong `tools/build-exam-catalog.mjs` và hồ sơ được tạo trong `assets/data/exams.json`.

| Năm · mã đề | Nguồn đề | Nguồn đáp án và phạm vi |
| --- | --- | --- |
| 2026 · 0841 · CT2018 | [Báo điện tử Chính phủ](https://xaydungchinhsach.chinhphu.vn/thi-tot-nghiep-thpt-2026-de-thi-mon-lich-su-va-goi-y-dap-an-119260612112703181.htm) | [PDF đáp án Bộ GD&ĐT](https://xdcs.cdnchinhphu.vn/446259493575335936/2026/6/20/7dapanlichsu-17819196914721970859491.pdf), trang 2, cột **0841**. Khóa dùng chấm đề dạng chữ. |
| 2025 · 0827 · CT2018 | [VnExpress — đề môn Sử](https://vnexpress.net/de-mon-su-thi-tot-nghiep-thpt-2025-4906326.html) | [VnExpress đăng đáp án chính thức](https://vnexpress.net/dap-an-chinh-thuc-11-mon-thi-tot-nghiep-thpt-2025-4908021-p8.html). Có nhiều mã; chọn đúng **0827** khi đối chiếu. |
| 2024 · 319 · CT2006 | [Báo điện tử Chính phủ](https://xaydungchinhsach.chinhphu.vn/thi-tot-nghiep-thpt-2024-de-thi-goi-y-dap-an-mon-lich-su-119240628130122299.htm) | Cùng bài đăng có bảng đáp án Bộ GD&ĐT; đối chiếu đúng mã **319**. |
| 2023 · 310 · CT2006 | [VnExpress — đề và đáp án](https://vnexpress.net/de-va-dap-an-mon-lich-su-thi-tot-nghiep-thpt-4621627.html) | [Trang đáp án](https://vnexpress.net/de-va-dap-an-mon-lich-su-thi-tot-nghiep-thpt-4621627-p2.html) được ghi **tham khảo**, chưa gắn nhãn đáp án chính thức của Bộ. |
| 2022 · 323 · CT2006 | [VnExpress — đề và gợi ý 24 mã](https://vnexpress.net/de-va-goi-y-dap-an-24-ma-de-lich-su-tot-nghiep-thpt-4485196.html) | Gợi ý đáp án của Tuyensinh247 được báo đăng lại, ghi **tham khảo**. |

Bản chữ được đối chiếu trực quan với đủ bốn trang dưới đây. Các URL được giữ để truy nguồn; giao diện không dùng ảnh làm nội dung đề:

1. [Trang 1/4](https://xdcs.cdnchinhphu.vn/446259493575335936/2026/6/12/lichsu1-1781237640753705363530.jpg).
2. [Trang 2/4](https://xdcs.cdnchinhphu.vn/446259493575335936/2026/6/12/lichsu2-1781237665827838285156.jpg).
3. [Trang 3/4](https://xdcs.cdnchinhphu.vn/446259493575335936/2026/6/12/lichsu3-1781237689331878662506.jpg).
4. [Trang 4/4](https://xdcs.cdnchinhphu.vn/446259493575335936/2026/6/12/lichsu4-1781237725421879676900.jpg).

Khóa trắc nghiệm mã 0841 được ghi trong một khối cấu hình của generator: **D D B B C A C B B C B A B B C C A B C A D A D B**. Bốn nhóm đúng/sai lần lượt **DSSD, SDDS, SSDD, SDSS** (`D` = Đúng, `S` = Sai). Khóa được đối chiếu với cột mã đề tương ứng trong PDF; đổi mã đề phải đối chiếu lại toàn bộ câu hỏi, thứ tự lựa chọn, khóa và thông tin nguồn. Lời giải của đề thật chỉ nêu đáp án công bố, không được trình bày như lời giải phân tích chính thức của Bộ.

Hai bộ tự biên soạn nằm trong `assets/data/exam-practices.json`, lấy kiến thức từ các bài và hồ sơ sự kiện TimeLine. Mỗi câu có lời giải thích; đoạn tư liệu đúng/sai là tóm lược tự viết có tên bài tham chiếu, không phải trích dẫn nguyên văn từ một nguồn được giả định. Trường `lessonId` và `evidenceEventIds` lưu liên kết nội bộ khi có. Đây là học liệu ôn nền tảng, chưa được giáo viên thẩm định độc lập từng câu.

## Chấm điểm

Tổng điểm tối đa **10**; không trừ điểm cho lựa chọn sai hoặc bỏ trống.

| Cấu trúc | Phần chọn một đáp án | Phần đúng/sai |
| --- | --- | --- |
| CT2006 | 40 câu × 0,25 = 10 điểm | Không có |
| CT2018 | 24 câu × 0,25 = 6 điểm | 4 nhóm, mỗi nhóm tối đa 1 điểm |

Trong mỗi nhóm đúng/sai của CT2018, đúng **0 / 1 / 2 / 3 / 4** ý được **0 / 0,1 / 0,25 / 0,5 / 1** điểm. Ý chưa chọn không được tính đúng, kể cả khi đáp án công bố là Sai. Nhóm chưa chọn đủ vẫn được điểm cho những ý đã chọn đúng, nhưng chưa được tính là câu đã trả lời đầy đủ. Nguồn diễn giải cách tính: [VnExpress — cách tính điểm trắc nghiệm mới](https://vnexpress.net/thi-sinh-tam-tu-vi-cach-tinh-diem-trac-nghiem-moi-4813196.html).

Điểm và số câu đúng trọn vẹn là hai chỉ số khác nhau vì nhóm đúng/sai có điểm thành phần. Kết quả chỉ phục vụ tự luyện, không phải điểm thi chính thức, dự báo đỗ tốt nghiệp hoặc chứng nhận đạt chuẩn. Cấu trúc cũ dùng đối chiếu kiến thức; học sinh cần xem thông báo Bộ GD&ĐT cho kỳ thi thực tế mình dự thi.

## Lưu bài và tiếp tục

- `timeline-exam-active-v1` giữ một bài đang làm; `timeline-exam-history-v1` giữ tối đa 20 lượt đã nộp trong LocalStorage của origin hiện tại.
- Thời hạn được tính từ thời điểm bắt đầu cộng 50 phút. Tải lại trang, đổi tab hoặc chuyển khu vực xem không cấp thêm thời gian; hết hạn sẽ tự nộp khi giao diện cập nhật hoặc được mở lại.
- Khôi phục chỉ chấp nhận bản lưu khớp mã đề, cấu trúc, nội dung, khóa đáp án và dữ liệu thời gian hợp lệ. Khi đề thay đổi, bản lưu không khớp không được ghép vào bộ câu hỏi mới.
- Sau khi nộp, lựa chọn được khóa và đáp án xuất hiện; có thể xem lại lịch sử hoặc bắt đầu lượt mới. Đồng hồ không phải cơ chế chống gian lận: dữ liệu và thời gian trình duyệt thuộc quyền người dùng.
- Không có đồng bộ tài khoản, gửi bài lên trường hoặc bảng xếp hạng máy chủ. Xóa dữ liệu trình duyệt, đổi thiết bị hoặc đổi tên miền có thể mất bài đã lưu. Khi LocalStorage bị chặn/đầy, giao diện báo bài chỉ giữ trong trang đang mở.

Chức năng ôn thi không cần gọi AI để chấm điểm. Nút hỏi AI cho câu tự biên soạn chỉ mở trợ lý và điền câu hỏi để người dùng xem trước; gửi vẫn là hành động riêng. Đề chính thức không có nút yêu cầu AI suy đoán lời giải hoặc tự sửa khóa đáp án.

## Xây dựng và kiểm tra

`npm run build` gọi `buildExamCatalog`, hợp nhất hồ sơ nguồn, bản chữ `exam-2026-0841.json`, khóa mã 0841 và hai bộ tự biên soạn thành `assets/data/exams.json`, rồi tạo `exam-prep.html` và bản `dist`. Không sửa trực tiếp tệp JSON hợp nhất để thay dữ liệu lâu dài; sửa generator, `exam-2026-0841.json` hoặc `exam-practices.json` rồi build lại.

```powershell
npm run build
node --test tests/exam-model.test.mjs tests/static-build.test.mjs
node tests/run-browser.cjs --only=exam-browser.cjs
```

Kiểm thử mô hình kiểm tra chấm điểm, nhóm bỏ trống, giới hạn thời gian và bản lưu; suite trình duyệt kiểm tra nội dung đầy đủ của cả 28 câu, phương án, tư liệu, nhận định, bản in, không có yêu cầu tải ảnh, khôi phục, nộp/xem lại, dữ liệu lỗi và các cỡ màn hình. Suite chặn mạng ngoài và không gọi AI thật; đối chiếu nội dung với bản gốc vẫn là bước biên tập riêng.

Liên kết nguồn ngoài có thể thay đổi hay không tải được; dùng nút mở nguồn để đối chiếu. Bản này không tự kiểm chứng lại nguồn mỗi lần người dùng mở trang và không có cơ chế cập nhật đề thi các năm tương lai tự động.

Bài lưu từ bản 4.4.0 dạng ảnh của đúng mã 0841 được chuyển sang bản chữ khi cặp mã phiên bản đã xác nhận khớp; giữ nguyên đáp án, đánh dấu, thời hạn và kết quả đã nộp. Sửa khóa hoặc cấu trúc sau đó không tự kế thừa ngoại lệ này.
