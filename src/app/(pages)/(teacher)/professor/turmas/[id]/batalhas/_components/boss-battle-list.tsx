'use client'

import Link from 'next/link'
import { useState } from 'react'

import { linkButtonVariants } from '@/app/components/ui/8bit/button'
import { Card, CardHeader } from '@/app/components/ui/8bit/card'
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle
} from '@/app/components/ui/8bit/empty'
import { ConfirmActionDialog } from '@/app/components/ui/custom/confirm-action-dialog'
import { FormMessage } from '@/app/components/ui/custom/form-message'
import { CardContent, CardTitle } from '@/app/components/ui/shadcn/card'
import { describeBehaviorValues } from '@/app/helpers/behavior-values'
import type { FormState } from '@/entry/form-action'

type BossBattle = {
  id: string
  name: string
  description: string | null
  bossHp: number
  xp: number
  coins: number
  questionCount: number
}

type BossBattleListProps = {
  classId: string
  battles: BossBattle[]
  removeAction: (battleId: string) => Promise<FormState>
}

const IDLE_STATE: FormState = { status: 'idle' }

const describeQuestionCount = (count: number) => {
  if (count === 0) return 'Nenhuma pergunta'
  return count === 1 ? '1 pergunta' : `${count} perguntas`
}

export const BossBattleList = ({
  classId,
  battles,
  removeAction
}: BossBattleListProps) => {
  // Out here because the dialog leaves with its row. This message also takes the focus, since the
  // trigger the dialog would return it to is gone
  const [feedback, setFeedback] = useState<FormState>(IDLE_STATE)

  return (
    <>
      <FormMessage state={feedback} />
      <Card>
        <CardHeader>
          <CardTitle>
            <h2 className="text-sm leading-relaxed">Batalhas da turma</h2>
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-6">
          {battles.length === 0 ? (
            <Empty className="p-0 md:p-0">
              <EmptyHeader>
                <EmptyTitle className="text-sm leading-relaxed">
                  Nenhuma batalha
                </EmptyTitle>
                <EmptyDescription className="text-xs leading-relaxed">
                  Crie uma batalha e monte as perguntas que a turma vai
                  responder contra o chefe.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            // Tailwind's `list-style: none` makes Safari drop the list semantics
            <ul role="list" className="flex flex-col gap-6">
              {battles.map((battle) => (
                <li
                  key={battle.id}
                  className="flex flex-wrap items-center justify-between gap-4"
                >
                  <div className="flex min-w-0 flex-1 basis-48 flex-col gap-2">
                    <p className="text-xs leading-relaxed wrap-anywhere">
                      {battle.name}
                    </p>
                    {battle.description && (
                      <p className="text-xs leading-relaxed wrap-anywhere text-muted-foreground">
                        {battle.description}
                      </p>
                    )}
                    <p className="flex flex-wrap gap-x-4 gap-y-2 text-xs leading-relaxed text-muted-foreground">
                      <span>{battle.bossHp} HP do chefe</span>
                      <span>
                        Vitória: {describeBehaviorValues({ ...battle, hp: 0 })}
                      </span>
                      <span>{describeQuestionCount(battle.questionCount)}</span>
                    </p>
                  </div>
                  {/* The frame is drawn outside the buttons, so the row needs room for it */}
                  <div className="flex flex-wrap gap-6 p-1.5">
                    <Link
                      href={`/professor/turmas/${classId}/batalhas/${battle.id}`}
                      className={linkButtonVariants({ variant: 'outline' })}
                    >
                      Perguntas
                      <span className="sr-only"> de {battle.name}</span>
                    </Link>
                    <Link
                      href={`/professor/turmas/${classId}/batalhas/${battle.id}/editar`}
                      className={linkButtonVariants({ variant: 'outline' })}
                    >
                      Editar
                      <span className="sr-only"> {battle.name}</span>
                    </Link>
                    <ConfirmActionDialog
                      triggerLabel={
                        <>
                          Remover
                          <span className="sr-only"> {battle.name}</span>
                        </>
                      }
                      title="Remover batalha?"
                      description={`${battle.name} sairá da lista da turma, com as perguntas.`}
                      confirmLabel="Remover"
                      confirmPendingLabel="Removendo"
                      action={async () => {
                        const result = await removeAction(battle.id)
                        // The battle stays listed, so the message of an earlier removal would mislead
                        if (result.status === 'error') setFeedback(IDLE_STATE)
                        return result
                      }}
                      onSuccess={setFeedback}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </>
  )
}
