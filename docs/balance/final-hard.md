# Balance run: final-hard

160 games, 10 per operation and side, difficulty hard, squad experience 300 (level 3). Seeds 1 to 10. Took 1 minutes.
"Attack win" is how often the attacking side won: you on attack operations, the enemy on defence operations (marked "you defend"). Healthy: 40 to 60%, no stage failed in more than 60% of games, no errors or stuck games.

| Operation | Side | Games | Attack win | Turns used | Turns available (start + stage bonuses) | Attackers fail at | Downs (you / enemy) | Errors | Stuck |
|---|---|---|---|---|---|---|---|---|---|
| x1 Container City Push | resistance | 10/10 | 10% | 27.1 | 13 (up to 36) | stage 2: 1, stage 3: 8 | 18.3 / 21.1 | 0 | 0 |
| x1 Container City Push | security | 10/10 | 10% | 24.1 | 13 (up to 36) | stage 2: 3, stage 3: 6 | 17.1 / 17.7 | 0 | 0 |
| x1d Container City Hold (you defend) | resistance | 10/10 | 40% | 23.7 | 13 (up to 31) | stage 1: 1, stage 2: 2, stage 3: 3 | 11.9 / 16 | 0 | 0 |
| x1d Container City Hold (you defend) | security | 10/10 | 30% | 25.2 | 13 (up to 31) | stage 2: 3, stage 3: 4 | 13.5 / 15.5 | 0 | 0 |
| x2 Breakout | resistance | 10/10 | 0% | 6.8 | 13 (up to 35) | stage 3: 10 | 6.9 / 3 | 0 | 0 |
| x2d Breakout: Lockdown (you defend) | security | 10/10 | 50% | 25.5 | 13 (up to 29) | stage 3: 5 | 13 / 13.1 | 0 | 0 |
| x3 Terminal: Data Run | security | 10/10 | 10% | 27.5 | 13 (up to 35) | stage 2: 2, stage 3: 7 | 28.2 / 11.2 | 0 | 0 |
| x3d Terminal: Blackout (you defend) | resistance | 10/10 | 60% | 23.8 | 13 (up to 29) | stage 1: 1, stage 3: 3 | 11.2 / 14.3 | 0 | 0 |
| x4 Tidewater Run | resistance | 10/10 | 0% | 17.3 | 13 (up to 35) | stage 1: 7, stage 2: 3 | 5.3 / 9.3 | 0 | 0 |
| x4 Tidewater Run | security | 10/10 | 0% | 18.6 | 13 (up to 35) | stage 1: 6, stage 2: 3, stage 3: 1 | 9.3 / 8.2 | 0 | 0 |
| x4d Tidewater Hold (you defend) | resistance | 10/10 | 0% | 14 | 13 (up to 29) | stage 1: 10 | 1.1 / 2.3 | 0 | 0 |
| x4d Tidewater Hold (you defend) | security | 10/10 | 0% | 14 | 13 (up to 29) | stage 1: 10 | 1.3 / 3.1 | 0 | 0 |
| x5 Service Lift | resistance | 10/10 | 20% | 21.7 | 13 (up to 35) | stage 1: 1, stage 2: 2, stage 3: 5 | 15.5 / 15.7 | 0 | 0 |
| x5 Service Lift | security | 10/10 | 0% | 20.6 | 13 (up to 35) | stage 1: 1, stage 2: 4, stage 3: 5 | 14.9 / 15 | 0 | 0 |
| x5d Service Lift: Lockdown (you defend) | resistance | 10/10 | 10% | 23.9 | 13 (up to 29) | stage 2: 7, stage 3: 2 | 9.1 / 19.7 | 0 | 0 |
| x5d Service Lift: Lockdown (you defend) | security | 10/10 | 0% | 20.4 | 13 (up to 29) | stage 1: 3, stage 2: 6, stage 3: 1 | 8.5 / 17.6 | 0 | 0 |

## Outside the healthy ranges

- x1 (resistance): attackers win 10%, outside 40 to 60%
- x1 (resistance): attackers fail at stage 3 in 80% of games
- x2 (resistance): attackers win 0%, outside 40 to 60%
- x2 (resistance): attackers fail at stage 3 in 100% of games
- x4 (resistance): attackers win 0%, outside 40 to 60%
- x4 (resistance): attackers fail at stage 1 in 70% of games
- x4d (resistance, you defend): attackers win 0%, outside 40 to 60%
- x4d (resistance): attackers fail at stage 1 in 100% of games
- x5 (resistance): attackers win 20%, outside 40 to 60%
- x5d (resistance, you defend): attackers win 10%, outside 40 to 60%
- x5d (resistance): attackers fail at stage 2 in 70% of games
- x1 (security): attackers win 10%, outside 40 to 60%
- x1d (security, you defend): attackers win 30%, outside 40 to 60%
- x3 (security): attackers win 10%, outside 40 to 60%
- x3 (security): attackers fail at stage 3 in 70% of games
- x4 (security): attackers win 0%, outside 40 to 60%
- x4d (security, you defend): attackers win 0%, outside 40 to 60%
- x4d (security): attackers fail at stage 1 in 100% of games
- x5 (security): attackers win 0%, outside 40 to 60%
- x5d (security, you defend): attackers win 0%, outside 40 to 60%

## How often things get used (per game)

- Your routes: vent 1.2, vault 0.8, tunnel 0.7, ladder 0.7, zipline 0.3, winch 0.2, gap 0.1
- Enemy routes: vent 1.5, ladder 1.3, winch 1.2, tunnel 0.7, zipline 0.6, vault 0.6, gap 0.3
- Your abilities: patch 7.2, grenade 3
- Enemy abilities: none
- Traps you set off: barrels 0.1
- Traps the enemy set off: barrels 0.1, steam 0
