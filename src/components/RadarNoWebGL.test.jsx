import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import ThemedRadar from './ThemedRadar'

afterEach(() => { cleanup(); vi.restoreAllMocks() })

it('leaves the page intact when the browser has no WebGL', () => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
  render(<main><p>page text</p><ThemedRadar placement="site" /></main>)
  expect(screen.getByText('page text')).toBeTruthy()
  expect(document.querySelector('.radar-canvas')).toBeTruthy()
})
