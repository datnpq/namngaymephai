import { edgeCached, json, route, preflight } from '../../server/lib.ts'
import { leaderboard, monthlyHunters, vehicleStats } from '../../server/community.ts'

// Bảng xếp hạng công khai: tên hiển thị, điểm, cấp bậc, xe (nếu người đó cho hiện), thợ săn trụ trong tháng
// và thống kê ẩn danh hãng xe của cả cộng đồng.
export const onRequestGet = route((context) => edgeCached(context, async () => {
  const { env } = context
  const [leaders, hunters, vehicles] = await Promise.all([leaderboard(env), monthlyHunters(env), vehicleStats(env)])
  return json({ leaders, hunters, vehicles }, 200, { 'cache-control': 'public, max-age=60' })
}))

export const onRequestOptions = preflight
