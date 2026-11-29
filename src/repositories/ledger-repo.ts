import {
  and,
  asc,
  desc,
  eq,
  inArray,
  isNotNull,
  isNull,
  ne,
  or,
  sql
} from 'drizzle-orm'
import { alias } from 'drizzle-orm/pg-core'

import { database } from '@/infra/database/client'
import {
  accounts,
  behaviors,
  bossBattles,
  consequences,
  enrollments,
  ledgerEntries,
  objectives,
  ownedItems,
  powers,
  randomEvents,
  rewards,
  users
} from '@/infra/database/schema'

export type Balances = Pick<
  typeof enrollments.$inferSelect,
  'xp' | 'hp' | 'coins'
>

type NewEntry = Omit<
  typeof ledgerEntries.$inferInsert,
  'id' | 'enrollmentId' | 'parentEntryId' | 'batchId' | 'createdAt'
>

export type EntryPlan = {
  entry: NewEntry
  derivedEntries: NewEntry[]
  balances: Balances
}

export type RecordedEntry = Pick<
  typeof ledgerEntries.$inferSelect,
  'id' | 'type' | 'xpDelta' | 'hpDelta' | 'coinDelta' | 'sourceId'
>

type ReversalPlan = { reversals: NewEntry[]; balances: Balances }

export type Transaction = Parameters<
  Parameters<typeof database.transaction>[0]
>[0]

const balanceColumns = {
  xp: enrollments.xp,
  hp: enrollments.hp,
  coins: enrollments.coins
}

const balancesOf = ({ xp, hp, coins }: Balances): Balances => ({
  xp,
  hp,
  coins
})

const writePlan = async (
  transaction: Transaction,
  enrollmentId: string,
  { entry, derivedEntries, balances }: EntryPlan,
  batchId?: string
) => {
  const [created] = await transaction
    .insert(ledgerEntries)
    .values({ ...entry, enrollmentId, batchId })
    .returning()
  const derived =
    derivedEntries.length > 0
      ? await transaction
          .insert(ledgerEntries)
          .values(
            derivedEntries.map((derivedEntry) => ({
              ...derivedEntry,
              enrollmentId,
              batchId,
              parentEntryId: created!.id
            }))
          )
          .returning()
      : []
  await transaction
    .update(enrollments)
    .set(balances)
    .where(eq(enrollments.id, enrollmentId))
  return { entry: created!, derivedEntries: derived, balances }
}

export type EntryChange = {
  enrollmentId: string
  teamId: string | null
  entryId: string
  before: Balances
  after: Balances
}

export type TeamDamagePlan = (
  changes: EntryChange[],
  members: { id: string; teamId: string }[],
  balances: ReadonlyMap<string, Balances>
) => {
  damages: {
    enrollmentId: string
    parentEntryId: string
    sourceId: string
    hpDelta: number
  }[]
  balances: ReadonlyMap<string, Balances>
}

// Always locked in the order of the ids, so two batches over the same students can't deadlock
const lockBalances = async (
  transaction: Transaction,
  enrollmentIds: string[]
) =>
  transaction
    .select({
      id: enrollments.id,
      classId: enrollments.classId,
      endedAt: enrollments.endedAt,
      ...balanceColumns
    })
    .from(enrollments)
    .where(inArray(enrollments.id, enrollmentIds))
    .orderBy(asc(enrollments.id))
    .for('update')

// The active teammates come in the same lock, in the order of the ids, since an entry that makes a
// student fall also damages them (#103)
const lockWithTeammates = async (
  transaction: Transaction,
  enrollmentIds: string[]
) => {
  const teamsOfTargets = transaction
    .select({ teamId: enrollments.teamId })
    .from(enrollments)
    .where(
      and(inArray(enrollments.id, enrollmentIds), isNotNull(enrollments.teamId))
    )
  const activeTeammate = and(
    inArray(enrollments.teamId, teamsOfTargets),
    isNull(enrollments.endedAt)
  )
  return transaction
    .select({
      id: enrollments.id,
      classId: enrollments.classId,
      teamId: enrollments.teamId,
      endedAt: enrollments.endedAt,
      ...balanceColumns
    })
    .from(enrollments)
    .where(or(inArray(enrollments.id, enrollmentIds), activeTeammate))
    .orderBy(asc(enrollments.id))
    .for('update')
}

