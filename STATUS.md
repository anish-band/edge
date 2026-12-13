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
