import { and, eq } from 'drizzle-orm'
import { describe, expect, test } from 'vitest'

import { HP_MAX } from '@/constants/game'
import type { UserRole } from '@/constants/user'
import { database } from '@/infra/database/client'
import { enrollments, ledgerEntries, users } from '@/infra/database/schema'
import { NotFoundError } from '@/infra/errors'
import { classModel } from '@/models/class/model'
import { enrollmentModel } from '@/models/enrollment/model'
import { ledgerModel } from '@/models/ledger/model'
import { TEAM_FALL_DAMAGE } from '@/models/team/constants'
import { teamModel } from '@/models/team/model'
import { orchestrator } from '@/tests/orchestrator'

const newUserId = async (role: UserRole) => {
  const { name, email } = orchestrator.newUser()
  const [user] = await database
    .insert(users)
    .values({ name, email, role })
    .returning()
  return user!.id
}

const newClassWithStudents = async (count: number) => {
  const teacherId = await newUserId('teacher')
  const schoolClass = await classModel.create(
    teacherId,
    orchestrator.newClass()
  )
  const students = []
  for (let index = 0; index < count; index++) {
    const studentId = await newUserId('student')
    const [enrollment] = await database
      .insert(enrollments)
      .values({ studentId, classId: schoolClass.id })
      .returning()
    students.push({ studentId, enrollmentId: enrollment!.id })
  }
  return { teacherId, classId: schoolClass.id, students }
}

const newTeam = async (
  teacherId: string,
  classId: string,
  studentIds: string[]
) => {
  const team = await teamModel.create(teacherId, classId, {
    name: 'Dragões'
  })
  for (const studentId of studentIds) {
    await teamModel.assign(teacherId, classId, studentId, team.id)
  }
  return team
}

const hpOf = async (enrollmentId: string) => {
  const [enrollment] = await database
    .select({ hp: enrollments.hp })
    .from(enrollments)
    .where(eq(enrollments.id, enrollmentId))
  return enrollment!.hp
}

const teamDamageOf = async (enrollmentId: string) =>
  database
    .select()
    .from(ledgerEntries)
    .where(
      and(
        eq(ledgerEntries.enrollmentId, enrollmentId),
        eq(ledgerEntries.type, 'team_damage')
      )
    )

const takeHp = (enrollmentId: string, createdById: string, hp = HP_MAX) =>
  ledgerModel.record({
    enrollmentId,
    type: 'behavior',
    xpDelta: 0,
    hpDelta: -hp,
    coinDelta: 0,
    createdById
  })

describe('teamModel.assign', () => {
  test('rejects a team of another class', async () => {
    const first = await newClassWithStudents(1)
    const otherClass = await classModel.create(
      first.teacherId,
      orchestrator.newClass()
    )
    const otherTeam = await teamModel.create(first.teacherId, otherClass.id, {
      name: 'Lobos'
    })

    await expect(
      teamModel.assign(
        first.teacherId,
        first.classId,
        first.students[0]!.studentId,
        otherTeam.id
      )
    ).rejects.toThrow(NotFoundError)
  })

  test('takes the student out of the team when they leave the class', async () => {
    const { teacherId, classId, students } = await newClassWithStudents(1)
    await newTeam(teacherId, classId, [students[0]!.studentId])

    await enrollmentModel.remove(teacherId, classId, students[0]!.studentId)

    const [enrollment] = await database
      .select({ teamId: enrollments.teamId })
      .from(enrollments)
      .where(eq(enrollments.id, students[0]!.enrollmentId))
    expect(enrollment!.teamId).toBeNull()
  })
})

