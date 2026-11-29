import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { linkButtonVariants } from '@/app/components/ui/8bit/button'
import { requireRole } from '@/entry/session'
import { bossBattleModel } from '@/models/boss-battle/model'
import { classModel } from '@/models/class/model'

import { removeBossBattle } from './_components/action'
import { BossBattleList } from './_components/boss-battle-list'

export const metadata: Metadata = { title: 'Batalhas' }

const BossBattlesPage = async ({
  params
}: PageProps<'/professor/turmas/[id]/batalhas'>) => {
  const { id: classId } = await params
  const { user } = await requireRole('teacher')
  const schoolClass = await classModel.findOwned(user.id, classId)
  if (!schoolClass) notFound()
  const battles = await bossBattleModel.list(user.id, classId)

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
          <h1 className="text-sm leading-relaxed">Batalhas</h1>
          <p className="text-xs leading-relaxed wrap-anywhere text-muted-foreground">
            {schoolClass.name}
          </p>
        </div>
        {/* The frame is drawn outside the link, so it needs room for it */}
        <div className="p-1.5">
          <Link
            href={`/professor/turmas/${classId}/batalhas/nova`}
            className={linkButtonVariants({ variant: 'outline' })}
          >
            Nova batalha
          </Link>
        </div>
      </header>
      <BossBattleList
        classId={classId}
        battles={battles}
        removeAction={removeBossBattle.bind(null, classId)}
      />
    </>
  )
}

export default BossBattlesPage
