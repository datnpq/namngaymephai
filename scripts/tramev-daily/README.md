# Trạm EV Daily

Tool chạy riêng trên Windows, đọc bản đồ My Maps công khai bằng Chrome. Chỉ thu thập ghim hiện trên bản đồ. Không đăng nhập, không đưa dữ liệu về GitHub hay tự cập nhật website. Hãy kiểm tra quyền sử dụng trước khi phát hành lại dữ liệu.

## Cài đặt

Cần Chrome, Git, Windows PowerShell, Node.js 22 trở lên và npm. Chạy bằng tài khoản Windows dùng hằng ngày. Nếu đã có mã nguồn nhánh này, mở PowerShell tại thư mục chứa README này và chạy hai lệnh cuối.

```powershell
git clone --depth 1 --single-branch --branch tools/tramev-daily https://github.com/datnpq/namngaymephai.git nnmp-daily
Set-Location nnmp-daily\scripts\tramev-daily
node .\test.cjs
powershell.exe -NoProfile -File .\install.ps1 -At 05:30 -RunNow
```

Bộ cài đặt tool ở %LOCALAPPDATA%\TramEVDaily, cài playwright-core và thử tối đa 2 ghim mỗi layer trước khi tạo hoặc cập nhật tác vụ NNMP-TramEV-Daily. Bỏ -RunNow nếu muốn đợi đến lịch. Lịch tính theo giờ máy, chỉ chạy trong phiên người dùng đã đăng nhập. Máy phải có mạng. Windows được yêu cầu chạy bù nếu lỡ lịch. Không cần giữ tab Chrome mở. Không nên chạy thủ công song song với tác vụ.

## Kiểm tra và quản lý

```powershell
Get-ScheduledTaskInfo -TaskName NNMP-TramEV-Daily
Invoke-Item "$env:LOCALAPPDATA\TramEVDaily\data"
Start-ScheduledTask -TaskName NNMP-TramEV-Daily
Disable-ScheduledTask -TaskName NNMP-TramEV-Daily
Unregister-ScheduledTask -TaskName NNMP-TramEV-Daily
```

Chọn từng lệnh tương ứng với xem trạng thái, mở thư mục, chạy ngay, tạm ngưng hoặc bỏ lịch. Bỏ lịch vẫn giữ file. Cài lại với -At HH:mm để thay đổi giờ. Mã thoát 1 là lần chạy cần kiểm tra.

## Đọc kết quả

Tên file mang thời gian UTC. Mỗi lần chạy bắt đầu lại từ đầu vì thứ tự marker có thể đổi. File .jsonl lưu lần lượt kết quả để cứu dữ liệu khi gián đoạn. File .json có stations, failed và reasons. rawText giữ nội dung cần đối chiếu, rawCandidate có thể là bảng của ghim trước nên chỉ dùng để xem xét. Lần thử có hậu tố -test. File .log ghi kết quả từng layer. Các bản chụp cũ được giữ trên máy, nên theo dõi dung lượng.

latest.json chỉ thay khi quét đủ năm layer, tối thiểu 1.000 ghim theo quy mô ban đầu, không lỗi, không mất hơn 5% mỗi layer hoặc hơn 5% tổng vị trí cũ. Đây là ngưỡng cảnh báo, không bảo đảm nguồn đầy đủ. Nếu nguồn thực sự giảm quá ngưỡng, kiểm tra bản mới và sao lưu rồi đổi tên latest.json để lập mốc mới. Không dùng cách này khi dữ liệu lỗi.

File .changes.json đối chiếu với lần thành công ngay trước. Lần đầu tất cả đều là added. So khớp theo layer và tọa độ chính xác, giữ nhiều ghim tại cùng vị trí. changed phản ánh tên, nhãn vận hành, địa chỉ hoặc cổng. Đổi tọa độ tạo một unseen và một added. unseen chỉ có nghĩa lần này không thấy ghim. Không tự xóa trạm. Quốc gia lấy từ layer, không suy từ ngôn ngữ. operator giữ nguyên nhãn nguồn, có thể là Tiền mặt hay Other CPO. Không tự suy công suất khi thiếu.

## Khi Google đổi giao diện

Nếu có lỗi, kiểm tra .log và reasons, thử chạy node "$env:LOCALAPPDATA\TramEVDaily\daily.cjs" --test. Tool cần nhãn checkbox theo năm layer, Marker API, bảng chi tiết bằng tiếng Việt hoặc tiếng Anh và Chrome hỗ trợ CDP. Nếu gặp trang đồng ý, CAPTCHA, bản đồ riêng tư, lớp ẩn còn trả về ghim, hoặc giao diện đổi nhãn, cần kiểm tra thủ công. Không dùng tool để vượt chặn truy cập. Dữ liệu Việt Nam thiếu tọa độ trong bảng được đánh dấu no-panel-coordinates. Với lớp quốc tế tool yêu cầu tọa độ trong bảng khớp ghim.

Bộ test cục bộ mô phỏng DOM, không thay cho thử nghiệm trên Chrome. Các file dữ liệu riêng không nằm trong mã nguồn.
