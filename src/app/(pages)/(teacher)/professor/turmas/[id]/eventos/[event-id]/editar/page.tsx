import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { RandomEventForm } from '@/app/(pages)/(teacher)/_components/random-event-form'
import { FormCard } from '@/app/components/ui/custom/form-card'
import { requireRole } from '@/entry/session'
import { randomEventModel } from '@/models/random-event/model'

import { updateRandomEvent } from './_components/action'

// Blank, as on the new event page, where a value that doesn't change is left out
const pointsOf = (value: number) => (value === 0 ? '' : value)

export const metadata: Metadata = { title: 'Editar evento' }

const EditRandomEventPage = async ({
  params
}: PageProps<'/professor/turmas/[id]/eventos/[event-id]/editar'>) => {
  const { id: classId, 'event-id': randomEventId } = await params
  const { user } = await requireRole('teacher')
  const randomEvent = await randomEventModel.findOwned(
    user.id,
    classId,
    randomEventId
  )
  if (!randomEvent) notFound()
  const { name, description, xp, hp, coins } = randomEvent

  return (
    <div className="mx-auto w-full max-w-md">
      <FormCard
        title="Editar evento"
        description="A mudança vale daqui em diante. Os pontos já dados ficam como estão."
        footer={
          <Link
            href={`/professor/turmas/${classId}/eventos`}
            className="underline underline-offset-4"
          >
            Voltar aos eventos
          </Link>
        }
      >
        <RandomEventForm
          defaultValues={{
            name,
            description: description ?? '',
            xp: pointsOf(xp),
            hp: pointsOf(hp),
            coins: pointsOf(coins)
          }}
          action={updateRandomEvent.bind(null, classId, randomEventId)}
          submitLabel="Salvar"
          submitPendingLabel="Salvando"
        />
      </FormCard>
    </div>
  )
}

export default EditRandomEventPage
