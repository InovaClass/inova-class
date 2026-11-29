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
import type { FormState } from '@/entry/form-action'

type TeamListProps = {
  classId: string
  teams: { id: string; name: string; memberCount: number }[]
  removeAction: (teamId: string) => Promise<FormState>
}

const IDLE_STATE: FormState = { status: 'idle' }

const describeMembers = (count: number) =>
  count === 0 ? 'Sem alunos' : `${count} ${count === 1 ? 'aluno' : 'alunos'}`

export const TeamList = ({ classId, teams, removeAction }: TeamListProps) => {
  // Out here because the dialog leaves with its row. This message also takes the focus, since the
  // trigger the dialog would return it to is gone
  const [feedback, setFeedback] = useState<FormState>(IDLE_STATE)

  return (
    <>
      <FormMessage state={feedback} />
      <Card>
        <CardHeader>
          <CardTitle>
            <h2 className="text-sm leading-relaxed">Lista da turma</h2>
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-6">
          {teams.length === 0 ? (
            <Empty className="p-0 md:p-0">
              <EmptyHeader>
                <EmptyTitle className="text-sm leading-relaxed">
                  Nenhuma equipe
                </EmptyTitle>
                <EmptyDescription className="text-xs leading-relaxed">
                  Sem equipe, um aluno que fica sem HP não afeta os colegas.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            // Tailwind's `list-style: none` makes Safari drop the list semantics
            <ul role="list" className="flex flex-col gap-6">
              {teams.map(({ id, name, memberCount }) => (
                <li
                  key={id}
                  className="flex flex-wrap items-center justify-between gap-4"
                >
                  <div className="flex min-w-0 flex-1 basis-48 flex-col gap-2">
                    <p className="text-xs leading-relaxed wrap-anywhere">
                      {name}
                    </p>
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      {describeMembers(memberCount)}
                    </p>
                  </div>
                  {/* The frame is drawn outside the buttons, so the row needs room for it */}
                  <div className="flex flex-wrap gap-6 p-1.5">
                    <Link
                      href={`/professor/turmas/${classId}/equipes/${id}/editar`}
                      className={linkButtonVariants({ variant: 'outline' })}
                    >
                      Editar
                      <span className="sr-only"> {name}</span>
                    </Link>
                    <ConfirmActionDialog
                      triggerLabel={
                        <>
                          Remover
                          <span className="sr-only"> {name}</span>
                        </>
                      }
                      title="Remover equipe?"
                      description={`${name} deixará de existir, e os alunos dela ficarão sem equipe. O dano que já sofreram continua no histórico.`}
                      confirmLabel="Remover"
                      confirmPendingLabel="Removendo"
                      action={async () => {
                        const result = await removeAction(id)
                        // The team stays listed, so the message of an earlier removal would mislead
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
