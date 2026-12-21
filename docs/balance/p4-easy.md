# Balance run: p4-easy

160 games, 10 per operation and side, difficulty easy, squad experience 300 (level 3). Seeds 1 to 10. Took 1 minutes.
"Attack win" is how often the attacking side won: you on attack operations, the enemy on defence operations (marked "you defend"). Healthy: 40 to 60%, no stage failed in more than 60% of games, no errors or stuck games.

| Operation | Side | Games | Attack win | Turns used | Turns available (start + stage bonuses) | Attackers fail at | Downs (you / enemy) | Errors | Stuck |
|---|---|---|---|---|---|---|---|---|---|
| x1 Container City Push | resistance | 10/10 | 0% | 25.1 | 11 (up to 30) | stage 3: 10 | 15.4 / 15.2 | 0 | 0 |
| x1 Container City Push | security | 10/10 | 0% | 25 | 11 (up to 30) | stage 2: 1, stage 3: 9 | 14.4 / 15.5 | 0 | 0 |
| x1d Container City Hold (you defend) | resistance | 10/10 | 0% | 17.6 | 11 (up to 25) | stage 1: 2, stage 2: 8 | 1.6 / 15.2 | 0 | 0 |
| x1d Container City Hold (you defend) | security | 10/10 | 0% | 20.4 | 11 (up to 25) | stage 2: 8, stage 3: 2 | 3.1 / 15.6 | 0 | 0 |
| x2 Breakout | resistance | 10/10 | 0% | 7.7 | 11 (up to 29) | stage 3: 10 | 6.5 / 3.5 | 0 | 0 |
| x2d Breakout: Lockdown (you defend) | security | 10/10 | 10% | 19.4 | 11 (up to 23) | stage 2: 7, stage 3: 2 | 6.3 / 10.9 | 0 | 0 |
| x3 Terminal: Data Run | security | 10/10 | 0% | 22.4 | 11 (up to 29) | stage 3: 10 | 20.4 / 7.4 | 0 | 0 |
| x3d Terminal: Blackout (you defend) | resistance | 10/10 | 0% | 15.6 | 11 (up to 23) | stage 1: 6, stage 2: 2, stage 3: 2 | 3.7 / 7.6 | 0 | 0 |
| x4 Tidewater Run | resistance | 10/10 | 0% | 20.1 | 11 (up to 29) | stage 1: 2, stage 2: 7, stage 3: 1 | 9.2 / 8 | 0 | 0 |
| x4 Tidewater Run | security | 10/10 | 0% | 20.5 | 11 (up to 29) | stage 2: 10 | 12.8 / 6.9 | 0 | 0 |
| x4d Tidewater Hold (you defend) | resistance | 10/10 | 0% | 12 | 11 (up to 23) | stage 1: 10 | 1.1 / 1.6 | 0 | 0 |
| x4d Tidewater Hold (you defend) | security | 10/10 | 0% | 12 | 11 (up to 23) | stage 1: 10 | 1.1 / 3 | 0 | 0 |
| x5 Service Lift | resistance | 10/10 | 0% | 20.3 | 11 (up to 29) | stage 2: 3, stage 3: 7 | 12.7 / 13.7 | 0 | 0 |
| x5 Service Lift | security | 10/10 | 0% | 19.7 | 11 (up to 29) | stage 2: 4, stage 3: 6 | 13.1 / 11.4 | 0 | 0 |
| x5d Service Lift: Lockdown (you defend) | resistance | 10/10 | 0% | 16.8 | 11 (up to 23) | stage 1: 3, stage 2: 6, stage 3: 1 | 2.7 / 13.4 | 0 | 0 |
| x5d Service Lift: Lockdown (you defend) | security | 10/10 | 0% | 15 | 11 (up to 23) | stage 1: 5, stage 2: 5 | 1.3 / 14.1 | 0 | 0 |

## Outside the healthy ranges

- x1 (resistance): attackers win 0%, outside 40 to 60%
- x1 (resistance): attackers fail at stage 3 in 100% of games
- x1d (resistance, you defend): attackers win 0%, outside 40 to 60%
- x1d (resistance): attackers fail at stage 2 in 80% of games
- x2 (resistance): attackers win 0%, outside 40 to 60%
- x2 (resistance): attackers fail at stage 3 in 100% of games
- x3d (resistance, you defend): attackers win 0%, outside 40 to 60%
- x4 (resistance): attackers win 0%, outside 40 to 60%
- x4 (resistance): attackers fail at stage 2 in 70% of games
- x4d (resistance, you defend): attackers win 0%, outside 40 to 60%
- x4d (resistance): attackers fail at stage 1 in 100% of games
- x5 (resistance): attackers win 0%, outside 40 to 60%
- x5 (resistance): attackers fail at stage 3 in 70% of games
- x5d (resistance, you defend): attackers win 0%, outside 40 to 60%
- x1 (security): attackers win 0%, outside 40 to 60%
- x1 (security): attackers fail at stage 3 in 90% of games
- x1d (security, you defend): attackers win 0%, outside 40 to 60%
- x1d (security): attackers fail at stage 2 in 80% of games
- x2d (security, you defend): attackers win 10%, outside 40 to 60%
- x2d (security): attackers fail at stage 2 in 70% of games
- x3 (security): attackers win 0%, outside 40 to 60%
- x3 (security): attackers fail at stage 3 in 100% of games
- x4 (security): attackers win 0%, outside 40 to 60%
- x4 (security): attackers fail at stage 2 in 100% of games
- x4d (security, you defend): attackers win 0%, outside 40 to 60%
- x4d (security): attackers fail at stage 1 in 100% of games
- x5 (security): attackers win 0%, outside 40 to 60%
- x5d (security, you defend): attackers win 0%, outside 40 to 60%

## How often things get used (per game)

- Your routes: vent 1, vault 0.9, tunnel 0.9, ladder 0.7, zipline 0.6, winch 0.2, gap 0.1
- Enemy routes: ladder 1.4, vent 1, winch 1, gap 0.6, vault 0.2
- Your abilities: patch 5.8, grenade 2.6
- Enemy abilities: none
- Traps you set off: barrels 0.1
- Traps the enemy set off: none
