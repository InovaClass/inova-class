import { describe, expect, test } from 'vitest'

import { bossQuestionSchema } from './schema'

type Options = [string, string, string, string]

const parse = (options: Options, correctOption: string) =>
  bossQuestionSchema.safeParse({
    statement: 'Quanto é 2 + 2?',
    options,
    correctOption
  })

const issuesOf = (options: Options, correctOption: string) =>
  parse(options, correctOption).error?.issues.map(({ path, message }) => ({
    path,
    message
  }))

describe('bossQuestionSchema', () => {
  test('leaves out the blank options and keeps the right one pointing to its text', () => {
    expect(parse(['3', '', '4', '5'], '2').data).toEqual({
      statement: 'Quanto é 2 + 2?',
      options: ['3', '4', '5'],
      correctOption: 1
    })
  })

  test('trims the options before checking them', () => {
    expect(parse([' 4 ', ' '.repeat(3), '5', ''], '0').data?.options).toEqual([
      '4',
      '5'
    ])
  })

  test.each<[Options, number]>([
    [['', '', '', ''], 0],
    [['4', '', '', ''], 1],
    [['', '', '', '4'], 0]
  ])(
    'rejects %o, with fewer than two options, on its first blank one',
    (options, index) => {
      expect(issuesOf(options, '0')).toContainEqual({
        path: ['options', index],
        message: 'Preencha pelo menos 2 opções.'
      })
    }
  )

  test('rejects a repeated option on the later one, ignoring the case', () => {
    expect(issuesOf(['Brasil', 'Chile', 'brasil', ''], '0')).toEqual([
      { path: ['options', 2], message: 'Esta opção repete outra.' }
    ])
  })

  test.each(['', '4', 'a', '-1'])(
    'asks for the right answer when it is %o',
    (correctOption) => {
      expect(issuesOf(['4', '5', '', ''], correctOption)).toEqual([
        { path: ['correctOption'], message: 'Marque a resposta certa.' }
      ])
    }
  )

  test('rejects a right answer that points to a blank option', () => {
    expect(issuesOf(['4', '5', '', ''], '3')).toEqual([
      {
        path: ['correctOption'],
        message: 'A resposta certa precisa ser uma opção preenchida.'
      }
    ])
  })
})
