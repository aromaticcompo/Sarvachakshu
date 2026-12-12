import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import handler from '../auth.js'
import { makeCookie, sql } from './auth.js'
import { GLOBAL_LIMIT, PER_IP_LIMIT } from './attempts.js'
import { totp, verifyTotp } from './totp.js'

vi.mock('./totp.js', async importOriginal => {
  const actual = await importOriginal()
  return { ...actual, verifyTotp: vi.fn(actual.verifyTotp) }
})

vi.mock('./auth.js', async importOriginal => ({
  ...await importOriginal(),
  ensureTables: async () => {},
  validSession: async cookie => cookie,
  sql: Object.assign(vi.fn(), {
    transaction: vi.fn(),
  }),
}))

const secret = 'JBSWY3DPEHPK3PXP'
const now = new Date('2026-01-01T00:00:00Z')
const code = totp(secret, Math.floor(now.getTime() / 30_000))

function mockSettings(settings, attempts = new Map()) {
  const used = new Set()
  let nextId = 0
  sql.mockImplementation((strings, value, eligible) => {
    const query = strings.join('?')
    if (query.startsWith('SELECT value FROM auth_settings')) {
      return settings[value] ? [{ value: settings[value] }] : []
    }
    if (query.startsWith('INSERT INTO totp_used')) {
      if (!eligible || used.has(value)) return []
      used.add(value)
      return [{ step: value }]
    }
    if (query.startsWith('INSERT INTO auth_attempts')) {
      const id = ++nextId
      attempts.set(id, eligible)
      return [{ id }]
    }
    if (query.startsWith('UPDATE auth_attempts SET kind = ?')) {
      attempts.set(eligible, value)
      return [{ id: eligible }]
    }
    if (query.startsWith('UPDATE auth_attempts SET kind = NULL')) attempts.set(value, null)
    if (query.startsWith('DELETE FROM auth_attempts WHERE id')) attempts.delete(value)
    return []
  })
}

async function request(action, body, headers = {}) {
  const res = { setHeader() {}, end(payload) { this.body = JSON.parse(payload) } }
  await handler({
    method: 'POST', url: '/api/auth?action=' + action, headers, body,
    async *[Symbol.asyncIterator]() { yield 'null' },
  }, res)
  return { status: res.statusCode, body: res.body }
}
const setCounts = (perIp, global) => sql.transaction.mockResolvedValue([[{}], [{ id: 42 }], [{ per_ip: perIp, global }]])

function mockOwnerPause(attempts, ownerFailures = GLOBAL_LIMIT) {
  sql.transaction.mockImplementation(async ([, reservation]) => {
    const { id } = reservation[0]
    const kind = attempts.get(id)
    const existing = kind === 'owner' ? ownerFailures : 0
    const global = existing + [...attempts.values()].filter(value => value === kind).length
    return [[{}], [{ id }], [{ per_ip: 1, global }]]
  })
  return count => { ownerFailures = count }
}

beforeEach(() => {
  vi.stubEnv('OWNER_PASSWORD', 'test-owner-password')
  vi.useFakeTimers()
  vi.setSystemTime(now)
  setCounts(1, 1)
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.useRealTimers()
  sql.mockReset()
  sql.transaction.mockReset()
  vi.mocked(verifyTotp).mockClear()
})

