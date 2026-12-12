// Lives in _lib so Vercel doesn't deploy it as an API route; tests api/ingest.js.
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('./db.js', () => ({
  sql: () => {},
  noDb: res => res.end('no db'),
  send: (res, status, body) => { res.statusCode = status; res.body = body },
}))
vi.mock('./ingest.js', () => ({ ingest: vi.fn(async () => ({ inserted: 0 })) }))
vi.mock('./auth.js', () => ({ safeEqual: (a, b) => a === b }))

const { default: handler } = await import('../ingest.js')
const { ingest } = await import('./ingest.js')
const call = async headers => { const res = {}; await handler({ headers }, res); return res }

afterEach(() => { vi.unstubAllEnvs(); ingest.mockClear() })

describe('/api/ingest', () => {
  it('refuses every call when CRON_SECRET is not set', async () => {
    vi.stubEnv('CRON_SECRET', undefined)
    expect((await call({})).statusCode).toBe(503)
    expect(ingest).not.toHaveBeenCalled()
  })

  it('refuses a missing or wrong bearer token', async () => {
    vi.stubEnv('CRON_SECRET', 's3cret')
    expect((await call({})).statusCode).toBe(401)
    expect((await call({ authorization: 'Bearer nope' })).statusCode).toBe(401)
    expect(ingest).not.toHaveBeenCalled()
  })

  it('runs the ingest with the right token', async () => {
    vi.stubEnv('CRON_SECRET', 's3cret')
    expect((await call({ authorization: 'Bearer s3cret' })).statusCode).toBe(200)
    expect(ingest).toHaveBeenCalledOnce()
  })
})
