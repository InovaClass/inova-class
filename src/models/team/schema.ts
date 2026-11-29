import { z } from 'zod'

import { TEAM_NAME_MAX_LENGTH } from './constants'

export const teamSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Informe o nome da equipe.')
    .max(
      TEAM_NAME_MAX_LENGTH,
      `O nome pode ter no máximo ${TEAM_NAME_MAX_LENGTH} caracteres.`
    )
})
export type TeamInput = z.input<typeof teamSchema>
