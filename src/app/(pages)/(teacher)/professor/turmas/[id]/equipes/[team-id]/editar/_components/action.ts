'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'

import { formAction, type FormState } from '@/entry/form-action'
import { requireRole } from '@/entry/session'
import { teamModel } from '@/models/team/model'
import type { TeamInput } from '@/models/team/schema'

export const updateTeam = async (
  classId: string,
  teamId: string,
  input: TeamInput
): Promise<FormState<TeamInput>> =>
  formAction(input, async (values) => {
    const { user } = await requireRole('teacher')
    await teamModel.update(user.id, classId, teamId, values)
    revalidatePath('/professor', 'layout')
    redirect(`/professor/turmas/${classId}/equipes`)
  })
