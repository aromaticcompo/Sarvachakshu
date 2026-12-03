// The two approved animations (briefing cascade, sliding switch with option fan-in).
// Every helper is a no-op, or an instant jump, when the reader asks for reduced motion.
import { animate, stagger } from 'animejs'

export function reducedMotion() {
  try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches } catch { return false }
}

const list = nodes => Array.from(nodes || [])

export function cascadeIn(nodes) {
  const targets = list(nodes)
  if (!targets.length || reducedMotion()) return
  animate(targets, { translateY: [16, 0], opacity: [0, 1], delay: (_, index) => Math.min(index, 12) * 55, duration: 520, ease: 'outCubic' })
}

export function fanIn(nodes) {
  const targets = list(nodes)
  if (!targets.length || reducedMotion()) return
  animate(targets, { translateX: [-10, 0], opacity: [0, 1], delay: stagger(40), duration: 380, ease: 'outCubic' })
}

// The fill sits 2px inside the switch, so its offset is the button's minus that padding.
export function slideTo(fill, target, instant = false) {
  if (!fill || !target) return
  const x = target.offsetLeft - 2
  const width = target.offsetWidth
  if (instant || reducedMotion()) {
    fill.style.width = width + 'px'
    fill.style.transform = 'translateX(' + x + 'px)'
    return
  }
  animate(fill, { translateX: x, width, duration: 520, ease: 'outBack(1.6)' })
}
