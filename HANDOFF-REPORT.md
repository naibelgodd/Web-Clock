# Báo cáo bàn giao — Relax Clock 1.1.0

## Các thay đổi theo yêu cầu

1. **Việt hóa giao diện:** chuyển ngôn ngữ tài liệu sang `vi`, bổ sung từ điển dịch cho nội dung tĩnh, trạng thái động, nút điều khiển, thông báo, placeholder và nhãn trợ năng. Đồng hồ dạng chữ cũng hiển thị số bằng tiếng Việt.
2. **Danh sách phát YouTube:** thêm hàng đợi đang phát, số lượng bài, chọn bài trong playlist; nếu đang phát video đơn thì danh sách các video đã lưu cũng có thể hiển thị và phát từ hàng đợi.
3. **Trộn/lặp:** thêm bật/tắt trộn bài và chu kỳ lặp gồm tắt → lặp toàn bộ → lặp một bài. Trạng thái được lưu cục bộ.
4. **Toàn màn hình:** thêm lớp phủ chỉ hiển thị đồng hồ/ngày tháng, thoát bằng `Esc` hoặc nút đóng.
5. **Âm thanh:** giảm mức nền mặc định, lọc dải cao, dùng nhịp điều biến chậm hơn, làm dịu giọt mưa và loại bỏ tiếng crackle ngắn có thể nghe giống tiếng rè ở lớp lò sưởi. Âm lượng âm thanh thư giãn mặc định giảm từ 70 xuống 48.
6. **Timer:** sửa lỗi chính khi tạo bộ đếm: lưu ID bộ đếm vừa tạo vào `mainTimerId` rồi cập nhật giao diện ngay. Trước đó giao diện chưa trỏ tới bộ đếm mới nên thao tác tạm dừng/hiển thị đếm ngược không nhất quán.

## Kiểm tra đã chạy

- `npm run check`: đạt, tất cả 7 module JavaScript được kiểm tra cú pháp.
- `npm test`: đạt 11/11 bài test.
- Bài test bổ sung xác nhận hàng đợi có thể hiển thị các video đã lưu cùng mục hiện được chọn.
- Kiểm tra ID HTML trùng lặp và bộ chọn DOM trước đó đã đạt; bản chỉnh sửa này thêm các phần tử có ID riêng đã được ghép nối giữa HTML/JavaScript.

## Giới hạn cần biết

- Chưa xác nhận phát YouTube trực tuyến với playlist thật trong phiên kiểm thử này. IFrame Player API không luôn cung cấp tiêu đề cho mọi mục cùng lúc; bài hiện tại có thể có tên, các bài khác hiển thị mã video hoặc tên mặc định.
- Âm thanh nền vẫn là âm thanh tổng hợp bằng Web Audio, không phải bản ghi thiên nhiên chất lượng phòng thu. Các thông số đã được làm dịu nhưng cần nghe thử trên thiết bị thực tế.
- Chưa thực hiện được kiểm thử tương tác end-to-end đầy đủ bằng trình duyệt trong môi trường đóng gói. Các bài test hiện tại là kiểm thử tự động cấp module và mã nguồn.
- Hẹn giờ/báo thức không thể bảo đảm hoạt động sau khi đóng trang hoặc khi thiết bị ngủ.
