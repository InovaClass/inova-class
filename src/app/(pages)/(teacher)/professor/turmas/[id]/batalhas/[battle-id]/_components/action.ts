'use server'

import { revalidatePath } from 'next/cache'

import { formAction, type FormState, formSuccess } from '@/entry/form-action'
import { requireRole } from '@/entry/session'
import { bossBattleModel } from '@/models/boss-battle/model'

export const moveBossQuestion = async (
  classId: string,
  battleId: string,
  questionId: string,
  direction: string
): Promise<FormState> =>
  formAction({}, async () => {
    const { user } = await requireRole('teacher')
    const { position, count } = await bossBattleModel.moveQuestion(
      user.id,
      classId,
      battleId,
      questionId,
      direction
    )
    revalidatePath('/professor', 'layout')
    return formSuccess(`Pergunta na posição ${position} de ${count}.`)
  })

export const removeBossQuestion = async (
  classId: string,
  battleId: string,
  questionId: string
): Promise<FormState> =>
  formAction({}, async () => {
    const { user } = await requireRole('teacher')
    await bossBattleModel.removeQuestion(user.id, classId, battleId, questionId)
    revalidatePath('/professor', 'layout')
    return formSuccess('Pergunta removida.')
  })
