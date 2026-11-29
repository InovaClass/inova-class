import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { BossBattleForm } from '@/app/(pages)/(teacher)/_components/boss-battle-form'
import { FormCard } from '@/app/components/ui/custom/form-card'
import { requireRole } from '@/entry/session'
import { bossBattleModel } from '@/models/boss-battle/model'

import { updateBossBattle } from './_components/action'

export const metadata: Metadata = { title: 'Editar batalha' }

// Blank rather than `0`, as the form starts: blank counts as zero
const blankIfZero = (value: number) => (value === 0 ? '' : String(value))

const EditBossBattlePage = async ({
  params
}: PageProps<'/professor/turmas/[id]/batalhas/[battle-id]/editar'>) => {
  const { id: classId, 'battle-id': battleId } = await params
  const { user } = await requireRole('teacher')
  const battle = await bossBattleModel.findOwned(user.id, classId, battleId)
  if (!battle) notFound()

  return (
    <div className="mx-auto w-full max-w-md">
      <FormCard
        title="Editar batalha"
        description="As perguntas da batalha ficam como estão."
        footer={
          <Link
            href={`/professor/turmas/${classId}/batalhas`}
            className="underline underline-offset-4"
          >
            Voltar às batalhas
          </Link>
        }
      >
        <BossBattleForm
          defaultValues={{
            name: battle.name,
            description: battle.description ?? '',
            bossHp: String(battle.bossHp),
            xp: blankIfZero(battle.xp),
            coins: blankIfZero(battle.coins)
          }}
          action={updateBossBattle.bind(null, classId, battleId)}
          submitLabel="Salvar"
          submitPendingLabel="Salvando"
        />
      </FormCard>
    </div>
  )
}

export default EditBossBattlePage
