import type { BossBattleSessionStatus } from '@/constants/game'

type Answer = { enrollmentId: string; option: number }

export const scoreAnswers = (answers: Answer[], correctOption: number) => ({
  right: answers
    .filter(({ option }) => option === correctOption)
    .map(({ enrollmentId }) => enrollmentId),
  wrong: answers
    .filter(({ option }) => option !== correctOption)
    .map(({ enrollmentId }) => enrollmentId)
})

export const bossHpLeft = (bossHp: number, rightAnswers: number) =>
  Math.max(bossHp - rightAnswers, 0)

// The boss falls as soon as the right answers reach its HP, even with questions left, and the class
// loses once the questions run out with the boss still standing
export const outcomeAfterReveal = ({
  bossHp,
  rightAnswers,
  questionIndex,
  questionCount
}: {
  bossHp: number
  rightAnswers: number
  questionIndex: number
  questionCount: number
}): BossBattleSessionStatus => {
  if (bossHpLeft(bossHp, rightAnswers) === 0) return 'won'
  return questionIndex + 1 < questionCount ? 'active' : 'lost'
}

export const countOptions = (answers: Answer[], optionCount: number) =>
  Array.from(
    { length: optionCount },
    (_, option) => answers.filter((answer) => answer.option === option).length
  )
