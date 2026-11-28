'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'

import { formAction, type FormState } from '@/entry/form-action'
import { requireRole } from '@/entry/session'
import { randomEventModel } from '@/models/random-event/model'
import type { RandomEventInput } from '@/models/random-event/schema'

export const createRandomEvent = async (
  classId: string,
  input: RandomEventInput
): Promise<FormState<RandomEventInput>> =>
  formAction(input, async (values) => {
    const { user } = await requireRole('teacher')
    await randomEventModel.create(user.id, classId, values)
    revalidatePath('/professor', 'layout')
    redirect(`/professor/turmas/${classId}/eventos`)
  })