describe('owner sign-in', () => {
  const password = 'test-owner-password'
  const rejected = { status: 401, body: { error: 'Incorrect password or code.' } }
  const signedIn = { status: 200, body: { ok: true, role: 'owner' } }
  const paused = { status: 429, body: { error: 'Sign-in is paused after too many failed attempts. Try again in 15 minutes.' } }

  it('accepts the password alone before an authenticator is linked', async () => {
    mockSettings({})
    expect(await request('owner', { password })).toEqual(signedIn)
  })

  it('requires the password and a valid code from the linked authenticator', async () => {
    mockSettings({ totp_secret: secret })
    expect(await request('owner', { password })).toEqual(rejected)
    expect(await request('owner', { password, code: '000000' })).toEqual(rejected)
    expect(await request('owner', { password: 'wrong', code })).toEqual(rejected)
    expect(await request('owner', { password, code })).toEqual(signedIn)
  })

  it('rejects a code already used by a guest', async () => {
    mockSettings({ totp_secret: secret })
    expect(await request('code', { code })).toEqual({ status: 200, body: { ok: true, role: 'guest' } })
    expect(await request('owner', { password, code })).toEqual(rejected)
  })

  it('looks up the secret and verifies the code for a wrong password', async () => {
    mockSettings({ totp_secret: secret })
    expect(await request('owner', { password: 'wrong', code })).toEqual(rejected)
    expect(sql).toHaveBeenCalledWith(expect.arrayContaining(['SELECT value FROM auth_settings WHERE key = ']), 'totp_secret')
    expect(verifyTotp).toHaveBeenCalledWith(secret, code)
    expect(await request('owner', { password, code })).toEqual(signedIn)
  })

  it('requires a valid unused code and the password during a global pause', async () => {
    const attempts = new Map()
    mockSettings({ totp_secret: secret }, attempts)
    mockOwnerPause(attempts)
    expect(await request('owner', { password, code: '000000' })).toEqual(paused)
    expect(await request('owner', { password: 'wrong', code })).toEqual(paused)
    expect(await request('owner', { password, code })).toEqual(signedIn)
    expect(await request('owner', { password, code })).toEqual(paused)
    mockSettings({}, attempts)
    expect(await request('owner', { password })).toEqual(paused)
  })

  it('caps owner code guesses across IPs during a global pause only', async () => {
    const attempts = new Map()
    mockSettings({ totp_secret: secret }, attempts)
    const setOwnerFailures = mockOwnerPause(attempts)
    const signIn = (guess, address) => request('owner', { password, code: guess }, { 'x-forwarded-for': address })
    for (let i = 1; i <= 10; i++) {
      expect(await signIn('000000', '192.0.2.' + i)).toEqual(paused)
    }
    expect(await signIn(code, '192.0.2.11')).toEqual(paused)
    expect([...attempts.values()].filter(kind => kind === 'owner-code')).toHaveLength(10)

    setOwnerFailures(0)
    expect(await signIn(code, '192.0.2.12')).toEqual(signedIn)
  })

  it('counts owner code failures before a global pause toward the bypass cap', async () => {
    const attempts = new Map()
    mockSettings({ totp_secret: secret }, attempts)
    const setOwnerFailures = mockOwnerPause(attempts, 0)
    for (let i = 1; i <= 10; i++) {
      expect(await request('owner', { password, code: '000000' }, { 'x-forwarded-for': '192.0.2.' + i })).toEqual(rejected)
    }
    expect(await request('owner', { password, code: '000000' })).toEqual(rejected)
    expect([...attempts.values()].filter(kind => kind === 'owner-code')).toHaveLength(11)

    setOwnerFailures(GLOBAL_LIMIT)
    vi.mocked(verifyTotp).mockClear()
    expect(await request('owner', { password, code })).toEqual(paused)
    expect(verifyTotp).toHaveBeenCalledWith(secret, code)
    expect([...attempts.values()].filter(kind => kind === 'owner-code')).toHaveLength(11)
    setOwnerFailures(0)
    expect(await request('owner', { password, code })).toEqual(signedIn)
  })

  it('looks up the secret and verifies the code for a wrong password during a pause', async () => {
    const attempts = new Map()
    mockSettings({ totp_secret: secret }, attempts)
    mockOwnerPause(attempts)
    expect(await request('owner', { password: 'wrong', code })).toEqual(paused)
    expect(sql).toHaveBeenCalledWith(expect.arrayContaining(['SELECT value FROM auth_settings WHERE key = ']), 'totp_secret')
    expect(verifyTotp).toHaveBeenCalledWith(secret, code)
    expect(sql).toHaveBeenCalledWith(expect.arrayContaining(['INSERT INTO totp_used (step) SELECT ']), expect.any(Number), false)
    expect([...attempts.values()]).toEqual([null])
  })

  it('treats object-valued credentials as missing', async () => {
    const attempts = new Map()
    mockSettings({ totp_secret: secret }, attempts)
    mockOwnerPause(attempts, 0)
    expect(await request('owner', { password, code: { toString: null } })).toEqual(rejected)
    expect(await request('owner', { password: { toString: null }, code })).toEqual(rejected)
    expect(await request('code', { code: { toString: null } })).toEqual({
      status: 401, body: { error: 'Invalid, expired or already-used code.' },
    })
    expect([...attempts.values()]).toEqual(['owner-code', 'owner', 'code'])
  })

  it('clears the global classification if verification throws after reservation', async () => {
    const attempts = new Map()
    mockSettings({ totp_secret: secret }, attempts)
    mockOwnerPause(attempts)
    vi.mocked(verifyTotp).mockImplementationOnce(() => { throw new Error('Verification failed') })
    const logError = vi.spyOn(console, 'error').mockImplementation(() => {})
    try {
      expect(await request('owner', { password, code })).toEqual({ status: 500, body: { error: 'Auth error' } })
      expect([...attempts.values()]).toEqual([null])
    } finally {
      logError.mockRestore()
    }
  })

  it('handles null bodies as failed attempts and classifies paused failures', async () => {
    mockSettings({ totp_secret: secret })
    expect(await request('owner', null)).toEqual(rejected)
    setCounts(1, GLOBAL_LIMIT + 1)
    expect(await request('owner', undefined)).toEqual(paused)
    expect(sql).toHaveBeenCalledWith(expect.arrayContaining(['UPDATE auth_attempts SET kind = ', ' WHERE id = ', '']), null, 42)
  })

  it('enforces the per-IP limit even with valid credentials during a global pause', async () => {
    mockSettings({ totp_secret: secret })
    setCounts(PER_IP_LIMIT + 1, GLOBAL_LIMIT + 1)
    expect(await request('owner', { password, code })).toEqual({
      status: 429, body: { error: 'Too many attempts. Try again in 15 minutes.' },
    })
    expect(verifyTotp).not.toHaveBeenCalled()
  })
})

describe('authenticator replacement', () => {
  it('counts failed current codes and blocks further confirmation at the per-IP limit', async () => {
    const pending = 'MFRGGZDFMZTWQ2LK'
    const step = Math.floor(now.getTime() / 30_000)
    mockSettings({ totp_secret: secret, totp_pending: pending })
    const confirm = currentCode => request('totp-confirm', { code: totp(pending, step), currentCode },
      { cookie: makeCookie('owner-session', 'owner') })
    for (let count = 1; count <= PER_IP_LIMIT; count++) {
      setCounts(count, count)
      expect(await confirm('000000')).toEqual({
        status: 400, body: { error: 'Enter a fresh code from your current owner authenticator.' },
      })
    }
    expect(sql.transaction).toHaveBeenCalledTimes(PER_IP_LIMIT)
    expect(sql).toHaveBeenCalledWith(expect.arrayContaining(['INSERT INTO auth_attempts (ip, kind) VALUES (', ', ', ') RETURNING id']), 'unknown', 'relink')
    expect(sql.mock.calls.some(([strings]) => strings[0].startsWith('DELETE FROM auth_attempts WHERE id'))).toBe(false)
    setCounts(PER_IP_LIMIT + 1, PER_IP_LIMIT + 1)
    expect((await confirm(code)).status).toBe(429)
  })
})
