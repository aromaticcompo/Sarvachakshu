import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// The sign-in page is its own bundle: it is served without a session, so it must not
// share the app's /assets/ (which need one) and must contain no app code or data.
export default defineConfig({
  root: 'gate',
  base: '/gate/',
  publicDir: false,
  plugins: [react()],
  build: { outDir: '../dist/gate', emptyOutDir: true },
  server: { fs: { allow: ['..'] } },
})
