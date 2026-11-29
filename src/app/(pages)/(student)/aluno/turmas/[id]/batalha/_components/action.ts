'use server'

import { revalidatePath } from 'next/cache'

import { formAction, type FormState, formSuccess } from '@/entry/form-action'
import { requireRole } from '@/entry/session'
import { bossBattleSessionModel } from '@/models/boss-battle-session/model'
import type { BossAnswerInput } from '@/models/boss-battle-session/schema'

export const answerBossQuestion = async (
  classId: string,
  input: BossAnswerInput
): Promise<FormState<BossAnswerInput>> =>
  formAction(input, async (values) => {
    const { user } = await requireRole('student')
    await bossBattleSessionModel.answer(user.id, classId, values)
    revalidatePath('/aluno', 'layout')
    return formSuccess(
      'Resposta enviada. Aguarde o professor revelar a resposta.'
    )
  })
