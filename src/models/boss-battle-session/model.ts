import { z } from 'zod'

import { bossBattleNotFound } from '@/models/boss-battle/errors'
import { classNotFound } from '@/models/class/errors'
import { classModel } from '@/models/class/model'
import { classEventModel } from '@/models/class-event/model'
import { ledgerModel } from '@/models/ledger/model'
import { bossBattleRepo } from '@/repositories/boss-battle-repo'
import { bossBattleSessionRepo } from '@/repositories/boss-battle-session-repo'
import type { Transaction } from '@/repositories/ledger-repo'

import {
  alreadyAnswered,
  battleAlreadyRunning,
  battleSessionNotFound,
  noQuestionsToStart,
  questionAlreadyRevealed,
  questionClosed,
  questionNotRevealed
} from './errors'
import {
  bossHpLeft,
  countOptions,
  outcomeAfterReveal,
  scoreAnswers
} from './rules'
import { type BossAnswerInput, bossAnswerSchema } from './schema'

// The ids come from the URL, and Postgres rejects a value that isn't a UUID instead of finding nothing
const isId = (id: string) => z.uuid().safeParse(id).success

// After the transaction, so a screen that fetches again on the event sees the change
const announce = (classId: string) =>
  classEventModel.publish(classId, 'boss-battle')

const ownedClassId = async (teacherId: string, classId: string) => {
  const schoolClass = await classModel.findOwned(teacherId, classId)
  if (!schoolClass) throw classNotFound()
  return schoolClass.id
}

// The questions are taken in their order at the start, under the lock of the battle, so a question
// moved or removed at the same time never leaves a gap
const start = async (teacherId: string, classId: string, battleId: string) => {
  if (!isId(classId) || !isId(battleId)) throw bossBattleNotFound()
  await bossBattleRepo.withLocked(
    teacherId,
    classId,
    battleId,
    async (transaction, battle) => {
      if (!battle) throw bossBattleNotFound()
      const questionIds = await bossBattleRepo.listQuestionIds(
        transaction,
        battle.id
      )
      if (questionIds.length === 0) throw noQuestionsToStart()
      const session = await bossBattleSessionRepo.insert(transaction, {
        battleId: battle.id,
        classId,
        questionIds
      })
      if (!session) throw battleAlreadyRunning()
    }
  )
  await announce(classId)
}

const lockActive = async (transaction: Transaction, classId: string) => {
  const session = await bossBattleSessionRepo.lockActive(
    transaction,
    classId,
    'update'
  )
  if (!session) throw battleSessionNotFound()
  return session
}

// The wrong answers lose HP and the right ones take it from the boss only now, so a student never
// learns the answer from a classmate's screen. Gives the outcome of the session
const reveal = async (teacherId: string, classId: string) => {
  const id = await ownedClassId(teacherId, classId)
  const { status } = await ledgerModel.settleBossRound(async (transaction) => {
    const session = await lockActive(transaction, id)
    if (session.revealedAt) throw questionAlreadyRevealed()
    const battle = await bossBattleSessionRepo.findBattle(
      transaction,
      session.battleId
    )
    const questionId = session.questionIds[session.questionIndex]!
    const question = await bossBattleSessionRepo.findQuestion(
      questionId,
      transaction
    )
    const answers = await bossBattleSessionRepo.listAnswers(
      session.id,
      questionId,
      transaction
    )
    const { right, wrong } = scoreAnswers(answers, question.correctOption)
    const rightAnswers = session.rightAnswers + right.length
    const outcome = outcomeAfterReveal({
      bossHp: battle.bossHp,
      rightAnswers,
      questionIndex: session.questionIndex,
      questionCount: session.questionIds.length
    })
    const now = new Date()
    await bossBattleSessionRepo.update(transaction, session.id, {
      revealedAt: now,
      rightAnswers,
      status: outcome,
      endedAt: outcome === 'active' ? null : now
    })
    const reward =
      outcome === 'won'
        ? {
            enrollmentIds:
              await bossBattleSessionRepo.listAnsweredEnrollmentIds(
                transaction,
                session.id
              ),
            xp: battle.xp,
            coins: battle.coins
          }
        : undefined
    return {
      status: outcome,
      round: {
        battleId: session.battleId,
        createdById: teacherId,
        wrongEnrollmentIds: wrong,
        reward
      }
    }
  })
  await announce(id)
  return status
}

const next = async (teacherId: string, classId: string) => {
  const id = await ownedClassId(teacherId, classId)
  await bossBattleSessionRepo.withTransaction(async (transaction) => {
    const session = await lockActive(transaction, id)
    if (!session.revealedAt) throw questionNotRevealed()
    await bossBattleSessionRepo.update(transaction, session.id, {
      questionIndex: session.questionIndex + 1,
      revealedAt: null
    })
  })
  await announce(id)
}

// Ends without a reward, and the answers to a question not revealed yet cost no HP
const end = async (teacherId: string, classId: string) => {
  const id = await ownedClassId(teacherId, classId)
  await bossBattleSessionRepo.withTransaction(async (transaction) => {
    const session = await lockActive(transaction, id)
    await bossBattleSessionRepo.update(transaction, session.id, {
      status: 'lost',
      endedAt: new Date()
    })
  })
  await announce(id)
}

