'use client'

import { FormField } from '@/app/components/ui/custom/form-field'
import { FormMessage } from '@/app/components/ui/custom/form-message'
import { SubmitButton } from '@/app/components/ui/custom/submit-button'
import { useFormAction } from '@/app/hooks/use-form-action'
import type { FormState } from '@/entry/form-action'
import { type TeamInput, teamSchema } from '@/models/team/schema'

type TeamFormProps = {
  defaultValues?: TeamInput
  action: (input: TeamInput) => Promise<FormState<TeamInput>>
  submitLabel: string
  submitPendingLabel: string
}

export const TeamForm = ({
  defaultValues = { name: '' },
  action,
  submitLabel,
  submitPendingLabel
}: TeamFormProps) => {
  const { field, state, pending, announcement, formProps } = useFormAction({
    schema: teamSchema,
    defaultValues,
    action
  })

  return (
    <form {...formProps} className="flex flex-col gap-6">
      <FormField label="Nome da equipe" autoComplete="off" {...field('name')} />
      <FormMessage state={state} announcement={announcement} />
      <SubmitButton pending={pending} pendingLabel={submitPendingLabel}>
        {submitLabel}
      </SubmitButton>
    </form>
  )
}
