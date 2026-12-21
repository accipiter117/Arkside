# Balance

How balanced the operations are, measured by bots playing them. Numbers live in `src/tuning.js` (see `docs/TUNING.md`). Change them only after reading a run like the one below, then run again and compare.

## Running it

```
node tools/balance.mjs [games] [operation|all] [resistance|security|both] [--diff normal] [--xp 300] [--label name]
```

- Plays each operation `games` times per side, seeds 1 to `games`, with the player bot (`src/bot.js`) against the normal enemy AI, at instant speed in a sandbox (the campaign save is never touched).
- Writes `docs/balance/<label>.md` (tables, flags, usage) and `.json` (every game).
- Healthy, on Normal: the attacking side wins 40 to 60%, no stage stops the attackers in more than 60% of games, no errors, no stuck games.
- About a second a game; 160 games take a minute or two.

## What the bot can and can’t do

It is a fair but plain player: it heads for the objective by the shortest route its body can take (ladders, vents, ziplines and so on), works objectives, opens routes, heals, grenades clusters and walls in the way, takes good shots, prefers cover and pushes harder as turns run out. It does not plan flanks, bait overwatch, set traps or use most class abilities. Read its win rate as a floor: a thoughtful player should do better. The enemy AI is the game’s own, unchanged.

## First full run (`docs/balance/first-run.md`)

160 games, Normal, squad level 3, 0 errors, 0 stuck.

- **Attacking is very hard on both sides.** The player bot won 0 of 80 attacks. The enemy AI, attacking in your defence operations, won 0 to 50% (Breakout: Lockdown 50%, Container City Hold 10 to 20%, Terminal: Blackout 10%, Tidewater Hold and Service Lift: Lockdown 0%). Since both sides struggle, this points at the rules favouring the defender rather than just a weak bot.
- **How attacks fail:** mostly the whole squad going down (Container City Push, Terminal: Data Run) or running out of turns (Tidewater Run). Downs are often close to even (Container City Push about 12 to 16 each side), but defenders get reinforcements and a fresh line each stage. Terminal: Data Run is lopsided: about 26 of your downs to 6 of theirs.
- **Stages that stop attackers most:** Container City Push stage 3 (70 to 80%), Breakout stage 3 (90%), Terminal: Data Run stage 3 (100%), Tidewater Run stages 1 and 2, Service Lift stage 2.
- **Breakout:** 7 of 10 losses are “Mara Quill was left behind”: the bot doesn’t keep her alongside, and the rule ends the operation at once.
- **Tidewater Hold:** the enemy attackers never touch the hack site. It sits behind walls only a heavy can smash through from their side, and their squad has no heavy, so they stall every game. Tidewater Run shows the same from your side: only your heavy reaches it.
- **Usage:** your routes used per game: vents 1, vaults and tunnels 0.7, ladders 0.6, ziplines 0.3, winches 0.2, narrow gaps 0. The enemy never uses an ability, and traps are rarely sprung by either side.

## Fixed while building the runner

- **Service Lift’s escort robot never appeared** when the escort was the first stage (the robot only spawned when a later stage began), so stage 1 couldn’t be won. It now spawns at the start too. Bug fix only, no numbers changed.

**Correction:** the first pass of this run had a bot bug: its route cache didn’t know which game it was in, so a game sometimes reused the previous game’s map (with walls already smashed). That made a few defence games differ between runs. Fixed; runs are now identical game for game. The rerun (`docs/balance/p4-normal.md`) gives the same picture and the same figures quoted above.

## Difficulty as enemy skill (`docs/balance/p4-easy.md`, `p4-normal.md`, `p4-hard.md`)

Enemy stats are now identical at every difficulty; only behaviour, reinforcement size and Easy’s +15 operative health differ. 160 games each, 0 errors, 0 stuck.

| | Easy | Normal | Hard |
|---|---|---|---|
| Player wins (all games) | 49% | 44% | 44% |
| Player wins attacking | 0% | 0% | 0% |
| Stages cleared per attack | 1.64 | 1.38 | 1.24 |
| Player wins defending | 99% | 89% | 88% |
| Your downs per game | 7.8 | 9.8 | 9.9 |

- The order is right: Easy is clearly gentler (more stages cleared, fewer downs, the enemy almost never takes a defence), Hard is a little harder than Normal.
- The 75 / 50 / 30% targets can’t be hit yet because attacking is broken at the base level: the bot never finishes an attack at any difficulty, and defending is won about 90% of the time. Tune Normal towards 50% first (see the first run above), then rerun these three and adjust `skill` to spread them out.
- Hard’s clearest effect so far is on Terminal: Blackout, where the enemy attack goes from 10% to 30%.
