import { sql } from 'drizzle-orm'
import {
  type AnyPgColumn,
  boolean,
  check,
  date,
  index,
  integer,
  snakeCase,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid
} from 'drizzle-orm/pg-core'

import {
  BOSS_BATTLE_SESSION_STATUSES,
  BOSS_QUESTION_OPTIONS_MAX,
  BOSS_QUESTION_OPTIONS_MIN,
  DEFAULT_MISSION_MAP,
  HP_MAX,
  LEDGER_ENTRY_TYPES,
  OBJECTIVE_SUBMISSION_STATUSES,
  POWER_REQUEST_STATUSES,
  REWARD_ORDER_STATUSES
} from '@/constants/game'
import { USER_ROLES } from '@/constants/user'

// The tables up to `verifications` are Better Auth's, kept in sync with `pnpm dlx auth@latest generate` (#3)

const timestamps = {
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp({ withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date())
}

export const users = snakeCase.table('users', {
  id: uuid().primaryKey().defaultRandom(),
  name: text().notNull(),
  email: text().notNull().unique(),
  emailVerified: boolean().notNull().default(false),
  image: text(),
  username: text().unique(),
  displayUsername: text(),
  role: text({ enum: USER_ROLES }).notNull(),
  termsAcceptedAt: timestamp({ withTimezone: true }),
  // Kept out of Better Auth's fields, since only `studentRepo` writes it and nothing reads it through
  // the session (#10)
  createdById: uuid().references((): AnyPgColumn => users.id, {
    onDelete: 'set null'
  }),
  ...timestamps
})

export const sessions = snakeCase.table(
  'sessions',
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    token: text().notNull().unique(),
    expiresAt: timestamp({ withTimezone: true }).notNull(),
    ipAddress: text(),
    userAgent: text(),
    ...timestamps
  },
  (table) => [index().on(table.userId)]
)

export const accounts = snakeCase.table(
  'accounts',
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    accountId: text().notNull(),
    providerId: text().notNull(),
    accessToken: text(),
    refreshToken: text(),
    idToken: text(),
    accessTokenExpiresAt: timestamp({ withTimezone: true }),
    refreshTokenExpiresAt: timestamp({ withTimezone: true }),
    scope: text(),
    password: text(),
    ...timestamps
  },
  (table) => [index().on(table.userId)]
)

export const verifications = snakeCase.table(
  'verifications',
  {
    id: uuid().primaryKey().defaultRandom(),
    identifier: text().notNull(),
    value: text().notNull(),
    expiresAt: timestamp({ withTimezone: true }).notNull(),
    ...timestamps
  },
  (table) => [index().on(table.identifier)]
)

export const classes = snakeCase.table(
  'classes',
  {
    id: uuid().primaryKey().defaultRandom(),
    teacherId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    name: text().notNull(),
    description: text(),
    joinCode: text().notNull().unique(),
    joinCodeEnabled: boolean().notNull().default(true),
    rankingVisible: boolean().notNull().default(false),
    itemShopEnabled: boolean().notNull().default(true),
    chatEnabled: boolean().notNull().default(false),
    // Empty during the first season, which starts with the class (#107)
    seasonStartedAt: timestamp({ withTimezone: true }),
    archivedAt: timestamp({ withTimezone: true }),
    ...timestamps
  },
  (table) => [index().on(table.teacherId)]
)

// Only a name: the members are the enrollments that point to it (#103)
export const teams = snakeCase.table(
  'teams',
  {
    id: uuid().primaryKey().defaultRandom(),
    classId: uuid()
      .notNull()
      .references(() => classes.id, { onDelete: 'cascade' }),
    name: text().notNull(),
    ...timestamps
  },
  (table) => [index().on(table.classId)]
)

