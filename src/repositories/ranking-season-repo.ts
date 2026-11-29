import {
  and,
  asc,
  count,
  desc,
  eq,
  exists,
  gte,
  inArray,
  isNull,
  ne,
  sql
} from 'drizzle-orm'
import { alias } from 'drizzle-orm/pg-core'

import { database } from '@/infra/database/client'
import {
  accounts,
  classes,
  enrollments,
  ledgerEntries,
  rankingSeasons,
  rankingSeasonStandings,
  users
} from '@/infra/database/schema'

import type { Transaction } from './ledger-repo'

type Executor = typeof database | Transaction

const reversals = alias(ledgerEntries, 'reversals')

// The first season starts with the class, so `seasonStartedAt` stays empty until it ends
const seasonStartOf =
  sql<Date>`coalesce(${classes.seasonStartedAt}, ${classes.createdAt})`.mapWith(
    classes.createdAt
  )

const countEnded = async (executor: Executor, classId: string) => {
  const [ended] = await executor
    .select({ count: count() })
    .from(rankingSeasons)
    .where(eq(rankingSeasons.classId, classId))
  return ended!.count
}

const findCurrent = async (classId: string) => {
  const [[schoolClass], ended] = await Promise.all([
    database
      .select({ startedAt: seasonStartOf })
      .from(classes)
      .where(eq(classes.id, classId)),
    countEnded(database, classId)
  ])
  return schoolClass && { number: ended + 1, startedAt: schoolClass.startedAt }
}

// Reversals of entries of an earlier season come along too, and the model leaves them out
const listXpEntriesSince = async (
  classId: string,
  since: Date,
  executor: Executor = database
) =>
  executor
    .select({
      enrollmentId: ledgerEntries.enrollmentId,
      type: ledgerEntries.type,
      xpDelta: ledgerEntries.xpDelta,
      reversed: sql<boolean>`${reversals.id} is not null`
    })
    .from(ledgerEntries)
    .innerJoin(enrollments, eq(enrollments.id, ledgerEntries.enrollmentId))
    // `reversedEntryId` is unique, so the join never repeats an entry
    .leftJoin(reversals, eq(reversals.reversedEntryId, ledgerEntries.id))
    .where(
      and(
        eq(enrollments.classId, classId),
        ne(ledgerEntries.xpDelta, 0),
        gte(ledgerEntries.createdAt, since)
      )
    )

type LockedSeason = {
  classId: string
  number: number
  startedAt: Date
  endedAt: Date
  enrollmentIds: string[]
}

// The class is locked first, so the same season never ends twice, and then its active enrollments
// in the order of their ids, as the ledger locks them, so an entry already underway is committed
// before the season ends. `no key update` doesn't block the inserts that point to the class
const withLockedClass = async <Result>(
  teacherId: string,
  classId: string,
  work: (
    transaction: Transaction,
    season: LockedSeason | undefined
  ) => Promise<Result>
) =>
  database.transaction(async (transaction) => {
    const [schoolClass] = await transaction
      .select({ startedAt: seasonStartOf })
      .from(classes)
      .where(
        and(
          eq(classes.id, classId),
          eq(classes.teacherId, teacherId),
          isNull(classes.archivedAt)
        )
      )
      .for('no key update')
    if (!schoolClass) return work(transaction, undefined)
    const active = await transaction
      .select({ id: enrollments.id })
      .from(enrollments)
      .where(and(eq(enrollments.classId, classId), isNull(enrollments.endedAt)))
      .orderBy(asc(enrollments.id))
      .for('update')
    // The time of the statement, not `now()`, which is when the transaction started, before the locks
    const now = await transaction.execute<{ endedAt: Date }>(
      sql`select clock_timestamp() as "endedAt"`
    )
    return work(transaction, {
      classId,
      number: (await countEnded(transaction, classId)) + 1,
      startedAt: schoolClass.startedAt,
      endedAt: now.rows[0]!.endedAt,
      enrollmentIds: active.map(({ id }) => id)
    })
  })

const end = async (
  transaction: Transaction,
  season: LockedSeason,
  standings: { enrollmentId: string; xp: number }[]
) => {
  const [inserted] = await transaction
    .insert(rankingSeasons)
    .values({
      classId: season.classId,
      number: season.number,
      startedAt: season.startedAt,
      endedAt: season.endedAt
    })
    .returning({ id: rankingSeasons.id })
  if (standings.length > 0) {
    await transaction
      .insert(rankingSeasonStandings)
      .values(
        standings.map((standing) => ({ seasonId: inserted!.id, ...standing }))
      )
  }
  await transaction
    .update(classes)
    .set({ seasonStartedAt: season.endedAt })
    .where(eq(classes.id, season.classId))
}

const accountOfUser = database
  .select({ id: accounts.id })
  .from(accounts)
  .where(eq(accounts.userId, users.id))

const listEnded = async (classId: string) => {
  const seasons = await database
    .select({
      id: rankingSeasons.id,
      number: rankingSeasons.number,
      startedAt: rankingSeasons.startedAt,
      endedAt: rankingSeasons.endedAt
    })
    .from(rankingSeasons)
    .where(eq(rankingSeasons.classId, classId))
    .orderBy(desc(rankingSeasons.number))
  if (seasons.length === 0) return []
  const standings = await database
    .select({
      seasonId: rankingSeasonStandings.seasonId,
      enrollmentId: rankingSeasonStandings.enrollmentId,
      xp: rankingSeasonStandings.xp,
      name: users.name,
      email: users.email,
      username: users.username,
      pending: sql<boolean>`not ${exists(accountOfUser)}`
    })
    .from(rankingSeasonStandings)
    .innerJoin(
      enrollments,
      eq(enrollments.id, rankingSeasonStandings.enrollmentId)
    )
    .innerJoin(users, eq(users.id, enrollments.studentId))
    .where(
      inArray(
        rankingSeasonStandings.seasonId,
        seasons.map(({ id }) => id)
      )
    )
  return seasons.map((season) => ({
    ...season,
    standings: standings.filter(({ seasonId }) => seasonId === season.id)
  }))
}

export const rankingSeasonRepo = {
  findCurrent,
  listXpEntriesSince,
  withLockedClass,
  end,
  listEnded
}
