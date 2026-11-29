'use client'

import { cn } from 'cn'
import { MotionConfig } from 'motion/react'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'

import { DrawRoulette } from '@/app/(pages)/(teacher)/_components/draw-roulette'
import {
  pickedIdsAfter,
  type PickedStudent,
  pickStudent
} from '@/app/(pages)/(teacher)/professor/turmas/[id]/alunos/sorteio/pick-student'
import {
  defaultPickerSession,
  parsePickerSession,
  readPickerSession,
  subscribeToPickerSession,
  writePickerSession
} from '@/app/(pages)/(teacher)/professor/turmas/[id]/alunos/sorteio/picker-session'
import { Button } from '@/app/components/ui/8bit/button'
import { Card, CardHeader } from '@/app/components/ui/8bit/card'
import { Checkbox } from '@/app/components/ui/8bit/checkbox'
import { Label } from '@/app/components/ui/8bit/label'
import { CardContent, CardTitle } from '@/app/components/ui/shadcn/card'
import { useGameSound } from '@/app/hooks/use-game-sound'

type Student = { id: string; name: string }

type StudentPickerProps = {
  classId: string
  students: Student[]
}

type Pick = PickedStudent<Student> & { id: number }

const BODY_TEXT_CLASSES = 'text-xs leading-relaxed wrap-anywhere'

// Large enough to read from the back of the room on a projector, as the event of the day
const PROJECTOR_TEXT_CLASSES =
  'text-base leading-relaxed wrap-break-word hyphens-auto sm:text-2xl lg:text-4xl'

const PickResult = ({ pick }: { pick: Pick }) => {
  const result = useRef<HTMLDivElement>(null)
  useGameSound('draw', pick.id)

  // The button that was pressed is gone, and the focus would drop to the body
  useEffect(() => {
    result.current?.focus()
  }, [])

  return (
    <div
      ref={result}
      tabIndex={-1}
      className="flex flex-col gap-6 outline-none"
    >
      <p className={`${BODY_TEXT_CLASSES} text-muted-foreground`}>
        Aluno sorteado
      </p>
      <p className={PROJECTOR_TEXT_CLASSES}>{pick.student.name}</p>
      {pick.newRound && (
        <p className={`${BODY_TEXT_CLASSES} text-muted-foreground`}>
          Todos já tinham sido sorteados, então começou uma nova rodada.
        </p>
      )}
    </div>
  )
}

export const StudentPicker = ({ classId, students }: StudentPickerProps) => {
  const session = parsePickerSession(
    useSyncExternalStore(
      subscribeToPickerSession,
      () => readPickerSession(classId),
      defaultPickerSession
    )
  )
  const [pick, setPick] = useState<Pick>()
  const [revealedId, setRevealedId] = useState<number>()
  const drawButton = useRef<HTMLButtonElement>(null)
  const revealed = pick !== undefined && pick.id === revealedId
  const rolling = pick !== undefined && !revealed
  const pickedNames = session.pickedIds.flatMap((id) => {
    const student = students.find((candidate) => candidate.id === id)
    return student ? [student.name] : []
  })

  const draw = () => {
    const picked = pickStudent(
      students,
      new Set(session.skipPicked ? session.pickedIds : [])
    )
    if (!picked) return
    // Without the option every student is a candidate, so it's never a new round
    const newRound = session.skipPicked && picked.newRound
    setPick({ ...picked, newRound, id: (pick?.id ?? 0) + 1 })
    writePickerSession(classId, {
      ...session,
      pickedIds: pickedIdsAfter(session.pickedIds, { ...picked, newRound })
    })
  }

  const restart = () => {
    writePickerSession(classId, { ...session, pickedIds: [] })
    // The button that was pressed leaves with the list, and the focus would drop to the body
    drawButton.current?.focus()
  }

  return (
    <MotionConfig reducedMotion="user">
      <Card>
        <CardHeader>
          <CardTitle>
            <h2 className="text-sm leading-relaxed">Sorteio</h2>
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-8">
          {/* Stays mounted so the result is announced whole, since the focus may only read its first
          line */}
          <div
            aria-live="polite"
            aria-atomic="true"
            className={cn(!revealed && 'sr-only')}
          >
            {revealed && <PickResult pick={pick} />}
          </div>
          {rolling && (
            <DrawRoulette
              key={pick.id}
              names={students.map(({ name }) => name)}
              result={pick.student.name}
              onDone={() => setRevealedId(pick.id)}
              className={PROJECTOR_TEXT_CLASSES}
              resultClassName="bg-xp text-neutral-950"
            />
          )}
          {/* Hidden while the roulette rolls, since the list of picked students would give the result
          away */}
          {!rolling && (
            <div className="flex flex-col gap-6">
              {!revealed && (
                <p className={BODY_TEXT_CLASSES}>
                  O sorteio escolhe um aluno da turma. A lista dos já sorteados
                  fica guardada nesta aba até você fechá-la.
                </p>
              )}
              <Label className="items-start gap-4 text-xs leading-relaxed font-normal">
                <Checkbox
                  // The margin makes room for the pixel frame, drawn 1.5 spacing units outside it
                  className="m-1.5"
                  checked={session.skipPicked}
                  onCheckedChange={(checked) =>
                    writePickerSession(classId, {
                      ...session,
                      skipPicked: checked
                    })
                  }
                />
                <span>Não repetir alunos já sorteados</span>
              </Label>
              <div className="p-1.5">
                <Button ref={drawButton} onClick={draw}>
                  {revealed ? 'Sortear de novo' : 'Sortear aluno'}
                </Button>
              </div>
              {pickedNames.length > 0 && (
                <section
                  aria-labelledby="picked-students"
                  className="flex flex-col gap-4"
                >
                  <h3 id="picked-students" className="text-xs leading-relaxed">
                    Já sorteados ({pickedNames.length} de {students.length})
                  </h3>
                  <ol className="flex list-inside list-decimal flex-col gap-2">
                    {pickedNames.map((name, index) => (
                      <li key={index} className={BODY_TEXT_CLASSES}>
                        {name}
                      </li>
                    ))}
                  </ol>
                  <div className="p-1.5">
                    <Button variant="outline" onClick={restart}>
                      Recomeçar
                    </Button>
                  </div>
                </section>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </MotionConfig>
  )
}
