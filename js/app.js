import { StorageManager, DEFAULT_SETTINGS, formatBytes } from './storage.js';
import { ClockEngine } from './clock.js';
import { AudioManager, SOUND_LIBRARY } from './audio.js';
import { BackgroundManager, BACKGROUNDS } from './backgrounds.js';
import { TimerEngine, formatDuration } from './timers.js';
import { YouTubeManager } from './youtube.js';

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const makeId = prefix => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
const escapeHTML = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));

const VI_TRANSLATIONS = {
  'Guest':'Khách','Stopwatch':'Bấm giờ','Pomodoro':'Pomodoro','Reduce motion':'Giảm chuyển động','Slow':'Chậm','Balanced':'Cân bằng','Fast':'Nhanh','twelve':'mười hai','YouTube playlist':'Danh sách phát YouTube','YouTube video':'Video YouTube','Playlist':'Danh sách phát','VIDEO':'VIDEO','RELAX CLOCK':'RELAX CLOCK','Stop sound':'Tắt âm thanh','ALL SOUNDS':'TẤT CẢ ÂM THANH','ALL PLAYLISTS':'TẤT CẢ DANH SÁCH PHÁT',
  'YOUR PERSONAL SPACE':'KHÔNG GIAN RIÊNG CỦA BẠN','SLOW DOWN · BREATHE · BEGIN AGAIN':'CHẬM LẠI · HÍT THỞ · BẮT ĐẦU LẠI',
  'Make room':'Dành chỗ','for a moment.':'cho một khoảnh khắc.','TIME TO BREATHE':'SỐNG CHẬM MỘT NHỊP','WORKSPACE':'KHÔNG GIAN LÀM VIỆC',
  'Home':'Trang chủ','Clock':'Đồng hồ','Sounds':'Âm thanh','Music':'Nhạc','Timer':'Bộ đếm giờ','Settings':'Cài đặt',
  'LOCAL TIME':'GIỜ ĐỊA PHƯƠNG','Local profile':'Hồ sơ trên thiết bị','YOUR SPACE':'KHÔNG GIAN CỦA BẠN','LIVE LOCAL TIME':'GIỜ THỰC TẠI',
  'LOCAL TIMEZONE':'MÚI GIỜ THIẾT BỊ','DEVICE LOCAL TIME':'GIỜ THEO THIẾT BỊ','A quiet moment, Guest.':'Một khoảnh khắc bình yên.','A LITTLE SPACE FOR YOURSELF':'MỘT GÓC NHỎ DÀNH CHO BẠN',
  'Customize clock':'Tùy chỉnh đồng hồ','ATMOSPHERE':'KHÔNG GIAN ÂM THANH','Set the mood':'Chọn không gian thư giãn','Layer sounds that help you slow down and settle in.':'Phối các âm thanh dịu nhẹ để thư giãn và tập trung.',
  'Rain':'Mưa','Forest':'Rừng','Ocean':'Đại dương','Fire':'Lửa','No sounds playing':'Chưa phát âm thanh','Open soundscape':'Mở thư viện âm thanh',
  'FOCUS SESSION':'PHIÊN TẬP TRUNG','Find your flow':'Tìm nhịp tập trung','READY WHEN YOU ARE':'SẴN SÀNG KHI BẠN MUỐN','Start focus':'Bắt đầu tập trung',
  '25 min focus · 5 min rest':'25 phút tập trung · 5 phút nghỉ','MAKE IT YOURS':'TÙY CHỈNH THEO Ý BẠN','Clock studio':'Phòng tùy chỉnh đồng hồ',
  'Shape the way time appears in your space.':'Tùy chỉnh cách thời gian xuất hiện trong không gian của bạn.','Reset clock style':'Đặt lại kiểu đồng hồ',
  'LIVE PREVIEW':'XEM TRƯỚC TRỰC TIẾP','SYNCED':'ĐÃ ĐỒNG BỘ','Changes appear instantly and are saved automatically.':'Thay đổi được áp dụng ngay và tự động lưu.',
  'Style':'Kiểu dáng','Display':'Hiển thị','Typography':'Chữ viết','Effects':'Hiệu ứng','Clock style':'Kiểu đồng hồ','Digital':'Kỹ thuật số','Analog':'Đồng hồ kim',
  'LED':'Đèn LED','Flip':'Lật số','Minimal':'Tối giản','Modern':'Hiện đại','Classic':'Cổ điển','In words':'Bằng chữ','Immersive':'Toàn màn hình','Glass':'Kính trong suốt',
  'Clock color':'Màu đồng hồ','Opacity':'Độ trong suốt','Size':'Kích thước','Weight':'Độ đậm','Light':'Mảnh','Regular':'Thông thường','Medium':'Vừa','Semibold':'Bán đậm','Bold':'Đậm',
  'Time format':'Định dạng giờ','24 hour':'24 giờ','12 hour':'12 giờ','Timezone':'Múi giờ','Device local':'Theo thiết bị','Ho Chi Minh':'Thành phố Hồ Chí Minh','Tokyo':'Tokyo','Seoul':'Seoul','Singapore':'Singapore','London':'Luân Đôn','Paris':'Paris','New York':'New York','Los Angeles':'Los Angeles','UTC':'UTC',
  'Language':'Ngôn ngữ','English':'Tiếng Anh','日本語':'Tiếng Nhật','Français':'Tiếng Pháp','Deutsch':'Tiếng Đức','Show seconds':'Hiện giây','Display the seconds counter':'Hiển thị bộ đếm giây','Show date':'Hiện ngày','Display date beneath the time':'Hiển thị ngày bên dưới giờ',
  'Show weekday':'Hiện thứ','Include the day of the week':'Hiển thị thứ trong tuần','Show month':'Hiện tháng','Include the month in the date':'Hiển thị tháng','Show year':'Hiện năm','Include the year in the date':'Hiển thị năm',
  'Show AM / PM':'Hiện SA / CH','Only applies to 12-hour format':'Chỉ áp dụng cho định dạng 12 giờ','Date format':'Định dạng ngày','Sunday, December 20, 2026':'Chủ Nhật, ngày 20 tháng 12 năm 2026','20/12/2026':'20/12/2026','12/20/2026':'12/20/2026','20 December 2026':'20 tháng 12 năm 2026','Chủ Nhật, ngày 20 tháng 12 năm 2026':'Chủ Nhật, ngày 20 tháng 12 năm 2026','Sun · 20 Dec':'CN · 20 Th12',
  'Time separator':'Dấu phân cách giờ','Colon · 12:48':'Hai chấm · 12:48','Dot · 12.48':'Dấu chấm · 12.48','Space · 12 48':'Khoảng trắng · 12 48','Dash · 12-48':'Dấu gạch · 12-48','Clock position':'Vị trí đồng hồ','Centered':'Ở giữa','Upper area':'Phía trên','Lower area':'Phía dưới',
  'Font family':'Họ phông chữ','Manrope · Modern':'Manrope · Hiện đại','Georgia · Serif':'Georgia · Có chân','System Mono':'Đơn cách hệ thống','Arial · Sans':'Arial · Không chân','Courier · Retro':'Courier · Cổ điển','Times · Classic':'Times · Truyền thống','Uploaded font':'Phông đã tải lên','Letter spacing':'Khoảng cách ký tự','Text shadow':'Bóng chữ','Upload your font':'Tải phông chữ của bạn','TTF, OTF or WOFF2 · stored locally':'TTF, OTF hoặc WOFF2 · lưu trên thiết bị','Choose file':'Chọn tệp','Personal message':'Lời nhắn riêng','Take a breath. You are right where you need to be.':'Hít thở thật sâu. Bạn đang ở đúng nơi mình cần.',
  'Minute transition':'Hiệu ứng khi sang phút mới','A subtle glow when the minute changes':'Ánh sáng nhẹ khi phút thay đổi','Hourly chime':'Chuông báo mỗi giờ','Soft tone on the hour':'Âm báo nhẹ vào đầu mỗi giờ','Motion effects':'Hiệu ứng chuyển động','Gentle transitions and micro-animations':'Chuyển cảnh và chuyển động nhỏ dịu nhẹ','Reduced motion':'Giảm chuyển động','Respect a calmer, low-motion display':'Giảm hiệu ứng chuyển động trên giao diện','Effect intensity':'Cường độ hiệu ứng','Transition duration':'Thời lượng chuyển cảnh','Quick · 180 ms':'Nhanh · 180 ms','Balanced · 350 ms':'Cân bằng · 350 ms','Slow · 600 ms':'Chậm · 600 ms','Dreamy · 1 second':'Thư thái · 1 giây',
  'BUILD YOUR SOUNDscape':'TẠO KHÔNG GIAN ÂM THANH','Ambient sounds':'Âm thanh thư giãn','Mix gentle layers for work, rest, or simply being here.':'Phối các lớp âm thanh dịu nhẹ để làm việc, nghỉ ngơi hoặc thư giãn.','MASTER VOLUME':'ÂM LƯỢNG TỔNG',
  'All sounds':'Tất cả','Nature':'Thiên nhiên','Weather':'Thời tiết','Noise':'Tiếng nền','Ambience':'Không gian','Stop all sounds':'Tắt tất cả âm thanh','YOUR MIXES':'BẢN PHỐI CỦA BẠN','Saved soundscapes':'Bản phối đã lưu','＋ Save current mix':'＋ Lưu bản phối hiện tại','Your favorite mixes will appear here.':'Các bản phối yêu thích sẽ xuất hiện tại đây.',
  'LISTEN YOUR WAY':'NGHE THEO CÁCH CỦA BẠN','Music room':'Không gian âm nhạc','Play YouTube videos and playlists without leaving your quiet space.':'Phát video và danh sách YouTube ngay trong không gian thư giãn của bạn.','YOUTUBE PLAYER':'TRÌNH PHÁT YOUTUBE','NOW PLAYING':'ĐANG PHÁT','PLAYER READY':'SẴN SÀNG PHÁT',
  'Your listening space':'Không gian nghe nhạc của bạn','Choose a playlist or paste a YouTube link to begin.':'Chọn danh sách phát hoặc dán liên kết YouTube để bắt đầu.','Nothing playing':'Chưa có nội dung đang phát','Your music stays in this space.':'Âm nhạc sẽ phát ngay tại đây.','YouTube controls':'Điều khiển YouTube','COLLECTION':'THƯ VIỆN','Your playlists':'Danh sách phát của bạn','YouTube playlist or video URL':'Liên kết danh sách phát hoặc video YouTube','Paste a YouTube link…':'Dán liên kết YouTube…','Add':'Thêm','Supports playlist URLs, playlist IDs and video links. Videos must allow embedding.':'Hỗ trợ liên kết danh sách phát, mã danh sách và liên kết video. Video phải cho phép nhúng.',
  'No playlists yet':'Chưa có danh sách phát','Add a YouTube playlist to start listening.':'Thêm một danh sách YouTube để bắt đầu nghe.','Hide player':'Ẩn trình phát','Show player':'Hiện trình phát','Trộn bài':'Trộn bài','Repeat':'Lặp lại','Shuffle':'Trộn ngẫu nhiên',
  'MAKE TIME INTENTIONAL':'SỬ DỤNG THỜI GIAN CÓ CHỦ ĐÍCH','Time tools':'Công cụ thời gian','Give your minutes a purpose, then let them go.':'Chủ động dành thời gian cho điều bạn muốn làm.','COUNTDOWN':'ĐẾM NGƯỢC','Start timer':'Bắt đầu đếm','Timer running':'Đang đếm','Resume timer':'Tiếp tục đếm','Pause':'Tạm dừng','READY TO BEGIN':'SẴN SÀNG BẮT ĐẦU','SET YOUR TIME':'ĐẶT THỜI LƯỢNG','Create a timer':'Tạo bộ đếm giờ','HOURS':'GIỜ','MINUTES':'PHÚT','SECONDS':'GIÂY',
  'Completion sound':'Âm báo khi kết thúc','Soft Bell':'Chuông nhẹ','Double Bell':'Chuông đôi','Digital Beep':'Tiếng bíp điện tử','Soft Chime':'Chuông ngân dịu','Wooden Tap':'Tiếng gõ gỗ','Gentle Ding':'Tiếng ding nhẹ','Classic Clock':'Đồng hồ cổ điển','Triple Beep':'Ba tiếng bíp','Soft Piano':'Đàn piano nhẹ','Notification Tone':'Âm báo thông tin','Once':'Một lần','Twice':'Hai lần','Three times':'Ba lần','Until stopped':'Đến khi tắt','▶ Preview':'▶ Nghe thử','Active timers':'Bộ đếm đang chạy','No active timers.':'Chưa có bộ đếm nào.','STOPWATCH':'BẤM GIỜ','Start':'Bắt đầu','Resume':'Tiếp tục','Lap':'Vòng','Your laps will appear here.':'Các vòng thời gian sẽ hiển thị tại đây.','DEEP WORK, GENTLE REST':'TẬP TRUNG SÂU, NGHỈ NGƠI NHẸ NHÀNG','FOCUS TIME':'THỜI GIAN TẬP TRUNG','LONG BREAK':'NGHỈ DÀI','SHORT BREAK':'NGHỈ NGẮN','Session running':'Phiên đang chạy','Reset':'Đặt lại','SESSION':'PHIÊN','MINUTES':'PHÚT','YOUR RHYTHM':'NHỊP ĐỘ CỦA BẠN','Session settings':'Cài đặt phiên','Focus duration':'Thời lượng tập trung','Short break':'Nghỉ ngắn','Long break':'Nghỉ dài','Sessions before long break':'Số phiên trước khi nghỉ dài','min':'phút','sessions':'phiên','Auto-start breaks':'Tự động bắt đầu giờ nghỉ','Start the next break automatically':'Tự động bắt đầu giờ nghỉ tiếp theo',
  'BE THERE ON TIME':'ĐÚNG GIỜ MỖI KHI','Create an alarm':'Tạo báo thức','Alarm time':'Giờ báo thức','Label':'Tên báo thức','Wake up gently':'Thức dậy nhẹ nhàng','One-time date (optional)':'Ngày cụ thể (không bắt buộc)','Alarm sound':'Âm thanh báo thức','Snooze':'Báo lại sau','5 minutes':'5 phút','10 minutes':'10 phút','15 minutes':'15 phút','Off':'Tắt','Ring pattern':'Kiểu lặp chuông','Repeat until stopped':'Lặp đến khi tắt','Play once':'Phát một lần','Three rounds':'Ba lượt','＋ Save alarm':'＋ Lưu báo thức','YOUR SCHEDULE':'LỊCH CỦA BẠN','Alarms':'Báo thức','No alarms set':'Chưa có báo thức','Your reminders will live here.':'Các lời nhắc của bạn sẽ hiển thị tại đây.',
  'PREFERENCES & PERSONAL SPACE':'TÙY CHỈNH KHÔNG GIAN CÁ NHÂN','Every detail, arranged around the way you like to live.':'Tùy chỉnh từng chi tiết theo sở thích của bạn.','Reset all settings':'Đặt lại toàn bộ cài đặt','Appearance':'Giao diện','Fonts':'Phông chữ','Background':'Hình nền','Animations':'Hiệu ứng','Alarm':'Báo thức','Profile':'Hồ sơ','Storage':'Bộ nhớ','About':'Giới thiệu','LOOK & FEEL':'GIAO DIỆN VÀ CẢM NHẬN','Set the overall feeling of your space.':'Chọn phong cách tổng thể cho không gian.','Midnight':'Đêm sâu','Deep and calm':'Trầm và yên tĩnh','Daylight':'Ban ngày','Soft and clear':'Sáng dịu và rõ ràng','Warm dusk':'Hoàng hôn ấm','Golden and gentle':'Ấm áp và nhẹ nhàng','Interface scale':'Tỷ lệ giao diện','Accent color':'Màu nhấn','Use translucent panels':'Dùng bảng trong suốt','Glass-style surfaces and blur':'Bề mặt kính và hiệu ứng làm mờ',
  'TIME & DATE':'THỜI GIAN VÀ NGÀY THÁNG','Clock defaults':'Mặc định đồng hồ','Fine-tune the clock or open Clock Studio for more controls.':'Tinh chỉnh đồng hồ hoặc mở phòng tùy chỉnh để có thêm lựa chọn.','Open Clock Studio ↗':'Mở phòng đồng hồ ↗','Greeting text':'Lời chào','A quiet moment, {{name}}.':'Một khoảnh khắc bình yên, {{name}}.','Default timezone':'Múi giờ mặc định','TYPOGRAPHY':'KIỂU CHỮ','Fonts library':'Thư viện phông chữ','Upload a local font and use it in Clock Studio. Files remain on this device.':'Tải phông chữ lên để dùng trong phòng đồng hồ. Tệp được lưu trên thiết bị.','Add a font file':'Thêm tệp phông chữ','Browse files':'Chọn tệp','No custom fonts uploaded.':'Chưa có phông chữ tùy chỉnh.',
  'YOUR SCENERY':'PHONG CẢNH CỦA BẠN','Background library':'Thư viện hình nền','Choose an original illustrated landscape or add your own photo.':'Chọn phong cảnh minh họa hoặc tải ảnh của riêng bạn.','Brightness':'Độ sáng','Contrast':'Độ tương phản','Saturation':'Độ bão hòa','Blur':'Độ mờ','Dark overlay':'Lớp phủ tối','Motion speed':'Tốc độ chuyển động','Very slow':'Rất chậm','Gentle':'Nhẹ nhàng','Parallax movement':'Hiệu ứng chiều sâu','Subtle depth on pointer movement':'Tạo chiều sâu nhẹ khi di chuyển con trỏ','Weather particles':'Hiệu ứng thời tiết','Rain, snow or drifting light':'Mưa, tuyết hoặc hạt sáng trôi','Auto day / night scene':'Tự đổi cảnh ngày / đêm','Use separate scenes by local time':'Dùng cảnh riêng theo giờ địa phương','Night scene':'Cảnh ban đêm','Starry night':'Đêm đầy sao','Mountain dusk':'Núi lúc chạng vạng','Pine forest':'Rừng thông','Upload your background':'Tải hình nền của bạn','JPG, PNG, WebP, SVG · stored locally':'JPG, PNG, WebP, SVG · lưu trên thiết bị','Choose image':'Chọn ảnh','Random scene':'Cảnh ngẫu nhiên','Show favorites':'Hiện mục yêu thích','Show all scenes':'Hiện tất cả phong cảnh','No favorites yet. Tap the heart on a scene to save one.':'Chưa có mục yêu thích. Nhấn hình trái tim để lưu phong cảnh.','No uploaded backgrounds yet.':'Chưa có hình nền tải lên.',
  'MOTION DESIGN':'THIẾT KẾ CHUYỂN ĐỘNG','Keep movement calm and intentional.':'Giữ chuyển động nhẹ nhàng và có chủ đích.','Enable animations':'Bật hiệu ứng chuyển động','Transitions, glows and ambient motion':'Chuyển cảnh, ánh sáng và chuyển động nền','Minimize movement across the website':'Giảm chuyển động trên toàn website','Animation speed':'Tốc độ hiệu ứng','AUDIO PREFERENCES':'TÙY CHỌN ÂM THANH','Manage the ambient audio engine and default levels.':'Quản lý âm thanh thư giãn và mức âm lượng mặc định.','Master volume':'Âm lượng tổng','Remember active soundscape':'Ghi nhớ bản phối đang phát','Restore your last mix after reload (muted until interaction)':'Khôi phục bản phối sau khi tải lại (chỉ phát sau thao tác của bạn)','YOUTUBE':'YOUTUBE','Music preferences':'Tùy chọn âm nhạc','YouTube playback is controlled by the official iframe player.':'Âm nhạc YouTube được điều khiển bằng trình phát nhúng chính thức.','Default YouTube volume':'Âm lượng YouTube mặc định','Show compact player':'Hiện trình phát thu gọn','Keep the player controls available on the Music page':'Giữ điều khiển trình phát trong trang Âm nhạc','Open Music Room ↗':'Mở không gian âm nhạc ↗',
  'TIME MANAGEMENT':'QUẢN LÝ THỜI GIAN','Timer defaults':'Mặc định bộ đếm giờ','Choose how countdowns and focus sessions behave.':'Chọn cách bộ đếm ngược và phiên tập trung hoạt động.','Default completion sound':'Âm báo kết thúc mặc định','Keep screen awake':'Giữ màn hình luôn bật','Request a Wake Lock while a timer runs (when supported)':'Yêu cầu giữ màn hình sáng khi bộ đếm chạy (nếu được hỗ trợ)','Open Time Tools ↗':'Mở công cụ thời gian ↗','REMINDERS':'NHẮC NHỞ','Alarm settings':'Cài đặt báo thức','Alarm volume':'Âm lượng báo thức','Show desktop notifications':'Hiện thông báo trên máy tính','Ask permission to show notifications when supported':'Xin quyền hiển thị thông báo nếu trình duyệt hỗ trợ','Enable notifications':'Bật thông báo',
  'WHO IS HERE?':'AI ĐANG Ở ĐÂY?','Local profile':'Hồ sơ trên thiết bị','This profile belongs to this browser only. It is not an online account.':'Hồ sơ chỉ thuộc trình duyệt này, không phải tài khoản trực tuyến.','Saved on this device':'Được lưu trên thiết bị này','Display name':'Tên hiển thị','Your name':'Tên của bạn','Avatar':'Ảnh đại diện','Initial letter':'Chữ cái đầu','Leaf':'Lá cây','Moon':'Mặt trăng','Cloud':'Đám mây','Wave':'Sóng biển','Planet':'Hành tinh','Butterfly':'Bướm','Sun':'Mặt trời','Save profile':'Lưu hồ sơ','Switch to Guest':'Chuyển sang Khách','Show welcome screen again':'Xem lại màn hình chào mừng',
  'YOUR DEVICE':'THIẾT BỊ CỦA BẠN','Storage & backup':'Lưu trữ và sao lưu','Back up your preferences and locally uploaded assets, or clear this browser\'s Relax Clock data.':'Sao lưu cài đặt và tệp đã tải lên, hoặc xóa dữ liệu Relax Clock trong trình duyệt này.','LOCAL STORAGE':'BỘ NHỚ CỤC BỘ','Checking…':'Đang kiểm tra…','Export backup (.json)':'Xuất bản sao lưu (.json)','Import backup':'Nhập bản sao lưu','Delete all local data':'Xóa toàn bộ dữ liệu cục bộ','Deleting local data clears your profile, settings, playlists, custom backgrounds and fonts from this browser. Export a backup first if you need to keep them.':'Xóa dữ liệu cục bộ sẽ xóa hồ sơ, cài đặt, danh sách phát, hình nền và phông chữ tùy chỉnh trong trình duyệt. Hãy xuất bản sao lưu trước nếu bạn muốn giữ lại.',
  'A QUIET LITTLE PROJECT':'MỘT DỰ ÁN NHỎ BÌNH YÊN','About Relax Clock':'Giới thiệu Relax Clock','Relax Clock is a static, local-first clock and relaxation space designed to run on GitHub Pages without a paid backend.':'Relax Clock là không gian xem giờ và thư giãn chạy trực tiếp trên GitHub Pages, không cần máy chủ trả phí.','Platform':'Nền tảng','Static web · GitHub Pages':'Website tĩnh · GitHub Pages','Storage':'Lưu trữ','LocalStorage + IndexedDB':'LocalStorage + IndexedDB','Audio':'Âm thanh','Web Audio API':'Web Audio API','Music':'Âm nhạc','YouTube IFrame Player API':'YouTube IFrame Player API','Privacy':'Quyền riêng tư','No account · No backend':'Không tài khoản · Không máy chủ','Made for quieter moments.':'Dành cho những khoảnh khắc bình yên.',"YouTube playback uses the official embedded player and follows YouTube's availability, embedding, autoplay and advertising rules. Some playlists or videos may not be embeddable.":'YouTube sử dụng trình phát nhúng chính thức và tuân theo quy định về khả năng phát, nhúng, tự động phát và quảng cáo. Một số video hoặc danh sách phát có thể không cho phép nhúng.','No favorites yet. Tap the heart on a scene to save one.':'Chưa có mục yêu thích. Nhấn biểu tượng trái tim trên phong cảnh để lưu.','All ambient sounds stopped.':'Đã tắt tất cả âm thanh thư giãn.','Choose a TTF, OTF, WOFF or WOFF2 font.':'Hãy chọn phông chữ TTF, OTF, WOFF hoặc WOFF2.','Font files must be smaller than 8 MB.':'Tệp phông chữ phải nhỏ hơn 8 MB.','Custom font added to your local library.':'Đã thêm phông chữ vào thư viện trên thiết bị.','Could not save the font.':'Không thể lưu phông chữ.','Background added to your local library.':'Đã thêm hình nền vào thư viện trên thiết bị.','Could not upload background.':'Không thể tải hình nền lên.','Soundscape saved.':'Đã lưu bản phối âm thanh.','Turn on at least one sound before saving a mix.':'Hãy bật ít nhất một âm thanh trước khi lưu bản phối.','Alarm saved. Keep Relax Clock open for it to be checked.':'Đã lưu báo thức. Hãy giữ Relax Clock mở để kiểm tra báo thức.','Choose an alarm time.':'Hãy chọn giờ báo thức.','Choose a future date and time.':'Hãy chọn ngày và giờ trong tương lai.','Enter a timer duration greater than zero.':'Hãy nhập thời lượng lớn hơn 0.','This browser does not support desktop notifications.':'Trình duyệt này không hỗ trợ thông báo trên máy tính.','Desktop notifications enabled.':'Đã bật thông báo trên máy tính.','Notification permission was not granted.':'Bạn chưa cấp quyền gửi thông báo.','Local profile saved.':'Đã lưu hồ sơ trên thiết bị.','You are now using the Guest profile.':'Bạn đang sử dụng hồ sơ Khách.','Backup exported. Keep it somewhere safe.':'Đã xuất bản sao lưu. Hãy lưu ở nơi an toàn.','Could not export backup.':'Không thể xuất bản sao lưu.','Backup imported. Reloading your space…':'Đã nhập bản sao lưu. Đang tải lại giao diện…','The backup file is invalid.':'Tệp sao lưu không hợp lệ.','Clock style restored to defaults.':'Đã khôi phục kiểu đồng hồ mặc định.','All ambient sounds stopped.':'Đã tắt tất cả âm thanh thư giãn.','Font removed from this device.':'Đã xóa phông chữ khỏi thiết bị.','Background removed.':'Đã xóa hình nền.','Playing':'Đang phát','PLAYLIST':'DANH SÁCH PHÁT','Single video':'Một video','Only this browser':'Chỉ trình duyệt này','estimated locally':'ước tính trong thiết bị' ,'YOUR TIME · YOUR SPACE':'THỜI GIAN CỦA BẠN · KHÔNG GIAN CỦA BẠN','TIME TO CHECK IN':'ĐÃ ĐẾN GIỜ','Timer complete':'Bộ đếm đã kết thúc','Your time is up.':'Đã hết thời gian.','Stop sound':'Tắt chuông','Snooze 5 min':'Báo lại sau 5 phút',
  'ALL SOUNDS':'TẤT CẢ ÂM THANH','PLAYLIST':'DANH SÁCH PHÁT','VIDEO':'VIDEO','NOW PLAYING':'ĐANG PHÁT','PLAYBACK ERROR':'LỖI PHÁT','LOADING':'ĐANG TẢI','BUFFERING':'ĐANG ĐỆM','PAUSED':'ĐÃ TẠM DỪNG','READY TO PLAY':'SẴN SÀNG PHÁT','No favorites yet.':'Chưa có mục yêu thích.','No uploaded backgrounds yet.':'Chưa có hình nền tải lên.','Done':'Hoàn tất','Paused':'Đã tạm dừng','Counting down':'Đang đếm ngược','Time complete':'Đã hết giờ','Lap':'Vòng','Once':'Một lần','Snoozed':'Đã báo lại','Sun':'CN','Mon':'T2','Tue':'T3','Wed':'T4','Thu':'T5','Fri':'T6','Sat':'T7',
  'Almost everything will work again if you unplug it for a few minutes, including you.':'Hầu hết mọi thứ sẽ hoạt động trở lại nếu bạn tạm ngắt kết nối vài phút, kể cả chính bạn.',
  'Ambient layers use procedural Web Audio synthesis. Your browser must be unlocked by a user gesture before audio can start.':'Âm thanh thư giãn được tổng hợp trực tiếp bằng Web Audio. Bạn cần chạm hoặc nhấn một lần để cho phép trình duyệt phát âm thanh.',
  'Alarms are checked while this page is open. Browser and device power-saving can delay them.':'Báo thức được kiểm tra khi trang này đang mở. Chế độ tiết kiệm pin hoặc trình duyệt có thể làm báo thức trễ.',
  "Back up your preferences and locally uploaded assets, or clear this browser's Relax Clock data.":'Sao lưu cài đặt và tệp đã tải lên, hoặc xóa dữ liệu Relax Clock trong trình duyệt này.',
  'YouTube is a trademark of Google LLC. This project is not affiliated with or endorsed by YouTube. Ambient sound layers are synthesized in-browser; original SVG landscape artwork is included in this project.':'YouTube là nhãn hiệu của Google LLC. Dự án này không liên kết hoặc được YouTube chứng thực. Âm thanh thư giãn được tổng hợp trong trình duyệt; phong cảnh SVG gốc được cung cấp kèm dự án.',
  '🌿 Leaf':'🌿 Lá cây','🌙 Moon':'🌙 Mặt trăng','☁️ Cloud':'☁️ Đám mây','🌊 Wave':'🌊 Sóng biển','🪐 Planet':'🪐 Hành tinh','🦋 Butterfly':'🦋 Bươm bướm','☀️ Sun':'☀️ Mặt trời','All':'Cả danh sách','relax':'thư giãn','relax.':'thư giãn.','COUNTDOWN':'ĐẾM NGƯỢC','Midnight':'Nửa đêm','Deep and calm':'Trầm và yên tĩnh','Daylight':'Ánh sáng ban ngày','Soft and clear':'Dịu nhẹ và trong trẻo','Warm dusk':'Hoàng hôn ấm áp','Golden and gentle':'Ấm áp và nhẹ nhàng','Interface scale':'Tỷ lệ giao diện','Accent color':'Màu nhấn','Use translucent panels':'Sử dụng bảng điều khiển trong suốt','Glass-style surfaces and blur':'Hiệu ứng kính mờ và làm nhòe','Keep screen awake':'Giữ màn hình luôn sáng','Request a Wake Lock while a timer runs (when supported)':'Yêu cầu giữ màn hình sáng khi bộ đếm chạy (nếu được hỗ trợ)','Show welcome screen again':'Hiện lại màn hình chào mừng','Initial letter':'Chữ cái đầu tiên','Display name':'Tên hiển thị','Avatar':'Ảnh đại diện','Save profile':'Lưu hồ sơ','Switch to Guest':'Chuyển sang chế độ Khách','No custom fonts uploaded.':'Chưa có phông chữ tùy chỉnh nào.','No uploaded backgrounds yet.':'Chưa có hình nền nào được tải lên.','Off':'Tắt','Auto':'Tự động','One-time date (optional)':'Ngày cụ thể (không bắt buộc)','Alarm time':'Giờ báo thức','Label':'Tên báo thức','Ring pattern':'Kiểu chuông','Repeat until stopped':'Lặp lại đến khi tắt','Play once':'Phát một lần','Three rounds':'Ba lượt','5 minutes':'5 phút','10 minutes':'10 phút','15 minutes':'15 phút','No alarms set':'Chưa có báo thức nào','Your reminders will live here.':'Các lời nhắc của bạn sẽ hiển thị tại đây.','Active timers':'Bộ đếm đang chạy','No active timers.':'Chưa có bộ đếm nào đang chạy.','Completion sound':'Âm báo khi kết thúc','Until stopped':'Đến khi tắt','Your laps will appear here.':'Các vòng thời gian sẽ hiển thị tại đây.','Create an alarm':'Tạo báo thức','Create a timer':'Tạo bộ đếm giờ','Start focus':'Bắt đầu tập trung','Session settings':'Cài đặt phiên','Focus duration':'Thời lượng tập trung','Short break':'Nghỉ ngắn','Long break':'Nghỉ dài','Sessions before long break':'Số phiên trước khi nghỉ dài','Auto-start breaks':'Tự động bắt đầu giờ nghỉ','Start the next break automatically':'Tự động bắt đầu giờ nghỉ tiếp theo','Default timezone':'Múi giờ mặc định','Greeting text':'Lời chào','Device local':'Theo thiết bị','System Mono':'Phông đơn cách hệ thống','Uploaded font':'Phông chữ đã tải lên','Text shadow':'Bóng chữ','Personal message':'Lời nhắn riêng','Minute transition':'Hiệu ứng khi sang phút mới','A subtle glow when the minute changes':'Ánh sáng nhẹ khi phút thay đổi','Hourly chime':'Chuông báo mỗi giờ','Soft tone on the hour':'Âm báo nhẹ vào đầu mỗi giờ','Motion effects':'Hiệu ứng chuyển động','Gentle transitions and micro-animations':'Chuyển cảnh và hiệu ứng nhỏ nhẹ nhàng','Respect a calmer, low-motion display':'Giảm chuyển động để giao diện dịu mắt hơn','Effect intensity':'Cường độ hiệu ứng','Transition duration':'Thời lượng chuyển cảnh','All sounds':'Tất cả âm thanh','Nature':'Thiên nhiên','Weather':'Thời tiết','Noise':'Tiếng nền','Ambience':'Không gian','Stop all sounds':'Tắt tất cả âm thanh','Saved soundscapes':'Bản phối đã lưu','Your favorite mixes will appear here.':'Các bản phối yêu thích của bạn sẽ hiển thị tại đây.','YouTube playlist or video URL':'Đường dẫn danh sách phát hoặc video YouTube','Supports playlist URLs, playlist IDs and video links. Videos must allow embedding.':'Hỗ trợ đường dẫn danh sách phát, mã danh sách phát và video. Video phải cho phép nhúng.','No playlists yet':'Chưa có danh sách phát nào','Add a YouTube playlist to start listening.':'Thêm danh sách phát YouTube để bắt đầu nghe.','Your music stays in this space.':'Âm nhạc sẽ phát ngay trong không gian này.','Nothing playing':'Chưa có nội dung đang phát','Your listening space':'Không gian nghe nhạc của bạn','Play YouTube videos and playlists without leaving your quiet space.':'Nghe video và danh sách phát YouTube ngay trong không gian thư giãn.','Repeat':'Lặp lại','Once':'Một lần','Twice':'Hai lần','Three times':'Ba lần','Soft Bell':'Chuông nhẹ','Double Bell':'Chuông đôi','Digital Beep':'Tiếng bíp điện tử','Soft Chime':'Chuông ngân dịu','Wooden Tap':'Tiếng gõ gỗ','Gentle Ding':'Tiếng ding nhẹ','Classic Clock':'Đồng hồ cổ điển','Triple Beep':'Ba tiếng bíp','Soft Piano':'Piano nhẹ','Notification Tone':'Âm báo thông tin','A quiet moment, Guest.':'Một khoảnh khắc bình yên, Khách.','Take a breath. You are right where you need to be.':'Hít thở thật sâu. Bạn đang ở đúng nơi mình cần.','Set the mood':'Chọn không gian thư giãn','Find your flow':'Tìm nhịp tập trung','Clock studio':'Phòng tùy chỉnh đồng hồ','Shape the way time appears in your space.':'Tùy chỉnh cách thời gian hiển thị trong không gian của bạn.','Reset clock style':'Đặt lại kiểu đồng hồ','Every detail, arranged around the way you like to live.':'Mọi chi tiết đều được sắp xếp theo sở thích của bạn.','Set the overall feeling of your space.':'Tùy chỉnh cảm nhận chung của không gian.','Keep movement calm and intentional.':'Giữ chuyển động nhẹ nhàng và có chủ đích.','Manage the ambient audio engine and default levels.':'Quản lý âm thanh thư giãn và mức âm lượng mặc định.','Choose how countdowns and focus sessions behave.':'Thiết lập cách bộ đếm và phiên tập trung hoạt động.','This profile belongs to this browser only. It is not an online account.':'Hồ sơ này chỉ lưu trên trình duyệt hiện tại, không phải tài khoản trực tuyến.','Saved on this device':'Đã lưu trên thiết bị này','Deleting local data clears your profile, settings, playlists, custom backgrounds and fonts from this browser. Export a backup first if you need to keep them.':'Xóa dữ liệu cục bộ sẽ xóa hồ sơ, cài đặt, danh sách phát, hình nền và phông chữ tùy chỉnh khỏi trình duyệt. Hãy xuất bản sao lưu trước nếu bạn muốn giữ lại.','Focus session complete':'Hoàn thành phiên tập trung','Break complete':'Đã hết giờ nghỉ','Session complete':'Đã hoàn thành phiên','Your break is over. Ready when you are.':'Đã hết giờ nghỉ. Sẵn sàng quay lại chưa?','Back to focus.':'Quay lại tập trung.','Break time. Breathe easy.':'Đến giờ nghỉ. Hãy hít thở thật nhẹ nhàng.','FOCUS IN PROGRESS':'ĐANG TẬP TRUNG','BREAK IN PROGRESS':'ĐANG NGHỈ','No active timers.':'Chưa có bộ đếm nào đang chạy.','No alarms set':'Chưa có báo thức nào','Your reminders will live here.':'Các lời nhắc của bạn sẽ hiển thị tại đây.','Alarm deleted.':'Đã xóa báo thức.','Timer deleted.':'Đã xóa bộ đếm.','Alarm':'Báo thức','Snooze':'Báo lại','Stopwatch':'Bấm giờ','Now playing':'Đang phát','YouTube':'YouTube','Search':'Tìm kiếm','Cancel':'Hủy','Save':'Lưu','Delete':'Xóa','Close':'Đóng','Open':'Mở','Off':'Tắt','On':'Bật','Default':'Mặc định','Auto':'Tự động','General':'Chung','Appearance':'Giao diện','Background':'Hình nền','Animations':'Hiệu ứng chuyển động','Fonts':'Phông chữ','Sounds':'Âm thanh','Profile':'Hồ sơ','About':'Giới thiệu','Export':'Xuất','Import':'Nhập','Reset all':'Đặt lại tất cả','html':'html','TIME COMPLETE':'ĐÃ HẾT GIỜ','COUNTING DOWN':'ĐANG ĐẾM NGƯỢC','PAUSED':'ĐÃ TẠM DỪNG','You can snooze this reminder.':'Bạn có thể báo lại lời nhắc này.','Time for your reminder.':'Đã đến giờ thực hiện lời nhắc.','Upload a font first in Clock Studio or Settings.':'Hãy tải phông chữ trong phòng đồng hồ hoặc phần Cài đặt trước.','The font was saved, but this browser could not load it.':'Phông chữ đã được lưu nhưng trình duyệt này không thể tải phông chữ.','Could not add this YouTube link.':'Không thể thêm liên kết YouTube này.','FONT':'PHÔNG CHỮ','IMAGE':'HÌNH ẢNH','No sounds playing':'Chưa có âm thanh nào đang phát','Your last sound mix is remembered. Tap a sound to resume it.':'Bản phối âm thanh trước đó đã được ghi nhớ. Hãy nhấn vào một âm thanh để phát lại.','Relax Clock could not initialize: ':'Không thể khởi tạo Relax Clock: '
};

