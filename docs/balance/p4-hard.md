# Balance run: p4-hard

160 games, 10 per operation and side, difficulty hard, squad experience 300 (level 3). Seeds 1 to 10. Took 1 minutes.
"Attack win" is how often the attacking side won: you on attack operations, the enemy on defence operations (marked "you defend"). Healthy: 40 to 60%, no stage failed in more than 60% of games, no errors or stuck games.

| Operation | Side | Games | Attack win | Turns used | Turns available (start + stage bonuses) | Attackers fail at | Downs (you / enemy) | Errors | Stuck |
|---|---|---|---|---|---|---|---|---|---|
| x1 Container City Push | resistance | 10/10 | 0% | 22.5 | 11 (up to 30) | stage 2: 4, stage 3: 6 | 14.8 / 16.4 | 0 | 0 |
| x1 Container City Push | security | 10/10 | 0% | 22.7 | 11 (up to 30) | stage 2: 4, stage 3: 6 | 15.2 / 15.1 | 0 | 0 |
| x1d Container City Hold (you defend) | resistance | 10/10 | 10% | 18.7 | 11 (up to 25) | stage 1: 1, stage 2: 7, stage 3: 1 | 10.1 / 13.6 | 0 | 0 |
| x1d Container City Hold (you defend) | security | 10/10 | 20% | 20.7 | 11 (up to 25) | stage 2: 5, stage 3: 3 | 10.5 / 9.7 | 0 | 0 |
| x2 Breakout | resistance | 10/10 | 0% | 6.9 | 11 (up to 29) | stage 3: 10 | 7.1 / 2.7 | 0 | 0 |
| x2d Breakout: Lockdown (you defend) | security | 10/10 | 40% | 21.5 | 11 (up to 23) | stage 3: 6 | 12.1 / 8.9 | 0 | 0 |
| x3 Terminal: Data Run | security | 10/10 | 0% | 21.3 | 11 (up to 29) | stage 2: 2, stage 3: 8 | 23.5 / 6.3 | 0 | 0 |
| x3d Terminal: Blackout (you defend) | resistance | 10/10 | 30% | 21.1 | 11 (up to 23) | stage 1: 1, stage 2: 1, stage 3: 5 | 6.5 / 11.3 | 0 | 0 |
| x4 Tidewater Run | resistance | 10/10 | 0% | 13.3 | 11 (up to 29) | stage 1: 8, stage 2: 2 | 5.3 / 5.6 | 0 | 0 |
| x4 Tidewater Run | security | 10/10 | 0% | 13.7 | 11 (up to 29) | stage 1: 7, stage 2: 3 | 5.7 / 6 | 0 | 0 |
| x4d Tidewater Hold (you defend) | resistance | 10/10 | 0% | 12 | 11 (up to 23) | stage 1: 10 | 1.2 / 1.7 | 0 | 0 |
| x4d Tidewater Hold (you defend) | security | 10/10 | 0% | 12 | 11 (up to 23) | stage 1: 10 | 1.5 / 2.2 | 0 | 0 |
| x5 Service Lift | resistance | 10/10 | 0% | 20.8 | 11 (up to 29) | stage 2: 7, stage 3: 3 | 16.9 / 14.3 | 0 | 0 |
| x5 Service Lift | security | 10/10 | 0% | 17.9 | 11 (up to 29) | stage 1: 1, stage 2: 7, stage 3: 2 | 11.4 / 11.9 | 0 | 0 |
| x5d Service Lift: Lockdown (you defend) | resistance | 10/10 | 0% | 18 | 11 (up to 23) | stage 1: 1, stage 2: 8, stage 3: 1 | 8.8 / 13.4 | 0 | 0 |
| x5d Service Lift: Lockdown (you defend) | security | 10/10 | 0% | 17.4 | 11 (up to 23) | stage 1: 3, stage 2: 5, stage 3: 2 | 8.5 / 12.8 | 0 | 0 |

## Outside the healthy ranges

- x1 (resistance): attackers win 0%, outside 40 to 60%
- x1d (resistance, you defend): attackers win 10%, outside 40 to 60%
- x1d (resistance): attackers fail at stage 2 in 70% of games
- x2 (resistance): attackers win 0%, outside 40 to 60%
- x2 (resistance): attackers fail at stage 3 in 100% of games
- x3d (resistance, you defend): attackers win 30%, outside 40 to 60%
- x4 (resistance): attackers win 0%, outside 40 to 60%
- x4 (resistance): attackers fail at stage 1 in 80% of games
- x4d (resistance, you defend): attackers win 0%, outside 40 to 60%
- x4d (resistance): attackers fail at stage 1 in 100% of games
- x5 (resistance): attackers win 0%, outside 40 to 60%
- x5 (resistance): attackers fail at stage 2 in 70% of games
- x5d (resistance, you defend): attackers win 0%, outside 40 to 60%
- x5d (resistance): attackers fail at stage 2 in 80% of games
- x1 (security): attackers win 0%, outside 40 to 60%
- x1d (security, you defend): attackers win 20%, outside 40 to 60%
- x3 (security): attackers win 0%, outside 40 to 60%
- x3 (security): attackers fail at stage 3 in 80% of games
- x4 (security): attackers win 0%, outside 40 to 60%
- x4 (security): attackers fail at stage 1 in 70% of games
- x4d (security, you defend): attackers win 0%, outside 40 to 60%
- x4d (security): attackers fail at stage 1 in 100% of games
- x5 (security): attackers win 0%, outside 40 to 60%
- x5 (security): attackers fail at stage 2 in 70% of games
- x5d (security, you defend): attackers win 0%, outside 40 to 60%

## How often things get used (per game)

- Your routes: vent 1, vault 0.7, ladder 0.6, tunnel 0.5, winch 0.2, zipline 0.2, gap 0
- Enemy routes: vent 1.4, ladder 1.2, winch 1.1, vault 0.6, tunnel 0.6, zipline 0.4, gap 0.2
- Your abilities: patch 5.9, grenade 2.7
- Enemy abilities: none
- Traps you set off: barrels 0.1
- Traps the enemy set off: barrels 0.1, steam 0
