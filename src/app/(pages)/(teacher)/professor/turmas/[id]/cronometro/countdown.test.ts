import { describe, expect, it } from 'vitest'

import { describeRemaining, formatRemaining, parseMinutes } from './countdown'

describe('formatRemaining', () => {
  it('shows minutes and seconds', () => {
    expect(formatRemaining(5 * 60_000)).toBe('05:00')
    expect(formatRemaining(61_000)).toBe('01:01')
  })

  it('rounds a partial second up', () => {
    expect(formatRemaining(59_001)).toBe('01:00')
    expect(formatRemaining(1)).toBe('00:01')
  })

  it('stops at zero', () => {
    expect(formatRemaining(0)).toBe('00:00')
    expect(formatRemaining(-500)).toBe('00:00')
  })
})

describe('describeRemaining', () => {
  it('spells out minutes and seconds', () => {
    expect(describeRemaining(61_000)).toBe('1 minuto e 1 segundo')
    expect(describeRemaining(3 * 60_000)).toBe('3 minutos')
    expect(describeRemaining(45_000)).toBe('45 segundos')
    expect(describeRemaining(0)).toBe('0 segundos')
  })
})

describe('parseMinutes', () => {
  it('accepts a whole number of minutes in range', () => {
    expect(parseMinutes(' 15 ')).toBe(15)
    expect(parseMinutes('99')).toBe(99)
  })

  it('rejects anything else', () => {
    for (const value of ['', '0', '100', '1.5', '-2', 'dez']) {
      expect(parseMinutes(value)).toBeUndefined()
    }
  })
})
