# Đo lường Nằm Ngay Mé Phải

Từ 21/12/2026, dùng [GA4 của dự án](https://analytics.google.com/analytics/web/#/a420760590p570020549/reports/intelligenthome) cho trang chủ và bản đồ web. Tên miền phải là namngaymephai.com. Bản localhost, preview, tự động hóa có webdriver và bản Capacitor dùng địa chỉ cục bộ đều không gửi vào luồng web. Chưa triển khai đo qua SDK native.

## Link phát hành

Dùng đúng link khi cập nhật hồ sơ hoặc đăng bài. Đổi utm_campaign cho từng chiến dịch. utm_content có thể dùng mã bài viết, ví dụ post_01. Chỉ dùng chữ cái ASCII, số, gạch dưới hoặc gạch ngang, bắt đầu bằng chữ cái, tối đa 64 ký tự. Không thêm thông tin người nhận.

- [Unikorn](https://namngaymephai.com/?utm_source=unikorn&utm_medium=referral&utm_campaign=ev_map)
- [Facebook](https://namngaymephai.com/?utm_source=facebook&utm_medium=social&utm_campaign=ev_map)
- [Zalo](https://namngaymephai.com/?utm_source=zalo&utm_medium=social&utm_campaign=ev_map)
- [Threads](https://namngaymephai.com/?utm_source=threads&utm_medium=social&utm_campaign=ev_map)

Khi không có UTM, GA4 dùng nguồn giới thiệu nếu trình duyệt cung cấp. Đọc Traffic acquisition theo Session source / medium và Session campaign. Không quy Direct cho một kênh cụ thể. Không gắn UTM cho nút điều hướng nội bộ.

## Kiểm thử trên live

[Mở chế độ thử](https://namngaymephai.com/?analytics=off) trước khi thử trên trang thật. Đóng tab cũ đã bật Analytics. Cờ lưu cho từng trình duyệt trên thiết bị. [Bật lại](https://namngaymephai.com/?analytics=on) khi muốn được tính vào báo cáo. Nếu trình duyệt chặn bộ nhớ, cờ chỉ có hiệu lực trên URL đó. Dữ liệu lịch sử cần lọc Hostname bằng namngaymephai.com. Không loại được lượt thử cũ trên chính tên miền này.

## Đọc báo cáo

Xem Events theo Total users để biết số người dùng từng tính năng, Event count để biết số lần. Các cột tùy chỉnh cấp sự kiện gồm Mạng sạc, Loại bộ lọc, Giá trị bộ lọc, Lối vào tính năng, Kết quả tính pin, Lớp bản đồ. Dữ liệu mới cần thời gian xử lý. Không cộng page_view với screen_view để suy ra số lần tải web.

| Nhóm | Sự kiện | Cách hiểu |
| --- | --- | --- |
| Trang chủ | home_view, home_cta, home_to_app, home_to_directions | Xem trang, bấm CTA, vào app từ trang chủ, bấm chỉ đường trong lần mở app đó. Hai bước cuối dựa vào referrer cùng trang, có thể thiếu nếu bị ẩn. |
| Bản đồ | app_open, view_stations, view_cafes, view_food, detail_stations, detail_cafes, detail_food | Mở app, xem từng mục và mở chi tiết. select_content giữ để đối chiếu dữ liệu cũ. |
| Lọc | filter_all, filter_vinfast, filter_others, filter_vetc, clear_vetc, filter_brand, filter_station, filter_place, filter_radius, reset_filters | Xem charging_network với filter_brand và trip_filter. Chọn all là bỏ lọc. |
| Tìm và đi | near_me, near_me_off, search, search_area, route_preview, route_ready, route_error, get_directions, nearby_search | Chỉ đường là bấm mở Google Maps. Không chứng minh đã đến trạm. Search chỉ gửi độ dài. |
| Lớp và tiện ích | map_style, map_globe, map_cafes, map_locate, nearby_food, nearby_cafes, copy_coords, change_theme | Không gửi tọa độ. |
| Lịch trình | trip_open, trip_sample, trip_custom, trip_planned, trip_error, trip_filter, trip_radius, trip_add_stop, trip_remove_stop | Phân biệt yêu cầu và thành công. |
| Pin | battery_apply, battery_clear, battery_plan, trip_auto, trip_manual | plan_result gồm direct, charging, incomplete. Mỗi lần tính lại có thể phát sinh một sự kiện. |
| Báo trạm mới | station_submit_open, station_submit_existing, station_submit | entry_type là nơi mở form (list, empty, profile). station_submit chỉ gửi khi máy chủ nhận, outcome là created hoặc confirmed. Không gửi tên trạm, địa chỉ hay ghim. |
| Cộng đồng | community_open, leaderboard_open, select_vehicle, clear_vehicle, community_report, charge_login_prompt, charge_form_open, charge_confirm, charge_update, charge_remove, charge_submit_error | charge_confirm chỉ gửi sau khi xác nhận mới được máy chủ chấp nhận. Không dùng form_submit làm số lượt xác nhận. |
| Tài khoản | login, logout, delete_account, save_station, unsave_station, share | Tách lưu và bỏ lưu. |
| Cài đặt | pwa_install_click, pwa_guide, pwa_prompt_accepted, pwa_prompt_dismissed, pwa_install, pwa_open | Chỉ appinstalled tạo pwa_install. Trình duyệt thiếu sự kiện này có thể chỉ cho biết đã mở dạng standalone. |

## Phễu và quay lại

Trong Explore, dùng Funnel exploration theo thứ tự gián tiếp home_view → home_to_app → home_to_directions. Xem thêm app_open → detail_stations → get_directions. Người bấm chỉ đường ngay trên thẻ sẽ bỏ qua chi tiết. Không chia tổng lượt click cho số người để tính tỷ lệ.

Theo ngày Việt Nam, với nhóm bắt đầu ngày D lấy số người có return_d1 ngày D+1 chia số người có cohort_start ngày D. Làm tương tự với return_d7 và return_d30. Chỉ dùng nhóm đã đủ thời gian. Tính trên cùng bộ nhớ trình duyệt, không nối tài khoản hoặc thiết bị. Ngày đầu tính từ khi bản đo mới chạy. Mở lại nhiều lần trong ngày chỉ ghi một mốc. Không suy ngược các mốc từ dữ liệu cũ.
