# Relax Clock

Một không gian đồng hồ và thư giãn ưu tiên lưu trữ cục bộ (local-first) dành cho trình duyệt máy tính và thiết bị di động. Dự án này là trang tĩnh và có thể được lưu trữ trực tiếp trên **GitHub Pages**; nó không cần máy chủ, tài khoản cơ sở dữ liệu hay khóa API trả phí.

## Các tính năng đi kèm

- Mười kiểu hiển thị đồng hồ: kỹ thuật số (digital), đồng hồ kim (analog), LED, lật số (flip), tối giản (minimal), hiện đại (modern), cổ điển (classic), dạng chữ (words), đắm chìm (immersive) và kính mờ (glass).
- Định dạng 12/24 giờ, hiển thị giây, bật/tắt thứ/tháng/năm, ngôn ngữ địa phương (locale), múi giờ, định dạng ngày, màu sắc, kích thước, độ mờ, độ đậm chữ, khoảng cách chữ, đổ bóng, tùy chọn tải lên phông chữ và lời chào cá nhân.
- Tám cảnh quan SVG gốc cùng hình nền tải lên từ thiết bị, các tùy chỉnh độ sáng/độ tương phản/độ bão hòa/độ mờ/lớp phủ, danh sách yêu thích, chọn ngẫu nhiên, chuyển đổi cảnh ngày/đêm, hiệu ứng thị sai (parallax) và tùy chọn các hạt hiệu ứng thời tiết.
- Mười tám lớp âm thanh môi trường tạo bằng thuật toán thông qua Web Audio API. Các lớp âm thanh có thể được trộn và điều khiển riêng lẻ; các bản phối có thể được lưu thành cài đặt sẵn (preset).
- Phát video và danh sách phát YouTube thông qua YouTube IFrame Player API chính thức. Trình phát hỗ trợ liên kết video/danh sách phát, các nút điều khiển phát, âm lượng, chuyển bài trước/sau (khi khả dụng) và thông báo lỗi phát lại.
- Nhiều bộ đếm ngược, đồng hồ bấm giờ có tính vòng (laps), các phiên Pomodoro có thể tùy chỉnh, báo thức một lần và theo ngày trong tuần, báo lại (snooze) và chuông tổng hợp.
- Hồ sơ khách/tên cục bộ, tự động lưu cài đặt, tải tệp lên IndexedDB, sao lưu/khôi phục JSON và xóa dữ liệu cục bộ.
- Bố cục tương thích (responsive) trên máy tính, máy tính bảng và điện thoại di động.

## Chạy cục bộ

Sử dụng máy chủ tĩnh cục bộ thay vì mở trực tiếp tệp `index.html`, vì các mô-đun JavaScript và bộ nhớ trình duyệt hoạt động ổn định hơn qua giao thức HTTP.

```bash
cd relax-clock
python -m http.server 8000
```

Mở `http://localhost:8000` trên trình duyệt của bạn. Bạn cũng có thể sử dụng tiện ích mở rộng VS Code Live Server.

## Triển khai lên GitHub Pages

1. Tạo một kho lưu trữ (repository) GitHub mới, ví dụ `relax-clock`.
2. Tải toàn bộ nội dung của thư mục này lên thư mục gốc của kho lưu trữ. Giữ nguyên vị trí hiện tại của các thư mục `backgrounds`, `assets`, `css` và `js`.
3. Mở **Settings → Pages** trong kho lưu trữ.
4. Tại mục **Build and deployment**, chọn **Deploy from a branch**.
5. Chọn nhánh xuất bản của bạn (thường là `main`) và thư mục `/ (root)`, sau đó lưu lại.
6. Chờ GitHub Pages xuất bản trang web. Địa chỉ thường có dạng `https://YOUR-USERNAME.github.io/REPOSITORY-NAME/`.
7. Sau những lần chỉnh sửa tiếp theo, hãy commit và push các tệp đã cập nhật. GitHub Pages sẽ tự động xuất bản phiên bản mới.

Trang web sử dụng đường dẫn tương đối cho tài nguyên và mô-đun, do đó nó được thiết kế để hoạt động từ một đường dẫn con của kho lưu trữ như `/relax-clock/`, chứ không chỉ từ tên miền gốc. Giữ tệp `.nojekyll` ở thư mục gốc của kho lưu trữ.

### Ví dụ lệnh Git

```bash
git init
git add .
git commit -m "Add Relax Clock website"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/relax-clock.git
git push -u origin main
```

## Cấu trúc dự án

