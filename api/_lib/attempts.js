// Brute-force limits for the sign-in API.
//
// Each attempt is written to auth_attempts *before* the limit is checked, inside one transaction
// that holds an advisory lock. Requests sent at the same moment are therefore counted one after
// another, so a burst of parallel guesses can't all slip under the limit. A successful sign-in
// removes its own row, so only failures (and attempts still in flight) count.

export const PER_IP_LIMIT = 8     // attempts per IP address in the window
export const GLOBAL_LIMIT = 30    // failed attempts of one kind from all addresses in the window
const OWNER_CODE_LIMIT = 10
const LOCK_KEY = 'sarvachakshu:auth_attempts'

// During a global owner pause, keep the reservation for the per-IP check.
// Reuse that row when reserving a code check so the request counts once per IP.
export async function reserveAttempt(sql, ip, kind, existingId) {
  const [, inserted, counted] = await sql.transaction([
    sql`SELECT pg_advisory_xact_lock(hashtext(${LOCK_KEY}))`,
    existingId == null
      ? sql`INSERT INTO auth_attempts (ip, kind) VALUES (${ip}, ${kind}) RETURNING id`
      : sql`UPDATE auth_attempts SET kind = ${kind} WHERE id = ${existingId} RETURNING id`,
    sql`SELECT count(*) FILTER (WHERE ip = ${ip})::int AS per_ip,
               count(*) FILTER (WHERE kind = ${kind})::int AS global
        FROM auth_attempts WHERE at > now() - interval '15 minutes'`,
  ], { isolationLevel: 'ReadCommitted' })
  const id = inserted[0].id
  const { per_ip, global } = counted[0]
  // The counts include this attempt, so "> limit" means the limit was already used up.
  const globalLimit = kind === 'owner-code' ? OWNER_CODE_LIMIT : GLOBAL_LIMIT
  const reason = per_ip > PER_IP_LIMIT ? 'ip' : global > globalLimit ? 'global' : null
  if (reason) {
    if ((reason === 'global' && kind === 'owner') || existingId != null) return { allowed: false, reason, id }
    // A refused attempt doesn't count, so hammering a locked endpoint doesn't extend the lockout.
    await releaseAttempt(sql, id)
    return { allowed: false, reason }
  }
  return { allowed: true, id }
}

export const releaseAttempt = (sql, id) => sql`DELETE FROM auth_attempts WHERE id = ${id}`