function translateVietnameseText(value) {
  let result = String(value);
  if (Object.prototype.hasOwnProperty.call(VI_TRANSLATIONS, result)) return VI_TRANSLATIONS[result];
  const patterns = [
    [/^Playing (.+)\.$/i, 'Đang phát bản phối "$1".'],
    [/^Welcome(?:, (.+))?\. Take your time\.$/i, 'Chào mừng$1. Hãy tận hưởng khoảng thời gian thư giãn.'],
    [/^Session (\d+) is complete\. Give yourself a gentle break\.$/i, 'Phiên thứ $1 đã hoàn thành. Hãy dành thời gian nghỉ ngơi.'],
    [/^Lap (\d+)$/i, 'Vòng $1'],
    [/^Bài (\d+)$/i, 'Bài $1'],
    [/^Alarm deleted\.$/i, 'Đã xóa báo thức.'],
    [/^(.+) has finished\.$/i, '$1 đã kết thúc.'],
    [/^Alarm (.+)$/i, 'Báo thức $1'],
    [/^Alarm snoozed for (\d+) minutes?\.$/i, 'Đã báo lại sau $1 phút.'],
    [/^Snooze (\d+) min$/i, 'Báo lại sau $1 phút'],
    [/^(\d+) sound layers? playing$/i, 'Đang phát $1 lớp âm thanh'],
    [/^SESSION (\d+) · (\d+) MINUTES$/i, 'PHIÊN $1 · $2 PHÚT'],
    [/^(\d+) min focus · (\d+) min rest$/i, '$1 phút tập trung · $2 phút nghỉ'],
    [/^It is (\d{2}:\d{2})\. (.+)$/i, 'Bây giờ là $1. $2'],
    [/^(.+) has finished\. Take a moment to reset\.$/i, '$1 đã kết thúc. Hãy dành chút thời gian nghỉ ngơi.']
  ];
  for (const [pattern, replacement] of patterns) {
    if (pattern.test(result)) return result.replace(pattern, replacement);
  }
  for (const [source, translated] of Object.entries(VI_TRANSLATIONS).sort((a, b) => b[0].length - a[0].length)) {
    if (source.length >= 9 && result.includes(source)) result = result.replaceAll(source, translated);
  }
  return result;
}

