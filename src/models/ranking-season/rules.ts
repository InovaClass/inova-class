import type { LedgerEntryType } from '@/constants/game'

export type SeasonEntry = {
  enrollmentId: string
  type: LedgerEntryType
  xpDelta: number
  reversed: boolean
}

// Only the XP earned in the season and not reversed. A reversal never counts, so taking back an entry
// of an earlier season takes nothing from this one, and the season's XP is never negative (#107)
export const seasonXpOf = (entries: readonly SeasonEntry[]) => {
  const xp = new Map<string, number>()
  for (const entry of entries) {
    if (entry.type === 'reversal' || entry.reversed) continue
    xp.set(
      entry.enrollmentId,
      (xp.get(entry.enrollmentId) ?? 0) + entry.xpDelta
    )
  }
  return xp
}

// `xp` becomes the season's, which the ranking orders by, and `totalXp` keeps the one of the level
export const withSeasonXp = <
  Student extends { enrollmentId: string; xp: number }
>(
  students: readonly Student[],
  entries: readonly SeasonEntry[]
) => {
  const xp = seasonXpOf(entries)
  return students.map((student) => ({
    ...student,
    xp: xp.get(student.enrollmentId) ?? 0,
    totalXp: student.xp
  }))
}
