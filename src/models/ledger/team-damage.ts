import { TEAM_FALL_DAMAGE } from '@/models/team/constants'
import type {
  Balances,
  EntryChange,
  TeamDamagePlan
} from '@/repositories/ledger-repo'

import { applyDeltas } from './balance'

export const hasFallen = (before: Balances, after: Balances) =>
  before.hp > 0 && after.hp === 0

// Applied after every entry of the transaction, so a teammate in the same batch takes it from the
// balances the batch left. Only the entries cause it: damage never causes another round, even when a
// teammate falls from it (#103), and a teammate already without HP gets no entry
export const planTeamDamage: TeamDamagePlan = (changes, members, balances) => {
  const next = new Map(balances)
  const damages: ReturnType<TeamDamagePlan>['damages'] = []
  const damage = (change: EntryChange, memberId: string) => {
    const { applied, balances: after } = applyDeltas(next.get(memberId)!, {
      xpDelta: 0,
      hpDelta: -TEAM_FALL_DAMAGE,
      coinDelta: 0
    })
    if (applied.hpDelta === 0) return
    next.set(memberId, after)
    damages.push({
      enrollmentId: memberId,
      parentEntryId: change.entryId,
      sourceId: change.enrollmentId,
      hpDelta: applied.hpDelta
    })
  }
  const falls = changes.filter(
    ({ teamId, before, after }) => teamId && hasFallen(before, after)
  )
  for (const fall of falls) {
    const teammates = members.filter(
      ({ id, teamId }) => teamId === fall.teamId && id !== fall.enrollmentId
    )
    for (const { id } of teammates) damage(fall, id)
  }
  return { damages, balances: next }
}
