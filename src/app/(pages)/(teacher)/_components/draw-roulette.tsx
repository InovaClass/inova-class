'use client'

import { cn } from 'cn'
import { motion, useReducedMotion } from 'motion/react'
import { useEffect, useEffectEvent, useRef, useState } from 'react'

import {
  rouletteDelayAt,
  rouletteNames
} from '@/app/(pages)/(teacher)/roulette'

type DrawRouletteProps = {
  names: string[]
  result: string
  onDone: () => void
  className?: string
  resultClassName: string
}

// The last name stays on screen a moment before the result replaces the roulette
const LAST_NAME_HELD_FOR_IN_MS = 700

// Inside a `MotionConfig reducedMotion="user"`, which the caller provides
export const DrawRoulette = ({
  names,
  result,
  onDone,
  className,
  resultClassName
}: DrawRouletteProps) => {
  const reducedMotion = useReducedMotion()
  const [sequence] = useState(() =>
    rouletteNames(names, result, Math.floor(Math.random() * names.length))
  )
  const [step, setStep] = useState(0)
  const done = useEffectEvent(onDone)
  const roulette = useRef<HTMLDivElement>(null)
  const last = step === sequence.length - 1

  // The button that was pressed is gone, and the focus would drop to the body
  useEffect(() => {
    roulette.current?.focus()
  }, [])

  useEffect(() => {
    if (reducedMotion) return done()
    const timer = last
      ? setTimeout(done, LAST_NAME_HELD_FOR_IN_MS)
      : setTimeout(() => setStep(step + 1), rouletteDelayAt(step))
    return () => clearTimeout(timer)
  }, [reducedMotion, last, step])

  return (
    <div
      ref={roulette}
      tabIndex={-1}
      className="flex flex-col gap-4 outline-none"
    >
      <p className="text-xs leading-relaxed text-muted-foreground">
        Sorteando...
      </p>
      <motion.p
        key={step}
        aria-hidden="true"
        className={cn(
          'pixel-border w-fit px-2 py-1 text-sm leading-relaxed wrap-anywhere',
          className,
          last && resultClassName
        )}
        initial={last ? { scale: 0.8 } : { y: -8 }}
        animate={last ? { scale: [0.8, 1.1, 1] } : { y: 0 }}
        transition={{ duration: last ? 0.3 : 0.05 }}
      >
        {sequence[step]}
      </motion.p>
    </div>
  )
}
