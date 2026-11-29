'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'

import { formAction, type FormState } from '@/entry/form-action'
import { requireRole } from '@/entry/session'
import { bossBattleModel } from '@/models/boss-battle/model'
import type { BossBattleInput } from '@/models/boss-battle/schema'

export const updateBossBattle = async (
  classId: string,
  battleId: string,
  input: BossBattleInput
): Promise<FormState<BossBattleInput>> =>
  formAction(input, async (values) => {
    const { user } = await requireRole('teacher')
    await bossBattleModel.update(user.id, classId, battleId, values)
    revalidatePath('/professor', 'layout')
    redirect(`/professor/turmas/${classId}/batalhas`)
  })
