# Balance run: first-run

160 games, 10 per operation and side, difficulty normal, squad experience 300 (level 3). Seeds 1 to 10. Took 1 minutes.
"Attack win" is how often the attacking side won: you on attack operations, the enemy on defence operations (marked "you defend"). Healthy: 40 to 60%, no stage failed in more than 60% of games, no errors or stuck games.

| Operation | Side | Games | Attack win | Turns used | Turns available (start + stage bonuses) | Attackers fail at | Downs (you / enemy) | Errors | Stuck |
|---|---|---|---|---|---|---|---|---|---|
| x1 Container City Push | resistance | 10/10 | 0% | 21.6 | 11 (up to 30) | stage 2: 2, stage 3: 8 | 12.2 / 16.2 | 0 | 0 |
| x1 Container City Push | security | 10/10 | 0% | 23.2 | 11 (up to 30) | stage 2: 3, stage 3: 7 | 15.4 / 14.7 | 0 | 0 |
| x1d Container City Hold (you defend) | resistance | 10/10 | 20% | 22.5 | 11 (up to 25) | stage 2: 2, stage 3: 6 | 10.2 / 12.8 | 0 | 0 |
| x1d Container City Hold (you defend) | security | 10/10 | 10% | 22.7 | 11 (up to 25) | stage 2: 3, stage 3: 6 | 10.3 / 11.8 | 0 | 0 |
| x2 Breakout | resistance | 10/10 | 0% | 7.2 | 11 (up to 29) | stage 2: 1, stage 3: 9 | 7.8 / 2.7 | 0 | 0 |
| x2d Breakout: Lockdown (you defend) | security | 10/10 | 50% | 18.1 | 11 (up to 23) | stage 1: 1, stage 2: 2, stage 3: 2 | 10.7 / 6.8 | 0 | 0 |
| x3 Terminal: Data Run | security | 10/10 | 0% | 22.9 | 11 (up to 29) | stage 3: 10 | 25.6 / 5.9 | 0 | 0 |
| x3d Terminal: Blackout (you defend) | resistance | 10/10 | 10% | 14.1 | 11 (up to 23) | stage 1: 7, stage 2: 2 | 4.6 / 5.6 | 0 | 0 |
| x4 Tidewater Run | resistance | 10/10 | 0% | 14.3 | 11 (up to 29) | stage 1: 6, stage 2: 4 | 7.9 / 5.8 | 0 | 0 |
| x4 Tidewater Run | security | 10/10 | 0% | 15.9 | 11 (up to 29) | stage 1: 5, stage 2: 5 | 9.3 / 5.9 | 0 | 0 |
| x4d Tidewater Hold (you defend) | resistance | 10/10 | 0% | 12 | 11 (up to 23) | stage 1: 10 | 1.3 / 2.1 | 0 | 0 |
| x4d Tidewater Hold (you defend) | security | 10/10 | 0% | 12 | 11 (up to 23) | stage 1: 10 | 1.1 / 2.6 | 0 | 0 |
| x5 Service Lift | resistance | 10/10 | 0% | 20 | 11 (up to 29) | stage 2: 6, stage 3: 4 | 13.7 / 14.5 | 0 | 0 |
| x5 Service Lift | security | 10/10 | 0% | 19.3 | 11 (up to 29) | stage 1: 1, stage 2: 5, stage 3: 4 | 13.7 / 12.8 | 0 | 0 |
| x5d Service Lift: Lockdown (you defend) | resistance | 10/10 | 0% | 18 | 11 (up to 23) | stage 2: 10 | 5.8 / 12.6 | 0 | 0 |
| x5d Service Lift: Lockdown (you defend) | security | 10/10 | 0% | 17.4 | 11 (up to 23) | stage 1: 4, stage 2: 3, stage 3: 3 | 7.5 / 11.6 | 0 | 0 |

## Outside the healthy ranges

- x1 (resistance): attackers win 0%, outside 40 to 60%
- x1 (resistance): attackers fail at stage 3 in 80% of games
- x1d (resistance, you defend): attackers win 20%, outside 40 to 60%
- x2 (resistance): attackers win 0%, outside 40 to 60%
- x2 (resistance): attackers fail at stage 3 in 90% of games
- x3d (resistance, you defend): attackers win 10%, outside 40 to 60%
- x3d (resistance): attackers fail at stage 1 in 70% of games
- x4 (resistance): attackers win 0%, outside 40 to 60%
- x4d (resistance, you defend): attackers win 0%, outside 40 to 60%
- x4d (resistance): attackers fail at stage 1 in 100% of games
- x5 (resistance): attackers win 0%, outside 40 to 60%
- x5d (resistance, you defend): attackers win 0%, outside 40 to 60%
- x5d (resistance): attackers fail at stage 2 in 100% of games
- x1 (security): attackers win 0%, outside 40 to 60%
- x1 (security): attackers fail at stage 3 in 70% of games
- x1d (security, you defend): attackers win 10%, outside 40 to 60%
- x3 (security): attackers win 0%, outside 40 to 60%
- x3 (security): attackers fail at stage 3 in 100% of games
- x4 (security): attackers win 0%, outside 40 to 60%
- x4d (security, you defend): attackers win 0%, outside 40 to 60%
- x4d (security): attackers fail at stage 1 in 100% of games
- x5 (security): attackers win 0%, outside 40 to 60%
- x5d (security, you defend): attackers win 0%, outside 40 to 60%

## How often things get used (per game)

- Your routes: vent 1, vault 0.8, tunnel 0.7, ladder 0.6, zipline 0.3, winch 0.2, gap 0
- Enemy routes: ladder 1.2, winch 1.1, vent 1, tunnel 0.5, zipline 0.4, gap 0.3, vault 0.2
- Your abilities: patch 6, grenade 2.5
- Enemy abilities: none
- Traps you set off: barrels 0.1
- Traps the enemy set off: barrels 0.2, steam 0.1, fuel 0
