import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { BossQuestionForm } from '@/app/(pages)/(teacher)/_components/boss-question-form'
import { FormCard } from '@/app/components/ui/custom/form-card'
import { requireRole } from '@/entry/session'
import { bossBattleModel } from '@/models/boss-battle/model'

import { updateBossQuestion } from './_components/action'

export const metadata: Metadata = { title: 'Editar pergunta' }

const EditBossQuestionPage = async ({
  params
}: PageProps<'/professor/turmas/[id]/batalhas/[battle-id]/perguntas/[question-id]/editar'>) => {
  const {
    id: classId,
    'battle-id': battleId,
    'question-id': questionId
  } = await params
  const { user } = await requireRole('teacher')
  const question = await bossBattleModel.findQuestion(
    user.id,
    classId,
    battleId,
    questionId
  )
  if (!question) notFound()
  const [first = '', second = '', third = '', fourth = ''] = question.options

  return (
    <div className="mx-auto w-full max-w-md">
      <FormCard
        title="Editar pergunta"
        description="A posição da pergunta na batalha fica como está."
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
          defaultValues={{
            statement: question.statement,
            options: [first, second, third, fourth],
            correctOption: String(question.correctOption)
          }}
          action={updateBossQuestion.bind(null, classId, battleId, questionId)}
          submitLabel="Salvar"
          submitPendingLabel="Salvando"
        />
      </FormCard>
    </div>
  )
}

export default EditBossQuestionPage
