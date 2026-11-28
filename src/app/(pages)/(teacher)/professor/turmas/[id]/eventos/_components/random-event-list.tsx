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
import { describeRandomEventValues } from '@/app/helpers/behavior-values'
import type { FormState } from '@/entry/form-action'

type RandomEventListProps = {
  classId: string
  randomEvents: {
    id: string
    name: string
    description: string | null
    xp: number
    hp: number
    coins: number
  }[]
  removeAction: (randomEventId: string) => Promise<FormState>
}

const IDLE_STATE: FormState = { status: 'idle' }

export const RandomEventList = ({
  classId,
  randomEvents,
  removeAction
}: RandomEventListProps) => {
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
          {randomEvents.length === 0 ? (
            <Empty className="p-0 md:p-0">
              <EmptyHeader>
                <EmptyTitle className="text-sm leading-relaxed">
                  Nenhum evento
                </EmptyTitle>
                <EmptyDescription className="text-xs leading-relaxed">
                  Sem eventos, não há o que sortear no começo da aula.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            // Tailwind's `list-style: none` makes Safari drop the list semantics
            <ul role="list" className="flex flex-col gap-6">
              {randomEvents.map((randomEvent) => (
                <li
                  key={randomEvent.id}
                  className="flex flex-wrap items-center justify-between gap-4"
                >
                  <div className="flex min-w-0 flex-1 basis-48 flex-col gap-2">
                    <p className="text-xs leading-relaxed wrap-anywhere">
                      {randomEvent.name}
                    </p>
                    {randomEvent.description && (
                      <p className="text-xs leading-relaxed wrap-anywhere text-muted-foreground">
                        {randomEvent.description}
                      </p>
                    )}
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      {describeRandomEventValues(randomEvent)}
                    </p>
                  </div>
                  {/* The frame is drawn outside the buttons, so the row needs room for it */}
                  <div className="flex flex-wrap gap-6 p-1.5">
                    <Link
                      href={`/professor/turmas/${classId}/eventos/${randomEvent.id}/editar`}
                      className={linkButtonVariants({ variant: 'outline' })}
                    >
                      Editar
                      <span className="sr-only"> {randomEvent.name}</span>
                    </Link>
                    <ConfirmActionDialog
                      triggerLabel={
                        <>
                          Remover
                          <span className="sr-only"> {randomEvent.name}</span>
                        </>
                      }
                      title="Remover evento?"
                      description={`${randomEvent.name} sairá da lista da turma. Os pontos já dados por ele continuam valendo.`}
                      confirmLabel="Remover"
                      confirmPendingLabel="Removendo"
                      action={async () => {
                        const result = await removeAction(randomEvent.id)
                        // The event stays listed, so the message of an earlier removal would mislead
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
