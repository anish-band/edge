# EDGE: status

## After phase 3 (Gut Check end to end)

**Done**
- Engine: 34 verified templates (20 Gut Check, 14 traps), each checked against a 200k-trial Monte Carlo across 200 seeds (`npm test`).
- Scoring calibrated with simulated players: sharp ≈ 70, random ≈ 20 (`PROB_K = 85`, `EV_K = 120`).
  The spec's example constant (25) can't separate a sharp player from a random one; the test documents the player models.
- Bet sizing and market engines, with Kelly/half-Kelly/all-in bots and a bot trader. Both score *expected* outcomes,
  so luck doesn't change your score.
- `dailyPuzzle(dateKey)`: deterministic and evenly spread. No-repeat windows: Gut Check 8 days, traps 12 days, market quantities 7 days.
  The 14-day rule needs 15 traps and about 30 Gut Check templates; phase 9 adds more.
- Visual system at `/styleguide`; colourblind mode.
- `/practice`: endless random Gut Checks with the full reveal: 20 visible trials, then a worker-run 50k-trial convergence chart,
  then the truth snaps in, the score counts up, and the why panel and Twin follow. Animations skip on tap.

**Rough**
- Practice picks templates uniformly at random (adaptive Elo comes in phase 7).
- Trial cells for continuous problems show a label instead of a picture.
- The chart's "truth" label can overlap the converging line.

**Playtest**
- Does the reveal feel good at ~3 s? Is tap-to-skip discoverable?
- Is the steep probability scoring (85 points per log-odds unit) too harsh near 50%? Guessing 40% when the truth is 50% scores 66.
- EV inputs on wide ranges (log-scale slider): usable one-handed?

## After phase 6 (Daily mode)

**Done**
- Bet Sizing and Make a Market are playable in Practice (`/practice?mode=bet|market`).
- Daily (`/daily`): 5 rounds seeded from the UTC date, with difficulty pips and a 20 s ×1.2 gut bonus on the Gut Check rounds.
- One attempt per day. Answers persist at *commit*, so reloading during a reveal can't be used to peek and retry,
  and Bet Sizing resumes at the next unplayed bet.
- First visit goes straight into round 1 with the single intro line.
- End screen: swinging edge meter (edge = sum of round points), per-round results, trap verdict, streak and freezes,
  brag moments with one-tap share, spoiler-free share text (colourblind squares 🟦⬜🟧), a 1200×630 PNG card,
  countdown to the next puzzle, and "Keep practicing" aimed at the weakest round.
- Streaks: earn 1 freeze per 7 days (max 2), spent automatically to cover missed days. Unit tested.
- Archive (`/archive`) replays any past Daily with no streak or crowd effect.
- OG/Twitter tags and a static `public/og.png`, rendered with the share-card code (`scripts/make-og.mjs`).
- Playwright: full Daily at 375px reaching a working share screen; archive replay.

**Rough**
- Percentile and "X% fell for it" are hidden until the crowd backend lands (phase 8).
- "Keep practicing" passes a concept to Practice, but Practice doesn't filter by it yet (phase 7).
- Set `VITE_SITE_URL` to the real domain before deploying, or the OG image URLs will be wrong.

**Playtest**
- Total Daily time: it should be 3–5 minutes for a real person. Bet Sizing with 8 bets may be the long pole.
- Does a single Twin feel worth it in the Daily, or do people skip straight to Next?
- Is the share grid readable in X/iMessage previews?
