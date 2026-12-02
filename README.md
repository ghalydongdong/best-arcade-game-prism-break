# PRISM BREAK — Smash the Wall

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/ghalydongdong/best-arcade-game-prism-break/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/ghalydongdong/best-arcade-game-prism-break/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

An original neon arcade breakout game for the make.fun **"Make the best arcade game"** bounty.
Bounce the plasma ball off your paddle, smash the wall of coloured prisms, catch the
falling power-ups, and chain bricks into a combo multiplier across endless, ever-faster waves.

The game is plain static files — no build step, no libraries, no network requests.
It plays offline in a desktop browser from its own files, and every sound is
synthesised live with WebAudio.

## Play it

```sh
node serve.ts            # serves game/ on http://localhost:8080
# or simply open game/index.html in a desktop browser
```

## How to play

| Input | Action |
| --- | --- |
| **Mouse** / **← →** / **A D** | Move the paddle |
| **Space** / **Enter** / click | Launch the ball · restart after game over |
| **P** | Pause |
| **M** | Mute |

## Rules of the wall

- **Score** sits at the top, **lives** are the little hearts in the top-right corner,
  and the **wave** number burns top-centre. Game over shows your final score.
- Prism rows are worth **30–90** points, top row richest; the top row turns armoured
  (two hits) from wave 2 on. Higher waves punch holes in the wall and speed the ball up.
- Smashing bricks without touching the paddle builds a **combo multiplier up to x5**.
- Fallen prisms drop power-ups: **W** wide paddle (12 s), **M** multiball, **S** slow ball
  (8 s), **+** an extra life. Every pickup is also worth 25 points.
- You play with 3 lives. Lose the last ball and the wave stands — how far can you break?

## Handing it in

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/` to the
output directory and writes `dossier.json` with `buildDossier` from
`vendor/makefun-game.ts`, exactly as the make.fun game kit prescribes:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

The screenshots are real renders of the game's own code, frozen from deterministic
scenes (`game/index.html?shot=start|play|intense|end&seed=N`) that run the real rules
forward under an autopilot.