function applyVietnameseInterface() {
  const translateTree = root => {
    if (root.nodeType === Node.TEXT_NODE) {
      const next = translateVietnameseText(root.nodeValue); if (next !== root.nodeValue) root.nodeValue = next;
      return;
    }
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) {
      const node = walker.currentNode;
      if (!['SCRIPT', 'STYLE', 'NOSCRIPT'].includes(node.parentElement?.tagName)) nodes.push(node);
    }
    nodes.forEach(node => { const next = translateVietnameseText(node.nodeValue); if (next !== node.nodeValue) node.nodeValue = next; });
    if (root.nodeType === Node.ELEMENT_NODE) {
      for (const attr of ['placeholder', 'title', 'aria-label']) {
        if (root.hasAttribute?.(attr)) {
          const value = root.getAttribute(attr); const translated = translateVietnameseText(value);
          if (translated !== value) root.setAttribute(attr, translated);
        }
      }
    }
    if (root.querySelectorAll) root.querySelectorAll('[placeholder],[title],[aria-label]').forEach(element => {
      for (const attr of ['placeholder', 'title', 'aria-label']) if (element.hasAttribute(attr)) {
        const value = element.getAttribute(attr); const translated = translateVietnameseText(value);
        if (translated !== value) element.setAttribute(attr, translated);
      }
    });
  };
  document.documentElement.lang = 'vi';
  document.title = 'Relax Clock — Không gian thư giãn';
  translateTree(document.body);
  const observer = new MutationObserver(records => records.forEach(record => {
    if (record.type === 'characterData') {
      const node = record.target; const translated = translateVietnameseText(node.nodeValue);
      if (translated !== node.nodeValue) node.nodeValue = translated;
    } else {
      record.addedNodes?.forEach(node => { if (node.nodeType === Node.ELEMENT_NODE || node.nodeType === Node.TEXT_NODE) translateTree(node); });
      if (record.type === 'attributes') translateTree(record.target);
    }
  }));
  observer.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['placeholder', 'title', 'aria-label'] });
  window.__relaxVietnameseObserver = observer;
}

