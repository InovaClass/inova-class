import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { StudentStats } from '@/app/(pages)/(student)/_components/student-stats'
import { BossBattleAnnouncer } from '@/app/components/blocks/class/boss-battle-announcer'
import { BossStage } from '@/app/components/blocks/class/boss-stage'
import { ClassEventsRefresh } from '@/app/components/blocks/class/class-events-refresh'
import { Card, CardHeader } from '@/app/components/ui/8bit/card'
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle
} from '@/app/components/ui/8bit/empty'
import { CardContent, CardTitle } from '@/app/components/ui/shadcn/card'
import { optionLetter, outcomeTitle } from '@/app/helpers/boss-battle'
import { requireRole } from '@/entry/session'
import { BOSS_WRONG_ANSWER_DAMAGE } from '@/models/boss-battle-session/constants'
import { bossBattleSessionModel } from '@/models/boss-battle-session/model'
import { enrollmentModel } from '@/models/enrollment/model'

import { answerBossQuestion } from './_components/action'
import { BossAnswerForm } from './_components/boss-answer-form'

export const metadata: Metadata = { title: 'Batalha' }

type Session = NonNullable<
  NonNullable<
    Awaited<ReturnType<typeof bossBattleSessionModel.findForStudent>>
  >['session']
>

const resultOf = ({ answer, correctOption }: Session) => {
  if (answer === undefined) return 'Você não respondeu a esta pergunta.'
  return answer === correctOption
    ? 'Você acertou! O chefe perdeu 1 HP.'
    : `Você errou e perdeu ${BOSS_WRONG_ANSWER_DAMAGE} HP.`
}

type View = NonNullable<
  Awaited<ReturnType<typeof bossBattleSessionModel.findForStudent>>
>

const announcementOf = ({ session, ended }: View) => {
  if (session) {
    return session.revealed
      ? `${resultOf(session)} Aguarde a próxima pergunta.`
      : `Pergunta ${session.questionNumber} de ${session.questionCount}.`
  }
  return ended ? outcomeTitle(ended.status) : ''
}

const BossBattlePage = async ({
  params
}: PageProps<'/aluno/turmas/[id]/batalha'>) => {
  const { id: classId } = await params
  const { user } = await requireRole('student')
  const [view, enrollment] = await Promise.all([
    bossBattleSessionModel.findForStudent(user.id, classId),
    enrollmentModel.findOfStudent(user.id, classId)
  ])
  if (!view || !enrollment) notFound()
  const { session, ended } = view

  return (
    <>
      <ClassEventsRefresh
        classId={classId}
        events={['boss-battle', 'ledger']}
      />
      <BossBattleAnnouncer announcement={announcementOf(view)} />
      <Link
        href={`/aluno/turmas/${classId}`}
        className="w-fit text-xs underline underline-offset-4"
      >
        Voltar à turma
      </Link>
      <h1 className="text-sm leading-relaxed wrap-anywhere">
        {(session ?? ended)?.battleName ?? 'Batalha'}
      </h1>
      <StudentStats
        look={enrollment.look}
        progress={enrollment.progress}
        hp={enrollment.hp}
        coins={enrollment.coins}
      />
      {!session && !ended && (
        <Empty className="p-0 md:p-0">
          <EmptyHeader>
            <EmptyTitle className="text-sm leading-relaxed">
              Nenhuma batalha em andamento
            </EmptyTitle>
            <EmptyDescription className="text-xs leading-relaxed">
              Quando o professor iniciar uma batalha, as perguntas aparecem
              aqui.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      )}
      {ended && (
        <Card>
          <CardHeader>
            <CardTitle>
              <h2 className="text-sm leading-relaxed">
                {outcomeTitle(ended.status)}
              </h2>
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-8">
            <BossStage hpLeft={ended.hpLeft} bossHp={ended.bossHp} scale={3} />
            {ended.status === 'won' && (
              <p className="text-xs leading-relaxed">
                {ended.rewarded
                  ? 'Você respondeu e ganhou a recompensa da vitória.'
                  : 'Só quem respondeu ganhou a recompensa da vitória.'}
              </p>
            )}
          </CardContent>
        </Card>
      )}
      {session && (
        <Card>
          <CardHeader>
            <CardTitle>
              <h2 className="text-sm leading-relaxed">
                Pergunta {session.questionNumber} de {session.questionCount}
              </h2>
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-8">
            <BossStage
              hpLeft={session.hpLeft}
              bossHp={session.bossHp}
              scale={3}
            />
            <p className="text-sm leading-relaxed wrap-break-word hyphens-auto whitespace-pre-line">
              {session.question.statement}
            </p>
            {(session.answer !== undefined || session.revealed) && (
              // Tailwind's `list-style: none` makes Safari drop the list semantics
              <ol role="list" className="flex flex-col gap-3">
                {session.question.options.map((option, index) => (
                  <li
                    // The options are unique within a question
                    key={option}
                    className={
                      index === session.correctOption
                        ? 'pixel-border bg-xp p-3 text-xs leading-relaxed wrap-break-word text-neutral-950 [--pixel-border:var(--xp)]'
                        : 'pixel-border p-3 text-xs leading-relaxed wrap-break-word'
                    }
                  >
                    {optionLetter(index)}) {option}
                    {index === session.correctOption && ' (certa)'}
                    {index === session.answer && ' (sua resposta)'}
                  </li>
                ))}
              </ol>
            )}
            {session.revealed ? (
              <p className="text-xs leading-relaxed">
                {resultOf(session)} Aguarde a próxima pergunta.
              </p>
            ) : (
              <BossAnswerForm
                key={session.question.id}
                questionId={session.question.id}
                options={session.question.options}
                answered={session.answer !== undefined}
                action={answerBossQuestion.bind(null, classId)}
              />
            )}
          </CardContent>
        </Card>
      )}
    </>
  )
}

export default BossBattlePage
