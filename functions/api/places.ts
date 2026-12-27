import { route, preflight, requireUser, json, HttpError } from '../../server/lib.ts'
import { changeClaim, listings, myClaims } from '../../server/claims.ts'
import { pilot } from '../../src/community/pilot.ts'

export const onRequestGet = route(async ({ request, env }) => {
  const params = new URL(request.url).searchParams
  if (params.has('mine')) return json(await myClaims(env,(await requireUser(request, env)).uid))
  if (params.has('photo')) {
    const id = Number(params.get('photo'))
    if (!Number.isSafeInteger(id)) throw new HttpError(404,'Không có ảnh')
    const row = await env.DB.prepare("SELECT photo,place FROM place_claims WHERE id=? AND status='verified'")
      .bind(id).first<{photo:string;place:string}>()
    if (!row || !pilot.has(row.place)) throw new HttpError(404,'Không có ảnh')
    return new Response(Uint8Array.from(atob(row.photo), c => c.charCodeAt(0)), { headers: {
      'content-type':'image/jpeg', 'x-content-type-options':'nosniff', 'cache-control':'no-store',
      'content-security-policy':"default-src 'none'; sandbox"
    } })
  }
  return json(await listings(env))
})

export const onRequestPost = route(async ({request,env}) => {
  const user = await requireUser(request,env)
  if (Number(request.headers.get('content-length')) > 185000) throw new HttpError(413,'Ảnh quá lớn')
  const body = await request.json().catch(() => null)
  if (!body || typeof body !== 'object') throw new HttpError(400,'Yêu cầu không hợp lệ')
  return json(await changeClaim(env,user,body as Record<string,unknown>))
})

export const onRequestOptions = preflight
