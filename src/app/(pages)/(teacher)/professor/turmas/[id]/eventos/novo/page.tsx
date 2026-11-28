import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { RandomEventForm } from '@/app/(pages)/(teacher)/_components/random-event-form'
import { FormCard } from '@/app/components/ui/custom/form-card'
import { requireRole } from '@/entry/session'
import { classModel } from '@/models/class/model'

import { createRandomEvent } from './_components/action'

export const metadata: Metadata = { title: 'Novo evento' }

const NewRandomEventPage = async ({
  params
}: PageProps<'/professor/turmas/[id]/eventos/novo'>) => {
  const { id: classId } = await params
  const { user } = await requireRole('teacher')
  const schoolClass = await classModel.findOwned(user.id, classId)
  if (!schoolClass) notFound()

  return (
    <div className="mx-auto w-full max-w-md">
      <FormCard
        title="Novo evento"
        description="Um evento muda as regras do dia e pode dar ou tirar pontos de todos os alunos. Deixe em branco o que não muda."
        footer={
          <Link
            href={`/professor/turmas/${classId}/eventos`}
            className="underline underline-offset-4"
          >
            Voltar aos eventos
          </Link>
        }
      >
        <RandomEventForm
          action={createRandomEvent.bind(null, classId)}
          submitLabel="Criar evento"
          submitPendingLabel="Criando"
        />
      </FormCard>
    </div>
  )
}

export default NewRandomEventPage
