'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'

import { linkButtonVariants } from '@/app/components/ui/8bit/button'
import { Card, CardHeader } from '@/app/components/ui/8bit/card'
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle
} from '@/app/components/ui/8bit/empty'
import { ActionButton } from '@/app/components/ui/custom/action-button'
import { ConfirmActionDialog } from '@/app/components/ui/custom/confirm-action-dialog'
import { FormMessage } from '@/app/components/ui/custom/form-message'
import { CardContent, CardTitle } from '@/app/components/ui/shadcn/card'
import type { FormState } from '@/entry/form-action'
import type { MoveDirection } from '@/models/mission/order'

type BossQuestion = {
  id: string
  statement: string
  options: string[]
  correctOption: number
}

type BossQuestionListProps = {
  questionsPath: string
  questions: BossQuestion[]
  moveAction: (
    questionId: string,
    direction: MoveDirection
  ) => Promise<FormState>
  removeAction: (questionId: string) => Promise<FormState>
}

type Move = { questionId: string; direction: MoveDirection }

const IDLE_STATE: FormState = { status: 'idle' }

const MOVE_LABELS: Record<MoveDirection, string> = {
  up: 'Subir',
  down: 'Descer'
}

const MOVE_PENDING_LABELS: Record<MoveDirection, string> = {
  up: 'Subindo',
  down: 'Descendo'
}

export const BossQuestionList = ({
  questionsPath,
  questions,
  moveAction,
  removeAction
}: BossQuestionListProps) => {
  // Out here because the dialog leaves with its row. This message also takes the focus, since the
  // trigger the dialog would return it to is gone
  const [feedback, setFeedback] = useState<FormState>(IDLE_STATE)
  // A move keeps the focus on the moved row, so its success is only announced
  const [moved, setMoved] = useState<FormState>(IDLE_STATE)
  const pendingFocus = useRef<Move>(undefined)
  const listReference = useRef<HTMLOListElement>(null)

  // Reordering the rows moves the focused button out of the document and back, which drops the
  // focus, and the button itself leaves at either end of the list. Only a focus that dropped to the
  // body is taken back, so a message that took it meanwhile keeps it
  useEffect(() => {
    const move = pendingFocus.current
    pendingFocus.current = undefined
    if (!move) return
    if (document.activeElement && document.activeElement !== document.body) {
      return
    }
    const buttons = [
      ...(listReference.current?.querySelectorAll<HTMLElement>(
        `[data-question="${CSS.escape(move.questionId)}"]`
      ) ?? [])
    ]
    const target =
      buttons.find((button) => button.dataset.direction === move.direction) ??
      buttons[0]
    target?.focus()
  }, [questions])

  const handleMove = (move: Move) => (result: FormState) => {
    setMoved(result)
    pendingFocus.current = result.status === 'success' ? move : undefined
    if (result.status === 'error') setFeedback(result)
    else if (feedback.status === 'error') setFeedback(IDLE_STATE)
  }

  return (
    <>
      <FormMessage state={feedback} />
      <p aria-live="polite" className="sr-only">
        {moved.status === 'success' && (
          <span key={moved.id}>{moved.message}</span>
        )}
      </p>
      <Card>
        <CardHeader>
          <CardTitle>
            <h2 className="text-sm leading-relaxed">Perguntas</h2>
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-6">
          {questions.length === 0 ? (
            <Empty className="p-0 md:p-0">
              <EmptyHeader>
                <EmptyTitle className="text-sm leading-relaxed">
                  Nenhuma pergunta
                </EmptyTitle>
                <EmptyDescription className="text-xs leading-relaxed">
                  Crie as perguntas na ordem em que a turma vai respondê-las.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            // Tailwind's `list-style: none` makes Safari drop the list semantics
            <ol role="list" ref={listReference} className="flex flex-col gap-8">
              {questions.map((question, index) => {
                const label = `Pergunta ${index + 1}`
                const directions = (['up', 'down'] as const).filter(
                  (direction) =>
                    direction === 'up'
                      ? index > 0
                      : index < questions.length - 1
                )
                return (
                  <li
                    key={question.id}
                    className="flex flex-wrap items-center justify-between gap-4"
                  >
                    <div className="flex min-w-0 flex-1 basis-48 flex-col gap-3">
                      <h3 className="text-xs leading-relaxed wrap-anywhere whitespace-pre-line">
                        {index + 1}. {question.statement}
                      </h3>
                      <ul
                        role="list"
                        className="flex flex-col gap-2 text-xs leading-relaxed"
                      >
                        {question.options.map((option, optionIndex) => (
                          <li
                            // The options are unique within a question
                            key={option}
                            className={
                              optionIndex === question.correctOption
                                ? 'wrap-anywhere'
                                : 'wrap-anywhere text-muted-foreground'
                            }
                          >
                            {optionIndex === question.correctOption
                              ? `${option} (certa)`
                              : option}
                          </li>
                        ))}
                      </ul>
                    </div>
                    {/* The frame is drawn outside the buttons, so the row needs room for it */}
                    <div className="flex flex-wrap gap-6 p-1.5">
                      {directions.map((direction) => (
                        <ActionButton
                          pendingLabel={MOVE_PENDING_LABELS[direction]}
                          key={direction}
                          variant="outline"
                          data-question={question.id}
                          data-direction={direction}
                          action={() => moveAction(question.id, direction)}
                          onResult={handleMove({
                            questionId: question.id,
                            direction
                          })}
                        >
                          {MOVE_LABELS[direction]}
                          <span className="sr-only"> {label}</span>
                        </ActionButton>
                      ))}
                      <Link
                        href={`${questionsPath}/${question.id}/editar`}
                        className={linkButtonVariants({ variant: 'outline' })}
                      >
                        Editar
                        <span className="sr-only"> {label}</span>
                      </Link>
                      <ConfirmActionDialog
                        triggerLabel={
                          <>
                            Remover
                            <span className="sr-only"> {label}</span>
                          </>
                        }
                        title="Remover pergunta?"
                        description={`A ${label.toLowerCase()} sairá da batalha.`}
                        confirmLabel="Remover"
                        confirmPendingLabel="Removendo"
                        action={async () => {
                          const result = await removeAction(question.id)
                          // The question stays listed, so the message of an earlier removal would mislead
                          if (result.status === 'error') setFeedback(IDLE_STATE)
                          return result
                        }}
                        onSuccess={setFeedback}
                      />
                    </div>
                  </li>
                )
              })}
            </ol>
          )}
        </CardContent>
      </Card>
    </>
  )
}
