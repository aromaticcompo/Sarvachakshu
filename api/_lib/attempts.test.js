import { describe, expect, it } from 'vitest'
import { GLOBAL_LIMIT, PER_IP_LIMIT, reserveAttempt } from './attempts.js'

// A stand-in for the Neon client: records queries and answers the transaction with given counts.
function fakeSql({ perIp, global }) {
  const log = []
  const sql = (strings, ...values) => {
    const text = strings.join('?')
    log.push(text)
    return Promise.resolve([])
  }
  sql.transaction = async (queries, options) => {
    log.push('transaction:' + options.isolationLevel)
    return [[{}], [{ id: 42 }], [{ per_ip: perIp, global }]]
  }
  return { sql, log }
}

describe('reserveAttempt', () => {
  it('records the attempt and allows it while under both limits', async () => {
    const { sql, log } = fakeSql({ perIp: PER_IP_LIMIT, global: GLOBAL_LIMIT })
    await expect(reserveAttempt(sql, '1.2.3.4', 'code')).resolves.toEqual({ allowed: true, id: 42 })
    expect(log.some(q => q.startsWith('DELETE'))).toBe(false)
  })

  it('takes the advisory lock, inserts and counts inside one transaction', async () => {
    const { sql, log } = fakeSql({ perIp: 1, global: 1 })
    await reserveAttempt(sql, '1.2.3.4', 'owner')
    const [lock, insert, count] = log
    expect(lock).toContain('pg_advisory_xact_lock')
    expect(insert).toContain('INSERT INTO auth_attempts')
    expect(count).toContain('count(*)')
    expect(log).toContain('transaction:ReadCommitted')
  })

  it('refuses and releases the row once one IP has used its limit', async () => {
    const { sql, log } = fakeSql({ perIp: PER_IP_LIMIT + 1, global: 1 })
    await expect(reserveAttempt(sql, '1.2.3.4', 'code')).resolves.toEqual({ allowed: false, reason: 'ip' })
    expect(log.at(-1)).toContain('DELETE FROM auth_attempts WHERE id')
  })

  it('refuses once all addresses together have used the global limit', async () => {
    const { sql } = fakeSql({ perIp: 1, global: GLOBAL_LIMIT + 1 })
    await expect(reserveAttempt(sql, '5.6.7.8', 'code')).resolves.toEqual({ allowed: false, reason: 'global' })
  })
})
