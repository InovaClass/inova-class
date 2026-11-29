'use client'

import { cn } from 'cn'
import { useState } from 'react'

import { HealthBar } from '@/app/components/ui/8bit/health-bar'
import { CharacterAvatar } from '@/app/components/ui/custom/character-avatar'
import { useGameSound } from '@/app/hooks/use-game-sound'
import { BOSS_LOOK } from '@/models/avatar/layers'

type BossStageProps = {
  hpLeft: number
  bossHp: number
  // Whole multiples only, as on CharacterAvatar
  scale: 2 | 3 | 4
  className?: string
}

// The boss takes the hit when its HP goes down on a refresh, as a student's avatar does (see Gameplay
// animations in AGENTS.md), and stays down once it has none left
export const BossStage = ({
  hpLeft,
  bossHp,
  scale,
  className
}: BossStageProps) => {
  const [hit, setHit] = useState({ hpLeft, count: 0 })
  const [endedCount, setEndedCount] = useState(0)
  if (hit.hpLeft !== hpLeft) {
    setHit({
      hpLeft,
      count: hpLeft < hit.hpLeft ? hit.count + 1 : hit.count
    })
  }
  const defeated = hpLeft === 0
  const hurting = defeated || hit.count > endedCount
  useGameSound(hit.count > 0 ? 'hurt' : undefined, hit.count)

  return (
    <div className={cn('flex flex-col items-center gap-4', className)}>
      <CharacterAvatar
        // A new hit plays the animation from its first frame
        key={hurting ? `hit-${hit.count}` : 'idle'}
        look={BOSS_LOOK}
        scale={scale}
        animation={hurting ? 'hurt' : 'idle'}
        onAnimationEnd={() => setEndedCount(hit.count)}
      />
      <div className="flex w-full max-w-sm flex-col gap-2">
        <HealthBar aria-label="HP do chefe" value={hpLeft} max={bossHp} />
        <p className="text-center text-xs leading-relaxed">
          {hpLeft}/{bossHp} HP
        </p>
      </div>
    </div>
  )
}
