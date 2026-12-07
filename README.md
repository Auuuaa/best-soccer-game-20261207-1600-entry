# Neon Strikers — a 5-a-side arcade soccer game

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/Auuuaa/best-soccer-game-20261207-1600-entry/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/Auuuaa/best-soccer-game-20261207-1600-entry/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

**Neon Strikers** is a 5-a-side arcade soccer match under the floodlights: the
Neon Strikers (cyan) against Shadow FC (magenta), played on a striped pitch in
front of a packed, bouncing stadium crowd. You are the number 9 striker.

## How to play

- **WASD / arrow keys** — move your striker
- **Mouse** — aim your shot
- **Click / Space** — shoot (aim at the goal, or at a corner to beat the keeper)
- **X** — pass to a teammate
- **Shift** — sprint
- **Enter** — kick off · **R** — play again after full time · **M** — mute

Win the ball, dribble past the defence, and score more than Shadow FC before
the 3-minute clock runs out. Goals trigger a confetti celebration and a crowd
roar; the keeper guards his line, defenders chase and tackle, and your
teammates spread out to offer passing lanes.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no libraries, no network requests — plain static files
(`game/index.html` plus ES modules) with all sound synthesized in code.

Deterministic screenshot scenes are available via query string, e.g.
`?shot=kickoff&seed=1`, `?shot=play&seed=1`, `?shot=goal&seed=1`,
`?shot=fulltime&seed=1`.

## License

MIT — see [LICENSE](LICENSE).
