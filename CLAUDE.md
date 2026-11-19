# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev       # start Vite dev server
npm run build     # tsc -b && vite build
npm run lint      # ESLint (errors fail CI; warnings don't)
npm run typecheck # tsc -b only, faster than a full build
npm run gen:types # regenerate src/core/supabase/database.types.ts from the remote schema
npm test                  # Vitest unit tests (single run)
npm run test:watch        # Vitest in watch mode
npm run test:coverage     # unit tests + v8 coverage report in coverage/
```

CI (`.github/workflows/ci.yml`) runs `npm run lint`, `npm run build` (TypeScript errors surface here) and `npm test`. Run `npm run typecheck` and `npm run lint` before finishing a change.

### Unit tests

Vitest + jsdom + React Testing Library, configured in `vitest.config.ts` (extends `vite.config.ts`, so path aliases work). Tests are colocated with the source as `*.test.ts(x)`; shared setup lives in `src/test/setup.ts`. Import `describe`/`it`/`expect`/`vi` explicitly from `vitest` (globals are off). Prefer testing pure logic and hooks; jsdom has no canvas, WebGL, camera or MediaPipe, so fake the narrow slice a unit needs (see `floodFill.test.ts`) rather than the whole API. Shared helpers live in `src/test/`: `supabaseMock.ts` (chainable query builder `queryResult`, `supabaseMock`, `fakeChannel`, `resetSupabaseMock`; wire it in with `vi.mock('<client path>', () => import('@/test/supabaseMockModule'))` since the real client throws without env vars), `pixiStub.ts` (Container/Graphics/Text stand-ins), and `console.ts` (`silenceConsole`). Additional docs: `docs/architecture.md`, `docs/BRAND_BOOK.md`, `docs/CONFIG.md`, `docs/HUB.md`, `docs/CLOTHESLINE.md`, `.github/workflows/CI-CD.md`, `docs/AGENT_WORKFLOW.md`.

### Supabase

```bash
supabase functions deploy <function-name>   # deploy a single edge function
supabase db push                            # apply migrations to remote
```

The client is typed with the generated `Database` type (`src/core/supabase/database.types.ts`), so table and column names are checked by `tsc`. After a migration is applied, run `npm run gen:types` and commit the result with the migration. Don't hand-edit the generated file.

### Environment

Copy `.env.example` to `.env`. Vite only exposes `VITE_`-prefixed vars. Required: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`. Optional tuning: `VITE_SESSION_TIMEOUT_MS`, `VITE_GESTURE_COOLDOWN_MS`, `VITE_IDLE_TIMEOUT_MS`, `VITE_TARGET_FPS`, `VITE_ENABLE_LOGGER`, `VITE_ENABLE_PERFORMANCE_MONITOR`, `VITE_DEFAULT_ORG_ID`, `VITE_CLOTHESLINE_BACKEND` (`local` default | `supabase`; see `docs/CLOTHESLINE.md`).

---

## Git Conventions

Full rules in `docs/GIT_CONVENTIONS.md`. Summary: branch from `dev` as `<type>/<kebab-name>` (e.g. `feature/hub-realtime`, `fix/hub-style`), commit as `<type>: <imperative summary>` (e.g. `fix: prevent accessory clipping`), and open PRs into `dev` titled the same way. Never commit directly to `main` or `dev`.

Work is tracked in GitHub issues. Labeling an issue `agent:ready` runs `.github/workflows/agent.yml`, which has Claude implement it and opens a draft PR from an `agent/<issue>-<slug>` branch. See `docs/AGENT_WORKFLOW.md`. To file an issue, use the `raise-issue` skill (`.claude/skills/raise-issue/`): it writes the body in the agent-ready format, or applies `spec:request` to have `spec.yml` draft the spec from a rough idea. Don't add `agent:ready` unless asked.

---

## Styling

The repo is styled with **Tailwind CSS v4** (via `@tailwindcss/vite`), migrated from CSS Modules. History and gotchas: `docs/TAILWIND_MIGRATION.md`.

**Before styling any new page, feature, component or game UI, read `docs/BRAND_BOOK.md`** and build from its tokens, motifs and existing components (see its "Building a new page or feature" checklist). If a design needs a value the book doesn't cover, add a token to `theme.css` and document it in the book in the same PR instead of hard-coding it.

- Follow `docs/BRAND_BOOK.md` (palette, roles, type, radii, shadows, motifs, voice). Design tokens (colors, fonts, spacing, keyframes) live in `@theme` in `src/styles/theme.css`, not in `src/shared/theme/*.ts`.
- Use tokens, not raw hex/rgba: semantic roles first (`bg-action-discover`, `bg-tape`, `bg-scrim`), palette second (`bg-orange`), opacity modifiers for translucency (`bg-magenta/93`). Brand headings use `tracking-brand` (0.17em) and lowercase copy.
- Components use Tailwind utilities. Do not create `.module.css` files.
- Keep inline `style={{}}` only for runtime-computed values (prefer CSS vars). Pixi code is not part of the migration.
- Preflight is enabled; app-wide defaults live in `@layer base` in `src/styles/tailwind.css`. A keyframe must not animate a property that a utility also sets, and don't mix a utility and an inline `style` for the same property.

