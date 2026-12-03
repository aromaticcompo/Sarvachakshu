import { Component, useEffect, useState } from 'react'
import Radar from './Radar/Radar'
import { useTheme } from '../theme'
import { reducedMotion } from '../motion'

// The radar is decoration: if it fails (no WebGL, a driver bug), show nothing and keep the page.
class Quiet extends Component {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch() {}
  render() { return this.state.failed ? null : this.props.children }
}

const ACCENT = { light: '#0b84d8', dark: '#38b6ff' }
const PLACEMENT = {
  site: { centerX: 0.75, centerY: 0.3, opacity: 0.45, targets: 4, clutter: 0.15, mouseInteraction: true },
  gate: { centerX: 0.5, centerY: 0.5, opacity: 0.55, targets: 3, mouseInteraction: false },
}

export default function ThemedRadar({ placement = 'site' }) {
  const [theme] = useTheme()
  const [hidden, setHidden] = useState(() => typeof document !== 'undefined' && document.hidden)
  useEffect(() => {
    const sync = () => setHidden(document.hidden)
    document.addEventListener('visibilitychange', sync)
    return () => document.removeEventListener('visibilitychange', sync)
  }, [])
  const small = typeof window !== 'undefined' && window.innerWidth < 640
  const props = {
    ...PLACEMENT[placement],
    ...(small ? { dpr: 1, targets: 2 } : {}),
    mode: 'sweep',
    color: ACCENT[theme],
    lightMode: theme === 'light',
    grain: 0,
    fade: 0.4,
    paused: reducedMotion() || hidden,
  }
  return <div className={placement + '-radar'} aria-hidden="true">
    <Quiet><Radar {...props} /></Quiet>
  </div>
}
