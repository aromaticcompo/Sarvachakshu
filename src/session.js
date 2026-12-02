import { useEffect, useState } from 'react'

// Server enforces the real limits; this keeps the UI in step with them.
let role = null
let idleMs = 15 * 60_000

export async function loadSession() {
  try {
    const res = await fetch('/api/auth?action=me', { cache: 'no-store' })
    if (res.ok) { const d = await res.json(); role = d.role; idleMs = d.idleMinutes * 60_000 }
  } catch { /* offline or static copy */ }
  return role
}

export const sessionRole = () => role

export async function logout(expired = false) {
  try { await fetch('/api/auth?action=logout', { method: 'POST' }) } catch { /* ignore */ }
  location.replace('/gate.html' + (expired ? '?expired=1' : ''))
}

// Any API call answered with 401 means the session ended: go back to the gate.
const nativeFetch = window.fetch.bind(window)
window.fetch = async (...args) => {
  const res = await nativeFetch(...args)
  const url = String(args[0]?.url || args[0])
  if (res.status === 401 && url.includes('/api/') && !url.includes('/api/auth')) location.replace('/gate.html?expired=1')
  return res
}

export function useIdleTimeout() {
  const [, force] = useState(0)
  useEffect(() => {
    if (!role) return
    let lastActive = Date.now(), lastPing = Date.now()
    const activity = () => {
      lastActive = Date.now()
      // Tell the server about activity at most once a minute so the session keeps sliding.
      if (Date.now() - lastPing > 60_000) { lastPing = Date.now(); nativeFetch('/api/auth?action=me', { cache: 'no-store' }).then(r => { if (r.status === 401) location.replace('/gate.html?expired=1') }).catch(() => {}) }
    }
    const events = ['pointerdown', 'keydown', 'scroll', 'mousemove', 'touchstart', 'visibilitychange']
    events.forEach(e => window.addEventListener(e, activity, { passive: true }))
    const timer = setInterval(() => { if (Date.now() - lastActive > idleMs) logout(true); else force(n => n + 1) }, 15_000)
    return () => { events.forEach(e => window.removeEventListener(e, activity)); clearInterval(timer) }
  }, [])
}
