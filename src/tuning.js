/* =====================================================================
   TUNING: every balance number in one place.
   Change a number here, rebuild (python3 tools/build.py) and play. Nothing
   else needs touching. docs/TUNING.md explains what each one does and which
   are worth trying first.
   ===================================================================== */
const TUNING={
  // Body types. hp is the base for operatives (levels and perks add to it).
  body:{light:{hp:80,move:7,vis:7},medium:{hp:110,move:5,vis:6},heavy:{hp:150,move:4,vis:5},turret:{hp:70,move:0,vis:6}},

  // Weapons. acc is base accuracy, opt is the best range (beyond it accuracy
  // drops by combat.rangeFalloff per tile), burst splits dmg over that many shots.
  weapons:{
    rifle:{name:'Assault rifle',dmg:30,range:7,acc:78,opt:5},
    smg:{name:'SMG',dmg:24,range:5,acc:82,opt:3,burst:2},
    mpistol:{name:'Machine pistol',dmg:20,range:4,acc:84,opt:2,burst:2},
    shotgun:{name:'Shotgun',dmg:46,range:3,acc:84,opt:2},
    lmg:{name:'LMG',dmg:34,range:7,acc:70,opt:5,burst:2},
    minigun:{name:'Minigun',dmg:42,range:5,acc:68,opt:3,burst:3},
    sniper:{name:'Sniper rifle',dmg:46,range:10,acc:80,opt:8},
    dmr:{name:'Battle rifle',dmg:36,range:9,acc:80,opt:6},
    turret:{name:'Auto-gun',dmg:18,range:6,acc:72,opt:6}},

  // Enemy types: health, weapon, accuracy modifier and damage multiplier on top
  // of the weapon, and move if it differs from the body.
  enemies:{
    trooper:{hp:90,w:'rifle',acc:-10,dmg:.72},
    heavy:{hp:140,w:'minigun',acc:-12,dmg:.68},
    marksman:{hp:80,w:'sniper',acc:-6,dmg:.72,move:4},
    medic:{hp:85,w:'smg',acc:-12,dmg:.72},
    engineer:{hp:120,w:'shotgun',acc:-10,dmg:.72},
    infiltrator:{hp:70,w:'smg',acc:-8,dmg:.72},
    turret:{hp:70,w:'turret',acc:-4,dmg:.85},
    leader:{hp:160,w:'rifle',acc:-6,dmg:.8,move:4}},

  // Difficulty. Enemy stats (acc, dmg, hp) are the same at every level:
  // difficulty changes how well the enemy plays (see skill below), how big
  // reinforcement waves are (wave) and, on Easy, adds health to your
  // operatives (php).
  difficulty:{
    easy:{label:'Easy',acc:-6,dmg:.85,hp:.92,wave:1,php:15},
    normal:{label:'Normal',acc:-6,dmg:.85,hp:.92,wave:2,php:0},
    hard:{label:'Hard',acc:-6,dmg:.85,hp:.92,wave:9,php:0}},

  // Enemy skill per difficulty. Normal is the original AI.
  //  focus    bonus for shooting the weakest or most exposed operative (0 = off)
  //  spread   penalty per shot already fired at a target this turn (spreads fire)
  //  noise    random wobble added to target choice
  //  flank    how much enemies value flanking spots (1 = infiltrators only, as before)
  //  routes   use ziplines and drain tunnels
  //  traps    0 never spring traps, 1 when one of yours is in the zone, 2 wait for two or more
  //  ow       chance to go on overwatch after moving (ow:1 only from cover, as before; 'always' anywhere)
  //  revive   medics revive downed rivals before healing anyone else
  //  retreat  badly hurt rivals pull back into cover (fraction of max health)
  skill:{
    easy:{focus:0,spread:14,noise:12,flank:0,routes:false,traps:0,ow:.25,revive:false,retreat:0},
    normal:{focus:0,spread:0,noise:0,flank:1,routes:true,traps:1,ow:1,revive:false,retreat:0},
    hard:{focus:22,spread:0,noise:0,flank:1.6,routes:true,traps:2,ow:'always',revive:true,retreat:.35}},

  // XP needed for levels 2 to 5.
  levels:[0,100,250,450,700],

  // Hit chance and damage.
  combat:{
    rangeFalloff:8,            // accuracy lost per tile past the weapon's best range
    gruntDamage:1.3,           // your squad's damage against unnamed enemies (not rivals, turrets or the bot)
    cover:{half:20,full:40},   // accuracy lost against a target in cover
    hunker:20,                 // extra cover penalty while hunkered
    heightBonus:[8,15,22],     // shooting down 0.5, 1 and 2+ levels
    lowGround:10,              // penalty shooting up half a level or more
    unaware:20,                // your bonus before the alarm goes up
    marked:10,                 // your bonus against a Spotted target
    minChance:5,maxChance:95,
    flankDamage:1.2,           // damage multiplier with no cover
    damageSpread:[.85,.3],     // each hit does dmg x (0.85 + up to 0.3)
    botDamage:.5},             // the escort bot takes half damage

  // Ability numbers. Cooldowns live with the abilities (AB in engine.js).
  abilities:{
    grenade:{dmg:30,spread:8,demo:15},
    suppress:{dmg:10},
    patch:{heal:40,revive:40,surgeonRevive:70},
    surgery:{heal:25,range:2},
    armourup:{shield:25},
    turret:{hp:60,fortifyHp:90},
    disguise:{turns:2,ghostTurns:3},
    healthPoint:10},           // health a held medical post restores each turn

  // Enemy decision making.
  ai:{
    shootAt:50,shootAtMarksman:40,  // take the shot straight away at this hit chance or better
    shootAfterMove:25,              // after moving, shoot at this chance or better, otherwise overwatch
    medicHeal:35,
    coverWeight:18,heightWeight:6},

  // Environmental traps.
  traps:{craneDamage:45,barrelDamage:40,enemyShootChance:.65},

  // Civilians per map theme (a random number in the range), before Low graphics trims it.
  civilians:{container:[6,10],founders:[2,4],other:[4,6]},

  // Rival squads: level and trait bonuses.
  rivals:{hpScale:.85,hpBase:10,hpPerLevel:8,accPerLevel:3,moveAtLevel:3,tough:15,steady:8,eagle:10,heights:10,fortifyTurret:30,enemyHpWithRivals:.9,enemyAccWithRivals:-2},

  // Turn budgets per operation. Each map sets its own (tools/maps/*.py, copied
  // into engine.js by sync.py). Put an id here to override it without
  // touching the map, for example x2:12.
  turns:{},
  // Extra turns for the attacking side in operations (you on attack, the
  // enemy on defence, where it means a longer hold): at the start and on
  // reaching each new stage.
  attackTurns:{start:2,stage:2}
};
