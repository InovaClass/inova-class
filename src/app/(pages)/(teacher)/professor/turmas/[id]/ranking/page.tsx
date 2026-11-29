import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { ClassEventsRefresh } from '@/app/components/blocks/class/class-events-refresh'
import { Leaderboard } from '@/app/components/blocks/class/leaderboard'
import { requireRole } from '@/entry/session'
import { classModel } from '@/models/class/model'
import { enrollmentModel } from '@/models/enrollment/model'
import { rankingSeasonModel } from '@/models/ranking-season/model'
import { teamModel } from '@/models/team/model'

import { setRankingVisible, startSeason } from './_components/action'
import { RankingVisibility } from './_components/ranking-visibility'
import { SeasonStart } from './_components/season-start'

export const metadata: Metadata = { title: 'Ranking' }

const dateFormat = new Intl.DateTimeFormat('pt-BR', {
  dateStyle: 'short',
  timeZone: 'America/Sao_Paulo'
})

const describeMembers = (count: number) =>
  count === 0 ? 'Sem alunos' : `${count} ${count === 1 ? 'aluno' : 'alunos'}`

const RankingPage = async ({
  params
}: PageProps<'/professor/turmas/[id]/ranking'>) => {
  const { id: classId } = await params
  const { user } = await requireRole('teacher')
  const schoolClass = await classModel.findOwned(user.id, classId)
  if (!schoolClass) notFound()
  const [season, ranking, teamRanking, endedSeasons] = await Promise.all([
    rankingSeasonModel.findCurrent(user.id, classId),
    enrollmentModel.listRanking(user.id, classId),
    teamModel.listRanking(user.id, classId),
    rankingSeasonModel.listEnded(user.id, classId)
  ])

  return (
    <>
      <ClassEventsRefresh classId={classId} events={['ledger']} />
      <Link
        href={`/professor/turmas/${classId}`}
        className="w-fit text-xs underline underline-offset-4"
      >
        Voltar à turma
      </Link>
      <header className="flex min-w-0 flex-col gap-2">
        <h1 className="text-sm leading-relaxed">Ranking</h1>
        <p className="text-xs leading-relaxed wrap-anywhere text-muted-foreground">
          {schoolClass.name}
        </p>
      </header>
      <RankingVisibility
        visible={schoolClass.rankingVisible}
        toggleAction={setRankingVisible.bind(
          null,
          classId,
          !schoolClass.rankingVisible
        )}
      />
      <section aria-labelledby="current-season" className="flex flex-col gap-6">
        <div className="flex flex-col gap-4">
          <h2 id="current-season" className="text-sm leading-relaxed">
            Temporada {season.number}
          </h2>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Desde {dateFormat.format(season.startedAt)}. O ranking conta só o XP
            ganho nesta temporada.
          </p>
          <SeasonStart
            seasonNumber={season.number}
            startAction={startSeason.bind(null, classId, season.number)}
          />
        </div>
        <Leaderboard
          title="Alunos por XP"
          headingLevel={3}
          players={ranking.map((student) => ({
            key: student.id,
            position: student.position,
            name: student.name,
            detail: student.detail,
            level: student.level,
            xp: student.xp,
            look: student.look
          }))}
        />
        {teamRanking.length > 0 && (
          <Leaderboard
            title="Equipes por XP"
            headingLevel={3}
            players={teamRanking.map((team) => ({
              key: team.id,
              position: team.position,
              name: team.name,
              detail: describeMembers(team.memberCount),
              xp: team.xp
            }))}
          />
        )}
      </section>
      {endedSeasons.length > 0 && (
        <section
          aria-labelledby="ended-seasons"
          className="flex flex-col gap-6"
        >
          <h2 id="ended-seasons" className="text-sm leading-relaxed">
            Temporadas anteriores
          </h2>
          {endedSeasons.map((ended) => (
            <Leaderboard
              key={ended.id}
              title={`Temporada ${ended.number}: ${dateFormat.format(ended.startedAt)} a ${dateFormat.format(ended.endedAt)}`}
              headingLevel={3}
              emptyTitle="Nenhum aluno nesta temporada"
              players={ended.standings.map((student) => ({
                key: student.enrollmentId,
                position: student.position,
                name: student.name,
                detail: student.detail,
                xp: student.xp
              }))}
            />
          ))}
        </section>
      )}
    </>
  )
}

export default RankingPage
