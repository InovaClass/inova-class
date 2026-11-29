import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { BossQuestionForm } from '@/app/(pages)/(teacher)/_components/boss-question-form'
import { FormCard } from '@/app/components/ui/custom/form-card'
import { requireRole } from '@/entry/session'
import { bossBattleModel } from '@/models/boss-battle/model'

import { createBossQuestion } from './_components/action'

export const metadata: Metadata = { title: 'Nova pergunta' }

const NewBossQuestionPage = async ({
  params
}: PageProps<'/professor/turmas/[id]/batalhas/[battle-id]/perguntas/nova'>) => {
  const { id: classId, 'battle-id': battleId } = await params
  const { user } = await requireRole('teacher')
  const battle = await bossBattleModel.findOwned(user.id, classId, battleId)
  if (!battle) notFound()

  return (
    <div className="mx-auto w-full max-w-md">
      <FormCard
        title="Nova pergunta"
        description={`Entra depois da última pergunta de ${battle.name}. Preencha de 2 a 4 opções e marque a certa.`}
        footer={
          <Link
            href={`/professor/turmas/${classId}/batalhas/${battleId}`}
            className="underline underline-offset-4"
          >
            Voltar à batalha
          </Link>
        }
      >
        <BossQuestionForm
          action={createBossQuestion.bind(null, classId, battleId)}
          submitLabel="Criar pergunta"
          submitPendingLabel="Criando"
        />
      </FormCard>
    </div>
  )
}

export default NewBossQuestionPage
