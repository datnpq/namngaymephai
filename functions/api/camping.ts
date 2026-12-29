import { edgeCached, HttpError, json, requireUser, route, preflight } from '../../server/lib.ts'
import { readCamp, saveCamp } from '../../server/camping.ts'
import { parseCamp } from '../../src/community/camping.ts'
import { campIds } from '../../server/campIds.ts'

function siteOf(request: Request) {
  const site = new URL(request.url).searchParams.get('site')
  if (!site || !campIds.has(site)) throw new HttpError(400,'Không tìm thấy điểm cắm trại.')
  return site
}

export const onRequestGet = route(async (context) => {
  const {request, env} = context
  if (!new URL(request.url).searchParams.has('site')) {
    return edgeCached(context, async () => json(await readCamp(env), 200, {'cache-control':'public, max-age=60'}))
  }
  const site = siteOf(request)
  const user = request.headers.has('authorization') ? await requireUser(request,env) : null
  return json(await readCamp(env, site, user?.uid))
})
export const onRequestPost = route(async ({request, env}) => {
  const user = await requireUser(request,env)
  const site = siteOf(request)
  const report = parseCamp(await request.json().catch(() => null))
  if (!report) throw new HttpError(400,'Chọn ít nhất một thông tin bạn biết rõ.')
  await saveCamp(env,user,site,report)
  return json(await readCamp(env,site,user.uid))
})
export const onRequestDelete = route(async ({request, env}) => {
  const user = await requireUser(request,env)
  const site = siteOf(request)
  await env.DB.prepare('DELETE FROM camp_reports WHERE site=? AND uid=?').bind(site,user.uid).run()
  return json(await readCamp(env,site,user.uid))
})
export const onRequestOptions = preflight
