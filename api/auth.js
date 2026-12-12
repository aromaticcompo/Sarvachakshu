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
  if (req.body !== undefined) return objectBody(req.body)
  let raw = ''
  for await (const c of req) raw += c
  try { return raw ? objectBody(JSON.parse(raw)) : {} } catch { return {} }
}
const objectBody = value => value && typeof value === 'object' && !Array.isArray(value) ? value : {}
const ipOf = req => String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown'
const tooManyAttempts = (res, reason) => send(res, 429, { error: reason === 'ip'
  ? 'Too many attempts. Try again in 15 minutes.'
  : 'Sign-in is paused after too many failed attempts. Try again in 15 minutes.' })

// Owner and guest sign-ins claim the same TOTP time step.
async function claimStep(step, eligible = true) {
  const claimed = await sql`INSERT INTO totp_used (step) SELECT ${step}::bigint WHERE ${eligible}::boolean ON CONFLICT (step) DO NOTHING RETURNING step`
  await sql`DELETE FROM totp_used WHERE used_at < now() - interval '1 hour'`
  return claimed.length > 0
}
const isCode = v => typeof v === 'string' && /^\d{6}$/.test(v)

export default async function handler(req, res) {
  if (!sql) return send(res, 503, { error: 'Database not configured' })
  await ensureTables()
  const action = new URL(req.url, 'http://x').searchParams.get('action')
  const ip = ipOf(req)
  const cookie = readCookie(req.headers.cookie)
  const session = cookie ? await validSession(cookie) : null

  let attemptId
  try {
    if (action === 'me') {
      if (!session) return send(res, 401, { error: 'No session' }, clearCookie())
      return send(res, 200, { role: session.role, idleMinutes: Math.round((session.role === 'owner' ? OWNER_IDLE_MS : GUEST_IDLE_MS) / 60000) },
        makeCookie(session.sid, session.role))
    }

    if (req.method !== 'POST' && action !== 'sessions') return send(res, 405, { error: 'POST required' })

    if (action === 'code' || action === 'owner') {
      const attempt = await reserveAttempt(sql, ip, action)
      attemptId = attempt.id
      const ownerPaused = action === 'owner' && attempt.reason === 'global'
      if (!attempt.allowed && !ownerPaused) return tooManyAttempts(res, attempt.reason)
      const input = await body(req)
      let role = null, label = null
      let ownerFailureKind = null
      if (action === 'owner') {
        const pw = process.env.OWNER_PASSWORD
        const passwordMatches = Boolean(pw && typeof input.password === 'string' && safeEqual(input.password, pw))
        const secret = await getSetting('totp_secret')
        if (secret) {
          const kind = passwordMatches ? 'owner-code' : ownerPaused ? null : 'owner'
          const codeAttempt = await reserveAttempt(sql, ip, kind, attempt.id)
          if (passwordMatches && codeAttempt.allowed) ownerFailureKind = 'owner-code'
          if (isCode(input.code)) {
            const step = verifyTotp(secret, input.code)
            const eligible = passwordMatches && (!ownerPaused || codeAttempt.allowed)
            if (step !== null && await claimStep(step, eligible)) role = 'owner'
          }
        } else if (passwordMatches && !ownerPaused) role = 'owner'
      } else if (isCode(input.code)) {
        // The code comes from the owner's authenticator app (TOTP). Each code works once.
        const secret = await getSetting('totp_secret')
        const step = secret ? verifyTotp(secret, input.code) : null
        if (step !== null && await claimStep(step)) { role = 'guest'; label = 'Authenticator code' }
      }
      if (!role) {
        // Keep paused failures in the per-IP count and retain only eligible code guesses.
        if (ownerPaused) await sql`UPDATE auth_attempts SET kind = ${ownerFailureKind} WHERE id = ${attempt.id}`
        // The failed attempt stays recorded; old rows are trimmed here.
        await sql`DELETE FROM auth_attempts WHERE at < now() - interval '1 day'`
        attemptId = undefined
        if (ownerPaused) return tooManyAttempts(res, attempt.reason)
        // One message for a wrong password and a wrong code, so the reply doesn't confirm the password.
        return send(res, 401, { error: action === 'owner' ? 'Incorrect password or code.' : 'Invalid, expired or already-used code.' })
      }
      await releaseAttempt(sql, attempt.id)
      attemptId = undefined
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
        authenticator: Boolean(await getSetting('totp_secret')) })
    }

    if (action === 'totp-setup') {
      // The pending secret only replaces the active one after confirmation.
      const secret = newSecret()
      await setSetting('totp_pending', secret)
      return send(res, 200, { secret, otpauth: otpauthUrl(secret, 'Access') })
    }

    if (action === 'totp-confirm') {
      const { code, currentCode } = await body(req)
      const pending = await getSetting('totp_pending')
      const current = await getSetting('totp_secret')
      const attempt = current ? await reserveAttempt(sql, ip, 'relink') : null
      attemptId = attempt?.id
      if (attempt && !attempt.allowed) return tooManyAttempts(res, attempt.reason)
      if (attempt) await sql`DELETE FROM auth_attempts WHERE at < now() - interval '1 day'`
      if (!pending || !isCode(code) || verifyTotp(pending, code) === null) return send(res, 400, { error: 'That code does not match. Check the app and try again.' })

      if (current) {
        const step = isCode(currentCode) ? verifyTotp(current, currentCode) : null
        if (step === null || !(await claimStep(step))) return send(res, 400, { error: 'Enter a fresh code from your current owner authenticator.' })
      }
      await setSetting('totp_secret', pending)
      await sql`DELETE FROM auth_settings WHERE key = 'totp_pending' AND value = ${pending}`
      if (attempt) await releaseAttempt(sql, attempt.id)
      attemptId = undefined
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
    if (attemptId != null) {
      // Keep the IP reservation without counting an internal error toward a global pause.
      try { await sql`UPDATE auth_attempts SET kind = NULL WHERE id = ${attemptId}` } catch (cleanupError) { console.error(cleanupError) }
    }
    send(res, 500, { error: 'Auth error' })
  }
}
