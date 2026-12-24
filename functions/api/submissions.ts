import { HttpError, json, requireUser, route, preflight } from '../../server/lib.ts'
import { mySubmissions, submitStation } from '../../server/submissions.ts'
import { validateSubmission } from '../../src/community/submissions.ts'

// Trạm mới mình đã báo, kèm trạng thái duyệt.
export const onRequestGet = route(async ({ request, env }) => {
  const user = await requireUser(request, env)
  return json({ submissions: await mySubmissions(env, user.uid) })
})

// Báo một trạm chưa có trên bản đồ. Chưa công khai gì cho tới khi được duyệt.
export const onRequestPost = route(async ({ request, env }) => {
  const user = await requireUser(request, env)
  const submission = validateSubmission(await request.json().catch(() => null))
  if (typeof submission === 'string') throw new HttpError(400, submission)
  return json(await submitStation(env, user, submission), 201)
})

export const onRequestOptions = preflight
