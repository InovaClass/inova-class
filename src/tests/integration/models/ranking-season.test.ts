import { eq } from 'drizzle-orm'
import { describe, expect, test } from 'vitest'

import type { UserRole } from '@/constants/user'
import { database } from '@/infra/database/client'
import { enrollments, users } from '@/infra/database/schema'
import { NotFoundError, ValidationError } from '@/infra/errors'
import { classModel } from '@/models/class/model'
import { enrollmentModel } from '@/models/enrollment/model'
import { ledgerModel } from '@/models/ledger/model'
import { rankingSeasonModel } from '@/models/ranking-season/model'
import { orchestrator } from '@/tests/orchestrator'

const newUserId = async (role: UserRole, name?: string) => {
  const user = orchestrator.newUser()
  const [inserted] = await database
    .insert(users)
    .values({ name: name ?? user.name, email: user.email, role })
    .returning()
  return inserted!.id
}

const newClassWithStudents = async (names: string[]) => {
  const teacherId = await newUserId('teacher')
  const schoolClass = await classModel.create(
    teacherId,
    orchestrator.newClass()
  )
  const students: Record<string, { studentId: string; enrollmentId: string }> =
    {}
  for (const name of names) {
    const studentId = await newUserId('student', name)
    const [enrollment] = await database
      .insert(enrollments)
      .values({ studentId, classId: schoolClass.id })
      .returning()
    students[name] = { studentId, enrollmentId: enrollment!.id }
  }
  return { teacherId, classId: schoolClass.id, students }
}

const award = (enrollmentId: string, xpDelta: number) =>
  ledgerModel.record({
    enrollmentId,
    type: 'behavior',
    xpDelta,
    hpDelta: 0,
    coinDelta: 0
  })

const xpOf = async (enrollmentId: string) => {
  const [enrollment] = await database
    .select({ xp: enrollments.xp })
    .from(enrollments)
    .where(eq(enrollments.id, enrollmentId))
  return enrollment!.xp
}

describe('rankingSeasonModel.start', () => {
  test('freezes the final ranking and starts the next season from zero', async () => {
    const { teacherId, classId, students } = await newClassWithStudents([
      'Bruno',
      'Zeca'
    ])
    await award(students.Bruno!.enrollmentId, 120)
    await award(students.Zeca!.enrollmentId, 40)

    expect(await rankingSeasonModel.start(teacherId, classId, 1)).toEqual({
      number: 2
    })
    await award(students.Zeca!.enrollmentId, 10)

    const ranking = await enrollmentModel.listRanking(teacherId, classId)
    expect(ranking.map(({ name, xp, level }) => ({ name, xp, level }))).toEqual(
      [
        { name: 'Zeca', xp: 10, level: 1 },
        { name: 'Bruno', xp: 0, level: 2 }
      ]
    )
    expect(await xpOf(students.Bruno!.enrollmentId)).toBe(120)
    expect(
      await rankingSeasonModel.findCurrent(teacherId, classId)
    ).toMatchObject({ number: 2 })
    const [ended] = await rankingSeasonModel.listEnded(teacherId, classId)
    expect(ended!.number).toBe(1)
    expect(
      ended!.standings.map(({ position, name, xp }) => ({ position, name, xp }))
    ).toEqual([
      { position: 1, name: 'Bruno', xp: 120 },
      { position: 2, name: 'Zeca', xp: 40 }
    ])
  })

  test('takes nothing from either season when an entry of the ended one is reversed', async () => {
    const { teacherId, classId, students } = await newClassWithStudents([
      'Bruno'
    ])
    const { entry } = await award(students.Bruno!.enrollmentId, 30)
    await rankingSeasonModel.start(teacherId, classId, 1)

    await ledgerModel.reverseEntry(teacherId, classId, entry.id)

    const ranking = await enrollmentModel.listRanking(teacherId, classId)
    expect(ranking.map(({ xp }) => xp)).toEqual([0])
    const [ended] = await rankingSeasonModel.listEnded(teacherId, classId)
    expect(ended!.standings.map(({ xp }) => xp)).toEqual([30])
  })

  test('leaves out of the final ranking a student who left the class', async () => {
    const { teacherId, classId, students } = await newClassWithStudents([
      'Bruno',
      'Zeca'
    ])
    await enrollmentModel.remove(teacherId, classId, students.Zeca!.studentId)

    await rankingSeasonModel.start(teacherId, classId, 1)

    const [ended] = await rankingSeasonModel.listEnded(teacherId, classId)
    expect(ended!.standings.map(({ name }) => name)).toEqual(['Bruno'])
  })

  test('ends a season only once, even with two starts at the same time', async () => {
    const { teacherId, classId } = await newClassWithStudents(['Bruno'])

    const results = await Promise.allSettled([
      rankingSeasonModel.start(teacherId, classId, 1),
      rankingSeasonModel.start(teacherId, classId, 1)
    ])

    expect(
      results.map(({ status }) => status).toSorted((a, b) => a.localeCompare(b))
    ).toEqual(['fulfilled', 'rejected'])
    const rejected = results.find(({ status }) => status === 'rejected')
    expect((rejected as PromiseRejectedResult).reason).toBeInstanceOf(
      ValidationError
    )
    expect(await rankingSeasonModel.listEnded(teacherId, classId)).toHaveLength(
      1
    )
  })

  test('rejects a class of another teacher', async () => {
    const { classId } = await newClassWithStudents([])
    const otherTeacherId = await newUserId('teacher')

    await expect(
      rankingSeasonModel.start(otherTeacherId, classId, 1)
    ).rejects.toBeInstanceOf(NotFoundError)
  })
})