```text
relax-clock/
├── .nojekyll
├── index.html
├── README.md
├── LICENSE
├── package.json
├── assets/
│   └── favicon.svg
├── backgrounds/
│   ├── forest.svg
│   ├── mountain.svg
│   ├── ocean.svg
│   ├── sunset.svg
│   ├── starry.svg
│   ├── rain.svg
│   ├── field.svg
│   └── mist.svg
├── css/
│   └── styles.css
├── js/
│   ├── app.js
│   ├── audio.js
│   ├── backgrounds.js
│   ├── clock.js
│   ├── storage.js
│   ├── timers.js
│   └── youtube.js
└── tests/
    └── core.test.js
```

## Kiểm tra

Node.js 18 trở lên có thể chạy các bước kiểm tra mã nguồn và kiểm thử đơn vị (unit test):

```bash
npm run check
npm test
```

Các bài kiểm tra bao gồm cú pháp JavaScript, bộ đếm thời gian cốt lõi, định dạng đồng hồ và hành vi phân tích liên kết YouTube. Trang web cũng yêu cầu kiểm thử thủ công trên trình duyệt đối với đầu ra âm thanh, tải lên IndexedDB và phát YouTube vì những tính năng này phụ thuộc vào quyền của trình duyệt, hỗ trợ của thiết bị và tình trạng kết nối mạng.

## Các giới hạn thực tế

- **Hồ sơ chỉ lưu cục bộ.** Tên/ảnh đại diện được lưu trong trình duyệt hiện tại. Không có danh tính trực tuyến, mật khẩu, khôi phục tài khoản hay đồng bộ hóa giữa các thiết bị.
- **Báo thức yêu cầu trang phải luôn mở.** Các trình duyệt sẽ hạn chế hoạt động của các tab chạy nền và có thể đưa thiết bị vào chế độ ngủ. Relax Clock không thể phát chuông báo thức một cách đáng tin cậy sau khi tab bị đóng, trình duyệt thoát hoặc thiết bị ngủ. Thông báo là tùy chọn và phụ thuộc vào quyền của trình duyệt.
- **Các lớp âm thanh môi trường được tổng hợp bằng thuật toán.** Các lớp âm thanh mưa, nước, gió, chim, côn trùng, lửa và tiếng ồn là các kết cấu âm thanh Web Audio tạo theo quy trình, không phải bản ghi âm thực địa. Trình duyệt của bạn phải hỗ trợ Web Audio và nhận được thao tác tương tác từ người dùng trước khi âm thanh bắt đầu phát.
- **YouTube cần có kết nối internet.** Một số video/danh sách phát ở chế độ riêng tư, đã bị xóa, bị giới hạn khu vực hoặc không cho phép nhúng. Tự động phát, quảng cáo và khả năng phát lại do YouTube và trình duyệt kiểm soát. Dự án này không trích xuất âm thanh hay vượt qua các giới hạn.
- **Tệp tùy chỉnh sử dụng bộ nhớ trình duyệt.** Hình nền tải lên bị giới hạn ở mức 12 MB và phông chữ tải lên giới hạn ở mức 8 MB. Hạn mức IndexedDB khác nhau tùy theo trình duyệt và thiết bị. Hãy xuất bản sao lưu JSON trước khi xóa dữ liệu trang web hoặc chuyển sang trình duyệt khác.
- **Thông tin thời tiết không được hiển thị.** Giao diện chỉ bao gồm các hạt hiệu ứng thời tiết trang trí tùy chọn, không có dữ liệu dự báo trực tiếp. Không có nhà cung cấp thời tiết hay khóa API nào được cấu hình.
- **Kết nối bên ngoài.** Google Fonts có thể được yêu cầu để tải phông chữ Manrope/DM Mono, và API trình phát chính thức của YouTube được tải để phát nhạc. Các phông chữ dự phòng của hệ thống và toàn bộ cảnh SVG cục bộ vẫn khả dụng nếu Google Fonts không tải được; việc phát YouTube đương nhiên cần dịch vụ của YouTube.
- **Thay đổi múi giờ.** Đồng hồ chính sử dụng trình triển khai `Intl.DateTimeFormat` của trình duyệt và múi giờ IANA đã chọn. Lịch báo thức sử dụng múi giờ cục bộ của thiết bị.

## Quyền riêng tư

Không bao gồm công cụ phân tích, pixel theo dõi, dịch vụ đăng nhập hay cơ sở dữ liệu từ xa nào. Cài đặt và dữ liệu hồ sơ vẫn nằm trong bộ nhớ trình duyệt trừ khi người dùng xuất bản sao lưu. YouTube và Google Fonts là các dịch vụ của bên thứ ba khi được sử dụng.

## Giấy phép

Mã nguồn dự án và các hình minh họa cảnh quan SVG gốc được cung cấp theo Giấy phép MIT. Tên thương hiệu và dịch vụ của bên thứ ba vẫn thuộc quyền sở hữu của các chủ sở hữu tương ứng.
