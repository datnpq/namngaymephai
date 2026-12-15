import { json, route, preflight } from '../../server/lib.ts'
import { allFacts } from '../../server/community.ts'

// Lớp dữ liệu cộng đồng nhẹ để ghép vào danh sách trạm ở trình duyệt.
export const onRequestGet = route(async ({ env }) => {
  return json({ facts: await allFacts(env) }, 200, { 'cache-control': 'public, max-age=120' })
})

export const onRequestOptions = preflight
