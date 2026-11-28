'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'

import { formAction, type FormState } from '@/entry/form-action'
import { requireRole } from '@/entry/session'
import { randomEventModel } from '@/models/random-event/model'
import type { RandomEventInput } from '@/models/random-event/schema'

export const updateRandomEvent = async (
  classId: string,
  randomEventId: string,
  input: RandomEventInput
): Promise<FormState<RandomEventInput>> =>
  formAction(input, async (values) => {
    const { user } = await requireRole('teacher')
    await randomEventModel.update(user.id, classId, randomEventId, values)
    revalidatePath('/professor', 'layout')
    redirect(`/professor/turmas/${classId}/eventos`)
  })
