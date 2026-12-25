import { json, requireUser, route, preflight } from '../../server/lib.ts'
import { reportName } from '../../server/community.ts'

// Báo cáo tên hiển thị không phù hợp trên bảng xếp hạng.
export const onRequestPost = route(async ({ request, env }) => {
  const user = await requireUser(request, env)
  const body = (await request.json().catch(() => null)) as { target?: unknown } | null
  return json(await reportName(env, user, body?.target))
})

export const onRequestOptions = preflight
