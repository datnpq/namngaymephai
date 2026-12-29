# Listing trên CH Play

Dán từng khối vào Play Console → Grow → Store presence → Main store listing. Ngôn ngữ mặc định nên là **Tiếng Việt (vi)**, thêm bản dịch **English (en-US)**.

Giới hạn: tên 30 ký tự, mô tả ngắn 80, mô tả đầy đủ 4000. Dòng chú thích `<!-- field: ... -->` phía trên mỗi khối là để `check-listing.mjs` kiểm độ dài; đừng xoá.

| Mục | Giá trị đề xuất |
| --- | --- |
| Loại | App |
| Danh mục | Maps & Navigation (Bản đồ và dẫn đường) |
| Thẻ | Maps & Navigation; cân nhắc thêm Auto & Vehicles |
| Miễn phí hay trả phí | Miễn phí |
| Có quảng cáo | Không |
| Email liên hệ | `[[CONTACT_EMAIL]]` |
| Website | https://namngaymephai.com/ |
| Chính sách bảo mật | https://namngaymephai.com/chinh-sach-bao-mat/ |

## Lưu ý về câu chữ

- Số liệu lấy từ `public/data/` ngày 16/12/2026: 23.814 trạm, 23 mạng sạc, 8.459 quán cà phê, 12.353 quán ăn. Listing ghi số làm tròn xuống để không phải sửa mỗi lần dữ liệu đổi.
- Không viết “trụ trống theo thời gian thực” hay “dùng không cần mạng”: app không có hai thứ đó.
- Hai gạch đầu dòng về đăng nhập và mục Cộng đồng chỉ đúng khi bản phát hành bật `VITE_ENABLE_LOGIN=1`. Nếu chưa bật, bỏ các dòng đó.
- Tên hãng, mạng sạc chỉ nhắc để mô tả bộ lọc, kèm câu “không liên kết”. Đừng đưa tên hãng khác vào tên app hay mô tả ngắn.

## Tiếng Việt (vi)

### Tên app

<!-- field: play.vi.title | max: 30 | unit: chars -->
```text
Nằm Ngay Mé Phải: Trạm sạc EV
```

### Mô tả ngắn

<!-- field: play.vi.short | max: 80 | unit: chars -->
```text
Bản đồ trạm sạc ô tô, xe máy điện khắp Việt Nam. Lên lịch trình theo mức pin.
```

### Mô tả đầy đủ

<!-- field: play.vi.full | max: 4000 | unit: chars -->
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
• Mở chỉ đường trong Google Maps bằng một chạm

ĐỢI SẠC, GHÉ QUÁN NÀO?
• Hơn 8.000 quán cà phê và hơn 12.000 quán ăn
• Tìm quán gần trạm sạc hoặc ngay trên tuyến đi

LƯU VÀ CHIA SẺ
• Bấm trái tim để lưu trạm quen
• Đăng nhập Google để đồng bộ trạm đã lưu giữa các máy
• Gửi liên kết trạm cho bạn bè, người thân

CỘNG ĐỒNG MÉ PHẢI
• Góp số trụ và công suất cho những trạm còn thiếu thông tin
• Nhận điểm, lên cấp từ Lính mới tới Trùm sò và ghi tên trên bảng xếp hạng

BẢN ĐỒ DỄ NHÌN
• Giao diện sáng, tối và ảnh vệ tinh
• Biểu tượng riêng cho từng mạng sạc, nhìn là nhận ra

LƯU Ý
Thông tin trạm mang tính tham khảo và có thể đã thay đổi. Ứng dụng không hiển thị trụ đang trống hay đang bận. Mức pin trên lịch trình là ước tính. Trước khi đi, hãy kiểm tra trên ứng dụng của nhà vận hành trạm.

Nằm Ngay Mé Phải là dự án độc lập, không liên kết với hãng xe hay mạng sạc nào. Ứng dụng miễn phí và không có quảng cáo.

Chính sách bảo mật: https://namngaymephai.com/chinh-sach-bao-mat/
Điều khoản sử dụng: https://namngaymephai.com/dieu-khoan/
```

## English (en-US)

### App name

<!-- field: play.en.title | max: 30 | unit: chars -->
```text
Nằm Ngay Mé Phải: EV Charging
```

### Short description

<!-- field: play.en.short | max: 80 | unit: chars -->
```text
Map of EV charging stations across Vietnam. Plan trips around your battery.
```

### Full description

<!-- field: play.en.full | max: 4000 | unit: chars -->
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
• Open turn-by-turn directions in Google Maps with one tap

SOMEWHERE TO GO WHILE YOU CHARGE
• More than 8,000 cafés and more than 12,000 places to eat
• Find stops near a station or along your route

SAVE AND SHARE
• Tap the heart to save the stations you use
• Sign in with Google to sync saved stations across devices
• Share a station link with friends and family

COMMUNITY
• Add charger counts and power for stations that are missing details
• Earn points, level up and appear on the leaderboard

AN EASY-TO-READ MAP
• Light, dark and satellite styles
• A distinct pin for each charging network

PLEASE NOTE
Station information is for reference and may have changed. The app does not show live charger availability. Battery levels in trip plans are estimates. Check the station operator's own app before you go.

Nằm Ngay Mé Phải is an independent project and is not affiliated with any vehicle maker or charging network. The app is free and has no ads. The app is available in Vietnamese and English.

Privacy policy: https://namngaymephai.com/chinh-sach-bao-mat/
Terms of use: https://namngaymephai.com/dieu-khoan/
```

## Có gì mới (bản đầu tiên)

<!-- field: play.vi.whatsnew | max: 500 | unit: chars -->
```text
Bản đầu tiên trên CH Play: bản đồ hơn 23.000 trạm sạc ô tô và xe máy điện, lên lịch trình theo mức pin, quán cà phê và quán ăn gần trạm.
```

<!-- field: play.en.whatsnew | max: 500 | unit: chars -->
```text
First release on Google Play: a map of 23,000+ EV charging stations for cars and motorbikes, battery-aware trip planning, and cafés and food near stations.
```
