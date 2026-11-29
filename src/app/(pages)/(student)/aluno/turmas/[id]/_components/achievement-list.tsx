import { cn } from 'cn'

import { Badge } from '@/app/components/ui/8bit/badge'
import { Card, CardHeader } from '@/app/components/ui/8bit/card'
import { CardContent, CardTitle } from '@/app/components/ui/shadcn/card'

type AchievementListProps = {
  achievements: {
    id: string
    name: string
    condition: string
    goal: number
    progress: number
    unlocked: boolean
  }[]
}

export const AchievementList = ({ achievements }: AchievementListProps) => {
  const unlockedCount = achievements.filter(({ unlocked }) => unlocked).length
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2 className="text-sm leading-relaxed">Conquistas</h2>
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        <p className="text-xs leading-relaxed">
          {unlockedCount} de {achievements.length} desbloqueadas
        </p>
        {/* Tailwind's `list-style: none` makes Safari drop the list semantics */}
        <ul role="list" className="flex flex-col gap-6">
          {achievements.map((achievement) => (
            <li
              key={achievement.id}
              className="flex flex-wrap items-center justify-between gap-4"
            >
              <div className="flex min-w-0 flex-1 basis-48 flex-col gap-2">
                <p
                  className={cn(
                    'text-xs leading-relaxed wrap-anywhere',
                    !achievement.unlocked && 'text-muted-foreground'
                  )}
                >
                  {achievement.name}
                </p>
                <p className="text-xs leading-relaxed wrap-anywhere text-muted-foreground">
                  {achievement.condition}
                </p>
              </div>
              {achievement.unlocked ? (
                // The frame is drawn outside the badge, so it needs room for it
                <span className="p-1.5">
                  <Badge>Desbloqueada</Badge>
                </span>
              ) : (
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {achievement.goal > 1 ? (
                    <>
                      <span aria-hidden="true">
                        {achievement.progress}/{achievement.goal}
                      </span>
                      <span className="sr-only">
                        Bloqueada, {achievement.progress} de {achievement.goal}
                      </span>
                    </>
                  ) : (
                    'Bloqueada'
                  )}
                </p>
              )}
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  )
}
