import { CODE_TTL_MS, GUEST_IDLE_MS, OWNER_IDLE_MS, clearCookie, ensureTables, hashCode, makeCookie, newCode, newSessionId, readCookie, safeEqual, sql, validSession } from './_lib/auth.js'

const send = (res, status, body, cookie) => {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json')
  res.setHeader('Cache-Control', 'no-store')
  if (cookie) res.setHeader('Set-Cookie', cookie)
  res.end(JSON.stringify(body))
}
async function body(req) {
  if (req.body && typeof req.body === 'object') return req.body
  let raw = ''
  for await (const c of req) raw += c
  try { return raw ? JSON.parse(raw) : {} } catch { return {} }
}
const ipOf = req => String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown'

async function tooManyAttempts(ip) {
  const [{ n }] = await sql`SELECT count(*)::int AS n FROM auth_attempts WHERE ip = ${ip} AND at > now() - interval '15 minutes'`
  return n >= 8
}

export default async function handler(req, res) {
  if (!sql) return send(res, 503, { error: 'Database not configured' })
  await ensureTables()
  const action = new URL(req.url, 'http://x').searchParams.get('action')
  const ip = ipOf(req)
  const cookie = readCookie(req.headers.cookie)
  const session = cookie ? await validSession(cookie) : null

  try {
    if (action === 'me') {
      if (!session) return send(res, 401, { error: 'No session' }, clearCookie())
      return send(res, 200, { role: session.role, idleMinutes: Math.round((session.role === 'owner' ? OWNER_IDLE_MS : GUEST_IDLE_MS) / 60000) },
        makeCookie(session.sid, session.role))
    }

    if (req.method !== 'POST' && action !== 'codes') return send(res, 405, { error: 'POST required' })

    if (action === 'code' || action === 'owner') {
      if (await tooManyAttempts(ip)) return send(res, 429, { error: 'Too many attempts. Try again in 15 minutes.' })
      const input = await body(req)
      let role = null, codeHash = null, label = null
      if (action === 'owner') {
        const pw = process.env.OWNER_PASSWORD
        if (pw && typeof input.password === 'string' && safeEqual(input.password, pw)) role = 'owner'
      } else if (/^\d{6}$/.test(String(input.code || ''))) {
        codeHash = hashCode(input.code)
        // One-time use: claim the code atomically.
        const rows = await sql`UPDATE access_codes SET used_at = now()
          WHERE code_hash = ${codeHash} AND used_at IS NULL AND NOT revoked AND expires_at > now()
          RETURNING label`
        if (rows.length) { role = 'guest'; label = rows[0].label }
      }
      if (!role) {
        await sql`INSERT INTO auth_attempts (ip) VALUES (${ip})`
        await sql`DELETE FROM auth_attempts WHERE at < now() - interval '1 day'`
        return send(res, 401, { error: action === 'owner' ? 'Incorrect password.' : 'Invalid or expired code.' })
      }
      const sid = newSessionId()
      await sql`INSERT INTO auth_sessions (id, role, code_hash, label, ip, user_agent)
                VALUES (${sid}, ${role}, ${codeHash}, ${label}, ${ip}, ${String(req.headers['user-agent'] || '').slice(0, 200)})`
      return send(res, 200, { ok: true, role }, makeCookie(sid, role))
    }

    if (action === 'logout') {
      if (session) await sql`UPDATE auth_sessions SET revoked = true WHERE id = ${session.sid}`
      return send(res, 200, { ok: true }, clearCookie())
    }

    // ---- Owner-only actions ----
    if (session?.role !== 'owner') return send(res, 403, { error: 'Owner only' })

    if (action === 'codes') {
      if (req.method === 'POST') {
        const { label } = await body(req)
        let code, tries = 0
        do {
          code = newCode()
          const rows = await sql`INSERT INTO access_codes (code_hash, label, expires_at)
            VALUES (${hashCode(code)}, ${String(label || '').slice(0, 60) || null}, ${new Date(Date.now() + CODE_TTL_MS).toISOString()})
            ON CONFLICT (code_hash) DO NOTHING RETURNING code_hash`
          if (rows.length) break
        } while (++tries < 5)
        return send(res, 200, { code, expiresAt: new Date(Date.now() + CODE_TTL_MS) })
      }
      const codes = await sql`SELECT code_hash AS id, label, created_at, expires_at, used_at, revoked FROM access_codes
                              WHERE created_at > now() - interval '7 days' ORDER BY created_at DESC LIMIT 50`
      const sessions = await sql`SELECT id, label, created_at, last_seen, ip FROM auth_sessions
                                 WHERE role = 'guest' AND NOT revoked AND last_seen > now() - ${GUEST_IDLE_MS / 1000} * interval '1 second'
                                 ORDER BY last_seen DESC`
      return send(res, 200, { codes, sessions: sessions.map(s => ({ ...s, id: s.id.slice(0, 8) })), guestIdleMinutes: GUEST_IDLE_MS / 60000 })
    }

    if (action === 'revoke') {
      const { codeId, sessionPrefix, all } = await body(req)
      if (all) await sql`UPDATE auth_sessions SET revoked = true WHERE role = 'guest' AND NOT revoked`
      if (codeId) {
        await sql`UPDATE access_codes SET revoked = true WHERE code_hash = ${codeId}`
        await sql`UPDATE auth_sessions SET revoked = true WHERE code_hash = ${codeId}`
      }
      if (sessionPrefix) await sql`UPDATE auth_sessions SET revoked = true WHERE role = 'guest' AND id LIKE ${String(sessionPrefix).replace(/[%_]/g, '') + '%'}`
      return send(res, 200, { ok: true })
    }

    send(res, 400, { error: 'Unknown action' })
  } catch (error) {
    console.error(error)
    send(res, 500, { error: 'Auth error' })
  }
}
