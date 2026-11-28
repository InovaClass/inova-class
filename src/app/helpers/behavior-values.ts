import type { BehaviorValues } from '@/models/behavior/kind'

export const signed = (value: number) =>
  `${value > 0 ? '+' : '-'}${Math.abs(value)}`

export const describeBehaviorValues = ({ xp, hp, coins }: BehaviorValues) =>
  [
    xp !== 0 && `${signed(xp)} XP`,
    hp !== 0 && `${signed(hp)} HP`,
    coins !== 0 &&
      `${signed(coins)} ${Math.abs(coins) === 1 ? 'moeda' : 'moedas'}`
  ]
    .filter(Boolean)
    .join(', ')

// An event without values only changes the rules of the day
export const describeRandomEventValues = (values: BehaviorValues) =>
  describeBehaviorValues(values) || 'Sem pontos'
