# Xếp hạng nội dung và độ tuổi

App là bản đồ tiện ích: không có bạo lực, tình dục, cờ bạc, chất kích thích, lời lẽ thô tục, quảng cáo hay mua bán. Điểm duy nhất cần cân nhắc là **nội dung do người dùng tạo**: tên hiển thị trên bảng xếp hạng công khai, số liệu trạm, xác nhận sạc và camping, ảnh mặt tiền và giờ mở cửa của quán.

Trả lời giống nhau trên hai cửa hàng. Hai nơi trả lời lệch nhau là lý do hay bị hỏi lại.

## App Store (bộ câu hỏi Age Rating)

Điền tại App Store Connect → App Information → Age Rating.

| Câu hỏi | Trả lời | Ghi chú |
| --- | --- | --- |
| Parental Controls | Không | |
| Age Assurance | Không | |
| Unrestricted Web Access | Không | Liên kết ngoài mở bằng trình duyệt của máy, app không có trình duyệt bên trong. Kiểm lại trên bản iOS thật |
| User-Generated Content | **Có** | Tên hiển thị, số liệu trạm, xác nhận sạc và camping, ảnh mặt tiền và giờ mở cửa của quán do người dùng góp, hiện công khai. Chỉ khi bật đăng nhập |
| Social Media | Không | Không có bảng tin, không theo dõi nhau |
| Messaging and Chat | Không | |
| Shared Location | Không | Vị trí không được chia sẻ với người dùng khác |
| Advertising | Không | |
| Profanity, Horror, Alcohol/Tobacco/Drugs, Dating | Không có | |
| Medical or Treatment Information, Health or Wellness Topics | Không có | |
| Mature or Suggestive Themes, Sexual Content or Nudity | Không có | |
| Cartoon, Realistic Violence, Guns or Other Weapons | Không có | |
| Gambling, Simulated Gambling, Loot Boxes | Không có | |
| Contests | Không có | Bảng xếp hạng chỉ có điểm và cấp bậc, không có giải thưởng. Nếu sau này có trao thưởng, sửa câu này |

**Kết quả dự kiến: 4+.** Theo bảng của Apple, nội dung do người dùng tạo vẫn nằm trong mức 4+. Tại Việt Nam, Apple hiển thị thêm mức theo Nghị định 147; với các câu trả lời trên, mức tương ứng là **00+**. Mức thật do Apple tính sau khi điền, chưa kiểm được trước.

Nếu bản phát hành chưa bật đăng nhập, trả lời User-Generated Content là **Không**.

## CH Play (bộ câu hỏi IARC)

Điền tại Play Console → Policy → App content → Content rating. Chưa xem được bộ câu hỏi thật (chỉ hiện trong console); các dòng dưới ghi theo cấu trúc quen thuộc của IARC, câu chữ có thể khác.

| Câu hỏi | Trả lời |
| --- | --- |
| Email liên hệ | `[[CONTACT_EMAIL]]` |
| Loại app | Utility, Productivity, Communication, or Other (không phải Game, không phải Social Networking) |
| Bạo lực, nội dung gây sợ hãi | Không |
| Tình dục, khoả thân | Không |
| Cờ bạc, kể cả mô phỏng | Không |
| Lời lẽ thô tục, hài tục | Không |
| Rượu bia, thuốc lá, ma tuý | Không |
| Người dùng có tương tác hoặc trao đổi nội dung với nhau không? | **Có** khi bật đăng nhập (tên hiển thị, số liệu trạm, xác nhận sạc và camping, ảnh và giờ mở cửa của quán). Không có trò chuyện |
| App có chia sẻ vị trí hiện tại của người dùng với người dùng khác không? | Không |
| App có cho mua hàng hoá số không? | Không |
| App có cho truy cập internet không giới hạn (trình duyệt) không? | Không |

**Kết quả dự kiến:** mức thấp nhất của mỗi hệ thống (Everyone, PEGI 3, …), có thể kèm nhãn “Users Interact”.

## Đối tượng người dùng

- Play Console → Target audience: chọn **từ 18 tuổi trở lên**. App dành cho người lái xe. Chọn nhóm dưới 13 sẽ kéo theo chính sách Families.
- App Store: không đưa app vào danh mục Kids.
- Trang chính sách đã ghi dịch vụ không hướng tới trẻ em (mục 9).

## Rủi ro cần chủ dự án quyết định

**Guideline 1.2 của Apple** đòi app có nội dung do người dùng tạo phải có đủ bốn thứ. Hiện trạng trong mã:

| Apple đòi | Hiện có | Thiếu |
| --- | --- | --- |
| Cách lọc nội dung phản cảm trước khi đăng | `src/community/nickname.ts` lọc từ tục, mạo danh, liên kết, số điện thoại trong tên hiển thị. Trạm mới phải duyệt mới hiện. Ảnh quán phải duyệt tay mới hiện (`scripts/review-places.mjs`) | |
| Cách báo cáo nội dung xúc phạm, và phản hồi kịp thời | Nút lá cờ cạnh tên trên bảng xếp hạng; đủ 3 người báo thì tự ẩn | Xem `node scripts/review-names.mjs --remote` đều đặn, vì chưa có thông báo tự động. Ảnh quán có liên kết "Báo ảnh sai" ngay dưới ảnh, dẫn tới trang liên hệ; gỡ ảnh bằng cách thu hồi quyền quản lý: `node --experimental-strip-types scripts/review-places.mjs revoke <id> --remote` (lấy id bằng `list`) |
| Chặn người dùng lạm dụng | Người báo thấy tên ẩn ngay; `review-names.mjs block` khoá tài khoản | Người bị khoá xoá tài khoản rồi đăng ký lại vẫn vào được |
| Thông tin liên hệ công khai | Trang tác giả trên Unikorn | Email thật |

Chính sách nội dung do người dùng tạo của Google Play cũng có yêu cầu tương tự (điều khoản sử dụng, cách báo cáo, cách chặn). Chưa đối chiếu trang đó; xem trước khi nộp.

## Nguồn

- Mức tuổi và bộ câu hỏi của Apple, gồm phần Việt Nam: https://developer.apple.com/help/app-store-connect/reference/app-information/age-ratings-values-and-definitions
- App Review Guidelines, mục 1.2: https://developer.apple.com/app-store/review/guidelines/
