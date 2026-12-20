# Relax Clock — Báo cáo bàn giao và xác minh

## Các hạng mục đã bàn giao

- Trang web tĩnh dành cho GitHub Pages, không có backend hay khóa API riêng tư.
- Màn hình chính tương thích đa thiết bị (responsive), luồng chào mừng/hồ sơ, các kiểu đồng hồ và bộ điều khiển ngày/giờ.
- Bộ cảnh quan SVG cục bộ gốc, tính năng tải ảnh lên và các tùy chỉnh hình nền.
- Các lớp âm thanh môi trường và thư viện chuông tạo bằng thuật toán Web Audio.
- Tích hợp YouTube IFrame Player API chính thức và ô nhập URL danh sách phát/video.
- Bộ đếm ngược dựa trên dấu thời gian (timestamp), đồng hồ bấm giờ/tính vòng (laps), Pomodoro và báo thức.
- Cài đặt, lưu trữ cục bộ, tải tệp lên IndexedDB, xuất/nhập JSON và đặt lại dữ liệu.
- Tệp README kèm hướng dẫn chạy cục bộ và triển khai lên GitHub Pages.

## Các kiểm tra tự động đã hoàn tất

- `npm run check`: đạt; toàn bộ 7 mô-đun JavaScript được phân tích cú pháp thành công.
- `npm test`: đạt; 8 bài kiểm thử, 0 lỗi.
- HTML ID: 215 ID, tất cả đều duy nhất (không trùng lặp).
- Bộ chọn ID trực tiếp trong JavaScript: đã kiểm tra 136 bộ chọn, không thiếu ID nào.
- Trình phân tích cú pháp CSS: 0 lỗi phân tích cấp cao nhất.
- Tham chiếu tài nguyên cục bộ trong HTML, mô-đun JavaScript và CSS: không thiếu tệp nào.
- Quét mã nguồn: không có dấu hiệu TODO/FIXME.

## Các hạng mục chưa được xác minh trong môi trường này

Không thể thực hiện phiên chạy trình duyệt thực tế vì tính năng điều hướng/thực thi trình duyệt bị chặn trong môi trường hiện tại. Do đó, đầu ra âm thanh, khả năng lưu trữ tệp tải lên, giao diện hiển thị trên thiết bị thực tế và việc phát YouTube trực tiếp vẫn cần được kiểm tra thủ công sau khi mở trang web trên trình duyệt. Các bài kiểm thử tự động không thay thế cho bước kiểm tra thủ công này.

## Các giới hạn về trình duyệt và dịch vụ

- Hồ sơ và cài đặt được lưu cục bộ trên trình duyệt/thiết bị hiện tại; không có tài khoản trực tuyến hay đồng bộ hóa giữa các thiết bị.
- Báo thức có thể bị trễ hoặc tạm dừng khi tab trình duyệt chạy nền, bị đóng hoặc thiết bị chuyển sang chế độ ngủ. Hãy giữ trang luôn mở và thiết bị luôn thức để đảm bảo độ tin cậy cao nhất.
- Âm thanh thiên nhiên môi trường và tiếng chuông được tổng hợp bằng Web Audio; chúng không phải là bản ghi âm thực tế.
- Việc phát YouTube yêu cầu kết nối internet và tuân theo các giới hạn về nhúng, khu vực, video bị xóa/riêng tư, chính sách tự động phát của trình duyệt và chính sách của YouTube.
- Dữ liệu thời tiết trực tiếp không được tích hợp. Các hạt hiệu ứng giống thời tiết chỉ mang tính chất trang trí.
