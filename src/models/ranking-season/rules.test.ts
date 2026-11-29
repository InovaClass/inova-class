import { describe, expect, test } from 'vitest'

import { type SeasonEntry, seasonXpOf, withSeasonXp } from './rules'

const entry = (overrides: Partial<SeasonEntry>): SeasonEntry => ({
  enrollmentId: 'a',
  type: 'behavior',
  xpDelta: 10,
  reversed: false,
  ...overrides
})

describe('seasonXpOf', () => {
  test('sums the XP of each enrollment', () => {
    expect(
      seasonXpOf([
        entry({ xpDelta: 10 }),
        entry({ type: 'quest_reward', xpDelta: 25 }),
        entry({ enrollmentId: 'b', xpDelta: 5 })
      ])
    ).toEqual(
      new Map([
        ['a', 35],
        ['b', 5]
      ])
    )
  })

  test('leaves out a reversed entry and every reversal', () => {
    expect(
      seasonXpOf([
        entry({ xpDelta: 10 }),
        entry({ xpDelta: 40, reversed: true }),
        entry({ type: 'reversal', xpDelta: -40 }),
        // The reversal of an entry of an earlier season, whose entry isn't in the list
        entry({ type: 'reversal', xpDelta: -15 })
      ])
    ).toEqual(new Map([['a', 10]]))
  })
})

describe('withSeasonXp', () => {
  test('ranks by the season XP and keeps the total for the level', () => {
    expect(
      withSeasonXp(
        [
          { enrollmentId: 'a', xp: 300 },
          { enrollmentId: 'b', xp: 50 }
        ],
        [entry({ enrollmentId: 'b', xpDelta: 20 })]
      )
    ).toEqual([
      { enrollmentId: 'a', xp: 0, totalXp: 300 },
      { enrollmentId: 'b', xp: 20, totalXp: 50 }
    ])
  })
})
