export type AchievementMetric =
  | 'positiveBehaviors'
  | 'level'
  | 'completedMissions'
  | 'bossVictories'
  | 'daysWithoutFalling'

export type Achievement = {
  id: string
  name: string
  condition: string
  metric: AchievementMetric
  goal: number
}

export const ACHIEVEMENTS = [
  {
    id: 'first-praise',
    name: 'Bom começo',
    condition: 'Receber um comportamento positivo',
    metric: 'positiveBehaviors',
    goal: 1
  },
  {
    id: 'role-model',
    name: 'Exemplo da turma',
    condition: 'Receber 10 comportamentos positivos',
    metric: 'positiveBehaviors',
    goal: 10
  },
  {
    id: 'first-mission',
    name: 'Missão cumprida',
    condition: 'Concluir todos os objetivos de uma missão',
    metric: 'completedMissions',
    goal: 1
  },
  {
    id: 'level-5',
    name: 'Aventureiro',
    condition: 'Chegar ao nível 5',
    metric: 'level',
    goal: 5
  },
  {
    id: 'level-10',
    name: 'Veterano',
    condition: 'Chegar ao nível 10',
    metric: 'level',
    goal: 10
  },
  {
    id: 'boss-slayer',
    name: 'Caçador de chefes',
    condition: 'Vencer uma batalha contra o chefe',
    metric: 'bossVictories',
    goal: 1
  },
  {
    id: 'unshakable',
    name: 'Inabalável',
    condition: 'Ficar 30 dias seguidos sem zerar o HP',
    metric: 'daysWithoutFalling',
    goal: 30
  }
] as const satisfies readonly Achievement[]
