import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { linkButtonVariants } from '@/app/components/ui/8bit/button'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle
} from '@/app/components/ui/8bit/empty'
import { ToastProvider } from '@/app/components/ui/8bit/toast'
import { requireRole } from '@/entry/session'
import { classModel } from '@/models/class/model'
import { randomEventModel } from '@/models/random-event/model'

import { drawRandomEvent, undoRandomEvent } from './_components/action'
import { RandomEventDrawPanel } from './_components/random-event-draw-panel'

export const metadata: Metadata = { title: 'Evento do dia' }

const RandomEventDrawPage = async ({
  params
}: PageProps<'/professor/turmas/[id]/eventos/sorteio'>) => {
  const { id: classId } = await params
  const { user } = await requireRole('teacher')
  const schoolClass = await classModel.findOwned(user.id, classId)
  if (!schoolClass) notFound()
  const randomEvents = await randomEventModel.list(user.id, classId)

  return (
    <>
      <Link
        href={`/professor/turmas/${classId}`}
        className="w-fit text-xs underline underline-offset-4"
      >
        Voltar à turma
      </Link>
      <header className="flex flex-wrap items-start justify-between gap-6">
        <div className="flex min-w-0 flex-1 basis-64 flex-col gap-2">
          <h1 className="text-sm leading-relaxed">Evento do dia</h1>
          <p className="text-xs leading-relaxed wrap-anywhere text-muted-foreground">
            {schoolClass.name}
          </p>
        </div>
        <Link
          href={`/professor/turmas/${classId}/eventos`}
          className="w-fit text-xs underline underline-offset-4"
        >
          Gerenciar eventos
        </Link>
      </header>
      {randomEvents.length === 0 ? (
        <Empty className="p-0 md:p-0">
          <EmptyHeader>
            <EmptyTitle className="text-sm leading-relaxed">
              Nenhum evento
            </EmptyTitle>
            <EmptyDescription className="text-xs leading-relaxed">
              Cadastre os eventos da turma para sortear um no começo da aula.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent className="p-1.5">
            <Link
              href={`/professor/turmas/${classId}/eventos/novo`}
              className={linkButtonVariants({ variant: 'outline' })}
            >
              Cadastrar evento
            </Link>
          </EmptyContent>
        </Empty>
      ) : (
        <ToastProvider>
          <RandomEventDrawPanel
            randomEventNames={randomEvents.map(({ name }) => name)}
            drawAction={drawRandomEvent.bind(null, classId)}
            undoAction={undoRandomEvent.bind(null, classId)}
          />
        </ToastProvider>
      )}
    </>
  )
}

export default RandomEventDrawPage
