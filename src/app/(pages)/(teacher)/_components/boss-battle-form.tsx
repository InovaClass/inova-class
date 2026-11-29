'use client'

import { Textarea } from '@/app/components/ui/8bit/textarea'
import { FieldFrame, FormField } from '@/app/components/ui/custom/form-field'
import { FormMessage } from '@/app/components/ui/custom/form-message'
import { SubmitButton } from '@/app/components/ui/custom/submit-button'
import { useFormAction } from '@/app/hooks/use-form-action'
import type { FormState } from '@/entry/form-action'
import {
  BOSS_BATTLE_COINS_MAX,
  BOSS_BATTLE_XP_MAX,
  BOSS_HP_MAX
} from '@/models/boss-battle/constants'
import {
  type BossBattleInput,
  bossBattleSchema
} from '@/models/boss-battle/schema'

type BossBattleFormProps = {
  defaultValues?: BossBattleInput
  action: (input: BossBattleInput) => Promise<FormState<BossBattleInput>>
  submitLabel: string
  submitPendingLabel: string
}

// Text rather than a number input, which reports a value it can't parse as blank, and blank counts
// as zero
const POINTS_INPUT = {
  placeholder: '0',
  autoComplete: 'off',
  inputMode: 'numeric'
} as const

export const BossBattleForm = ({
  defaultValues = { name: '', description: '', bossHp: '', xp: '', coins: '' },
  action,
  submitLabel,
  submitPendingLabel
}: BossBattleFormProps) => {
  const { field, state, pending, announcement, formProps } = useFormAction({
    schema: bossBattleSchema,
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
        label="HP do chefe"
        hint={`De 1 a ${BOSS_HP_MAX}. Cada resposta certa tira 1 HP do chefe.`}
        autoComplete="off"
        inputMode="numeric"
        {...field('bossHp')}
      />
      <FormField
        label="XP da vitória"
        hint={`De 0 a ${BOSS_BATTLE_XP_MAX}. Vai para cada aluno que respondeu.`}
        {...POINTS_INPUT}
        {...field('xp')}
      />
      <FormField
        label="Moedas da vitória"
        hint={`De 0 a ${BOSS_BATTLE_COINS_MAX}. Vão para cada aluno que respondeu.`}
        {...POINTS_INPUT}
        {...field('coins', { revalidates: 'xp' })}
      />
      <FormMessage state={state} announcement={announcement} />
      <SubmitButton pending={pending} pendingLabel={submitPendingLabel}>
        {submitLabel}
      </SubmitButton>
    </form>
  )
}
