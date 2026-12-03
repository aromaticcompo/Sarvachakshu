import { createRoot } from 'react-dom/client'
import '@fontsource/playfair-display/700.css'
import '@fontsource/libre-franklin/400.css'
import '@fontsource/libre-franklin/600.css'
import '@fontsource/libre-franklin/700.css'
import '@fontsource/roboto-mono/400.css'
import { applyTheme, readStoredTheme, resolveTheme } from '../src/theme'
import Gate from './Gate'
import './gate.css'

const prefersDark = (() => { try { return matchMedia('(prefers-color-scheme: dark)').matches } catch { return false } })()
applyTheme(resolveTheme(readStoredTheme(), prefersDark))
createRoot(document.getElementById('root')).render(<Gate />)
