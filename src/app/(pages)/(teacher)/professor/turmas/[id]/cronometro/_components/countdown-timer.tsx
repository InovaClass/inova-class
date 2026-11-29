'use client'

import { cn } from 'cn'
import {
  type FormEvent,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore
} from 'react'

import {
  describeRemaining,
  formatRemaining,
  minutesToMs,
  parseMinutes,
  TIMER_MAX_MINUTES,
  TIMER_PRESETS_IN_MINUTES
} from '@/app/(pages)/(teacher)/professor/turmas/[id]/cronometro/countdown'
import { Button } from '@/app/components/ui/8bit/button'
import { Card, CardHeader } from '@/app/components/ui/8bit/card'
import { Input } from '@/app/components/ui/8bit/input'
import { FieldFrame } from '@/app/components/ui/custom/form-field'
import { CardContent, CardTitle } from '@/app/components/ui/shadcn/card'
import { useGameSound } from '@/app/hooks/use-game-sound'

type TimerState =
  | { status: 'idle' | 'paused'; durationMs: number; remainingMs: number }
  | { status: 'running'; durationMs: number; endsAt: number }
  | { status: 'ended'; durationMs: number }

const DEFAULT_DURATION_MS = minutesToMs(5)

// Often enough that the seconds never skip one on screen
const TICK_IN_MS = 200

const BODY_TEXT_CLASSES = 'text-xs leading-relaxed wrap-anywhere'

const START_LABELS = {
  idle: 'Iniciar',
  running: 'Pausar',
  paused: 'Continuar',
  ended: 'Iniciar de novo'
} as const

const remainingOf = (timer: TimerState, now: number) => {
  if (timer.status === 'ended') return 0
  // The end time rather than a sum of ticks, since a background tab slows the timers down
  if (timer.status === 'running') return timer.endsAt - now
  return timer.remainingMs
}

const subscribeToFullscreen = (onChange: () => void) => {
  document.addEventListener('fullscreenchange', onChange)
  return () => document.removeEventListener('fullscreenchange', onChange)
}

// fullscreenEnabled never changes on a page
const unsubscribeFromNothing = () => {}

const subscribeToNothing = () => unsubscribeFromNothing

const unavailableOnServer = () => false

const isFullscreenEnabled = () => document.fullscreenEnabled

// A browser without the unprefixed API has no fullscreenElement at all, not null
const isFullscreen = () => Boolean(document.fullscreenElement)

