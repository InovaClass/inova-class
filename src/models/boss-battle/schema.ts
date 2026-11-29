import { z } from 'zod'

import { BOSS_QUESTION_OPTIONS_MIN } from '@/constants/game'
import { points } from '@/models/behavior/schema'

import {
  BOSS_BATTLE_COINS_MAX,
  BOSS_BATTLE_DESCRIPTION_MAX_LENGTH,
  BOSS_BATTLE_NAME_MAX_LENGTH,
  BOSS_BATTLE_XP_MAX,
  BOSS_HP_MAX,
  BOSS_QUESTION_OPTION_MAX_LENGTH,
  BOSS_QUESTION_STATEMENT_MAX_LENGTH
} from './constants'

// Imported by the client forms too, so it must not import anything server-only

export const bossBattleSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, 'Informe o nome da batalha.')
      .max(
        BOSS_BATTLE_NAME_MAX_LENGTH,
        `O nome pode ter no máximo ${BOSS_BATTLE_NAME_MAX_LENGTH} caracteres.`
      ),
    description: z
      .string()
      .trim()
      .max(
        BOSS_BATTLE_DESCRIPTION_MAX_LENGTH,
        `A descrição pode ter no máximo ${BOSS_BATTLE_DESCRIPTION_MAX_LENGTH} caracteres.`
      )
      .transform((description) => description || null),
    bossHp: points('HP do chefe', 1, BOSS_HP_MAX),
    xp: points('XP', 0, BOSS_BATTLE_XP_MAX),
    coins: points('Moedas', 0, BOSS_BATTLE_COINS_MAX)
  })
  .superRefine((values, context) => {
    if (values.xp + values.coins > 0) return
    context.addIssue({
      code: 'custom',
      path: ['xp'],
      message: 'Informe o XP ou as moedas que a vitória dá.'
    })
  })
export type BossBattleInput = z.input<typeof bossBattleSchema>

const option = z
  .string()
  .trim()
  .max(
    BOSS_QUESTION_OPTION_MAX_LENGTH,
    `A opção pode ter no máximo ${BOSS_QUESTION_OPTION_MAX_LENGTH} caracteres.`
  )

// The form has a field per option and a blank one is left out, so the right answer is sent as the
// index of its field and stored as its index among the filled ones
export const bossQuestionSchema = z
  .object({
    statement: z
      .string()
      .trim()
      .min(1, 'Escreva a pergunta.')
      .max(
        BOSS_QUESTION_STATEMENT_MAX_LENGTH,
        `A pergunta pode ter no máximo ${BOSS_QUESTION_STATEMENT_MAX_LENGTH} caracteres.`
      ),
    options: z.tuple([option, option, option, option]),
    correctOption: z.string()
  })
  .superRefine(({ options, correctOption }, context) => {
    const filled = options.filter(Boolean)
    if (filled.length < BOSS_QUESTION_OPTIONS_MIN) {
      context.addIssue({
        code: 'custom',
        path: ['options', options.findIndex((text) => !text)],
        message: `Preencha pelo menos ${BOSS_QUESTION_OPTIONS_MIN} opções.`
      })
    }
    const seen = new Set<string>()
    for (const [index, text] of options.entries()) {
      if (!text) continue
      const key = text.toLocaleLowerCase('pt-BR')
      if (seen.has(key)) {
        context.addIssue({
          code: 'custom',
          path: ['options', index],
          message: 'Esta opção repete outra.'
        })
      }
      seen.add(key)
    }
    const correct = options[Number(correctOption)]
    if (correct === undefined || !/^\d$/.test(correctOption)) {
      context.addIssue({
        code: 'custom',
        path: ['correctOption'],
        message: 'Marque a resposta certa.'
      })
    } else if (!correct) {
      context.addIssue({
        code: 'custom',
        path: ['correctOption'],
        message: 'A resposta certa precisa ser uma opção preenchida.'
      })
    }
  })
  .transform(({ statement, options, correctOption }) => ({
    statement,
    options: options.filter(Boolean),
    correctOption: options.slice(0, Number(correctOption)).filter(Boolean)
      .length
  }))
export type BossQuestionInput = z.input<typeof bossQuestionSchema>
