# Ảnh chụp màn hình và hình ảnh cửa hàng

Kích thước lấy từ trang của Apple và Google ngày 16/12/2026. Hai trang này đổi mỗi khi có máy mới; mở lại trước khi chụp.

## Kích thước bắt buộc

### App Store

Định dạng `.png`, `.jpg` hoặc `.jpeg`, **không có kênh alpha**. Từ 1 tới 10 ảnh cho mỗi cỡ màn hình.

| Thiết bị | Kích thước dọc (px) | Bắt buộc? |
| --- | --- | --- |
| iPhone, Dynamic Island cỡ vừa | **1206 × 2622** hoặc **1179 × 2556** | **Có.** Chỉ cần một trong hai cỡ |
| iPhone, Dynamic Island cỡ lớn | 1320 × 2868, 1290 × 2796 hoặc 1260 × 2736 | Không. Nên có để trang cửa hàng đẹp trên máy lớn |
| iPad 13" | **2064 × 2752** hoặc 2048 × 2732 | **Có, nếu app chạy trên iPad** |
| iPad 11" và các cỡ khác | xem trang của Apple | Không. Apple tự thu nhỏ từ cỡ 13" |

- Nếu giao diện giống nhau giữa các cỡ, chỉ cần nộp cỡ bắt buộc; App Store Connect tự co giãn cho các cỡ còn lại.
- Dự án Capacitor mới mặc định hỗ trợ cả iPhone và iPad. Hoặc chụp thêm bộ ảnh iPad 13", hoặc bỏ iPad khỏi Supported Destinations trong Xcode.
- Trang của Apple ghi ảnh cho iPhone gập sẽ thành bắt buộc từ tháng 4/2027 với app build bằng SDK iOS 27.1 trở lên. Chưa cần cho bản đầu.

### CH Play

| Hình | Yêu cầu | Bắt buộc? |
| --- | --- | --- |
| Biểu tượng | 512 × 512 px, PNG 32-bit có alpha, tối đa 1024 KB | Có |
| Feature graphic | 1024 × 500 px, JPEG hoặc PNG 24-bit **không alpha** | Có |
| Ảnh điện thoại | 2 tới 8 ảnh, PNG hoặc JPEG, tối đa 8 MB mỗi ảnh. Mỗi cạnh từ 320 tới 3840 px, cạnh dài không quá 2,3 lần cạnh ngắn. Tỉ lệ 9:16 (dọc) hoặc 16:9 (ngang) | Có |
| Ảnh máy tính bảng 7" và 10" | Ít nhất 4 ảnh mỗi loại, cạnh từ 1080 tới 7680 px, 9:16 hoặc 16:9 | Không |
| Ảnh Chromebook | Ít nhất 4 ảnh, cạnh từ 1080 tới 7680 px | Không |

- Để được Google đưa vào các ô gợi ý có ảnh, cần **ít nhất 4 ảnh từ 1080 × 1920 px** (dọc, 9:16).
- Ảnh chụp thẳng từ máy thường có tỉ lệ dài hơn 9:16 (ví dụ 1080 × 2400). Vẫn hợp lệ vì chưa quá 2,3 lần, nhưng nên dựng trên khung **1080 × 1920** cho chắc.

### Một bộ ảnh dùng cho cả hai cửa hàng

Chụp dọc ở cỡ lớn nhất rồi xuất ra:

| Xuất ra | Dùng cho |
| --- | --- |
| 1206 × 2622 | App Store, iPhone (bắt buộc) |
| 1320 × 2868 | App Store, iPhone cỡ lớn (nên có) |
| 2064 × 2752 | App Store, iPad (nếu hỗ trợ iPad) |
| 1080 × 1920 | CH Play, điện thoại |
| 1024 × 500 | CH Play, feature graphic (dựng riêng, không phải ảnh chụp) |

Tỉ lệ iPhone (khoảng 9:19,5) khác tỉ lệ Play (9:16), nên đừng cắt thẳng từ ảnh này sang ảnh kia: chữ chú thích sẽ bị xén. Dựng mỗi tỉ lệ một khung.

## Danh sách ảnh cần chụp

Thứ tự là thứ tự hiển thị. Ba ảnh đầu quan trọng nhất vì hiện ngay trong kết quả tìm kiếm.

