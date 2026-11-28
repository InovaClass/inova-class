import { and, eq, inArray } from 'drizzle-orm'
import { describe, expect, test } from 'vitest'
import { z } from 'zod'

import { HP_MAX } from '@/constants/game'
import { database } from '@/infra/database/client'
import { enrollments, ledgerEntries, users } from '@/infra/database/schema'
import { NotFoundError, ValidationError } from '@/infra/errors'
import { behaviorModel } from '@/models/behavior/model'
import { classModel } from '@/models/class/model'
import { ledgerModel } from '@/models/ledger/model'
import { DEFAULT_RANDOM_EVENTS } from '@/models/random-event/constants'
import { randomEventModel } from '@/models/random-event/model'
import { orchestrator } from '@/tests/orchestrator'

const newTeacherId = async () => {
  const { name, email } = orchestrator.newUser()
  const [teacher] = await database
    .insert(users)
    .values({ name, email, role: 'teacher' })
    .returning()
  return teacher!.id
}

const newClassOf = async (teacherId: string) =>
  classModel.create(teacherId, orchestrator.newClass())

const newStudentIn = async (classId: string, coins = 0) => {
  const { name, email } = orchestrator.newUser()
  const [student] = await database
    .insert(users)
    .values({ name, email, role: 'student' })
    .returning()
  await database
    .insert(enrollments)
    .values({ studentId: student!.id, classId, coins })
  return student!.id
}

