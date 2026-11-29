import { and, eq, inArray } from 'drizzle-orm'
import { describe, expect, test } from 'vitest'
import { z } from 'zod'

import { database } from '@/infra/database/client'
import { enrollments, ledgerEntries, users } from '@/infra/database/schema'
import { NotFoundError, ValidationError } from '@/infra/errors'
import { bossBattleModel } from '@/models/boss-battle/model'
import { BOSS_WRONG_ANSWER_DAMAGE } from '@/models/boss-battle-session/constants'
import { bossBattleSessionModel } from '@/models/boss-battle-session/model'
import { classModel } from '@/models/class/model'
import { ledgerModel } from '@/models/ledger/model'
import { orchestrator } from '@/tests/orchestrator'

// Each question has the options 3, 4 and 5, and 4 is the right one
const RIGHT = '1'
const WRONG = '0'

const newUserId = async (role: 'teacher' | 'student') => {
  const { name, email } = orchestrator.newUser()
  const [user] = await database
    .insert(users)
    .values({ name, email, role })
    .returning()
  return user!.id
}

const newScenario = async ({
  bossHp = 2,
  questions = 2,
  students = 3
}: { bossHp?: number; questions?: number; students?: number } = {}) => {
  const teacherId = await newUserId('teacher')
  const { id: classId } = await classModel.create(
    teacherId,
    orchestrator.newClass()
  )
  const { id: battleId } = await bossBattleModel.create(teacherId, classId, {
    name: 'O dragão da tabuada',
    description: '',
    bossHp: String(bossHp),
    xp: '30',
    coins: '5'
  })
  for (let index = 0; index < questions; index++) {
    await bossBattleModel.createQuestion(teacherId, classId, battleId, {
      statement: `Quanto é ${index} + 4 - ${index}?`,
      options: ['3', '4', '5', ''],
      correctOption: RIGHT
    })
  }
  const studentIds: string[] = []
  for (let index = 0; index < students; index++) {
    const studentId = await newUserId('student')
    await database.insert(enrollments).values({ studentId, classId })
    studentIds.push(studentId)
  }
  return { teacherId, classId, battleId, studentIds }
}

type Scenario = Awaited<ReturnType<typeof newScenario>>

const currentQuestionId = async ({ classId, studentIds }: Scenario) => {
  const view = await bossBattleSessionModel.findForStudent(
    studentIds[0]!,
    classId
  )
  return view!.session!.question.id
}

const answer = async (scenario: Scenario, studentId: string, option: string) =>
  bossBattleSessionModel.answer(studentId, scenario.classId, {
    questionId: await currentQuestionId(scenario),
    option
  })

const balancesOf = async ({ classId }: Scenario, studentIds: string[]) => {
  const rows = await database
    .select({
      studentId: enrollments.studentId,
      xp: enrollments.xp,
      hp: enrollments.hp,
      coins: enrollments.coins
    })
    .from(enrollments)
    .where(
      and(
        eq(enrollments.classId, classId),
        inArray(enrollments.studentId, studentIds)
      )
    )
  return studentIds.map((id) => {
    const { xp, hp, coins } = rows.find(({ studentId }) => studentId === id)!
    return { xp, hp, coins }
  })
}

const entryTypesOf = async ({ classId }: Scenario, studentId: string) => {
  const rows = await database
    .select({ type: ledgerEntries.type, sourceId: ledgerEntries.sourceId })
    .from(ledgerEntries)
    .innerJoin(enrollments, eq(enrollments.id, ledgerEntries.enrollmentId))
    .where(
      and(
        eq(enrollments.classId, classId),
        eq(enrollments.studentId, studentId)
      )
    )
  return rows
}

