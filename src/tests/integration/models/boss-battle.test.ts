import { eq } from 'drizzle-orm'
import { describe, expect, test } from 'vitest'

import { database } from '@/infra/database/client'
import { bossBattles, bossQuestions, users } from '@/infra/database/schema'
import { NotFoundError } from '@/infra/errors'
import { bossBattleModel } from '@/models/boss-battle/model'
import type {
  BossBattleInput,
  BossQuestionInput
} from '@/models/boss-battle/schema'
import { classModel } from '@/models/class/model'
import { orchestrator } from '@/tests/orchestrator'

const dragon: BossBattleInput = {
  name: 'O dragão da tabuada',
  description: '',
  bossHp: '20',
  xp: '30',
  coins: ''
}

const newQuestion = (statement: string): BossQuestionInput => ({
  statement,
  options: ['3', '4', '', '5'],
  correctOption: '1'
})

const newTeacherId = async () => {
  const { name, email } = orchestrator.newUser()
  const [teacher] = await database
    .insert(users)
    .values({ name, email, role: 'teacher' })
    .returning()
  return teacher!.id
}

const newScenario = async () => {
  const teacherId = await newTeacherId()
  const { id: classId } = await classModel.create(
    teacherId,
    orchestrator.newClass()
  )
  const { id: battleId } = await bossBattleModel.create(
    teacherId,
    classId,
    dragon
  )
  return { teacherId, classId, battleId }
}

type Scenario = Awaited<ReturnType<typeof newScenario>>

const addQuestions = async (
  { teacherId, classId, battleId }: Scenario,
  statements: string[]
) => {
  const ids: string[] = []
  for (const statement of statements) {
    const { id } = await bossBattleModel.createQuestion(
      teacherId,
      classId,
      battleId,
      newQuestion(statement)
    )
    ids.push(id)
  }
  return ids
}

const statementsOf = async ({ teacherId, classId, battleId }: Scenario) => {
  const listed = await bossBattleModel.listQuestions(
    teacherId,
    classId,
    battleId
  )
  return listed.map(({ statement }) => statement)
}