type LockedRow = Awaited<ReturnType<typeof lockWithTeammates>>[number]

// `undefined` leaves the enrollment out, for an entry that would change nothing
type Plan = (
  balances: Balances,
  transaction: Transaction
) => EntryPlan | undefined | Promise<EntryPlan | undefined>

// The team damage comes after every entry, and only from the entries, so it never causes another
// round. Its entries point to the one that made the student fall, so they're reversed with it
const writeEntries = async (
  transaction: Transaction,
  locked: LockedRow[],
  plans: ReadonlyMap<string, Plan>,
  {
    planTeamDamage,
    batchId,
    afterWrite
  }: {
    planTeamDamage: TeamDamagePlan
    batchId?: string
    afterWrite?: (
      transaction: Transaction,
      enrollmentId: string,
      entryId: string
    ) => Promise<void>
  }
) => {
  const balances = new Map(locked.map((row) => [row.id, balancesOf(row)]))
  const recorded = new Map<string, Awaited<ReturnType<typeof writePlan>>>()
  const changes: EntryChange[] = []
  for (const row of locked) {
    const plan = plans.get(row.id)
    if (!plan) continue
    const before = balances.get(row.id)!
    const planned = await plan(before, transaction)
    if (!planned) continue
    const written = await writePlan(transaction, row.id, planned, batchId)
    balances.set(row.id, written.balances)
    recorded.set(row.id, written)
    changes.push({
      enrollmentId: row.id,
      teamId: row.teamId,
      entryId: written.entry.id,
      before,
      after: written.balances
    })
    await afterWrite?.(transaction, row.id, written.entry.id)
  }

  const members = locked.flatMap(({ id, teamId, endedAt }) =>
    teamId && !endedAt ? [{ id, teamId }] : []
  )
  const { damages, balances: damaged } = planTeamDamage(
    changes,
    members,
    balances
  )
  if (damages.length === 0) return recorded

  const authorOf = new Map(
    recorded.values().map(({ entry }) => [entry.id, entry.createdById])
  )
  await transaction.insert(ledgerEntries).values(
    damages.map(({ enrollmentId, parentEntryId, sourceId, hpDelta }) => ({
      enrollmentId,
      type: 'team_damage' as const,
      xpDelta: 0,
      hpDelta,
      coinDelta: 0,
      sourceId,
      parentEntryId,
      batchId,
      createdById: authorOf.get(parentEntryId)
    }))
  )
  const damagedIds = new Set(damages.map(({ enrollmentId }) => enrollmentId))
  for (const enrollmentId of damagedIds) {
    await transaction
      .update(enrollments)
      .set(damaged.get(enrollmentId)!)
      .where(eq(enrollments.id, enrollmentId))
  }
  return recorded
}

// The row lock makes concurrent entries of one enrollment wait for each other, so each plan starts
// from the balances the previous one left. `plan` and `afterWrite` may throw to cancel the
// transaction, and `plan` gets the transaction to read what else the lock guards
const record = async (
  enrollmentId: string,
  plan: Plan,
  {
    planTeamDamage,
    afterWrite
  }: {
    planTeamDamage: TeamDamagePlan
    afterWrite?: (transaction: Transaction, entryId: string) => Promise<void>
  }
) =>
  database.transaction(async (transaction) => {
    const locked = await lockWithTeammates(transaction, [enrollmentId])
    const target = locked.find(({ id }) => id === enrollmentId)
    if (!target) return

    const recorded = await writeEntries(
      transaction,
      locked,
      new Map([[enrollmentId, plan]]),
      {
        planTeamDamage,
        afterWrite: afterWrite
          ? (lockedTransaction, _, entryId) =>
              afterWrite(lockedTransaction, entryId)
          : undefined
      }
    )
    const written = recorded.get(enrollmentId)
    if (!written) throw new Error('A single entry must always be planned')
    return { ...written, classId: target.classId }
  })

