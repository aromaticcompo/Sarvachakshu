import { expect, it } from 'vitest'
import { formatIST } from './clock'

it('formats a moment as 24-hour India time', () => {
  expect(formatIST(new Date('2026-12-03T09:02:07Z'))).toBe('14:32:07 IST')
})

it('keeps midnight as 00, not 24', () => {
  expect(formatIST(new Date('2026-12-03T18:30:00Z'))).toBe('00:00:00 IST')
})
