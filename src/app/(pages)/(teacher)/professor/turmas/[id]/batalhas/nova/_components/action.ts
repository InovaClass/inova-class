'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'

import { formAction, type FormState } from '@/entry/form-action'
import { requireRole } from '@/entry/session'
import { bossBattleModel } from '@/models/boss-battle/model'
import type { BossBattleInput } from '@/models/boss-battle/schema'

export const createBossBattle = async (
  classId: string,
  input: BossBattleInput
): Promise<FormState<BossBattleInput>> =>
  formAction(input, async (values) => {
    const { user } = await requireRole('teacher')
    const battle = await bossBattleModel.create(user.id, classId, values)
    revalidatePath('/professor', 'layout')
    // A new battle has no questions yet, so the teacher goes straight to them
    redirect(`/professor/turmas/${classId}/batalhas/${battle.id}`)
  })
