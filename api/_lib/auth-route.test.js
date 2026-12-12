import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import handler from '../auth.js'
import { sql } from './auth.js'
import { totp } from './totp.js'

vi.mock('./auth.js', async importOriginal => ({
  ...await importOriginal(),
  ensureTables: async () => {},
  sql: Object.assign(vi.fn(), {
    transaction: async () => [[{}], [{ id: 42 }], [{ per_ip: 1, global: 1 }]],
  }),
}))

const secret = 'JBSWY3DPEHPK3PXP'
const now = new Date('2026-01-01T00:00:00Z')
const code = totp(secret, Math.floor(now.getTime() / 30_000))

function mockSettings(settings) {
  const used = new Set()
  sql.mockImplementation(async (strings, value) => {
    const query = strings.join('?')
    if (query.startsWith('SELECT value FROM auth_settings')) {
      return settings[value] ? [{ value: settings[value] }] : []
    }
    if (query.startsWith('INSERT INTO totp_used')) {
      if (used.has(value)) return []
      used.add(value)
      return [{ step: value }]
    }
    return []
  })
}

async function signIn(action, body) {
  const res = { setHeader() {}, end(payload) { this.body = JSON.parse(payload) } }
  await handler({ method: 'POST', url: '/api/auth?action=' + action, headers: {}, body }, res)
  return { status: res.statusCode, body: res.body }
}

beforeEach(() => {
  vi.stubEnv('OWNER_PASSWORD', 'test-owner-password')
  vi.useFakeTimers()
  vi.setSystemTime(now)
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.useRealTimers()
  sql.mockReset()
})

describe('owner sign-in', () => {
  const password = 'test-owner-password'
  const rejected = { status: 401, body: { error: 'Incorrect password or code.' } }
  const signedIn = { status: 200, body: { ok: true, role: 'owner' } }

  it('accepts the password alone before an authenticator is linked', async () => {
    mockSettings({})
    expect(await signIn('owner', { password })).toEqual(signedIn)
  })

  it('requires the password and a valid code from the linked authenticator', async () => {
    mockSettings({ totp_secret: secret })
    expect(await signIn('owner', { password })).toEqual(rejected)
    expect(await signIn('owner', { password, code: '000000' })).toEqual(rejected)
    expect(await signIn('owner', { password: 'wrong', code })).toEqual(rejected)
    expect(await signIn('owner', { password, code })).toEqual(signedIn)
  })

  it('rejects a code already used by a guest', async () => {
    mockSettings({ totp_secret: secret })
    expect(await signIn('code', { code })).toEqual({ status: 200, body: { ok: true, role: 'guest' } })
    expect(await signIn('owner', { password, code })).toEqual(rejected)
  })
})
