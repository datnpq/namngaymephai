import { json, route, preflight } from '../../server/lib.ts'
import { approvedStations } from '../../server/submissions.ts'

// Trạm do cộng đồng góp đã được duyệt, để ghép vào danh sách trạm ở trình duyệt.
export const onRequestGet = route(async ({ env }) => {
  return json({ stations: await approvedStations(env) }, 200, { 'cache-control': 'public, max-age=300' })
})

export const onRequestOptions = preflight
