'use client'

import { FormMessage } from '@/app/components/ui/custom/form-message'
import { FormRadioGroup } from '@/app/components/ui/custom/form-radio-group'
import { SubmitButton } from '@/app/components/ui/custom/submit-button'
import { optionLetter } from '@/app/helpers/boss-battle'
import { useFormAction } from '@/app/hooks/use-form-action'
import type { FormState } from '@/entry/form-action'
import {
  type BossAnswerInput,
  bossAnswerSchema
} from '@/models/boss-battle-session/schema'

const ANSWERED_MESSAGE =
  'Resposta enviada. Aguarde o professor revelar a resposta.'

type BossAnswerFormProps = {
  questionId: string
  options: string[]
  answered: boolean
  action: (input: BossAnswerInput) => Promise<FormState<BossAnswerInput>>
}

// Keyed by the question on the page, so the message of the last answer leaves with it. The form
// leaves once the answer is sent, and the message, which stays, takes the focus
export const BossAnswerForm = ({
  questionId,
  options,
  answered,
  action
}: BossAnswerFormProps) => {
  const { control, state, pending, announcement, formProps } = useFormAction({
    schema: bossAnswerSchema,
    defaultValues: { questionId, option: '' },
    action
  })

  return (
    <div className="flex flex-col gap-6">
      <FormMessage state={state} announcement={announcement} />
      {/* After a refresh the message of the answer is gone, but the answer isn't */}
      {answered && state.status === 'idle' && (
        <p className="text-xs leading-relaxed">{ANSWERED_MESSAGE}</p>
      )}
      {!answered && (
        <form {...formProps} className="flex flex-col gap-6">
          <FormRadioGroup
            control={control}
            name="option"
            label="Sua resposta"
            stacked
            options={options.map((option, index) => ({
              value: String(index),
              label: `${optionLetter(index)}) ${option}`
            }))}
          />
          <div className="p-1.5">
            <SubmitButton pending={pending} pendingLabel="Enviando">
              Responder
            </SubmitButton>
          </div>
        </form>
      )}
    </div>
  )
}
