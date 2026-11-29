'use server'

import { revalidatePath } from 'next/cache'

import { formAction, type FormState, formSuccess } from '@/entry/form-action'
import { requireRole } from '@/entry/session'
import { teamModel } from '@/models/team/model'

export const removeTeam = async (
  classId: string,
  teamId: string
): Promise<FormState> =>
  formAction({}, async () => {
    const { user } = await requireRole('teacher')
    await teamModel.remove(user.id, classId, teamId)
    revalidatePath('/professor', 'layout')
    return formSuccess('Equipe removida.')
  })