// All or nothing: a batch never reaches only part of the students. `afterWrite` runs under the lock
// of each enrollment and may throw to cancel the whole batch
const recordBatch = async (
  plans: Map<string, (balances: Balances) => EntryPlan>,
  {
    planTeamDamage,
    afterWrite
  }: {
    planTeamDamage: TeamDamagePlan
    afterWrite?: (
      transaction: Transaction,
      enrollmentId: string,
      entryId: string
    ) => Promise<void>
  }
) =>
  database.transaction(async (transaction) => {
    const locked = await lockWithTeammates(transaction, plans.keys().toArray())
    if (locked.filter(({ id }) => plans.has(id)).length !== plans.size) return

    const batchId = crypto.randomUUID()
    await writeEntries(transaction, locked, plans, {
      planTeamDamage,
      batchId,
      afterWrite
    })
    return {
      batchId,
      classIds: [
        ...new Set(
          locked.filter(({ id }) => plans.has(id)).map(({ classId }) => classId)
        )
      ]
    }
  })

// `claim` runs first and takes the locks of what it settles, so the batches it gives back are
// applied in the same transaction, in order, each from the balances the previous one left. Gives
// `undefined` when an enrollment is gone
const recordBatches = async <Claimed>(
  claim: (transaction: Transaction) => Promise<{
    batches: { batchId: string; plans: ReadonlyMap<string, Plan> }[]
    claimed: Claimed
  }>,
  { planTeamDamage }: { planTeamDamage: TeamDamagePlan }
) =>
  database.transaction(async (transaction) => {
    const { batches, claimed } = await claim(transaction)
    const enrollmentIds = [
      ...new Set(batches.flatMap(({ plans }) => plans.keys().toArray()))
    ]
    if (enrollmentIds.length === 0) return { claimed, classIds: [] }

    let locked = await lockWithTeammates(transaction, enrollmentIds)
    const targets = locked.filter(({ id }) => enrollmentIds.includes(id))
    if (targets.length !== enrollmentIds.length) return
    for (const [index, { batchId, plans }] of batches.entries()) {
      // Read again under the same locks, since the previous batch changed the balances
      if (index > 0)
        locked = await lockWithTeammates(transaction, enrollmentIds)
      await writeEntries(transaction, locked, plans, {
        planTeamDamage,
        batchId
      })
    }
    return {
      claimed,
      classIds: [...new Set(targets.map(({ classId }) => classId))]
    }
  })

const recordedColumns = {
  id: ledgerEntries.id,
  enrollmentId: ledgerEntries.enrollmentId,
  type: ledgerEntries.type,
  xpDelta: ledgerEntries.xpDelta,
  hpDelta: ledgerEntries.hpDelta,
  coinDelta: ledgerEntries.coinDelta,
  sourceId: ledgerEntries.sourceId
}

const hasReversal = async (transaction: Transaction, entryIds: string[]) => {
  const reversals = await transaction
    .select({ id: ledgerEntries.id })
    .from(ledgerEntries)
    .where(inArray(ledgerEntries.reversedEntryId, entryIds))
    .limit(1)
  return reversals.length > 0
}

const writeReversals = async (
  transaction: Transaction,
  enrollmentId: string,
  { reversals, balances }: ReversalPlan
) => {
  await transaction
    .insert(ledgerEntries)
    .values(reversals.map((entry) => ({ ...entry, enrollmentId })))
  await transaction
    .update(enrollments)
    .set(balances)
    .where(eq(enrollments.id, enrollmentId))
}