describe('team damage', () => {
  test('damages every active teammate when a student falls, in the same transaction', async () => {
    const { teacherId, classId, students } = await newClassWithStudents(4)
    const [fallen, mate, otherMate, outsider] = students
    await newTeam(teacherId, classId, [
      fallen!.studentId,
      mate!.studentId,
      otherMate!.studentId
    ])

    const recorded = await takeHp(fallen!.enrollmentId, teacherId)

    expect(await hpOf(mate!.enrollmentId)).toBe(HP_MAX - TEAM_FALL_DAMAGE)
    expect(await hpOf(otherMate!.enrollmentId)).toBe(HP_MAX - TEAM_FALL_DAMAGE)
    expect(await hpOf(outsider!.enrollmentId)).toBe(HP_MAX)
    expect(await teamDamageOf(mate!.enrollmentId)).toMatchObject([
      {
        hpDelta: -TEAM_FALL_DAMAGE,
        parentEntryId: recorded.entry.id,
        sourceId: fallen!.enrollmentId,
        createdById: teacherId
      }
    ])
  })

  test('causes nothing for a student without a team, nor for one who was already without HP', async () => {
    const { teacherId, classId, students } = await newClassWithStudents(3)
    const [loner, fallen, mate] = students
    await newTeam(teacherId, classId, [fallen!.studentId, mate!.studentId])
    await takeHp(loner!.enrollmentId, teacherId)
    await takeHp(fallen!.enrollmentId, teacherId)

    await takeHp(fallen!.enrollmentId, teacherId, 5)

    expect(await hpOf(mate!.enrollmentId)).toBe(HP_MAX - TEAM_FALL_DAMAGE)
  })

  test('leaves out a teammate who left the class', async () => {
    const { teacherId, classId, students } = await newClassWithStudents(2)
    const [fallen, mate] = students
    await newTeam(teacherId, classId, [fallen!.studentId, mate!.studentId])
    await enrollmentModel.remove(teacherId, classId, mate!.studentId)

    await takeHp(fallen!.enrollmentId, teacherId)

    expect(await hpOf(mate!.enrollmentId)).toBe(HP_MAX)
  })

  test('applies the damage of a batch after its entries, without a second round', async () => {
    const { teacherId, classId, students } = await newClassWithStudents(3)
    const [first, second, third] = students
    await newTeam(teacherId, classId, [
      first!.studentId,
      second!.studentId,
      third!.studentId
    ])
    await takeHp(third!.enrollmentId, teacherId, HP_MAX - 15)

    // Both fall in the batch, so the third takes the damage twice and falls too, causing nothing
    await ledgerModel.recordBatch([first!.enrollmentId, second!.enrollmentId], {
      type: 'behavior',
      xpDelta: 0,
      hpDelta: -HP_MAX,
      coinDelta: 0,
      createdById: teacherId
    })

    expect(await hpOf(third!.enrollmentId)).toBe(0)
    const damages = await teamDamageOf(third!.enrollmentId)
    expect(damages.map(({ hpDelta }) => hpDelta)).toEqual(
      expect.arrayContaining([-TEAM_FALL_DAMAGE, -(15 - TEAM_FALL_DAMAGE)])
    )
    expect(await teamDamageOf(first!.enrollmentId)).toEqual([])
    expect(await teamDamageOf(second!.enrollmentId)).toEqual([])
  })

  test('gives the damage back when the entry that caused the fall is reversed', async () => {
    const { teacherId, classId, students } = await newClassWithStudents(2)
    const [fallen, mate] = students
    await newTeam(teacherId, classId, [fallen!.studentId, mate!.studentId])
    const recorded = await takeHp(fallen!.enrollmentId, teacherId)

    await ledgerModel.reverseEntry(teacherId, classId, recorded.entry.id)

    expect(await hpOf(fallen!.enrollmentId)).toBe(HP_MAX)
    expect(await hpOf(mate!.enrollmentId)).toBe(HP_MAX)
  })

  test('gives the damage back when the batch is undone', async () => {
    const { teacherId, classId, students } = await newClassWithStudents(2)
    const [fallen, mate] = students
    await newTeam(teacherId, classId, [fallen!.studentId, mate!.studentId])
    const batchId = await ledgerModel.recordBatch([fallen!.enrollmentId], {
      type: 'behavior',
      xpDelta: 0,
      hpDelta: -HP_MAX,
      coinDelta: 0,
      createdById: teacherId
    })

    await ledgerModel.reverseBatch(classId, batchId, teacherId, 'behavior')

    expect(await hpOf(mate!.enrollmentId)).toBe(HP_MAX)
  })

  test('keeps the damage of a teammate when the account of the student who fell is deleted', async () => {
    const { teacherId, classId, students } = await newClassWithStudents(2)
    const [fallen, mate] = students
    await newTeam(teacherId, classId, [fallen!.studentId, mate!.studentId])
    await takeHp(fallen!.enrollmentId, teacherId)

    await database.delete(users).where(eq(users.id, fallen!.studentId))

    expect(await hpOf(mate!.enrollmentId)).toBe(HP_MAX - TEAM_FALL_DAMAGE)
    expect(await teamDamageOf(mate!.enrollmentId)).toMatchObject([
      { hpDelta: -TEAM_FALL_DAMAGE, parentEntryId: null }
    ])
  })
})
