# Tuning Arkside

Every balance number lives in one object, `TUNING`, in `src/tuning.js`. Change a value, run `python3 tools/build.py`, play. Nothing else needs editing. The balance runner (`tools/balance.mjs`, Phase 3) reads the same table, so a change can be measured before it ships.

What is not in the table, on purpose:
- Ability cooldowns and ranges sit with each ability in `AB` (`src/engine.js`), next to its name and description.
- Mission and operation XP rewards and enemy placements belong to each map (`MISSIONS`, `OPERATIONS`, and `tools/maps/*.py` for operations).
- Turn budgets also belong to each map, but `TUNING.turns` can override any of them by operation id (for example `x2:12`) without touching the map.
- Description text quotes some numbers (for example "+40 health"). If you change one of those numbers, update the text in `AB` or `PERKS` too.

## Numbers worth trying first

| What | Where | Try | Effect on play |
|---|---|---|---|
| Enemy accuracy by type | `enemies.<type>.acc` | ±4 | The biggest single lever on how punishing a fight feels. A few points either way changes how often a half-covered operative gets hit. |
| Enemy damage by type | `enemies.<type>.dmg` | ±0.05 | How many hits an operative can take. On Normal a trooper's rifle does about 18 a hit, so a medium operative (110 health) survives six. |
| Cover | `combat.cover.half`, `combat.cover.full` | 15 to 25, 35 to 45 | How much standing behind things matters. Lower makes fights faster and bloodier; higher rewards careful positioning and slows everything down. |
| Range falloff | `combat.rangeFalloff` | 6 to 10 | How much it pays to close in. Lower favours snipers and long sightlines; higher favours shotguns and flanking. |
| Height bonus | `combat.heightBonus` | `[6,12,18]` to `[10,18,26]` | How much the high ground is worth. Raising it makes ladders, ziplines and rooftops more important. |
| Flank damage | `combat.flankDamage` | 1.1 to 1.4 | The reward for catching someone in the open. |
| Enemy "shoot now" threshold | `ai.shootAt` | 40 to 60 | Lower: enemies take more speculative shots and stay put. Higher: they reposition more before firing, which feels smarter but gives you more time. |
| Enemy cover preference | `ai.coverWeight` | 12 to 24 | How hard enemies try to end their move in cover. |
| Reinforcement cap | `difficulty.<level>.wave` | 1 to 3 | How many enemies arrive per reinforcement wave. |
| Hard focus fire | `skill.hard.focus` | 10 to 35 | How strongly Hard enemies gang up on the weakest or most exposed operative. |
| Easy spread | `skill.easy.spread`, `skill.easy.noise` | 6 to 20 | How much Easy enemies split their fire and pick odd targets. |
| Attackers’ extra turns | `attackTurns.start`, `attackTurns.stage` | 0 to 6 | Extra time for whoever is attacking in an operation, at the start and as each stage opens. |
| Damage to unnamed enemies | `combat.gruntDamage` | 1 to 2 | How quickly the rank and file go down to your squad. Rivals are unaffected. |
| Turn budget | `turns.<op id>` | ±1 | The most direct way to make an operation easier or harder without changing any fight. |
| Grenade damage | `abilities.grenade.dmg` | 25 to 40 | Whether grenades are a finisher or a cover-breaker. |
| Medic heal | `abilities.patch.heal` | 30 to 50 | How long a squad can keep going in a long operation. |
| Trap damage | `traps.craneDamage`, `traps.barrelDamage` | ±10 | Whether traps are a nice bonus or a reason to plan a whole stage around them. |
| Civilians | `civilians.<theme>` | narrower or wider ranges | How busy the streets feel, and how often a stray shot costs you. |

## The whole table

| Section | What it holds |
|---|---|
| `body` | Health, move and vision for light, medium, heavy and turrets. |
| `weapons` | Damage, range, best range (`opt`), accuracy and burst for every weapon. |
| `enemies` | Per enemy type: health, weapon, accuracy modifier, damage multiplier, move override. |
| `difficulty` | Easy, Normal and Hard: enemy accuracy, damage and health (kept the same at every level on purpose), reinforcement cap, extra operative health. |
| `skill` | How well the enemy plays at each difficulty: focus fire, spreading fire, flanking, routes, traps, overwatch, revives and retreats. Normal is the original AI. |
| `levels` | XP needed for each level. |
| `combat` | The hit chance formula (falloff, cover, hunker, height, unaware, marked, clamps) and damage (flank, spread, bot). |
| `abilities` | Damage, healing, shield, turret health and disguise turns. |
| `ai` | Enemy shooting thresholds, medic heal, how much enemies value cover and height. |
| `traps` | Crane and barrel damage, how often an enemy shoots a trap. |
| `civilians` | How many civilians per map theme. |
| `rivals` | Rival squad level and trait bonuses, and the small cut to ordinary enemies when rivals are deployed. |
| `turns` | Per-operation turn budget overrides. |