export const enrollments = snakeCase.table(
  'enrollments',
  {
    id: uuid().primaryKey().defaultRandom(),
    studentId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    classId: uuid()
      .notNull()
      .references(() => classes.id, { onDelete: 'cascade' }),
    endedAt: timestamp({ withTimezone: true }),
    // Cached from `ledger_entries`, written only in the transaction that inserts an entry (#13)
    xp: integer().notNull().default(0),
    hp: integer().notNull().default(HP_MAX),
    coins: integer().notNull().default(0),
    // Empty until the student picks the character. The values are validated against the sprite
    // manifest in `characterModel`, which an import can change, so the database doesn't list them
    characterClass: text(),
    bodyType: text(),
    skin: text(),
    hairStyle: text(),
    hairColor: text(),
    outfitColor: text(),
    equippedItems: text().array().notNull().default([]),
    // A muted student still reads the class board, but can't post to it (#99)
    chatMutedAt: timestamp({ withTimezone: true }),
    teamId: uuid().references((): AnyPgColumn => teams.id, {
      onDelete: 'set null'
    }),
    ...timestamps
  },
  (table) => [
    unique().on(table.studentId, table.classId),
    index().on(table.teamId),
    // `hair_style` stays out: an empty one is a character without hair
    check(
      'enrollments_character_check',
      sql`(${table.characterClass} is null and ${table.bodyType} is null and ${table.skin} is null and ${table.hairStyle} is null and ${table.hairColor} is null and ${table.outfitColor} is null) or (${table.characterClass} is not null and ${table.bodyType} is not null and ${table.skin} is not null and ${table.hairColor} is not null and ${table.outfitColor} is not null)`
    ),
    index().on(table.classId),
    check('enrollments_xp_check', sql`${table.xp} >= 0`),
    check(
      'enrollments_hp_check',
      sql`${table.hp} between 0 and ${sql.raw(String(HP_MAX))}`
    ),
    check('enrollments_coins_check', sql`${table.coins} >= 0`)
  ]
)

// Removing one sets `removedAt`, since ledger entries keep pointing to it through `sourceId`
export const behaviors = snakeCase.table(
  'behaviors',
  {
    id: uuid().primaryKey().defaultRandom(),
    classId: uuid()
      .notNull()
      .references(() => classes.id, { onDelete: 'cascade' }),
    name: text().notNull(),
    xp: integer().notNull(),
    hp: integer().notNull(),
    coins: integer().notNull(),
    removedAt: timestamp({ withTimezone: true }),
    ...timestamps
  },
  (table) => [
    index().on(table.classId),
    check('behaviors_xp_check', sql`${table.xp} >= 0`),
    check(
      'behaviors_values_check',
      sql`${table.xp} <> 0 or ${table.hp} <> 0 or ${table.coins} <> 0`
    )
  ]
)

// Removing one sets `removedAt`, since ledger entries keep pointing to it through `sourceId`
export const consequences = snakeCase.table(
  'consequences',
  {
    id: uuid().primaryKey().defaultRandom(),
    classId: uuid()
      .notNull()
      .references(() => classes.id, { onDelete: 'cascade' }),
    name: text().notNull(),
    removedAt: timestamp({ withTimezone: true }),
    ...timestamps
  },
  (table) => [index().on(table.classId)]
)

// Unlike a behavior, an event may have no values (a rule of the day) or values of both signs. Removing
// one sets `removedAt`, since ledger entries keep pointing to it through `sourceId`
export const randomEvents = snakeCase.table(
  'random_events',
  {
    id: uuid().primaryKey().defaultRandom(),
    classId: uuid()
      .notNull()
      .references(() => classes.id, { onDelete: 'cascade' }),
    name: text().notNull(),
    description: text(),
    xp: integer().notNull(),
    hp: integer().notNull(),
    coins: integer().notNull(),
    removedAt: timestamp({ withTimezone: true }),
    ...timestamps
  },
  (table) => [
    index().on(table.classId),
    check('random_events_xp_check', sql`${table.xp} >= 0`)
  ]
)

// `characterClass` is validated against the sprite manifest in the power schema, as on `enrollments`.
// Disabling one hides it from the students and keeps it listed for the teacher; removing one sets
// `removedAt`, since ledger entries keep pointing to it through `sourceId`
export const powers = snakeCase.table(
  'powers',
  {
    id: uuid().primaryKey().defaultRandom(),
    classId: uuid()
      .notNull()
      .references(() => classes.id, { onDelete: 'cascade' }),
    characterClass: text().notNull(),
    name: text().notNull(),
    description: text(),
    cost: integer().notNull(),
    minLevel: integer().notNull().default(1),
    disabledAt: timestamp({ withTimezone: true }),
    removedAt: timestamp({ withTimezone: true }),
    ...timestamps
  },
  (table) => [
    index().on(table.classId, table.characterClass),
    check('powers_cost_check', sql`${table.cost} > 0`),
    check('powers_min_level_check', sql`${table.minLevel} >= 1`)
  ]
)

