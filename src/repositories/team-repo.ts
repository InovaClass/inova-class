import { and, asc, count, eq, exists, isNull, ne } from 'drizzle-orm'

import { database } from '@/infra/database/client'
import { classes, enrollments, teams, users } from '@/infra/database/schema'

import { characterColumns } from './character-repo'

export type TeamFields = Pick<typeof teams.$inferInsert, 'name'>

const teamColumns = {
  id: teams.id,
  name: teams.name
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

const teamsOf = (teacherId: string, classId: string) =>
  and(eq(teams.classId, classId), activeClassOf(teacherId, classId))

const teamOf = (teacherId: string, classId: string, teamId: string) =>
  and(eq(teams.id, teamId), teamsOf(teacherId, classId))

const activeMemberOf = (teamId: string) =>
  and(eq(enrollments.teamId, teamId), isNull(enrollments.endedAt))

// Teams of one class are few, so they're sorted by name in the model, which follows pt-BR
const listOfClass = async (teacherId: string, classId: string) =>
  database
    .select({ ...teamColumns, memberCount: count(enrollments.id) })
    .from(teams)
    .leftJoin(
      enrollments,
      and(eq(enrollments.teamId, teams.id), isNull(enrollments.endedAt))
    )
    .where(teamsOf(teacherId, classId))
    .groupBy(teams.id)

// Without the owner: the model already checked who may see the class
const listNamesOfClass = async (classId: string) =>
  database.select(teamColumns).from(teams).where(eq(teams.classId, classId))

const findOwned = async (
  teacherId: string,
  classId: string,
  teamId: string
) => {
  const [team] = await database
    .select(teamColumns)
    .from(teams)
    .where(teamOf(teacherId, classId, teamId))
  return team
}

const insert = async (classId: string, fields: TeamFields) => {
  const [team] = await database
    .insert(teams)
    .values({ classId, ...fields })
    .returning(teamColumns)
  return team!
}

const updateOwned = async (
  teacherId: string,
  classId: string,
  teamId: string,
  fields: TeamFields
) => {
  const [team] = await database
    .update(teams)
    .set(fields)
    .where(teamOf(teacherId, classId, teamId))
    .returning(teamColumns)
  return team
}

// The members are locked in the order of their ids first, as the ledger locks a team, so taking them
// out of the team can't deadlock with an entry that damages them
const removeOwned = async (
  teacherId: string,
  classId: string,
  teamId: string
) =>
  database.transaction(async (transaction) => {
    await transaction
      .select({ id: enrollments.id })
      .from(enrollments)
      .where(eq(enrollments.teamId, teamId))
      .orderBy(asc(enrollments.id))
      .for('update')
    const [team] = await transaction
      .delete(teams)
      .where(teamOf(teacherId, classId, teamId))
      .returning({ id: teams.id })
    return team
  })

// `teamId` is checked against the class by the model, which found it among the teacher's teams
const assign = async (
  classId: string,
  studentId: string,
  teamId: string | null
) => {
  const [enrollment] = await database
    .update(enrollments)
    .set({ teamId })
    .where(
      and(
        eq(enrollments.classId, classId),
        eq(enrollments.studentId, studentId),
        isNull(enrollments.endedAt)
      )
    )
    .returning({ id: enrollments.id })
  return enrollment
}

const listTeammates = async (teamId: string, studentId: string) =>
  database
    .select({
      name: users.name,
      xp: enrollments.xp,
      hp: enrollments.hp,
      ...characterColumns
    })
    .from(enrollments)
    .innerJoin(users, eq(users.id, enrollments.studentId))
    .where(and(activeMemberOf(teamId), ne(enrollments.studentId, studentId)))

export const teamRepo = {
  listOfClass,
  listNamesOfClass,
  findOwned,
  insert,
  updateOwned,
  removeOwned,
  assign,
  listTeammates
}
