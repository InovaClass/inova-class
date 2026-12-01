import { z } from 'zod'

import { SIGN_IN_METHODS } from './constants'

// Imported by the client form too, so it must not import anything server-only

export const deleteAccountSchema = z.object({
  password: z.string().min(1, 'Informe sua senha.')
})

export type DeleteAccountInput = z.input<typeof deleteAccountSchema>

export const signInMethodSchema = z.enum(SIGN_IN_METHODS)
