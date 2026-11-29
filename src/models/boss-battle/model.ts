import { z } from 'zod'

import { classNotFound } from '@/models/class/errors'
import { classModel } from '@/models/class/model'
import { moveItem } from '@/models/mission/order'
import { moveDirectionSchema } from '@/models/mission/schema'
import { bossBattleRepo } from '@/repositories/boss-battle-repo'

import { bossBattleNotFound, bossQuestionNotFound } from './errors'
import {
  type BossBattleInput,
  bossBattleSchema,
  type BossQuestionInput,
  bossQuestionSchema
} from './schema'

// The ids come from the URL, and Postgres rejects a value that isn't a UUID instead of finding nothing
const isId = (id: string) => z.uuid().safeParse(id).success

const list = async (teacherId: string, classId: string) =>
  isId(classId) ? bossBattleRepo.listActive(teacherId, classId) : []

const findOwned = async (
  teacherId: string,
  classId: string,
  battleId: string
) =>
  isId(classId) && isId(battleId)
    ? bossBattleRepo.findActive(teacherId, classId, battleId)
    : undefined

const create = async (
  teacherId: string,
  classId: string,
  input: BossBattleInput
) => {
  const fields = bossBattleSchema.parse(input)
  const schoolClass = await classModel.findOwned(teacherId, classId)
  if (!schoolClass) throw classNotFound()
  return bossBattleRepo.insert(schoolClass.id, fields)
}

const update = async (
  teacherId: string,
  classId: string,
  battleId: string,
  input: BossBattleInput
) => {
  const fields = bossBattleSchema.parse(input)
  const battle =
    isId(classId) && isId(battleId)
      ? await bossBattleRepo.updateActive(teacherId, classId, battleId, fields)
      : undefined
  if (!battle) throw bossBattleNotFound()
}

const remove = async (teacherId: string, classId: string, battleId: string) => {
  const battle =
    isId(classId) && isId(battleId)
      ? await bossBattleRepo.removeActive(teacherId, classId, battleId)
      : undefined
  if (!battle) throw bossBattleNotFound()
}

const withLockedBattle = async <Result>(
  teacherId: string,
  classId: string,
  battleId: string,
  work: (
    transaction: Parameters<Parameters<typeof bossBattleRepo.withLocked>[3]>[0],
    battleId: string
  ) => Promise<Result>
) => {
  if (!isId(classId) || !isId(battleId)) throw bossBattleNotFound()
  return bossBattleRepo.withLocked(
    teacherId,
    classId,
    battleId,
    async (transaction, battle) => {
      if (!battle) throw bossBattleNotFound()
      return work(transaction, battle.id)
    }
  )
}

const listQuestions = async (
  teacherId: string,
  classId: string,
  battleId: string
) =>
  isId(classId) && isId(battleId)
    ? bossBattleRepo.listQuestions(teacherId, classId, battleId)
    : []

const findQuestion = async (
  teacherId: string,
  classId: string,
  battleId: string,
  questionId: string
) =>
  isId(classId) && isId(battleId) && isId(questionId)
    ? bossBattleRepo.findQuestion(teacherId, classId, battleId, questionId)
    : undefined

const createQuestion = async (
  teacherId: string,
  classId: string,
  battleId: string,
  input: BossQuestionInput
) => {
  const fields = bossQuestionSchema.parse(input)
  return withLockedBattle(teacherId, classId, battleId, (transaction, id) =>
    bossBattleRepo.insertQuestion(transaction, id, fields)
  )
}

const updateQuestion = async (
  teacherId: string,
  classId: string,
  battleId: string,
  questionId: string,
  input: BossQuestionInput
) => {
  const fields = bossQuestionSchema.parse(input)
  const question =
    isId(classId) && isId(battleId) && isId(questionId)
      ? await bossBattleRepo.updateQuestion(
          teacherId,
          classId,
          battleId,
          questionId,
          fields
        )
      : undefined
  if (!question) throw bossQuestionNotFound()
}

const removeQuestion = async (
  teacherId: string,
  classId: string,
  battleId: string,
  questionId: string
) => {
  if (!isId(questionId)) throw bossQuestionNotFound()
  await withLockedBattle(
    teacherId,
    classId,
    battleId,
    async (transaction, id) => {
      const questionIds = await bossBattleRepo.listQuestionIds(transaction, id)
      if (!questionIds.includes(questionId)) throw bossQuestionNotFound()
      await bossBattleRepo.removeQuestion(transaction, id, questionId)
    }
  )
}

// Gives the position the question ended at (from 1) and the count, for the list to announce it
const moveQuestion = async (
  teacherId: string,
  classId: string,
  battleId: string,
  questionId: string,
  direction: string
) => {
  if (!isId(questionId)) throw bossQuestionNotFound()
  const parsedDirection = moveDirectionSchema.parse(direction)
  return withLockedBattle(
    teacherId,
    classId,
    battleId,
    async (transaction, id) => {
      const questionIds = await bossBattleRepo.listQuestionIds(transaction, id)
      const moved = moveItem(questionIds, questionId, parsedDirection)
      if (!moved) throw bossQuestionNotFound()
      await bossBattleRepo.writeQuestionOrder(transaction, id, moved)
      return { position: moved.indexOf(questionId) + 1, count: moved.length }
    }
  )
}

export const bossBattleModel = {
  list,
  findOwned,
  create,
  update,
  remove,
  listQuestions,
  findQuestion,
  createQuestion,
  updateQuestion,
  removeQuestion,
  moveQuestion
}
