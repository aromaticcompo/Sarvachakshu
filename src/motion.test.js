import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('animejs', () => ({ animate: vi.fn(), stagger: vi.fn(step => step) }))
const { animate } = await import('animejs')
const { cascadeIn, slideTo } = await import('./motion')

const stubMotion = reduce => vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: reduce })))

describe('motion', () => {
  afterEach(() => { vi.unstubAllGlobals(); animate.mockClear() })

  it('skips the cascade when reduced motion is on', () => {
    stubMotion(true)
    cascadeIn([document.createElement('div')])
    expect(animate).not.toHaveBeenCalled()
  })

  it('cascades over 520ms otherwise', () => {
    stubMotion(false)
    cascadeIn([document.createElement('div')])
    expect(animate).toHaveBeenCalledTimes(1)
    expect(animate.mock.calls[0][1].duration).toBe(520)
  })

  it('caps the cascade delay so long lists do not stay hidden', () => {
    stubMotion(false)
    cascadeIn(Array.from({ length: 40 }, () => document.createElement('div')))
    const { delay } = animate.mock.calls[0][1]
    expect(delay(null, 3)).toBe(165)
    expect(delay(null, 39)).toBe(660)
  })

  it('places the switch fill directly when asked for an instant move', () => {
    stubMotion(false)
    const fill = document.createElement('span')
    const target = document.createElement('button')
    Object.defineProperty(target, 'offsetWidth', { value: 88 })
    Object.defineProperty(target, 'offsetLeft', { value: 76 })
    slideTo(fill, target, true)
    expect(fill.style.width).toBe('88px')
    expect(fill.style.transform).toBe('translateX(74px)')
    expect(animate).not.toHaveBeenCalled()
  })
})