const storage = new StorageManager();
await storage.init();
let settings = storage.loadSettings();
let profile = storage.loadProfile();
let favoriteOnly = false;
let mainTimerId = null;
let activeAlert = null;
let selectedAlarmDays = [];
let wakeLock = null;
let youtubeProgressTimer = null;
let uploadedFontUrl = null;

const toast = (message, type = 'success') => {
  const region = $('#toastRegion');
  if (!region) return;
  const item = document.createElement('div');
  item.className = `toast ${type === 'error' ? 'error' : ''}`;
  item.textContent = message;
  region.append(item);
  setTimeout(() => item.remove(), 3400);
};

const persist = () => {
  const success = storage.saveSettings(settings);
  if (!success) toast('Không thể lưu cài đặt. Bộ nhớ trình duyệt có thể đã đầy.', 'error');
};

function avatarText() {
  if (profile.avatar && profile.avatar !== 'initial') return profile.avatar;
  return (profile.name || 'Guest').trim().charAt(0).toUpperCase() || 'G';
}

function updateProfileUI() {
  const name = profile.name || 'Guest';
  const avatar = avatarText();
  ['sidebarProfileName', 'topProfileName', 'settingsProfileName'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.textContent = name;
  });
  ['profileAvatar', 'topAvatar', 'settingsAvatar'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.textContent = avatar;
  });
  const input = $('#profileNameInput');
  if (input) input.value = name === 'Guest' ? '' : name;
  const avatarSelect = $('#profileAvatarSelect');
  if (avatarSelect) avatarSelect.value = profile.avatar || 'initial';
  const welcomeName = $('#welcomeName');
  if (welcomeName && name !== 'Guest') welcomeName.value = name;
}

function completeWelcome(name) {
  const trimmed = String(name || '').trim().slice(0, 32);
  profile.name = trimmed || 'Guest';
  profile.avatar = profile.avatar || 'initial';
  profile.welcomeSeen = true;
  storage.saveProfile(profile);
  $('#welcomeOverlay').hidden = true;
  updateProfileUI();
  clockEngine.setSettings();
  toast(`Welcome${profile.name !== 'Guest' ? `, ${profile.name}` : ''}. Take your time.`);
}

function showWelcome(force = false) {
  if (!profile.welcomeSeen || force) {
    $('#welcomeOverlay').hidden = false;
    setTimeout(() => $('#welcomeName')?.focus(), 120);
  }
}

function showPage(name) {
  const valid = ['home', 'clock', 'sounds', 'music', 'timer', 'settings'];
  const page = valid.includes(name) ? name : 'home';
  $$('.page').forEach(element => element.classList.toggle('active', element.id === `page-${page}`));
  $$('[data-nav]').forEach(element => element.classList.toggle('active', element.dataset.nav === page));
  const title = document.getElementById('currentPageTitle');
  if (title) title.textContent = ({ home: 'Trang chủ', clock: 'Đồng hồ', sounds: 'Âm thanh', music: 'Âm nhạc', timer: 'Công cụ thời gian', settings: 'Cài đặt' })[page];
  $('#sidebar')?.classList.remove('mobile-open');
  if (page === 'clock') clockEngine.setSettings();
  if (page === 'sounds') renderSoundCards();
  if (page === 'settings') updateStorageEstimate();
  window.location.hash = page;
}

function openClockFullscreen() {
  const overlay = $('#clockFullscreen');
  if (!overlay) return;
  overlay.hidden = false;
  document.body.classList.add('clock-is-fullscreen');
  clockEngine?.tick();
  const request = overlay.requestFullscreen?.();
  if (request?.catch) request.catch(() => {});
  $('#toggleFullscreen')?.setAttribute('aria-pressed', 'true');
}

function closeClockFullscreen() {
  const overlay = $('#clockFullscreen');
  if (document.fullscreenElement === overlay) document.exitFullscreen?.().catch?.(() => {});
  if (overlay) overlay.hidden = true;
  document.body.classList.remove('clock-is-fullscreen');
  $('#toggleFullscreen')?.setAttribute('aria-pressed', 'false');
}

function showSettingsTab(name) {
  $$('[data-settings-tab]').forEach(button => button.classList.toggle('active', button.dataset.settingsTab === name));
  $$('[data-settings-pane]').forEach(pane => pane.classList.toggle('active', pane.dataset.settingsPane === name));
  if (name === 'background') renderBackgroundGallery();
  if (name === 'fonts') renderFontLibrary();
  if (name === 'profile') updateProfileUI();
  if (name === 'storage') updateStorageEstimate();
}

function setTheme(theme) {
  settings.theme = ['dark', 'light', 'warm'].includes(theme) ? theme : 'dark';
  document.body.classList.remove('theme-light', 'theme-warm');
  if (settings.theme === 'light') document.body.classList.add('theme-light');
  if (settings.theme === 'warm') document.body.classList.add('theme-warm');
  document.documentElement.style.colorScheme = settings.theme === 'light' ? 'light' : 'dark';
  $$('[data-theme]').forEach(button => button.classList.toggle('active', button.dataset.theme === settings.theme));
  persist();
}

function applyGlobalAppearance() {
  setTheme(settings.theme);
  document.documentElement.style.setProperty('--ui-scale', String((settings.uiScale || 100) / 100));
  document.documentElement.style.setProperty('--accent', settings.accentColor || '#b7c8bb');
  document.documentElement.style.setProperty('--anim-speed', $('#settingAnimationSpeed')?.value || '1');
  document.body.classList.toggle('no-glass', !settings.glassEnabled);
  const glassToggle = $('#glassEnabled');
  if (glassToggle) glassToggle.checked = settings.glassEnabled !== false;
  const scale = $('#uiScale'); if (scale) scale.value = settings.uiScale || 100;
  const scaleOutput = $('#uiScaleValue'); if (scaleOutput) scaleOutput.textContent = `${settings.uiScale || 100}%`;
  const accent = $('#accentColor'); if (accent) accent.value = settings.accentColor || '#b7c8bb';
  if (settings.clock.reducedMotion) document.body.classList.add('reduced-motion');
  else document.body.classList.remove('reduced-motion');
}

function setOutput(id, value) {
  const output = document.getElementById(`${id}Value`);
  if (output) output.textContent = value;
}

function syncClockControls() {
  const c = settings.clock;
  const setVal = (id, value) => { const el = document.getElementById(id); if (el) el.value = value; };
  const setChecked = (id, value) => { const el = document.getElementById(id); if (el) el.checked = Boolean(value); };
  setVal('clockColor', c.color); setVal('clockOpacity', c.opacity); setVal('clockSize', c.size); setVal('clockWeight', c.weight);
  setVal('timezoneSelect', c.timezone); setVal('clockLocale', c.locale); setVal('datePattern', c.datePattern); setVal('separator', c.separator);
  setChecked('showSeconds', c.showSeconds); setChecked('showDate', c.showDate); setChecked('showWeekday', c.showWeekday); setChecked('showMonth', c.showMonth); setChecked('showYear', c.showYear); setChecked('showAmPm', c.showAmPm);
  setVal('clockFont', c.font); setVal('clockPosition', c.position || 'center'); setVal('letterSpacing', c.letterSpacing); setVal('shadowStrength', c.shadowStrength); setVal('customMessage', c.message);
  setChecked('minuteEffect', c.minuteEffect); setChecked('hourChime', c.hourChime); setChecked('motionEnabled', c.motionEnabled); setChecked('reducedMotion', c.reducedMotion);
  setVal('effectIntensity', c.effectIntensity); setVal('effectDuration', c.effectDuration);
  $$('[data-clock-style]').forEach(button => button.classList.toggle('selected', button.dataset.clockStyle === c.style));
  $$('#timeFormat button').forEach(button => button.classList.toggle('selected', Number(button.dataset.value) === Number(c.timeFormat)));
  setOutput('clockOpacity', `${c.opacity}%`); setOutput('clockSize', `${c.size}%`); setOutput('letterSpacing', c.letterSpacing); setOutput('shadowStrength', `${c.shadowStrength}%`); setOutput('effectIntensity', `${c.effectIntensity}%`);
}

function applyClockSetting(id, value) {
  const map = {
    clockColor: ['color', value], clockOpacity: ['opacity', Number(value)], clockSize: ['size', Number(value)],
    clockWeight: ['weight', Number(value)], timezoneSelect: ['timezone', value], clockLocale: ['locale', value],
    datePattern: ['datePattern', value], separator: ['separator', value], showSeconds: ['showSeconds', Boolean(value)],
    showDate: ['showDate', Boolean(value)], showWeekday: ['showWeekday', Boolean(value)], showMonth: ['showMonth', Boolean(value)], showYear: ['showYear', Boolean(value)],
    showAmPm: ['showAmPm', Boolean(value)], clockFont: ['font', value], letterSpacing: ['letterSpacing', Number(value)],
    shadowStrength: ['shadowStrength', Number(value)], customMessage: ['message', value], clockPosition: ['position', value], minuteEffect: ['minuteEffect', Boolean(value)],
    hourChime: ['hourChime', Boolean(value)], motionEnabled: ['motionEnabled', Boolean(value)], reducedMotion: ['reducedMotion', Boolean(value)],
    effectIntensity: ['effectIntensity', Number(value)], effectDuration: ['effectDuration', Number(value)]
  };
  if (!map[id]) return;
  settings.clock[map[id][0]] = map[id][1];
  if (id === 'reducedMotion') document.body.classList.toggle('reduced-motion', Boolean(value));
  if (id === 'clockFont' && value === 'custom' && !uploadedFontUrl) toast('Upload a font first in Clock Studio or Settings.', 'error');
  setOutput(id, id === 'clockOpacity' || id === 'clockSize' || id === 'shadowStrength' || id === 'effectIntensity' ? `${value}%` : value);
  persist(); clockEngine.setSettings();
}

function initClockControls() {
  syncClockControls();
  $$('[data-clock-style]').forEach(button => button.addEventListener('click', () => {
    settings.clock.style = button.dataset.clockStyle;
    $$('[data-clock-style]').forEach(item => item.classList.toggle('selected', item === button));
    persist(); clockEngine.setSettings();
  }));
  $$('.control-tab').forEach(button => button.addEventListener('click', () => {
    $$('.control-tab').forEach(item => item.classList.toggle('active', item === button));
    $$('.control-section').forEach(section => section.classList.toggle('active', section.dataset.clockSection === button.dataset.clockTab));
  }));
  $$('#timeFormat button').forEach(button => button.addEventListener('click', () => {
    settings.clock.timeFormat = Number(button.dataset.value);
    $$('#timeFormat button').forEach(item => item.classList.toggle('selected', item === button));
    persist(); clockEngine.setSettings();
  }));
  const ids = ['clockColor','clockOpacity','clockSize','clockWeight','timezoneSelect','clockLocale','datePattern','separator','showSeconds','showDate','showWeekday','showMonth','showYear','showAmPm','clockFont','clockPosition','letterSpacing','shadowStrength','customMessage','minuteEffect','hourChime','motionEnabled','reducedMotion','effectIntensity','effectDuration'];
  ids.forEach(id => {
    const el = document.getElementById(id); if (!el) return;
    const event = el.type === 'range' || el.type === 'color' || el.type === 'text' ? 'input' : 'change';
    el.addEventListener(event, () => applyClockSetting(id, el.type === 'checkbox' ? el.checked : el.value));
  });
  $('#clockReset')?.addEventListener('click', () => {
    settings.clock = structuredClone(DEFAULT_SETTINGS.clock); syncClockControls(); persist(); clockEngine.setSettings(); toast('Clock style restored to defaults.');
  });
  $('#fontUpload')?.addEventListener('change', event => handleFontUpload(event.target.files?.[0]));
  $('#fontUploadSettings')?.addEventListener('change', event => handleFontUpload(event.target.files?.[0]));
}

