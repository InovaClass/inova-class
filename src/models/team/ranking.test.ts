import { describe, expect, test } from 'vitest'

import { rankTeams } from './ranking'

describe('rankTeams', () => {
  const teams = [
    { id: 'a', name: 'Águias' },
    { id: 'b', name: 'Lobos' },
    { id: 'c', name: 'Corujas' }
  ]

  test('sums the XP of the members of each team', () => {
    const ranked = rankTeams(teams, [
      { teamId: 'a', xp: 30 },
      { teamId: 'a', xp: 20 },
      { teamId: 'b', xp: 80 },
      { teamId: null, xp: 500 }
    ])

    expect(
      ranked.map(({ id, xp, memberCount, position }) => ({
        id,
        xp,
        memberCount,
        position
      }))
    ).toEqual([
      { id: 'b', xp: 80, memberCount: 1, position: 1 },
      { id: 'a', xp: 50, memberCount: 2, position: 2 },
      { id: 'c', xp: 0, memberCount: 0, position: 3 }
    ])
  })

  test('gives tied teams the same position', () => {
    const ranked = rankTeams(teams, [
      { teamId: 'a', xp: 40 },
      { teamId: 'b', xp: 40 }
    ])

    expect(ranked.map(({ position }) => position)).toEqual([1, 1, 3])
  })
})
