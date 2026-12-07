import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto'
import { neon } from '@neondatabase/serverless'

export const GUEST_IDLE_MS = 15 * 60_000          // guests: 15 minutes of inactivity
export const OWNER_IDLE_MS = 24 * 3600_000        // owner: 24 hours of inactivity
export const CODE_TTL_MS = 24 * 3600_000          // unused codes expire after 24 hours
export const COOKIE = 'sc_session'

const sqlFn = () => (process.env.DATABASE_URL ? neon(process.env.DATABASE_URL) : null)
export const sql = sqlFn()
const secret = () => process.env.SESSION_SECRET || createHash('sha256').update('sc|' + (process.env.DATABASE_URL || 'dev')).digest('hex')
const sign = v => createHmac('sha256', secret()).update(v).digest('base64url')
export const hashCode = code => createHmac('sha256', secret()).update('code|' + code).digest('hex')
export const idleFor = role => (role === 'owner' ? OWNER_IDLE_MS : GUEST_IDLE_MS)

export function safeEqual(a, b) {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b))
  return x.length === y.length && timingSafeEqual(x, y)
}

export function makeCookie(sid, role, now = Date.now()) {
  const value = [sid, role, now].join('.')
  const maxAge = Math.round(idleFor(role) / 1000)
  return `${COOKIE}=${value}.${sign(value)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`
}
export const clearCookie = () => `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`

export function readCookie(header) {
  const raw = (header || '').split(/;\s*/).find(c => c.startsWith(COOKIE + '='))?.slice(COOKIE.length + 1)
  if (!raw) return null
  const parts = raw.split('.')
  if (parts.length !== 4) return null
  const [sid, role, last, sig] = parts
  if (!safeEqual(sig, sign([sid, role, last].join('.')))) return null
  if (Date.now() - Number(last) > idleFor(role)) return null
  return { sid, role, last: Number(last) }
}

export const newSessionId = () => randomBytes(18).toString('base64url')
export const newCode = () => String(randomInt(0, 1_000_000)).padStart(6, '0')

// Creates the auth tables once per warm function instance (the ALTERs take a table lock, so not on every request).
let tablesReady = null
export function ensureTables() {
  tablesReady ||= createTables().catch(error => { tablesReady = null; throw error })
  return tablesReady
}

async function createTables() {
  await sql`CREATE TABLE IF NOT EXISTS auth_sessions (
    id text PRIMARY KEY, role text NOT NULL, code_hash text, label text,
    created_at timestamptz NOT NULL DEFAULT now(), last_seen timestamptz NOT NULL DEFAULT now(),
    revoked boolean NOT NULL DEFAULT false, ip text, user_agent text)`
  await sql`CREATE TABLE IF NOT EXISTS access_codes (
    code_hash text PRIMARY KEY, label text, created_at timestamptz NOT NULL DEFAULT now(),
    expires_at timestamptz NOT NULL, used_at timestamptz, revoked boolean NOT NULL DEFAULT false)`
  await sql`CREATE TABLE IF NOT EXISTS auth_settings (key text PRIMARY KEY, value text NOT NULL, updated_at timestamptz NOT NULL DEFAULT now())`
  await sql`CREATE TABLE IF NOT EXISTS totp_used (step bigint PRIMARY KEY, used_at timestamptz NOT NULL DEFAULT now())`
  await sql`CREATE TABLE IF NOT EXISTS owner_totp_used (step bigint PRIMARY KEY, used_at timestamptz NOT NULL DEFAULT now())`
  await sql`CREATE TABLE IF NOT EXISTS auth_attempts (ip text NOT NULL, at timestamptz NOT NULL DEFAULT now())`
  await sql`ALTER TABLE auth_attempts ADD COLUMN IF NOT EXISTS id bigserial`
  await sql`ALTER TABLE auth_attempts ADD COLUMN IF NOT EXISTS kind text`
  await sql`CREATE INDEX IF NOT EXISTS auth_attempts_at_idx ON auth_attempts (at)`
}

// Checks the session against the database (revocation + server-side idle limit) and slides last_seen.
export async function validSession(cookie) {
  if (!cookie || !sql) return null
  const rows = await sql`SELECT role, revoked, last_seen FROM auth_sessions WHERE id = ${cookie.sid}`
  const s = rows[0]
  if (!s || s.revoked || s.role !== cookie.role) return null
  if (Date.now() - new Date(s.last_seen) > idleFor(s.role)) return null
  if (Date.now() - new Date(s.last_seen) > 30_000) await sql`UPDATE auth_sessions SET last_seen = now() WHERE id = ${cookie.sid}`
  return { sid: cookie.sid, role: s.role }
}
