import { z } from 'zod'

// Imported by the client form too, so it must not import anything server-only

// The radio sends the index of the option as text, and an empty string while none is picked
export const bossAnswerSchema = z.object({
  questionId: z.uuid(),
  option: z.string().regex(/^\d$/, 'Escolha uma resposta.').transform(Number)
})
export type BossAnswerInput = z.input<typeof bossAnswerSchema>