async function handleFontUpload(file) {
  if (!file) return;
  const extension = file.name.split('.').pop().toLowerCase();
  if (!['ttf','otf','woff','woff2'].includes(extension)) { toast('Choose a TTF, OTF, WOFF or WOFF2 font.', 'error'); return; }
  if (file.size > 8 * 1024 * 1024) { toast('Font files must be smaller than 8 MB.', 'error'); return; }
  try {
    const id = makeId('font');
    await storage.putAsset({ id, type: 'font', name: file.name, mime: file.type || 'font/woff2', blob: file });
    const asset = await storage.getAsset(id);
    await loadCustomFont(asset);
    settings.clock.font = 'custom'; $('#clockFont').value = 'custom';
    persist(); clockEngine.setSettings(); renderFontLibrary(); toast('Custom font added to your local library.');
  } catch (error) { toast(error.message || 'Could not save the font.', 'error'); }
  finally { $('#fontUpload').value = ''; $('#fontUploadSettings').value = ''; }
}

async function loadCustomFont(asset) {
  if (!asset?.blob) return;
  if (uploadedFontUrl) URL.revokeObjectURL(uploadedFontUrl);
  uploadedFontUrl = URL.createObjectURL(asset.blob);
  try {
    const face = new FontFace('RelaxUploadedFont', `url(${uploadedFontUrl})`);
    await face.load(); document.fonts.add(face);
  } catch (error) { console.warn('Uploaded font could not be decoded.', error); toast('The font was saved, but this browser could not load it.', 'error'); }
}

async function loadSavedFonts() {
  const fonts = await storage.getAssets('font');
  if (fonts.length) await loadCustomFont(fonts[fonts.length - 1]);
  renderFontLibrary();
}

async function renderFontLibrary() {
  const list = $('#fontLibraryList');
  if (!list) return;
  const fonts = await storage.getAssets('font');
  if (!fonts.length) { list.innerHTML = '<p class="empty-note">No custom fonts uploaded.</p>'; return; }
  list.innerHTML = fonts.map(font => `<div class="asset-row"><span>${escapeHTML(font.name)}</span><small>FONT</small><button type="button" data-delete-font="${escapeHTML(font.id)}" aria-label="Xóa font">×</button></div>`).join('');
  $$('[data-delete-font]', list).forEach(button => button.addEventListener('click', async () => {
    await storage.deleteAsset(button.dataset.deleteFont); renderFontLibrary();
    if (settings.clock.font === 'custom') { settings.clock.font = 'Manrope'; $('#clockFont').value = 'Manrope'; persist(); clockEngine.setSettings(); }
    toast('Font removed from this device.');
  }));
}

function initBackgroundControls() {
  const b = settings.background;
  const controls = { backgroundBrightness: 'brightness', backgroundContrast: 'contrast', backgroundSaturation: 'saturation', backgroundBlur: 'blur', backgroundOverlay: 'overlay', backgroundMotion: 'motion', parallaxEnabled: 'parallax', weatherEnabled: 'weather', autoBackground: 'auto', nightBackground: 'nightId' };
  for (const [id, key] of Object.entries(controls)) {
    const el = document.getElementById(id); if (!el) continue;
    el.value = b[key]; if (el.type === 'checkbox') el.checked = Boolean(b[key]);
    el.addEventListener(el.type === 'range' ? 'input' : 'change', () => {
      b[key] = el.type === 'checkbox' ? el.checked : el.type === 'range' ? Number(el.value) : el.value;
      const suffix = id === 'backgroundBlur' ? 'px' : '%';
      setOutput(id, `${el.value}${suffix}`);
      backgroundManager.apply(b, profile.name); persist();
    });
    const suffix = id === 'backgroundBlur' ? 'px' : id === 'backgroundMotion' ? '' : '%';
    setOutput(id, `${el.value}${suffix}`);
  }
  $('#randomBackground')?.addEventListener('click', () => {
    const ids = BACKGROUNDS.map(item => item.id).filter(id => id !== settings.background.id);
    settings.background.id = ids[Math.floor(Math.random() * ids.length)] || 'forest';
    backgroundManager.apply(settings.background, profile.name); renderBackgroundGallery(); persist();
  });
  $('#favoriteBackgrounds')?.addEventListener('click', () => {
    favoriteOnly = !favoriteOnly;
    $('#favoriteBackgrounds').textContent = favoriteOnly ? 'Show all scenes' : 'Show favorites';
    renderBackgroundGallery();
  });
  $('#backgroundUpload')?.addEventListener('change', async event => {
    const file = event.target.files?.[0]; if (!file) return;
    try {
      const saved = await backgroundManager.saveUpload(file);
      settings.background.id = saved.id; persist(); backgroundManager.apply(settings.background, profile.name);
      renderBackgroundGallery(); renderBackgroundLibrary(); toast('Background added to your local library.');
    } catch (error) { toast(error.message || 'Could not upload background.', 'error'); }
    event.target.value = '';
  });
  renderBackgroundGallery(); renderBackgroundLibrary();
}

async function renderBackgroundGallery() {
  const gallery = $('#backgroundGallery'); if (!gallery) return;
  const uploads = await storage.getAssets('background');
  const all = [...BACKGROUNDS, ...uploads.map(item => ({ id: item.id, name: item.name, category: 'Your uploads' }))];
  const favorites = settings.background.favorites || [];
  const visible = favoriteOnly ? all.filter(item => favorites.includes(item.id)) : all;
  gallery.innerHTML = visible.map(item => {
    const source = backgroundManager.getSource(item.id);
    const selected = settings.background.id === item.id ? 'selected' : '';
    const isFav = favorites.includes(item.id);
    return `<button type="button" class="background-card ${selected}" data-background="${escapeHTML(item.id)}" aria-label="Chọn nền ${escapeHTML(item.name)}"><img src="${source}" alt="" loading="lazy"><span>${escapeHTML(item.name)}</span><span class="favorite-mark" data-favorite="${escapeHTML(item.id)}" role="button" tabindex="0" aria-label="Yêu thích ${escapeHTML(item.name)}">${isFav ? '♥' : '♡'}</span></button>`;
  }).join('') || '<p class="empty-note">No favorites yet. Tap the heart on a scene to save one.</p>';
  $$('[data-background]', gallery).forEach(button => button.addEventListener('click', event => {
    if (event.target.closest('[data-favorite]')) return;
    settings.background.id = button.dataset.background;
    backgroundManager.apply(settings.background, profile.name); renderBackgroundGallery(); persist();
  }));
  $$('[data-favorite]', gallery).forEach(button => {
    const toggle = event => {
      event.stopPropagation();
      const id = button.dataset.favorite; const favs = new Set(settings.background.favorites || []);
      favs.has(id) ? favs.delete(id) : favs.add(id);
      settings.background.favorites = [...favs]; persist(); renderBackgroundGallery();
    };
    button.addEventListener('click', toggle);
    button.addEventListener('keydown', event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); toggle(event); } });
  });
}

async function renderBackgroundLibrary() {
  const list = $('#backgroundLibraryList'); if (!list) return;
  const assets = await storage.getAssets('background');
  if (!assets.length) { list.innerHTML = '<p class="empty-note">No uploaded backgrounds yet.</p>'; return; }
  list.innerHTML = assets.map(asset => `<div class="asset-row"><span>${escapeHTML(asset.name)}</span><small>IMAGE</small><button type="button" data-delete-background="${escapeHTML(asset.id)}" aria-label="Xóa ảnh">×</button></div>`).join('');
  $$('[data-delete-background]', list).forEach(button => button.addEventListener('click', async () => {
    const id = button.dataset.deleteBackground; await backgroundManager.removeUpload(id);
    if (settings.background.id === id) settings.background.id = 'forest';
    settings.background.favorites = (settings.background.favorites || []).filter(fav => fav !== id);
    persist(); backgroundManager.apply(settings.background, profile.name); renderBackgroundGallery(); renderBackgroundLibrary(); toast('Background removed.');
  }));
}

function renderSoundCards(filter = 'all') {
  const grid = $('#soundGrid'); if (!grid) return;
  const active = new Set(audioManager.getActive());
  const sounds = SOUND_LIBRARY.filter(sound => filter === 'all' || sound.category === filter);
  grid.innerHTML = sounds.map(sound => {
    const volume = Number(settings.audio.lastMix?.[sound.id] ?? 65);
    const playing = active.has(sound.id);
    return `<article class="sound-card ${playing ? 'playing' : ''}" data-sound-card="${sound.id}"><div class="sound-card-top"><span class="sound-icon">${sound.icon}</span><button class="sound-toggle" type="button" data-toggle-sound="${sound.id}" aria-label="${playing ? 'Tắt' : 'Bật'} ${escapeHTML(sound.name)}">${playing ? 'Ⅱ' : '▶'}</button></div><h3>${escapeHTML(sound.name)}</h3><p>${escapeHTML(sound.description)}</p><div class="sound-volume"><input type="range" min="0" max="100" value="${volume}" data-sound-volume="${sound.id}" aria-label="Âm lượng ${escapeHTML(sound.name)}"><span>${volume}%</span></div></article>`;
  }).join('');
  $$('[data-toggle-sound]', grid).forEach(button => button.addEventListener('click', async () => {
    const id = button.dataset.toggleSound;
    try { await audioManager.toggle(id, settings.audio.lastMix?.[id] ?? 65); }
    catch (error) { toast(error.message, 'error'); }
  }));
  $$('[data-sound-volume]', grid).forEach(input => input.addEventListener('input', () => {
    const id = input.dataset.soundVolume; const value = Number(input.value);
    settings.audio.lastMix = { ...settings.audio.lastMix, [id]: value };
    const output = input.nextElementSibling; if (output) output.textContent = `${value}%`;
    audioManager.setVolume(id, value); persist();
  }));
}

function refreshAudioUI(activeIds = audioManager.getActive()) {
  const active = new Set(activeIds);
  $$('[data-sound-card]').forEach(card => {
    const isOn = active.has(card.dataset.soundCard);
    card.classList.toggle('playing', isOn);
    const button = $('[data-toggle-sound]', card);
    if (button) { button.textContent = isOn ? 'Ⅱ' : '▶'; button.setAttribute('aria-label', `${isOn ? 'Tắt' : 'Bật'} ${card.dataset.soundCard}`); }
  });
  $$('[data-quick-sound]').forEach(button => button.classList.toggle('active', active.has(button.dataset.quickSound)));
  const dot = $('#quickSoundDot'); if (dot) dot.classList.toggle('on', active.size > 0);
  const status = $('#quickSoundStatus'); if (status) status.textContent = active.size ? `${active.size} sound layer${active.size > 1 ? 's' : ''} playing` : 'No sounds playing';
  $('#soundNavIndicator')?.classList.toggle('on', active.size > 0);
  if (settings.audio.remember) {
    settings.audio.lastActive = [...active];
    persist();
  }
}

function renderSoundPresets() {
  const list = $('#soundPresetList'); if (!list) return;
  const presets = settings.audio.presets || [];
  if (!presets.length) { list.innerHTML = '<p class="empty-note">Your favorite mixes will appear here.</p>'; return; }
  list.innerHTML = presets.map(preset => `<div class="preset-chip"><button type="button" data-play-preset="${escapeHTML(preset.id)}" aria-label="Phát ${escapeHTML(preset.name)}">▶</button><span>${escapeHTML(preset.name)}</span><button type="button" data-delete-preset="${escapeHTML(preset.id)}" aria-label="Xóa ${escapeHTML(preset.name)}">×</button></div>`).join('');
  $$('[data-play-preset]', list).forEach(button => button.addEventListener('click', async () => {
    const preset = presets.find(item => item.id === button.dataset.playPreset); if (!preset) return;
    audioManager.stopAll();
    for (const [id, volume] of Object.entries(preset.mix || {})) {
      try { await audioManager.start(id, volume); } catch (error) { toast(error.message, 'error'); }
    }
    toast(`Playing ${preset.name}.`);
  }));
  $$('[data-delete-preset]', list).forEach(button => button.addEventListener('click', () => {
    settings.audio.presets = presets.filter(item => item.id !== button.dataset.deletePreset); persist(); renderSoundPresets();
  }));
}

