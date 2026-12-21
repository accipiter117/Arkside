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

## Attack tuning, first pass (Matthew’s call: more turns for attackers, unnamed enemies die easier)

- `TUNING.attackTurns` gives the attacking side +2 turns at the start of an operation and +2 each time a new stage opens (in defence operations that means holding a little longer). Briefings, stage banners and the runner all show the new totals.
- `TUNING.combat.gruntDamage` makes your squad (and allies) do 1.3× damage to unnamed enemies. Rivals, turrets and the escort robot are unaffected. Unnamed troops do about 80% of the damage your squad takes, so this is the right target.
- Bot fix found on the way: the bot treated “next to the goal” as arrived, so carriers parked beside the exit instead of stepping onto it, and nobody stood on the item to pick it up (Mara Quill had the same problem with the boats). Fixed. `docs/balance/baseline-fixed-bot.md` is the untuned game with the fixed bot.

| | Untuned (fixed bot) | +2/+2 turns, 1.3× | +6/+8 turns, 2.5× (test only) |
|---|---|---|---|
| Your attacks won | 1% | 1% | 21% |
| Stages cleared per attack | 1.39 | 1.48 | 1.95 |
| Attack losses: whole squad down | 40 of 80 | 51 of 80 | 20 of 80 |
| Attack losses: out of time | 33 of 80 | 23 of 80 | 36 of 80 |

- **Calibration from real play:** Matthew usually wins attack operations on Normal, but finds them a grind. So the bot is a clearly weaker player than a person, and its attack win rate is a floor. Read runs comparatively (did a change move stages cleared, downs and timeouts the right way?) rather than against the 40 to 60% band. The current values aim at the grind: more time, and the rank and file go down faster.
- The changes move things the right way (attackers get further and run out of time less), but even an extreme test setting only reaches 21%. Most bot losses are the whole squad going down, which points at the bot fighting worse than a person would. Calibrate against real play before pushing the numbers further.
- The 2.5× column was measured before the carrier fix, so it slightly undersells that setting.
- The Easy, Normal and Hard runs above (`p4-*`) were taken before this tuning; the final runs below replace them.

## Final runs at the shipped values (`docs/balance/final-easy.md`, `final-normal.md`, `final-hard.md`)

+2/+2 attack turns, 1.3× damage to unnamed enemies, identical enemy stats at every difficulty, 160 games each, 0 errors, 0 stuck.

| | Easy | Normal | Hard |
|---|---|---|---|
| You win (all games) | 55% | 45% | 41% |
| Your attacks won | 11% | 1% | 6% |
| Stages cleared per attack | 1.86 | 1.48 | 1.46 |
| Enemy attacks won (your defences broken) | 1% | 11% | 24% |

- Difficulty now separates clearly, mostly through defence: Hard enemies break your line twice as often as Normal ones, Easy ones almost never.
- On attack, Easy lets the bot get noticeably further. Normal and Hard attacks are about equally hard for the bot; Hard’s 6% against Normal’s 1% is a handful of games and within noise.
- As above, the bot is a weaker player than a person, so read these as relative, not as the win rate you’ll see.

## Tidewater rooftops fixed (`docs/balance/tidewater-hold.md`, `tidewater-run.md`)

The south rooftops where both sides start were three islands: the west and middle roofs were cut off by flooded alleys (too far below the roofs to jump) and two rope bridges led into water. Only the east roof connected to the map, so in Tidewater Hold most of the enemy squad could never reach the relay, and in Tidewater Run three of your four operatives started stranded. Two boardwalks now join the west and middle roofs to the network, the rope bridges span roof to roof, and `tools/maps/validate_long.py` now checks every spawn and every body on its own (pooling the spawns is what hid this).

| Normal, 10 games per side | Before | After |
|---|---|---|
| Tidewater Hold: enemy gets past stage 1 | 0 of 20 | 15 of 20 |
| Tidewater Hold: enemy downs per game | 2 to 4 | 10 to 14 |
| Tidewater Run: your attacks won | 0% | 20 to 30% |
