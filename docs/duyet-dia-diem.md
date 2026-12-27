# Địa điểm của tôi · v1.3.0

Danh sách cố định trong `src/community/pilot.ts` gồm 25 quán cà phê và 25 quán ăn ở TP.HCM. Dữ liệu nền từ OpenStreetMap qua HOTOSM. Khoảng cách tính theo đường thẳng từ tọa độ, không bảo đảm còn kinh doanh hoặc đi bộ được. So khớp mã, tên và địa chỉ trước khi gắn quyền. Nếu nguồn đổi, kiểm tra chi nhánh trước khi cập nhật danh sách. Ảnh minh họa trong `public/pilot` từ Wikimedia Commons, tải ở kích thước 500 px. Nguồn, tác giả và giấy phép từng ảnh trong `src/data/pilot-photos.json`. Không coi ảnh minh họa là ảnh của quán.

## Quy trình duyệt thủ công

Đặt tài khoản Cloudflare của dự án theo CLAUDE.md. Từ thư mục gốc dùng Node 22.19 trở lên. Bỏ `--remote` nếu chạy trên D1 cục bộ đã áp dụng migration. Không đưa địa chỉ bằng chứng, ảnh chờ duyệt hoặc mã của chủ quán lên GitHub.

```powershell
node --experimental-strip-types scripts/review-places.mjs list --remote
node --experimental-strip-types scripts/review-places.mjs photo 12 --remote
```

1. Đối chiếu vị trí, tên chi nhánh và địa chỉ với nguồn độc lập. Xác định trang do chính quán quản lý từ nguồn đáng tin cậy trước khi mở. Không đăng nhập qua đường dẫn người gửi. Không nhận mã do người gửi nhắn riêng, bình luận, bài đăng của khách hoặc trang mới giả mạo.
2. Mở ảnh tạm trong môi trường an toàn. Kiểm tra ảnh đúng mặt tiền và biển hiệu, không có thông tin cá nhân, giấy tờ hay nội dung vi phạm. Xóa bản tạm sau khi xem.
3. Chỉ duyệt khi mã xuất hiện trong bài đăng của chính trang quán hoặc nội dung do quán quản lý, có căn cứ xác nhận người gửi được ủy quyền. Nếu nghi ngờ, liên hệ qua số độc lập của quán. Nếu tranh chấp, tạm dừng duyệt cho đến khi xác minh xong.
4. Thay số 12 và mã ví dụ bằng dữ liệu thực. Mỗi lệnh dưới đây là một lựa chọn riêng.

```powershell
node --experimental-strip-types scripts/review-places.mjs approve 12 LR-XXXXXXXX-XXXX --remote
node --experimental-strip-types scripts/review-places.mjs reject 12 --remote
node --experimental-strip-types scripts/review-places.mjs revoke 12 --remote
```

Duyệt đúng mã sẽ đóng các đơn khác của cùng chi nhánh. Từ chối, hủy hoặc thu hồi sẽ xóa ảnh và liên kết bằng chứng. Rà hàng đợi thường xuyên và từ chối hồ sơ không thể xác minh. Không yêu cầu gửi giấy tờ cá nhân, OTP hay mật khẩu. Tick xanh xác nhận quyền quản lý địa điểm trên ứng dụng, không đánh giá chất lượng dịch vụ hay xác lập quyền sở hữu pháp lý.
