import { json, route } from '../../server/lib.ts'
import { leaderboard } from '../../server/community.ts'

// Bảng xếp hạng công khai: chỉ tên hiển thị, điểm và cấp bậc.
export const onRequestGet = route(async ({ env }) => {
  return json({ leaders: await leaderboard(env) }, 200, { 'cache-control': 'public, max-age=60' })
})
