# WaschEngel Express Games

Mobile-first mini-game website for WaschEngel car wash customers. A customer scans
the QR code, enters a display name, plays one of five games and lands on a shared
leaderboard. No accounts, no app install.

**Games (home screen order):** WaschEngel Memory Match (45 s, NEW), WaschEngel Sudoku
(Easy/Medium/Hard, 10 min, NEW), WaschEngel Snake (60 s), Bubble Pop Challenge (30 s),
Interior Cleaning Challenge (45 s). Game ids: `memory_match`, `sudoku`, `snake`, `bubble`, `interior`.

**Stack:** Next.js 16 (App Router) · TypeScript · Tailwind CSS 4 · Supabase Postgres · Vercel.
Games are plain 2D: HTML5 Canvas (Snake, Interior) and CSS animations (Bubble Pop).

---

## Project structure

```
src/
  app/
    page.tsx                  Home: logo, welcome, name entry, game cards, leaderboard link
    games/page.tsx            Game selection
    play/[game]/page.tsx      Game screen (memory_match | sudoku | snake | bubble | interior)
    leaderboard/page.tsx      Leaderboards per game, This Week / All Time
    api/players/route.ts      POST  register display name -> player id + secret token
    api/sessions/route.ts     POST  start a game (server records the start time)
    api/scores/route.ts       POST  submit a finished attempt
    api/leaderboard/route.ts  GET   top 10 + the current player's best
  components/
    GameScreen.tsx            Shared flow: intro -> 3-2-1 -> play -> result, shared timer
    Hud.tsx                   Shared timer, score and progress components
    ResultView.tsx            Result screen + score submission state
    LeaderboardView.tsx       Leaderboard UI
    Logo.tsx, Art.tsx, Bubbles.tsx, GameCard.tsx, ScreenHeader.tsx
    MemoryArt.tsx             Memory card illustrations + menu icons (original SVG)
  games/
    SnakeGame.tsx  BubblePopGame.tsx  InteriorCleanGame.tsx  interiorScoring.ts
    MemoryMatchGame.tsx  memoryEngine.ts     Memory Match UI + layout/replay/scoring
    SudokuGame.tsx  sudokuEngine.ts          Sudoku UI + generator/solver/scoring
    verified.ts               Shared "server recomputes the score" logic (Memory, Sudoku)
  lib/
    games.ts                  Game durations + scoring rules (mirrors the DB `games` table)
    validation.ts             Name validation + score plausibility checks
    client/api.ts, player.tsx Browser API client + remembered player
    server/                   Supabase store, dev in-memory store, security helpers
  i18n/en.ts                  ALL user-facing text (add de.ts later for German)
supabase/
  migrations/20261130000000_init.sql   Tables, indexes, RLS, trusted functions
  migrations/20261201000000_memory_match_sudoku.sql   Adds the two new game ids (additive)
  tests/db_checks.sql                  Database tests (anti-cheat, RLS, leaderboards)
tests/
  validation.test.ts          Unit tests
  newGames.test.ts            Memory/Sudoku unit tests (shuffle, replay, uniqueness, scoring)
  e2e/smoke.mjs               Plays the original three games in a phone-sized browser
  e2e/newGames.mjs            Plays Memory Match + Sudoku, home order, sound, 5 leaderboards
public/waschengel-logo.webp   Official logo (background removed, artwork unchanged)
```

## Sound

`src/lib/client/sound.ts` is a small reusable sound system. All effects (clicks, countdown,
collect, pop, wipe, combo, completion, new high score) are synthesised with the Web Audio API,
so there are no audio files to download or license. Audio is only started inside a user
gesture (iOS Safari / Chrome autoplay rules), the ON/OFF toggle (`components/Sound.tsx`) is
remembered in `localStorage`, and a compressor keeps overlapping sounds soft.
Note: on iPhones the hardware silent switch also mutes web audio.

## How scores are protected

- The browser never talks to Supabase. Only the Next.js server does, with the service
  role key, which lives only in server environment variables.
- Row Level Security is enabled on every table and `anon` / `authenticated` have no access
  to players, sessions or scores. All writes go through `SECURITY DEFINER` functions that
  only `service_role` may execute.
- When a player registers they get a random secret token (stored on the phone, only its
  SHA-256 hash is stored in the DB). Every game start/submit must present it, so nobody can
  post scores under someone else's name.
- Each game starts with a **server-issued session** that records the start time. On submit,
  `submit_game_score` checks: session belongs to the player, is used only once, is not
  older than 15 minutes, the claimed duration fits the real elapsed time, the score is a
  valid step (e.g. multiples of 10 in Snake), and the score is achievable in the time
  actually played (`max_points_per_second * seconds + flat_bonus`, capped at `max_score`).
- **Memory Match and Sudoku never trust the browser's score.** The server derives the card
  layout / puzzle from the session id when the game starts, and on submit it replays the
  player's taps (Memory) or checks the finished grid against the puzzle's unique solution
  (Sudoku), then computes the score itself from those moves and the server clock
  (`src/lib/server/verifiedScores.ts`). Incomplete or wrong grids score 0, a Sudoku solved
  in under 30 s is rejected, and the database limits above still apply on top.
  Limitation: a determined cheater with a script can still read the layout/puzzle in the
  browser and play perfectly; the score can never exceed what a perfect real game earns.
- Rate limits: 8 game starts per player per minute; 30 new names per IP per hour
  (IP stored only as a salted hash).
- Every attempt is inserted as its own row. Nothing is ever overwritten; leaderboards show
  each player's best score, the history stays in `game_scores`.

