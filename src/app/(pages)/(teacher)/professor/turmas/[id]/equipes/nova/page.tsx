import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { TeamForm } from '@/app/(pages)/(teacher)/_components/team-form'
import { FormCard } from '@/app/components/ui/custom/form-card'
import { requireRole } from '@/entry/session'
import { classModel } from '@/models/class/model'

import { createTeam } from './_components/action'

export const metadata: Metadata = { title: 'Nova equipe' }

const NewTeamPage = async ({
  params
}: PageProps<'/professor/turmas/[id]/equipes/nova'>) => {
  const { id: classId } = await params
  const { user } = await requireRole('teacher')
  const schoolClass = await classModel.findOwned(user.id, classId)
  if (!schoolClass) notFound()

  return (
    <div className="mx-auto w-full max-w-md">
      <FormCard
        title="Nova equipe"
        description="Os alunos entram nela pela lista da turma."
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
          action={createTeam.bind(null, classId)}
          submitLabel="Criar equipe"
          submitPendingLabel="Criando"
        />
      </FormCard>
    </div>
  )
}

export default NewTeamPage
