# Listing trên App Store

Dán vào App Store Connect → App Information và trang phiên bản. Ngôn ngữ chính nên là **Vietnamese**, thêm **English (U.S.)**.

Giới hạn: tên 30 ký tự, phụ đề 30, promotional text 170, mô tả 4000, từ khoá **100 byte** (không phải 100 ký tự: chữ có dấu tiếng Việt tốn 2–3 byte mỗi chữ). `check-listing.mjs` đếm byte cho mục từ khoá.

| Mục | Giá trị đề xuất |
| --- | --- |
| Bundle ID | `com.namngaymephai.app` |
| Danh mục chính | Navigation |
| Danh mục phụ | Travel |
| Giá | Miễn phí |
| Privacy Policy URL | https://namngaymephai.com/chinh-sach-bao-mat/ |
| Support URL | https://namngaymephai.com/ (trang phải có thông tin liên hệ thật; hiện trang chủ chưa có email, xem `release-checklist.md`) |
| Marketing URL | https://namngaymephai.com/ |
| Copyright | `2026 REALITECH COMPANY LIMITED` |

## Lưu ý về câu chữ

- Mô tả App Store không nhắc tới Android hay CH Play.
- Từ khoá không lặp lại tên app, không chứa tên hãng hay tên app khác (Apple cấm). Vì vậy không có tên hãng xe hay mạng sạc trong mục từ khoá.
- Mỗi từ khoá phải dài hơn hai ký tự; cách nhau bằng dấu phẩy, không thêm dấu cách sau dấu phẩy.
- Mô tả viết “Đăng nhập” chứ không viết “Đăng nhập Google”, vì bản iOS phải có thêm một cách đăng nhập khác (guideline 4.8, xem `release-checklist.md`).
- Không viết “trụ trống theo thời gian thực” hay “dùng không cần mạng”.
- Các dòng về đăng nhập và Cộng đồng chỉ giữ khi bản phát hành có bật đăng nhập.

## Tiếng Việt (vi)

### Tên

<!-- field: ios.vi.name | max: 30 | unit: chars -->
```text
Nằm Ngay Mé Phải
```

### Phụ đề

<!-- field: ios.vi.subtitle | max: 30 | unit: chars -->
```text
Bản đồ trạm sạc xe điện
```

### Promotional text

<!-- field: ios.vi.promo | max: 170 | unit: chars -->
```text
Tìm trạm sạc cho ô tô và xe máy điện trên khắp Việt Nam. Lọc theo xe của bạn, lên lịch trình theo mức pin và ghé quán ngon trong lúc đợi sạc.
```

### Từ khoá

<!-- field: ios.vi.keywords | max: 100 | unit: bytes | forbid: nằm,ngay,mé,phải,vinfast,vetc -->
```text
trạm sạc,xe điện,ô tô điện,sạc nhanh,EV,lịch trình,bản đồ,pin
```

### Mô tả

<!-- field: ios.vi.description | max: 4000 | unit: chars | forbid: android,ch play,google play -->
```text
Xe sắp hết pin, trạm sạc gần nhất ở đâu? Nằm ngay mé phải!

Nằm Ngay Mé Phải là bản đồ trạm sạc xe điện cho cả ô tô và xe máy. Hơn 23.000 trạm của hơn 20 mạng sạc trên khắp Việt Nam được gom về một chỗ. Mở lên là tìm, không cần tạo tài khoản.

TÌM TRẠM HỢP XE MÌNH
• Lọc theo loại xe (ô tô, xe máy), mạng sạc và loại sạc AC/DC
• Chọn “Xe của tôi” để bản đồ lọc sẵn nhóm trạm phù hợp với xe bạn
• Xem số trụ và công suất ở những trạm có dữ liệu
• Bấm “Gần tôi” để thấy trạm quanh vị trí hiện tại, hoặc tìm theo địa chỉ, tỉnh thành
• Xem trước đường đi tới trạm ngay trên bản đồ

LÊN LỊCH TRÌNH THEO MỨC PIN
• Chọn dòng xe, nhập mức pin, điểm đi và điểm đến
• Ứng dụng ước tính các điểm dừng sạc dọc đường và mức pin khi tới nơi
• Mở chỉ đường trong ứng dụng bản đồ bằng một chạm

ĐỢI SẠC, GHÉ QUÁN NÀO?
• Hơn 8.000 quán cà phê và hơn 12.000 quán ăn
• Tìm quán gần trạm sạc hoặc ngay trên tuyến đi

LƯU VÀ CHIA SẺ
• Bấm trái tim để lưu trạm quen
• Đăng nhập để đồng bộ trạm đã lưu giữa các máy
• Gửi liên kết trạm cho bạn bè, người thân

CỘNG ĐỒNG MÉ PHẢI
• Góp số trụ và công suất cho những trạm còn thiếu thông tin
• Nhận điểm, lên cấp từ Lính mới tới Trùm sò và ghi tên trên bảng xếp hạng

BẢN ĐỒ DỄ NHÌN
• Giao diện sáng, tối và ảnh vệ tinh
• Biểu tượng riêng cho từng mạng sạc, nhìn là nhận ra

LƯU Ý
Thông tin trạm mang tính tham khảo và có thể đã thay đổi. Ứng dụng không hiển thị trụ đang trống hay đang bận. Mức pin trên lịch trình là ước tính. Trước khi đi, hãy kiểm tra trên ứng dụng của nhà vận hành trạm.

Nằm Ngay Mé Phải là dự án độc lập, không liên kết với hãng xe hay mạng sạc nào.

Điều khoản sử dụng: https://namngaymephai.com/dieu-khoan/
```

