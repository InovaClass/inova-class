import { and, count, desc, eq, exists, isNull, ne } from 'drizzle-orm'

import { database } from '@/infra/database/client'
import {
  accounts,
  bossBattleAnswers,
  bossBattles,
  bossBattleSessions,
  bossQuestions,
  classes,
  enrollments
} from '@/infra/database/schema'

import { activeEnrollmentOf } from './character-repo'
import type { Transaction } from './ledger-repo'

type Reader = Transaction | typeof database

const sessionColumns = {
  id: bossBattleSessions.id,
  battleId: bossBattleSessions.battleId,
  questionIds: bossBattleSessions.questionIds,
  questionIndex: bossBattleSessions.questionIndex,
  revealedAt: bossBattleSessions.revealedAt,
  rightAnswers: bossBattleSessions.rightAnswers,
  status: bossBattleSessions.status
}

// Read without `removedAt`, since a battle or a question removed during the session still plays out
const sessionWithBattleColumns = {
  ...sessionColumns,
  battleName: bossBattles.name,
  bossHp: bossBattles.bossHp,
  xp: bossBattles.xp,
  coins: bossBattles.coins
}

const isActiveSession = eq(bossBattleSessions.status, 'active')

// Gives `undefined` when the class already has an active session, which the unique index keeps to one
const insert = async (
  transaction: Transaction,
  fields: { battleId: string; classId: string; questionIds: string[] }
) => {
  const [session] = await transaction
    .insert(bossBattleSessions)
    .values(fields)
    .onConflictDoNothing()
    .returning({ id: bossBattleSessions.id })
  return session
}

// The teacher's changes lock the row, so a double click never reveals or advances twice, and an answer
// takes a shared lock, so it never lands after the reveal of its question
const lockActive = async (
  transaction: Transaction,
  classId: string,
  strength: 'update' | 'share'
) => {
  const [session] = await transaction
    .select(sessionColumns)
    .from(bossBattleSessions)
    .where(and(eq(bossBattleSessions.classId, classId), isActiveSession))
    .for(strength)
  return session
}

const findBattle = async (transaction: Transaction, battleId: string) => {
  const [battle] = await transaction
    .select({
      bossHp: bossBattles.bossHp,
      xp: bossBattles.xp,
      coins: bossBattles.coins
    })
    .from(bossBattles)
    .where(eq(bossBattles.id, battleId))
  return battle!
}

const withTransaction = async <Result>(
  work: (transaction: Transaction) => Promise<Result>
) => database.transaction(work)

const findQuestion = async (questionId: string, reader: Reader = database) => {
  const [question] = await reader
    .select({
      id: bossQuestions.id,
      statement: bossQuestions.statement,
      options: bossQuestions.options,
      correctOption: bossQuestions.correctOption
    })
    .from(bossQuestions)
    .where(eq(bossQuestions.id, questionId))
  return question!
}

const update = async (
  transaction: Transaction,
  sessionId: string,
  fields: Partial<
    Pick<
      typeof bossBattleSessions.$inferInsert,
      'questionIndex' | 'revealedAt' | 'rightAnswers' | 'status' | 'endedAt'
    >
  >
) => {
  await transaction
    .update(bossBattleSessions)
    .set(fields)
    .where(eq(bossBattleSessions.id, sessionId))
}

// A student who left the class during the battle takes neither the damage nor the reward
const enrollmentOfAnswer = eq(enrollments.id, bossBattleAnswers.enrollmentId)

const listAnswers = async (
  sessionId: string,
  questionId: string,
  reader: Reader = database
) =>
  reader
    .select({
      enrollmentId: bossBattleAnswers.enrollmentId,
      option: bossBattleAnswers.option
    })
    .from(bossBattleAnswers)
    .innerJoin(
      enrollments,
      and(enrollmentOfAnswer, isNull(enrollments.endedAt))
    )
    .where(
      and(
        eq(bossBattleAnswers.sessionId, sessionId),
        eq(bossBattleAnswers.questionId, questionId)
      )
    )

