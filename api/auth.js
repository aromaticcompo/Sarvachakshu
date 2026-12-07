import { GUEST_IDLE_MS, OWNER_IDLE_MS, clearCookie, ensureTables, makeCookie, newSessionId, readCookie, safeEqual, sql, validSession } from './_lib/auth.js'
import { newSecret, otpauthUrl, verifyTotp } from './_lib/totp.js'
import { releaseAttempt, reserveAttempt } from './_lib/attempts.js'

const getSetting = async key => (await sql`SELECT value FROM auth_settings WHERE key = ${key}`)[0]?.value || null
const setSetting = (key, value) => sql`INSERT INTO auth_settings (key, value) VALUES (${key}, ${value}) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`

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

// Claims a TOTP time step so each code works once. Guest and owner codes come from different secrets,
// so they keep separate tables.
async function claimStep(kind, step) {
  const claimed = kind === 'owner'
    ? await sql`INSERT INTO owner_totp_used (step) VALUES (${step}) ON CONFLICT (step) DO NOTHING RETURNING step`
    : await sql`INSERT INTO totp_used (step) VALUES (${step}) ON CONFLICT (step) DO NOTHING RETURNING step`
  if (kind === 'owner') await sql`DELETE FROM owner_totp_used WHERE used_at < now() - interval '1 hour'`
  else await sql`DELETE FROM totp_used WHERE used_at < now() - interval '1 hour'`
  return claimed.length > 0
}
const isCode = v => /^\d{6}$/.test(String(v || ''))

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

    if (req.method !== 'POST' && action !== 'sessions') return send(res, 405, { error: 'POST required' })

    if (action === 'code' || action === 'owner') {
      const attempt = await reserveAttempt(sql, ip, action)
      if (!attempt.allowed) {
        return send(res, 429, { error: attempt.reason === 'ip'
          ? 'Too many attempts. Try again in 15 minutes.'
          : 'Sign-in is paused after too many failed attempts. Try again in 15 minutes.' })
      }
      const input = await body(req)
      let role = null, label = null
      if (action === 'owner') {
        const pw = process.env.OWNER_PASSWORD
        if (pw && typeof input.password === 'string' && safeEqual(input.password, pw)) {
          // Once an owner authenticator is linked, the password alone is not enough.
          const ownerSecret = await getSetting('owner_totp_secret')
          if (!ownerSecret) role = 'owner'
          else if (isCode(input.code)) {
            const step = verifyTotp(ownerSecret, String(input.code))
            if (step !== null && await claimStep('owner', step)) role = 'owner'
          }
        }
      } else if (isCode(input.code)) {
        // The code comes from the owner's authenticator app (TOTP). Each code works once.
        const secret = await getSetting('totp_secret')
        const step = secret ? verifyTotp(secret, String(input.code)) : null
        if (step !== null && await claimStep('guest', step)) { role = 'guest'; label = 'Authenticator code' }
      }
      if (!role) {
        // The failed attempt stays recorded; old rows are trimmed here.
        await sql`DELETE FROM auth_attempts WHERE at < now() - interval '1 day'`
        // One message for a wrong password and a wrong code, so the reply doesn't confirm the password.
        return send(res, 401, { error: action === 'owner' ? 'Incorrect password or code.' : 'Invalid, expired or already-used code.' })
      }
      await releaseAttempt(sql, attempt.id)
      const sid = newSessionId()
      await sql`INSERT INTO auth_sessions (id, role, code_hash, label, ip, user_agent)
                VALUES (${sid}, ${role}, ${null}, ${label}, ${ip}, ${String(req.headers['user-agent'] || '').slice(0, 200)})`
      return send(res, 200, { ok: true, role }, makeCookie(sid, role))
    }

    if (action === 'logout') {
      if (session) await sql`UPDATE auth_sessions SET revoked = true WHERE id = ${session.sid}`
      return send(res, 200, { ok: true }, clearCookie())
    }

    // ---- Owner-only actions ----
    if (session?.role !== 'owner') return send(res, 403, { error: 'Owner only' })

    if (action === 'sessions') {
      const sessions = await sql`SELECT id, label, created_at, last_seen, ip FROM auth_sessions
                                 WHERE role = 'guest' AND NOT revoked AND last_seen > now() - ${GUEST_IDLE_MS / 1000} * interval '1 second'
                                 ORDER BY last_seen DESC`
      return send(res, 200, { sessions: sessions.map(x => ({ ...x, id: x.id.slice(0, 8) })), guestIdleMinutes: GUEST_IDLE_MS / 60000,
        authenticator: Boolean(await getSetting('totp_secret')),
        ownerAuthenticator: Boolean(await getSetting('owner_totp_secret')) })
    }

    // Guest codes ('totp-*') and the owner's second factor ('owner-totp-*') use separate secrets.
    if (action === 'totp-setup' || action === 'owner-totp-setup') {
      // Creates a pending secret; it only replaces the active one after a correct code confirms the scan.
      const owner = action === 'owner-totp-setup'
      const secret = newSecret()
      await setSetting(owner ? 'owner_totp_pending' : 'totp_pending', secret)
      return send(res, 200, { secret, otpauth: otpauthUrl(secret, owner ? 'owner sign-in' : 'guest codes') })
    }

    if (action === 'totp-confirm' || action === 'owner-totp-confirm') {
      const owner = action === 'owner-totp-confirm'
      const { code, currentCode } = await body(req)
      if (owner) {
        // Replacing a linked owner authenticator needs a code from the current one, so a stolen
        // owner session can't swap in the thief's phone.
        const current = await getSetting('owner_totp_secret')
        if (current) {
          const step = isCode(currentCode) ? verifyTotp(current, String(currentCode)) : null
          if (step === null || !(await claimStep('owner', step))) return send(res, 400, { error: 'Enter a fresh code from your current owner authenticator.' })
        }
      }
      const pendingKey = owner ? 'owner_totp_pending' : 'totp_pending'
      const pending = await getSetting(pendingKey)
      if (!pending || verifyTotp(pending, String(code || '')) === null) return send(res, 400, { error: 'That code does not match. Check the app and try again.' })
      await setSetting(owner ? 'owner_totp_secret' : 'totp_secret', pending)
      await sql`DELETE FROM auth_settings WHERE key = ${pendingKey}`
      return send(res, 200, { ok: true })
    }

    if (action === 'revoke') {
      const { sessionPrefix, all } = await body(req)
      if (all) await sql`UPDATE auth_sessions SET revoked = true WHERE role = 'guest' AND NOT revoked`
      if (sessionPrefix) await sql`UPDATE auth_sessions SET revoked = true WHERE role = 'guest' AND id LIKE ${String(sessionPrefix).replace(/[%_]/g, '') + '%'}`
      return send(res, 200, { ok: true })
    }

    send(res, 400, { error: 'Unknown action' })
  } catch (error) {
    console.error(error)
    send(res, 500, { error: 'Auth error' })
  }
}
