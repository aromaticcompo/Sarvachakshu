import { afterEach, describe, expect, it, vi } from 'vitest'
import { applyTheme, cssVar, onThemeChange, readStoredTheme, resolveTheme } from './theme'

describe('resolveTheme', () => {
  it('uses a stored dark choice over a light device', () => expect(resolveTheme('dark', false)).toBe('dark'))
  it('uses a stored light choice over a dark device', () => expect(resolveTheme('light', true)).toBe('light'))
  it('follows a dark device when nothing is stored', () => expect(resolveTheme(null, true)).toBe('dark'))
  it('follows a light device when nothing is stored', () => expect(resolveTheme(null, false)).toBe('light'))
  it('ignores an unknown stored value', () => expect(resolveTheme('purple', true)).toBe('dark'))
})

describe('readStoredTheme', () => {
  afterEach(() => vi.restoreAllMocks())
  it('returns null when storage throws', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked') })
    expect(readStoredTheme()).toBeNull()
  })
})

describe('cssVar', () => {
  it('reads a custom property set on the root', () => {
    document.documentElement.style.setProperty('--accent', '#0b84d8')
    expect(cssVar('--accent')).toBe('#0b84d8')
  })
})

describe('applyTheme', () => {
  it('sets data-theme and the theme-color meta', () => {
    document.head.innerHTML = '<meta name="theme-color" content="#000000" />'
    applyTheme('dark')
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(document.querySelector('meta[name=theme-color]').content).toBe('#06182a')
  })
  it('tells subscribers the new theme', () => {
    const seen = vi.fn()
    const off = onThemeChange(seen)
    applyTheme('light')
    off()
    expect(seen).toHaveBeenCalledWith('light')
  })
})
