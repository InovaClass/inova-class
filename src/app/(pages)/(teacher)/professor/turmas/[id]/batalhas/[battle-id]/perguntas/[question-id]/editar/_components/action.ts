'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'

import { formAction, type FormState } from '@/entry/form-action'
import { requireRole } from '@/entry/session'
import { bossBattleModel } from '@/models/boss-battle/model'
import type { BossQuestionInput } from '@/models/boss-battle/schema'

export const updateBossQuestion = async (
  classId: string,
  battleId: string,
  questionId: string,
  input: BossQuestionInput
): Promise<FormState<BossQuestionInput>> =>
  formAction(input, async (values) => {
    const { user } = await requireRole('teacher')
    await bossBattleModel.updateQuestion(
      user.id,
      classId,
      battleId,
      questionId,
      values
    )
    revalidatePath('/professor', 'layout')
    redirect(`/professor/turmas/${classId}/batalhas/${battleId}`)
  })