function initSoundUI() {
  $('#masterVolume').value = settings.audio.master;
  $('#masterVolumeValue').textContent = `${settings.audio.master}%`;
  $('#settingsMaster').value = settings.audio.master;
  $('#settingsMasterValue').textContent = `${settings.audio.master}%`;
  audioManager.setMaster(settings.audio.master);
  $('#masterVolume')?.addEventListener('input', event => {
    settings.audio.master = Number(event.target.value); $('#masterVolumeValue').textContent = `${settings.audio.master}%`;
    $('#settingsMaster').value = settings.audio.master; $('#settingsMasterValue').textContent = `${settings.audio.master}%`;
    audioManager.setMaster(settings.audio.master); persist();
  });
  $('#soundFilters')?.addEventListener('click', event => {
    const button = event.target.closest('[data-sound-filter]'); if (!button) return;
    $$('[data-sound-filter]').forEach(item => item.classList.toggle('active', item === button));
    renderSoundCards(button.dataset.soundFilter);
  });
  $('#stopAllSounds')?.addEventListener('click', () => { audioManager.stopAll(); toast('All ambient sounds stopped.'); });
  $('#quickSoundRow')?.addEventListener('click', async event => {
    const button = event.target.closest('[data-quick-sound]'); if (!button) return;
    try { await audioManager.toggle(button.dataset.quickSound, settings.audio.lastMix?.[button.dataset.quickSound] ?? 60); }
    catch (error) { toast(error.message, 'error'); }
  });
  $('#saveSoundPreset')?.addEventListener('click', () => {
    const active = audioManager.getActive();
    if (!active.length) { toast('Turn on at least one sound before saving a mix.', 'error'); return; }
    const name = window.prompt('Name this soundscape:', `My mix ${settings.audio.presets.length + 1}`);
    if (!name?.trim()) return;
    const mix = {};
    active.forEach(id => { mix[id] = settings.audio.lastMix?.[id] ?? 65; });
    settings.audio.presets.push({ id: makeId('mix'), name: name.trim().slice(0, 30), mix });
    persist(); renderSoundPresets(); toast('Soundscape saved.');
  });
  $('#rememberSounds').checked = Boolean(settings.audio.remember);
  renderSoundCards(); renderSoundPresets();
}

function renderYouTubeStatus(status) {
  const el = $('#youtubeStatus'); if (el) el.textContent = status;
  const play = $('#youtubePlay');
  if (play && youtubeManager?.ready) {
    const state = youtubeManager.player?.getPlayerState?.();
    play.textContent = state === window.YT?.PlayerState?.PLAYING ? 'Ⅱ' : '▶';
  }
}

function renderPlaylists() {
  const list = $('#playlistList'); if (!list) return;
  const playlists = settings.music.playlists || [];
  youtubeManager?.setCollection(playlists);
  $('#playlistCount').textContent = String(playlists.length);
  if (!playlists.length) {
    list.innerHTML = '<div class="empty-state"><span>♫</span><strong>No playlists yet</strong><small>Add a YouTube playlist to start listening.</small></div>';
    return;
  }
  list.innerHTML = playlists.map(item => `<div class="playlist-item"><div class="playlist-cover">${item.kind === 'playlist' ? '♫' : '▶'}</div><div class="playlist-info"><strong>${escapeHTML(item.title || (item.kind === 'playlist' ? 'YouTube playlist' : 'YouTube video'))}</strong><small>${item.kind === 'playlist' ? 'PLAYLIST' : 'VIDEO'} · ${escapeHTML(item.id)}</small></div><button type="button" data-play-youtube="${escapeHTML(item.id)}" aria-label="Phát">▶</button><button type="button" data-delete-youtube="${escapeHTML(item.id)}" aria-label="Xóa">×</button></div>`).join('');
  $$('[data-play-youtube]', list).forEach(button => button.addEventListener('click', async () => {
    const item = playlists.find(entry => entry.id === button.dataset.playYoutube); if (!item) return;
    try { await youtubeManager.load(item); }
    catch (error) { toast(error.message, 'error'); }
  }));
  $$('[data-delete-youtube]', list).forEach(button => button.addEventListener('click', () => {
    settings.music.playlists = playlists.filter(entry => entry.id !== button.dataset.deleteYoutube); persist(); renderPlaylists();
  }));
}

function renderMusicModes() {
  const shuffle = $('#youtubeShuffle');
  const repeat = $('#youtubeRepeat');
  if (shuffle) {
    shuffle.classList.toggle('active', Boolean(youtubeManager?.shuffleEnabled));
    shuffle.setAttribute('aria-pressed', String(Boolean(youtubeManager?.shuffleEnabled)));
    shuffle.title = 'Trộn bài';
    shuffle.setAttribute('aria-label', 'Trộn bài');
  }
  if (repeat) {
    const mode = youtubeManager?.repeatMode || 'off';
    const label = mode === 'one' ? 'Lặp một bài' : mode === 'all' ? 'Lặp toàn bộ' : 'Không lặp';
    repeat.classList.toggle('active', mode !== 'off');
    repeat.setAttribute('aria-pressed', String(mode !== 'off'));
    repeat.title = label;
    repeat.setAttribute('aria-label', label);
    repeat.innerHTML = mode === 'one' ? '↻<small>1</small>' : mode === 'all' ? '↻<small>All</small>' : '↻<small>Tắt</small>';
  }
}

function renderYouTubeQueue(queue = { items: [], index: 0 }) {
  const list = $('#youtubeQueue');
  const count = $('#youtubeQueueCount');
  if (!list) return;
  const items = queue.items || [];
  if (count) count.textContent = `${items.length} bài`;
  if (!items.length) {
    list.innerHTML = '<p class="empty-note">Danh sách bài sẽ hiện ở đây khi bạn phát playlist.</p>';
    return;
  }
  list.innerHTML = items.map((item, index) => `<button type="button" class="youtube-queue-item ${index === queue.index ? 'current' : ''}" data-play-queue="${index}" aria-current="${index === queue.index ? 'true' : 'false'}"><span class="queue-index">${String(index + 1).padStart(2, '0')}</span><span class="queue-title"><strong>${escapeHTML(item.title || `Bài ${index + 1}`)}</strong><small>${escapeHTML(item.id)}</small></span><span class="queue-state">${index === queue.index ? 'ĐANG PHÁT' : '▶'}</span></button>`).join('');
}

function initMusicUI() {
  $('#youtubeVolume').value = settings.music.volume;
  $('#youtubeVolumeValue').textContent = `${settings.music.volume}%`;
  $('#defaultYoutubeVolume').value = settings.music.volume;
  $('#defaultYoutubeVolumeValue').textContent = `${settings.music.volume}%`;
  $('#compactPlayer').checked = settings.music.compact !== false;
  youtubeManager.setVolume(settings.music.volume);
  youtubeManager.setCollection(settings.music.playlists || []);
  youtubeManager.setShuffle(Boolean(settings.music.shuffle));
  youtubeManager.setRepeat(settings.music.repeat || 'off');
  renderMusicModes();
  $('#youtubeShuffle')?.addEventListener('click', () => {
    settings.music.shuffle = youtubeManager.setShuffle(!youtubeManager.shuffleEnabled);
    persist(); renderMusicModes(); toast(settings.music.shuffle ? 'Đã bật trộn bài.' : 'Đã tắt trộn bài.');
  });
  $('#youtubeRepeat')?.addEventListener('click', () => {
    const next = ({ off: 'all', all: 'one', one: 'off' })[youtubeManager.repeatMode] || 'off';
    settings.music.repeat = youtubeManager.setRepeat(next);
    persist(); renderMusicModes();
    toast(next === 'off' ? 'Đã tắt lặp lại.' : next === 'all' ? 'Sẽ lặp lại toàn bộ danh sách.' : 'Sẽ lặp lại bài hiện tại.');
  });
  $('#playlistForm')?.addEventListener('submit', async event => {
    event.preventDefault();
    const input = $('#playlistInput');
    try {
      const item = await youtubeManager.addInput(input.value);
      const duplicate = settings.music.playlists.some(entry => entry.id === item.id);
      if (!duplicate) settings.music.playlists.unshift(item);
      persist(); renderPlaylists(); input.value = '';
    } catch (error) { toast(error.message || 'Could not add this YouTube link.', 'error'); }
  });
  $('#youtubePlay')?.addEventListener('click', () => youtubeManager.togglePlay());
  $('#youtubeNext')?.addEventListener('click', () => youtubeManager.next());
  $('#youtubePrev')?.addEventListener('click', () => youtubeManager.previous());
  $('#youtubeQueue')?.addEventListener('click', event => { const button = event.target.closest('[data-play-queue]'); if (button) youtubeManager.playVideoAt(Number(button.dataset.playQueue)); });
  $('#youtubeMute')?.addEventListener('click', () => {
    const muted = youtubeManager.toggleMute(); $('#youtubeMute').textContent = muted ? '◌' : '◖';
  });
  $('#youtubeVolume')?.addEventListener('input', event => {
    settings.music.volume = Number(event.target.value); youtubeManager.setVolume(settings.music.volume);
    $('#youtubeVolumeValue').textContent = `${settings.music.volume}%`; $('#defaultYoutubeVolume').value = settings.music.volume;
    $('#defaultYoutubeVolumeValue').textContent = `${settings.music.volume}%`; persist();
  });
  $('#openYoutube')?.addEventListener('click', () => { const url = youtubeManager.getCurrentUrl(); if (url) window.open(url, '_blank', 'noopener,noreferrer'); });
  $('#youtubeShowHide')?.addEventListener('click', () => youtubeManager.hide(!youtubeManager.showing));
  renderPlaylists();
  youtubeProgressTimer = setInterval(() => {
    const { current, duration } = youtubeManager.getProgress();
    if (!duration) return;
    const fmt = value => `${Math.floor(value / 60)}:${String(Math.floor(value % 60)).padStart(2, '0')}`;
    $('#youtubeProgressText').textContent = `${fmt(current)} / ${fmt(duration)}`;
  }, 1000);
}

function renderTimeTools(snapshot = timerEngine.snapshot()) {
  const timer = mainTimerId ? snapshot.timers.find(item => item.id === mainTimerId) : null;
  const current = timer ? timer.displayRemainingMs : 5 * 60_000;
  $('#countdownDisplay').textContent = formatDuration(current);
  const ring = $('#timerRing');
  if (ring) {
    const progress = timer ? 1 - current / timer.durationMs : 0;
    ring.style.strokeDashoffset = String(603 - Math.min(1, Math.max(0, progress)) * 603);
  }
  $('#timerStart').textContent = timer?.running ? 'Đang đếm' : timer && !timer.completed ? 'Tiếp tục đếm' : 'Bắt đầu đếm';
  $('#timerPause').disabled = !timer?.running;
  $('#timerStart').disabled = Boolean(timer?.running);
  $('#timerState').textContent = timer?.completed ? 'ĐÃ HẾT GIỜ' : timer?.running ? 'ĐANG ĐẾM NGƯỢC' : timer ? 'ĐÃ TẠM DỪNG' : 'SẴN SÀNG BẮT ĐẦU';
  const list = $('#activeTimerList');
  const active = snapshot.timers.filter(item => !item.completed);
  $('#activeTimerCount').textContent = String(active.length);
  if (list) list.innerHTML = snapshot.timers.length ? snapshot.timers.map(item => `<div class="active-timer-item"><span>${escapeHTML(item.label)}</span><strong>${formatDuration(item.displayRemainingMs)}</strong><div>${item.completed ? '<span class="muted-copy">Hoàn tất</span>' : item.running ? `<button type="button" data-pause-timer="${item.id}" aria-label="Tạm dừng">Ⅱ</button>` : `<button type="button" data-resume-timer="${item.id}" aria-label="Tiếp tục">▶</button>`}<button type="button" data-delete-timer="${item.id}" aria-label="Xóa">×</button></div></div>`).join('') : '<p class="empty-note">Chưa có bộ đếm nào đang chạy.</p>';
  $$('[data-pause-timer]').forEach(button => button.addEventListener('click', () => timerEngine.pauseTimer(button.dataset.pauseTimer)));
  $$('[data-resume-timer]').forEach(button => button.addEventListener('click', () => timerEngine.resumeTimer(button.dataset.resumeTimer)));
  $$('[data-delete-timer]').forEach(button => button.addEventListener('click', () => { if (mainTimerId === button.dataset.deleteTimer) mainTimerId = null; timerEngine.removeTimer(button.dataset.deleteTimer); }));

  const watch = snapshot.stopwatch;
  $('#stopwatchDisplay').textContent = formatDuration(watch.displayElapsedMs, true);
  $('#stopwatchStart').textContent = watch.running ? 'Tạm dừng' : watch.displayElapsedMs ? 'Tiếp tục' : 'Bắt đầu';
  $('#stopwatchStart').disabled = false;
  $('#stopwatchLap').disabled = !watch.running;
  $('#lapList').innerHTML = watch.laps.length ? watch.laps.map((lap, index) => `<div class="lap-row"><span>Vòng ${watch.laps.length - index}</span><span>${formatDuration(lap.elapsedMs, true)}</span><span>+${formatDuration(lap.splitMs, true)}</span></div>`).join('') : '<p class="empty-note">Các vòng thời gian sẽ hiển thị tại đây.</p>';

  const p = snapshot.pomodoro;
  $('#pomodoroDisplay').textContent = formatDuration(p.displayRemainingMs);
  $('#pomodoroMode').textContent = p.mode === 'focus' ? 'THỜI GIAN TẬP TRUNG' : p.mode === 'long' ? 'NGHỈ DÀI' : 'NGHỈ NGẮN';
  $('#pomodoroStart').textContent = p.running ? 'Phiên đang chạy' : 'Bắt đầu';
  $('#pomodoroStart').disabled = p.running;
  $('#pomodoroPause').disabled = !p.running;
  $('#pomodoroProgress').style.width = `${Math.max(0, Math.min(100, (1 - p.displayRemainingMs / p.durationMs) * 100))}%`;
  $('#pomodoroSessionLabel').textContent = `SESSION ${p.session} · ${p.mode === 'focus' ? p.focus : p.mode === 'long' ? p.longBreak : p.shortBreak} MINUTES`;
  $$('#sessionDots i').forEach((dot, index) => dot.classList.toggle('filled', index < ((p.session - 1) % p.sessionsBeforeLong)));
  $('#homePomodoroTime').textContent = formatDuration(p.displayRemainingMs);
  $('#homePomodoroState').textContent = p.running ? (p.mode === 'focus' ? 'FOCUS IN PROGRESS' : 'BREAK IN PROGRESS') : 'READY WHEN YOU ARE';
  $('#homePomodoroProgress').style.width = `${Math.max(0, Math.min(100, (1 - p.displayRemainingMs / p.durationMs) * 100))}%`;
  $('#homeSessionCount').textContent = `${p.focus} min focus · ${p.shortBreak} min rest`;
}

