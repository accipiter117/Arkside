# Balance run: attack-tuning

160 games, 10 per operation and side, difficulty normal, squad experience 300 (level 3). Seeds 1 to 10. Took 1 minutes.
"Attack win" is how often the attacking side won: you on attack operations, the enemy on defence operations (marked "you defend"). Healthy: 40 to 60%, no stage failed in more than 60% of games, no errors or stuck games.

| Operation | Side | Games | Attack win | Turns used | Turns available (start + stage bonuses) | Attackers fail at | Downs (you / enemy) | Errors | Stuck |
|---|---|---|---|---|---|---|---|---|---|
| x1 Container City Push | resistance | 10/10 | 10% | 21.6 | 13 (up to 36) | stage 2: 1, stage 3: 8 | 13.2 / 16.7 | 0 | 0 |
| x1 Container City Push | security | 10/10 | 0% | 21 | 13 (up to 36) | stage 2: 3, stage 3: 7 | 14.2 / 14.2 | 0 | 0 |
| x1d Container City Hold (you defend) | resistance | 10/10 | 10% | 28.9 | 13 (up to 31) | stage 2: 2, stage 3: 7 | 11.9 / 20.1 | 0 | 0 |
| x1d Container City Hold (you defend) | security | 10/10 | 10% | 27.8 | 13 (up to 31) | stage 2: 3, stage 3: 6 | 13.8 / 17 | 0 | 0 |
| x2 Breakout | resistance | 10/10 | 0% | 6.5 | 13 (up to 35) | stage 2: 1, stage 3: 9 | 6.5 / 3 | 0 | 0 |
| x2d Breakout: Lockdown (you defend) | security | 10/10 | 60% | 24.4 | 13 (up to 29) | stage 3: 4 | 11.9 / 14.2 | 0 | 0 |
| x3 Terminal: Data Run | security | 10/10 | 0% | 25.9 | 13 (up to 35) | stage 3: 10 | 26.7 / 8.6 | 0 | 0 |
| x3d Terminal: Blackout (you defend) | resistance | 10/10 | 0% | 24.4 | 13 (up to 29) | stage 1: 3, stage 2: 1, stage 3: 6 | 10.2 / 13.1 | 0 | 0 |
| x4 Tidewater Run | resistance | 10/10 | 0% | 18.7 | 13 (up to 35) | stage 1: 6, stage 2: 3, stage 3: 1 | 10.5 / 7.9 | 0 | 0 |
| x4 Tidewater Run | security | 10/10 | 0% | 14.7 | 13 (up to 35) | stage 1: 7, stage 2: 3 | 7.2 / 6 | 0 | 0 |
| x4d Tidewater Hold (you defend) | resistance | 10/10 | 0% | 14 | 13 (up to 29) | stage 1: 10 | 1.4 / 2.6 | 0 | 0 |
| x4d Tidewater Hold (you defend) | security | 10/10 | 0% | 14 | 13 (up to 29) | stage 1: 10 | 1.2 / 3.6 | 0 | 0 |
| x5 Service Lift | resistance | 10/10 | 0% | 23.3 | 13 (up to 35) | stage 2: 1, stage 3: 9 | 16 / 20.4 | 0 | 0 |
| x5 Service Lift | security | 10/10 | 0% | 21.1 | 13 (up to 35) | stage 1: 1, stage 2: 3, stage 3: 6 | 14.3 / 16.3 | 0 | 0 |
| x5d Service Lift: Lockdown (you defend) | resistance | 10/10 | 0% | 22.8 | 13 (up to 29) | stage 2: 9, stage 3: 1 | 6.6 / 21.9 | 0 | 0 |
| x5d Service Lift: Lockdown (you defend) | security | 10/10 | 10% | 19.5 | 13 (up to 29) | stage 1: 3, stage 2: 6 | 8.1 / 17.1 | 0 | 0 |

## Outside the healthy ranges

- x1 (resistance): attackers win 10%, outside 40 to 60%
- x1 (resistance): attackers fail at stage 3 in 80% of games
- x1d (resistance, you defend): attackers win 10%, outside 40 to 60%
- x1d (resistance): attackers fail at stage 3 in 70% of games
- x2 (resistance): attackers win 0%, outside 40 to 60%
- x2 (resistance): attackers fail at stage 3 in 90% of games
- x3d (resistance, you defend): attackers win 0%, outside 40 to 60%
- x4 (resistance): attackers win 0%, outside 40 to 60%
- x4d (resistance, you defend): attackers win 0%, outside 40 to 60%
- x4d (resistance): attackers fail at stage 1 in 100% of games
- x5 (resistance): attackers win 0%, outside 40 to 60%
- x5 (resistance): attackers fail at stage 3 in 90% of games
- x5d (resistance, you defend): attackers win 0%, outside 40 to 60%
- x5d (resistance): attackers fail at stage 2 in 90% of games
- x1 (security): attackers win 0%, outside 40 to 60%
- x1 (security): attackers fail at stage 3 in 70% of games
- x1d (security, you defend): attackers win 10%, outside 40 to 60%
- x3 (security): attackers win 0%, outside 40 to 60%
- x3 (security): attackers fail at stage 3 in 100% of games
- x4 (security): attackers win 0%, outside 40 to 60%
- x4 (security): attackers fail at stage 1 in 70% of games
- x4d (security, you defend): attackers win 0%, outside 40 to 60%
- x4d (security): attackers fail at stage 1 in 100% of games
- x5 (security): attackers win 0%, outside 40 to 60%
- x5d (security, you defend): attackers win 10%, outside 40 to 60%

## How often things get used (per game)

- Your routes: vent 1.2, tunnel 0.8, vault 0.8, ladder 0.7, zipline 0.4, winch 0.3, gap 0.1
- Enemy routes: winch 1.3, ladder 1.2, vent 0.9, tunnel 0.6, zipline 0.5, gap 0.3, vault 0.2
- Your abilities: patch 7, grenade 2.8
- Enemy abilities: none
- Traps you set off: barrels 0.1
- Traps the enemy set off: barrels 0.2, steam 0.1
