import { HttpError, json, route, preflight } from '../../../server/lib.ts'
import { stationCommunity } from '../../../server/community.ts'

// Dữ liệu cộng đồng của một trạm, tải khi mở chi tiết trạm.
export const onRequestGet = route(async ({ env, params }) => {
  const id = String(params.id ?? '')
  if (!/^[a-z0-9]+(-[a-z0-9]+)+$/i.test(id) || id.length > 64) throw new HttpError(400, 'Mã trạm không hợp lệ')
  return json({ community: await stationCommunity(env, id) })
})

export const onRequestOptions = preflight
