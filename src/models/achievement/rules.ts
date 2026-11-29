import { HP_MAX, type LedgerEntryType } from '@/constants/game'
import { kindOf } from '@/models/behavior/kind'
import type { ObjectiveState } from '@/models/objective-submission/rules'

import { type AchievementMetric, ACHIEVEMENTS } from './constants'

export type AchievementEntry = {
  type: LedgerEntryType
  xpDelta: number
  hpDelta: number
  coinDelta: number
  createdAt: Date
  reversed: boolean
}

export type AchievementFacts = Record<AchievementMetric, number>

const DAY_IN_MS = 24 * 60 * 60 * 1000

// From the deltas applied, not the behavior, since editing a behavior only changes the next entries
export const countPositiveBehaviors = (entries: readonly AchievementEntry[]) =>
  entries.filter(
    (entry) =>
      entry.type === 'behavior' &&
      !entry.reversed &&
      kindOf({
        xp: entry.xpDelta,
        hp: entry.hpDelta,
        coins: entry.coinDelta
      }) === 'positive'
  ).length

export const countBossVictories = (entries: readonly AchievementEntry[]) =>
  entries.filter((entry) => entry.type === 'boss_reward' && !entry.reversed)
    .length

export const countCompletedMissions = (
  missions: readonly { objectives: readonly { state: ObjectiveState }[] }[]
) =>
  missions.filter(
    ({ objectives }) =>
      objectives.length > 0 &&
      objectives.every(({ state }) => state === 'approved')
  ).length

// Replays the HP from the deltas, reversals included, since each entry stores what it actually applied.
// An enrollment starts at HP_MAX, so the first stretch counts from when the student joined
export const longestDaysWithoutFalling = (
  entries: readonly AchievementEntry[],
  enrolledAt: Date,
  now: Date
) => {
  let hp = HP_MAX
  let stretchStart: Date | undefined = enrolledAt
  let longestInMs = 0
  const chronological = entries.toSorted(
    (a, b) => a.createdAt.getTime() - b.createdAt.getTime()
  )
  for (const entry of chronological) {
    const next = hp + entry.hpDelta
    if (stretchStart && next === 0) {
      longestInMs = Math.max(
        longestInMs,
        entry.createdAt.getTime() - stretchStart.getTime()
      )
      stretchStart = undefined
    } else if (!stretchStart && next > 0) {
      stretchStart = entry.createdAt
    }
    hp = next
  }
  if (stretchStart) {
    longestInMs = Math.max(longestInMs, now.getTime() - stretchStart.getTime())
  }
  return Math.floor(longestInMs / DAY_IN_MS)
}

export const achievementsOf = (facts: AchievementFacts) =>
  ACHIEVEMENTS.map((achievement) => ({
    ...achievement,
    progress: Math.min(facts[achievement.metric], achievement.goal),
    unlocked: facts[achievement.metric] >= achievement.goal
  }))
