import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { linkButtonVariants } from '@/app/components/ui/8bit/button'
import { requireRole } from '@/entry/session'
import { classModel } from '@/models/class/model'
import { TEAM_FALL_DAMAGE } from '@/models/team/constants'
import { teamModel } from '@/models/team/model'

import { removeTeam } from './_components/action'
import { TeamList } from './_components/team-list'

export const metadata: Metadata = { title: 'Equipes' }

const TeamsPage = async ({
  params
}: PageProps<'/professor/turmas/[id]/equipes'>) => {
  const { id: classId } = await params
  const { user } = await requireRole('teacher')
  const schoolClass = await classModel.findOwned(user.id, classId)
  if (!schoolClass) notFound()
  const teams = await teamModel.list(user.id, classId)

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
          <h1 className="text-sm leading-relaxed">Equipes</h1>
          <p className="text-xs leading-relaxed wrap-anywhere text-muted-foreground">
            {schoolClass.name}
          </p>
        </div>
        {/* The frame is drawn outside the link, so it needs room for it */}
        <div className="p-1.5">
          <Link
            href={`/professor/turmas/${classId}/equipes/nova`}
            className={linkButtonVariants({ variant: 'outline' })}
          >
            Nova equipe
          </Link>
        </div>
      </header>
      <p className="text-xs leading-relaxed">
        Quando um aluno fica sem HP, cada colega de equipe perde{' '}
        {TEAM_FALL_DAMAGE} HP. Os alunos entram nas equipes pela lista da turma,
        em &quot;Trocar equipe&quot;.
      </p>
      <TeamList
        classId={classId}
        teams={teams}
        removeAction={removeTeam.bind(null, classId)}
      />
    </>
  )
}

export default TeamsPage
