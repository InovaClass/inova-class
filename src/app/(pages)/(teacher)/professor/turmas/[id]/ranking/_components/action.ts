'use server'

import { revalidatePath } from 'next/cache'

import { formAction, type FormState, formSuccess } from '@/entry/form-action'
import { requireRole } from '@/entry/session'
import { classModel } from '@/models/class/model'
import { rankingSeasonModel } from '@/models/ranking-season/model'

export const setRankingVisible = async (
  classId: string,
  visible: boolean
): Promise<FormState> =>
  formAction({}, async () => {
    const { user } = await requireRole('teacher')
    await classModel.setRankingVisible(user.id, classId, visible)
    revalidatePath('/professor', 'layout')
    return formSuccess(
      visible ? 'Ranking visível para os alunos.' : 'Ranking oculto dos alunos.'
    )
  })

export const startSeason = async (
  classId: string,
  seasonNumber: number
): Promise<FormState> =>
  formAction({}, async () => {
    const { user } = await requireRole('teacher')
    const { number } = await rankingSeasonModel.start(
      user.id,
      classId,
      seasonNumber
    )
    revalidatePath('/professor', 'layout')
    return formSuccess(`Temporada ${number} iniciada.`)
  })
