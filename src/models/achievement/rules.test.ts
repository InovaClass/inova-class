import { describe, expect, test } from 'vitest'

import { HP_MAX } from '@/constants/game'

import {
  type AchievementEntry,
  achievementsOf,
  countBossVictories,
  countCompletedMissions,
  countPositiveBehaviors,
  longestDaysWithoutFalling
} from './rules'

const day = (n: number) => new Date(Date.UTC(2026, 0, 1 + n))

const entry = (fields: Partial<AchievementEntry>): AchievementEntry => ({
  type: 'behavior',
  xpDelta: 0,
  hpDelta: 0,
  coinDelta: 0,
  createdAt: day(0),
  reversed: false,
  ...fields
})

describe('countPositiveBehaviors', () => {
  test("counts the behaviors that gave points and weren't reversed", () => {
    const count = countPositiveBehaviors([
      entry({ xpDelta: 10 }),
      entry({ coinDelta: 5 }),
      entry({ xpDelta: 10, reversed: true }),
      entry({ hpDelta: -5 }),
      entry({ type: 'quest_reward', xpDelta: 20 })
    ])

    expect(count).toBe(2)
  })
})

describe('countBossVictories', () => {
  test("counts the boss rewards that weren't reversed", () => {
    const count = countBossVictories([
      entry({ type: 'boss_reward', xpDelta: 30 }),
      entry({ type: 'boss_reward', xpDelta: 30, reversed: true }),
      entry({ type: 'boss_damage', hpDelta: -5 })
    ])

    expect(count).toBe(1)
  })
})

describe('countCompletedMissions', () => {
  test('counts the missions whose objectives were all approved', () => {
    const count = countCompletedMissions([
      { objectives: [{ state: 'approved' }, { state: 'approved' }] },
      { objectives: [{ state: 'approved' }, { state: 'pending' }] },
      { objectives: [] }
    ])

    expect(count).toBe(1)
  })
})

describe('longestDaysWithoutFalling', () => {
  test('counts from the enrollment while the student never fell', () => {
    const days = longestDaysWithoutFalling(
      [entry({ hpDelta: -10, createdAt: day(3) })],
      day(0),
      day(12)
    )

    expect(days).toBe(12)
  })

  test('restarts after a fall, from when the HP came back', () => {
    const days = longestDaysWithoutFalling(
      [
        entry({ hpDelta: -HP_MAX, createdAt: day(5) }),
        entry({ type: 'hp_restore', hpDelta: HP_MAX, createdAt: day(7) })
      ],
      day(0),
      day(10)
    )

    expect(days).toBe(5)
  })

  test('keeps a longer stretch that ended in a fall', () => {
    const days = longestDaysWithoutFalling(
      [
        entry({ hpDelta: -HP_MAX, createdAt: day(40) }),
        entry({ type: 'hp_restore', hpDelta: HP_MAX, createdAt: day(41) })
      ],
      day(0),
      day(45)
    )

    expect(days).toBe(40)
  })

  test('counts nothing while the student is still without HP', () => {
    const days = longestDaysWithoutFalling(
      [entry({ hpDelta: -HP_MAX, createdAt: day(0) })],
      day(0),
      day(20)
    )

    expect(days).toBe(0)
  })

  test('orders the entries by date before replaying them', () => {
    const days = longestDaysWithoutFalling(
      [
        entry({ type: 'hp_restore', hpDelta: HP_MAX, createdAt: day(4) }),
        entry({ hpDelta: -HP_MAX, createdAt: day(2) })
      ],
      day(0),
      day(10)
    )

    expect(days).toBe(6)
  })
})

describe('achievementsOf', () => {
  test('unlocks each achievement whose goal was reached and caps the progress', () => {
    const achievements = achievementsOf({
      positiveBehaviors: 12,
      level: 3,
      completedMissions: 0,
      bossVictories: 1,
      daysWithoutFalling: 30
    })

    expect(
      achievements.map(({ id, progress, unlocked }) => ({
        id,
        progress,
        unlocked
      }))
    ).toEqual([
      { id: 'first-praise', progress: 1, unlocked: true },
      { id: 'role-model', progress: 10, unlocked: true },
      { id: 'first-mission', progress: 0, unlocked: false },
      { id: 'level-5', progress: 3, unlocked: false },
      { id: 'level-10', progress: 3, unlocked: false },
      { id: 'boss-slayer', progress: 1, unlocked: true },
      { id: 'unshakable', progress: 30, unlocked: true }
    ])
  })
})