const listAnsweredEnrollmentIds = async (
  transaction: Transaction,
  sessionId: string
) => {
  const rows = await transaction
    .selectDistinct({ id: bossBattleAnswers.enrollmentId })
    .from(bossBattleAnswers)
    .innerJoin(
      enrollments,
      and(enrollmentOfAnswer, isNull(enrollments.endedAt))
    )
    .where(eq(bossBattleAnswers.sessionId, sessionId))
  return rows.map(({ id }) => id)
}

// Gives `undefined` for a second answer to the same question
const insertAnswer = async (
  transaction: Transaction,
  fields: {
    sessionId: string
    questionId: string
    enrollmentId: string
    option: number
  }
) => {
  const [answer] = await transaction
    .insert(bossBattleAnswers)
    .values(fields)
    .onConflictDoNothing()
    .returning({ id: bossBattleAnswers.id })
  return answer
}

const findActiveOfClass = async (classId: string) => {
  const [session] = await database
    .select(sessionWithBattleColumns)
    .from(bossBattleSessions)
    .innerJoin(bossBattles, eq(bossBattles.id, bossBattleSessions.battleId))
    .where(and(eq(bossBattleSessions.classId, classId), isActiveSession))
  return session
}

const findLatestEnded = async (where: {
  classId: string
  battleId?: string
}) => {
  const [session] = await database
    .select(sessionWithBattleColumns)
    .from(bossBattleSessions)
    .innerJoin(bossBattles, eq(bossBattles.id, bossBattleSessions.battleId))
    .where(
      and(
        eq(bossBattleSessions.classId, where.classId),
        where.battleId
          ? eq(bossBattleSessions.battleId, where.battleId)
          : undefined,
        ne(bossBattleSessions.status, 'active')
      )
    )
    .orderBy(desc(bossBattleSessions.endedAt))
    .limit(1)
  return session
}

const findAnswer = async (
  sessionId: string,
  questionId: string,
  enrollmentId: string
) => {
  const [answer] = await database
    .select({ option: bossBattleAnswers.option })
    .from(bossBattleAnswers)
    .where(
      and(
        eq(bossBattleAnswers.sessionId, sessionId),
        eq(bossBattleAnswers.questionId, questionId),
        eq(bossBattleAnswers.enrollmentId, enrollmentId)
      )
    )
  return answer
}

const hasAnswered = async (sessionId: string, enrollmentId: string) => {
  const [answer] = await database
    .select({ id: bossBattleAnswers.id })
    .from(bossBattleAnswers)
    .where(
      and(
        eq(bossBattleAnswers.sessionId, sessionId),
        eq(bossBattleAnswers.enrollmentId, enrollmentId)
      )
    )
    .limit(1)
  return answer !== undefined
}

const findEnrollment = async (studentId: string, classId: string) => {
  const [enrollment] = await database
    .select({ id: enrollments.id, className: classes.name })
    .from(enrollments)
    .innerJoin(classes, eq(classes.id, enrollments.classId))
    .where(activeEnrollmentOf(studentId, classId))
  return enrollment
}

const accountOfStudent = database
  .select({ id: accounts.id })
  .from(accounts)
  .where(eq(accounts.userId, enrollments.studentId))

// A pending student can't sign in to answer, so only the ones with an account count
const countPlayers = async (classId: string) => {
  const [row] = await database
    .select({ count: count() })
    .from(enrollments)
    .where(
      and(
        eq(enrollments.classId, classId),
        isNull(enrollments.endedAt),
        exists(accountOfStudent)
      )
    )
  return row?.count ?? 0
}

export const bossBattleSessionRepo = {
  withTransaction,
  insert,
  lockActive,
  findBattle,
  findQuestion,
  update,
  listAnswers,
  listAnsweredEnrollmentIds,
  insertAnswer,
  findActiveOfClass,
  findLatestEnded,
  findAnswer,
  hasAnswered,
  findEnrollment,
  countPlayers
}
