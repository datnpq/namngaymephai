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

Bộ cài đặt tool ở %LOCALAPPDATA%\TramEVDaily, cài playwright-core và thử tối đa 2 ghim mỗi layer trước khi tạo hoặc cập nhật tác vụ NNMP-TramEV-Daily. Với -RunNow, bộ cài chạy trọn một lượt sau khi thử 10 ghim. Nếu có lỗi, lịch mới sẽ chưa được tạo. Bỏ -RunNow nếu muốn đợi đến lịch. Lịch tính theo giờ máy, chỉ chạy trong phiên người dùng đã đăng nhập. Máy phải có mạng. Windows được yêu cầu chạy bù nếu lỡ lịch. Không cần giữ tab Chrome mở. Không nên chạy thủ công song song với tác vụ.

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

Nếu có lỗi, kiểm tra .log và reasons, thử chạy node "$env:LOCALAPPDATA\TramEVDaily\scripts\tramev-daily\daily.cjs" --test. Tool cần nhãn checkbox theo năm layer, Marker API, bảng chi tiết bằng tiếng Việt hoặc tiếng Anh và Chrome hỗ trợ CDP. Nếu gặp trang đồng ý, CAPTCHA, bản đồ riêng tư, lớp ẩn còn trả về ghim, hoặc giao diện đổi nhãn, cần kiểm tra thủ công. Không dùng tool để vượt chặn truy cập. Dữ liệu Việt Nam thiếu tọa độ trong bảng được đánh dấu no-panel-coordinates. Với lớp quốc tế tool yêu cầu tọa độ trong bảng khớp ghim.

Bộ test cục bộ mô phỏng DOM, không thay cho thử nghiệm trên Chrome. Các file dữ liệu riêng không nằm trong mã nguồn.

## Ghép vào Nằm Ngay Mé Phải

Bộ cài sao chép public/data/stations.json của lần cài đặt làm dữ liệu gốc. Chạy lại bộ cài từ mã nguồn mới để thay bản gốc khi các nguồn khác cập nhật. Mỗi ngày chỉ làm mới nguồn Trạm EV. Trong thư mục dữ liệu, stations.json là bản ghép để kiểm tra và *.review.json chứa nhóm cổng, trạm gần, ID đã khớp và lý do cần rà soát. Tool không tự gửi file lên mạng.

Bộ ghép giữ ID và thông số chính thức, chỉ bổ sung công suất cho một ứng viên cùng thương hiệu trong 25 m khi không có thông tin công suất hay trụ. Điểm cách mọi trạm trên 100 m và biết thương hiệu có thể thêm với trạng thái chưa rõ. Ghim cùng tọa độ nhưng khác tên hoặc nhà vận hành, nhãn Tiền mặt/Other CPO và các ca không chắc được đưa vào báo cáo. Không suy số trụ từ số cổng hoặc dòng điện từ GB/T.

Để chạy lại toàn bộ nguồn trong repo, từ thư mục gốc, dùng PowerShell như sau. Các biến chỉ dùng trong khối lệnh này. Nếu không truyền TRAMEV_SNAPSHOT, quy trình cũ vẫn dùng dữ liệu gốc.

```powershell
$dir = Join-Path $env:LOCALAPPDATA 'TramEVDaily\data'
try {
  $env:TRAMEV_SNAPSHOT = Join-Path $dir 'latest.json'
  $env:TRAMEV_OUTPUT = Join-Path $dir 'rebuilt-stations.json'
  $env:TRAMEV_REPORT = Join-Path $dir 'rebuilt-review.json'
  node scripts/build-stations.mjs
} finally {
  Remove-Item Env:TRAMEV_SNAPSHOT,Env:TRAMEV_OUTPUT,Env:TRAMEV_REPORT -ErrorAction SilentlyContinue
}
```

Chỉ dùng snapshot đã kiểm tra. V4 cũ thiếu layer và quốc gia nên cần xác minh quốc gia trước khi nhập. File chứa ghim lỗi, bản chạy thử và bản quét thiếu không được dùng làm nguồn. Để kiểm thử riêng bộ ghép, chạy node scripts/tramev-daily/integration.test.mjs.
