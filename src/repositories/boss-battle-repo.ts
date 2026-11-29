import { and, asc, count, eq, exists, isNull, max } from 'drizzle-orm'

import { database } from '@/infra/database/client'
import { bossBattles, bossQuestions, classes } from '@/infra/database/schema'

import type { Transaction } from './ledger-repo'

export type BossBattleFields = Pick<
  typeof bossBattles.$inferInsert,
  'name' | 'description' | 'bossHp' | 'xp' | 'coins'
>

export type BossQuestionFields = Pick<
  typeof bossQuestions.$inferInsert,
  'statement' | 'options' | 'correctOption'
>

const isActiveQuestion = isNull(bossQuestions.removedAt)

const battleColumns = {
  id: bossBattles.id,
  name: bossBattles.name,
  description: bossBattles.description,
  bossHp: bossBattles.bossHp,
  xp: bossBattles.xp,
  coins: bossBattles.coins,
  questionCount: count(bossQuestions.id)
}

const questionColumns = {
  id: bossQuestions.id,
  statement: bossQuestions.statement,
  options: bossQuestions.options,
  correctOption: bossQuestions.correctOption
}

const activeClassOf = (teacherId: string, classId: string) => {
  const ownedClass = and(
    eq(classes.id, classId),
    eq(classes.teacherId, teacherId),
    isNull(classes.archivedAt)
  )
  return exists(
    database.select({ id: classes.id }).from(classes).where(ownedClass)
  )
}

const activeBattlesOf = (teacherId: string, classId: string) =>
  and(
    eq(bossBattles.classId, classId),
    isNull(bossBattles.removedAt),
    activeClassOf(teacherId, classId)
  )

const activeBattleOf = (teacherId: string, classId: string, battleId: string) =>
  and(eq(bossBattles.id, battleId), activeBattlesOf(teacherId, classId))

const activeQuestionsOf = (battleId: string) =>
  and(eq(bossQuestions.battleId, battleId), isActiveQuestion)

const activeBattle = (teacherId: string, classId: string, battleId: string) =>
  database
    .select({ id: bossBattles.id })
    .from(bossBattles)
    .where(activeBattleOf(teacherId, classId, battleId))

const activeQuestionOf = (
  teacherId: string,
  classId: string,
  battleId: string,
  questionId: string
) =>
  and(
    eq(bossQuestions.id, questionId),
    activeQuestionsOf(battleId),
    exists(activeBattle(teacherId, classId, battleId))
  )

const listActive = async (teacherId: string, classId: string) =>
  database
    .select(battleColumns)
    .from(bossBattles)
    .leftJoin(
      bossQuestions,
      and(eq(bossQuestions.battleId, bossBattles.id), isActiveQuestion)
    )
    .where(activeBattlesOf(teacherId, classId))
    .groupBy(bossBattles.id)
    .orderBy(asc(bossBattles.createdAt), asc(bossBattles.name))

const findActive = async (
  teacherId: string,
  classId: string,
  battleId: string
) => {
  const [battle] = await database
    .select(battleColumns)
    .from(bossBattles)
    .leftJoin(
      bossQuestions,
      and(eq(bossQuestions.battleId, bossBattles.id), isActiveQuestion)
    )
    .where(activeBattleOf(teacherId, classId, battleId))
    .groupBy(bossBattles.id)
  return battle
}

const insert = async (classId: string, fields: BossBattleFields) => {
  const [battle] = await database
    .insert(bossBattles)
    .values({ classId, ...fields })
    .returning({ id: bossBattles.id })
  return battle!
}

const updateActive = async (
  teacherId: string,
  classId: string,
  battleId: string,
  fields: Partial<BossBattleFields & { removedAt: Date }>
) => {
  const [battle] = await database
    .update(bossBattles)
    .set(fields)
    .where(activeBattleOf(teacherId, classId, battleId))
    .returning({ id: bossBattles.id })
  return battle
}

const removeActive = async (
  teacherId: string,
  classId: string,
  battleId: string
) => updateActive(teacherId, classId, battleId, { removedAt: new Date() })

// Every write that depends on the order of the questions runs under this lock, as on missions.
// `work` gets `undefined` for a battle the teacher can't change, and may throw to cancel the
// transaction
const withLocked = async <Result>(
  teacherId: string,
  classId: string,
  battleId: string,
  work: (
    transaction: Transaction,
    battle: { id: string } | undefined
  ) => Promise<Result>
) =>
  database.transaction(async (transaction) => {
    const [battle] = await transaction
      .select({ id: bossBattles.id })
      .from(bossBattles)
      .where(activeBattleOf(teacherId, classId, battleId))
      .for('update')
    return work(transaction, battle)
  })

const listQuestions = async (
  teacherId: string,
  classId: string,
  battleId: string
) =>
  database
    .select(questionColumns)
    .from(bossQuestions)
    .innerJoin(bossBattles, eq(bossBattles.id, bossQuestions.battleId))
    .where(
      and(
        activeQuestionsOf(battleId),
        activeBattleOf(teacherId, classId, battleId)
      )
    )
    .orderBy(asc(bossQuestions.position))

const listQuestionIds = async (transaction: Transaction, battleId: string) => {
  const rows = await transaction
    .select({ id: bossQuestions.id })
    .from(bossQuestions)
    .where(activeQuestionsOf(battleId))
    .orderBy(asc(bossQuestions.position))
  return rows.map(({ id }) => id)
}

const findQuestion = async (
  teacherId: string,
  classId: string,
  battleId: string,
  questionId: string
) => {
  const [question] = await database
    .select(questionColumns)
    .from(bossQuestions)
    .where(activeQuestionOf(teacherId, classId, battleId, questionId))
  return question
}

// Goes after the last active question: a removed one keeps its old position, which a new one may
// repeat
const insertQuestion = async (
  transaction: Transaction,
  battleId: string,
  fields: BossQuestionFields
) => {
  const [last] = await transaction
    .select({ position: max(bossQuestions.position) })
    .from(bossQuestions)
    .where(activeQuestionsOf(battleId))
  const [question] = await transaction
    .insert(bossQuestions)
    .values({ battleId, position: (last?.position ?? -1) + 1, ...fields })
    .returning({ id: bossQuestions.id })
  return question!
}

const updateQuestion = async (
  teacherId: string,
  classId: string,
  battleId: string,
  questionId: string,
  fields: BossQuestionFields
) => {
  const [question] = await database
    .update(bossQuestions)
    .set(fields)
    .where(activeQuestionOf(teacherId, classId, battleId, questionId))
    .returning({ id: bossQuestions.id })
  return question
}

const removeQuestion = async (
  transaction: Transaction,
  battleId: string,
  questionId: string
) => {
  await transaction
    .update(bossQuestions)
    .set({ removedAt: new Date() })
    .where(and(eq(bossQuestions.id, questionId), activeQuestionsOf(battleId)))
}

const writeQuestionOrder = async (
  transaction: Transaction,
  battleId: string,
  questionIds: string[]
) => {
  for (const [position, id] of questionIds.entries()) {
    await transaction
      .update(bossQuestions)
      .set({ position })
      .where(
        and(eq(bossQuestions.id, id), eq(bossQuestions.battleId, battleId))
      )
  }
}

export const bossBattleRepo = {
  listActive,
  findActive,
  insert,
  updateActive,
  removeActive,
  withLocked,
  listQuestions,
  listQuestionIds,
  findQuestion,
  insertQuestion,
  updateQuestion,
  removeQuestion,
  writeQuestionOrder
}