describe('bossBattleSessionModel', () => {
  describe('start', () => {
    test('refuses a battle without questions', async () => {
      const { teacherId, classId, battleId } = await newScenario({
        questions: 0
      })

      await expect(
        bossBattleSessionModel.start(teacherId, classId, battleId)
      ).rejects.toThrow(ValidationError)
    })

    test('keeps one active battle per class', async () => {
      const scenario = await newScenario()
      const { teacherId, classId, battleId } = scenario
      const { id: otherBattleId } = await bossBattleModel.create(
        teacherId,
        classId,
        {
          name: 'O golem das frações',
          description: '',
          bossHp: '1',
          xp: '10',
          coins: ''
        }
      )
      await bossBattleModel.createQuestion(teacherId, classId, otherBattleId, {
        statement: 'Quanto é 1/2 + 1/2?',
        options: ['1', '2', '', ''],
        correctOption: '0'
      })

      await bossBattleSessionModel.start(teacherId, classId, battleId)

      await expect(
        bossBattleSessionModel.start(teacherId, classId, otherBattleId)
      ).rejects.toThrow('Já há uma batalha em andamento nesta turma.')
      const view = await bossBattleSessionModel.findForTeacher(
        teacherId,
        classId,
        otherBattleId
      )
      expect(view).toMatchObject({
        otherBattle: { id: battleId, name: 'O dragão da tabuada' }
      })
    })

    test("refuses another teacher's battle", async () => {
      const { classId, battleId } = await newScenario()
      const otherTeacherId = await newUserId('teacher')

      await expect(
        bossBattleSessionModel.start(otherTeacherId, classId, battleId)
      ).rejects.toThrow(NotFoundError)
    })
  })

  describe('answer', () => {
    test('takes one answer per student and question', async () => {
      const scenario = await newScenario()
      const { teacherId, classId, battleId, studentIds } = scenario
      await bossBattleSessionModel.start(teacherId, classId, battleId)

      await answer(scenario, studentIds[0]!, WRONG)

      await expect(answer(scenario, studentIds[0]!, RIGHT)).rejects.toThrow(
        'Você já respondeu a esta pergunta.'
      )
      const view = await bossBattleSessionModel.findForStudent(
        studentIds[0]!,
        classId
      )
      expect(view?.session).toMatchObject({ answer: 0 })
    })

    test('refuses an option the question does not have', async () => {
      const scenario = await newScenario()
      const { teacherId, classId, battleId, studentIds } = scenario
      await bossBattleSessionModel.start(teacherId, classId, battleId)

      await expect(answer(scenario, studentIds[0]!, '3')).rejects.toThrow(
        z.ZodError
      )
    })

    test('refuses an answer to a question already revealed or not current', async () => {
      const scenario = await newScenario()
      const { teacherId, classId, battleId, studentIds } = scenario
      await bossBattleSessionModel.start(teacherId, classId, battleId)
      const firstQuestionId = await currentQuestionId(scenario)

      await bossBattleSessionModel.reveal(teacherId, classId)

      await expect(answer(scenario, studentIds[0]!, RIGHT)).rejects.toThrow(
        'Esta pergunta não aceita mais respostas.'
      )
      await bossBattleSessionModel.next(teacherId, classId)
      await expect(
        bossBattleSessionModel.answer(studentIds[0]!, classId, {
          questionId: firstQuestionId,
          option: RIGHT
        })
      ).rejects.toThrow('Esta pergunta não aceita mais respostas.')
    })

    test('refuses a student who is not in the class', async () => {
      const scenario = await newScenario()
      const { teacherId, classId, battleId } = scenario
      await bossBattleSessionModel.start(teacherId, classId, battleId)
      const outsiderId = await newUserId('student')

      await expect(answer(scenario, outsiderId, RIGHT)).rejects.toThrow(
        NotFoundError
      )
    })
  })

  describe('reveal', () => {
    test('damages each wrong answer and keeps the right option hidden until then', async () => {
      const scenario = await newScenario({ bossHp: 5 })
      const { teacherId, classId, battleId, studentIds } = scenario
      const [right, wrong, silent] = studentIds as [string, string, string]
      await bossBattleSessionModel.start(teacherId, classId, battleId)
      await answer(scenario, right, RIGHT)
      await answer(scenario, wrong, WRONG)
      const before = await bossBattleSessionModel.findForStudent(wrong, classId)
      expect(before?.session?.correctOption).toBeUndefined()

      const status = await bossBattleSessionModel.reveal(teacherId, classId)

      expect(status).toBe('active')
      expect(await balancesOf(scenario, [right, wrong, silent])).toEqual([
        { xp: 0, hp: 50, coins: 0 },
        { xp: 0, hp: 50 - BOSS_WRONG_ANSWER_DAMAGE, coins: 0 },
        { xp: 0, hp: 50, coins: 0 }
      ])
      expect(await entryTypesOf(scenario, wrong)).toEqual([
        { type: 'boss_damage', sourceId: battleId }
      ])
      const after = await bossBattleSessionModel.findForStudent(wrong, classId)
      expect(after?.session).toMatchObject({
        correctOption: 1,
        answer: 0,
        hpLeft: 4
      })
      await expect(
        bossBattleSessionModel.reveal(teacherId, classId)
      ).rejects.toThrow('A resposta desta pergunta já foi revelada.')
    })

    test('adds no entry for a wrong answer of a student without HP', async () => {
      const scenario = await newScenario({ bossHp: 5, students: 1 })
      const { teacherId, classId, battleId, studentIds } = scenario
      await database
        .update(enrollments)
        .set({ hp: 0 })
        .where(eq(enrollments.studentId, studentIds[0]!))
      await bossBattleSessionModel.start(teacherId, classId, battleId)
      await answer(scenario, studentIds[0]!, WRONG)

      await bossBattleSessionModel.reveal(teacherId, classId)

      expect(await entryTypesOf(scenario, studentIds[0]!)).toEqual([])
    })

    test('rewards every student who answered once the boss falls', async () => {
      const scenario = await newScenario({ bossHp: 2, students: 4 })
      const { teacherId, classId, battleId, studentIds } = scenario
      const [first, second, wrongEarlier, silent] = studentIds as [
        string,
        string,
        string,
        string
      ]
      await bossBattleSessionModel.start(teacherId, classId, battleId)
      await answer(scenario, first, RIGHT)
      await answer(scenario, wrongEarlier, WRONG)
      await bossBattleSessionModel.reveal(teacherId, classId)
      await bossBattleSessionModel.next(teacherId, classId)
      await answer(scenario, second, RIGHT)

      const status = await bossBattleSessionModel.reveal(teacherId, classId)

      expect(status).toBe('won')
      expect(
        await balancesOf(scenario, [first, second, wrongEarlier, silent])
      ).toEqual([
        { xp: 30, hp: 50, coins: 5 },
        { xp: 30, hp: 50, coins: 5 },
        { xp: 30, hp: 50 - BOSS_WRONG_ANSWER_DAMAGE, coins: 5 },
        { xp: 0, hp: 50, coins: 0 }
      ])
      const view = await bossBattleSessionModel.findForStudent(first, classId)
      expect(view?.ended).toMatchObject({
        status: 'won',
        hpLeft: 0,
        rewarded: true
      })
      const silentView = await bossBattleSessionModel.findForStudent(
        silent,
        classId
      )
      expect(silentView?.ended).toMatchObject({ rewarded: false })
    })

    test('loses once the last question is revealed with the boss standing', async () => {
      const scenario = await newScenario({ bossHp: 5, questions: 1 })
      const { teacherId, classId, battleId, studentIds } = scenario
      await bossBattleSessionModel.start(teacherId, classId, battleId)
      await answer(scenario, studentIds[0]!, RIGHT)

      const status = await bossBattleSessionModel.reveal(teacherId, classId)

      expect(status).toBe('lost')
      expect(await entryTypesOf(scenario, studentIds[0]!)).toEqual([])
      await expect(
        bossBattleSessionModel.next(teacherId, classId)
      ).rejects.toThrow(NotFoundError)
    })

    test('lets the teacher reverse the reward from the history', async () => {
      const scenario = await newScenario({ bossHp: 1, questions: 1 })
      const { teacherId, classId, battleId, studentIds } = scenario
      await bossBattleSessionModel.start(teacherId, classId, battleId)
      await answer(scenario, studentIds[0]!, RIGHT)
      await bossBattleSessionModel.reveal(teacherId, classId)
      const { entries } = (await ledgerModel.listHistory(teacherId, classId, {
        studentId: studentIds[0]!
      }))!
      expect(entries).toMatchObject([
        {
          type: 'boss_reward',
          bossBattleName: 'O dragão da tabuada',
          reversible: true
        }
      ])

      await ledgerModel.reverseEntry(teacherId, classId, entries[0]!.id)

      expect(await balancesOf(scenario, [studentIds[0]!])).toEqual([
        { xp: 0, hp: 50, coins: 0 }
      ])
    })
  })

  describe('next', () => {
    test('refuses to move on before the answer is revealed', async () => {
      const { teacherId, classId, battleId } = await newScenario()
      await bossBattleSessionModel.start(teacherId, classId, battleId)

      await expect(
        bossBattleSessionModel.next(teacherId, classId)
      ).rejects.toThrow('Revele a resposta antes de passar à próxima pergunta.')
    })
  })

  describe('end', () => {
    test('ends without a reward or damage for the question not revealed', async () => {
      const scenario = await newScenario({ bossHp: 1 })
      const { teacherId, classId, battleId, studentIds } = scenario
      await bossBattleSessionModel.start(teacherId, classId, battleId)
      await answer(scenario, studentIds[0]!, WRONG)

      await bossBattleSessionModel.end(teacherId, classId)

      expect(await entryTypesOf(scenario, studentIds[0]!)).toEqual([])
      const view = await bossBattleSessionModel.findForTeacher(
        teacherId,
        classId,
        battleId
      )
      expect(view).toMatchObject({ ended: { status: 'lost', hpLeft: 1 } })
      await bossBattleSessionModel.start(teacherId, classId, battleId)
    })
  })
})