---

## Architecture

This is a React + Vite + TypeScript SPA backed by Supabase (PostgreSQL, Auth, Storage, Edge Functions). It has **two distinct rendering contexts**:

- **Kiosk (`/app`)** — full-screen installation on a physical screen, driven by a state machine and computer-vision hand tracking.
- **Mobile (`/user`, `/register`, `/claim/*`)** — lightweight pages opened on a phone via QR code for account creation and profile management.

### Path Aliases (vite.config.ts)

| Alias | Resolves to |
|---|---|
| `@/` | `src/` |
| `@/core` | `src/core/` |
| `@/features` | `src/features/` |
| `@/shared` | `src/shared/` |

### Routes (App.tsx)

| Path | Access | Component |
|---|---|---|
| `/user` | public | `UserLandingPage` |
| `/user/profile` | user | `UserProfileView` |
| `/user/gallery` | user | `UserGalleryPage` |
| `/user/games` | user | `UserGamesPage` (links to scores, candy, bounties) |
| `/user/game-scores` | user | `UserGameScoresPage` |
| `/user/customize` | user | `CustomizeAvatarView` |
| `/user/bounties` | user | `UserBountiesPage` |
| `/user/bounties/catch/:bountyId` | user | `BountyCatchPage` (target scans the hunter's catch code) |
| `/user/messages` | user | `MessagesView` |
| `/register` | public | `RegistrationPage` |
| `/login` | public | `AdminLoginPage` |
| `/select-org` | admin | `OrgSelectorPage` |
| `/app` | admin or kiosk | `AppContainer` (state machine) |
| `/claim/:tokenId` | public | `ClaimPage` |

### Provider Hierarchy (main.tsx → AppContainer.tsx)

```
BrowserRouter
  AuthProvider            ← Supabase auth state (mode: admin | kiosk | user | unauthenticated)
    App (React Router)
      ProtectedRoute
        CvCursorEnabledProvider
          SharedCameraProvider   ← single shared MediaStream for all CV consumers
            StateProvider        ← kiosk app state machine
              AppContainerContent → renders by AppState
              CvCursorOverlay    ← hand-cursor drawn on top
```

### Core Layer (`src/core/`)

- **`auth/`** — `AuthProvider` manages three mutually exclusive modes: `admin` (full access), `kiosk` (read-only, org-scoped via JWT `app_metadata`), `user` (mobile). Route guards: `ProtectedRoute`, `AdminOnlyRoute`, `UserProtectedRoute`. See `auth/KIOSK_AUTH.md` for the full kiosk session flow.
- **`state-machine/`** — Six kiosk states: `IDLE`, `AUTH`, `ONBOARDING`, `HUB`, `DISCOVERY`, `GAMES`. Transitions defined in `appStateMachine.ts`. `useAppState()` / `transitionTo()` drive navigation in the kiosk.
- **`cv/`** — `SharedCameraProvider` owns the camera `MediaStream`. `useCvCursor` (in `cv/cursor/`) runs MediaPipe `HandLandmarker`, maps the palm center to screen coords (EMA-smoothed), and detects pinch clicks. `CvCursorOverlay` renders the visible cursor. Individual features pull `useSharedCamera()` to read the same stream without opening a second device.
- **`supabase/`** — Supabase client singleton plus typed service wrappers (adminAuth, kioskAuth, etc.).
- **`badges/`** — `badgeService.ts` for earning/fetching badges.
- **`monitoring/`** — `ErrorBoundary` component.

### Feature Layer (`src/features/`)

| Feature | Description |
|---|---|
| `discovery/` | Kiosk mode: gesture-based random profile reveal |
| `hub/` | Kiosk mode: browsable profile network rendered with PixiJS (`PixiHub.tsx`) across five rooms joined by doors, with walker collision and a paired-interaction scheduler (see `docs/HUB.md`); `hubService.ts`, `croppedImageService.ts`, `hubRealtimeService.ts` |
| `games/` | Kiosk mode: mini-games (see Games section below) |
| `clothesline/` | Kiosk mode, opened from the hub's main room: photo booth that cuts a visitor's clothes out of a photo (MediaPipe segmentation; face, hair and skin never leave the browser) and hangs them on a community line. Garments can be dragged along the line, claimed by QR and worn on a mii; the hub shows a few. Storage goes through `clotheslineStore` (local IndexedDB by default). See `docs/CLOTHESLINE.md` |
| `registration/` | Mobile: new user sign-up with QR-code entry; `faceCropService.ts` runs MediaPipe face detection to produce cropped avatar images |
| `profile-editor/` | Mobile: edit profile, retake photo, manage accessories; `accessoryService.ts`, `profileService.ts` |
| `user/` | Mobile: `UserProfileView`, `UserGalleryPage`, `UserGameScoresPage`, `CustomizeAvatarView` |
| `messages/` | Mobile: `MessagesView` inbox; messages are sent via claim token flow (`messagesService.ts`) |
| `admin/` | Admin login + org selector (leads to kiosk session mint) |
| `kiosk/` | `RegistrationQRDisplay` — QR code shown on idle screen |
| `claim/` | Token-based claim flow for linking a drawing or sending a message to a user account |

### Games (`src/features/games/`)

Games are registered in `config/gamesConfig.ts` via `GAMES_REGISTRY` — add new games there. Style a game's DOM UI (menus, HUD, results) per `docs/BRAND_BOOK.md`; Pixi drawing mirrors brand hex values (brand book §9, "Rules for contributors"). Shared rendering pattern: a PixiJS `Application` managed by `usePixiApp`, a game-loop hook (`useGameLoop`), and a self-contained engine class under `<game>/game/`.

| Game | Input mechanic | Engine |
|---|---|---|
| `flapflap/` (1P) + `flapflap2p/` (2P) | Arm-flap pose detection (`useArmFlap`) via `usePoseDetection`; 2P assigns players per camera half (`assignPlayers.ts`, `SplitCameraPanel`) | `FlapFlapEngine.ts`, `FlapFlap2PEngine.ts` |
| `drawit/` | Pinch-to-paint on canvas; daily word prompt | `DrawingCanvas.tsx` |
| `bounty/` | Cursor clicks only (DOM, no Pixi): a spin reel lands on a random user with a photo, shows a wanted poster + question, and the player accepts with a claim QR. The hunt happens IRL: the target scans the hunter's catch code on `/user/bounties`. Each person's price rises per catch and the hunter and target split it 50/50 as bounty bucks (each pair pays once); being a target is opt-in (sign-up step `BountyOptInStep`, switch in the edit-profile form; everyone starts opted out). Reaching `BOUNTY_PRIZE_GOAL` ($2,500) issues a one-time prize as a `candy_voucher` with `game_id = 'bounty'`, redeemed on the candy desk sheet (`035_bounty_rewards.sql`) | `BountyGame.tsx`, pure logic in `logic/` |

The registry entry for FlapFlap is `components/FlapFlapLauncher`, a 1P/2P mode-select that renders either game.

Game input hooks read from `cursorStateRef` (the live ref from `useCvCursorEnabled`) inside the PixiJS RAF callback — this avoids React re-renders on every frame.

### Supabase Edge Functions (`supabase/functions/`)

- `mint-kiosk-session` — verifies admin auth, scopes kiosk JWT to an org, returns tokens
- `generate-registration-qr` / `verify-registration-token` — QR-code registration handshake
- `generate-claim-token` / `execute-claim` / `claim-drawing` / `claim-message` — drawing and message claim flows
- `accept-bounty` — Bounty game: turns a `bounty` claim token into a `bounty` row via `accept_bounty()` (no self-targets, one open bounty per hunter/target pair)
- `claim-garment` — clothesline claims: makes the caller the owner of the garments a `garment` token names (goes with migration 034)
- `claim-candy-reward` — Gumball Slice wins: issues a candy voucher (1 per user per day) via `issue_candy_voucher()`
- `candy-desk` — the front-desk Google Sheet's endpoint (shared-secret header, no JWT): lists vouchers (candy coins and bounty prizes, which the sheet puts on separate tabs) and redeems/un-redeems them. Sheet script + setup: `scripts/candy-desk-sheet/`
- `delete-user-account` / `delete-user-images` — account deletion helpers

### Database (`supabase/migrations/`)

Sequential numbered migrations (001–026, then 033–035; 027–032 are in flight on other branches). Current schema includes: `users`, `admin`, `organization`, `image` (profile + gesture photos), `game_score`, `drawings`, claim tokens, `accessories`, `messages`, `candy_voucher` + `reward_config`, `bounty` (033, rewards + opt-out in 035), and the clothesline `garments` table and bucket plus `accessories.equipped_garment_id` (034). RLS policies scope kiosk reads by `auth.jwt() -> 'app_metadata' ->> 'org_id'`.

### CV Gesture System

`useCvCursor` detects two states used throughout the kiosk:
- **Hover** (ready pose): thumb and index open, other fingers closed or half-closed → shows cursor, palm center moves it. It stays up until the hand opens flat or makes a fist, and rides out dropouts for 400 ms
- **Click** (pinch, only while the cursor is up): thumb-tip to index-tip distance under `0.3` × palm length (released above `0.45` ×; see `handGeometry.ts`) → fires click with 300 ms cooldown

Games access the raw `isPinched` field (no cooldown) for continuous paint/drag interactions. FlapFlap ignores flaps while the cursor is visible. Gumball Slice steers with the fingertip from `handTrackRef`, not the cursor.
