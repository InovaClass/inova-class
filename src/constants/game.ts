export const HP_MAX = 50

// A map of the catalog in `src/models/mission/maps.ts`, here since the database default uses it too
export const DEFAULT_MISSION_MAP = 'forest'

// Here since the check constraint of `boss_questions` uses them too
export const BOSS_QUESTION_OPTIONS_MIN = 2
export const BOSS_QUESTION_OPTIONS_MAX = 4

export const LEDGER_ENTRY_TYPES = [
  'behavior',
  'level_bonus',
  'reward_purchase',
  'reward_refund',
  'item_purchase',
  'power',
  'hp_restore',
  'quest_reward',
  'quest_penalty',
  'random_event',
  'team_damage',
  'boss_damage',
  'boss_reward',
  'reversal'
] as const

export type LedgerEntryType = (typeof LEDGER_ENTRY_TYPES)[number]

export const POWER_REQUEST_STATUSES = [
  'pending',
  'approved',
  'refused',
  'canceled'
] as const

export type PowerRequestStatus = (typeof POWER_REQUEST_STATUSES)[number]

export const REWARD_ORDER_STATUSES = [
  'pending',
  'delivered',
  'canceled'
] as const

export type RewardOrderStatus = (typeof REWARD_ORDER_STATUSES)[number]

export const OBJECTIVE_SUBMISSION_STATUSES = [
  'pending',
  'approved',
  'returned'
] as const

export type ObjectiveSubmissionStatus =
  (typeof OBJECTIVE_SUBMISSION_STATUSES)[number]

export const BOSS_BATTLE_SESSION_STATUSES = ['active', 'won', 'lost'] as const

export type BossBattleSessionStatus =
  (typeof BOSS_BATTLE_SESSION_STATUSES)[number]
