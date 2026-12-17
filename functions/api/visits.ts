import { HttpError, json, requireUser, route, preflight } from '../../server/lib.ts'
import { readVisits, saveVisit, removeVisit } from '../../server/visits.ts'
import { parseVisit } from '../../src/community/visits.ts'

function station(request: Request) {
  const id = new URL(request.url).searchParams.get('station') ?? ''
  if (!/^[a-z0-9]+-[a-z0-9-]+$/i.test(id) || id.length > 64) throw new HttpError(400, 'Mã trạm không hợp lệ')
  return id
}

export const onRequestGet = route(async ({ request, env }) => {
  const id = station(request)
  const user = request.headers.has('authorization') ? await requireUser(request, env) : null
  return json(await readVisits(env, id, user?.uid))
})

export const onRequestPost = route(async ({ request, env }) => {
  const user = await requireUser(request, env)
  const id = station(request)
  const visit = parseVisit(await request.json().catch(() => null))
  if (!visit) throw new HttpError(400, 'Kiểm tra lại xe, cách thanh toán và quyền vào trạm.')
  await saveVisit(env, user, id, visit)
  return json(await readVisits(env, id, user.uid))
})

export const onRequestDelete = route(async ({ request, env }) => {
  const user = await requireUser(request, env)
  const id = station(request)
  await removeVisit(env, user.uid, id)
  return json(await readVisits(env, id, user.uid))
})

export const onRequestOptions = preflight
