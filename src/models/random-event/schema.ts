import { z } from 'zod'

import { HP_MAX } from '@/constants/game'
import { points } from '@/models/behavior/schema'

import {
  RANDOM_EVENT_COINS_MAX,
  RANDOM_EVENT_DESCRIPTION_MAX_LENGTH,
  RANDOM_EVENT_NAME_MAX_LENGTH,
  RANDOM_EVENT_XP_MAX
} from './constants'

// Imported by the client forms too, so it must not import anything server-only

// Unlike a behavior, every value may be zero (an event that only changes the rules of the day) and
// HP and coins may have opposite signs. XP never goes down outside a reversal
export const randomEventSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Informe o nome do evento.')
    .max(
      RANDOM_EVENT_NAME_MAX_LENGTH,
      `O nome pode ter no máximo ${RANDOM_EVENT_NAME_MAX_LENGTH} caracteres.`
    ),
  description: z
    .string()
    .trim()
    .max(
      RANDOM_EVENT_DESCRIPTION_MAX_LENGTH,
      `A descrição pode ter no máximo ${RANDOM_EVENT_DESCRIPTION_MAX_LENGTH} caracteres.`
    )
    .transform((description) => description || null),
  xp: points('XP', 0, RANDOM_EVENT_XP_MAX),
  hp: points('HP', -HP_MAX, HP_MAX),
  coins: points('Moedas', -RANDOM_EVENT_COINS_MAX, RANDOM_EVENT_COINS_MAX)
})
export type RandomEventInput = z.input<typeof randomEventSchema>
