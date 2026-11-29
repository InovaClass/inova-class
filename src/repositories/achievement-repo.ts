import { asc, eq, sql } from 'drizzle-orm'
import { alias } from 'drizzle-orm/pg-core'

import { database } from '@/infra/database/client'
import { enrollments, ledgerEntries } from '@/infra/database/schema'

import { activeEnrollmentOf } from './character-repo'

const reversals = alias(ledgerEntries, 'reversals')

const findEnrollmentOf = async (studentId: string, classId: string) => {
  const [enrollment] = await database
    .select({
      id: enrollments.id,
      xp: enrollments.xp,
      createdAt: enrollments.createdAt
    })
    .from(enrollments)
    .where(activeEnrollmentOf(studentId, classId))
  return enrollment
}

const listEntriesOf = async (enrollmentId: string) =>
  database
    .select({
      type: ledgerEntries.type,
      xpDelta: ledgerEntries.xpDelta,
      hpDelta: ledgerEntries.hpDelta,
      coinDelta: ledgerEntries.coinDelta,
      createdAt: ledgerEntries.createdAt,
      reversed: sql<boolean>`${reversals.id} is not null`
    })
    .from(ledgerEntries)
    // `reversedEntryId` is unique, so the join never repeats an entry
    .leftJoin(reversals, eq(reversals.reversedEntryId, ledgerEntries.id))
    .where(eq(ledgerEntries.enrollmentId, enrollmentId))
    .orderBy(asc(ledgerEntries.createdAt))

export const achievementRepo = {
  findEnrollmentOf,
  listEntriesOf
}
