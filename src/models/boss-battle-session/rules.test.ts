import { describe, expect, it } from 'vitest'

import {
  bossHpLeft,
  countOptions,
  outcomeAfterReveal,
  scoreAnswers
} from './rules'

describe('scoreAnswers', () => {
  it('splits the students by whether they picked the right option', () => {
    const answers = [
      { enrollmentId: 'a', option: 1 },
      { enrollmentId: 'b', option: 0 },
      { enrollmentId: 'c', option: 1 },
      { enrollmentId: 'd', option: 3 }
    ]

    expect(scoreAnswers(answers, 1)).toEqual({
      right: ['a', 'c'],
      wrong: ['b', 'd']
    })
  })
})

describe('bossHpLeft', () => {
  it('takes 1 HP per right answer and never goes below zero', () => {
    expect(bossHpLeft(10, 3)).toBe(7)
    expect(bossHpLeft(10, 12)).toBe(0)
  })
})

describe('outcomeAfterReveal', () => {
  it('defeats the boss once the right answers reach its HP, even with questions left', () => {
    expect(
      outcomeAfterReveal({
        bossHp: 5,
        rightAnswers: 5,
        questionIndex: 0,
        questionCount: 3
      })
    ).toBe('won')
  })

  it('goes on while the boss has HP and there are questions left', () => {
    expect(
      outcomeAfterReveal({
        bossHp: 5,
        rightAnswers: 4,
        questionIndex: 1,
        questionCount: 3
      })
    ).toBe('active')
  })

  it('loses when the last question is revealed with the boss still standing', () => {
    expect(
      outcomeAfterReveal({
        bossHp: 5,
        rightAnswers: 4,
        questionIndex: 2,
        questionCount: 3
      })
    ).toBe('lost')
  })

  it('wins on the last question when it takes the last HP', () => {
    expect(
      outcomeAfterReveal({
        bossHp: 5,
        rightAnswers: 6,
        questionIndex: 2,
        questionCount: 3
      })
    ).toBe('won')
  })
})

describe('countOptions', () => {
  it('counts the answers of each option, zero for an option nobody picked', () => {
    const answers = [
      { enrollmentId: 'a', option: 0 },
      { enrollmentId: 'b', option: 2 },
      { enrollmentId: 'c', option: 0 }
    ]

    expect(countOptions(answers, 3)).toEqual([2, 0, 1])
  })
})