// Only the objectives have an order: missions are listed drafts first, then by creation (#94).
// Removing one sets `removedAt`, since ledger entries will point to its objectives (#95)
export const missions = snakeCase.table(
  'missions',
  {
    id: uuid().primaryKey().defaultRandom(),
    classId: uuid()
      .notNull()
      .references(() => classes.id, { onDelete: 'cascade' }),
    name: text().notNull(),
    description: text(),
    // Not listed in the database, since an import can change the catalog: the schema validates it.
    // The default only fills the missions created before #97
    map: text().notNull().default(DEFAULT_MISSION_MAP),
    publishedAt: timestamp({ withTimezone: true }),
    removedAt: timestamp({ withTimezone: true }),
    ...timestamps
  },
  (table) => [index().on(table.classId)]
)

// `position` isn't unique: a swap would break the index halfway, and a removed objective keeps its
// own. The writes that change the order lock the mission row instead. `dueOn` is a day, since the
// teacher picks one: a submission is late when its date in `America/Sao_Paulo` is after it (#95)
export const objectives = snakeCase.table(
  'objectives',
  {
    id: uuid().primaryKey().defaultRandom(),
    missionId: uuid()
      .notNull()
      .references(() => missions.id, { onDelete: 'cascade' }),
    position: integer().notNull(),
    name: text().notNull(),
    story: text().notNull(),
    dueOn: date({ mode: 'string' }),
    xpReward: integer().notNull(),
    coinReward: integer().notNull(),
    latePenaltyCoins: integer().notNull(),
    latePenaltyHp: integer().notNull(),
    discussionEnabled: boolean().notNull().default(false),
    removedAt: timestamp({ withTimezone: true }),
    ...timestamps
  },
  (table) => [
    index().on(table.missionId, table.position),
    check(
      'objectives_reward_check',
      sql`${table.xpReward} >= 0 and ${table.coinReward} >= 0 and ${table.xpReward} + ${table.coinReward} > 0`
    ),
    check(
      'objectives_late_penalty_check',
      sql`${table.latePenaltyCoins} >= 0 and ${table.latePenaltyHp} between 0 and ${sql.raw(String(HP_MAX))}`
    ),
    check(
      'objectives_due_on_check',
      sql`${table.dueOn} is not null or (${table.latePenaltyCoins} = 0 and ${table.latePenaltyHp} = 0)`
    )
  ]
)

// Removing one sets `removedAt`, as on behaviors, since the battle sessions and their ledger entries
// point to it (#105). Each right answer takes 1 of `bossHp`
export const bossBattles = snakeCase.table(
  'boss_battles',
  {
    id: uuid().primaryKey().defaultRandom(),
    classId: uuid()
      .notNull()
      .references(() => classes.id, { onDelete: 'cascade' }),
    name: text().notNull(),
    description: text(),
    bossHp: integer().notNull(),
    xp: integer().notNull(),
    coins: integer().notNull(),
    removedAt: timestamp({ withTimezone: true }),
    ...timestamps
  },
  (table) => [
    index().on(table.classId),
    check('boss_battles_boss_hp_check', sql`${table.bossHp} > 0`),
    check(
      'boss_battles_reward_check',
      sql`${table.xp} >= 0 and ${table.coins} >= 0 and ${table.xp} + ${table.coins} > 0`
    )
  ]
)

// The options are an array rather than rows, since an answer only needs the index of the one it
// picked. `position` follows the rules of `objectives.position`
export const bossQuestions = snakeCase.table(
  'boss_questions',
  {
    id: uuid().primaryKey().defaultRandom(),
    battleId: uuid()
      .notNull()
      .references(() => bossBattles.id, { onDelete: 'cascade' }),
    position: integer().notNull(),
    statement: text().notNull(),
    options: text().array().notNull(),
    correctOption: integer().notNull(),
    removedAt: timestamp({ withTimezone: true }),
    ...timestamps
  },
  (table) => [
    index().on(table.battleId, table.position),
    check(
      'boss_questions_options_check',
      sql`cardinality(${table.options}) between ${sql.raw(String(BOSS_QUESTION_OPTIONS_MIN))} and ${sql.raw(String(BOSS_QUESTION_OPTIONS_MAX))}`
    ),
    check(
      'boss_questions_correct_option_check',
      sql`${table.correctOption} >= 0 and ${table.correctOption} < cardinality(${table.options})`
    )
  ]
)

