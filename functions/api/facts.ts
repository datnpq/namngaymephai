import { edgeCached, json, route, preflight } from '../../server/lib.ts'
import { allFacts } from '../../server/community.ts'

// Lớp dữ liệu cộng đồng nhẹ để ghép vào danh sách trạm ở trình duyệt.
export const onRequestGet = route((context) => edgeCached(context, async () =>
  json({ facts: await allFacts(context.env) }, 200, { 'cache-control': 'public, max-age=120' })))

export const onRequestOptions = preflight
