import { useCallback, useEffect, useState } from 'react'

export const THEME_KEY = 'sarvachakshu-theme'
const PAGE_COLOR = { light: '#f2f8fd', dark: '#06182a' }
const listeners = new Set()

export function resolveTheme(stored, prefersDark) {
  if (stored === 'light' || stored === 'dark') return stored
  return prefersDark ? 'dark' : 'light'
}

export function readStoredTheme() {
  try {
    const value = localStorage.getItem(THEME_KEY)
    return value === 'light' || value === 'dark' ? value : null
  } catch {
    return null
  }
}

function prefersDark() {
  try { return window.matchMedia('(prefers-color-scheme: dark)').matches } catch { return false }
}

export function currentTheme() {
  const set = document.documentElement.dataset.theme
  return set === 'light' || set === 'dark' ? set : resolveTheme(readStoredTheme(), prefersDark())
}

export function applyTheme(theme) {
  document.documentElement.dataset.theme = theme
  const meta = document.querySelector('meta[name=theme-color]')
  if (meta) meta.content = PAGE_COLOR[theme]
  listeners.forEach(listener => listener(theme))
}

export function onThemeChange(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

// Reads a CSS custom property, e.g. cssVar('--accent'), for canvas drawing.
export function cssVar(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim()
}

export function useTheme() {
  const [theme, setTheme] = useState(currentTheme)
  // Every component using the hook follows a change made anywhere on the page.
  useEffect(() => onThemeChange(setTheme), [])
  const toggle = useCallback(() => {
    const next = theme === 'dark' ? 'light' : 'dark'
    try { localStorage.setItem(THEME_KEY, next) } catch { /* private mode: keep it for this session */ }
    applyTheme(next)
    setTheme(next)
  }, [theme])
  return [theme, toggle]
}
