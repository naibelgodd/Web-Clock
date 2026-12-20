# Relax Clock — Không gian đồng hồ và thư giãn

Relax Clock là website tĩnh, ưu tiên lưu dữ liệu ngay trên thiết bị, có thể triển khai miễn phí bằng GitHub Pages. Không cần máy chủ riêng, tài khoản trực tuyến hoặc API key trả phí.

## Tính năng

- **Đồng hồ:** 10 kiểu hiển thị; tùy chỉnh màu, cỡ chữ, font, độ đậm, khoảng cách, ngày tháng, 12/24 giờ và múi giờ.
- **Toàn màn hình:** nút toàn màn hình chỉ giữ lại đồng hồ và ngày tháng; nhấn `Esc` hoặc nút `×` để thoát.
- **Phong cảnh:** 8 hình nền SVG gốc, tải ảnh riêng, điều chỉnh độ sáng, tương phản, bão hòa, độ mờ và hiệu ứng nền.
- **Âm thanh thư giãn:** 18 lớp âm thanh tổng hợp bằng Web Audio API; có thể phối nhiều lớp, chỉnh âm lượng riêng và lưu bản phối. Âm thanh đã được hạ mức nền, lọc bớt dải cao gắt, làm dịu tiếng giọt nước và bỏ hiệu ứng lách tách sắc ở lò sưởi.
- **YouTube:** thêm video hoặc playlist bằng đường dẫn/mã, phát/tạm dừng, trước/sau, danh sách bài đang phát, trộn bài và ba chế độ lặp: tắt, lặp cả danh sách, lặp một bài.
- **Công cụ thời gian:** đếm ngược, nhiều bộ đếm, bấm giờ, Pomodoro, báo thức, âm báo và báo lại.
- **Cài đặt:** giao diện tiếng Việt, hồ sơ khách/tên hiển thị, tự lưu, xuất/nhập JSON, quản lý hình nền và font tải lên.
- **Responsive:** bố cục cho máy tính, máy tính bảng và điện thoại.

## Chạy thử trên máy tính

Không nên mở trực tiếp `index.html` bằng cách nhấp đúp vì trình duyệt có thể hạn chế JavaScript module và bộ nhớ. Hãy chạy một máy chủ tĩnh tại thư mục dự án:

```bash
python -m http.server 8000
```

Mở `http://localhost:8000` trong trình duyệt.

## Đưa website lên GitHub Pages

1. Tạo repository GitHub mới, ví dụ `relax-clock`.
2. Giải nén gói ZIP rồi tải **toàn bộ nội dung bên trong thư mục `relax-clock`** lên thư mục gốc của repository. `index.html` phải nằm ngay ở thư mục gốc.
3. Giữ nguyên các thư mục `assets`, `backgrounds`, `css`, `js`, `tests` và file `.nojekyll`.
4. Trong repository, mở **Settings → Pages**.
5. Ở **Build and deployment**, chọn **Deploy from a branch**.
6. Chọn nhánh `main`, thư mục `/ (root)`, rồi nhấn **Save**.
7. Chờ GitHub Pages triển khai xong và mở đường dẫn có dạng `https://TEN-GITHUB.github.io/relax-clock/`.
8. Khi cập nhật website, upload file mới, ghi đè file cũ rồi **Commit changes**. GitHub Pages sẽ tự triển khai lại.

## Cấu trúc dự án

```text
relax-clock/
├── .nojekyll
├── index.html
├── README.md
├── HANDOFF-REPORT.md
├── LICENSE
├── package.json
├── assets/
├── backgrounds/
├── css/
├── js/
└── tests/
```

## Kiểm tra mã nguồn

Cần Node.js 18 trở lên. Chạy tại thư mục dự án:

```bash
npm run check
npm test
```

Các kiểm tra hiện có xác nhận cú pháp JavaScript, định dạng giờ, bộ đếm theo timestamp, báo thức, Pomodoro, phân tích đường dẫn YouTube và hiển thị hàng đợi video đã lưu. YouTube phát thật và âm thanh cần được kiểm tra trên trình duyệt có kết nối mạng/thiết bị âm thanh.

## Lưu ý về danh sách YouTube

YouTube IFrame Player API cung cấp danh sách ID video; thông tin tên bài đầy đủ của mọi mục không phải lúc nào cũng được cung cấp cùng lúc. Vì vậy hàng đợi có thể hiển thị tên bài hiện tại và mã video cho các mục còn lại. Khi YouTube không cho phép nhúng, video riêng tư, bị xóa hoặc bị giới hạn khu vực, website sẽ hiển thị lỗi từ trình phát.

## Giới hạn kỹ thuật

- **Âm thanh thư giãn:** các lớp âm thanh hiện được tổng hợp bằng Web Audio, không phải toàn bộ là bản ghi âm thực địa. Bản sửa này giảm độ gắt và âm lượng mặc định; cảm nhận âm thanh còn phụ thuộc tai nghe/loa và thiết bị. Trình duyệt cần một thao tác của người dùng trước khi phát.
- **Báo thức:** chỉ được kiểm tra khi trang còn mở. Trình duyệt có thể giảm hoạt động nền; website không thể bảo đảm báo thức khi đóng tab, thoát trình duyệt hoặc thiết bị ngủ.
- **Hồ sơ:** tên và tùy chỉnh chỉ lưu trong trình duyệt hiện tại, không phải tài khoản trực tuyến và không tự đồng bộ giữa thiết bị.
- **YouTube:** cần kết nối Internet. Tự động phát, quảng cáo, quyền nhúng và khả năng phát do YouTube/trình duyệt quyết định.
- **Tệp tải lên:** hình nền/font nằm trong IndexedDB của trình duyệt; hạn mức lưu trữ khác nhau theo thiết bị. Hãy xuất bản sao lưu trước khi xóa dữ liệu trình duyệt.
- **Thời tiết:** các hạt mưa/tuyết là hiệu ứng trang trí, không phải dữ liệu dự báo trực tiếp.

## Quyền riêng tư

Không có hệ thống đăng nhập, máy chủ tài khoản, phân tích truy cập hoặc pixel theo dõi. Hồ sơ và cài đặt được lưu trong trình duyệt. Khi dùng YouTube hoặc Google Fonts, trình duyệt sẽ kết nối tới dịch vụ tương ứng.

## Giấy phép

Mã nguồn và tranh phong cảnh SVG gốc được cung cấp theo MIT License. Tên thương hiệu và dịch vụ bên thứ ba thuộc về chủ sở hữu tương ứng.
