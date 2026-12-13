# EDGE

A daily game for probability gut-feel. Commit a gut answer, watch a live simulation converge on the truth, and find your edge.
It covers probability, expected value, bet sizing and market making: the maths behind quant interview prep, learned by playing.

- **Daily**: five rounds, the same for everyone (UTC date): two Gut Checks, Bet Sizing, Make a Market and The Trap.
- **Practice**: endless and adaptive (per-concept Elo), with Mixed and Weak Spots modes.
- **Notebook**: one card per concept with an interactive visual, a mastery meter and your calibration bias.

Every answer is computed by code (closed form, dynamic programming or a Markov-chain solve) and checked against a
200,000-trial Monte Carlo in CI. Nothing is hardcoded, and there are no runtime LLM calls.

## Run it

```sh
npm install
npm run dev            # http://localhost:5173
```

| Command | What it does |
| --- | --- |
| `npm test` | Engine tests: Monte Carlo verification of every template, scoring calibration, daily determinism, Elo, streaks, backend handler |
| `npm run e2e` | Playwright smoke tests at 375px (needs `npx playwright install chromium` once) |
| `npm run lint` / `npm run typecheck` | oxlint / TypeScript |
| `npm run build` | Static build into `dist/` |
| `npm run crowd:mock` | Local crowd backend on :8787 (`SEED=1` adds 400 simulated players for today) |

Routes: `/` home, `/daily`, `/daily?date=YYYY-MM-DD` (archive replay), `/archive`, `/practice?mode=mixed|weak|gut|bet|market[&concept=…]`, `/notebook`, `/styleguide`.

### With the crowd backend locally

```sh
SEED=1 npm run crowd:mock                       # terminal 1
VITE_CROWD_URL=http://localhost:8787 npm run dev   # terminal 2
```

Without `VITE_CROWD_URL` the game runs fully offline and the crowd UI (histograms, percentile, trap stat) simply hides.

## Deploy

### Frontend (any static host)

`npm run build` produces `dist/`. Set these at build time:

- `VITE_SITE_URL`: your public URL, used for OG/Twitter image URLs (e.g. `https://edge.yourdomain.com`).
- `VITE_CROWD_URL`: the Worker URL (optional).

SPA fallbacks are included for Cloudflare Pages / Netlify (`public/_redirects`) and Vercel (`vercel.json`).

### Crowd backend (Cloudflare Worker + D1)

One-time setup, after `npx wrangler login`:

```sh
cd server
npx wrangler d1 create edge-crowd     # copy the printed database_id into server/wrangler.toml
```

Then, and for every later deploy:

```sh
npm run crowd:deploy                  # applies migrations and deploys the Worker
```

Then rebuild the frontend with `VITE_CROWD_URL=https://edge-crowd.<your-subdomain>.workers.dev`.

**API**

- `POST /answers {day, round, deviceId, value}`: one answer per device per round per day (rounds 0–4; round 5 is the final edge score).
- `GET /stats?day=&round=&deviceId=`: histogram, median, % within 5% of the truth, % who fell for the trap, and this device's percentile.
  Returns 403 until that device has answered the round, so there are no spoilers.
- `POST /events {day, name}`: aggregated daily counters only (`daily_complete`, `share`, `twin`, `practice_session`).

**Privacy**: device ids are random UUIDs in localStorage. IPs are only hashed (with a per-minute salt) for rate limiting and never stored.
There are no accounts and no personal data.

## Layout

```
src/engine/        pure TS: PRNG, templates, scoring, bets, market, daily schedule, Elo (no DOM)
src/engine/templates/  parameterised problem families; each exports exact(), simulate(), explain()
src/modes/         Gut Check, Bet Sizing, Make a Market UIs
src/screens/       Home, Daily, end screen, Practice, Notebook, Archive, Styleguide
src/worker/        Web Worker that runs the 50k-trial reveal simulation
server/            crowd backend: shared handler, D1 Worker entry, in-memory mock, migrations
e2e/               Playwright smoke tests
```

### Adding a template

Export a `defineTemplate({...})` with `generate`, `exact`, `simulate`, `explain` (ending on a step whose `value` equals
`exact`) and `insight`, then add it to `src/engine/templates/index.ts`. `npm test` verifies it against Monte Carlo across
200 seeds and the full difficulty range. A template that fails doesn't ship.
