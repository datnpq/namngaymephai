import { HttpError, json, requireUser, route } from '../../server/lib.ts'
import { ensureUser, publicProfile, recentReports } from '../../server/community.ts'
import { cleanNickname } from '../../src/community/rules.ts'

// Hồ sơ của chính người đang đăng nhập.
export const onRequestGet = route(async ({ request, env }) => {
  const user = await requireUser(request, env)
  const row = await ensureUser(env, user)
  return json({ profile: publicProfile(row), reports: await recentReports(env, user.uid) })
})

// Đổi tên hiển thị công khai.
export const onRequestPatch = route(async ({ request, env }) => {
  const user = await requireUser(request, env)
  const body = (await request.json().catch(() => null)) as { nickname?: unknown } | null
  const nickname = cleanNickname(body?.nickname)
  if (!nickname) throw new HttpError(400, 'Tên hiển thị dài 2–24 ký tự, không chứa < > @')
  await ensureUser(env, user)
  await env.DB.prepare('UPDATE users SET nickname = ? WHERE uid = ?').bind(nickname, user.uid).run()
  return json({ nickname })
})
