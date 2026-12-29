// Tiện ích dùng chung cho các API Community trên Cloudflare Pages Functions.

export interface Env {
  DB: D1Database
  FIREBASE_PROJECT_ID: string
}

export type Handler = PagesFunction<Env>

export function json(data: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers }
  })
}

export function fail(status: number, message: string): Response {
  return json({ error: message }, status)
}

export class HttpError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

// Bọc handler: lỗi có chủ đích trả về đúng mã, lỗi hết hạn mức D1 thì báo nhẹ nhàng.
// CORS cho app iOS/Android (Capacitor): app chạy ở nguồn riêng nên gọi API từ xa.
// Chỉ mở cho đúng hai nguồn của Capacitor; web vẫn gọi cùng nguồn như cũ.
const APP_ORIGINS = new Set(['https://localhost', 'capacitor://localhost'])

function withCors(request: Request, response: Response): Response {
  const origin = request.headers.get('origin') ?? ''
  if (!APP_ORIGINS.has(origin)) return response
  const out = new Response(response.body, response)
  out.headers.set('access-control-allow-origin', origin)
  out.headers.set('vary', 'Origin')
  return out
}

/** Trả lời preflight của app (header Authorization buộc trình duyệt hỏi trước). */
export const preflight: Handler = async ({ request }) => {
  const origin = request.headers.get('origin') ?? ''
  if (!APP_ORIGINS.has(origin)) return new Response(null, { status: 403 })
  return new Response(null, {
    status: 204,
    headers: {
      'access-control-allow-origin': origin,
      'access-control-allow-methods': 'GET, POST, PATCH, DELETE, OPTIONS',
      'access-control-allow-headers': 'authorization, content-type',
      'access-control-max-age': '86400',
      vary: 'Origin'
    }
  })
}

export function route(handler: Handler): Handler {
  return async (context) => withCors(context.request, await run(handler, context))
}

/** Đọc JSON có giới hạn dung lượng, đếm byte thật vì header content-length có thể không có. */
export async function readJson(request: Request, maxBytes: number, tooLarge: string): Promise<unknown> {
  if (Number(request.headers.get('content-length')) > maxBytes) throw new HttpError(413, tooLarge)
  if (!request.body) return null
  const reader = request.body.getReader()
  const decoder = new TextDecoder()
  let size = 0
  let text = ''
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > maxBytes) {
      await reader.cancel()
      throw new HttpError(413, tooLarge)
    }
    text += decoder.decode(value, { stream: true })
  }
  try {
    return JSON.parse(text + decoder.decode())
  } catch {
    return null
  }
}

/**
 * Giữ phản hồi GET công khai trong bộ nhớ đệm của Cloudflare theo `max-age` của nó, để gọi dồn dập
 * không đốt hạn mức đọc D1. Chỉ dùng cho dữ liệu giống nhau với mọi người. Khóa bỏ query string nên
 * không lách được bằng tham số lạ; CORS được `route()` thêm sau nên không lẫn vào bản lưu.
 */
export async function edgeCached(context: Parameters<Handler>[0], build: () => Promise<Response>): Promise<Response> {
  if (typeof caches === 'undefined') return build()
  const url = new URL(context.request.url)
  const key = new Request(url.origin + url.pathname)
  const cache = (caches as unknown as { default: Cache }).default
  const hit = await cache.match(key).catch(() => undefined)
  if (hit) return hit
  const response = await build()
  if (response.ok) context.waitUntil(cache.put(key, response.clone()).catch(() => undefined))
  return response
}

async function run(handler: Handler, context: Parameters<Handler>[0]): Promise<Response> {
  try {
    return await handler(context)
  } catch (err) {
    if (err instanceof HttpError) return fail(err.status, err.message)
    const message = err instanceof Error ? err.message : String(err)
    if (/exceeded D1's free tier|daily row (read|write) limit/i.test(message)) {
      return fail(503, 'Cộng đồng đang quá tải hôm nay, quay lại sau 7 giờ sáng nhé.')
    }
    console.error(message)
    return fail(500, 'Có lỗi phía máy chủ, thử lại sau.')
  }
}

// ---------- Xác thực Firebase ID token (RS256) bằng WebCrypto ----------