| # | Màn hình | Chuẩn bị | Chú thích tiếng Việt | Caption tiếng Anh |
| --- | --- | --- | --- | --- |
| 1 | Bản đồ một thành phố lớn, nhiều ghim của nhiều mạng sạc | Zoom vừa đủ thấy 15–30 ghim; giao diện sáng | Hơn 23.000 trạm sạc trên một bản đồ | 23,000+ charging stations on one map |
| 2 | Chi tiết một trạm có số trụ, công suất, AC/DC | Chọn trạm có dữ liệu đầy đủ | Số trụ, công suất, loại sạc | Charger count, power and type |
| 3 | “Gần tôi”: danh sách trạm xếp theo khoảng cách | Đặt vị trí giả ở trung tâm thành phố | Trạm gần bạn nhất, xếp theo khoảng cách | The closest stations, sorted by distance |
| 4 | Bộ lọc và “Xe của tôi” | Chọn một dòng xe | Chọn xe, bản đồ lọc sẵn trạm phù hợp | Pick your vehicle, see stations that fit |
| 5 | Lịch trình: tuyến đường và các điểm dừng sạc | Tuyến dài, ví dụ TP.HCM đi Đà Lạt | Lên lịch trình theo mức pin | Plan trips around your battery |
| 6 | Quán cà phê, quán ăn gần một trạm | Chọn trạm có nhiều quán xung quanh | Đợi sạc, ghé quán nào? | Somewhere to go while you charge |
| 7 | Cộng đồng: cấp bậc và bảng xếp hạng | Chỉ chụp khi bản phát hành bật đăng nhập. Dùng tài khoản thử | Góp số liệu trạm, lên cấp Trùm sò | Add station details, climb the leaderboard |
| 8 | Giao diện tối hoặc ảnh vệ tinh | | Sáng, tối, vệ tinh: chọn kiểu bạn thích | Light, dark and satellite maps |

App chỉ có giao diện tiếng Việt, nên bản tiếng Anh dùng cùng ảnh chụp, chỉ đổi dòng chú thích.

### Đã chụp (18/12/2026)

Chụp từ máy ảo Android (Pixel 7, API 34, màn 1080 × 1920), vị trí giả ở trung tâm TP.HCM, không đăng nhập. Ảnh khung đã cắt thanh trạng thái và thanh điều hướng Android. Tên file theo số thứ tự ở bảng trên, nằm trong `docs/store/screenshots/`.

- [x] 1, 2, 3, 4, 5, 6, 8: `raw/` (ảnh gốc), `play/` và `play-en/` (1080 × 1920), `appstore-1206x2622/` và `appstore-1206x2622-en/`, `appstore-1320x2868/` (chỉ tiếng Việt).
- [ ] 7 (Cộng đồng): chưa chụp, cần bản có đăng nhập và tài khoản thử.
- [x] Feature graphic: `play/feature-graphic-1024x500.png`.
- [ ] iPad 13": chưa có. Cần chụp trên iPad thật hoặc simulator, hoặc bỏ iPad khỏi Supported Destinations.
- Ảnh App Store dựng từ ảnh chụp Android. Nên chụp lại trên iPhone simulator khi có máy Mac.

## Quy tắc khi chụp

- **Không lộ dữ liệu người thật.** Bảng xếp hạng chỉ có tên tài khoản thử; không để lộ email, ảnh đại diện hay vị trí nhà riêng của ai.
- Ảnh phải là giao diện thật của app. Apple từ chối ảnh chỉ có hình minh hoạ hay màn hình chào.
- Ảnh cho App Store không được có khung máy Android, thanh trạng thái Android hay nhắc tới CH Play, và ngược lại.
- Thanh trạng thái gọn: giờ cố định, pin đầy, không có thông báo.
- Không viết trong ảnh những điều app không làm: “trụ trống theo thời gian thực”, “dùng không cần mạng”, “số 1”, “tốt nhất”. Không ghi giá hay chữ “miễn phí” trong biểu tượng và feature graphic.
- Ghim trên bản đồ mang biểu tượng của các mạng sạc. Điều đó đúng với chức năng app, nhưng đừng phóng to logo của hãng khác làm hình chính, và đừng đưa logo hãng khác vào biểu tượng hay feature graphic.
- Bản đồ nền phải còn dòng ghi công (OpenFreeMap, OpenStreetMap); đừng cắt mất.
- Chữ chú thích đặt cách mép ảnh, vì Google có thể cắt ảnh máy tính bảng ở một số cỡ màn hình.

## Biểu tượng

- CH Play: `public/icons/pwa-512.png` đúng cỡ 512 × 512, có thể dùng làm gốc. Play tự bo góc và đổ bóng, nên nộp hình vuông đầy đủ.
- App Store: cần biểu tượng 1024 × 1024 px không alpha trong dự án Xcode. Repo chưa có cỡ này; phải xuất lại từ file gốc, không phóng to từ bản 512.

## Nguồn

- Apple: https://developer.apple.com/help/app-store-connect/reference/screenshot-specifications
- Google Play: https://support.google.com/googleplay/android-developer/answer/9866151