function renderAlarms() {
  const alarms = settings.timer.alarms || [];
  $('#alarmCount').textContent = String(alarms.length);
  const list = $('#alarmList'); if (!list) return;
  if (!alarms.length) { list.innerHTML = '<div class="empty-state"><span>◷</span><strong>No alarms set</strong><small>Your reminders will live here.</small></div>'; return; }
  const dayNames = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
  list.innerHTML = alarms.map(alarm => {
    const repeat = alarm.date ? alarm.date : alarm.days?.length ? alarm.days.map(day => dayNames[day]).join(' · ') : 'Once';
    return `<div class="alarm-item"><div class="alarm-item-time">${escapeHTML(alarm.time)}</div><div class="alarm-item-info"><strong>${escapeHTML(alarm.name || 'Alarm')}</strong><small>${escapeHTML(repeat)}${alarm.snoozed ? ' · Snoozed' : ''}</small></div><div class="alarm-item-actions"><label class="mini-switch"><input type="checkbox" data-alarm-toggle="${alarm.id}" ${alarm.enabled ? 'checked' : ''}><i></i></label><button type="button" data-delete-alarm="${alarm.id}" aria-label="Xóa báo thức">×</button></div></div>`;
  }).join('');
  $$('[data-alarm-toggle]').forEach(input => input.addEventListener('change', () => {
    const alarm = alarms.find(item => item.id === input.dataset.alarmToggle); if (alarm) { alarm.enabled = input.checked; alarm.nextFireAt = null; alarm.snoozedUntil = null; alarm.snoozed = false; persist(); timerEngine.setAlarms(alarms); }
  }));
  $$('[data-delete-alarm]').forEach(button => button.addEventListener('click', () => {
    settings.timer.alarms = alarms.filter(item => item.id !== button.dataset.deleteAlarm);
    timerEngine.setAlarms(settings.timer.alarms); persist(); renderAlarms(); toast('Alarm deleted.');
  }));
}

function showAlert({ title, message, kind, id = null, snoozeMinutes = 0 }) {
  activeAlert = { kind, id, snoozeMinutes };
  $('#alarmModalTitle').textContent = title;
  $('#alarmModalText').textContent = message;
  $('#alarmSnoozeButton').hidden = !snoozeMinutes;
  $('#alarmSnoozeButton').textContent = snoozeMinutes ? `Snooze ${snoozeMinutes} min` : 'Snooze';
  $('#alarmOverlay').hidden = false;
  if (settings.alarm.notifications && 'Notification' in window && Notification.permission === 'granted') {
    try { new Notification(title, { body: message, icon: 'assets/favicon.svg' }); } catch { /* notifications are optional */ }
  }
}

function hideAlert() {
  $('#alarmOverlay').hidden = true;
  activeAlert = null;
  audioManager.stopChime();
}

function initTimerUI() {
  const t = settings.timer;
  $('#timerChime').value = t.defaultSound || 'soft-bell';
  $('#defaultTimerSound').value = t.defaultSound || 'soft-bell';
  $('#focusDuration').value = t.focus || 25; $('#shortBreakDuration').value = t.shortBreak || 5; $('#longBreakDuration').value = t.longBreak || 15;
  $('#sessionsBeforeLong').value = t.sessionsBeforeLong || 4; $('#autoStartBreaks').checked = Boolean(t.autoStartBreaks);
  timerEngine.configurePomodoro({ focus: t.focus, shortBreak: t.shortBreak, longBreak: t.longBreak, sessionsBeforeLong: t.sessionsBeforeLong, autoStartBreaks: t.autoStartBreaks });
  $('#quickTimes')?.addEventListener('click', event => {
    const button = event.target.closest('[data-minutes]'); if (!button) return;
    const minutes = Number(button.dataset.minutes); $('#timerHours').value = Math.floor(minutes / 60); $('#timerMinutes').value = minutes % 60; $('#timerSeconds').value = 0;
    $$('[data-minutes]').forEach(item => item.classList.toggle('selected', item === button));
  });
  $('#timerStart')?.addEventListener('click', async () => {
    try { await audioManager.unlock(); } catch { /* timer still works without sound */ }
    const existing = mainTimerId && timerEngine.timers.get(mainTimerId);
    if (existing && !existing.completed) timerEngine.resumeTimer(mainTimerId);
    else {
      const hours = Math.max(0, Math.min(99, Number($('#timerHours').value) || 0));
      const minutes = Math.max(0, Math.min(59, Number($('#timerMinutes').value) || 0));
      const seconds = Math.max(0, Math.min(59, Number($('#timerSeconds').value) || 0));
      const duration = (hours * 3600 + minutes * 60 + seconds) * 1000;
      if (!duration) { toast('Enter a timer duration greater than zero.', 'error'); return; }
      const timerId = timerEngine.addTimer(duration, 'Bộ đếm chính', $('#timerChime').value);
      mainTimerId = timerId;
      const timerRecord = timerEngine.timers.get(timerId);
      if (timerRecord) timerRecord.repeat = $('#timerChimeRepeat').value;
      renderTimeTools();
    }
    requestWakeLock();
  });
  $('#timerPause')?.addEventListener('click', () => { if (mainTimerId) timerEngine.pauseTimer(mainTimerId); releaseWakeLock(); });
  $('#timerReset')?.addEventListener('click', () => { if (mainTimerId) timerEngine.removeTimer(mainTimerId); mainTimerId = null; renderTimeTools(); releaseWakeLock(); });
  $('#previewTimerChime')?.addEventListener('click', async () => {
    try { await audioManager.playChime($('#timerChime').value, { volume: settings.alarm.volume }); }
    catch (error) { toast(error.message, 'error'); }
  });
  $('#stopwatchStart')?.addEventListener('click', () => { if (timerEngine.stopwatch.running) timerEngine.pauseStopwatch(); else timerEngine.startStopwatch(); });
  $('#stopwatchLap')?.addEventListener('click', () => timerEngine.lapStopwatch());
  $('#stopwatchReset')?.addEventListener('click', () => timerEngine.resetStopwatch());
  $('#pomodoroStart')?.addEventListener('click', async () => {
    try { await audioManager.unlock(); } catch { /* optional */ }
    timerEngine.startPomodoro(); requestWakeLock();
  });
  $('#pomodoroPause')?.addEventListener('click', () => { timerEngine.pausePomodoro(); releaseWakeLock(); });
  $('#pomodoroReset')?.addEventListener('click', () => { timerEngine.resetPomodoro(); releaseWakeLock(); });
  const updatePomoConfig = () => {
    settings.timer.focus = Number($('#focusDuration').value) || 25;
    settings.timer.shortBreak = Number($('#shortBreakDuration').value) || 5;
    settings.timer.longBreak = Number($('#longBreakDuration').value) || 15;
    settings.timer.sessionsBeforeLong = Number($('#sessionsBeforeLong').value) || 4;
    settings.timer.autoStartBreaks = $('#autoStartBreaks').checked;
    timerEngine.configurePomodoro({ focus: settings.timer.focus, shortBreak: settings.timer.shortBreak, longBreak: settings.timer.longBreak, sessionsBeforeLong: settings.timer.sessionsBeforeLong, autoStartBreaks: settings.timer.autoStartBreaks });
    persist();
  };
  ['focusDuration','shortBreakDuration','longBreakDuration','sessionsBeforeLong','autoStartBreaks'].forEach(id => document.getElementById(id)?.addEventListener('change', updatePomoConfig));
  $('#timerChime')?.addEventListener('change', event => { settings.timer.defaultSound = event.target.value; persist(); });

  $$('.timer-tab').forEach(button => button.addEventListener('click', () => {
    $$('.timer-tab').forEach(item => item.classList.toggle('active', item === button));
    $$('.timer-section').forEach(section => section.classList.toggle('active', section.dataset.timerSection === button.dataset.timerTab));
  }));
  $('#weekdayPicker')?.addEventListener('click', event => {
    const button = event.target.closest('[data-day]'); if (!button) return;
    const day = Number(button.dataset.day); const set = new Set(selectedAlarmDays);
    set.has(day) ? set.delete(day) : set.add(day); selectedAlarmDays = [...set]; button.classList.toggle('selected', set.has(day));
  });
  $('#alarmForm')?.addEventListener('submit', event => {
    event.preventDefault();
    const time = $('#alarmTime').value;
    const date = $('#alarmDate').value;
    if (!time) { toast('Choose an alarm time.', 'error'); return; }
    if (date && new Date(`${date}T${time}:00`).getTime() <= Date.now()) { toast('Choose a future date and time.', 'error'); return; }
    const alarm = { id: makeId('alarm'), time, date, name: $('#alarmName').value.trim() || 'Alarm', days: [...selectedAlarmDays], sound: $('#alarmSound').value, repeat: $('#alarmRepeat').value, snooze: Number($('#alarmSnooze').value), enabled: true, createdAt: Date.now() };
    settings.timer.alarms.push(alarm); timerEngine.setAlarms(settings.timer.alarms); persist(); renderAlarms();
    $('#alarmName').value = ''; $('#alarmDate').value = ''; selectedAlarmDays = []; $$('#weekdayPicker button').forEach(button => button.classList.remove('selected'));
    toast('Alarm saved. Keep Relax Clock open for it to be checked.');
  });
  $('#alarmStop')?.addEventListener('click', hideAlert);
  $('#alarmSnoozeButton')?.addEventListener('click', () => {
    if (activeAlert?.kind === 'alarm' && activeAlert.id) {
      timerEngine.snoozeAlarm(activeAlert.id, activeAlert.snoozeMinutes);
      toast(`Alarm snoozed for ${activeAlert.snoozeMinutes} minutes.`);
    } else if (activeAlert?.kind === 'timer') {
      timerEngine.addTimer(5 * 60_000, 'Snooze', settings.timer.defaultSound || 'soft-bell');
    }
    hideAlert();
  });
  renderAlarms(); renderTimeTools();
}

async function requestWakeLock() {
  if (!settings.timer.wakeLock || !('wakeLock' in navigator) || wakeLock) return;
  try { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => { wakeLock = null; }); } catch { /* unavailable or denied */ }
}
function releaseWakeLock() { if (wakeLock) { wakeLock.release().catch(() => {}); wakeLock = null; } }

function syncSettingsControls() {
  const set = (id, value) => { const el = document.getElementById(id); if (el) el.value = value; };
  const check = (id, value) => { const el = document.getElementById(id); if (el) el.checked = Boolean(value); };
  set('clockGreeting', settings.clock.greeting || ''); set('clockTimezoneSetting', settings.clock.timezone || 'local');
  set('uiScale', settings.uiScale || 100); set('accentColor', settings.accentColor || '#b7c8bb'); check('glassEnabled', settings.glassEnabled);
  set('settingAnimationSpeed', '1'); check('settingAnimations', settings.clock.motionEnabled); check('settingReducedMotion', settings.clock.reducedMotion);
  check('rememberSounds', settings.audio.remember); set('settingsMaster', settings.audio.master); set('settingsMasterValue', `${settings.audio.master}%`);
  set('defaultYoutubeVolume', settings.music.volume); check('compactPlayer', settings.music.compact);
  set('defaultTimerSound', settings.timer.defaultSound || 'soft-bell'); check('wakeLockEnabled', settings.timer.wakeLock);
  set('alarmVolumeSetting', settings.alarm.volume); check('desktopNotifications', settings.alarm.notifications);
  setOutput('uiScale', `${settings.uiScale}%`); setOutput('settingsMaster', `${settings.audio.master}%`);
  setOutput('defaultYoutubeVolume', `${settings.music.volume}%`); setOutput('alarmVolumeSetting', `${settings.alarm.volume}%`);
  $('#settingsProfileName').textContent = profile.name || 'Guest';
}