const JWKS_URL = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'

interface Jwk extends JsonWebKey {
  kid: string
}

let jwksCache: { keys: Map<string, CryptoKey>; expires: number } | null = null

async function getKeys(): Promise<Map<string, CryptoKey>> {
  if (jwksCache && jwksCache.expires > Date.now()) return jwksCache.keys
  const res = await fetch(JWKS_URL)
  if (!res.ok) throw new Error('Không tải được khóa xác thực Google')
  const body = (await res.json()) as { keys: Jwk[] }
  const keys = new Map<string, CryptoKey>()
  for (const jwk of body.keys) {
    keys.set(
      jwk.kid,
      await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify'])
    )
  }
  const maxAge = Number(/max-age=(\d+)/.exec(res.headers.get('cache-control') ?? '')?.[1] ?? 3600)
  jwksCache = { keys, expires: Date.now() + Math.min(maxAge, 21600) * 1000 }
  return keys
}

function base64UrlDecode(input: string): Uint8Array {
  const base64 = input.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(input.length / 4) * 4, '=')
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return bytes
}

function decodePart<T>(part: string): T {
  return JSON.parse(new TextDecoder().decode(base64UrlDecode(part))) as T
}

export interface VerifiedUser {
  uid: string
  name: string | null
  /** Thời điểm đăng nhập (giây). Dùng để từ chối phiên có từ trước khi tài khoản bị xóa. */
  authTime: number
  /** Nguồn đăng nhập trong token (`google.com`, `apple.com`). */
  provider: string | null
}

export async function verifyFirebaseToken(token: string, projectId: string): Promise<VerifiedUser> {
  const parts = token.split('.')
  if (parts.length !== 3) throw new HttpError(401, 'Phiên đăng nhập không hợp lệ')
  let header: { alg?: string; kid?: string }
  let payload: { aud?: string; iss?: string; exp?: number; iat?: number; auth_time?: number; sub?: string; name?: string; firebase?: { sign_in_provider?: string } }
  try {
    header = decodePart(parts[0])
    payload = decodePart(parts[1])
  } catch {
    throw new HttpError(401, 'Phiên đăng nhập không hợp lệ')
  }
  if (header.alg !== 'RS256' || !header.kid) throw new HttpError(401, 'Phiên đăng nhập không hợp lệ')

  const key = (await getKeys()).get(header.kid)
  if (!key) throw new HttpError(401, 'Phiên đăng nhập không hợp lệ')
  const valid = await crypto.subtle.verify(
    'RSASSA-PKCS1-v1_5',
    key,
    base64UrlDecode(parts[2]),
    new TextEncoder().encode(`${parts[0]}.${parts[1]}`)
  )
  if (!valid) throw new HttpError(401, 'Phiên đăng nhập không hợp lệ')

  const now = Math.floor(Date.now() / 1000)
  const skew = 300
  if (payload.aud !== projectId) throw new HttpError(401, 'Phiên đăng nhập không hợp lệ')
  if (payload.iss !== `https://securetoken.google.com/${projectId}`) throw new HttpError(401, 'Phiên đăng nhập không hợp lệ')
  if (!payload.exp || payload.exp < now - skew) throw new HttpError(401, 'Phiên đăng nhập đã hết hạn')
  if (!payload.iat || payload.iat > now + skew) throw new HttpError(401, 'Phiên đăng nhập không hợp lệ')
  if (payload.auth_time && payload.auth_time > now + skew) throw new HttpError(401, 'Phiên đăng nhập không hợp lệ')
  if (!payload.sub || payload.sub.length > 128) throw new HttpError(401, 'Phiên đăng nhập không hợp lệ')
  return { uid: payload.sub, name: payload.name ?? null, authTime: payload.auth_time ?? payload.iat, provider: payload.firebase?.sign_in_provider ?? null }
}

export async function requireUser(request: Request, env: Env): Promise<VerifiedUser> {
  const auth = request.headers.get('authorization') ?? ''
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : ''
  if (!token) throw new HttpError(401, 'Cần đăng nhập để dùng tính năng này')
  return verifyFirebaseToken(token, env.FIREBASE_PROJECT_ID)
}
