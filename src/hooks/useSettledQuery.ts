import { useEffect, useState } from 'react'

/**
 * Chữ tìm kiếm sau khi ngừng gõ một nhịp. Ô nhập vẫn hiện chữ ngay; việc lọc ~24.000 trạm, vẽ lại
 * danh sách và nạp lại bản đồ chỉ chạy một lần cho cả từ thay vì mỗi phím. Xóa trống thì áp dụng ngay.
 */
export function useSettledQuery(query: string, ms = 200): string {
  const [settled, setSettled] = useState(query)
  const empty = query.trim() === ''
  useEffect(() => {
    if (empty) return setSettled(query)
    const timer = setTimeout(() => setSettled(query), ms)
    return () => clearTimeout(timer)
  }, [query, empty, ms])
  return empty ? '' : settled
}
