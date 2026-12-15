// CORS cho app iOS/Android (Capacitor): app chạy ở nguồn riêng nên phải gọi API từ xa.
// Chỉ mở cho đúng hai nguồn của Capacitor; web vẫn gọi cùng nguồn như cũ.
const APP_ORIGINS = new Set(['https://localhost', 'capacitor://localhost'])

function corsHeaders(origin: string): Record<string, string> {
  return {
    'access-control-allow-origin': origin,
    'access-control-allow-methods': 'GET, POST, PATCH, OPTIONS',
    'access-control-allow-headers': 'authorization, content-type',
    'access-control-max-age': '86400',
    vary: 'Origin'
  }
}

export const onRequest: PagesFunction = async ({ request, next }) => {
  const origin = request.headers.get('origin') ?? ''
  const allowed = APP_ORIGINS.has(origin)
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: allowed ? 204 : 403, headers: allowed ? corsHeaders(origin) : {} })
  }
  const response = await next()
  if (!allowed) return response
  const withCors = new Response(response.body, response)
  for (const [key, value] of Object.entries(corsHeaders(origin))) withCors.headers.set(key, value)
  return withCors
}
