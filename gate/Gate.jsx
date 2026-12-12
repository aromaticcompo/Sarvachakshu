import { useEffect, useRef, useState } from 'react'
import { animate } from 'animejs'
import { Eye } from 'lucide-react'
import ThemedRadar from '../src/components/ThemedRadar'
import { reducedMotion } from '../src/motion'
import { formatIST } from './clock'

const EMPTY = ['', '', '', '', '', '']
const expired = new URLSearchParams(location.search).get('expired')

// Decorative only: nothing is fetched before sign-in. "Receiving" just means the site is up.
function Pulse() {
  const rings = useRef([])
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000)
    if (reducedMotion()) return () => clearInterval(timer)
    const loops = rings.current.map((ring, index) => animate(ring, {
      scale: [1, 3], opacity: [0.7, 0], duration: 2000, delay: index * 1000, loop: true, ease: 'outQuad',
    }))
    return () => { clearInterval(timer); loops.forEach(loop => loop.revert()) }
  }, [])
  return <div className="live">
    <span className="dot" aria-hidden="true">
      <span className="ring" ref={node => { rings.current[0] = node }} />
      <span className="ring" ref={node => { rings.current[1] = node }} />
    </span>
    Receiving
    <time dateTime={now.toISOString()}>{formatIST(now)}</time>
  </div>
}

export default function Gate() {
  const [owner, setOwner] = useState(false)
  const [digits, setDigits] = useState(EMPTY)
  const [password, setPassword] = useState('')
  const [ownerCode, setOwnerCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState(() => ({ text: expired ? 'Session expired after inactivity. Enter a new code.' : '', ok: false }))
  const boxes = useRef([])
  const passwordBox = useRef(null)
  const code = digits.join('')
  const complete = /^\d{6}$/.test(code)

  useEffect(() => { (owner ? passwordBox.current : boxes.current[0])?.focus() }, [owner])

  async function submit(action, payload) {
    setBusy(true)
    setMessage({ text: 'Verifying…', ok: false })
    try {
      const res = await fetch('/api/auth?action=' + action, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'Verification failed')
      setMessage({ text: 'Verified. Loading…', ok: true })
      // The gate is served in place of the requested page, so the address is often already '/#page'.
      // Replacing it with the same address only jumps to the hash without reloading, so reload instead.
      if (location.pathname === '/') location.reload()
      else location.replace('/' + location.hash)
    } catch (error) {
      setMessage({ text: error.message, ok: false })
      setBusy(false)
      if (action === 'code') { setDigits(EMPTY); boxes.current[0]?.focus() }
      else setOwnerCode('')
    }
  }

  function fill(next, focusAt) {
    setDigits(next)
    boxes.current[Math.min(focusAt, 5)]?.focus()
    if (/^\d{6}$/.test(next.join(''))) submit('code', { code: next.join('') })
  }

  function type(index, value) {
    const digit = value.replace(/\D/g, '').slice(-1)
    const next = [...digits]
    next[index] = digit
    fill(next, digit ? index + 1 : index)
  }

  function paste(event) {
    const pasted = (event.clipboardData.getData('text') || '').replace(/\D/g, '').slice(0, 6)
    if (!pasted) return
    event.preventDefault()
    const next = [...EMPTY]
    pasted.split('').forEach((digit, index) => { next[index] = digit })
    fill(next, pasted.length)
  }

  function keys(index, event) {
    if (event.key === 'Backspace' && !digits[index]) boxes.current[index - 1]?.focus()
    if (event.key === 'ArrowLeft') boxes.current[index - 1]?.focus()
    if (event.key === 'ArrowRight') boxes.current[index + 1]?.focus()
  }

  return <>
    <ThemedRadar placement="gate" />
    <main className="gate-panel">
      <div className="brand">
        <span className="eye" aria-hidden="true"><Eye size={18} /></span>
        <div><strong>Sarvachakshu</strong><small>सर्वचक्षु · open-source monitoring, India</small></div>
      </div>

      {!owner && <form autoComplete="off" onSubmit={event => { event.preventDefault(); if (complete && !busy) submit('code', { code }) }}>
        <h1>Enter access code</h1>
        <p className="sub">Use the 6-digit code from the Sarvachakshu authenticator. Each code works once, and your session ends after 15 minutes of inactivity.</p>
        <div className="digits" role="group" aria-label="6-digit access code">
          {digits.map((digit, index) => <input key={index} ref={node => { boxes.current[index] = node }}
            inputMode="numeric" maxLength={1} aria-label={'Digit ' + (index + 1)} value={digit}
            onChange={event => type(index, event.target.value)} onKeyDown={event => keys(index, event)} onPaste={paste} />)}
        </div>
        <button className="go" type="submit" disabled={!complete || busy}>Verify</button>
      </form>}

      {owner && <form onSubmit={event => { event.preventDefault(); if (!busy) submit('owner', { password, code: ownerCode }) }}>
        <h1>Owner sign-in</h1>
        <p className="sub">Sign in with the owner password. Once you link an authenticator, enter the 6-digit code from your authenticator app too.</p>
        <input className="pw" ref={passwordBox} type="password" name="password" autoComplete="current-password"
          placeholder="Owner password" aria-label="Owner password" value={password} onChange={event => setPassword(event.target.value)} />
        <input className="pw" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6}
          placeholder="6-digit code (if linked)" aria-label="Owner authenticator code" value={ownerCode}
          onChange={event => setOwnerCode(event.target.value.replace(/\D/g, '').slice(0, 6))} />
        <button className="go" type="submit" disabled={busy}>Sign in</button>
      </form>}

      <p className={'msg' + (message.ok ? ' ok' : '')} role="status" aria-live="polite">{message.text}</p>
      <div className="foot">
        <span>Unauthorised access is not permitted.</span>
        <button type="button" className="switch" onClick={() => { setOwner(value => !value); setMessage({ text: '', ok: false }) }}>
          {owner ? 'Use access code' : 'Owner sign-in'}
        </button>
      </div>
      <Pulse />
    </main>
  </>
}
