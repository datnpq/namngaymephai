# Khảo sát mạng sạc Việt Nam · 14/12/2026

## Bổ sung ngày 25/12/2026 · Trạm EV

[Bản đồ Trạm EV](https://www.google.com/maps/d/viewer?mid=1g0aGaoWQjuDEJrJmjRVNVsnKxKMq778) có 304 ghim Type 2, 16 ghim GB/T và 592 ghim CCS2 tại Việt Nam. Đây là bản đồ cộng đồng, chưa xác nhận giấy phép dữ liệu mở. Chỉ đối chiếu thông tin thực tế, không lấy hình ảnh, thông tin liên hệ hay mô tả. Hai lớp Campuchia và Lào nằm ngoài tập trạm Việt Nam đang kiểm thử.

- Đợt này thêm 134 điểm, bổ sung cấu hình cổng cho 234 điểm. Giữ nguồn chính thức, không gán trạng thái hoạt động hoặc quyền sạc công cộng. Các điểm gần nhau khác mạng có thể cùng một bãi.
- `scripts/raw/tramev.json` lưu các dòng đã chọn theo thứ tự tên, vĩ độ, kinh độ, nhãn vận hành, tỉnh, cấu hình cổng và ID cũ nếu chỉ bổ sung. Đã gộp AC và DC ở cùng điểm Lộc Phát, bỏ các ghim hỗ trợ cá nhân, trùng tên khác cách viết hoặc còn nghi vấn. Đối chiếu tỉnh theo tên và tọa độ cho 9 điểm, gồm Ford Bình Định (Gia Lai) và MG Láng Hạ (Hà Nội).
- Chạy `node scripts/build-stations.mjs`. Khi cập nhật, giữ nguyên tên và tọa độ trong khóa ID của điểm đã phát hành hoặc thêm bí danh nếu cần sửa. Không suy ra số trụ từ số cổng. Nhãn “Tiền mặt” đưa vào nhóm chưa rõ mạng. Biểu tượng chữ là ký hiệu do ứng dụng tạo.

## Đợt đầu · 14/12/2026

Bản thử nghiệm tăng từ 23.220 lên 23.476 điểm. Trong đó 420 điểm có nhãn khác VinFast, bao gồm cả các điểm chưa rõ mạng. Đây là số bản ghi sau khi đối chiếu, có thể còn nhiều mạng cùng một bãi xe.

## Nguồn đã nhập

| Danh mục | Bản ghi | Phạm vi |
|---|---:|---|
| [TMT-EGREEN](https://www.tmt-egreen.com/tim-kiem-tram-sac-gan-nhat#oto) | 65 | Ô tô. Loại mã 68 vì địa chỉ và tọa độ không khớp. Đối chiếu 33 mục với [bảng thông số](https://www.tmt-egreen.com/ban-do-tram-sac-tmt-egreen-theo-tinh). |
| [Hoàng Minh EV](https://hoangminhev.com/#ban-do) | 37 | HM Charging. Một số địa chỉ chỉ đến cấp tỉnh. |
| [FUTA EV Power](https://futaev.vn/) | 16 | Giữ vị trí, chưa quy đổi số trạm thành số cổng. |
| [EVIA](https://eviahcx.com/tong-hop-mang-luoi-tram-sac-o-to-dien-evia-tphcm-cu-chi-va-tay-ninh-6) | 8 | Củ Chi 2 cập nhật mã dl-29132, tăng ròng 7. Bỏ Bình Chánh vì liên kết dẫn sang VinFast. |
| [ESKY Charge](https://eskycorp.vn/2026/05/13/tram-sac-esky-mo-rong-ban-do-sac-xanh-chao-mung-4-diem-sac-moi/) | 4 | Đợt công bố tháng 5, chưa bao phủ toàn mạng. |
| [Omoda & Jaecoo](https://omodajaecoo.vn/showroom) | 80 | Chọn từ lớp trạm sạc, gồm cả EBOOST, Charge+, Bit Charge, Rabbit EVC và EV Pay. |
| [Dongfeng](https://dongfengcar.vn/showroom-va-tram-sac/) | 47 | Chọn các điểm có cờ trạm sạc. Có cả địa điểm của hãng xe khác. |

Các tệp trong scripts/raw là danh sách đã tuyển chọn. Dùng node scripts/build-stations.mjs để dựng lại từ dữ liệu cục bộ. Ngày ghi nhận là ngày khảo sát nguồn, không phải ngày kiểm tra thực địa. Một số tỉnh của TMT và Omoda & Jaecoo được ước lượng theo trạm lân cận, cần rà lại vùng giáp ranh. Quyền vào, trạng thái trụ trống và khả năng thanh toán chưa được xác nhận trực tiếp. Kiểm tra quyền tái sử dụng trước khi phát hành.

## Showroom và thanh toán

Có 46 điểm gắn hãng xe, gồm 22 BYD, 6 Wuling, 2 mỗi hãng Dongfeng, Geely, Volvo, Omoda & Jaecoo và 10 điểm hãng khác. Lọc theo hãng xe chỉ tìm điểm đặt. Không dùng bộ lọc này để kết luận xe tương thích. [Rabbit EVC](https://rabbitevc.vn/geely-x-rabbit-evc-chinh-thuc-public-3-tren-tong-50-tram-sac-xe-dien-tai-showroom/) từng thông báo mở cho khách ngoài tại Geely Đà Nẵng và Phú Mỹ Hưng. Cần xác nhận lại với đại lý.

[VETC công bố ngày 27/11](https://vetc.com.vn/ke%CC%81t-no%CC%81i-them-evsafe-va%CC%80-evg-vetc-bao-phu%CC%89-tren-65-mang-luoi-tram-sac-mo-tai-viet-nam-thong-qua-eroaming-n449.html) 434 trạm, 507 trụ. Bộ lọc hiện có EBOOST (57), Rabbit EVC (15), ESKY Charge (4). Còn thiếu danh mục theo từng trạm của ChargeLink, Ford Việt Nam, SmartCharge, NVCharge, EVsafe và EVG. [Charge+ mới có biên bản ghi nhớ](https://vetc.com.vn/vetc-tai-vietnam-mobility-show-2026%3A-lan-toa-tien-ich-cho-chu-xe-mo-rong-he-sinh-thai-sac-da-thuong-hieu-n452.html). Tra cứu từng trụ theo [hướng dẫn VETC](https://vetc.com.vn/huong-dan-su-dung-tinh-nang-vetc-tram-sac-tren-ung-dung-vetc-n361.html).

## Ưu tiên khảo sát tiếp

1. Ưu tiên danh sách VETC được phép đồng bộ có mã trạm, mã trụ, tọa độ, mạng, giờ, quyền vào và ngày hiệu lực. Đối chiếu từng điểm trước khi gắn nhãn quét QR. Không lấy 434 trừ 76 để suy ra số trạm còn thiếu.
2. Đối chiếu [Ford](https://www.ford.com.vn/showroom/electric/ev-charging-stations/) và [Lynk & Co](https://lynkco.com.vn/vetc-mo-rong-mang-luoi-tram-sac-gia-tang-tien-ich-cho-nguoi-dung-lynk-co) theo từng showroom. Chính sách dành cho chủ xe chưa đủ để kết luận về quyền vào. Không nhập hàng loạt từ [Trạm EV](https://tramev.vn/vi/terms-of-service).
3. [SCPAY](https://scpay.vn/), [NVCharge](https://play.google.com/store/apps/details?hl=vi&id=com.HaiAnh.NVCharge) và [E Charge VN](https://apps.apple.com/vn/app/e-charge-vn/id6808278485) cần danh mục tọa độ. Chưa đồng nhất SCPAY với SmartCharge. EVION Villa An Phú Đông đang có mã evc-3792 của EverCharge. Chưa đủ bằng chứng để tách EVION thành mạng riêng hoặc ghép vào EV-One.

## Đợt 24/12/2026

Tăng từ 23.814 lên 23.836 điểm, ngoài VinFast từ 758 lên 780. Chỉ dùng trang công khai của chính nhà mạng, không lấy từ ứng dụng tìm trạm khác.

- Thêm trạm: [Bit Charge](https://bitcharge.com.vn/ban-do-tram-sac/) 12, [TMT-EGREEN](https://www.tmt-egreen.com/tim-kiem-tram-sac-gan-nhat) 5, [Hoàng Minh EV](https://hoangminhev.com/#ban-do) 4, [FUTA EV](https://futaev.vn/) 1. TMT mới đọc 50 trạm trang hiện sẵn, trạm cũ vắng mặt ở đó không có nghĩa là đã đóng.
- Chỉ bổ sung địa chỉ hoặc công suất: EV Pay, SCPAY, NVCharge, PV Power, Fascha.
- Không dùng vì điều khoản hoặc robots.txt: EBOOST, ESKY Charge, ChargeLink, EVIA, EVsafe, EV-One (trang ứng dụng), Lynk & Co. Cần xin phép trước khi nhập tiếp, và rà lại dữ liệu ESKY, ChargeLink, EVIA đã nhập trước đây.
- Không có danh sách kèm tọa độ dùng được: EverCharge (chỉ có API nội bộ), Rabbit EVC (trang lỗi 502), Power Max. BYD, Ford, Porsche, Audi chặn truy cập.
- Các trạm có tên nhưng thiếu tọa độ chưa được nhập, không đoán vị trí.
