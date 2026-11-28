import { and, asc, eq, exists, isNull } from 'drizzle-orm'

import { database } from '@/infra/database/client'
import { classes, randomEvents } from '@/infra/database/schema'

export type RandomEventFields = Pick<
  typeof randomEvents.$inferInsert,
  'name' | 'description' | 'xp' | 'hp' | 'coins'
>

const randomEventColumns = {
  id: randomEvents.id,
  name: randomEvents.name,
  description: randomEvents.description,
  xp: randomEvents.xp,
  hp: randomEvents.hp,
  coins: randomEvents.coins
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

const activeRandomEventsOf = (teacherId: string, classId: string) =>
  and(
    eq(randomEvents.classId, classId),
    isNull(randomEvents.removedAt),
    activeClassOf(teacherId, classId)
  )

const activeRandomEventOf = (
  teacherId: string,
  classId: string,
  randomEventId: string
) =>
  and(
    eq(randomEvents.id, randomEventId),
    activeRandomEventsOf(teacherId, classId)
  )

// The default events of a class share their creation time, so they're listed by name
const listActive = async (teacherId: string, classId: string) =>
  database
    .select(randomEventColumns)
    .from(randomEvents)
    .where(activeRandomEventsOf(teacherId, classId))
    .orderBy(asc(randomEvents.createdAt), asc(randomEvents.name))

const findActive = async (
  teacherId: string,
  classId: string,
  randomEventId: string
) => {
  const [randomEvent] = await database
    .select(randomEventColumns)
    .from(randomEvents)
    .where(activeRandomEventOf(teacherId, classId, randomEventId))
  return randomEvent
}

const insert = async (classId: string, fields: RandomEventFields) => {
  const [randomEvent] = await database
    .insert(randomEvents)
    .values({ classId, ...fields })
    .returning(randomEventColumns)
  return randomEvent!
}

const updateActive = async (
  teacherId: string,
  classId: string,
  randomEventId: string,
  fields: RandomEventFields
) => {
  const [randomEvent] = await database
    .update(randomEvents)
    .set(fields)
    .where(activeRandomEventOf(teacherId, classId, randomEventId))
    .returning(randomEventColumns)
  return randomEvent
}

const removeActive = async (
  teacherId: string,
  classId: string,
  randomEventId: string
) => {
  const [randomEvent] = await database
    .update(randomEvents)
    .set({ removedAt: new Date() })
    .where(activeRandomEventOf(teacherId, classId, randomEventId))
    .returning({ id: randomEvents.id })
  return randomEvent
}

export const randomEventRepo = {
  listActive,
  findActive,
  insert,
  updateActive,
  removeActive
}
