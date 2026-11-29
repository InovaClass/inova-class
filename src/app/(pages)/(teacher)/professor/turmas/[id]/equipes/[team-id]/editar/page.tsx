import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { TeamForm } from '@/app/(pages)/(teacher)/_components/team-form'
import { FormCard } from '@/app/components/ui/custom/form-card'
import { requireRole } from '@/entry/session'
import { teamModel } from '@/models/team/model'

import { updateTeam } from './_components/action'

export const metadata: Metadata = { title: 'Editar equipe' }

const EditTeamPage = async ({
  params
}: PageProps<'/professor/turmas/[id]/equipes/[team-id]/editar'>) => {
  const { id: classId, 'team-id': teamId } = await params
  const { user } = await requireRole('teacher')
  const team = await teamModel.findOwned(user.id, classId, teamId)
  if (!team) notFound()

  return (
    <div className="mx-auto w-full max-w-md">
      <FormCard
        title="Editar equipe"
        description="O novo nome aparece para os alunos da equipe e no ranking."
        footer={
          <Link
            href={`/professor/turmas/${classId}/equipes`}
            className="underline underline-offset-4"
          >
            Voltar às equipes
          </Link>
        }
      >
        <TeamForm
          defaultValues={{ name: team.name }}
          action={updateTeam.bind(null, classId, teamId)}
          submitLabel="Salvar"
          submitPendingLabel="Salvando"
        />
      </FormCard>
    </div>
  )
}

export default EditTeamPage
