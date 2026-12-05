# Nhật ký kiểm chứng bản demo — 06/12/2026 (Việt Nam)

Đợt hoàn thiện media và tra cứu mới nhất được ghi trong `release-verification-20261206.md`. Các mục bên dưới là nhật ký của những phiên bản trước, bao gồm số trang, số bài kiểm thử và font tại thời điểm đó.

## Môi trường

- Windows x64; Node.js v24.22.1; npm 11.19.1.
- Web Frontend dùng JavaScript ES modules, HTML/CSS/SVG, không có dependency runtime.
- Local preview tại 127.0.0.1:4173; xuất bản web tĩnh qua GitHub Pages.
- Kiểm tra giao diện bằng Chrome đang kết nối; không suy ra hoạt động từ build đơn thuần.

## Kiểm tra tự động đã thực hiện

`npm run build` thành công, tạo đủ 26 trang HTML và gói `dist`.

`npm test`: **24/24 đạt**. Các nhóm kiểm tra gồm:

- Khóa ngoại, ID, timestamps và đáp án của bộ dữ liệu.
- CRUD, lưu trữ mềm, persistence qua tải lại, clone isolation, nhập dữ liệu nguyên tử.
- Tài khoản bị vô hiệu hóa, phiên demo và các trạng thái mock API.
- Thứ tự lịch sử theo năm/tháng/ngày, bao gồm các mốc 1940 và 1945.
- Editor sự kiện giữ nguyên ngày đầy đủ hoặc ngày chưa đủ độ chính xác.
- Tất cả route, ES module import, CSS/font/ảnh và đường dẫn tương đối dưới thư mục con.
- Không có host LMS, endpoint nộp bài hoặc thao tác ghi mạng ngoài dự kiến trong runtime.
- Danh sách giáo viên render đủ 104 sự kiện seed.

Các module JavaScript đã chạy `node --check` thành công.

## Tương tác trình duyệt đã quan sát tại localhost

1. Trang chủ hiện đủ hero, tranh minh họa SVG, thẻ giai đoạn và tiến độ mẫu có nhãn rõ.
2. Học thử mở timeline; lọc “Tuyên ngôn” cho đúng một sự kiện; mở hồ sơ, bối cảnh, ý nghĩa và nguồn tham khảo.
3. Đổi vai trò học sinh, thực hiện đủ một quiz 5 câu, xem lời giải đúng/sai và kết quả; xuất hiện thông báo đã lưu vào tiến độ.
4. Mở sơ đồ nhân quả, quan sát nút/mũi tên và chuỗi liên hệ.
5. Với bài tập mẫu “Chuỗi sự kiện mùa thu 1945”, soạn một bài viết kiểm thử có nhãn rõ; lưu nháp và gửi vào LocalStorage demo.
6. Đổi giáo viên, bài kiểm thử xuất hiện trong hàng đợi; chấm 9/10 và ghi phản hồi có nhãn kiểm thử.
7. Đổi lại học sinh, quan sát đúng điểm 9/10 và phản hồi vừa tạo. Đây không phải điểm học phần hoặc bài nộp LMS.
8. Tạo một sự kiện bản nháp có tên “Bản nháp kiểm thử — không phải sự kiện lịch sử”; tìm thấy và lưu trữ mềm.
9. Các trang dashboard, timeline, gallery, notebook, hồ sơ, cài đặt, thông báo và 3 biểu mẫu tài khoản đều render heading tương ứng.
10. Cả 5 trang giáo viên và 3 trang quản trị render được theo vai trò phù hợp; vai trò giáo viên truy cập trang quản trị nhận màn hình 403.
11. Bật mô phỏng lỗi trong Cài đặt → xuất hiện giao diện lỗi → bấm Thử lại → timeline khôi phục bình thường.
12. Chuyển chế độ tối, quan sát nền/chữ/component và chuyển lại chế độ sáng.
13. Viewport điện thoại 390×844: chiều rộng nội dung bằng chiều rộng client (375px do thanh cuộn), không tràn toàn trang. Đã điều chỉnh hàng nút hero cho phép xuống dòng.
14. Font Lora được xác nhận đã tải cục bộ qua FontFaceSet; heading dùng TimelineSerif.

## Dữ liệu và thao tác thử nghiệm

Bài viết, điểm, phản hồi và bản nháp thử nghiệm chỉ nằm trong LocalStorage ở origin localhost của phiên kiểm tra. Không được ghi ngược vào seed hoặc gói public. Người mở link công khai nhận bộ seed sạch riêng trong trình duyệt của họ.

## Giới hạn của bằng chứng

- Chưa kiểm thử bao phủ mọi tổ hợp bộ lọc, mọi trình duyệt, trình đọc màn hình hoặc môi trường production.
- Kiểm tra tự động CRUD/API không thay thế quan sát trực quan mọi biểu mẫu.
- Chưa tạo minh chứng học phần Figma/Canva, Trello/Jira, review PR của nhóm hay video OBS của sinh viên.
- Không thực hiện nộp bài, tải bài lên LMS hoặc thay đổi tài khoản trường.

## Phát hành công khai

Repository GitHub được tạo mới, không ghi đè dự án có sẵn. GitHub Pages báo build ban đầu `built`; bản hoàn thiện sẽ được kiểm tra trực tiếp tại URL public trước khi giao.

### Kết quả kiểm tra bản public

- URL đã mở và thao tác trực tiếp: https://haducmanh25122007-cloud.github.io/timeline-history-demo-20261206/
- GitHub Pages báo: built; commit phát hành: 6309f2e6857e15cd351b6d327f7e590d9ef3d667.
- Trang chủ render đúng, font TimelineSerif có hiệu lực, không phát hiện ảnh đã tải bị hỏng; desktop contentWidth = viewportWidth = 1585px.
- Điều hướng sang học thử giữ đúng đường dẫn thư mục con; slider zoom đạt 1.8; tìm Tuyên ngôn và mở đúng hồ sơ sự kiện 02/09/1945.
- Viewport public 390×844: clientWidth = scrollWidth = 375px; hàng nút hero xuống dòng và không bị cắt.
- Console của tab public: không có bản ghi error trong lần kiểm tra.
- Tab public được giữ mở làm sản phẩm xem thử. Không thao tác trang nộp bài LMS.
