'use client'

import { Textarea } from '@/app/components/ui/8bit/textarea'
import { FieldFrame, FormField } from '@/app/components/ui/custom/form-field'
import { FormMessage } from '@/app/components/ui/custom/form-message'
import { FormRadioGroup } from '@/app/components/ui/custom/form-radio-group'
import { SubmitButton } from '@/app/components/ui/custom/submit-button'
import { useFormAction } from '@/app/hooks/use-form-action'
import type { FormState } from '@/entry/form-action'
import {
  type BossQuestionInput,
  bossQuestionSchema
} from '@/models/boss-battle/schema'

type BossQuestionFormProps = {
  defaultValues?: BossQuestionInput
  action: (input: BossQuestionInput) => Promise<FormState<BossQuestionInput>>
  submitLabel: string
  submitPendingLabel: string
}

const OPTION_FIELDS = [
  'options.0',
  'options.1',
  'options.2',
  'options.3'
] as const

const CORRECT_OPTIONS = OPTION_FIELDS.map((_, index) => ({
  value: String(index),
  label: `Opção ${index + 1}`
}))

export const BossQuestionForm = ({
  defaultValues = {
    statement: '',
    options: ['', '', '', ''],
    correctOption: ''
  },
  action,
  submitLabel,
  submitPendingLabel
}: BossQuestionFormProps) => {
  const { field, control, state, pending, announcement, formProps } =
    useFormAction({ schema: bossQuestionSchema, defaultValues, action })
  const { error: statementError, ...statement } = field('statement')

  return (
    <form {...formProps} className="flex flex-col gap-6">
      <FieldFrame label="Pergunta" error={statementError}>
        {(frameControl) => (
          // The pixel frame is drawn 1.5 spacing units outside the textarea; the margin makes room for it
          <Textarea className="my-1.5" {...statement} {...frameControl} />
        )}
      </FieldFrame>
      {OPTION_FIELDS.map((name, index) => (
        <FormField
          key={name}
          label={
            index < 2 ? `Opção ${index + 1}` : `Opção ${index + 1} (opcional)`
          }
          autoComplete="off"
          // A repeated option and the right answer depend on the other fields
          {...field(name, {
            revalidates: [
              ...OPTION_FIELDS.filter((other) => other !== name),
              'correctOption'
            ]
          })}
        />
      ))}
      <FormRadioGroup
        control={control}
        name="correctOption"
        label="Resposta certa"
        options={CORRECT_OPTIONS}
      />
      <FormMessage state={state} announcement={announcement} />
      <SubmitButton pending={pending} pendingLabel={submitPendingLabel}>
        {submitLabel}
      </SubmitButton>
    </form>
  )
}