const answer = async (
  studentId: string,
  classId: string,
  input: BossAnswerInput
) => {
  const { questionId, option } = bossAnswerSchema.parse(input)
  const enrollment = isId(classId)
    ? await bossBattleSessionRepo.findEnrollment(studentId, classId)
    : undefined
  if (!enrollment) throw classNotFound()
  await bossBattleSessionRepo.withTransaction(async (transaction) => {
    const session = await bossBattleSessionRepo.lockActive(
      transaction,
      classId,
      'share'
    )
    if (!session) throw battleSessionNotFound()
    if (
      session.revealedAt ||
      session.questionIds[session.questionIndex] !== questionId
    ) {
      throw questionClosed()
    }
    const question = await bossBattleSessionRepo.findQuestion(
      questionId,
      transaction
    )
    if (option >= question.options.length) {
      throw new z.ZodError([
        {
          code: 'custom',
          path: ['option'],
          message: 'Escolha uma resposta.',
          input: option
        }
      ])
    }
    const inserted = await bossBattleSessionRepo.insertAnswer(transaction, {
      sessionId: session.id,
      questionId,
      enrollmentId: enrollment.id,
      option
    })
    if (!inserted) throw alreadyAnswered()
  })
  await announce(classId)
}

type SessionRow = NonNullable<
  Awaited<ReturnType<typeof bossBattleSessionRepo.findActiveOfClass>>
>

const progressOf = (session: SessionRow) => ({
  status: session.status,
  battleName: session.battleName,
  bossHp: session.bossHp,
  hpLeft: bossHpLeft(session.bossHp, session.rightAnswers),
  questionNumber: session.questionIndex + 1,
  questionCount: session.questionIds.length,
  revealed: session.revealedAt !== null
})

// The answers and the right option of the current question, for the projected screen. A session of
// another battle only gives its name, for the page to link to it
const findForTeacher = async (
  teacherId: string,
  classId: string,
  battleId: string
) => {
  const battle =
    isId(classId) && isId(battleId)
      ? await bossBattleRepo.findActive(teacherId, classId, battleId)
      : undefined
  if (!battle) return
  const active = await bossBattleSessionRepo.findActiveOfClass(classId)
  if (active && active.battleId !== battle.id) {
    return {
      battle,
      otherBattle: { id: active.battleId, name: active.battleName }
    }
  }
  if (!active) {
    const ended = await bossBattleSessionRepo.findLatestEnded({
      classId,
      battleId: battle.id
    })
    return { battle, ended: ended && progressOf(ended) }
  }

  const questionId = active.questionIds[active.questionIndex]!
  const [question, answers, playerCount] = await Promise.all([
    bossBattleSessionRepo.findQuestion(questionId),
    bossBattleSessionRepo.listAnswers(active.id, questionId),
    bossBattleSessionRepo.countPlayers(classId)
  ])
  const revealed = active.revealedAt !== null
  const { right, wrong } = scoreAnswers(answers, question.correctOption)
  return {
    battle,
    session: {
      ...progressOf(active),
      question: {
        statement: question.statement,
        options: question.options,
        correctOption: question.correctOption
      },
      answerCount: answers.length,
      playerCount,
      // Only once revealed, since the projected screen would give the answer away
      result: revealed
        ? {
            optionCounts: countOptions(answers, question.options.length),
            rightCount: right.length,
            wrongCount: wrong.length
          }
        : undefined
    }
  }
}

// `undefined` for a class the student isn't in. The right option only comes once it's revealed
const findForStudent = async (studentId: string, classId: string) => {
  const enrollment = isId(classId)
    ? await bossBattleSessionRepo.findEnrollment(studentId, classId)
    : undefined
  if (!enrollment) return
  const active = await bossBattleSessionRepo.findActiveOfClass(classId)
  if (!active) {
    const ended = await bossBattleSessionRepo.findLatestEnded({ classId })
    return {
      className: enrollment.className,
      ended: ended && {
        ...progressOf(ended),
        rewarded:
          ended.status === 'won' &&
          (await bossBattleSessionRepo.hasAnswered(ended.id, enrollment.id))
      }
    }
  }

  const questionId = active.questionIds[active.questionIndex]!
  const [question, own] = await Promise.all([
    bossBattleSessionRepo.findQuestion(questionId),
    bossBattleSessionRepo.findAnswer(active.id, questionId, enrollment.id)
  ])
  const revealed = active.revealedAt !== null
  return {
    className: enrollment.className,
    session: {
      ...progressOf(active),
      question: {
        id: question.id,
        statement: question.statement,
        options: question.options
      },
      answer: own?.option,
      correctOption: revealed ? question.correctOption : undefined
    }
  }
}

const findRunningForStudent = async (studentId: string, classId: string) => {
  const enrollment = isId(classId)
    ? await bossBattleSessionRepo.findEnrollment(studentId, classId)
    : undefined
  if (!enrollment) return
  const active = await bossBattleSessionRepo.findActiveOfClass(classId)
  return active && { battleName: active.battleName }
}

export const bossBattleSessionModel = {
  start,
  reveal,
  next,
  end,
  answer,
  findForTeacher,
  findForStudent,
  findRunningForStudent
}
