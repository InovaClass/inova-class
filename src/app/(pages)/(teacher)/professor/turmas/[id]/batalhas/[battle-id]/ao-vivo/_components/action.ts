'use server'

import { revalidatePath } from 'next/cache'

import { outcomeTitle } from '@/app/helpers/boss-battle'
import { formAction, type FormState, formSuccess } from '@/entry/form-action'
import { requireRole } from '@/entry/session'
import { bossBattleSessionModel } from '@/models/boss-battle-session/model'

export const startBossBattle = async (
  classId: string,
  battleId: string
): Promise<FormState> =>
  formAction({}, async () => {
    const { user } = await requireRole('teacher')
    await bossBattleSessionModel.start(user.id, classId, battleId)
    revalidatePath('/professor', 'layout')
    return formSuccess('Batalha iniciada.')
  })

export const revealBossAnswer = async (classId: string): Promise<FormState> =>
  formAction({}, async () => {
    const { user } = await requireRole('teacher')
    const status = await bossBattleSessionModel.reveal(user.id, classId)
    revalidatePath('/professor', 'layout')
    return formSuccess(
      status === 'active' ? 'Resposta revelada.' : outcomeTitle(status)
    )
  })

export const nextBossQuestion = async (classId: string): Promise<FormState> =>
  formAction({}, async () => {
    const { user } = await requireRole('teacher')
    await bossBattleSessionModel.next(user.id, classId)
    revalidatePath('/professor', 'layout')
    return formSuccess('Próxima pergunta na tela.')
  })

export const endBossBattle = async (classId: string): Promise<FormState> =>
  formAction({}, async () => {
    const { user } = await requireRole('teacher')
    await bossBattleSessionModel.end(user.id, classId)
    revalidatePath('/professor', 'layout')
    return formSuccess('Batalha encerrada.')
  })
