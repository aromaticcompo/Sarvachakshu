import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const seen = vi.hoisted(() => ({ props: null, explode: false }))
vi.mock('./Radar/Radar', () => ({
  default: props => {
    if (seen.explode) throw new Error('no WebGL')
    seen.props = props
    return <div data-testid="radar" />
  },
}))
const { default: ThemedRadar } = await import('./ThemedRadar')
const { applyTheme } = await import('../theme')

const stubMotion = reduce => vi.stubGlobal('matchMedia', vi.fn(query => ({ matches: query.includes('reduced-motion') ? reduce : false, addEventListener() {}, removeEventListener() {} })))

describe('ThemedRadar', () => {
  beforeEach(() => { seen.props = null; seen.explode = false; stubMotion(false) })
  afterEach(() => { cleanup(); vi.unstubAllGlobals() })

  it('uses the dark accent without light mode on a dark page', () => {
    document.documentElement.dataset.theme = 'dark'
    render(<ThemedRadar placement="site" />)
    expect(seen.props.color).toBe('#38b6ff')
    expect(seen.props.lightMode).toBe(false)
  })

  it('turns on light mode on a light page', () => {
    document.documentElement.dataset.theme = 'light'
    render(<ThemedRadar placement="site" />)
    expect(seen.props.lightMode).toBe(true)
    expect(seen.props.color).toBe('#0b84d8')
  })

  it('follows a theme change made elsewhere', () => {
    document.documentElement.dataset.theme = 'light'
    render(<ThemedRadar placement="site" />)
    act(() => applyTheme('dark'))
    expect(seen.props.color).toBe('#38b6ff')
  })

  it('pauses when reduced motion is on', () => {
    stubMotion(true)
    render(<ThemedRadar placement="gate" />)
    expect(seen.props.paused).toBe(true)
  })

  it('renders nothing, and keeps the page, when the radar throws', () => {
    seen.explode = true
    vi.spyOn(console, 'error').mockImplementation(() => {})
    render(<main><p>page text</p><ThemedRadar placement="site" /></main>)
    expect(screen.getByText('page text')).toBeTruthy()
    expect(screen.queryByTestId('radar')).toBeNull()
  })
})
