import { json, route, preflight } from '../../server/lib.ts'
import { leaderboard, vehicleStats } from '../../server/community.ts'

// Bảng xếp hạng công khai: tên hiển thị, điểm, cấp bậc, xe (nếu người đó cho hiện)
// và thống kê ẩn danh hãng xe của cả cộng đồng.
export const onRequestGet = route(async ({ env }) => {
  const [leaders, vehicles] = await Promise.all([leaderboard(env), vehicleStats(env)])
  return json({ leaders, vehicles }, 200, { 'cache-control': 'public, max-age=60' })
})

export const onRequestOptions = preflight
