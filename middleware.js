import { next, rewrite } from '@vercel/functions'
import { makeCookie, readCookie, validSession } from './api/_lib/auth.js'

export const config = {
  runtime: 'nodejs',
  // Everything except the sign-in bundle (/gate/), the sign-in API, the cron job and the favicon requires a session.
  matcher: ['/((?!gate/|api/auth|api/ingest|favicon\\.ico).*)'],
}

export default async function middleware(request) {
  const url = new URL(request.url)
  const isAsset = url.pathname.startsWith('/assets/')
  const isApi = url.pathname.startsWith('/api/')
  const cookie = readCookie(request.headers.get('cookie'))
  // Assets only need a valid signed cookie; pages and data are also checked against the database.
  const session = cookie && (isAsset ? cookie : await validSession(cookie).catch(() => null))
  if (!session) {
    if (isApi) return Response.json({ error: 'Session required' }, { status: 401 })
    if (isAsset) return new Response('Session required', { status: 401 })
    return rewrite(new URL('/gate/index.html', request.url))
  }
  // Slide the inactivity window on real activity (not on asset fetches).
  if (!isAsset && Date.now() - cookie.last > 30_000) {
    return next({ headers: { 'set-cookie': makeCookie(cookie.sid, cookie.role) } })
  }
  return next()
}