function initSettingsUI() {
  syncSettingsControls();
  $('#settingsNav')?.addEventListener('click', event => {
    const button = event.target.closest('[data-settings-tab]'); if (button) showSettingsTab(button.dataset.settingsTab);
  });
  $$('[data-theme]').forEach(button => button.addEventListener('click', () => setTheme(button.dataset.theme)));
  $('#uiScale')?.addEventListener('input', event => {
    settings.uiScale = Number(event.target.value); setOutput('uiScale', `${settings.uiScale}%`);
    document.documentElement.style.setProperty('--ui-scale', String(settings.uiScale / 100)); persist();
  });
  $('#accentColor')?.addEventListener('input', event => {
    settings.accentColor = event.target.value; document.documentElement.style.setProperty('--accent', settings.accentColor); persist();
  });
  $('#glassEnabled')?.addEventListener('change', event => {
    settings.glassEnabled = event.target.checked; document.body.classList.toggle('no-glass', !settings.glassEnabled); persist();
  });
  $('#clockGreeting')?.addEventListener('input', event => { settings.clock.greeting = event.target.value; persist(); clockEngine.setSettings(); });
  $('#clockTimezoneSetting')?.addEventListener('change', event => {
    settings.clock.timezone = event.target.value; syncClockControls(); persist(); clockEngine.setSettings();
  });
  $('#settingAnimations')?.addEventListener('change', event => {
    settings.clock.motionEnabled = event.target.checked;
    document.body.classList.toggle('animations-off', !event.target.checked); persist();
  });
  $('#settingReducedMotion')?.addEventListener('change', event => {
    settings.clock.reducedMotion = event.target.checked; document.body.classList.toggle('reduced-motion', event.target.checked);
    $('#reducedMotion').checked = event.target.checked; persist(); clockEngine.setSettings();
  });
  $('#settingAnimationSpeed')?.addEventListener('change', event => { document.documentElement.style.setProperty('--anim-speed', event.target.value); });
  $('#rememberSounds')?.addEventListener('change', event => { settings.audio.remember = event.target.checked; persist(); });
  $('#settingsMaster')?.addEventListener('input', event => {
    settings.audio.master = Number(event.target.value); setOutput('settingsMaster', `${settings.audio.master}%`);
    $('#masterVolume').value = settings.audio.master; $('#masterVolumeValue').textContent = `${settings.audio.master}%`;
    audioManager.setMaster(settings.audio.master); persist();
  });
  $('#defaultYoutubeVolume')?.addEventListener('input', event => {
    settings.music.volume = Number(event.target.value); setOutput('defaultYoutubeVolume', `${settings.music.volume}%`);
    $('#youtubeVolume').value = settings.music.volume; $('#youtubeVolumeValue').textContent = `${settings.music.volume}%`;
    youtubeManager.setVolume(settings.music.volume); persist();
  });
  $('#wakeLockEnabled')?.addEventListener('change', event => { settings.timer.wakeLock = event.target.checked; if (!event.target.checked) releaseWakeLock(); persist(); });
  $('#alarmVolumeSetting')?.addEventListener('input', event => {
    settings.alarm.volume = Number(event.target.value); setOutput('alarmVolumeSetting', `${settings.alarm.volume}%`);
    audioManager.setAlarmVolume(settings.alarm.volume); persist();
  });
  $('#desktopNotifications')?.addEventListener('change', event => { settings.alarm.notifications = event.target.checked; persist(); });
  $('#requestNotificationPermission')?.addEventListener('click', async () => {
    if (!('Notification' in window)) { toast('This browser does not support desktop notifications.', 'error'); return; }
    const result = await Notification.requestPermission();
    settings.alarm.notifications = result === 'granted'; $('#desktopNotifications').checked = settings.alarm.notifications; persist();
    toast(result === 'granted' ? 'Desktop notifications enabled.' : 'Notification permission was not granted.', result === 'granted' ? 'success' : 'error');
  });
  $('#saveProfile')?.addEventListener('click', () => {
    profile.name = $('#profileNameInput').value.trim().slice(0, 32) || 'Guest';
    profile.avatar = $('#profileAvatarSelect').value || 'initial';
    profile.welcomeSeen = true; storage.saveProfile(profile); updateProfileUI(); clockEngine.setSettings(); toast('Local profile saved.');
  });
  $('#guestMode')?.addEventListener('click', () => {
    profile.name = 'Guest'; profile.avatar = 'initial'; profile.welcomeSeen = true;
    storage.saveProfile(profile); updateProfileUI(); clockEngine.setSettings(); toast('You are now using the Guest profile.');
  });
  $('#replayWelcome')?.addEventListener('click', () => showWelcome(true));
  $('#exportData')?.addEventListener('click', exportBackup);
  $('#importData')?.addEventListener('change', event => importBackup(event.target.files?.[0]));
  $('#clearData')?.addEventListener('click', async () => {
    if (!window.confirm('Delete all Relax Clock data saved in this browser? This cannot be undone.')) return;
    await storage.clearAll(); window.location.reload();
  });
  $('#settingsReset')?.addEventListener('click', () => {
    if (!window.confirm('Restore all preferences to their default values? Your profile, uploaded assets, playlists and alarms will be cleared from settings.')) return;
    settings = JSON.parse(JSON.stringify(DEFAULT_SETTINGS)); persist(); window.location.reload();
  });
  renderFontLibrary();
}

async function exportBackup() {
  try {
    const bundle = await storage.exportBundle(settings, profile);
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a'); link.href = url; link.download = `relax-clock-backup-${new Date().toISOString().slice(0,10)}.json`;
    link.click(); URL.revokeObjectURL(url); toast('Backup exported. Keep it somewhere safe.');
  } catch (error) { toast(error.message || 'Could not export backup.', 'error'); }
}

async function importBackup(file) {
  if (!file) return;
  try {
    const text = await file.text();
    const bundle = JSON.parse(text);
    await storage.importBundle(bundle);
    toast('Backup imported. Reloading your space…');
    setTimeout(() => window.location.reload(), 700);
  } catch (error) { toast(error.message || 'The backup file is invalid.', 'error'); }
  finally { $('#importData').value = ''; }
}

async function updateStorageEstimate() {
  const el = $('#storageEstimate'); if (!el) return;
  const estimate = await storage.estimate();
  el.textContent = estimate.quota ? `${formatBytes(estimate.usage)} / ${formatBytes(estimate.quota)}` : `${formatBytes(estimate.usage)} estimated locally`;
}

function initNavigation() {
  $('#toggleFullscreen')?.addEventListener('click', openClockFullscreen);
  $('#exitClockFullscreen')?.addEventListener('click', closeClockFullscreen);
  document.addEventListener('fullscreenchange', () => {
    if (document.fullscreenElement !== $('#clockFullscreen') && !$('#clockFullscreen')?.hidden) closeClockFullscreen();
  });
  document.addEventListener('keydown', event => { if (event.key === 'Escape' && !$('#clockFullscreen')?.hidden) closeClockFullscreen(); });
  document.addEventListener('click', event => {
    const target = event.target.closest('[data-nav]');
    if (target) { event.preventDefault(); showPage(target.dataset.nav); }
  });
  $('[data-open-pomodoro]')?.addEventListener('click', async () => {
    showPage('timer');
    const tab = $('[data-timer-tab="pomodoro"]'); tab?.click();
    try { await audioManager.unlock(); } catch { /* optional */ }
    timerEngine.startPomodoro(); requestWakeLock();
  });
  $('#profileShortcut')?.addEventListener('click', () => { showPage('settings'); showSettingsTab('profile'); });
  $('#topProfile')?.addEventListener('click', () => { showPage('settings'); showSettingsTab('profile'); });
  $('#quickSettings')?.addEventListener('click', () => { showPage('settings'); showSettingsTab('appearance'); });
  $('#mobileMenu')?.addEventListener('click', () => $('#sidebar').classList.toggle('mobile-open'));
  document.addEventListener('click', event => {
    const sidebar = $('#sidebar');
    if (innerWidth <= 760 && sidebar?.classList.contains('mobile-open') && !sidebar.contains(event.target) && !event.target.closest('#mobileMenu')) sidebar.classList.remove('mobile-open');
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      $('#sidebar')?.classList.remove('mobile-open');
      if (!$('#alarmOverlay').hidden) hideAlert();
      if (!$('#welcomeOverlay').hidden && profile.welcomeSeen) $('#welcomeOverlay').hidden = true;
    }
  });
  window.addEventListener('hashchange', () => {
    const page = location.hash.replace('#', '');
    if (['home','clock','sounds','music','timer','settings'].includes(page)) showPage(page);
  });
}

function initWelcome() {
  $('#welcomeForm')?.addEventListener('submit', event => { event.preventDefault(); completeWelcome($('#welcomeName').value); });
  $('#welcomeGuest')?.addEventListener('click', () => completeWelcome('Guest'));
  updateProfileUI(); showWelcome();
}

function applyBackgroundSettings() {
  backgroundManager.apply(settings.background, profile.name);
  const values = {
    backgroundBrightness: settings.background.brightness, backgroundContrast: settings.background.contrast,
    backgroundSaturation: settings.background.saturation, backgroundBlur: settings.background.blur,
    backgroundOverlay: settings.background.overlay, backgroundMotion: settings.background.motion
  };
  for (const [id, value] of Object.entries(values)) {
    const input = document.getElementById(id); if (input) input.value = value;
    setOutput(id, `${value}${id === 'backgroundBlur' ? 'px' : id === 'backgroundMotion' ? '' : '%'}`);
  }
}

let clockEngine;
let backgroundManager;
let audioManager;
let timerEngine;
let youtubeManager;

async function init() {
  backgroundManager = new BackgroundManager(storage);
  await backgroundManager.init();
  audioManager = new AudioManager(() => settings, refreshAudioUI);
  timerEngine = new TimerEngine({
    onUpdate: snapshot => renderTimeTools(snapshot),
    onTimerComplete: timer => {
      audioManager.playChime(timer.chime || settings.timer.defaultSound, { volume: settings.alarm.volume, repeat: timer.repeat === 'loop' ? 1 : Number(timer.repeat || 3), loop: timer.repeat === 'loop', gap: 700 }).catch(error => toast(error.message, 'error'));
      showAlert({ title: 'Timer complete', message: `${timer.label} has finished. Take a moment to reset.`, kind: 'timer', id: timer.id, snoozeMinutes: 5 });
      releaseWakeLock();
    },
    onPomodoroComplete: (mode, session) => {
      audioManager.playChime(settings.timer.defaultSound || 'soft-bell', { volume: settings.alarm.volume, repeat: 2, gap: 800 }).catch(() => {});
      showAlert({ title: mode === 'focus' ? 'Focus session complete' : 'Break complete', message: mode === 'focus' ? `Session ${session} is complete. Give yourself a gentle break.` : 'Your break is over. Ready when you are.', kind: 'pomodoro' });
      if (timerEngine.pomodoro.running) requestWakeLock(); else releaseWakeLock();
    },
    onPomodoroPhase: mode => toast(mode === 'focus' ? 'Back to focus.' : 'Break time. Breathe easy.'),
    onAlarm: alarm => {
      audioManager.playChime(alarm.sound || 'soft-bell', { volume: settings.alarm.volume, repeat: alarm.repeat === 'loop' ? 1 : Number(alarm.repeat || 3), loop: alarm.repeat === 'loop', gap: 850 }).catch(error => toast(error.message, 'error'));
      showAlert({ title: alarm.name || 'Alarm', message: `Bây giờ là ${alarm.time}. ${alarm.snooze ? 'Bạn có thể báo lại lời nhắc này.' : 'Đã đến giờ thực hiện lời nhắc.'}`, kind: 'alarm', id: alarm.id, snoozeMinutes: alarm.snooze || 0 });
    },
    onAlarmsChanged: alarms => { settings.timer.alarms = alarms; persist(); renderAlarms(); }
  });
  timerEngine.setAlarms(settings.timer.alarms || []);
  clockEngine = new ClockEngine(() => settings.clock, {
    getName: () => profile.name,
    onMinute: clockSettings => {
      if (!clockSettings.minuteEffect || clockSettings.reducedMotion || !clockSettings.motionEnabled) return;
      const hero = $('#homeHero'); hero?.style.setProperty('--minute-glow', String(Math.max(0, Math.min(100, Number(clockSettings.effectIntensity) || 0)) / 100)); hero?.classList.remove('minute-glow'); void hero?.offsetWidth; hero?.classList.add('minute-glow');
      setTimeout(() => hero?.classList.remove('minute-glow'), Number(clockSettings.effectDuration) || 350);
    },
    onHour: clockSettings => {
      if (clockSettings.hourChime && audioManager.context?.state === 'running') audioManager.playChime('soft-chime', { volume: settings.alarm.volume, repeat: 1 }).catch(() => {});
    },
    onDigitChange: () => {
      if (settings.clock.reducedMotion || !settings.clock.motionEnabled) return;
      $$('.clock-variant').forEach(element => { element.classList.remove('digit-tick'); void element.offsetWidth; element.classList.add('digit-tick'); });
    }
  });
  clockEngine.addTarget($('#clockMount'), 'home');
  clockEngine.addTarget($('#clockPreviewMount'), 'preview');
  clockEngine.addTarget($('#clockFullscreenMount'), 'fullscreen');
  youtubeManager = new YouTubeManager({
    onStatus: renderYouTubeStatus,
    onQueue: queue => renderYouTubeQueue(queue),
    onMode: () => renderMusicModes(),
    onVideo: ({ title, subtitle, url }) => {
      $('#youtubeTitle').textContent = title || 'Now playing'; $('#youtubeSubTitle').textContent = subtitle || 'YouTube';
      $('#openYoutube').disabled = !url;
      $('#youtubeProgressText').textContent = 'YouTube controls';
      $('#youtubePlaceholder').classList.add('hidden');
      $('#youtubePlay').textContent = 'Ⅱ';
    },
    onError: message => toast(message, 'error')
  });

  applyGlobalAppearance();
  initNavigation(); initWelcome(); initClockControls(); initBackgroundControls();
  applyBackgroundSettings(); initSoundUI(); initMusicUI(); initTimerUI(); initSettingsUI();
  await loadSavedFonts();
  applyVietnameseInterface();
  clockEngine.start(); timerEngine.start();
  setInterval(() => backgroundManager.apply(settings.background, profile.name), 60_000);
  renderTimeTools(); renderAlarms(); refreshAudioUI();
  if (settings.audio.remember && Array.isArray(settings.audio.lastActive) && settings.audio.lastActive.length) {
    toast('Your last sound mix is remembered. Tap a sound to resume it.', 'success');
  }
  const initialPage = location.hash.replace('#', '');
  if (['home','clock','sounds','music','timer','settings'].includes(initialPage)) showPage(initialPage);
  window.addEventListener('beforeunload', () => {
    clockEngine.stop(); timerEngine.stop(); releaseWakeLock(); backgroundManager.destroy();
    if (uploadedFontUrl) URL.revokeObjectURL(uploadedFontUrl);
  });
}

init().catch(error => {
  console.error('Relax Clock initialization failed:', error);
  toast(`Relax Clock could not initialize: ${error.message}`, 'error');
});
