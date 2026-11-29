import { classNotFound } from '@/models/class/errors'
import { classModel } from '@/models/class/model'
import { classEventModel } from '@/models/class-event/model'
import { rank } from '@/models/enrollment/ranking'
import { enrollmentRepo } from '@/repositories/enrollment-repo'
import { rankingSeasonRepo } from '@/repositories/ranking-season-repo'

import { seasonAlreadyEnded } from './errors'
import { seasonXpOf, withSeasonXp } from './rules'

const requireOwnedClass = async (teacherId: string, classId: string) => {
  const schoolClass = await classModel.findOwned(teacherId, classId)
  if (!schoolClass) throw classNotFound()
  return schoolClass
}

// Doesn't check who reads it: the ranking reads of `enrollmentModel` and `teamModel` do
const listCurrentStandings = async (classId: string) => {
  const season = await rankingSeasonRepo.findCurrent(classId)
  if (!season) throw classNotFound()
  const [students, entries] = await Promise.all([
    enrollmentRepo.listEnrolledStudents(classId),
    rankingSeasonRepo.listXpEntriesSince(classId, season.startedAt)
  ])
  return { season, students: withSeasonXp(students, entries) }
}

const findCurrent = async (teacherId: string, classId: string) => {
  const schoolClass = await requireOwnedClass(teacherId, classId)
  const season = await rankingSeasonRepo.findCurrent(schoolClass.id)
  if (!season) throw classNotFound()
  return season
}

// Takes the number of the season the teacher saw, so a second click doesn't end the new one too
const start = async (
  teacherId: string,
  classId: string,
  seasonNumber: number
) => {
  const schoolClass = await requireOwnedClass(teacherId, classId)
  const ended = await rankingSeasonRepo.withLockedClass(
    teacherId,
    schoolClass.id,
    async (transaction, season) => {
      if (!season) return
      if (season.number !== seasonNumber) throw seasonAlreadyEnded()
      const xp = seasonXpOf(
        await rankingSeasonRepo.listXpEntriesSince(
          season.classId,
          season.startedAt,
          transaction
        )
      )
      await rankingSeasonRepo.end(
        transaction,
        season,
        season.enrollmentIds.map((enrollmentId) => ({
          enrollmentId,
          xp: xp.get(enrollmentId) ?? 0
        }))
      )
      return season
    }
  )
  // Archived between the check and the lock
  if (!ended) throw classNotFound()
  // The ranking screens already listen to `ledger`, the event of the XP they show
  await classEventModel.publish(schoolClass.id, 'ledger')
  return { number: ended.number + 1 }
}

const listEnded = async (teacherId: string, classId: string) => {
  const schoolClass = await requireOwnedClass(teacherId, classId)
  const seasons = await rankingSeasonRepo.listEnded(schoolClass.id)
  return seasons.map(({ standings, ...season }) => ({
    ...season,
    standings: rank(standings).map(
      ({ position, enrollmentId, name, username, email, pending, xp }) => ({
        position,
        enrollmentId,
        name,
        // Same rule as the roster: only a pending student's email is the teacher's to see
        detail: pending ? email : username,
        xp
      })
    )
  }))
}

export const rankingSeasonModel = {
  listCurrentStandings,
  findCurrent,
  start,
  listEnded
}
