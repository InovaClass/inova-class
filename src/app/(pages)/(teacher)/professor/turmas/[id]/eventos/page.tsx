import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { linkButtonVariants } from '@/app/components/ui/8bit/button'
import { requireRole } from '@/entry/session'
import { classModel } from '@/models/class/model'
import { randomEventModel } from '@/models/random-event/model'

import { removeRandomEvent } from './_components/action'
import { RandomEventList } from './_components/random-event-list'

export const metadata: Metadata = { title: 'Eventos do dia' }

const RandomEventsPage = async ({
  params
}: PageProps<'/professor/turmas/[id]/eventos'>) => {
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
          <h1 className="text-sm leading-relaxed">Eventos do dia</h1>
          <p className="text-xs leading-relaxed wrap-anywhere text-muted-foreground">
            {schoolClass.name}
          </p>
        </div>
        {/* The frame is drawn outside the links, so the row needs room for it */}
        <div className="flex flex-wrap gap-6 p-1.5">
          <Link
            href={`/professor/turmas/${classId}/eventos/novo`}
            className={linkButtonVariants({ variant: 'outline' })}
          >
            Novo evento
          </Link>
          <Link
            href={`/professor/turmas/${classId}/eventos/sorteio`}
            className={linkButtonVariants()}
          >
            Sortear evento do dia
          </Link>
        </div>
      </header>
      <RandomEventList
        classId={classId}
        randomEvents={randomEvents}
        removeAction={removeRandomEvent.bind(null, classId)}
      />
    </>
  )
}

export default RandomEventsPage