// The reversals carry no `batchId`, so a batch only ever lists the entries it applied
const reverseBatch = async (
  classId: string,
  batchId: string,
  plan: (balances: Balances, entries: RecordedEntry[]) => ReversalPlan
) =>
  database.transaction(async (transaction) => {
    const entries = await transaction
      .select(recordedColumns)
      .from(ledgerEntries)
      .innerJoin(enrollments, eq(enrollments.id, ledgerEntries.enrollmentId))
      .where(
        and(
          eq(ledgerEntries.batchId, batchId),
          eq(enrollments.classId, classId)
        )
      )
    if (entries.length === 0) return 'not_found' as const

    const locked = await lockBalances(transaction, [
      ...new Set(entries.map(({ enrollmentId }) => enrollmentId))
    ])
    // After the lock, so a concurrent undo of the same batch is seen here
    if (
      await hasReversal(
        transaction,
        entries.map(({ id }) => id)
      )
    ) {
      return 'already_reversed' as const
    }

    for (const row of locked) {
      await writeReversals(
        transaction,
        row.id,
        plan(
          balancesOf(row),
          entries.filter((entry) => entry.enrollmentId === row.id)
        )
      )
    }
    return 'reversed' as const
  })

// `check` and `afterWrite` may throw to cancel the transaction. The entries of the teammates an entry
// damaged (#103) are reversed with it, under the lock of each enrollment
const reverseEntry = async (
  classId: string,
  entryId: string,
  {
    check,
    plan,
    afterWrite
  }: {
    check: (target: RecordedEntry, enrollment: { endedAt: Date | null }) => void
    plan: (balances: Balances, entries: RecordedEntry[]) => ReversalPlan
    afterWrite?: (transaction: Transaction) => Promise<void>
  }
) =>
  database.transaction(async (transaction) => {
    const entryAndDerived = or(
      eq(ledgerEntries.id, entryId),
      eq(ledgerEntries.parentEntryId, entryId)
    )
    const entries = await transaction
      .select(recordedColumns)
      .from(ledgerEntries)
      .innerJoin(enrollments, eq(enrollments.id, ledgerEntries.enrollmentId))
      .where(and(entryAndDerived, eq(enrollments.classId, classId)))
    const target = entries.find(({ id }) => id === entryId)
    if (!target) return 'not_found' as const

    const locked = await lockBalances(transaction, [
      ...new Set(entries.map(({ enrollmentId }) => enrollmentId))
    ])
    // After the lock, so a concurrent reversal of the same entry is seen here
    if (
      await hasReversal(
        transaction,
        entries.map(({ id }) => id)
      )
    ) {
      return 'already_reversed' as const
    }

    check(target, {
      endedAt: locked.find(({ id }) => id === target.enrollmentId)!.endedAt
    })
    for (const row of locked) {
      await writeReversals(
        transaction,
        row.id,
        plan(
          balancesOf(row),
          entries.filter((entry) => entry.enrollmentId === row.id)
        )
      )
    }
    await afterWrite?.(transaction)
    return 'reversed' as const
  })

const entryAuthors = alias(users, 'entry_authors')
const fallenEnrollments = alias(enrollments, 'fallen_enrollments')
const fallenStudents = alias(users, 'fallen_students')

const deltaColumns = {
  xpDelta: ledgerEntries.xpDelta,
  hpDelta: ledgerEntries.hpDelta,
  coinDelta: ledgerEntries.coinDelta
}