// A battle played live (#105). `questionIds` is the order when it started, so editing the battle
// meanwhile never changes which question comes next. Only one session of a class is `active`
export const bossBattleSessions = snakeCase.table(
  'boss_battle_sessions',
  {
    id: uuid().primaryKey().defaultRandom(),
    battleId: uuid()
      .notNull()
      .references(() => bossBattles.id, { onDelete: 'cascade' }),
    classId: uuid()
      .notNull()
      .references(() => classes.id, { onDelete: 'cascade' }),
    questionIds: uuid().array().notNull(),
    questionIndex: integer().notNull().default(0),
    revealedAt: timestamp({ withTimezone: true }),
    rightAnswers: integer().notNull().default(0),
    status: text({ enum: BOSS_BATTLE_SESSION_STATUSES })
      .notNull()
      .default('active'),
    endedAt: timestamp({ withTimezone: true }),
    ...timestamps
  },
  (table) => [
    index().on(table.battleId),
    uniqueIndex()
      .on(table.classId)
      .where(sql`${table.status} = 'active'`),
    check(
      'boss_battle_sessions_question_index_check',
      sql`${table.questionIndex} >= 0 and ${table.questionIndex} < cardinality(${table.questionIds})`
    ),
    check(
      'boss_battle_sessions_right_answers_check',
      sql`${table.rightAnswers} >= 0`
    )
  ]
)

