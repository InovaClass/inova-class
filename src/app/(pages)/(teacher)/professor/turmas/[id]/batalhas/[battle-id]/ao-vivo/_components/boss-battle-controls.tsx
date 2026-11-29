'use client'

import { useState } from 'react'

import { ActionButton } from '@/app/components/ui/custom/action-button'
import { ConfirmActionDialog } from '@/app/components/ui/custom/confirm-action-dialog'
import { FormMessage } from '@/app/components/ui/custom/form-message'
import type { FormState } from '@/entry/form-action'

const IDLE_STATE: FormState = { status: 'idle' }

// A success changes the page, which the page's announcer reads out, so only an error shows here
const useFeedback = () => {
  const [result, setResult] = useState<FormState>(IDLE_STATE)
  return {
    setResult,
    message: (
      <FormMessage state={result.status === 'error' ? result : IDLE_STATE} />
    )
  }
}

export const StartBossBattleButton = ({
  label,
  action
}: {
  label: string
  action: () => Promise<FormState>
}) => {
  const { setResult, message } = useFeedback()

  return (
    <div className="flex flex-col gap-6">
      {message}
      <div className="p-1.5">
        <ActionButton
          pendingLabel="Iniciando"
          action={action}
          onResult={setResult}
        >
          {label}
        </ActionButton>
      </div>
    </div>
  )
}

type BossBattleControlsProps = {
  revealed: boolean
  revealAction: () => Promise<FormState>
  nextAction: () => Promise<FormState>
  endAction: () => Promise<FormState>
}

export const BossBattleControls = ({
  revealed,
  revealAction,
  nextAction,
  endAction
}: BossBattleControlsProps) => {
  const { setResult, message } = useFeedback()

  return (
    <div className="flex flex-col gap-6">
      {message}
      {/* The frame is drawn outside the buttons, so they need room for it */}
      <div className="flex flex-wrap gap-6 p-1.5">
        {/* One button whose label changes, so the focus stays on it after the reveal */}
        <ActionButton
          pendingLabel={revealed ? 'Avançando' : 'Revelando'}
          action={revealed ? nextAction : revealAction}
          onResult={setResult}
        >
          {revealed ? 'Próxima pergunta' : 'Revelar resposta'}
        </ActionButton>
        <ConfirmActionDialog
          triggerLabel="Encerrar batalha"
          title="Encerrar batalha?"
          description={
            revealed
              ? 'A batalha termina sem recompensa para a turma.'
              : 'A batalha termina sem recompensa para a turma, e as respostas desta pergunta não tiram HP de ninguém.'
          }
          confirmLabel="Encerrar"
          confirmPendingLabel="Encerrando"
          action={endAction}
          onSuccess={setResult}
        />
      </div>
    </div>
  )
}
