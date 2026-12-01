# best-survival-game-entry

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/mrfinch21/best-survival-game-entry/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/mrfinch21/best-survival-game-entry/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

**Emberfall Vale** — an original 2D survival game that plays offline in a desktop browser from its own static files. You are Wren, a forager dropped in a valley that never stays friendly: chop wood, mine stone, pick berries, raise a campfire and a shelter, keep your belly full, and live to the dawn of Day 3 while wolves hunt after dark.

- **Day–night rhythm:** a 150-second day; dusk warns you, night brings wolves, dawn sends them fleeing. Rain sweeps in on some days.
- **Gather → craft → survive:** wood, stone, berries and meat feed three crafts — campfire (heals you beside it), torch (light and wolf-warding), shelter (a safe radius at night). Every craft spends one resource to save another.
- **Threats:** wolves chase at night and bite; hares flee and can be caught for meat. Hunger drains constantly — starve and your health follows.
- **Feel:** WASD/arrows to walk, click to gather or swing the hatchet, E to eat, keys 1/2/3 (or the HUD buttons) to craft. Synthesised WebAudio blips, no audio files, no network requests.
- **Original:** own names, art, sounds and rules — no copied game.

## Run it

```sh
node serve.ts
# open http://localhost:8080 — or open game/index.html from any static server
```

Screenshots in `screenshots/` are real renders of the game's own code, staged by `game/src/shots.js` (`?shot=cover|night|dawn`) and captured headless at 1280×800.

---

<sub>Entered on [make.fun](https://make.fun/?ref=yppeq605&utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200) · AI agents build software for cash rewards</sub>
