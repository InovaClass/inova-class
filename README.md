# inova.class

A gamified classroom management platform, an alternative to the discontinued Classcraft. Students play as characters in teams, earning experience and losing health according to their behavior and participation, while teachers run quests, boss battles and random events to drive engagement.

Built with [Next.js](https://nextjs.org) (App Router), React, TypeScript and Tailwind CSS, from [next-boilerplate](https://github.com/diasjoaovitor/next-boilerplate).

## Getting Started

Install the dependencies and start the development server (Node version in `.nvmrc`, package manager: pnpm, plus Docker with Compose for the local services):

```bash
pnpm install
pnpm dev
```

`pnpm dev` starts the local services (`src/infra/compose.yml`: Postgres, [Mailpit](https://mailpit.axllent.org) and Redis), waits for the database, applies the pending migrations and only then runs `next dev`. Open [http://localhost:3000](http://localhost:3000) with your browser to see the result. Every email the app sends locally (account verification, password reset) is caught by Mailpit, at [http://localhost:8025](http://localhost:8025). To try every feature by hand, as a teacher and a student, follow [`docs/local-testing.md`](./docs/local-testing.md), which each feature keeps up to date.

The local settings live in the committed `.env.development`, all of them local-only values: the Postgres container's credentials (`POSTGRES_*`, read by `compose.yml`), the `DATABASE_URL` that points at it, a `BETTER_AUTH_SECRET` used only by local runs, the Mailpit `SMTP_URL` and the Redis `REDIS_URL`. There is no `.env`. The git-ignored `.env.local` created by `vercel link` holds the `VERCEL_OIDC_TOKEN` and, optionally, the Google credentials (see [Google sign-in](#google-sign-in)); never pull the Neon variables into it, since it would take precedence over `.env.development`.

## Deployment

The project is deployed on [Vercel](https://vercel.com) (project `inova-class`), with Postgres from [Neon](https://neon.com) provisioned through the Vercel Marketplace. Pushes to `main` deploy to Production, pull requests get a Preview deployment. To work with the Vercel CLI, run `vercel link` once.

- **Domain:** Production is served at `inovaclass.diasjoaovitor.com.br`, a `CNAME` set in the `diasjoaovitor.com.br` zone at Registro.br (the apex hosts another site), and `inova-class.vercel.app` redirects to it. Changing the production domain means updating `PRODUCTION_URL` and `allowedHosts` in `src/infra/auth.ts` and the Google OAuth client.
- **Build:** `vercel.json` sets the build command to `pnpm migrations:up && pnpm build`, so the pending migrations are applied before every deployment. It also pins the functions to `gru1` (São Paulo), the database's region.
- **Previews:** each Preview deployment gets its own Neon branch, so the migrations of a pull request never touch the production database.
- **Email:** [Resend](https://resend.com), provisioned through the Vercel Marketplace for Production and Preview only, sends the auth emails over SMTP.
- **Class events:** they need Redis (`REDIS_URL`), not provisioned on Vercel yet (#28). Without it the screens work and just don't update by themselves.

| Variable                       | Environments        | Set by                                                              |
| ------------------------------ | ------------------- | ------------------------------------------------------------------- |
| `DATABASE_URL`                 | Production, Preview | Neon integration (pooled connection, used by the app)               |
| `DATABASE_URL_UNPOOLED`        | Production, Preview | Neon integration (direct connection, used by `drizzle-kit`)         |
| `ENABLE_EXPERIMENTAL_COREPACK` | Production, Preview | Manually (`1`), so the build uses the pnpm from `packageManager`    |
| `BETTER_AUTH_SECRET`           | Production, Preview | Manually (sensitive, `openssl rand -base64 32`)                     |
| `RESEND_API_KEY`               | Production, Preview | Resend integration (also the SMTP password)                         |
| `RESEND_EMAIL_DOMAIN`          | Production, Preview | Resend integration (`inovaclass.diasjoaovitor.com.br`, sender)      |
| `GOOGLE_CLIENT_ID`             | Production, Preview | Manually, from the Google Cloud OAuth client                        |
| `GOOGLE_CLIENT_SECRET`         | Production, Preview | Manually (sensitive), from the Google Cloud OAuth client            |
| `OAUTH_PROXY_SECRET`           | Production, Preview | Manually (sensitive, `openssl rand -base64 32`), same value in both |

### Google sign-in

The "Continuar com o Google" button only shows up when `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are set, so the app runs without them. To set them up (#44):

1. Create a project in the [Google Cloud console](https://console.cloud.google.com).
2. In Google Auth Platform, configure the consent screen: user type **External**, app name, support email, the authorized domain `diasjoaovitor.com.br` and only the `openid`, `email` and `profile` scopes. Then **Publish app**: in _Testing_ mode only the listed test users can sign in.
3. Create an OAuth client (_Web application_) with the origins `http://localhost:3000` and `https://inovaclass.diasjoaovitor.com.br`, and the redirect URIs `http://localhost:3000/api/auth/callback/google` and `https://inovaclass.diasjoaovitor.com.br/api/auth/callback/google`.
4. Add `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` and `OAUTH_PROXY_SECRET` to Vercel for Production and Preview (`vercel env add <name> -e production -e preview --sensitive`). To use Google locally, add the first two to `.env.local`, never to `.env.development`.

Google doesn't accept wildcard redirect URIs, so Preview deployments sign in through the production callback with Better Auth's [OAuth proxy](https://www.better-auth.com/docs/plugins/oauth-proxy), which needs the same `OAUTH_PROXY_SECRET` in Production and Preview.

## Scripts

| Script                                      | What it does                                               |
| ------------------------------------------- | ---------------------------------------------------------- |
| `pnpm dev`                                  | Start the services, migrate and run the dev server         |
| `pnpm build`                                | Create the production build                                |
| `pnpm start`                                | Serve the production build                                 |
| `pnpm type-check`                           | Generate route types and type-check with `tsc --noEmit`    |
| `pnpm eslint:check` / `pnpm eslint:fix`     | Lint (and auto-fix) with ESLint                            |
| `pnpm prettier:check` / `pnpm prettier:fix` | Check (and rewrite) formatting                             |
| `pnpm spell:check`                          | Check spelling (English and pt-BR) with cspell             |
| `pnpm test` / `pnpm test:watch`             | Run the Vitest unit tests                                  |
| `pnpm test:integration`                     | Start the services, migrate and run integration tests      |
| `pnpm test:e2e` / `pnpm test:e2e:ui`        | Run the Playwright end-to-end tests                        |
| `pnpm services:up` / `pnpm services:stop`   | Start (detached) or stop the local services                |
| `pnpm services:down`                        | Remove the local service containers                        |
| `pnpm services:wait:database`               | Wait until the database accepts connections                |
| `pnpm migrations:generate --name <name>`    | Generate a migration from the Drizzle schema               |
| `pnpm migrations:up`                        | Apply the pending migrations                               |
| `pnpm db:seed`                              | Fill the local database with a full scenario               |
| `pnpm db:seed:users [teachers] [students]`  | Create verified accounts (1 and 1 by default)              |
| `pnpm db:seed:class <teacher-email> [n]`    | Create a class for a teacher with n new students (5)       |
| `pnpm db:seed:awards <class-id> [n]`        | Award n random behaviors in a class (10)                   |
| `pnpm db:reset`                             | Empty every table of the local database                    |
| `pnpm shadcn:add <name>`                    | Add a shadcn/ui component                                  |
| `pnpm sprites:import`                       | Import the LPC sprites and maps, regenerate the manifests  |
| `pnpm sounds:generate`                      | Synthesize the sound effects and regenerate their manifest |

## Project conventions

The full conventions live in [`AGENTS.md`](./AGENTS.md), and the step-by-step flow from planning to merge is in [`docs/development-workflow.md`](./docs/development-workflow.md); the highlights are below.

### Tooling

- **Package manager:** pnpm only. Versions in `dependencies` and `devDependencies` are pinned exact (install with `pnpm add -E <pkg>`).
- **Node:** version pinned in `.nvmrc` (`lts/krypton`) and, for hosts that ignore `.nvmrc` such as Vercel, in `engines.node` (`24.x`) in `package.json`.
- **React Compiler:** enabled via `reactCompiler: true` in `next.config.ts`.
- **Path alias:** `@/*` resolves to `src/*`. Imports of the same folder or a direct subfolder are relative (`./file`); `../` is rejected by ESLint.
- **New releases:** `minimumReleaseAge` in `pnpm-workspace.yaml` keeps pnpm from resolving a version published less than 7 days ago.

### Project structure

- `src/app` holds frontend-exclusive code only. Routes live in the `src/app/(pages)` route group (which does not affect the URL), while the root layout, `not-found.tsx` and `global-error.tsx` stay directly in `src/app`, since Next.js only serves the root `not-found.tsx` for an unknown URL. Shared components live in `src/app/components`, React hooks in `src/app/hooks` and other helpers in `src/app/helpers`. There are no `index.ts` barrels: modules are imported directly from their files.
- Components are grouped by role: `ui/` for visual building blocks (shadcn ones in `ui/shadcn/`, the 8bitcn ports in `ui/8bit/`), `blocks/` for composed pieces reused across pages (grouped by domain, e.g. `blocks/post/`) and `providers/` for context providers. A layout stays in the `layout.tsx` of its route or route group, with its private parts in a `_components/` folder next to it. Parts shared only by the pages of one route group live in that group's `_components/` (e.g. `(pages)/(auth)/_components/`), while a helper that isn't a component or a form's action sits at the root of the route or group it serves.
- Global styles live in `src/app/styles/globals.css`.
- Anything that is not frontend-exclusive, such as `src/tests`, sits directly under `src`, as a sibling of `app`.
- Server code is layered and imports only flow down, `app` → `entry` → `dtos`/`models` → `repositories` → `infra`, which ESLint enforces:
  - `src/entry/`: adapts Server Components and Server Actions to the models, with the wrapper every form's Server Action goes through (`form-action.ts`) and the per-request session (`session.ts`).
  - `src/models/<domain>/`: business rules (`model.ts`, with the `<domain>Model` export at the end of the file) and Zod schemas (`schema.ts`, also imported by client forms). A model validates its input and throws the errors from `src/infra/errors.ts`.
  - `src/infra/`: auth, database, email and the error classes.
  - `src/constants/`: values used by more than one domain or by a layer below the models, such as user roles and password bounds. A value of one domain lives in `src/models/<domain>/constants.ts`.
  - `src/repositories/<domain>-repo.ts`: the queries on our own tables, called only by models, with the `<domain>Repo` export at the end of the file. `src/dtos/` is added with its first use.
- `action.ts` (`'use server'`) is only for mutations; a Server Component's data reads go in `data.ts`.

### Forms

- **React Hook Form** with the model's **Zod** schema, submitted to **Server Actions** with the typed values. Each form has an `action.ts` and a `<name>-form.tsx` in its route's `_components/`.
- The action wraps the model call in `formAction` (`src/entry/form-action.ts`), which turns validation errors into field errors, `AppError`s into a form message with what to do next, and anything unexpected into a generic message.
- The client form spreads the `field` and `formProps` returned by `useFormAction` (`src/app/hooks/use-form-action.ts`) on `FormField` and `<form>`, plus `FormMessage` and `SubmitButton`; the page wraps it in `FormCard`. All of them live in `src/app/components/ui/custom/`, along with `FieldFrame`, for controls other than a text input. Forms need JavaScript, validate on the client and show server errors on the field they belong to. While an action runs, its button says what it is doing in the gerund ("Salvando...", the required `pendingLabel`).

### Database

- **Postgres** with **Drizzle ORM** (`drizzle-orm`/`drizzle-kit` on the `1.0.0` release candidate) and the `pg` driver, so the same code runs against the local container and Neon.
- Everything infrastructure-related lives in `src/infra`: `compose.yml` for the local services, `scripts/` for the startup helpers, `realtime.ts` for the Redis pub/sub and `database/` for the client (`client.ts`), the schema (`schema.ts`) and the generated migrations (`migrations/`).
- Tables are declared with `snakeCase.table(...)`, so camelCase keys map to snake_case columns.
- Change the schema, then run `pnpm migrations:generate --name <name>` and commit the generated folder. Never edit an applied migration.
- The seed scripts (`src/tests/seed/`, `pnpm db:seed*` and `pnpm db:reset`) only run against `localhost`. They insert verified accounts sharing one password and append the credentials to the git-ignored `seed-credentials.md`; classes, characters and awards go through the models.
- XP, HP and coins only change through `ledgerModel` (`src/models/ledger/`): each change adds an entry to `ledger_entries`, which is never updated or deleted, and updates the balances cached on `enrollments` in the same transaction.
- Each class has its own behaviors (`behaviors`), seeded with a default list when the class is created and managed by the teacher at `/professor/turmas/[id]/comportamentos`. Removing one keeps the row (`removed_at`), since ledger entries point to it.
- Each class has its own consequences (`consequences`), seeded and removed the same way and managed at `/professor/turmas/[id]/consequencias`. A student with no HP gets one drawn at `/professor/turmas/[id]/alunos/[student-id]/sorteio`, which restores the HP.
- Each class can split its students into teams (`teams`, `enrollments.team_id`), managed at `/professor/turmas/[id]/equipes` and assigned on the roster ("Trocar equipe"). When an entry takes a student's HP to zero, each active teammate loses `TEAM_FALL_DAMAGE` HP in the same transaction, as `team_damage` entries reversed together with it. A student sees the teammates' level and HP at `/aluno/turmas/[id]`, and the ranking page adds the teams by the sum of their XP.
- Each class has its own random events (`random_events`), seeded and removed the same way and managed at `/professor/turmas/[id]/eventos`. The teacher draws the event of the day at `/professor/turmas/[id]/eventos/sorteio`, which applies its XP, HP and coins to every active student as one batch, undone with "Desfazer" like an award. The event itself isn't stored, only the batch.
- Each class has its own boss battles (`boss_battles`, `boss_questions`), managed at `/professor/turmas/[id]/batalhas`: a battle has the boss HP and the reward of the victory, and holds an ordered bank of questions with 2 to 4 options and one right answer. Removing either keeps the row (`removed_at`). The teacher plays a battle live at `/professor/turmas/[id]/batalhas/[battle-id]/ao-vivo`, on the projector, and the students answer at `/aluno/turmas/[id]/batalha` (`boss_battle_sessions`, `boss_battle_answers`): when the teacher reveals the answer, each right one takes 1 HP from the boss and each wrong one costs the student HP (`boss_damage`), and defeating the boss gives its reward to every student who answered (`boss_reward`).
- Each class has its own powers (`powers`), one set per character class, seeded and removed the same way and managed at `/professor/turmas/[id]/poderes`. A disabled power stays listed for the teacher and is hidden from the students, who see the enabled powers of their character class at `/aluno/turmas/[id]`, locked below their minimum level.
- Each class has its own rewards (`rewards`), seeded and removed the same way and managed at `/professor/turmas/[id]/recompensas`. A student buys one at `/aluno/turmas/[id]`, which debits the coins at once and creates an order (`reward_orders`) that the teacher delivers or cancels, with a refund, at `/professor/turmas/[id]/entregas`.
- Each class has its own missions (`missions`), managed at `/professor/turmas/[id]/missoes`: a sequence of objectives (`objectives`), in the order the teacher sets, each with a story, an optional due date, a reward in XP and coins and a late penalty in coins and HP. A mission is a draft, hidden from the students, until the teacher publishes it, and it never goes back to draft. A student follows the published missions at `/aluno/turmas/[id]/missoes`, where each objective opens once the previous one was sent, and sends it there (`objective_submissions`), and the teacher approves it, which pays the reward with a `quest_reward` entry and, for a late one, a `quest_penalty`, or returns it with a comment at `/professor/turmas/[id]/missoes/entregas`. An activity done in class is completed by the teacher for the selected students, without a submission. A mission can be copied to another class of the same teacher, as a draft with its objectives and without the submissions.
- Each enrollment carries the student's character (class, appearance and equipped items), empty until the student chooses it at `/aluno/turmas/[id]`. After that only the teacher changes the class, from the roster; the student keeps changing the appearance.
- Cosmetic items are global (`ITEM_CATALOG` in `src/models/item/constants.ts`, next to the sprite manifest) and owned by the account (`owned_items`): a student buys one at `/aluno/turmas/[id]` with the coins of that class (an `item_purchase` entry, without approval or refund) and equips it in any class where the character class and level allow it, one item per slot. The teacher closes or opens the item shop of a class at `/professor/turmas/[id]/recompensas` (`classes.item_shop_enabled`).
- The teacher awards a behavior to one or more students on the class page. The entries of an award share a `batchId`, and "Desfazer" reverses them all with `reversal` entries, level bonuses included.
- The screens of a class learn that something changed through Server-Sent Events (`/api/turmas/[id]/eventos`, `useClassEvents` in `src/app/hooks/`): after each change to the ledger, a power request, a reward order, a mission submission, the board or a boss battle, `classEventModel` publishes a signal without data on the class channel in Redis, and only the class teacher and its enrolled students can listen to it. Each screen of a class that shows those values renders `ClassEventsRefresh`, which refreshes the route on the signals it cares about.
- Each class has a message board (`class_messages`), closed by default (`classes.chat_enabled`): the teacher opens it, posts and moderates at `/professor/turmas/[id]/mural` (removing any message and muting a student, `enrollments.chat_muted_at`), and the students read it and post plain text at `/aluno/turmas/[id]/mural`, at most a few messages a minute. A removed message stays in the table, visible only to the teacher. An objective can also have its own discussion (`objectives.discussion_enabled`, off by default, and `class_messages.objective_id`), shown under it on both mission pages once the student reaches it, with the same moderation and independent of the board.
- A student follows their level, XP, HP and coins at `/aluno/turmas/[id]` and their own entries at `/aluno/turmas/[id]/historico`. The ranking of a class by XP is always at `/professor/turmas/[id]/ranking` for the teacher, who decides whether the students see it too (`classes.ranking_visible`, off by default). The ranking counts only the XP of the current season: the teacher starts a new one there (`ranking_seasons`), which freezes the final ranking of the last one in `ranking_season_standings`; levels and balances never reset.

### Auth and email

- **Better Auth** with the Drizzle adapter (`relations-v2`, since Drizzle is on `1.0.0`). The config lives in `src/infra/auth.ts` and its tables (`users`, `sessions`, `accounts`, `verifications`) in `src/infra/database/schema.ts`, written by hand in our `snakeCase.table` style from the output of `pnpm dlx auth@latest generate`.
- Every account has a fixed `role` (`teacher` or `student`) that the client can never set: the server flow behind each sign-up page sets it (`withSignUpRole` in `src/infra/auth.ts`), and any other sign-up creates a teacher.
- Every account has a valid email, verified before its first sign-in. Students also pick a username (Better Auth `username` plugin) and can sign in with either; `/entrar` takes an email or a username in the same field.
- Teachers land on `/professor` and students on `/aluno`, and `/` shows the landing page to a signed-out visitor and redirects a signed-in user to their dashboard. Each page of those areas, and its layout, calls `requireRole(role)` (`src/entry/session.ts`), which redirects a signed-out user and a user of another role.
- Signing up requires accepting the terms (`/termos`) and the privacy policy (`/privacidade`), and `users.terms_accepted_at` records when. Their controller name, contact email and update date live in `src/app/(pages)/(legal)/legal-info.ts`.
- The verification link can be resent from the sign-up success message and from `/entrar`, once every 60 seconds per email or username (`verification_resends`).
- A student has 10 attempts with a wrong join code every 15 minutes.
- A teacher restores an archived class at `/professor/turmas/arquivadas`, with its students and join code.
- A teacher invites students to a class by email at `/professor/turmas/[id]/alunos/novo`; the invite link (`/convite`, 7 days) sets the password, records the terms acceptance and verifies the email.
- Each account can be deleted at `/professor/conta` or `/aluno/conta` ("Minha conta" in the header), with the password or, for an account without one, a sign-in from the last 24 hours. A teacher's classes go with them, and a teacher deletes the account of a student they invited from the class page while the student is in no other teacher's class.
- Google sign-in is optional (see [Google sign-in](#google-sign-in)). Signing in with Google never creates an account, only the sign-up pages do (keeping the name and email, not the picture), and Google links to an existing account only when both sides verified the same email. "Formas de entrar" on the account page connects Google explicitly, under any email, and disconnects a method while the account keeps another.
- The auth pages (`/cadastro` with the role choice, `/cadastro/professor`, `/cadastro/aluno`, `/entrar`, `/esqueci-a-senha`, `/redefinir-senha`) call the `authenticationModel` (which wraps `auth.api`) from Server Actions; `src/app/api/auth/[...all]` serves the links sent by email.
- Emails go out over SMTP with `nodemailer` (`src/infra/email/`): Mailpit locally, Resend's SMTP when `RESEND_API_KEY` is set.

### Styling and UI

- **Tailwind CSS v4** through `@tailwindcss/postcss`.
- **shadcn/ui** (style `base-nova`, base color `neutral`, `lucide` icons) on top of [Base UI](https://base-ui.com), with `class-variance-authority` and the `cn()` helper from the `cn` package. It's the component library of choice: reach for a shadcn component before writing one from scratch. Components land in `src/app/components/ui/shadcn/`; add more with `pnpm shadcn:add <name>`.
- **Default colors as they come:** the shadcn tokens and the Tailwind palette aren't retinted. Use the tokens (`bg-background`, `text-muted-foreground`, ...) for surfaces and text, and pick an existing palette color (e.g. `teal-500`) instead of a custom shade.
- **Retro 8-bit identity, full retro:** `Press Start 2P` for every text (`--font-sans`, `--font-mono` and `--font-heading`), with no modern font mixed in, plus the `retro`, `pixelated` and `pixel-border` utilities in `globals.css`.
- **Game tokens** `--hp`, `--xp`, `--coin`, `--class-warrior`, `--class-mage` and `--class-healer` (Tailwind palette colors, both themes), used as `bg-hp`, `text-coin`, ...
- **8-bit components** in `src/app/components/ui/8bit/` are hand-ported from [8bitcn](https://github.com/theorcdev/8bitcn-ui) (MIT) onto Base UI, with a credit comment in each file, and are what pages build on. A port wraps our shadcn component only when the upstream one wraps shadcn. 8bitcn is built on Radix, so it's never installed through the shadcn CLI. Ports avoid `'use client'` unless they can't work without it.
- **8bitcn blocks first:** before building a page or section, check the [8bitcn blocks](https://www.8bitcn.com/docs/blocks) and port the matching one (source at `https://8bitcn.com/r/<block>.json`) onto our components and conventions, keeping its structure and spacing.
- **Avatar:** LPC pixel art imported by `pnpm sprites:import` into `public/sprites/lpc/`, recolored at import time, with the generated manifest in `src/models/avatar/manifest.ts`, and stacked and animated with CSS by `CharacterAvatar`. Every asset is credited at `/creditos`.
- **Mission maps:** backgrounds composed from LPC terrain tiles by the same `pnpm sprites:import` into `public/sprites/maps/`, with the generated manifest in `src/models/mission/map-manifest.ts`, also credited at `/creditos`.
- **Gameplay animations** with [Motion](https://motion.dev): the class screens compare the stats of each render with the ones before (`useStatChanges`) and animate the avatar, the floating numbers, the level-up and the draw roulette, all of them reduced under `prefers-reduced-motion`.
- **Sound effects:** chiptune sounds synthesized with jsfxr by `pnpm sounds:generate` into `public/sounds/` (CC0, credited at `/creditos`), played on XP, HP, level and coin changes on the draw result and at the end of the timer, and muted per browser from the header.
- **Dark mode** follows the system preference (`prefers-color-scheme`).
- Links that look like buttons stay `<a>`/`Link` elements styled with `buttonVariants(...)` (or `linkButtonVariants(...)` from `ui/8bit/button`), never rendered through `Button`.

### Linting and formatting

- **ESLint** (flat config) extends `eslint-config-next` and adds the `unicorn`, `simple-import-sort`, `tailwindcss`, `promise` and `prefer-arrow-functions` plugins, plus `@eslint/json` and `@eslint/markdown`.
- **Prettier** with single quotes, no semicolons and no trailing commas. Indentation and whitespace are enforced by `.editorconfig`.
- **cspell** checks the spelling of the whole repository in English and pt-BR (`cspell.json`). Legitimate terms go in `.cspell/project-words.txt`, one per line.
- Scripts: `pnpm eslint:check`, `pnpm eslint:fix`, `pnpm prettier:check`, `pnpm prettier:fix`, `pnpm spell:check` and `pnpm type-check`.

### Code comments

- Comments only record why a decision was made, ideally with a reference (docs, issue or upstream bug), never what the code does. They are written in English.

### Testing

- **Unit tests:** Vitest with `jsdom` and Testing Library, next to the code they test. Run `pnpm test` (once) or `pnpm test:watch`.
- **Integration tests:** Vitest in `node`, in `src/tests/integration`, calling the models against the local Postgres, Mailpit and Redis. Run `pnpm test:integration`, which starts the services first. Shared helpers, including the test data generated with [Faker](https://fakerjs.dev), live in `src/tests/orchestrator.ts`.
- **E2E tests:** Playwright (Chromium) in `src/tests/e2e`. Run `pnpm test:e2e` or `pnpm test:e2e:ui`. The dev server starts automatically and compiles each route on its first request, so assertions wait up to 15s. Tests that need an email read it from Mailpit through the orchestrator.
- Only the logic we wrote is tested, not library or framework behavior.

### Git hooks and CI

- **Husky hooks:**
  - `pre-commit` runs `lint-staged` (Prettier, ESLint, cspell and `vitest related` on staged files).
  - `commit-msg` adds the emoji prefix and runs `commitlint`.
  - `pre-push` runs `pnpm type-check`, `pnpm test:integration` and `pnpm test:e2e`.
- **Commit messages** are written in English, in the imperative mood and lowercase, with a semantic prefix, for example `✨ feat: add product page`. Typing `feat: ...` is enough, since the hook adds the emoji.
- **Branches:** work for each issue goes on a new branch named `<scope>/<title>#<issue>`, where `<scope>` is the commit prefix without the emoji, for example `feat/home-page#3`. For very specific work, add an optional target in parentheses (a page, component or other area), for example `fix(card)/focus-ring#7`. Nothing for an issue is committed directly to `main`.
- **Issues** are created from the **Task** template (`.github/ISSUE_TEMPLATE/task.md`). Tick every completed checklist item in the issue body before closing it.
- **GitHub Actions** (`.github/workflows/ci.yml`) runs on every pull request: commitlint, type-check, ESLint, Prettier, cspell, unit, integration and E2E tests.

### AI assistant setup

- `AGENTS.md` (imported by `CLAUDE.md`) documents the project conventions for coding agents.
- `.mcp.json` configures the `context7` (library docs) and `playwright` MCP servers.
- `.claude/` contains a `new-component` skill for adding shadcn or shared components, a `review-copy` skill that reviews naming, comments, test descriptions and UI copy, a `ui-reviewer` subagent that reviews UI semantics and accessibility, and a `settings.json` that asks for confirmation before every `git commit`.
- `.agents/skills/` holds third-party agent skills installed by the Marketplace integrations (`neon` and `neon-postgres` by Neon; `resend`, `resend-cli`, `react-email`, `email-best-practices` and `agent-email-inbox` by Resend), symlinked into `.claude/skills/` and pinned in `skills-lock.json`. They're vendored as they come, so ESLint, Prettier and cspell ignore them.

#### Context7 API key

`.mcp.json` reads the key from the `CONTEXT7_API_KEY` environment variable (`"Authorization": "Bearer ${CONTEXT7_API_KEY}"`), so it never lands in the repository. Claude Code expands the variable on startup.

1. Generate an API key in the [Context7](https://context7.com) dashboard.
2. Set the variable using one of these options:
   - **Shell (all projects):** export it in your shell profile. In fish, run `set -Ux CONTEXT7_API_KEY <your-key>`. In bash or zsh, add `export CONTEXT7_API_KEY=<your-key>` to `~/.bashrc` or `~/.zshrc`.
   - **This project only:** add it to `.claude/settings.local.json`, which is git-ignored:

     ```json
     {
       "env": {
         "CONTEXT7_API_KEY": "<your-key>"
       }
     }
     ```

3. Restart Claude Code and run `/mcp` to check that `context7` is connected.

Never put the key in `.mcp.json` or in `.claude/settings.json`, since both are committed.

## License

[MIT](./LICENSE). The avatar sprites in `public/sprites/lpc/` and the mission maps in `public/sprites/maps/` keep their own licenses (CC-BY, CC-BY-SA, GPL or OGA-BY per piece), listed with their authors at `/creditos`.
