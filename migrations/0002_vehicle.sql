-- Xe của thành viên: chỉ mã dòng xe trong danh sách cố định (src/community/vehicles.ts).
ALTER TABLE users ADD COLUMN vehicle TEXT;
-- Hiện xe cạnh tên trên bảng xếp hạng: mặc định tắt, người dùng tự bật.
ALTER TABLE users ADD COLUMN vehicle_public INTEGER NOT NULL DEFAULT 0;
-- Đã nhận thưởng khai báo xe chưa (chỉ thưởng một lần).
ALTER TABLE users ADD COLUMN vehicle_bonus INTEGER NOT NULL DEFAULT 0;
CREATE INDEX IF NOT EXISTS idx_users_vehicle ON users (vehicle);