## English (U.S.)

### Name

<!-- field: ios.en.name | max: 30 | unit: chars -->
```text
Nằm Ngay Mé Phải
```

### Subtitle

<!-- field: ios.en.subtitle | max: 30 | unit: chars -->
```text
EV charging map for Vietnam
```

### Promotional text

<!-- field: ios.en.promo | max: 170 | unit: chars -->
```text
Find charging stations for electric cars and motorbikes across Vietnam. Filter for your vehicle, plan trips around your battery, and find a café while you charge.
```

### Keywords

<!-- field: ios.en.keywords | max: 100 | unit: bytes | forbid: nằm,ngay,mé,phải,vinfast,vetc,tesla -->
```text
charging,station,charger,electric,car,motorbike,scooter,vietnam,map,trip,planner,route,battery
```

### Description

<!-- field: ios.en.description | max: 4000 | unit: chars | forbid: android,google play -->
```text
Battery running low? The nearest charger is “nằm ngay mé phải” — right there on your right.

Nằm Ngay Mé Phải is a map of EV charging stations in Vietnam for both electric cars and electric motorbikes. It brings more than 23,000 stations from over 20 charging networks into one place. Open it and start searching; no account needed.

FIND A STATION THAT FITS YOUR VEHICLE
• Filter by vehicle type (car or motorbike), charging network and AC/DC
• Pick “My vehicle” and the map pre-filters to stations that suit it
• See charger count and power where data is available
• Tap “Near me” for stations around you, or search by address or province
• Preview the route to a station right on the map

PLAN A TRIP AROUND YOUR BATTERY
• Choose your car model, enter your battery level, start and destination
• Get estimated charging stops along the way and your battery level on arrival
• Open turn-by-turn directions in your maps app with one tap

SOMEWHERE TO GO WHILE YOU CHARGE
• More than 8,000 cafés and more than 12,000 places to eat
• Find stops near a station or along your route

SAVE AND SHARE
• Tap the heart to save the stations you use
• Sign in to sync saved stations across devices
• Share a station link with friends and family

COMMUNITY
• Add charger counts and power for stations that are missing details
• Earn points, level up and appear on the leaderboard

AN EASY-TO-READ MAP
• Light, dark and satellite styles
• A distinct pin for each charging network

PLEASE NOTE
Station information is for reference and may have changed. The app does not show live charger availability. Battery levels in trip plans are estimates. Check the station operator's own app before you go.

Nằm Ngay Mé Phải is an independent project and is not affiliated with any vehicle maker or charging network. The app is available in Vietnamese and English.

Terms of use: https://namngaymephai.com/dieu-khoan/
```

## What's New (bản đầu tiên)

<!-- field: ios.vi.whatsnew | max: 4000 | unit: chars -->
```text
Bản đầu tiên trên App Store: bản đồ hơn 23.000 trạm sạc ô tô và xe máy điện, lên lịch trình theo mức pin, quán cà phê và quán ăn gần trạm.
```

<!-- field: ios.en.whatsnew | max: 4000 | unit: chars -->
```text
First release on the App Store: a map of 23,000+ EV charging stations for cars and motorbikes, battery-aware trip planning, and cafés and food near stations.
```

## Ghi chú cho người duyệt (App Review Information → Notes)

Viết bằng tiếng Anh, sửa lại cho đúng bản nộp:

```text
Nằm Ngay Mé Phải is a map of EV charging stations in Vietnam. All core features (map, filters, near me, trip planner) work without an account.

Sign-in is optional. It syncs saved stations and lets members contribute charger details, new stations, charging confirmations and camping reports, or claim a venue they manage (pilot: 50 venues in Ho Chi Minh City). A test account is provided above.

Location is requested only when the user taps “Gần tôi” (Near me) or asks for a route. It is used in the foreground only.

Account deletion: sign in, tap the avatar at the top, scroll to the end of the "Của tôi" tab and tap "Xóa tài khoản". [Only after testing on a real iPhone with the Apple key set in Firebase: For Apple accounts the app also revokes the Sign in with Apple token.]

User-generated content: display names on the leaderboard, details of member-submitted stations, and a storefront photo and opening hours for claimed venues. Charging confirmations and camping reports use fixed choices and are shown without names. Names are filtered, the flag next to a name reports and hides it, and names reported by several members are hidden for everyone. Submitted stations and storefront photos are reviewed before they appear. The camera and photo picker are used only when a venue owner attaches a storefront photo.

Station data comes from charging network operators, OpenStreetMap and community reports. The app is not affiliated with any charging network.
```
