import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { linkButtonVariants } from '@/app/components/ui/8bit/button'
import { describeBehaviorValues } from '@/app/helpers/behavior-values'
import { requireRole } from '@/entry/session'
import { bossBattleModel } from '@/models/boss-battle/model'

import { moveBossQuestion, removeBossQuestion } from './_components/action'
import { BossQuestionList } from './_components/boss-question-list'

export const metadata: Metadata = { title: 'Batalha' }

const BossBattlePage = async ({
  params
}: PageProps<'/professor/turmas/[id]/batalhas/[battle-id]'>) => {
  const { id: classId, 'battle-id': battleId } = await params
  const { user } = await requireRole('teacher')
  const battle = await bossBattleModel.findOwned(user.id, classId, battleId)
  if (!battle) notFound()
  const questions = await bossBattleModel.listQuestions(
    user.id,
    classId,
    battleId
  )
  const battlePath = `/professor/turmas/${classId}/batalhas/${battleId}`

  return (
    <>
      <Link
        href={`/professor/turmas/${classId}/batalhas`}
        className="w-fit text-xs underline underline-offset-4"
      >
        Voltar às batalhas
      </Link>
      <header className="flex flex-wrap items-start justify-between gap-6">
        <div className="flex min-w-0 flex-1 basis-64 flex-col gap-2">
          <h1 className="text-sm leading-relaxed wrap-anywhere">
            {battle.name}
          </h1>
          {battle.description && (
            <p className="text-xs leading-relaxed wrap-anywhere text-muted-foreground">
              {battle.description}
            </p>
          )}
          <p className="flex flex-wrap gap-x-4 gap-y-2 text-xs leading-relaxed text-muted-foreground">
            <span>{battle.bossHp} HP do chefe</span>
            <span>Vitória: {describeBehaviorValues({ ...battle, hp: 0 })}</span>
          </p>
        </div>
        {/* The frame is drawn outside the links, so they need room for it */}
        <div className="flex flex-wrap gap-6 p-1.5">
          <Link href={`${battlePath}/ao-vivo`} className={linkButtonVariants()}>
            Batalha ao vivo
          </Link>
          <Link
            href={`${battlePath}/perguntas/nova`}
            className={linkButtonVariants({ variant: 'outline' })}
          >
            Nova pergunta
          </Link>
          <Link
            href={`${battlePath}/editar`}
            className={linkButtonVariants({ variant: 'outline' })}
          >
            Editar batalha
          </Link>
        </div>
      </header>
      <BossQuestionList
        questionsPath={`${battlePath}/perguntas`}
        questions={questions}
        moveAction={moveBossQuestion.bind(null, classId, battleId)}
        removeAction={removeBossQuestion.bind(null, classId, battleId)}
      />
    </>
  )
}

export default BossBattlePage