const listHistory = async (
  classId: string,
  {
    studentId,
    limit,
    offset
  }: { studentId?: string; limit: number; offset: number }
) => {
  // The damage a fall caused belongs to the teammate, so it's listed in their history (#103)
  const topLevel = or(
    isNull(ledgerEntries.parentEntryId),
    eq(ledgerEntries.type, 'team_damage')
  )
  const entries = await database
    .select({
      id: ledgerEntries.id,
      type: ledgerEntries.type,
      ...deltaColumns,
      createdAt: ledgerEntries.createdAt,
      studentId: enrollments.studentId,
      studentName: users.name,
      studentEmail: users.email,
      studentUsername: users.username,
      // A subquery, since a join would repeat the entry for a user with two accounts
      studentPending: sql<boolean>`not exists (select 1 from ${accounts} where ${accounts.userId} = ${users.id})`,
      enrollmentEndedAt: enrollments.endedAt,
      behaviorName: behaviors.name,
      consequenceName: consequences.name,
      randomEventName: randomEvents.name,
      powerName: powers.name,
      rewardName: rewards.name,
      itemId: ownedItems.itemId,
      objectiveName: objectives.name,
      bossBattleName: bossBattles.name,
      fallenStudentName: fallenStudents.name,
      authorName: entryAuthors.name
    })
    .from(ledgerEntries)
    .innerJoin(enrollments, eq(enrollments.id, ledgerEntries.enrollmentId))
    .innerJoin(users, eq(users.id, enrollments.studentId))
    .leftJoin(
      behaviors,
      and(
        eq(behaviors.id, ledgerEntries.sourceId),
        eq(ledgerEntries.type, 'behavior')
      )
    )
    .leftJoin(
      consequences,
      and(
        eq(consequences.id, ledgerEntries.sourceId),
        eq(ledgerEntries.type, 'hp_restore')
      )
    )
    .leftJoin(
      randomEvents,
      and(
        eq(randomEvents.id, ledgerEntries.sourceId),
        eq(ledgerEntries.type, 'random_event')
      )
    )
    .leftJoin(
      powers,
      and(
        eq(powers.id, ledgerEntries.sourceId),
        eq(ledgerEntries.type, 'power')
      )
    )
    .leftJoin(
      rewards,
      and(
        eq(rewards.id, ledgerEntries.sourceId),
        inArray(ledgerEntries.type, ['reward_purchase', 'reward_refund'])
      )
    )
    .leftJoin(
      ownedItems,
      and(
        eq(ownedItems.id, ledgerEntries.sourceId),
        eq(ledgerEntries.type, 'item_purchase')
      )
    )
    .leftJoin(
      objectives,
      and(
        eq(objectives.id, ledgerEntries.sourceId),
        eq(ledgerEntries.type, 'quest_reward')
      )
    )
    .leftJoin(
      bossBattles,
      and(
        eq(bossBattles.id, ledgerEntries.sourceId),
        inArray(ledgerEntries.type, ['boss_damage', 'boss_reward'])
      )
    )
    .leftJoin(
      fallenEnrollments,
      and(
        eq(fallenEnrollments.id, ledgerEntries.sourceId),
        eq(ledgerEntries.type, 'team_damage')
      )
    )
    .leftJoin(
      fallenStudents,
      eq(fallenStudents.id, fallenEnrollments.studentId)
    )
    .leftJoin(entryAuthors, eq(entryAuthors.id, ledgerEntries.createdById))
    .where(
      and(
        eq(enrollments.classId, classId),
        studentId ? eq(enrollments.studentId, studentId) : undefined,
        topLevel,
        ne(ledgerEntries.type, 'reversal')
      )
    )
    // A batch shares one timestamp, so the id keeps the pages stable
    .orderBy(desc(ledgerEntries.createdAt), desc(ledgerEntries.id))
    .limit(limit)
    .offset(offset)
  if (entries.length === 0) return []

  const entryIds = entries.map(({ id }) => id)
  const derivedEntries = await database
    .select({
      id: ledgerEntries.id,
      parentEntryId: ledgerEntries.parentEntryId,
      type: ledgerEntries.type,
      ...deltaColumns
    })
    .from(ledgerEntries)
    .where(
      and(
        inArray(ledgerEntries.parentEntryId, entryIds),
        ne(ledgerEntries.type, 'team_damage')
      )
    )
  const reversals = await database
    .select({
      reversedEntryId: ledgerEntries.reversedEntryId,
      createdAt: ledgerEntries.createdAt,
      ...deltaColumns
    })
    .from(ledgerEntries)
    .where(
      inArray(ledgerEntries.reversedEntryId, [
        ...entryIds,
        ...derivedEntries.map(({ id }) => id)
      ])
    )

  return entries.map((entry) => {
    const derived = derivedEntries.filter(
      ({ parentEntryId }) => parentEntryId === entry.id
    )
    const entryAndDerivedIds = new Set([
      entry.id,
      ...derived.map(({ id }) => id)
    ])
    return {
      ...entry,
      derivedEntries: derived,
      reversals: reversals.filter(
        ({ reversedEntryId }) =>
          reversedEntryId && entryAndDerivedIds.has(reversedEntryId)
      )
    }
  })
}

export const ledgerRepo = {
  record,
  recordBatch,
  recordBatches,
  reverseBatch,
  reverseEntry,
  listHistory
}