---

## Levels and €5 voucher (Level 3)

Every game has three levels (rules in `src/lib/levels.ts`). The intro screen says
"Reach Level 3 and win a €5 car wash discount voucher!", the HUD shows the level and a
progress bar, and each new level shows a "LEVEL UP" overlay.

| Game | Level 2 | Level 3 (voucher) | Gets harder by |
|---|---|---|---|
| Memory Match | 300 (3 pairs) | 600 (6 pairs) | wrong pairs flip back faster |
| Sudoku | half the empty cells filled | puzzle solved | (chosen puzzle difficulty) |
| Snake | 60 | 150 | faster hose, 3 then 6 traffic cones (crash = game over) |
| Bubble Pop | 150 | 350 | faster, shorter-lived, smaller bubbles, more dirty ones |
| Interior Clean | 250 | 600 | smaller sponge |

**Vouchers are issued only by the server.** After `submit_game_score` has accepted the
score (and Memory/Sudoku were recomputed from the moves), `/api/scores` calls the database
function `issue_reward`, which re-reads the stored score and compares it with `reward_rules`.
Rules: one voucher per player and per device (httpOnly cookie) every 30 days, at most 15
per IP per 24 h, valid for 30 days, code format `WE-XXXX-XXXX`. If issuing fails, the score
is still saved. Players see their vouchers at `/voucher` (also a banner on home/games).

**Staff page:** `/staff` (not linked anywhere). Log in with `STAFF_PIN`, type or paste the
code, check it, then "Mark as redeemed". Redeeming is atomic, so a code can only be used
once; 10 wrong PINs lock that IP for 15 minutes.

Migration: `supabase/migrations/20261202000000_rewards.sql` (adds tables/functions only).
Tests: `npm test`, `npm run test:db`, `npm run test:e2e:rewards`.

---

## Local development

```bash
npm install
npm run dev          # http://localhost:3000
```

Without Supabase variables the dev server uses an **in-memory store** (same validation
rules, data lost on restart). In production the app refuses to run without Supabase
unless `ALLOW_MEMORY_STORE=1` is set (only for testing).

To test on your phone on the same Wi-Fi: `npm run dev -- -H 0.0.0.0`, then open
`http://<your-computer-ip>:3000`.

### Tests

```bash
npm test             # unit tests (name validation, score caps, interior scoring)
npm run lint         # TypeScript type check

# Database tests against a local Postgres (needs psql/createdb):
npm run test:db

# End-to-end in phone-sized Chromium (iPhone 14 + Pixel 7):
npm run build && ALLOW_MEMORY_STORE=1 npm start &
npm i --no-save playwright && npx playwright install chromium
npm run test:e2e     # or BASE_URL=https://your-preview.vercel.app npm run test:e2e
npm run test:e2e:new # Memory Match, Sudoku, home order, sound toggle, 5 leaderboards
```

---

## Supabase setup

1. Create a project at <https://supabase.com> (region: Frankfurt `eu-central-1` is closest).
2. Open **SQL Editor**, paste the whole of
   `supabase/migrations/20261130000000_init.sql` and click **Run**.
   (Or with the CLI: `supabase link --project-ref <ref>` then `supabase db push`.)
   Then run `supabase/migrations/20261201000000_memory_match_sudoku.sql` the same way
   (adds Memory Match and Sudoku; safe to run twice, existing data untouched).
3. Check **Table Editor**: `games` (5 rows), `players`, `game_sessions`, `game_scores`
   should exist, each with RLS enabled.
4. Go to **Project Settings → API** and copy:
   - Project URL → `SUPABASE_URL`
   - `service_role` key (or the new **secret** key `sb_secret_…`) → `SUPABASE_SERVICE_ROLE_KEY`

   Never put this key in a `NEXT_PUBLIC_` variable or in the repository.
   The anon/publishable key is not needed at all.

Change a game's duration or score limits: update both `src/lib/games.ts` and the
`games` table (add a new migration).

## Environment variables

| Name | Where | Value |
|------|-------|-------|
| `SUPABASE_URL` | Server | `https://<project-ref>.supabase.co` |
| `SUPABASE_SERVICE_ROLE_KEY` | Server, secret | service_role / secret key (`SUPABASE_SECRET_KEY` also accepted) |
| `RATE_LIMIT_SALT` | Server, secret | any long random string, e.g. `openssl rand -hex 32` |

Copy `.env.example` to `.env.local` for local use with a real database.

## Deploy to Vercel

1. <https://vercel.com/new> → import `ashirpvt-tech/express-games`.
   Framework preset: **Next.js** (auto-detected). No build settings to change.
2. **Settings → Environment Variables**: add the three variables above for
   *Production* and *Preview*.
3. Deploy. Open the URL on your phone: enter a name, play a game, check the
   leaderboard, and confirm the row appears in Supabase → `game_scores`.
4. Optional: **Settings → Domains** → add e.g. `games.waschengel.de`
   (CNAME to `cname.vercel-dns.com` at your DNS provider).

## QR code

- Point the QR code at the **production root URL**, e.g. `https://games.waschengel.de/`
  (or `https://<project>.vercel.app/` until a domain is set up). Use HTTPS.
- Prefer a custom domain before printing: a printed QR code can't be changed later,
  the domain can be re-pointed.
- Optional tracking per location: `https://games.waschengel.de/?src=station1`
  (the app ignores the parameter, but it shows up in Vercel Analytics).
- Use high error correction (level Q or H), at least 3 × 3 cm, dark modules on a light
  background, and test with both iPhone and Android cameras before printing.
