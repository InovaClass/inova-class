import { z } from 'zod'

import { lookOf } from '@/models/character/look'
import { classNotFound } from '@/models/class/errors'
import { classModel } from '@/models/class/model'
import { studentNotInClass } from '@/models/enrollment/errors'
import { levelOf } from '@/models/ledger/level'
import { rankingSeasonModel } from '@/models/ranking-season/model'
import { enrollmentRepo } from '@/repositories/enrollment-repo'
import { teamRepo } from '@/repositories/team-repo'

import { teamNotFound } from './errors'
import { rankTeams } from './ranking'
import { type TeamInput, teamSchema } from './schema'

// The ids come from the URL, and Postgres rejects a value that isn't a UUID instead of finding nothing
const isId = (id: string) => z.uuid().safeParse(id).success

// In the model because the collation of the database doesn't have to follow pt-BR
const byName = (a: { name: string }, b: { name: string }) =>
  a.name.localeCompare(b.name, 'pt-BR')

const list = async (teacherId: string, classId: string) => {
  if (!isId(classId)) return []
  const teams = await teamRepo.listOfClass(teacherId, classId)
  return teams.toSorted(byName)
}

const findOwned = async (teacherId: string, classId: string, teamId: string) =>
  isId(classId) && isId(teamId)
    ? teamRepo.findOwned(teacherId, classId, teamId)
    : undefined

const create = async (teacherId: string, classId: string, input: TeamInput) => {
  const fields = teamSchema.parse(input)
  const schoolClass = await classModel.findOwned(teacherId, classId)
  if (!schoolClass) throw classNotFound()
  return teamRepo.insert(schoolClass.id, fields)
}

const update = async (
  teacherId: string,
  classId: string,
  teamId: string,
  input: TeamInput
) => {
  const fields = teamSchema.parse(input)
  const team =
    isId(classId) && isId(teamId)
      ? await teamRepo.updateOwned(teacherId, classId, teamId, fields)
      : undefined
  if (!team) throw teamNotFound()
  return team
}

// The members stay in the class, without a team, and their entries keep the damage they took
const remove = async (teacherId: string, classId: string, teamId: string) => {
  const team =
    isId(classId) && isId(teamId)
      ? await teamRepo.removeOwned(teacherId, classId, teamId)
      : undefined
  if (!team) throw teamNotFound()
}

// `null` takes the student out of their team
const assign = async (
  teacherId: string,
  classId: string,
  studentId: string,
  teamId: string | null
) => {
  const schoolClass = await classModel.findOwned(teacherId, classId)
  if (!schoolClass) throw classNotFound()
  const team =
    teamId === null ? null : await findOwned(teacherId, classId, teamId)
  if (team === undefined) throw teamNotFound()
  const enrollment = isId(studentId)
    ? await teamRepo.assign(schoolClass.id, studentId, team?.id ?? null)
    : undefined
  if (!enrollment) throw studentNotInClass()
  return team
}

const listRanking = async (teacherId: string, classId: string) => {
  const schoolClass = await classModel.findOwned(teacherId, classId)
  if (!schoolClass) throw classNotFound()
  const [teams, { students }] = await Promise.all([
    teamRepo.listNamesOfClass(schoolClass.id),
    rankingSeasonModel.listCurrentStandings(schoolClass.id)
  ])
  return rankTeams(teams, students)
}

// Only the names and the XP: who is in each team is shown to the students of the team alone
const listRankingForStudent = async (studentId: string, classId: string) => {
  const enrollment = isId(classId)
    ? await enrollmentRepo.findOfStudent(studentId, classId)
    : undefined
  if (!enrollment?.rankingVisible) return
  const [teams, { students }] = await Promise.all([
    teamRepo.listNamesOfClass(classId),
    rankingSeasonModel.listCurrentStandings(classId)
  ])
  return rankTeams(teams, students).map(({ position, id, name, xp }) => ({
    position,
    name,
    xp,
    isCurrentTeam: id === enrollment.teamId
  }))
}

// HP and level, unlike the class ranking: looking after a teammate who is about to fall is the point
// of the team (#103). `undefined` for a student without a team
const findForStudent = async (studentId: string, classId: string) => {
  const enrollment = isId(classId)
    ? await enrollmentRepo.findOfStudent(studentId, classId)
    : undefined
  if (!enrollment?.teamId) return
  const [teams, teammates] = await Promise.all([
    teamRepo.listNamesOfClass(classId),
    teamRepo.listTeammates(enrollment.teamId, studentId)
  ])
  const team = teams.find(({ id }) => id === enrollment.teamId)
  if (!team) return
  return {
    name: team.name,
    teammates: teammates
      .map(({ name, xp, hp, ...character }) => ({
        name,
        level: levelOf(xp),
        hp,
        look: lookOf(character)
      }))
      .toSorted(byName)
  }
}

export const teamModel = {
  list,
  findOwned,
  create,
  update,
  remove,
  assign,
  listRanking,
  listRankingForStudent,
  findForStudent
}