const balancesOf = async (classId: string, studentIds: string[]) =>
  database
    .select({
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

const entriesOf = async (classId: string) =>
  database
    .select({
      type: ledgerEntries.type,
      sourceId: ledgerEntries.sourceId,
      batchId: ledgerEntries.batchId
    })
    .from(ledgerEntries)
    .innerJoin(enrollments, eq(enrollments.id, ledgerEntries.enrollmentId))
    .where(eq(enrollments.classId, classId))

const meteorShower = {
  name: 'Chuva de meteoros',
  description: 'Todos perdem HP, mas acham moedas.',
  xp: 10,
  hp: -5,
  coins: 3
}

const newClassWithoutEvents = async (teacherId: string) => {
  const { id: classId } = await newClassOf(teacherId)
  const randomEvents = await randomEventModel.list(teacherId, classId)
  for (const { id } of randomEvents) {
    await randomEventModel.remove(teacherId, classId, id)
  }
  return classId
}

// The class keeps only the given event, so the draw always picks it
const newDrawScenario = async (
  fields: {
    name: string
    description: string
    xp: number
    hp: number
    coins: number
  } = meteorShower
) => {
  const teacherId = await newTeacherId()
  const classId = await newClassWithoutEvents(teacherId)
  const randomEvent = await randomEventModel.create(teacherId, classId, fields)
  return { teacherId, classId, randomEvent }
}

describe('randomEventModel', () => {
  test('a new class starts with the default events', async () => {
    const teacherId = await newTeacherId()
    const { id: classId } = await newClassOf(teacherId)

    const randomEvents = await randomEventModel.list(teacherId, classId)

    expect(randomEvents.map(({ name }) => name)).toEqual(
      expect.arrayContaining(DEFAULT_RANDOM_EVENTS.map(({ name }) => name))
    )
    expect(randomEvents).toHaveLength(DEFAULT_RANDOM_EVENTS.length)
  })

  test('creates, edits and removes an event of the class', async () => {
    const teacherId = await newTeacherId()
    const { id: classId } = await newClassOf(teacherId)

    const { id } = await randomEventModel.create(teacherId, classId, {
      name: ' Lugar livre ',
      description: ' ',
      xp: '',
      hp: '',
      coins: ''
    })
    expect(await randomEventModel.findOwned(teacherId, classId, id)).toEqual({
      id,
      name: 'Lugar livre',
      description: null,
      xp: 0,
      hp: 0,
      coins: 0
    })

    await randomEventModel.update(teacherId, classId, id, meteorShower)
    expect(await randomEventModel.findOwned(teacherId, classId, id)).toEqual({
      id,
      ...meteorShower
    })

    await randomEventModel.remove(teacherId, classId, id)
    expect(
      await randomEventModel.findOwned(teacherId, classId, id)
    ).toBeUndefined()
    await expect(
      randomEventModel.remove(teacherId, classId, id)
    ).rejects.toBeInstanceOf(NotFoundError)
  })

  test('rejects a negative XP', async () => {
    const teacherId = await newTeacherId()
    const { id: classId } = await newClassOf(teacherId)

    await expect(
      randomEventModel.create(teacherId, classId, { ...meteorShower, xp: -1 })
    ).rejects.toBeInstanceOf(z.ZodError)
  })

  test('hides the events of another teacher and of an archived class', async () => {
    const { teacherId, classId, randomEvent } = await newDrawScenario()
    const otherTeacherId = await newTeacherId()

    expect(await randomEventModel.list(otherTeacherId, classId)).toEqual([])
    await expect(
      randomEventModel.update(
        otherTeacherId,
        classId,
        randomEvent.id,
        meteorShower
      )
    ).rejects.toBeInstanceOf(NotFoundError)
    await expect(
      randomEventModel.draw(otherTeacherId, classId)
    ).rejects.toBeInstanceOf(NotFoundError)

    await classModel.archive(teacherId, classId)
    expect(await randomEventModel.list(teacherId, classId)).toEqual([])
    await expect(
      randomEventModel.draw(teacherId, classId)
    ).rejects.toBeInstanceOf(NotFoundError)
  })

  describe('draw', () => {
    test('applies the event to every active student in one batch', async () => {
      const { teacherId, classId, randomEvent } = await newDrawScenario()
      const studentIds = [
        await newStudentIn(classId),
        await newStudentIn(classId, 1)
      ]
      const leftId = await newStudentIn(classId)
      await database
        .update(enrollments)
        .set({ endedAt: new Date() })
        .where(eq(enrollments.studentId, leftId))

      const drawn = await randomEventModel.draw(teacherId, classId)

      expect(drawn.randomEvent.id).toBe(randomEvent.id)
      expect(drawn.studentCount).toBe(2)
      const balances = await balancesOf(classId, studentIds)
      expect(
        balances.toSorted((first, second) => first.coins - second.coins)
      ).toEqual([
        { xp: 10, hp: HP_MAX - 5, coins: 3 },
        { xp: 10, hp: HP_MAX - 5, coins: 4 }
      ])
      expect(await balancesOf(classId, [leftId])).toEqual([
        { xp: 0, hp: HP_MAX, coins: 0 }
      ])
      expect(await entriesOf(classId)).toEqual([
        {
          type: 'random_event',
          sourceId: randomEvent.id,
          batchId: drawn.batchId
        },
        {
          type: 'random_event',
          sourceId: randomEvent.id,
          batchId: drawn.batchId
        }
      ])
    })

    test('records nothing for an event without values', async () => {
      const { teacherId, classId } = await newDrawScenario({
        name: 'Lugar livre',
        description: 'Hoje todos podem sentar onde quiserem.',
        xp: 0,
        hp: 0,
        coins: 0
      })
      await newStudentIn(classId)

      const drawn = await randomEventModel.draw(teacherId, classId)

      expect(drawn.batchId).toBeUndefined()
      expect(await entriesOf(classId)).toEqual([])
    })

    test('records nothing in a class without students', async () => {
      const { teacherId, classId } = await newDrawScenario()

      const drawn = await randomEventModel.draw(teacherId, classId)

      expect(drawn).toMatchObject({ batchId: undefined, studentCount: 0 })
    })

    test('refuses to draw without events', async () => {
      const teacherId = await newTeacherId()
      const classId = await newClassWithoutEvents(teacherId)

      await expect(
        randomEventModel.draw(teacherId, classId)
      ).rejects.toBeInstanceOf(ValidationError)
    })
  })

  describe('undoDraw', () => {
    test('restores every student', async () => {
      const { teacherId, classId } = await newDrawScenario()
      const studentIds = [await newStudentIn(classId)]
      const { batchId } = await randomEventModel.draw(teacherId, classId)

      await randomEventModel.undoDraw(teacherId, classId, batchId!)

      expect(await balancesOf(classId, studentIds)).toEqual([
        { xp: 0, hp: HP_MAX, coins: 0 }
      ])
      await expect(
        randomEventModel.undoDraw(teacherId, classId, batchId!)
      ).rejects.toBeInstanceOf(ValidationError)
    })

    test('undoes only the batch of an event, not an award', async () => {
      const { teacherId, classId } = await newDrawScenario()
      const studentId = await newStudentIn(classId)
      const [behavior] = await behaviorModel.list(teacherId, classId)
      const award = await behaviorModel.award(
        teacherId,
        classId,
        behavior!.id,
        [studentId]
      )
      const { batchId } = await randomEventModel.draw(teacherId, classId)

      await expect(
        randomEventModel.undoDraw(teacherId, classId, award.batchId)
      ).rejects.toBeInstanceOf(NotFoundError)
      await expect(
        behaviorModel.undoAward(teacherId, classId, batchId!)
      ).rejects.toBeInstanceOf(NotFoundError)
    })

    test('hides the batch from another teacher', async () => {
      const { teacherId, classId } = await newDrawScenario()
      await newStudentIn(classId)
      const { batchId } = await randomEventModel.draw(teacherId, classId)
      const otherTeacherId = await newTeacherId()

      await expect(
        randomEventModel.undoDraw(otherTeacherId, classId, batchId!)
      ).rejects.toBeInstanceOf(NotFoundError)
    })
  })

  test('the history names the event and reverses it per student', async () => {
    const { teacherId, classId } = await newDrawScenario()
    const studentId = await newStudentIn(classId)
    await randomEventModel.draw(teacherId, classId)

    const history = await ledgerModel.listHistory(teacherId, classId, {})
    const [entry] = history!.entries
    expect(entry).toMatchObject({
      randomEventName: meteorShower.name,
      reversible: true
    })

    await ledgerModel.reverseEntry(teacherId, classId, entry!.id)
    expect(await balancesOf(classId, [studentId])).toEqual([
      { xp: 0, hp: HP_MAX, coins: 0 }
    ])
  })
})
