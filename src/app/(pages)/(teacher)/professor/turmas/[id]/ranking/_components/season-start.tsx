'use client'

import { useState } from 'react'

import { ConfirmActionDialog } from '@/app/components/ui/custom/confirm-action-dialog'
import { FormMessage } from '@/app/components/ui/custom/form-message'
import type { FormState } from '@/entry/form-action'

type SeasonStartProps = {
  seasonNumber: number
  startAction: () => Promise<FormState>
}

const IDLE_STATE: FormState = { status: 'idle' }

export const SeasonStart = ({
  seasonNumber,
  startAction
}: SeasonStartProps) => {
  // The dialog closes on success, so the message shows here and takes the focus the trigger had
  const [feedback, setFeedback] = useState<FormState>(IDLE_STATE)

  return (
    <div className="flex flex-col gap-4">
      <FormMessage state={feedback} />
      {/* The frame is drawn outside the button, so it needs room for it */}
      <div className="w-fit p-1.5">
        <ConfirmActionDialog
          triggerLabel="Iniciar nova temporada"
          title={`Iniciar a temporada ${seasonNumber + 1}?`}
          description={`A temporada ${seasonNumber} termina e o ranking dela fica salvo em Temporadas anteriores. O ranking da nova temporada começa do zero; o nível, o XP e as moedas dos alunos não mudam.`}
          confirmLabel="Iniciar temporada"
          confirmPendingLabel="Iniciando"
          confirmVariant="default"
          action={startAction}
          onSuccess={setFeedback}
        />
      </div>
    </div>
  )
}
