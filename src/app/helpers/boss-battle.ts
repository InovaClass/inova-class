import type { BossBattleSessionStatus } from '@/constants/game'

// The options are read aloud in class by their letter, the same on the projector and on the phones
export const optionLetter = (index: number) => String.fromCodePoint(65 + index)

// An active session has no outcome yet, so anything but a win is the boss's
export const outcomeTitle = (status: BossBattleSessionStatus) =>
  status === 'won'
    ? 'Vitória! O chefe foi derrotado.'
    : 'O chefe venceu desta vez.'
