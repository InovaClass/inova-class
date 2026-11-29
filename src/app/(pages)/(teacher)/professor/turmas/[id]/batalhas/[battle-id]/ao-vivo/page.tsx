import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { BossBattleAnnouncer } from '@/app/components/blocks/class/boss-battle-announcer'
import { BossStage } from '@/app/components/blocks/class/boss-stage'
import { ClassEventsRefresh } from '@/app/components/blocks/class/class-events-refresh'
import { linkButtonVariants } from '@/app/components/ui/8bit/button'
import { Card, CardHeader } from '@/app/components/ui/8bit/card'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle
} from '@/app/components/ui/8bit/empty'
import { CardContent, CardTitle } from '@/app/components/ui/shadcn/card'
import { describeBehaviorValues } from '@/app/helpers/behavior-values'
import { optionLetter, outcomeTitle } from '@/app/helpers/boss-battle'
import { requireRole } from '@/entry/session'
import { BOSS_WRONG_ANSWER_DAMAGE } from '@/models/boss-battle-session/constants'
import { bossBattleSessionModel } from '@/models/boss-battle-session/model'

import {
  endBossBattle,
  nextBossQuestion,
  revealBossAnswer,
  startBossBattle
} from './_components/action'
import {
  BossBattleControls,
  StartBossBattleButton
} from './_components/boss-battle-controls'

export const metadata: Metadata = { title: 'Batalha ao vivo' }

// Large enough to read from the back of the room on a projector, as on the draw pages
const PROJECTOR_TEXT_CLASSES =
  'text-base leading-relaxed wrap-break-word hyphens-auto whitespace-pre-line sm:text-xl lg:text-3xl'

const answeredCount = (answerCount: number, playerCount: number) =>
  playerCount === 1
    ? `${answerCount} de 1 aluno respondeu`
    : `${answerCount} de ${playerCount} alunos responderam`

const plural = (count: number, one: string, many: string) =>
  `${count} ${count === 1 ? one : many}`

type View = NonNullable<
  Awaited<ReturnType<typeof bossBattleSessionModel.findForTeacher>>
>

// Without the count of answers, which would be read out on every answer
const announcementOf = (view: View) => {
  if ('session' in view && view.session) {
    const { questionNumber, questionCount, result } = view.session
    return result
      ? `Resposta revelada: ${plural(result.rightCount, 'acerto', 'acertos')} e ${plural(result.wrongCount, 'erro', 'erros')}.`
      : `Pergunta ${questionNumber} de ${questionCount}.`
  }
  if ('ended' in view && view.ended) return outcomeTitle(view.ended.status)
  return ''
}

