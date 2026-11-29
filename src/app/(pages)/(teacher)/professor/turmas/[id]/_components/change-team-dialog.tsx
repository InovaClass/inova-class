'use client'

import { useState, useTransition } from 'react'

import { Button } from '@/app/components/ui/8bit/button'
import { DialogContent } from '@/app/components/ui/8bit/dialog'
import { FormMessage } from '@/app/components/ui/custom/form-message'
import {
  Dialog,
  DialogClose,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger
} from '@/app/components/ui/shadcn/dialog'
import type { FormState } from '@/entry/form-action'

type ChangeTeamDialogProps = {
  studentLabel: string
  currentTeam: { id: string; name: string } | undefined
  teams: { id: string; name: string }[]
  onChange: (teamId: string | null) => Promise<FormState>
}

const IDLE_STATE: FormState = { status: 'idle' }

export const ChangeTeamDialog = ({
  studentLabel,
  currentTeam,
  teams,
  onChange
}: ChangeTeamDialogProps) => {
  const [open, setOpen] = useState(false)
  const [state, setState] = useState<FormState>(IDLE_STATE)
  const [pending, startTransition] = useTransition()

  const handleOpenChange = (nextOpen: boolean) => {
    // The change can't be cancelled, so closing now would look like a cancel while it still goes through
    if (pending) return
    setOpen(nextOpen)
    setState(IDLE_STATE)
  }

  const change = (teamId: string | null) => {
    startTransition(async () => {
      const result = await onChange(teamId)
      if (result.status === 'success') setOpen(false)
      setState(result.status === 'success' ? IDLE_STATE : result)
    })
  }

  const options = [
    ...teams
      .filter(({ id }) => id !== currentTeam?.id)
      .map(({ id, name }) => ({ id, label: name })),
    ...(currentTeam ? [{ id: null, label: 'Sem equipe' }] : [])
  ]

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger render={<Button variant="outline" />}>
        Trocar equipe
        <span className="sr-only"> de {studentLabel}</span>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="text-sm leading-relaxed">
            Trocar equipe
          </DialogTitle>
          <DialogDescription className="text-xs leading-relaxed wrap-anywhere">
            {currentTeam
              ? `${studentLabel} está na equipe ${currentTeam.name}.`
              : `${studentLabel} ainda não está em uma equipe.`}{' '}
            O dano que já sofreu fica no histórico.
          </DialogDescription>
        </DialogHeader>
        <FormMessage state={state} />
        {/* Not every screen reader voices aria-disabled on the focused button */}
        <p role="status" className="sr-only">
          {pending ? 'Trocando equipe...' : ''}
        </p>
        {/* Tailwind's `list-style: none` makes Safari drop the list semantics */}
        <ul role="list" className="flex flex-col gap-4 p-1.5">
          {options.map(({ id, label }) => (
            <li key={id ?? 'none'}>
              <Button
                variant="outline"
                disabled={pending}
                focusableWhenDisabled
                onClick={() => change(id)}
                className="h-auto w-full wrap-anywhere whitespace-normal aria-disabled:pointer-events-none aria-disabled:opacity-50"
              >
                {label}
              </Button>
            </li>
          ))}
        </ul>
        <div className="p-1.5">
          <DialogClose render={<Button variant="ghost" />} disabled={pending}>
            Cancelar
          </DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  )
}
