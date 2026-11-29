'use server'

import { revalidatePath } from 'next/cache'

import { formAction, type FormState, formSuccess } from '@/entry/form-action'
import { requireRole } from '@/entry/session'
import { bossBattleModel } from '@/models/boss-battle/model'

export const removeBossBattle = async (
  classId: string,
  battleId: string
): Promise<FormState> =>
  formAction({}, async () => {
    const { user } = await requireRole('teacher')
    await bossBattleModel.remove(user.id, classId, battleId)
    revalidatePath('/professor', 'layout')
    return formSuccess('Batalha removida.')
  })
