import { HttpError, json, requireUser, route, preflight } from '../../server/lib.ts'
import { ensureUser, publicProfile, recentReports, updateProfile, type ProfilePatch } from '../../server/community.ts'
import { cleanNickname } from '../../src/community/rules.ts'
import { vehicleById } from '../../src/community/vehicles.ts'

// Hồ sơ của chính người đang đăng nhập.
export const onRequestGet = route(async ({ request, env }) => {
  const user = await requireUser(request, env)
  const row = await ensureUser(env, user)
  return json({ profile: publicProfile(row), reports: await recentReports(env, user.uid) })
})

// Đổi tên hiển thị, xe của mình và việc có hiện xe trên bảng xếp hạng hay không.
export const onRequestPatch = route(async ({ request, env }) => {
  const user = await requireUser(request, env)
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
  if (!body) throw new HttpError(400, 'Dữ liệu không hợp lệ')
  const patch: ProfilePatch = {}
  if ('nickname' in body) {
    const nickname = cleanNickname(body.nickname)
    if (!nickname) throw new HttpError(400, 'Tên hiển thị dài 2–24 ký tự, không chứa < > @')
    patch.nickname = nickname
  }
  if ('vehicle' in body) {
    if (body.vehicle === null) patch.vehicle = null
    else {
      const vehicle = vehicleById(body.vehicle)
      if (!vehicle) throw new HttpError(400, 'Dòng xe không có trong danh sách')
      patch.vehicle = vehicle.id
    }
  }
  if ('vehiclePublic' in body) patch.vehiclePublic = body.vehiclePublic === true
  const pointsEarned = await updateProfile(env, user, patch)
  const row = await ensureUser(env, user)
  return json({ profile: publicProfile(row), pointsEarned })
})

export const onRequestOptions = preflight