const LiveBossBattlePage = async ({
  params
}: PageProps<'/professor/turmas/[id]/batalhas/[battle-id]/ao-vivo'>) => {
  const { id: classId, 'battle-id': battleId } = await params
  const { user } = await requireRole('teacher')
  const view = await bossBattleSessionModel.findForTeacher(
    user.id,
    classId,
    battleId
  )
  if (!view) notFound()
  const { battle } = view
  const battlesPath = `/professor/turmas/${classId}/batalhas`
  const start = startBossBattle.bind(null, classId, battleId)
  const reward = describeBehaviorValues({ ...battle, hp: 0 })

  return (
    <>
      <ClassEventsRefresh classId={classId} events={['boss-battle']} />
      <BossBattleAnnouncer announcement={announcementOf(view)} />
      <Link
        href={`${battlesPath}/${battleId}`}
        className="w-fit text-xs underline underline-offset-4"
      >
        Voltar à batalha
      </Link>
      <header className="flex flex-col gap-2">
        <h1 className="text-sm leading-relaxed wrap-anywhere">{battle.name}</h1>
        <p className="text-xs leading-relaxed text-muted-foreground">
          Vitória: {reward} para cada aluno que responder. Erro: -
          {BOSS_WRONG_ANSWER_DAMAGE} HP.
        </p>
      </header>
      {'otherBattle' in view && view.otherBattle && (
        <Empty className="p-0 md:p-0">
          <EmptyHeader>
            <EmptyTitle className="text-sm leading-relaxed">
              Outra batalha em andamento
            </EmptyTitle>
            <EmptyDescription className="text-xs leading-relaxed wrap-anywhere">
              A turma está na batalha {view.otherBattle.name}. Encerre-a antes
              de iniciar esta.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent className="p-1.5">
            <Link
              href={`${battlesPath}/${view.otherBattle.id}/ao-vivo`}
              className={linkButtonVariants({ variant: 'outline' })}
            >
              Ir à batalha em andamento
            </Link>
          </EmptyContent>
        </Empty>
      )}
      {'ended' in view && (
        <Card>
          <CardHeader>
            <CardTitle>
              <h2 className="text-sm leading-relaxed">
                {view.ended
                  ? outcomeTitle(view.ended.status)
                  : 'Pronto para a batalha?'}
              </h2>
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-8">
            {view.ended ? (
              <>
                <BossStage
                  hpLeft={view.ended.hpLeft}
                  bossHp={view.ended.bossHp}
                  scale={4}
                />
                {view.ended.status === 'won' && (
                  <p className="text-xs leading-relaxed">
                    Cada aluno que respondeu ganhou {reward}.
                  </p>
                )}
              </>
            ) : (
              <p className="text-xs leading-relaxed">
                Os alunos entram pelo botão Entrar na batalha, na página da
                turma, e respondem no celular. Cada resposta certa tira 1 HP do
                chefe, e a turma vence se ele cair antes de acabarem as{' '}
                {plural(battle.questionCount, 'pergunta', 'perguntas')}.
              </p>
            )}
            {battle.questionCount > 0 ? (
              <StartBossBattleButton
                label={view.ended ? 'Iniciar de novo' : 'Iniciar batalha'}
                action={start}
              />
            ) : (
              <p className="text-xs leading-relaxed text-muted-foreground">
                Cadastre uma pergunta antes de iniciar a batalha.
              </p>
            )}
          </CardContent>
        </Card>
      )}
      {'session' in view && view.session && (
        <Card>
          <CardHeader>
            <CardTitle>
              <h2 className="text-sm leading-relaxed">
                Pergunta {view.session.questionNumber} de{' '}
                {view.session.questionCount}
              </h2>
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-8">
            <BossStage
              hpLeft={view.session.hpLeft}
              bossHp={view.session.bossHp}
              scale={4}
            />
            <p className={PROJECTOR_TEXT_CLASSES}>
              {view.session.question.statement}
            </p>
            {/* Tailwind's `list-style: none` makes Safari drop the list semantics */}
            <ol role="list" className="grid gap-4 sm:grid-cols-2">
              {view.session.question.options.map((option, index) => {
                const correct =
                  view.session.result &&
                  index === view.session.question.correctOption
                return (
                  <li
                    // The options are unique within a question
                    key={option}
                    className={
                      correct
                        ? 'pixel-border flex flex-col gap-2 bg-xp p-4 text-neutral-950 [--pixel-border:var(--xp)]'
                        : 'pixel-border flex flex-col gap-2 p-4'
                    }
                  >
                    <span className="text-sm leading-relaxed wrap-break-word hyphens-auto sm:text-base lg:text-xl">
                      {optionLetter(index)}) {option}
                    </span>
                    {view.session.result && (
                      <span className="text-xs leading-relaxed">
                        {correct && 'Certa: '}
                        {plural(
                          view.session.result.optionCounts[index]!,
                          'resposta',
                          'respostas'
                        )}
                      </span>
                    )}
                  </li>
                )
              })}
            </ol>
            <p className="text-xs leading-relaxed">
              {view.session.result
                ? `${plural(view.session.result.rightCount, 'acerto', 'acertos')} e ${plural(view.session.result.wrongCount, 'erro', 'erros')}.`
                : `${answeredCount(view.session.answerCount, view.session.playerCount)}.`}
            </p>
            <BossBattleControls
              revealed={view.session.revealed}
              revealAction={revealBossAnswer.bind(null, classId)}
              nextAction={nextBossQuestion.bind(null, classId)}
              endAction={endBossBattle.bind(null, classId)}
            />
          </CardContent>
        </Card>
      )}
    </>
  )
}

export default LiveBossBattlePage