export const CountdownTimer = () => {
  const [timer, setTimer] = useState<TimerState>({
    status: 'idle',
    durationMs: DEFAULT_DURATION_MS,
    remainingMs: DEFAULT_DURATION_MS
  })
  const [now, setNow] = useState(0)
  const [endedCount, setEndedCount] = useState(0)
  const [customMinutes, setCustomMinutes] = useState('')
  const [customError, setCustomError] = useState<string>()
  const frame = useRef<HTMLDivElement>(null)
  const customInput = useRef<HTMLInputElement>(null)
  // Safari on the iPhone has no Fullscreen API for elements, so the button is left out there
  const canGoFullscreen = useSyncExternalStore(
    subscribeToNothing,
    isFullscreenEnabled,
    unavailableOnServer
  )
  const fullscreen = useSyncExternalStore(
    subscribeToFullscreen,
    isFullscreen,
    unavailableOnServer
  )
  useGameSound(timer.status === 'ended' ? 'timer-end' : undefined, endedCount)

  const remainingMs = remainingOf(timer, now)

  useEffect(() => {
    if (timer.status !== 'running') return
    const interval = setInterval(() => setNow(Date.now()), TICK_IN_MS)
    // A timer of its own for the end, since Chrome wakes the repeating ones of a tab hidden for
    // over 5 minutes only once a minute
    const end = setTimeout(() => {
      setEndedCount((count) => count + 1)
      setTimer({ status: 'ended', durationMs: timer.durationMs })
    }, timer.endsAt - Date.now())
    return () => {
      clearInterval(interval)
      clearTimeout(end)
    }
  }, [timer])

  const setDuration = (durationMs: number) =>
    setTimer({ status: 'idle', durationMs, remainingMs: durationMs })

  const toggleRunning = () => {
    if (timer.status === 'running') {
      return setTimer({
        status: 'paused',
        durationMs: timer.durationMs,
        remainingMs: timer.endsAt - Date.now()
      })
    }
    const current = Date.now()
    const startingMs =
      timer.status === 'ended' ? timer.durationMs : timer.remainingMs
    setNow(current)
    setTimer({
      status: 'running',
      durationMs: timer.durationMs,
      endsAt: current + startingMs
    })
  }

  const setCustomDuration = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const minutes = parseMinutes(customMinutes)
    if (minutes === undefined) {
      setCustomError(
        `Informe um número inteiro de minutos, de 1 a ${TIMER_MAX_MINUTES}.`
      )
      // Reads the error out, as the forms do after a failed submit
      return customInput.current?.focus()
    }
    setCustomError(undefined)
    setDuration(minutesToMs(minutes))
  }

  const toggleFullscreen = () => {
    if (fullscreen) return void document.exitFullscreen()
    void frame.current?.requestFullscreen()
  }

  const running = timer.status === 'running'
  const ended = timer.status === 'ended'

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2 className="text-sm leading-relaxed">Contagem regressiva</h2>
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-8">
        <div
          ref={frame}
          className={cn(
            'flex flex-col gap-8 bg-background',
            fullscreen && 'items-center justify-center p-8'
          )}
        >
          <p
            role="timer"
            aria-label={describeRemaining(remainingMs)}
            className={cn(
              'leading-none tabular-nums',
              fullscreen
                ? 'text-[min(18vw,40vh)]'
                : 'text-4xl sm:text-6xl lg:text-7xl',
              ended && 'text-hp'
            )}
          >
            {formatRemaining(remainingMs)}
          </p>
          {/* Stays mounted, so the end is announced */}
          <p
            aria-live="assertive"
            className={cn(
              fullscreen ? 'text-base sm:text-2xl' : 'text-sm leading-relaxed',
              !ended && 'sr-only'
            )}
          >
            {ended && 'Tempo esgotado!'}
          </p>
          {/* The frame is drawn outside the buttons, so the row needs room for it */}
          <div className="flex flex-wrap gap-6 p-1.5">
            <Button onClick={toggleRunning}>
              {START_LABELS[timer.status]}
            </Button>
            <Button
              variant="outline"
              onClick={() => setDuration(timer.durationMs)}
            >
              Reiniciar
            </Button>
            {canGoFullscreen && (
              <Button variant="outline" onClick={toggleFullscreen}>
                {fullscreen ? 'Sair da tela cheia' : 'Tela cheia'}
              </Button>
            )}
          </div>
        </div>
        {!running && (
          <div className="flex flex-col gap-6">
            <section
              aria-labelledby="timer-presets"
              className="flex flex-col gap-4"
            >
              <h3 id="timer-presets" className="text-xs leading-relaxed">
                Duração
              </h3>
              <div className="flex flex-wrap gap-6 p-1.5">
                {TIMER_PRESETS_IN_MINUTES.map((minutes) => (
                  <Button
                    key={minutes}
                    variant="outline"
                    className="aria-pressed:bg-muted aria-pressed:text-foreground"
                    aria-pressed={timer.durationMs === minutesToMs(minutes)}
                    onClick={() => setDuration(minutesToMs(minutes))}
                  >
                    {minutes} min
                  </Button>
                ))}
              </div>
            </section>
            <form
              onSubmit={setCustomDuration}
              noValidate
              className="flex flex-col gap-4"
            >
              <FieldFrame label="Outro tempo, em minutos" error={customError}>
                {(controlProps) => (
                  <Input
                    className="m-1.5 w-auto max-w-40"
                    ref={customInput}
                    inputMode="numeric"
                    autoComplete="off"
                    value={customMinutes}
                    onChange={(event) => {
                      setCustomMinutes(event.target.value)
                      setCustomError(undefined)
                    }}
                    {...controlProps}
                  />
                )}
              </FieldFrame>
              <div className="p-1.5">
                <Button type="submit" variant="outline">
                  Definir
                </Button>
              </div>
            </form>
          </div>
        )}
        <p className={`${BODY_TEXT_CLASSES} text-muted-foreground`}>
          Ao fim do tempo, o cronômetro toca um aviso, se o som estiver ligado.
        </p>
      </CardContent>
    </Card>
  )
}
