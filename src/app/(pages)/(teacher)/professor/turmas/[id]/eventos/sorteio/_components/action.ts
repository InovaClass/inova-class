'use server'

import { revalidatePath } from 'next/cache'

import { formAction, type FormState, formSuccess } from '@/entry/form-action'
import { requireRole } from '@/entry/session'
import { randomEventModel } from '@/models/random-event/model'

export type DrawnRandomEvent = {
  name: string
  description: string | null
  xp: number
  hp: number
  coins: number
  batchId?: string
  studentCount: number
}

export type DrawRandomEventState = {
  state: FormState
  drawn?: DrawnRandomEvent
}

export const drawRandomEvent = async (
  classId: string
): Promise<DrawRandomEventState> => {
  let drawn: DrawnRandomEvent | undefined
  const state = await formAction({}, async () => {
    const { user } = await requireRole('teacher')
    const { randomEvent, batchId, studentCount } = await randomEventModel.draw(
      user.id,
      classId
    )
    drawn = {
      name: randomEvent.name,
      description: randomEvent.description,
      xp: randomEvent.xp,
      hp: randomEvent.hp,
      coins: randomEvent.coins,
      batchId,
      studentCount
    }
    revalidatePath('/professor', 'layout')
    return formSuccess(randomEvent.name)
  })
  return { state, drawn }
}

export const undoRandomEvent = async (
  classId: string,
  batchId: string
): Promise<FormState> =>
  formAction({}, async () => {
    const { user } = await requireRole('teacher')
    await randomEventModel.undoDraw(user.id, classId, batchId)
    revalidatePath('/professor', 'layout')
    return formSuccess('Evento desfeito.')
  })