describe('bossBattleModel', () => {
  test('lists the battles of the class with their count of active questions', async () => {
    const scenario = await newScenario()
    const { teacherId, classId, battleId } = scenario
    const [first] = await addQuestions(scenario, ['A', 'B'])
    await bossBattleModel.removeQuestion(teacherId, classId, battleId, first!)

    expect(await bossBattleModel.list(teacherId, classId)).toEqual([
      {
        id: battleId,
        name: dragon.name,
        description: null,
        bossHp: 20,
        xp: 30,
        coins: 0,
        questionCount: 1
      }
    ])
  })

  test('stores only the filled options, with the right one pointing to its text', async () => {
    const scenario = await newScenario()
    const { teacherId, classId, battleId } = scenario
    const [questionId] = await addQuestions(scenario, ['Quanto é 2 + 2?'])

    expect(
      await bossBattleModel.findQuestion(
        teacherId,
        classId,
        battleId,
        questionId!
      )
    ).toEqual({
      id: questionId,
      statement: 'Quanto é 2 + 2?',
      options: ['3', '4', '5'],
      correctOption: 1
    })
  })

  test('appends each question after the last one and moves it one place at a time', async () => {
    const scenario = await newScenario()
    const { teacherId, classId, battleId } = scenario
    const ids = await addQuestions(scenario, ['A', 'B', 'C'])
    const third = ids[2]

    expect(
      await bossBattleModel.moveQuestion(
        teacherId,
        classId,
        battleId,
        third!,
        'up'
      )
    ).toEqual({ position: 2, count: 3 })
    expect(await statementsOf(scenario)).toEqual(['A', 'C', 'B'])
  })

  test('a removed question leaves the order and keeps its row', async () => {
    const scenario = await newScenario()
    const { teacherId, classId, battleId } = scenario
    const [first, second] = await addQuestions(scenario, ['A', 'B', 'C'])

    await bossBattleModel.removeQuestion(teacherId, classId, battleId, second!)
    await addQuestions(scenario, ['D'])
    await bossBattleModel.moveQuestion(
      teacherId,
      classId,
      battleId,
      first!,
      'down'
    )

    expect(await statementsOf(scenario)).toEqual(['C', 'A', 'D'])
    const rows = await database
      .select()
      .from(bossQuestions)
      .where(eq(bossQuestions.id, second!))
    expect(rows).toHaveLength(1)
    await expect(
      bossBattleModel.moveQuestion(teacherId, classId, battleId, second!, 'up')
    ).rejects.toBeInstanceOf(NotFoundError)
  })

  test('two concurrent questions never take the same position', async () => {
    const { teacherId, classId, battleId } = await newScenario()

    await Promise.all(
      ['A', 'B', 'C', 'D'].map((statement) =>
        bossBattleModel.createQuestion(
          teacherId,
          classId,
          battleId,
          newQuestion(statement)
        )
      )
    )

    const rows = await database
      .select({ position: bossQuestions.position })
      .from(bossQuestions)
      .where(eq(bossQuestions.battleId, battleId))
    expect(new Set(rows.map(({ position }) => position)).size).toBe(4)
  })

  test('a removed battle leaves the list and keeps its row', async () => {
    const scenario = await newScenario()
    const { teacherId, classId, battleId } = scenario
    const [questionId] = await addQuestions(scenario, ['A'])

    await bossBattleModel.remove(teacherId, classId, battleId)

    expect(await bossBattleModel.list(teacherId, classId)).toEqual([])
    expect(
      await bossBattleModel.findQuestion(
        teacherId,
        classId,
        battleId,
        questionId!
      )
    ).toBe(undefined)
    await expect(
      bossBattleModel.createQuestion(
        teacherId,
        classId,
        battleId,
        newQuestion('B')
      )
    ).rejects.toBeInstanceOf(NotFoundError)
    const rows = await database
      .select()
      .from(bossBattles)
      .where(eq(bossBattles.id, battleId))
    expect(rows).toHaveLength(1)
  })

  test("another teacher and an archived class can't change a battle", async () => {
    const scenario = await newScenario()
    const { teacherId, classId, battleId } = scenario
    const [questionId] = await addQuestions(scenario, ['A'])
    const otherTeacherId = await newTeacherId()

    for (const id of [otherTeacherId, teacherId]) {
      if (id === teacherId) await classModel.archive(teacherId, classId)
      expect(await bossBattleModel.findOwned(id, classId, battleId)).toBe(
        undefined
      )
      expect(await bossBattleModel.list(id, classId)).toEqual([])
      expect(
        await bossBattleModel.listQuestions(id, classId, battleId)
      ).toEqual([])
      await expect(
        bossBattleModel.update(id, classId, battleId, dragon)
      ).rejects.toBeInstanceOf(NotFoundError)
      await expect(
        bossBattleModel.remove(id, classId, battleId)
      ).rejects.toBeInstanceOf(NotFoundError)
      await expect(
        bossBattleModel.updateQuestion(
          id,
          classId,
          battleId,
          questionId!,
          newQuestion('B')
        )
      ).rejects.toBeInstanceOf(NotFoundError)
      await expect(
        bossBattleModel.removeQuestion(id, classId, battleId, questionId!)
      ).rejects.toBeInstanceOf(NotFoundError)
    }
  })

  test('a malformed id finds nothing', async () => {
    const { teacherId, classId } = await newScenario()

    expect(await bossBattleModel.findOwned(teacherId, classId, 'abc')).toBe(
      undefined
    )
    expect(await bossBattleModel.list(teacherId, 'abc')).toEqual([])
    await expect(
      bossBattleModel.moveQuestion(teacherId, classId, 'abc', 'abc', 'up')
    ).rejects.toBeInstanceOf(NotFoundError)
  })
})
