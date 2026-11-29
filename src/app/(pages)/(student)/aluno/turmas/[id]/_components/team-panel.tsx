import { Card, CardHeader } from '@/app/components/ui/8bit/card'
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle
} from '@/app/components/ui/8bit/empty'
import { HealthBar } from '@/app/components/ui/8bit/health-bar'
import { CharacterAvatar } from '@/app/components/ui/custom/character-avatar'
import { LevelBadge } from '@/app/components/ui/custom/level-badge'
import { CardContent, CardTitle } from '@/app/components/ui/shadcn/card'
import { HP_MAX } from '@/constants/game'
import type { AvatarLook } from '@/models/avatar/layers'
import { TEAM_FALL_DAMAGE } from '@/models/team/constants'

type TeamPanelProps = {
  name: string
  teammates: {
    name: string
    level: number
    hp: number
    look: AvatarLook | null
  }[]
}

export const TeamPanel = ({ name, teammates }: TeamPanelProps) => (
  <Card>
    <CardHeader>
      <CardTitle>
        <h2 className="text-sm leading-relaxed wrap-anywhere">
          Sua equipe: {name}
        </h2>
      </CardTitle>
    </CardHeader>
    <CardContent className="flex flex-col gap-6">
      <p className="text-xs leading-relaxed">
        Se alguém da equipe ficar sem HP, cada colega perde {TEAM_FALL_DAMAGE}{' '}
        HP.
      </p>
      {teammates.length === 0 ? (
        <Empty className="p-0 md:p-0">
          <EmptyHeader>
            <EmptyTitle className="text-sm leading-relaxed">
              Nenhum colega na equipe
            </EmptyTitle>
            <EmptyDescription className="text-xs leading-relaxed">
              Os colegas que o professor colocar na equipe aparecem aqui.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        // Tailwind's `list-style: none` makes Safari drop the list semantics
        <ul role="list" className="flex flex-col gap-6">
          {teammates.map((teammate, index) => (
            // A classmate's id isn't the student's to see, so the index in the list keys the row
            <li key={index} className="flex flex-wrap items-center gap-4">
              {teammate.look ? (
                <CharacterAvatar look={teammate.look} scale={1} still />
              ) : (
                <span
                  aria-hidden="true"
                  className="size-16 shrink-0 border-2 border-dashed border-border"
                />
              )}
              <div className="flex min-w-0 flex-1 basis-48 flex-col gap-3">
                <div className="flex flex-wrap items-center gap-4">
                  <p className="text-xs leading-relaxed wrap-anywhere">
                    {teammate.name}
                  </p>
                  <LevelBadge level={teammate.level} />
                </div>
                {teammate.hp === 0 && (
                  <p className="text-xs leading-relaxed text-destructive">
                    Sem HP
                  </p>
                )}
                <div className="flex min-w-0 flex-col gap-2">
                  <p aria-hidden="true" className="text-xs">
                    HP {teammate.hp}/{HP_MAX}
                  </p>
                  <div className="p-1.5">
                    <HealthBar
                      value={teammate.hp}
                      aria-label={`HP de ${teammate.name}`}
                    />
                  </div>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </CardContent>
  </Card>
)
