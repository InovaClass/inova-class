'use client'

import { Textarea } from '@/app/components/ui/8bit/textarea'
import { FieldFrame, FormField } from '@/app/components/ui/custom/form-field'
import { FormMessage } from '@/app/components/ui/custom/form-message'
import { SubmitButton } from '@/app/components/ui/custom/submit-button'
import { useFormAction } from '@/app/hooks/use-form-action'
import { HP_MAX } from '@/constants/game'
import type { FormState } from '@/entry/form-action'
import {
  RANDOM_EVENT_COINS_MAX,
  RANDOM_EVENT_XP_MAX
} from '@/models/random-event/constants'
import {
  type RandomEventInput,
  randomEventSchema
} from '@/models/random-event/schema'

type RandomEventFormProps = {
  defaultValues?: RandomEventInput
  action: (input: RandomEventInput) => Promise<FormState<RandomEventInput>>
  submitLabel: string
  submitPendingLabel: string
}

// Text rather than a number input, which reports a value it can't parse (e.g. `5-`) as blank, and
// blank counts as zero. Only XP gets the numeric keyboard: the one on iOS has no minus key
const POINTS_INPUT = { placeholder: '0', autoComplete: 'off' }

export const RandomEventForm = ({
  defaultValues = { name: '', description: '', xp: '', hp: '', coins: '' },
  action,
  submitLabel,
  submitPendingLabel
}: RandomEventFormProps) => {
  const { field, state, pending, announcement, formProps } = useFormAction({
    schema: randomEventSchema,
    defaultValues,
    action
  })
  const { error: descriptionError, ...description } = field('description')

  return (
    <form {...formProps} className="flex flex-col gap-6">
      <FormField label="Nome" autoComplete="off" {...field('name')} />
      <FieldFrame label="Descrição (opcional)" error={descriptionError}>
        {(frameControl) => (
          // The pixel frame is drawn 1.5 spacing units outside the textarea; the margin makes room for it
          <Textarea className="my-1.5" {...description} {...frameControl} />
        )}
      </FieldFrame>
      <FormField
        label="XP"
        hint={`De 0 a ${RANDOM_EVENT_XP_MAX}.`}
        {...POINTS_INPUT}
        inputMode="numeric"
        {...field('xp')}
      />
      <FormField
        label="HP"
        hint={`De -${HP_MAX} a ${HP_MAX}. Um valor negativo tira HP.`}
        {...POINTS_INPUT}
        {...field('hp')}
      />
      <FormField
        label="Moedas"
        hint={`De -${RANDOM_EVENT_COINS_MAX} a ${RANDOM_EVENT_COINS_MAX}. Um valor negativo tira moedas.`}
        {...POINTS_INPUT}
        {...field('coins')}
      />
      <FormMessage state={state} announcement={announcement} />
      <SubmitButton pending={pending} pendingLabel={submitPendingLabel}>
        {submitLabel}
      </SubmitButton>
    </form>
  )
}
