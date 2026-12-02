import { createHmac, randomBytes } from 'node:crypto'

const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
export function base32(buf) {
  let bits = 0, value = 0, out = ''
  for (const byte of buf) {
    value = (value << 8) | byte; bits += 8
    while (bits >= 5) { out += B32[(value >>> (bits - 5)) & 31]; bits -= 5 }
  }
  if (bits > 0) out += B32[(value << (5 - bits)) & 31]
  return out
}
function unbase32(str) {
  let bits = 0, value = 0
  const out = []
  for (const ch of str.replace(/=+$/, '').toUpperCase()) {
    const i = B32.indexOf(ch)
    if (i < 0) continue
    value = (value << 5) | i; bits += 5
    if (bits >= 8) { out.push((value >>> (bits - 8)) & 255); bits -= 8 }
  }
  return Buffer.from(out)
}

export const newSecret = () => base32(randomBytes(20))

// RFC 6238: SHA-1, 30-second steps, 6 digits (what Google Authenticator uses).
export function totp(secret, step) {
  const msg = Buffer.alloc(8)
  msg.writeBigUInt64BE(BigInt(step))
  const h = createHmac('sha1', unbase32(secret)).update(msg).digest()
  const o = h[h.length - 1] & 15
  const n = ((h[o] & 127) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3]
  return String(n % 1_000_000).padStart(6, '0')
}

// Returns the matching time step (allowing one step of clock drift each way), or null.
export function verifyTotp(secret, code, now = Date.now()) {
  const step = Math.floor(now / 30_000)
  for (const s of [step, step - 1, step + 1]) if (totp(secret, s) === code) return s
  return null
}

export const otpauthUrl = (secret, account = 'owner') =>
  `otpauth://totp/${encodeURIComponent('Sarvachakshu:' + account)}?secret=${secret}&issuer=Sarvachakshu&algorithm=SHA1&digits=6&period=30`
