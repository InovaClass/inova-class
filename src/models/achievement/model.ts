import { z } from 'zod'

import { levelOf } from '@/models/ledger/level'
import { objectiveSubmissionModel } from '@/models/objective-submission/model'
import { achievementRepo } from '@/repositories/achievement-repo'

import {
  achievementsOf,
  countBossVictories,
  countCompletedMissions,
  countPositiveBehaviors,
  longestDaysWithoutFalling
} from './rules'

// The ids come from the URL, and Postgres rejects a value that isn't a UUID instead of finding nothing
const isId = (id: string) => z.uuid().safeParse(id).success

// `undefined` for a class the student never joined, one they left and an archived one alike
const listForStudent = async (studentId: string, classId: string) => {
  if (!isId(classId)) return
  const enrollment = await achievementRepo.findEnrollmentOf(studentId, classId)
  if (!enrollment) return
  const [entries, missions] = await Promise.all([
    achievementRepo.listEntriesOf(enrollment.id),
    objectiveSubmissionModel.listMissionsForStudent(studentId, classId)
  ])
  return achievementsOf({
    positiveBehaviors: countPositiveBehaviors(entries),
    level: levelOf(enrollment.xp),
    completedMissions: countCompletedMissions(missions ?? []),
    bossVictories: countBossVictories(entries),
    daysWithoutFalling: longestDaysWithoutFalling(
      entries,
      enrollment.createdAt,
      new Date()
    )
  })
}

export const achievementModel = {
  listForStudent
}
