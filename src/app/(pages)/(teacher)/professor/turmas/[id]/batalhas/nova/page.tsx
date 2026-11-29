import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { BossBattleForm } from '@/app/(pages)/(teacher)/_components/boss-battle-form'
import { FormCard } from '@/app/components/ui/custom/form-card'
import { requireRole } from '@/entry/session'
import { classModel } from '@/models/class/model'

import { createBossBattle } from './_components/action'

export const metadata: Metadata = { title: 'Nova batalha' }

const NewBossBattlePage = async ({
  params
}: PageProps<'/professor/turmas/[id]/batalhas/nova'>) => {
  const { id: classId } = await params
  const { user } = await requireRole('teacher')
  const schoolClass = await classModel.findOwned(user.id, classId)
  if (!schoolClass) notFound()

  return (
    <div className="mx-auto w-full max-w-md">
      <FormCard
        title="Nova batalha"
        description="Depois de criar a batalha, monte as perguntas."
        footer={
          <Link
            href={`/professor/turmas/${classId}/batalhas`}
            className="underline underline-offset-4"
          >
            Voltar às batalhas
          </Link>
        }
      >
        <BossBattleForm
          action={createBossBattle.bind(null, classId)}
          submitLabel="Criar batalha"
          submitPendingLabel="Criando"
        />
      </FormCard>
    </div>
  )
}

export default NewBossBattlePage
