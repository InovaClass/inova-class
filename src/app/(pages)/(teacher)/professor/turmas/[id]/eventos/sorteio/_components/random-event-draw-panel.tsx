'use client'

import { cn } from 'cn'
import { MotionConfig } from 'motion/react'
import { useActionState, useEffect, useRef, useState } from 'react'

import { DrawRoulette } from '@/app/(pages)/(teacher)/_components/draw-roulette'
import { Card, CardHeader } from '@/app/components/ui/8bit/card'
import { useToast } from '@/app/components/ui/8bit/toast'
import { FormMessage } from '@/app/components/ui/custom/form-message'
import { SubmitButton } from '@/app/components/ui/custom/submit-button'
import { CardContent, CardTitle } from '@/app/components/ui/shadcn/card'
import { describeRandomEventValues } from '@/app/helpers/behavior-values'
import { useGameSound } from '@/app/hooks/use-game-sound'
import type { FormState } from '@/entry/form-action'

import type { DrawnRandomEvent, DrawRandomEventState } from './action'

type RandomEventDrawPanelProps = {
  randomEventNames: string[]
  drawAction: () => Promise<DrawRandomEventState>
  undoAction: (batchId: string) => Promise<FormState>
}

const IDLE_STATE: DrawRandomEventState = { state: { status: 'idle' } }

// A long time for a toast, but the teacher is usually looking at the class, not at the screen
const UNDO_TIMEOUT_IN_MS = 15_000

const BODY_TEXT_CLASSES = 'text-xs leading-relaxed wrap-anywhere'

// Large enough to read from the back of the room on a projector
// Press Start 2P is 1em wide per glyph, so a phone fits a dozen of them: a long word is hyphenated
// rather than split anywhere
const PROJECTOR_TEXT_CLASSES =
  'text-base leading-relaxed wrap-break-word hyphens-auto sm:text-2xl lg:text-4xl'

const appliedTo = (
  { xp, hp, coins, studentCount }: DrawnRandomEvent,
  undone: boolean
) => {
  if (undone) return 'Desfeito: os pontos voltaram.'
  if (xp === 0 && hp === 0 && coins === 0) return 'Só muda as regras do dia.'
  if (studentCount === 0)
    return 'A turma não tem alunos para receber os pontos.'
  return studentCount === 1
    ? 'Aplicado ao aluno da turma.'
    : `Aplicado aos ${studentCount} alunos da turma.`
}

const DrawResult = ({
  drawn,
  id,
  undone
}: {
  drawn: DrawnRandomEvent
  id: string
  undone: boolean
}) => {
  const result = useRef<HTMLDivElement>(null)
  useGameSound('draw', id)

  // The button that was pressed is gone, and the focus would drop to the body
  useEffect(() => {
    result.current?.focus()
  }, [])

  return (
    <div
      ref={result}
      tabIndex={-1}
      className="flex flex-col gap-6 outline-none"
    >
      <p className={`${BODY_TEXT_CLASSES} text-muted-foreground`}>
        Evento do dia
      </p>
      <p className={PROJECTOR_TEXT_CLASSES}>{drawn.name}</p>
      {drawn.description && (
        <p className="text-sm leading-relaxed wrap-anywhere sm:text-base lg:text-lg">
          {drawn.description}
        </p>
      )}
      <p className="text-sm leading-relaxed sm:text-base">
        {describeRandomEventValues(drawn)}
      </p>
      <p className={`${BODY_TEXT_CLASSES} text-muted-foreground`}>
        {appliedTo(drawn, undone)}
      </p>
    </div>
  )
}

export const RandomEventDrawPanel = ({
  randomEventNames,
  drawAction,
  undoAction
}: RandomEventDrawPanelProps) => {
  const [{ state, drawn }, dispatch, pending] = useActionState(
    drawAction,
    IDLE_STATE
  )
  const [revealedId, setRevealedId] = useState<string>()
  const [undoneBatchId, setUndoneBatchId] = useState<string>()
  const toast = useToast()
  const drawId = state.status === 'success' ? state.id : undefined
  const revealed = drawn !== undefined && drawId === revealedId
  const rolling = drawn !== undefined && drawId !== undefined && !revealed

  const undo = async (batchId: string) => {
    const result = await undoAction(batchId)
    // The result stays on the projector, so it says the points went back instead of a toast
    if (result.status === 'success') {
      setUndoneBatchId(batchId)
    } else if (result.status === 'error') {
      toast.add({
        title: result.message ?? 'Não foi possível desfazer.',
        description: result.action
      })
    }
  }

  // After the roulette, so the toast doesn't give the result away
  const reveal = (id: string, { batchId }: DrawnRandomEvent) => {
    setRevealedId(id)
    if (!batchId) return
    const toastId = toast.add({
      // The result already says how many students got the points
      title: 'Pontos aplicados.',
      // The toast sits at the end of the document, and F6 is Base UI's shortcut to it: F6 focuses
      // the region, the first Tab the toast and the second its action. Hidden on every screen, since
      // this one is projected for the class
      description: (
        <span className="sr-only">
          F6 e depois Tab duas vezes levam ao botão Desfazer.
        </span>
      ),
      timeout: UNDO_TIMEOUT_IN_MS,
      actionProps: {
        children: 'Desfazer',
        onClick: () => {
          toast.close(toastId)
          void undo(batchId)
        }
      }
    })
  }

  return (
    <MotionConfig reducedMotion="user">
      <Card>
        <CardHeader>
          <CardTitle>
            <h2 className="text-sm leading-relaxed">Sorteio</h2>
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-8">
          {/* Stays mounted so the result is announced whole, since the focus may only read its first
          line */}
          <div
            aria-live="polite"
            aria-atomic="true"
            className={cn(!revealed && 'sr-only')}
          >
            {revealed && (
              <DrawResult
                drawn={drawn}
                id={revealedId!}
                undone={
                  drawn.batchId !== undefined && drawn.batchId === undoneBatchId
                }
              />
            )}
          </div>
          {rolling && (
            <DrawRoulette
              key={drawId}
              names={randomEventNames}
              result={drawn.name}
              onDone={() => reveal(drawId, drawn)}
              className={PROJECTOR_TEXT_CLASSES}
              resultClassName="bg-xp text-neutral-950"
            />
          )}
          {!rolling && (
            <form action={dispatch} className="flex flex-col gap-6">
              {!revealed && (
                <p className={BODY_TEXT_CLASSES}>
                  O sorteio escolhe um evento da lista da turma. Os pontos do
                  evento valem para todos os alunos, e você pode desfazer logo
                  depois.
                </p>
              )}
              <FormMessage
                state={state.status === 'error' ? state : IDLE_STATE.state}
              />
              <div className="p-1.5">
                <SubmitButton pendingLabel="Sorteando" pending={pending}>
                  {revealed ? 'Sortear de novo' : 'Sortear evento'}
                </SubmitButton>
              </div>
            </form>
          )}
        </CardContent>
      </Card>
    </MotionConfig>
  )
}
