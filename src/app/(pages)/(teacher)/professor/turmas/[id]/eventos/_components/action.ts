'use server'

import { revalidatePath } from 'next/cache'

import { formAction, type FormState, formSuccess } from '@/entry/form-action'
import { requireRole } from '@/entry/session'
import { randomEventModel } from '@/models/random-event/model'

export const removeRandomEvent = async (
  classId: string,
  randomEventId: string
): Promise<FormState> =>
  formAction({}, async () => {
    const { user } = await requireRole('teacher')
    await randomEventModel.remove(user.id, classId, randomEventId)
    revalidatePath('/professor', 'layout')
    return formSuccess('Evento removido.')
  })
