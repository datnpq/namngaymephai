import { edgeCached, json, route, preflight } from '../../server/lib.ts'
import { approvedStations } from '../../server/submissions.ts'

// Trạm do cộng đồng góp đã được duyệt, để ghép vào danh sách trạm ở trình duyệt.
export const onRequestGet = route((context) => edgeCached(context, async () =>
  json({ stations: await approvedStations(context.env) }, 200, { 'cache-control': 'public, max-age=300' })))

export const onRequestOptions = preflight