// One answer per student and question, so it can't be changed after it's sent
export const bossBattleAnswers = snakeCase.table(
  'boss_battle_answers',
  {
    id: uuid().primaryKey().defaultRandom(),
    sessionId: uuid()
      .notNull()
      .references(() => bossBattleSessions.id, { onDelete: 'cascade' }),
    questionId: uuid()
      .notNull()
      .references(() => bossQuestions.id, { onDelete: 'cascade' }),
    enrollmentId: uuid()
      .notNull()
      .references(() => enrollments.id, { onDelete: 'cascade' }),
    option: integer().notNull(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow()
  },
  (table) => [
    unique().on(table.sessionId, table.questionId, table.enrollmentId),
    index().on(table.enrollmentId),
    check('boss_battle_answers_option_check', sql`${table.option} >= 0`)
  ]
)

// Never updated or deleted: a correction is a new entry (#16). The deltas are the ones applied after
// clamping, so reversing an entry restores the balances exactly
export const ledgerEntries = snakeCase.table(
  'ledger_entries',
  {
    id: uuid().primaryKey().defaultRandom(),
    enrollmentId: uuid()
      .notNull()
      .references(() => enrollments.id, { onDelete: 'cascade' }),
    type: text({ enum: LEDGER_ENTRY_TYPES }).notNull(),
    xpDelta: integer().notNull(),
    hpDelta: integer().notNull(),
    coinDelta: integer().notNull(),
    // No foreign key, since it points to a behavior, consequence, power, reward, owned item, objective,
    // random event, boss battle or the enrollment of the teammate who fell, depending on `type`
    sourceId: uuid(),
    // Not a cascade: a `team_damage` entry belongs to a teammate, whose balances keep the damage when
    // the account of the student who fell is deleted (#103)
    parentEntryId: uuid().references((): AnyPgColumn => ledgerEntries.id, {
      onDelete: 'set null'
    }),
    // Groups the entries of one award to several students, so they're undone together
    batchId: uuid(),
    // Unique so that no entry can be reversed twice, even by concurrent requests
    reversedEntryId: uuid()
      .unique()
      .references((): AnyPgColumn => ledgerEntries.id, { onDelete: 'cascade' }),
    createdById: uuid().references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow()
  },
  (table) => [
    index().on(table.enrollmentId, table.createdAt),
    index().on(table.parentEntryId),
    index().on(table.batchId)
  ]
)

// Only the seasons that ended: the current one starts at `classes.seasonStartedAt` (#107)
export const rankingSeasons = snakeCase.table(
  'ranking_seasons',
  {
    id: uuid().primaryKey().defaultRandom(),
    classId: uuid()
      .notNull()
      .references(() => classes.id, { onDelete: 'cascade' }),
    number: integer().notNull(),
    startedAt: timestamp({ withTimezone: true }).notNull(),
    endedAt: timestamp({ withTimezone: true }).notNull()
  },
  (table) => [unique().on(table.classId, table.number)]
)

// The final ranking, frozen when the season ends, so reversing one of its entries afterwards doesn't
// change it. The position isn't stored: a deleted account leaves the ranking with its row
export const rankingSeasonStandings = snakeCase.table(
  'ranking_season_standings',
  {
    id: uuid().primaryKey().defaultRandom(),
    seasonId: uuid()
      .notNull()
      .references(() => rankingSeasons.id, { onDelete: 'cascade' }),
    enrollmentId: uuid()
      .notNull()
      .references(() => enrollments.id, { onDelete: 'cascade' }),
    xp: integer().notNull()
  },
  (table) => [
    unique().on(table.seasonId, table.enrollmentId),
    index().on(table.enrollmentId),
    check('ranking_season_standings_xp_check', sql`${table.xp} >= 0`)
  ]
)

// One row per submission, so a returned one stays next to the one that replaced it. A row without
// `text` is an objective the teacher completed without a submission. `ledgerEntryId` is the
// `quest_reward` entry of the approval, kept when its reversal returns the submission (#95)
export const objectiveSubmissions = snakeCase.table(
  'objective_submissions',
  {
    id: uuid().primaryKey().defaultRandom(),
    enrollmentId: uuid()
      .notNull()
      .references(() => enrollments.id, { onDelete: 'cascade' }),
    objectiveId: uuid()
      .notNull()
      .references(() => objectives.id, { onDelete: 'cascade' }),
    text: text(),
    link: text(),
    status: text({ enum: OBJECTIVE_SUBMISSION_STATUSES })
      .notNull()
      .default('pending'),
    teacherComment: text(),
    ledgerEntryId: uuid().references(() => ledgerEntries.id, {
      onDelete: 'cascade'
    }),
    decidedById: uuid().references(() => users.id, { onDelete: 'set null' }),
    decidedAt: timestamp({ withTimezone: true }),
    ...timestamps
  },
  (table) => [
    index().on(table.enrollmentId, table.objectiveId),
    index().on(table.objectiveId),
    // A second click never sends the same objective twice, nor pays it twice
    uniqueIndex('objective_submissions_open_unique')
      .on(table.enrollmentId, table.objectiveId)
      .where(sql`${table.status} in ('pending', 'approved')`),
    check(
      'objective_submissions_text_check',
      sql`${table.status} <> 'pending' or ${table.text} is not null`
    ),
    check(
      'objective_submissions_ledger_entry_check',
      sql`${table.status} <> 'approved' or ${table.ledgerEntryId} is not null`
    )
  ]
)

// `cost` is copied from the power, so editing the power never changes what a pending request holds.
// A pending request reserves its cost from the coins of the enrollment until the teacher decides (#20)
export const powerRequests = snakeCase.table(
  'power_requests',
  {
    id: uuid().primaryKey().defaultRandom(),
    enrollmentId: uuid()
      .notNull()
      .references(() => enrollments.id, { onDelete: 'cascade' }),
    powerId: uuid()
      .notNull()
      .references(() => powers.id, { onDelete: 'cascade' }),
    cost: integer().notNull(),
    status: text({ enum: POWER_REQUEST_STATUSES }).notNull().default('pending'),
    ledgerEntryId: uuid().references(() => ledgerEntries.id, {
      onDelete: 'cascade'
    }),
    decidedById: uuid().references(() => users.id, { onDelete: 'set null' }),
    decidedAt: timestamp({ withTimezone: true }),
    ...timestamps
  },
  (table) => [
    index().on(table.enrollmentId, table.status),
    // A second click on the same power never reserves its cost twice
    uniqueIndex()
      .on(table.enrollmentId, table.powerId)
      .where(sql`${table.status} = 'pending'`),
    check('power_requests_cost_check', sql`${table.cost} > 0`),
    check(
      'power_requests_ledger_entry_check',
      sql`(${table.status} = 'approved') = (${table.ledgerEntryId} is not null)`
    )
  ]
)

// `stock` is empty for a reward without a limit. Removing one sets `removedAt`, since ledger entries
// and orders keep pointing to it
export const rewards = snakeCase.table(
  'rewards',
  {
    id: uuid().primaryKey().defaultRandom(),
    classId: uuid()
      .notNull()
      .references(() => classes.id, { onDelete: 'cascade' }),
    name: text().notNull(),
    description: text(),
    price: integer().notNull(),
    stock: integer(),
    removedAt: timestamp({ withTimezone: true }),
    ...timestamps
  },
  (table) => [
    index().on(table.classId),
    check('rewards_price_check', sql`${table.price} > 0`),
    check('rewards_stock_check', sql`${table.stock} >= 0`)
  ]
)

// The coins leave at the purchase (#21), so `price` is copied from the reward and a cancellation
// refunds exactly what was paid, even after the teacher edits the reward
export const rewardOrders = snakeCase.table(
  'reward_orders',
  {
    id: uuid().primaryKey().defaultRandom(),
    enrollmentId: uuid()
      .notNull()
      .references(() => enrollments.id, { onDelete: 'cascade' }),
    rewardId: uuid()
      .notNull()
      .references(() => rewards.id, { onDelete: 'cascade' }),
    price: integer().notNull(),
    status: text({ enum: REWARD_ORDER_STATUSES }).notNull().default('pending'),
    purchaseEntryId: uuid()
      .notNull()
      .references(() => ledgerEntries.id, { onDelete: 'cascade' }),
    refundEntryId: uuid().references(() => ledgerEntries.id, {
      onDelete: 'cascade'
    }),
    decidedById: uuid().references(() => users.id, { onDelete: 'set null' }),
    decidedAt: timestamp({ withTimezone: true }),
    ...timestamps
  },
  (table) => [
    index().on(table.enrollmentId, table.status),
    check('reward_orders_price_check', sql`${table.price} > 0`),
    check(
      'reward_orders_refund_entry_check',
      sql`(${table.status} = 'canceled') = (${table.refundEntryId} is not null)`
    )
  ]
)

// On the account, not the enrollment: an item bought once is used in any class (#32). `itemId` is
// validated against the catalog in `itemModel`, which an import can change, so the database doesn't
// list it. The entry goes to null rather than taking the item with it, since the item outlives the
// class it was bought in
export const ownedItems = snakeCase.table(
  'owned_items',
  {
    id: uuid().primaryKey().defaultRandom(),
    studentId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    itemId: text().notNull(),
    purchaseEntryId: uuid().references(() => ledgerEntries.id, {
      onDelete: 'set null'
    }),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow()
  },
  (table) => [unique().on(table.studentId, table.itemId)]
)

// The author is the account, not the enrollment, since the teacher posts too. Removing one sets
// `removedAt`, so the teacher still sees what was removed and by whom (#99)
export const classMessages = snakeCase.table(
  'class_messages',
  {
    id: uuid().primaryKey().defaultRandom(),
    classId: uuid()
      .notNull()
      .references(() => classes.id, { onDelete: 'cascade' }),
    authorId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    // Set for the discussion of an objective, empty for the class board (#100)
    objectiveId: uuid().references(() => objectives.id, {
      onDelete: 'cascade'
    }),
    body: text().notNull(),
    removedAt: timestamp({ withTimezone: true }),
    removedById: uuid().references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow()
  },
  (table) => [
    index().on(table.classId, table.createdAt),
    index().on(table.objectiveId, table.createdAt),
    index().on(table.authorId, table.createdAt)
  ]
)

// One row per student instead of one per attempt, so the table doesn't grow with each attempt (#58)
export const joinAttempts = snakeCase.table('join_attempts', {
  studentId: uuid()
    .primaryKey()
    .references(() => users.id, { onDelete: 'cascade' }),
  windowStartedAt: timestamp({ withTimezone: true }).notNull(),
  attempts: integer().notNull()
})

// Keyed by the email or username the user typed (trimmed, in lowercase), not by the account: an
// email without an account gets the same cooldown, so the answer doesn't reveal which ones exist (#43)
export const verificationResends = snakeCase.table('verification_resends', {
  identifier: text().primaryKey(),
  sentAt: timestamp({ withTimezone: true }).notNull()
})
