import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { requireRole } from '@/entry/session'
import { classModel } from '@/models/class/model'

import { CountdownTimer } from './_components/countdown-timer'

export const metadata: Metadata = { title: 'Cronômetro' }

const TimerPage = async ({
  params
}: PageProps<'/professor/turmas/[id]/cronometro'>) => {
  const { id: classId } = await params
  const { user } = await requireRole('teacher')
  const schoolClass = await classModel.findOwned(user.id, classId)
  if (!schoolClass) notFound()

  return (
    <>
      <Link
        href={`/professor/turmas/${classId}`}
        className="w-fit text-xs underline underline-offset-4"
      >
        Voltar à turma
      </Link>
      <header className="flex flex-col gap-2">
        <h1 className="text-sm leading-relaxed">Cronômetro</h1>
        <p className="text-xs leading-relaxed wrap-anywhere text-muted-foreground">
          {schoolClass.name}
        </p>
      </header>
      <CountdownTimer />
    </>
  )
}

export default TimerPage
