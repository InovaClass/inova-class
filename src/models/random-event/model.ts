import { z } from 'zod'

import { classNotFound } from '@/models/class/errors'
import { classModel } from '@/models/class/model'
import { pickRandom } from '@/models/consequence/draw'
import { batchNotFound } from '@/models/ledger/errors'
import { ledgerModel } from '@/models/ledger/model'
import { enrollmentRepo } from '@/repositories/enrollment-repo'
import { randomEventRepo } from '@/repositories/random-event-repo'

import { noRandomEventsToDraw, randomEventNotFound } from './errors'
import { type RandomEventInput, randomEventSchema } from './schema'

// The ids come from the URL, and Postgres rejects a value that isn't a UUID instead of finding nothing
const isId = (id: string) => z.uuid().safeParse(id).success

const list = async (teacherId: string, classId: string) =>
  isId(classId) ? randomEventRepo.listActive(teacherId, classId) : []

const findOwned = async (
  teacherId: string,
  classId: string,
  randomEventId: string
) =>
  isId(classId) && isId(randomEventId)
    ? randomEventRepo.findActive(teacherId, classId, randomEventId)
    : undefined

const create = async (
  teacherId: string,
  classId: string,
  input: RandomEventInput
) => {
  const fields = randomEventSchema.parse(input)
  const schoolClass = await classModel.findOwned(teacherId, classId)
  if (!schoolClass) throw classNotFound()
  return randomEventRepo.insert(schoolClass.id, fields)
}

const update = async (
  teacherId: string,
  classId: string,
  randomEventId: string,
  input: RandomEventInput
) => {
  const fields = randomEventSchema.parse(input)
  const randomEvent =
    isId(classId) && isId(randomEventId)
      ? await randomEventRepo.updateActive(
          teacherId,
          classId,
          randomEventId,
          fields
        )
      : undefined
  if (!randomEvent) throw randomEventNotFound()
  return randomEvent
}

const remove = async (
  teacherId: string,
  classId: string,
  randomEventId: string
) => {
  const randomEvent =
    isId(classId) && isId(randomEventId)
      ? await randomEventRepo.removeActive(teacherId, classId, randomEventId)
      : undefined
  if (!randomEvent) throw randomEventNotFound()
}

// The event of the day isn't stored, so drawing again is allowed: only the batch stays in the history.
// Pending students get the values too, as they can receive a behavior
const draw = async (teacherId: string, classId: string) => {
  const schoolClass = await classModel.findOwned(teacherId, classId)
  if (!schoolClass) throw classNotFound()
  const randomEvent = pickRandom(await list(teacherId, schoolClass.id))
  if (!randomEvent) throw noRandomEventsToDraw()

  const { xp, hp, coins } = randomEvent
  const enrollmentIds =
    xp === 0 && hp === 0 && coins === 0
      ? []
      : await enrollmentRepo.listAllActiveIds(schoolClass.id)
  const batchId =
    enrollmentIds.length > 0
      ? await ledgerModel.recordBatch(enrollmentIds, {
          type: 'random_event',
          xpDelta: xp,
          hpDelta: hp,
          coinDelta: coins,
          sourceId: randomEvent.id,
          createdById: teacherId
        })
      : undefined
  return { randomEvent, batchId, studentCount: enrollmentIds.length }
}

const undoDraw = async (
  teacherId: string,
  classId: string,
  batchId: string
) => {
  const schoolClass = await classModel.findOwned(teacherId, classId)
  if (!schoolClass) throw classNotFound()
  if (!isId(batchId)) throw batchNotFound()
  await ledgerModel.reverseBatch(
    schoolClass.id,
    batchId,
    teacherId,
    'random_event'
  )
}

export const randomEventModel = {
  list,
  findOwned,
  create,
  update,
  remove,
  draw,
  undoDraw
}
