import { HttpError, json, requireUser, route, preflight } from '../../server/lib.ts'
import { ensureUser, memberProfile, submitReport } from '../../server/community.ts'
import { validateReport } from '../../src/community/rules.ts'

// Gửi báo cáo số trụ & kW cho một trạm.
export const onRequestPost = route(async ({ request, env }) => {
  const user = await requireUser(request, env)
  const report = validateReport(await request.json().catch(() => null))
  if (typeof report === 'string') throw new HttpError(400, report)
  const outcome = await submitReport(env, user, report)
  const profile = await memberProfile(env, await ensureUser(env, user))
  return json({ ...outcome, profile })
})

export const onRequestOptions = preflight
