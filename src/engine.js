/* ===================== ARK TACTICS: CAMPAIGN ===================== */
// SPD scales every animation. Your own operatives always play at 1 (Watch);
// on the enemy turn it follows the Enemy speed setting, and 0 means Instant:
// sleeps and tweens finish at once, the camera stays put and shots skip the
// tracer, so only the hit and miss popups show.
let SPD=1;
const SPEEDS={watch:1,fast:.55,instant:0},SPEED_LABEL={watch:'Watch',fast:'Fast',instant:'Instant'};
const RS=()=>SPD||.05;
/* Seeded dice. Every gameplay roll (hits, damage, AI choices, spawns,
   civilians, traps, rival generation) comes from S.R, a seeded generator kept
   in the mission state, so the seed plus the command log reproduces a mission
   exactly. Cosmetic randomness (particles, sway, sound variation) stays on
   Math.random. ?seed=anything in the address starts the next mission on that
   seed. */
function seededRng(seed){let s=seed|0;const f=()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};f.get=()=>s;f.set=v=>{s=v|0};return f}
function hashSeed(v){if(/^\d+$/.test(String(v)))return Number(v)>>>0;let h=2166136261;for(const ch of String(v))h=Math.imul(h^ch.charCodeAt(0),16777619);return h>>>0}
let NEXT_SEED=null;try{const q=new URLSearchParams(location.search).get('seed');if(q!=null&&q!=='')NEXT_SEED=hashSeed(q)}catch(e){}
const rnd=()=>S&&S.R?S.R():Math.random();
const sleep=ms=>SPD?new Promise(r=>setTimeout(r,ms*SPD)):Promise.resolve();
const tween=(ms,fn)=>SPD?new Promise(res=>{const t0=performance.now(),dur=Math.max(1,ms*SPD);const st=now=>{const k=Math.min(1,(now-t0)/dur);fn(k);if(k<1)requestAnimationFrame(st);else res()};requestAnimationFrame(st)}):(fn(1),Promise.resolve());
const ease=k=>k<.5?2*k*k:1-Math.pow(-2*k+2,2)/2;
const D4=[[1,0],[-1,0],[0,1],[0,-1]];
const key=(x,z)=>x+','+z;
const ENEMY_OF={resistance:'security',security:'resistance'};

/* ---------- rules data ---------- */
const EB=TUNING.body;
const WPN=TUNING.weapons;
const LEVELS=TUNING.levels;
const lvlOf=xp=>{let l=1;for(let i=1;i<LEVELS.length;i++)if(xp>=LEVELS[i])l=i+1;return l};
const AB={
  grenade:{name:'Grenade',cd:2,tgt:'tile',range:4,desc:'Blast everything within 1 tile of the target, allies included. Smashes barricades.'},
  resupply:{name:'Resupply',cd:2,tgt:'ally',range:1,desc:'An adjacent ally’s abilities are ready again.'},
  suppress:{name:'Suppress',cd:3,tgt:'enemy',range:7,desc:'Pin a visible enemy: 10 damage and they lose their next turn.'},
  patch:{name:'Patch up',cd:1,tgt:'ally',range:1,desc:'Heal an adjacent ally or yourself for 40, or revive someone who is down.'},
  adrenaline:{name:'Adrenaline',cd:3,tgt:'ally',range:4,desc:'An ally within 4 tiles can move again this turn.'},
  surgery:{name:'Field surgery',cd:4,tgt:'self',desc:'Heal every ally within 2 tiles for 25.'},
  barricade:{name:'Barricade',cd:2,tgt:'build',desc:'Put half cover on an empty adjacent tile.'},
  turret:{name:'Turret',cd:5,tgt:'build',desc:'Deploy an auto-turret next to you. It fires at the end of every turn.'},
  dismantle:{name:'Dismantle',cd:0,tgt:'dismantle',desc:'Take down one of your own turrets, MG nests or barricades next to you. Uses the action.'},
  armourup:{name:'Armour up',cd:3,tgt:'ally',range:1,desc:'You or an adjacent ally gain a 25-point shield.'},
  spot:{name:'Spot',cd:2,tgt:'tile',range:9,desc:'Reveal a 3-tile radius for two turns. Spotted enemies are easier to hit.'},
  disguise:{name:'Disguise',cd:4,tgt:'self',desc:'The enemy ignores you for 2 turns, unless you attack or end next to them.'},
  emp:{name:'EMP',cd:4,tgt:'tile',range:5,desc:'Stun every enemy within 1 tile of the target for a turn, turrets included.'}};
const PERKS={
  tough:{name:'Thick skin',desc:'+15 maximum health.'},
  steady:{name:'Steady aim',desc:'+8 accuracy with every weapon.'},
  quick:{name:'Quick feet',desc:'+1 move each turn.'},
  eagle:{name:'Eagle eye',desc:'+1 vision. Spotted enemies are an extra 10 easier to hit.'},
  sharp:{name:'Sharpshooter',desc:'Overwatch shots get +10 accuracy instead of −10.'},
  dug:{name:'Dug in',desc:'Enemies get −10 accuracy against you while you’re in cover.'},
  parkour:{name:'Free runner',desc:'Wall-hops cost 1 move instead of 2.',body:'light'},
  climber:{name:'Climber',desc:'Climbing costs 1 move less: one level for 1, a two-level wall climb for 2.',body:'medium'},
  jugg:{name:'Juggernaut',desc:'Take 15% less damage.',body:'heavy'},
  breacher:{name:'Breacher',desc:'Shoulder-charging through a barricade or sheet wall costs 1 move instead of 2.',body:'heavy'},
  demo:{name:'Demolitions',desc:'Grenades deal +15 damage. Planting charges makes +1 extra progress.',cls:'soldier'},
  surgeon:{name:'Field surgeon',desc:'Revived allies come back with 70 health and can still act.',cls:'medic'},
  fortify:{name:'Fortifier',desc:'Your barricades give full cover. Your turrets have +30 health.',cls:'engineer'},
  ghost:{name:'Ghost',desc:'Disguise lasts 3 turns. Attacking from disguise gets +20 accuracy.',cls:'operative'},
  marksman:{name:'Marksman',desc:'With a sniper rifle: +2 range, and +10 damage when shooting down from higher ground.',wpn:'sniper'}};
const perkPicks=op=>Math.max(0,lvlOf(op.xp)-1-((op.perks||[]).length));
function perkOptions(op){const own=new Set(op.perks||[]);const ok=Object.entries(PERKS).filter(([id,p])=>!own.has(id)&&(!p.body||p.body===op.body)&&(!p.cls||p.cls===op.cls)&&(!p.wpn||p.wpn===op.weapon)).map(([id])=>id);
  const R=rng([...op.id].reduce((a,c)=>a*31+c.charCodeAt(0),7)+(op.perks||[]).length*101);const out=[];while(out.length<3&&ok.length)out.push(ok.splice(Math.floor(R()*ok.length),1)[0]);return out}
const BODY_WPN={light:['mpistol','smg','dmr','sniper'],medium:['smg','rifle','shotgun','dmr','sniper'],heavy:['rifle','shotgun','dmr','lmg','minigun']};
const CLASS_DESC={soldier:'Frontline fighter. Grenades clear cover, Resupply refreshes an ally, Suppress pins an enemy. Plants charges twice as fast.',medic:'Keeps the squad alive. Heals, revives the downed, and can give an ally a second move. The only way to revive mid-fight.',engineer:'Builds and fortifies. Barricades, auto-turrets and shields. Repairs objectives twice as fast.',operative:'Information and infiltration. Spots areas, disguises as the enemy and EMPs groups. Hacks twice as fast.'};
const CLASS_AB={soldier:['grenade','resupply','suppress'],medic:['patch','adrenaline','surgery'],engineer:['barricade','turret','armourup'],operative:['spot','disguise','emp']};
const AB_LVL=[1,2,4];
const OBJ_FAST={hack:'operative',plant:'soldier',repair:'engineer'};
const OBJ_VERB={hack:'Hack',plant:'Plant charge',repair:'Repair'};
const ETYPES=Object.fromEntries(Object.entries({
  trooper:{label:'Trooper',body:'medium',cls:'soldier',desc:'Standard rifleman. Takes cover and trades fire at medium range.'},
  heavy:{label:'Heavy',body:'heavy',cls:'soldier',desc:'Slow and tough with a minigun. Deadly up close, and charges through flimsy cover.'},
  marksman:{label:'Marksman',body:'medium',cls:'soldier',desc:'Long-range sniper. Prefers high ground and keeps its distance. Flank it.'},
  medic:{label:'Medic',body:'medium',cls:'medic',desc:'Heals wounded allies, so take it out first.'},
  engineer:{label:'Engineer',body:'heavy',cls:'engineer',desc:'Drops an auto-turret once it sees you.'},
  infiltrator:{label:'Infiltrator',body:'light',cls:'operative',desc:'Fast light flanker. Hunts exposed targets and climbs anything.'},
  turret:{label:'Turret',body:'turret',cls:'turret',desc:'Static auto-gun. Fires at the end of every enemy turn. Can’t move. EMP stuns it.'},
  leader:{label:'Cell leader',body:'medium',cls:'soldier',desc:'The target. Runs for the exit once the alarm goes up.'}}).map(([k,v])=>[k,{...v,...TUNING.enemies[k]}]));

/* ---------- roster ---------- */
const LOOK=o=>clean({...DEFAULT,...o});
const BASE_ROSTER={
  resistance:[LOOK({}),
    LOOK({name:'Mako',callsign:'Ballast',body:'heavy',cls:'engineer',weapon:'minigun',skin:4,face:'broad',expr:'neutral',facial:'beard',hair:'shaved',hairCol:0,headgear:'helmet',top:'long',armour:'scrap',primary:3,secondary:2,gloves:'tactical'}),
    LOOK({name:'Juno',callsign:'Static',body:'light',cls:'operative',weapon:'smg',skin:1,face:'angular',expr:'smirk',facial:'none',hair:'mohawk',hairCol:7,facegear:'hud',top:'tank',armour:'none',primary:4,secondary:5,legs:'jeans'}),
    LOOK({name:'Okoro',callsign:'Lighthouse',body:'medium',cls:'medic',weapon:'shotgun',skin:5,face:'long',expr:'neutral',facial:'goatee',hair:'dreads',hairCol:0,headgear:'bandana',top:'hoodie',armour:'carrier',primary:2,secondary:0})],
  security:[LOOK({name:'Vance',callsign:'Bulwark',faction:'security',body:'medium',cls:'soldier',weapon:'rifle',skin:0,face:'square',expr:'grim',facial:'none',hair:'crop',hairCol:3,headgear:'helmet',top:'long',armour:'carrier',primary:0,secondary:1,gloves:'tactical'}),
    LOOK({name:'Brask',callsign:'Rampart',faction:'security',body:'heavy',cls:'engineer',weapon:'lmg',skin:4,face:'broad',expr:'neutral',facial:'beard',hair:'shaved',hairCol:0,headgear:'riothelm',top:'jacket',armour:'riot',primary:2,secondary:0,gloves:'tactical'}),
    LOOK({name:'Ines',callsign:'Dial Tone',faction:'security',body:'light',cls:'operative',weapon:'smg',skin:2,face:'angular',expr:'smirk',facial:'none',hair:'slick',hairCol:0,headgear:'headset',facegear:'hud',top:'long',armour:'rig',primary:3,secondary:3,legs:'armoured'}),
    LOOK({name:'Tamsin',callsign:'Saline',faction:'security',body:'medium',cls:'medic',weapon:'smg',skin:1,face:'long',expr:'neutral',facial:'none',hair:'topknot',hairCol:4,top:'tee',armour:'carrier',primary:4,secondary:1})]};
const RECRUITS={
  wren:LOOK({name:'Wren',callsign:'Gull',body:'light',cls:'soldier',weapon:'smg',skin:3,face:'angular',expr:'smirk',facial:'none',hair:'spiky',hairCol:2,top:'hoodie',armour:'rig',primary:1,secondary:5}),
  dace:LOOK({name:'Dace',callsign:'Drydock',body:'heavy',cls:'medic',weapon:'shotgun',skin:2,face:'broad',expr:'neutral',facial:'chops',hair:'buzz',hairCol:5,headgear:'beanie',top:'jacket',armour:'carrier',primary:3,secondary:1}),
  tavi:LOOK({name:'Tavi',callsign:'Riptide',body:'medium',cls:'operative',weapon:'rifle',skin:0,face:'long',expr:'grim',facial:'none',hair:'crop',hairCol:8,facegear:'mask',top:'long',armour:'rig',primary:5,secondary:2,mark:'tattoo'}),
  halloran:LOOK({name:'Halloran',callsign:'Floodgate',faction:'security',body:'heavy',cls:'soldier',weapon:'minigun',skin:3,face:'square',expr:'grim',facial:'moustache',hair:'buzz',hairCol:1,headgear:'helmet',top:'long',armour:'riot',primary:0,secondary:5}),
  petra:LOOK({name:'Petra',callsign:'Sterile',faction:'security',body:'light',cls:'medic',weapon:'mpistol',skin:0,face:'angular',expr:'neutral',facial:'none',hair:'slick',hairCol:6,headgear:'cap',top:'tee',armour:'rig',primary:2,secondary:4}),
  corin:LOOK({name:'Corin',callsign:'Wrench',faction:'security',body:'medium',cls:'engineer',weapon:'shotgun',skin:5,face:'square',expr:'smirk',facial:'stubble',hair:'crop',hairCol:0,headgear:'goggles',top:'jacket',armour:'carrier',primary:1,secondary:3})};

/* ---------- missions ---------- */
const MISSIONS={resistance:[
 {id:'r1',title:'Dry Docks',tag:'Seize the command posts',
  brief:['The old dry docks are where the Ark keeps its spare desalination parts, and where Security keep a light patrol because nobody important ever goes there.','We need those docks before we can do anything else. Take both command posts, then clear out whoever is left.','Command posts heal or resupply whoever holds them, and they let you swap an operative’s class mid-mission.'],
  debrief:'The docks are ours. Better still, a young dockhand called Wren watched the whole thing from a crane and has asked to join.',
  h:["000000000000","022220000440","022221223440","022220000440","000000000000","000000000000","000000000000","000000022200","000000022200","000000000000","000000000000","000000000000"],
  map:["~~~~....~~~~","~..w.....XS~","~...C......~","~.........w~","~..C...C....","~...........","~.CCnCCCgCC.","~......w....","~..H........","~......~~...",".PP....~~...",".PP.......~~"],
  enemies:[['trooper', 10, 2], ['trooper', 2, 2], ['trooper', 6, 4], ['trooper', 8, 8]],reinf:[[3, [['trooper', 9, 3]]]],
  objectives:[{type:'capture'},{type:'eliminate'}],xp:80,recruit:'wren'},
 {id:'r2',title:'The Reservoir',tag:'Steal the purification codes',
  brief:['Security have locked the purification codes in a terminal above the main reservoir. With the codes, every Resistance district gets clean water without queuing for Security rations.','The platform is well guarded and they have a marksman up top. Move quietly: you start unseen, and shots against an unaware enemy are far more accurate.','Juno can crack the terminal in one go. Anyone else needs two attempts.'],
  debrief:'The codes are out. Taps in the lower districts are already running clean, and Dace, a dock medic who has patched up half the Resistance, has thrown in with you.',
  h:["002444444200","002444444200","002444444200","002223000200","001000000100","000000000000","000000000000","000000000000","000000000000","000000000000","000000000000","000000000000"],
  map:["~~.X....X.~~","~~....T...~~","~~.C....C.~~","~~..........","............","..C...w...C.","....C...C...","CCCnCCCCgCC.","...H........",".w.....C..w.","PPP.........","PPP......~~~"],
  enemies:[['trooper', 4, 1], ['marksman', 8, 1], ['heavy', 2, 1], ['trooper', 7, 2], ['trooper', 9, 5], ['trooper', 4, 5], ['turret', 6, 3]],reinf:[[3, [['trooper', 9, 0]]], [5, [['heavy', 9, 1]]]],
  objectives:[{type:'hack',targets:[[8,1]],need:2}],xp:100,recruit:'dace'},
 {id:'r3',title:'Container City',tag:'Grab the filter cartridge and get out',
  brief:['Somewhere in this maze of shipping containers is a crate of filter cartridges, enough to keep a whole district’s pumps alive for a year.','Find the cartridge, pick it up, and carry it to the exit in the top-left corner. Whoever carries it becomes everyone’s favourite target.','Security will flood in from the far side once they realise what is happening.'],
  debrief:'The cartridges are installed. Tavi, a smuggler who knows every container in the city, liked your work enough to sign up.',
  h:["000000000000","000220000440","000220000440","000000123440","000000000000","002220000000","002220000000","000000022200","000000022200","000002000000","000002000000","000000000000"],
  map:["EE.....X....","E........X..","...C......I.",".X..C.......","CCCCCnCCgC..","..........C.",".....w......","...C......w.",".X..........","...C.......X","PPP.....C...","PPP........."],
  enemies:[['trooper', 10, 1], ['infiltrator', 11, 6], ['trooper', 6, 2], ['heavy', 1, 2], ['medic', 8, 7], ['marksman', 3, 5]],reinf:[[3, [['trooper', 11, 11], ['trooper', 10, 11]]], [5, [['infiltrator', 0, 6]]]],
  objectives:[{type:'extract'}],xp:110,recruit:'tavi'},
 {id:'r4',title:'Founders’ Rise',tag:'Blow the relays and hold the square',
  brief:['This is it. The two signal relays on Founders’ Rise are how Security lock down every gate on the Ark. Blow both and the gates open for good.','Soldiers plant charges twice as fast. Once both relays are down, hold the square in the middle until the gates finish cycling.','Expect everything Security have left.'],
  debrief:'The gates are open. For the first time in years, anyone on the Ark can walk wherever they like. Now comes the hard part: deciding what to do with it.',
  h:["444444444444","444444444444","444443344444","222222222222","222222222222","222222222222","222222222222","001000000100","000000000000","000000000000","000000000000","000000000000"],
  map:["..X......X..",".T........T.","..C......C..",".w..w..w..w.","..C......C..",".....ZZ...H.","...w.ZZ.w...",".X........X.","...C.nn.C...",".w...S....w.","..PPPPPP....","............"],
  enemies:[['trooper', 3, 1], ['trooper', 8, 1], ['heavy', 6, 0], ['marksman', 0, 0], ['marksman', 11, 0], ['turret', 3, 3], ['medic', 8, 2], ['infiltrator', 11, 5], ['trooper', 2, 5]],reinf:[[4, [['trooper', 0, 11], ['trooper', 11, 11]]], [7, [['heavy', 11, 11]]]],
  objectives:[{type:'plant',targets:[[1,1],[10,1]],need:2},{type:'hold',turns:3}],xp:140}],
 security:[
 {id:'s1',title:'Ration Line',tag:'Hold the depot',alerted:true,
  brief:['A Resistance mob is marching on the ration depot. If they take it, the stores get looted and the whole lower Ark goes hungry next week instead of this one.','Hold the depot square for five turns. They will come from every side.','Every Security operative counts. Keep someone inside the square at all times.'],
  debrief:'The depot held and the rations went out on schedule. Halloran, a riot heavy who has held more lines than anyone, has been assigned to your team.',
  h:["440000000044","440000000044","000000000000","000222222000","000222222000","001222222100","001222222100","000222222000","000222222000","000000000000","440000000044","440000000044"],
  map:["....X..X....",".C........C.","...w....w...","...CZZZZC...","....ZZZZ....","....ZQQZ....","....ZQQZ....","....ZZZZ....","...CZZZZC...","...w....w...",".C..H...S.C.","....X..X...."],
  enemies:[['trooper', 0, 0], ['infiltrator', 11, 11], ['trooper', 11, 0]],reinf:[[2, [['trooper', 11, 6], ['trooper', 0, 6]]], [3, [['heavy', 6, 11]]], [4, [['infiltrator', 0, 11], ['trooper', 6, 0]]], [5, [['marksman', 11, 0]]]],
  objectives:[{type:'hold',turns:5}],xp:80,recruit:'halloran'},
 {id:'s2',title:'Pumping Station',tag:'Repair the pump under fire',
  brief:['Saboteurs have wrecked the main pump that feeds the upper districts. No pump, no water, for anyone.','Get to the pump and repair it. Engineers work twice as fast, and the job needs four units of progress.','The Resistance have taken the high walkways. Watch the marksmen.'],
  debrief:'The pump is running. Petra, a field medic from the upper districts, has requested a transfer to your unit.',
  h:["444444444444","444222222444","442222222244","422000000224","420000000024","420000000024","420000000024","422100001224","442222222244","000122221000","000000000000","000000000000"],
  map:["..X......X..","..........C.",".C........w.","..w......w..","...C....C...","......T.....","....w...w...","............","..C......C..","............",".w.PPPPPP.w.","............"],
  enemies:[['marksman', 1, 1], ['marksman', 10, 0], ['trooper', 3, 2], ['trooper', 8, 2], ['heavy', 5, 1], ['infiltrator', 6, 4]],reinf:[[3, [['trooper', 0, 4], ['trooper', 11, 4]]], [5, [['heavy', 6, 1]]]],
  objectives:[{type:'repair',targets:[[5,4]],need:4}],xp:100,recruit:'petra'},
 {id:'s3',title:'Smuggler’s Run',tag:'Stop the cell leader escaping',
  brief:['Intelligence has located the Resistance cell leader behind the reservoir job. He is meeting contacts in the old market.','Down him before he reaches the boats at the top of the map. He doesn’t know you are coming, so the longer you stay hidden, the better.','Once the alarm goes up, he will run.'],
  debrief:'The cell leader is in custody. Corin, a Security engineer who rigged half the market’s cameras, wants in on whatever you do next.',
  h:["000000000000","000000000000","022200002220","022200002220","022231132220","000000000000","000000000000","004440044400","004430034400","000000000000","000000000000","000000000000"],
  map:["~~~~EEEE~~~~","~...........",".......C....","..C......w..","............","CCCnCCCCgCC.","............","...X.....w..","............",".C..H....C..","...PPPPPP...","~~~~~~~~~~~~"],
  enemies:[['leader', 6, 6], ['trooper', 4, 6], ['heavy', 7, 4], ['marksman', 3, 2], ['medic', 10, 3], ['infiltrator', 1, 1]],reinf:[[4, [['trooper', 1, 1], ['trooper', 10, 1]]]],
  objectives:[{type:'kill',who:'leader'}],xp:110,recruit:'corin'},
 {id:'s4',title:'Lockdown',tag:'Seal the floodgates, then clear the area',
  brief:['The Resistance are trying to open the floodgates and drain the upper reservoir into their districts. It would flood the lower decks within a day.','Lock both floodgate terminals (operatives do it in one go), then clear every remaining Resistance fighter from the area.','This is the last big push. End it here.'],
  debrief:'The floodgates are sealed and the Resistance assault has collapsed. The Ark is quiet, for now. Quiet has never lasted long here.',
  h:["444420024444","444420024444","444420024444","333320023333","222220022222","100000000001","000000000000","000000000000","022200002220","022200002220","000000000000","000000000000"],
  map:["..X......X..",".T........T.","..C......C..","............","..w......w..","............","CCnCC..CCgCC","....S..H....","..w......w..",".C........C.","...PPPPPP...","............"],
  enemies:[['trooper', 3, 0], ['trooper', 8, 0], ['heavy', 5, 5], ['marksman', 0, 1], ['marksman', 11, 1], ['medic', 6, 4], ['infiltrator', 2, 5], ['turret', 4, 2]],reinf:[[3, [['trooper', 5, 0], ['trooper', 6, 0]]], [5, [['heavy', 5, 0]]]],
  objectives:[{type:'hack',targets:[[1,1],[10,1]],need:2},{type:'eliminate'}],xp:140}]};

/* ---------- operations: long multi-stage missions ---------- */
const OPERATIONS=[{id:'x1',title:'Container City Push',tag:'Gate, escort, crane, extract',long:true,turns:11,xp:160,
  brief:{resistance:['Security have dug into the old container yards at the edge of our district and taken the dock crane. While they hold it, nothing gets in or out by sea.','This is a long push. Blow the gate, then escort our maintenance bot down the main street to the crane. Get the crane running, grab the filter cache from the lab container and get it out on the boats.','Each objective you complete buys more time. The front moves with you: your drop point advances, and Security fall back to new lines.'],
         security:['The Resistance have fortified the container yards around the dock crane. Command wants the crane back and the cargo they are hiding in the lab container.','This is a long push. Breach the gate, escort the maintenance bot down the main street to the crane, repair it, then extract the cargo by boat.','Each objective you complete buys more time. Your drop point moves up behind you as the line advances, and the enemy will fall back to defend.']},
  debrief:{resistance:'The crane is ours and the cache is on its way to the district clinics. Security will think twice before setting foot in Container City again.',security:'The crane is back under Security control and the cargo is secured. The yards are quiet, for now.'},
  h:["000000000000000000000000","000000000000000000000000","000000000000000000000000","000000000022222008880000","000000000022222008880000","000000000022222008880000","000000000022222000000000","000000000001100000000060","000000000000000000000000","000000000000000000000000","000000000000000000000000","008880444000000000000000","008888444000000000000000","008886000000000000000000","000004204400000000000000","000000004400000000000000","000000000000000000000000","000000000000088880088880","000000000000068888888880","000000000000048880088880","000000000000020000000000","000000000000000000000000","660666666600006666660666","660666666600006666660666","000000006000000000000000","000000004000000000000000","000000002000000000000000","000000000000000000000000","000000000000000000000000","000000000000000044400000","000000000000000044400000","000000000000000000000000"],
  map:["~~~~~~~~~~~~~~~~~E~~EE~.","~~~~~~~~~~~~~~~~~.C....w","~..C.....w....wC........","~BBBBBBB..C...C.....BBBB","~B...C.B....T.......BBBB","~B.I....................","~BC..w.B..w...w.........","~B.....B.......X...X....","~BBB.BBB........CwC.....","~......BBC....CX...X.C..","~.C..C.BB..w.w..........","BB.C...........BBBBBBBBB","BBww...........B.C..CBBB","BB........w........w.BBB","BB.............B.C...BBB","..........w....BBB.BBBBB",".X.....X..w..C.......C..","...w.w.........w.....C.B","..C.w.C..BB....w.......B","...w.w...BB............B",".X.....X..C............B",".........B.....C....w...","..n.......DDDD..........","..n.......DDDD......K...","........................","BB...C....Cww.C...X.wX..","BB.BBB.............CC.C.","BB.BBBw...C..C.B.wX..X..","BB...BBB............BB..",".....BBB............BB..",".........PP..PP.........","........................"],
  feat:["........................","........................","........................","........................",".................L......","..........L...L.........","........................","......................L.","........................","........................","........................","........................","........................","........................","........................","........................","........................","........................","........................","........................","......................L.","........................",".......L........L.......",".................L......","........................","........................","........................","........................","........................","........................","...............L........","........................"],
  zips:[[2,12,4,21],[21,18,17,10],[18,4,13,8]],
  points:[{"type":"supply","x":23,"z":31},{"type":"supply","x":0,"z":21},{"type":"supply","x":16,"z":10}],
  traps:[{"type":"crane","x":15,"z":6,"area":[[11,8],[12,8],[11,9],[12,9]],"crate":[11,8]},{"type":"barrels","x":8,"z":25},{"type":"barrels","x":15,"z":24},{"type":"steam","x":14,"z":16,"line":[[13,17],[13,18],[12,19]]},{"type":"fuel","x":9,"z":10,"area":[[8,10],[7,10],[8,9],[7,9]]}],
  bld:[{"t":"warehouse","x":1,"z":3,"w":7,"d":6,"lv":0,"face":"s","doors":[[4,8],[7,5]]},{"t":"office","x":17,"z":3,"w":3,"d":3,"lv":8,"face":"w"},{"t":"stack","x":20,"z":3,"w":4,"d":2,"lv":0,"face":"s","st":3},{"t":"tower","x":22,"z":7,"w":1,"d":1,"lv":6,"face":"s"},{"t":"hall","x":15,"z":7,"w":5,"d":3,"lv":0,"face":"w","use":"fishery"},{"t":"radio","x":7,"z":9,"w":2,"d":2,"lv":0,"face":"e"},{"t":"stack","x":0,"z":11,"w":2,"d":4,"lv":0,"face":"e","st":4},{"t":"home","x":2,"z":11,"w":3,"d":3,"lv":8,"face":"e"},{"t":"yard","x":2,"z":11,"w":3,"d":3,"lv":0,"face":"s","use":"school"},{"t":"deck","x":5,"z":12,"w":1,"d":3,"lv":0,"face":"e"},{"t":"deck","x":6,"z":14,"w":1,"d":1,"lv":0,"face":"e"},{"t":"home","x":6,"z":11,"w":3,"d":2,"lv":4,"face":"s","col":"#c98a2a"},{"t":"cantina","x":8,"z":14,"w":2,"d":2,"lv":4,"face":"e"},{"t":"yard","x":10,"z":14,"w":1,"d":3,"lv":0,"face":"s","use":"bar"},{"t":"hall","x":1,"z":16,"w":7,"d":5,"lv":0,"face":"e","use":"market"},{"t":"shack","x":9,"z":18,"w":2,"d":2,"lv":0,"face":"e"},{"t":"shrine","x":9,"z":21,"w":1,"d":1,"lv":0,"face":"e"},{"t":"warehouse","x":15,"z":11,"w":7,"d":5,"lv":0,"face":"w","doors":[[15,13],[18,15]],"use":"works"},{"t":"stack","x":22,"z":11,"w":2,"d":5,"lv":0,"face":"w","st":3},{"t":"deck","x":13,"z":17,"w":1,"d":4,"lv":0,"face":"w"},{"t":"home","x":14,"z":17,"w":3,"d":3,"lv":8,"face":"w"},{"t":"bridge","x":17,"z":18,"w":2,"d":1,"lv":8,"face":"s"},{"t":"home","x":19,"z":17,"w":4,"d":3,"lv":8,"face":"w","col":"#2f6e8a"},{"t":"yard","x":19,"z":17,"w":4,"d":3,"lv":0,"face":"s","use":"coop"},{"t":"yard","x":14,"z":17,"w":3,"d":3,"lv":0,"face":"s","use":"garden"},{"t":"stack","x":23,"z":17,"w":1,"d":4,"lv":0,"face":"w","st":4},{"t":"yard","x":10,"z":12,"w":1,"d":2,"lv":0,"face":"s","use":"noodles"},{"t":"home","x":0,"z":22,"w":2,"d":2,"lv":6,"face":"s","col":"#8a2f2a"},{"t":"home","x":3,"z":22,"w":7,"d":2,"lv":6,"face":"s","col":"#8a2f2a"},{"t":"home","x":14,"z":22,"w":6,"d":2,"lv":6,"face":"s","col":"#3d5f7a"},{"t":"home","x":21,"z":22,"w":3,"d":2,"lv":6,"face":"s","col":"#3d5f7a"},{"t":"deck","x":8,"z":24,"w":1,"d":3,"lv":0,"face":"s"},{"t":"stack","x":0,"z":25,"w":2,"d":4,"lv":0,"face":"e","st":3},{"t":"shack","x":3,"z":26,"w":3,"d":2,"lv":0,"face":"e"},{"t":"hall","x":18,"z":25,"w":4,"d":3,"lv":0,"face":"w","use":"clinic"},{"t":"distillery","x":5,"z":28,"w":3,"d":2,"lv":0,"face":"n"},{"t":"yard","x":9,"z":24,"w":7,"d":5,"lv":0,"face":"s","use":"scrap"},{"t":"magnet","x":15,"z":27,"w":1,"d":1,"lv":0,"face":"s","rot":-2.2},{"t":"tank","x":20,"z":28,"w":2,"d":2,"lv":0,"face":"n"},{"t":"home","x":16,"z":29,"w":3,"d":2,"lv":4,"face":"n","col":"#4f6b3a"}],tunnels:[[4,29,6,21],[16,21,13,9],[22,31,21,21]],vents:[[6,9,4,4],[14,12,19,14],[8,20,4,13],[16,24,16,21]],winches:[[19,6,19,5],[16,16,16,17],[15,24,15,23],[3,14,3,13]],extras:[{"t":"hull","x":4,"z":-4,"rot":0.35,"len":10},{"t":"boat","x":17,"z":-2,"rot":1.2},{"t":"boat","x":21,"z":-3,"rot":0.4},{"t":"boat","x":9,"z":-3,"rot":2.6}],
  stages:[{"name":"Breach the gate","objectives":[{"type":"plant","label":"Blow the gate","targets":[[11,23]],"need":2,"clears":[[10,22],[12,22],[13,22],[10,23],[12,23],[13,23],[11,22]]}],"spawns":null,"addTurns":0,"enemies":[["marksman",5,22],["marksman",18,22],["trooper",11,21],["heavy",12,20],["infiltrator",19,21],["turret",14,21],["engineer",8,21],["trooper",3,21]],"reinf":[[3,[["trooper",6,20],["trooper",17,21]]]]},{"front":21,"name":"Escort the bot","objectives":[{"type":"escort","path":[[12,24],[12,23],[12,22],[12,21],[12,20],[12,19],[12,18],[12,17],[12,16],[12,15],[12,14],[12,13],[12,12],[12,11]],"hp":360}],"spawns":[[10,24],[11,24],[12,24],[13,24]],"addTurns":9,"enemies":[["marksman",4,11],["marksman",20,18],["trooper",9,12],["trooper",17,13],["heavy",12,11],["medic",4,17],["infiltrator",16,19],["engineer",13,14]],"reinf":[[3,[["trooper",3,10],["trooper",20,10]]],[5,[["heavy",12,9]]]]},{"front":10,"name":"Take the docks","objectives":[{"type":"repair","label":"Repair the crane","targets":[[12,4]],"need":5},{"type":"extract"}],"spawns":[[11,13],[12,13],[11,12],[12,12]],"addTurns":10,"enemies":[["trooper",9,7],["trooper",16,9],["heavy",12,5],["marksman",18,4],["marksman",22,7],["medic",13,3],["infiltrator",4,6],["engineer",10,4]],"reinf":[[2,[["trooper",17,1],["trooper",21,1]]],[4,[["heavy",20,1]]]]}],
  secondaries:[{"id":"door","type":"hack","stage":0,"targets":[[20,23]],"need":2,"label":"Hack the side door"},{"id":"mg","type":"mg","stage":1,"targets":[[12,18]],"need":2,"label":"Build an MG nest"}]}];
{const a=OPERATIONS[0];OPERATIONS.push({id:'x1d',title:'Container City Hold',tag:'Defend the gate, the street and the crane',long:true,defend:true,turns:11,xp:160,h:a.h,map:a.map,feat:a.feat,zips:a.zips,points:a.points,traps:a.traps,bld:a.bld,tunnels:a.tunnels,vents:a.vents,winches:a.winches,extras:a.extras,
  brief:{resistance:['Security are coming for the dock crane, and for the filter cache in the lab container. This is our district. They do not get through.','Hold them as long as you can. They will try to blow the gate, push a maintenance bot down the main street to the crane, repair it and take the cache out by boat.','Every turn you hold counts. If the gate falls, fall back to the next line. Defuse their charges, shoot the bot, and stop anyone carrying the cache.'],
         security:['The Resistance are pushing on the dock crane to seize the cargo we hold in the yards. Hold them off until relief arrives.','They will try to blow the gate, push a stolen maintenance bot to the crane, repair it and take the cargo out by boat.','Every turn you hold counts. If a line falls, fall back to the next. Defuse charges, disable the bot, and stop the carrier.']},
  debrief:{resistance:'They broke against our lines and pulled back. Container City stands, and the cache stays with the people who need it.',security:'The attack has failed and the crane is secure. Relief is on its way.'},
  stages:[{name:'The gate',pspawns:[[9,20],[11,20],[12,20],[14,21]],espawns:[[9,30],[10,30],[13,30],[14,30],[11,31],[12,31]],size:6,pool:['trooper','engineer','trooper','medic','infiltrator','heavy'],objectives:[{type:'plant',dlabel:'Stop them blowing the gate',label:'Blow the gate',targets:[[11,23]],need:4,clears:[[10,22],[12,22],[13,22],[10,23],[12,23],[13,23],[11,22]]}],addTurns:0},
    {name:'The street',pspawns:[[11,12],[12,12],[10,11],[13,11]],espawns:[[10,24],[11,24],[12,24],[13,24],[9,24],[14,24]],size:7,pool:['trooper','engineer','heavy','trooper','medic','infiltrator','marksman'],objectives:[{type:'escort',dlabel:'Stop the bot',path:a.stages[1].objectives[0].path,hp:260}],addTurns:7},
    {name:'The crane',pspawns:[[11,3],[13,3],[12,5],[9,5]],espawns:[[11,13],[12,13],[11,12],[12,12],[10,11],[13,11]],size:7,pool:['engineer','trooper','heavy','engineer','medic','infiltrator','trooper'],objectives:[{type:'repair',dlabel:'Stop the crane repair',label:'Repair the crane',targets:[[12,4]],need:5},{type:'extract',dlabel:'Stop them taking the cache'}],addTurns:7}],
  secondaries:[]})}
OPERATIONS.push({"id":"x2","title":"Breakout","tag":"Sea wall, prison yard, getaway","long":true,"turns":11,"xp":180,portrait:"prisoner","civ":3,"brief":{"resistance":["Security have taken one of ours, the organiser who got the water rationing reversed in the lower decks. They are holding her in the island prison under the tower, and they mean to make an example of her.","Blow the sea wall gate, get through the prison yard and hack the cell block door. She will fight with whatever we can find her. Then get her out over the barracks or the rooftops to the boats.","Searchlights sweep the yard. Stay out of the beams or hack their panels. If she goes down, get a medic to her fast: we do not leave without her."],"security":["Resistance agitators have the island prison in their sights. Command has given us the drill: we play the breakout ourselves, to find the holes before they do.","Blow the sea wall gate, take the prison yard, open the cell block and get the 'prisoner' to the boats. Treat it like the real thing.","Searchlights sweep the yard. Stay out of the beams or hack their panels. If she goes down, get a medic to her fast: we do not leave without her."]},"debrief":{"resistance":"She is on the boat and the tower is burning behind us. Tomorrow every crew on the lower decks will know Security can be beaten in its own house.","security":"The drill is done and the holes are mapped. Next time the Resistance try it, we will be ready."},"h":["000000000000000000000000","000000000000000000000000","000000000000000000000000","000000444448880000000000","000000444448886000000000","000000444448884000000000","000000000000000000000000","000000000000000000000000","000000000000000000000000","000000000000000000000000","000000000000000000000000","888880000000000000000000","888888000000000000000000","888886000000000000000000","888884000000000000000000","000000000000000000000000","000000000000000000000000","000000000000000000000000","000000000000000000000000","000000000000000000000000","000000000000000000000000","000000000000000000000000","660668666600006668666066","660668666600006668666066","000000000000000000000000","000000000000000000000000","000000000000000000000000","000000000000000000000000","000000000000000000000000","000000000000000000000000","000000000000000000000000","000000000000000000000000"],"map":["~~EEE~~~~~~~~..~~~~~~~~~","........C.......B.......","BB.C..............BBBB..","BB................BBBB..","BB................BBBB..","BB................BBBB..","BB......................","BB...w................C.",".........w.....C.C..w...",".w..............w.......","........................","........BBBBB.BB..BBBBB.","........BCC...CB..B.C.B.","........B.w..w.B.....CB.","........BBB.BBBB..BBBBB.","...........T............","X....X.............w..BB","..w.....w......w......BB","....w.................BB","..wC.......ww....B....BB","X....X.C........C.....BB","......................BB","..........DDDD.......n..","..K.......DDDD.......n..","........................",".C....C.w......w.C....C.","....BB.....ww.....BB....","..w..................w..","......C..........C......","........................","~~~~~~~~.PP..PP.~~~~~~~~","~~~~~~~~........~~~~~~~~"],"feat":["........................","........................","........................","........................","........................","........................","...........L............","........................","........................","........................","........................","........................","........................","........................","........................","........................","........................","........................","........................","........................","........................","........................","........L......L........",".......L................","........................","........................","........................","........................","........................","........................","........................","........................"],"bld":[{"t":"block","x":0,"z":2,"w":2,"d":6,"lv":0,"face":"e","st":3},{"t":"apt","x":6,"z":3,"w":5,"d":3,"lv":4,"face":"s"},{"t":"apt","x":11,"z":3,"w":3,"d":3,"lv":8,"face":"s"},{"t":"deck","x":14,"z":4,"w":1,"d":2,"lv":0,"face":"w"},{"t":"spire","x":18,"z":2,"w":4,"d":4,"lv":0,"face":"s","st":9},{"t":"kiosk","x":16,"z":1,"w":1,"d":1,"lv":0,"face":"w"},{"t":"yard","x":14,"z":7,"w":5,"d":3,"lv":0,"face":"s","use":"plaza"},{"t":"cellblock","x":8,"z":11,"w":8,"d":4,"lv":0,"face":"s","doors":[[11,14],[13,11]],"use":"cells"},{"t":"apt","x":0,"z":11,"w":5,"d":4,"lv":8,"face":"e"},{"t":"deck","x":5,"z":12,"w":1,"d":3,"lv":0,"face":"e"},{"t":"atrium","x":0,"z":16,"w":6,"d":5,"lv":0,"face":"e","use":"mess"},{"t":"cellblock","x":18,"z":11,"w":5,"d":4,"lv":0,"face":"w","doors":[[18,13]],"use":"armoury"},{"t":"block","x":22,"z":16,"w":2,"d":6,"lv":0,"face":"w","st":5},{"t":"kiosk","x":17,"z":19,"w":1,"d":1,"lv":0,"face":"w"},{"t":"yard","x":6,"z":16,"w":14,"d":5,"lv":0,"face":"s","use":"plaza"},{"t":"wallw","x":0,"z":22,"w":2,"d":2,"lv":6,"face":"s"},{"t":"wallw","x":3,"z":22,"w":7,"d":2,"lv":6,"face":"s"},{"t":"wallw","x":14,"z":22,"w":7,"d":2,"lv":6,"face":"s"},{"t":"wallw","x":22,"z":22,"w":2,"d":2,"lv":6,"face":"s"},{"t":"apt","x":5,"z":22,"w":1,"d":2,"lv":8,"face":"s"},{"t":"apt","x":17,"z":22,"w":1,"d":2,"lv":8,"face":"s"},{"t":"kiosk","x":4,"z":26,"w":2,"d":1,"lv":0,"face":"s"},{"t":"kiosk","x":18,"z":26,"w":2,"d":1,"lv":0,"face":"s"}],"tunnels":[[2,28,4,21],[16,16,16,9]],"vents":[[20,25,17,20],[6,9,1,1]],"winches":[[15,24,15,23],[9,7,9,6],[5,15,5,14]],"extras":[{"t":"boat","x":3,"z":-2,"rot":1.4},{"t":"boat","x":13,"z":-3,"rot":2.2},{"t":"boat","x":6,"z":33,"rot":0.3},{"t":"boat","x":18,"z":34,"rot":2.8}],"zips":[[2,12,6,9],[12,4,14,1],[16,23,19,18]],"stages":[{"name":"The sea wall","objectives":[{"type":"plant","label":"Blow the wall gate","targets":[[11,23]],"need":2,"clears":[[10,22],[12,22],[13,22],[10,23],[12,23],[13,23],[11,22]]}],"spawns":null,"addTurns":0,"enemies":[["marksman",5,22],["marksman",17,22],["trooper",8,23],["trooper",15,23],["heavy",12,21],["trooper",19,25],["engineer",4,25]],"reinf":[[3,[["trooper",9,20],["trooper",14,20]]]]},{"front":21,"name":"The prison yard","objectives":[{"type":"hack","label":"Hack the cell door panel","targets":[[11,15]],"need":3}],"spawns":[[10,24],[11,24],[12,24],[13,24]],"addTurns":9,"enemies":[["marksman",2,12],["marksman",19,12],["trooper",8,18],["trooper",15,18],["heavy",11,16],["medic",14,16],["engineer",6,15],["infiltrator",19,18]],"reinf":[[3,[["trooper",1,10],["trooper",21,10]]]]},{"front":10,"name":"The getaway","objectives":[{"type":"rescue","label":"Get her to the boats"}],"spawns":[[10,10],[11,10],[12,10],[13,10]],"addTurns":9,"enemies":[["trooper",4,6],["trooper",8,8],["marksman",12,4],["heavy",5,2],["infiltrator",15,6],["medic",3,4],["marksman",7,4]],"reinf":[[2,[["trooper",13,0],["trooper",14,0]]],[4,[["heavy",14,0]]]]}],"secondaries":[{"id":"hatch","type":"hack","stage":0,"targets":[[2,23]],"need":2,"label":"Hack the service hatch"}],"points":[{"type":"supply","x":23,"z":31},{"type":"supply","x":0,"z":21},{"type":"supply","x":23,"z":9},{"type":"searchlight","x":0,"z":26,"dir":[1,0],"len":7},{"type":"searchlight","x":23,"z":24,"dir":[-1,0],"len":7},{"type":"searchlight","x":7,"z":21,"dir":[1,0],"len":9},{"type":"searchlight","x":21,"z":15,"dir":[-1,0],"len":8}],"traps":[{"type":"steam","x":16,"z":24,"line":[[15,25],[14,25],[13,25]]},{"type":"barrels","x":3,"z":29},{"type":"drawbridge","x":15,"z":1,"tiles":[[13,0],[14,0]]},{"type":"fuel","x":19,"z":21,"area":[[18,20],[19,20],[18,21],[20,21]]}]});
{const a=OPERATIONS.find(o=>o.id==='x2'),dm=a.map.map((r,z)=>z===12?r.slice(0,12)+'I'+r.slice(13):r);OPERATIONS.push({id:'x2d',title:'Breakout: Lockdown',tag:'Hold the wall, the yard and the boats',long:true,defend:true,turns:11,xp:180,portrait:'prisoner',civ:3,h:a.h,map:dm,feat:a.feat,zips:a.zips,points:a.points.filter(p=>p.type!=='hatch'),traps:a.traps.filter(t=>t.type!=='drawbridge'),bld:a.bld,tunnels:a.tunnels,vents:a.vents,winches:a.winches,extras:a.extras,
  brief:{resistance:["Security are running a lockdown drill at the island prison, and we have been asked to play the attackers so they learn nothing useful. We play it straight: hold the prison against Security's own breach team.","Hold the wall, then the yard, then stop them carrying the 'prisoner' to the boats. Each line that falls adds more turns to survive."],security:["The Resistance are hitting the island prison to break out their organiser. If she walks out of there, every pump crew in the lower decks walks out with her.","They will blow the sea wall gate, push through the prison yard to the cell block, and try to get her to their boats.","Hold them as long as you can. The searchlights are ours: keep their panels safe. If a line falls, fall back to the next."]},
  debrief:{resistance:"The drill is over. Security learned their own walls hold, which is exactly what we wanted them to think.",security:"The breakout failed and the prisoner stays where she is. The tower holds."},
  stages:[{name:'The sea wall',pspawns:[[8,23],[12,21],[15,23],[5,22]],espawns:[[9,30],[10,30],[13,30],[14,30],[8,30],[9,31]],size:6,pool:['trooper','engineer','trooper','medic','infiltrator','heavy'],objectives:[{type:'plant',dlabel:'Stop them blowing the wall gate',label:'Blow the wall gate',targets:[[11,23]],need:4,clears:[[10,22],[12,22],[13,22],[10,23],[12,23],[13,23],[11,22]]}],addTurns:0},
    {name:'The prison yard',pspawns:[[11,16],[14,16],[6,15],[8,18]],espawns:[[10,24],[11,24],[12,24],[13,24],[9,24],[10,25]],size:7,pool:['trooper','infiltrator','heavy','trooper','medic','infiltrator','marksman'],objectives:[{type:'hack',dlabel:'Stop them opening the cell block',label:'Hack the cell door panel',targets:[[11,15]],need:4}],addTurns:6},
    {name:'The boats',pspawns:[[5,2],[3,4],[4,6],[8,8]],espawns:[[10,10],[11,10],[12,10],[13,10],[9,10],[10,9]],size:7,pool:['trooper','infiltrator','heavy','trooper','medic','trooper','marksman'],objectives:[{type:'extract',dlabel:'Stop them getting her to the boats',label:'Get her to the boats'}],addTurns:6}],
  secondaries:[]})}
OPERATIONS.push({"id":"x3","title":"Terminal: Data Run","tag":"Concourse, vault, monorail","long":true,"turns":11,"xp":180,"civ":7,"brief":{"security":["The Resistance have been running the old transit terminal as their own station: a mainframe full of pump schedules, ration lists and the names of every crew that helps them. All of it sits on one data key in the terminal vault.","Hack the mainframe in the concourse to lift the security shutters. Crack the safe in the baggage hall and take the key. Then carry it up to the platform and get it onto the monorail before they can stop you.","The terminal is full of people trying to get home. They are not the enemy. Watch your fire."],"resistance":["Security want the terminal, and they want it badly enough that command has asked us to rehearse the raid ourselves before they do: find the weak points, then fix them.","Hack the mainframe in the concourse to lift the shutters. Crack the safe in the baggage hall and take the data key. Carry it to the platform and get it onto the monorail.","Refugees are crowded into the terminal. Play it for real, but watch your fire."]},"debrief":{"security":"The key is on the monorail and the terminal is ours. Every crew on that list will be getting a knock on the door by morning.","resistance":"The rehearsal is done and the holes are mapped: the shutters, the safe, the platform. By tomorrow they will be fixed."},"h":["002222222222222222222200","002222222222222222222200","002222222222222222222200","002222222222222222222200","000000100000000001000000","000000000000000000000000","000000000000000888860000","000000000000000888840000","000000000000000888820000","000000000000000000000000","000000000000000000000000","000000000004400000000000","000000000004400000000000","000000000000000000000000","000000000000000000000000","000000000000000000000000","000000000000000000000000","000000000000000000000000","000000000000000000000000","000000000000000000000000","000000000000000000000000","000000000000000000000000","000000000000000000000000","660000000000000000000066","660000000000000000000066","660000000000000000000066","660000000000000000000066","000000000000000000000000","000000000000000000000000","000000000000000000000000","000000000000000000000000","000000000000000000000000"],"map":["B........EEEE..........B","B...C...w......w...C...B","B......................B","B......................B","B......................B","B...................w..B","B.X....X..C............B","B...w..................B","B..C.w.......C.........B","B.X....X.w..w........C.B","B......................B","w............BBB.BB.BBBB","..BBBB.BBBB..B.T..B.BBBB","..BC......B..B...IB.BBBB","..B.ww.ww.B..BC...B.BBBB","..B..........B...wB.....","..B.ww.ww.B..BB.BBBBBBBB","..B......CB..w.....BBBBB","..BBBB.BBBB.C......BBBBB",".C...............C.BBBBB","........................","BBBBnBBBBBDDDDBBBBBKBBBB","....X..............X....",".....C............C.....",".......ww..T...ww.......","...........C............","..........w..w..........","....X..............X....",".C.......C....C.......C.","......w..........w......","..w......PP..PP......w..","........................"],"feat":["........................","........................","........................",".......rr..L...rr.......","........................","........................","........................","...............L........","........................","........................","........................","........................","........................","........................","........................","........................","........................","........................","........................","........................","........................","........................","........................","........................","........................","........................",".L....................L.","........................","........................","........................","........................","........................"],"bld":[{"t":"piperack","x":0,"z":0,"w":1,"d":11,"lv":0,"face":"e"},{"t":"piperack","x":23,"z":0,"w":1,"d":11,"lv":0,"face":"w"},{"t":"hall","x":2,"z":6,"w":6,"d":4,"lv":0,"face":"e","use":"mess"},{"t":"ctrl","x":15,"z":6,"w":4,"d":3,"lv":8,"face":"w"},{"t":"deck","x":19,"z":6,"w":1,"d":3,"lv":0,"face":"w"},{"t":"warehouse","x":2,"z":12,"w":9,"d":7,"lv":0,"face":"e","doors":[[6,18],[10,15],[6,12]],"use":"baggage"},{"t":"warehouse","x":13,"z":11,"w":6,"d":6,"lv":0,"face":"s","doors":[[15,16],[16,11]],"use":"vault"},{"t":"silo","x":20,"z":11,"w":4,"d":4,"lv":0,"face":"w"},{"t":"refinery","x":19,"z":16,"w":5,"d":4,"lv":0,"face":"w"},{"t":"ctrl","x":11,"z":11,"w":2,"d":2,"lv":4,"face":"s"},{"t":"piperack","x":0,"z":21,"w":4,"d":1,"lv":0,"face":"s"},{"t":"piperack","x":5,"z":21,"w":5,"d":1,"lv":0,"face":"s"},{"t":"piperack","x":14,"z":21,"w":5,"d":1,"lv":0,"face":"s"},{"t":"piperack","x":20,"z":21,"w":4,"d":1,"lv":0,"face":"s"},{"t":"ctrl","x":0,"z":23,"w":2,"d":4,"lv":6,"face":"e"},{"t":"ctrl","x":22,"z":23,"w":2,"d":4,"lv":6,"face":"w"},{"t":"atrium","x":4,"z":22,"w":16,"d":6,"lv":0,"face":"s","use":"ticket"}],"tunnels":[[2,29,1,13],[21,29,12,10]],"vents":[[4,22,3,17],[18,18,17,14]],"winches":[[12,13,12,12],[14,7,15,7]],"extras":[{"t":"monorail","x0":-2,"x1":25,"z":-1,"y":1.9,"car":10.5}],"zips":[[1,23,4,19],[22,23,19,21],[16,6,12,4]],"stages":[{"name":"The concourse","objectives":[{"type":"hack","label":"Hack the mainframe","targets":[[11,24]],"need":3,"clears":[[10,21],[11,21],[12,21],[13,21]]}],"spawns":null,"addTurns":0,"enemies":[["marksman",0,24],["marksman",23,24],["trooper",9,23],["trooper",14,23],["heavy",12,22],["engineer",17,25],["medic",6,22]],"reinf":[[3,[["trooper",11,20],["trooper",12,20]]]]},{"front":20,"name":"The vault","objectives":[{"type":"plant","label":"Crack the safe","targets":[[15,12]],"need":3}],"spawns":[[10,22],[11,22],[12,22],[13,22]],"addTurns":9,"enemies":[["marksman",11,11],["trooper",5,15],["trooper",16,14],["heavy",14,15],["medic",7,13],["engineer",17,18],["infiltrator",1,15],["marksman",19,15]],"reinf":[[3,[["trooper",9,10],["trooper",14,10]]]]},{"front":10,"name":"The platform","objectives":[{"type":"extract"}],"spawns":[[14,17],[15,17],[16,17],[13,18]],"addTurns":9,"enemies":[["trooper",8,2],["trooper",15,2],["heavy",11,2],["marksman",16,7],["marksman",5,2],["medic",12,1],["infiltrator",21,7]],"reinf":[[2,[["trooper",3,0],["trooper",20,0]]],[4,[["heavy",12,0]]]]}],"secondaries":[{"id":"door","type":"hack","stage":0,"targets":[[19,21]],"need":2,"label":"Hack the side door"},{"id":"mg","type":"mg","stage":2,"targets":[[11,5]],"need":2,"label":"Build an MG nest"}],"points":[{"type":"supply","x":23,"z":31},{"type":"supply","x":0,"z":20},{"type":"supply","x":22,"z":10}],"traps":[{"type":"steam","x":18,"z":20,"line":[[17,20],[16,20],[15,20]]},{"type":"barrels","x":3,"z":29},{"type":"barrels","x":20,"z":29},{"type":"fuel","x":19,"z":15,"area":[[18,17],[17,17],[18,18],[16,17]]},{"type":"steam","x":1,"z":4,"line":[[2,5],[3,5],[4,5]]}]});
{const a=OPERATIONS.find(o=>o.id==='x3');OPERATIONS.push({id:'x3d',title:'Terminal: Blackout',tag:'Hold the concourse, the vault and the platform',long:true,defend:true,turns:11,xp:180,civ:7,h:a.h,map:a.map,feat:a.feat,zips:a.zips,points:a.points,traps:a.traps,bld:a.bld,tunnels:a.tunnels,vents:a.vents,winches:a.winches,extras:a.extras,
  brief:{resistance:["Security are coming for the terminal. The mainframe holds every pump schedule and ration list we have, and the names of the crews who feed them to us. All of it is on the data key in the vault.","They will hack the mainframe to lift the shutters, crack the safe for the key, and try to get it onto the monorail. Hold the concourse, then the baggage hall, then the platform. Each line that falls buys them time.","Refugees are crowded in here. Keep them out of the crossfire if you can."],security:["The Resistance are staging a raid on the transit terminal to recover their data key before we can seize it. Command has moved us in ahead of them to hold the place.","They will hack the mainframe, crack the safe and run the key to the monorail. Hold the concourse, then the baggage hall, then the platform."]},
  debrief:{resistance:"The terminal holds and the key stays in the vault. Security will be back, but not tonight.",security:"The raid failed and the terminal is secure. The key goes to Founders' Tower in the morning."},
  stages:[{name:'The concourse',pspawns:[[9,23],[12,22],[14,23],[17,25]],espawns:[[9,30],[10,30],[13,30],[14,30],[8,30],[9,31]],size:6,pool:['trooper','engineer','trooper','medic','infiltrator','heavy'],objectives:[{type:'hack',dlabel:'Stop them hacking the mainframe',label:'Hack the mainframe',targets:[[11,24]],need:4,clears:[[10,21],[11,21],[12,21],[13,21]]}],addTurns:0},
    {name:'The vault',pspawns:[[16,14],[14,15],[17,18],[7,13]],espawns:[[10,22],[11,22],[12,22],[13,22],[9,22],[10,23]],size:7,pool:['trooper','infiltrator','heavy','trooper','medic','engineer','marksman'],objectives:[{type:'plant',dlabel:'Stop them cracking the safe',label:'Crack the safe',targets:[[15,12]],need:4}],addTurns:6},
    {name:'The platform',pspawns:[[11,2],[8,2],[12,1],[15,2]],espawns:[[14,17],[15,17],[16,17],[13,18],[14,18],[12,17]],size:7,pool:['trooper','infiltrator','heavy','trooper','medic','trooper','marksman'],objectives:[{type:'extract',dlabel:'Stop them reaching the monorail'}],addTurns:6}],
  secondaries:[]})}
OPERATIONS.push({"id":"x4","title":"Tidewater Run","tag":"Rooftops, the drowned market, the docks","long":true,"turns":11,"xp":190,"civ":6,"channels":true,"brief":{"resistance":["The storm surge drowned the lower market last night, and Security have locked the drainage pumps so it stays drowned. Every family down there is sitting on a roof waiting for the water to go.","Cross the rooftops and cut their spotter relay on the mast. Drop into the market and restart the drainage pump, then take the floodgate key from the dock warehouse and get it to our boats.","The roofs are made for free running. Lights jump the gaps, mediums climb walls and grab ledges, and heavies charge straight through the sheet walls."],"security":["The Resistance sabotaged the shanty floodgates in the storm and are sitting on the drainage pumps to keep the lower market under water. They call it leverage.","Take the rooftops and cut their spotter relay. Restart the drainage pump in the market, then recover the floodgate key from the dock warehouse and get it out by boat.","The roofs are made for free running. Lights jump the gaps, mediums climb walls and grab ledges, and heavies charge straight through the sheet walls."]},"debrief":{"resistance":"The pump is running and the key is on our boat. By morning the market will be dry, and everyone down there will know who drained it.","security":"The pumps are running again and the floodgate key is back in Security hands. The market will be dry by morning."},"h":["000000000000000000000000","000000000000000000000000","000000000000000000000000","000000000000000888000000","000000000000000888000060","000000000000000888000000","000000000000000000000000","000000000000000000000000","000000000000000000000000","000000000000000000000000","000000000000000000000000","000000000000000000000000","000000000000000000044440","000000000000000000044440","000000000000000000044440","000000000000000000000000","000000000000000000000000","000000000000000000000000","000000004440004440000000","000000004442004440000000","000000004444000000000000","000000000006000000000000","044440000088880666604440","044446666088880666604440","044446666088880666604440","200400000000600000000402","044404444066660444406660","044404444466664444406660","044400400000400444406660","000444444044440444444000","000444444044440444444000","000444444044440444444000"],"map":["~~~E~~~~~~E~~~~~~E~~~~~~","~~...~~~~...~~~~...~~~~~","......................w.",".BBBBBB.X....X....BBB...",".B.I.CB...Cw......BBB...",".B..........C.....BBB...",".Bw...B.X....X..........",".BB.BBB..............BB.",".....................BB.","..C....C..w..wC....C....","........................","~~~~~~.~~~~~~~~~.~~~~~~~",".BBB....~X.....X........",".BBB....~..w.w...w......","..T.........w.C.........","........~X.....X........","~~~~.~~~~~~~.~~~~~~.~~~~",".......................w","w..BBB.............BBB..","...BBB......w......BBB..",".C...........w........C.","......C..........C......","~....~~~~~..T.~....~...~","~.w......~....~....~...~","~........~....~....~...~",".~~.~~~~~~~~.~~~~~~~~.~.","~...~.w..~....~....~...~","~.C.~...........C..~.w.~","~...~~.~~~~~.~~....~...~","~~~......~....~......~~~","BB~..P.C.~..w.~..PC..~BB","BB~......~.PP.~......~BB"],"feat":["........................","........................","........................","........................","........................","...............L......L.","........................","........................","........................","........................","........................","........................","........................","........................","...................L....","........................","........................","........................","........................","........................","........................","........................","........................","..............L.........","...........L............","........................","........................","........................","........................","........................","........................","........................"],"mat":["pppppppppppppppppppppppp","pppppppppppppppppppppppp","dcddcddcddcddcddcddcddcd","cddcddcddcddcddcddcddcdd","ddcddcddcddcddcddcddcddc","dcddcddcddcddcddcddcddcd","cddcddcddcddcddcddcddcdd","ddcddcddcddcddcddcddcddc","dcddcddcddcddcddcddcddcd","cddcddcddcddcddcddcddcdd","ddcddcddcddcddcddcddcddc","dcddcddcddcddcddcddcddcd","cddcddcddcddcddcddcddcdd","ddcddcddcddcddcddcddcddc","dcddcddcddcddcddcddcddcd","cddcddcddcddcddcddcddcdd","ddcddcddcddcddcddcddcddc","dcddcddcddcddcddcddcddcd","cddcddcddcddcddcddcddcdd","ddcddcddcddcddcddcddcddc","dcddcddcddcddcddcddcddcd","cddcddcddcddcddcddcddcdd","pppppppppppppppppppppppp","pppppppppppppppppppppppp","pppppppppppppppppppppppp","pppppppppppppppppppppppp","pppppppppppppppppppppppp","pppppppppppppppppppppppp","pppppppppppppppppppppppp","pppppppppppppppppppppppp","pppppppppppppppppppppppp","pppppppppppppppppppppppp"],"bld":[{"t":"warehouse","x":1,"z":3,"w":6,"d":5,"lv":0,"face":"s","doors":[[3,7],[6,5]]},{"t":"hall","x":8,"z":3,"w":6,"d":4,"lv":0,"face":"s","use":"fishery"},{"t":"home","x":15,"z":3,"w":3,"d":3,"lv":8,"face":"w"},{"t":"stack","x":18,"z":3,"w":3,"d":3,"lv":0,"face":"w","st":3},{"t":"tower","x":22,"z":4,"w":1,"d":1,"lv":6,"face":"w"},{"t":"radio","x":21,"z":7,"w":2,"d":2,"lv":0,"face":"w"},{"t":"deck","x":4,"z":16,"w":1,"d":1,"lv":0,"face":"s"},{"t":"deck","x":12,"z":16,"w":1,"d":1,"lv":0,"face":"s"},{"t":"deck","x":19,"z":16,"w":1,"d":1,"lv":0,"face":"s"},{"t":"deck","x":6,"z":11,"w":1,"d":1,"lv":0,"face":"s"},{"t":"deck","x":16,"z":11,"w":1,"d":1,"lv":0,"face":"s"},{"t":"deck","x":8,"z":14,"w":1,"d":1,"lv":0,"face":"e"},{"t":"hall","x":9,"z":12,"w":7,"d":4,"lv":0,"face":"s","use":"market"},{"t":"pump","x":1,"z":12,"w":3,"d":2,"lv":0,"face":"s"},{"t":"yard","x":17,"z":12,"w":1,"d":2,"lv":0,"face":"s","use":"noodles"},{"t":"home","x":19,"z":12,"w":4,"d":3,"lv":4,"face":"w","col":"#c98a2a"},{"t":"shack","x":3,"z":18,"w":3,"d":2,"lv":0,"face":"e"},{"t":"shack","x":19,"z":18,"w":3,"d":2,"lv":0,"face":"w"},{"t":"home","x":8,"z":18,"w":3,"d":3,"lv":4,"face":"s"},{"t":"cantina","x":14,"z":18,"w":3,"d":2,"lv":4,"face":"s"},{"t":"yard","x":12,"z":18,"w":2,"d":3,"lv":0,"face":"s","use":"bar"},{"t":"home","x":10,"z":22,"w":4,"d":3,"lv":8,"face":"s"},{"t":"home","x":1,"z":22,"w":4,"d":3,"lv":4,"face":"e"},{"t":"home","x":5,"z":23,"w":4,"d":2,"lv":6,"face":"e","col":"#2f6e8a"},{"t":"home","x":15,"z":22,"w":4,"d":3,"lv":6,"face":"w"},{"t":"home","x":20,"z":22,"w":3,"d":3,"lv":4,"face":"w"},{"t":"home","x":1,"z":26,"w":3,"d":3,"lv":4,"face":"e"},{"t":"home","x":5,"z":26,"w":4,"d":2,"lv":4,"face":"s","col":"#4f6b3a"},{"t":"home","x":10,"z":26,"w":4,"d":2,"lv":6,"face":"s"},{"t":"home","x":15,"z":26,"w":4,"d":3,"lv":4,"face":"w","col":"#8a2f2a"},{"t":"home","x":20,"z":26,"w":3,"d":3,"lv":6,"face":"w"},{"t":"stack","x":0,"z":30,"w":2,"d":2,"lv":0,"face":"e","st":3},{"t":"stack","x":22,"z":30,"w":2,"d":2,"lv":0,"face":"w","st":3},{"t":"home","x":3,"z":29,"w":6,"d":3,"lv":4,"face":"n"},{"t":"home","x":10,"z":29,"w":4,"d":3,"lv":4,"face":"n"},{"t":"home","x":15,"z":29,"w":6,"d":3,"lv":4,"face":"n"},{"t":"deck","x":9,"z":27,"w":1,"d":1,"lv":0,"face":"s"},{"t":"deck","x":14,"z":27,"w":1,"d":1,"lv":0,"face":"s"},{"t":"bridge","x":3,"z":25,"w":1,"d":1,"lv":4,"face":"s"},{"t":"bridge","x":21,"z":25,"w":1,"d":1,"lv":4,"face":"s"},{"t":"deck","x":6,"z":28,"w":1,"d":1,"lv":0,"face":"s"},{"t":"deck","x":12,"z":28,"w":1,"d":1,"lv":0,"face":"s"},{"t":"deck","x":12,"z":25,"w":1,"d":1,"lv":0,"face":"s"},{"t":"deck","x":11,"z":19,"w":1,"d":3,"lv":0,"face":"e"},{"t":"deck","x":0,"z":25,"w":1,"d":1,"lv":0,"face":"s"},{"t":"deck","x":23,"z":25,"w":1,"d":1,"lv":0,"face":"s"}],"tunnels":[[3,21,4,9],[20,21,20,9]],"vents":[[7,9,4,6],[15,21,14,15]],"winches":[[18,6,17,5],[18,15,19,14],[9,21,9,20]],"extras":[{"t":"hull","x":12,"z":-5,"rot":1.2,"len":11},{"t":"boat","x":6,"z":-2,"rot":0.6},{"t":"boat","x":20,"z":-2,"rot":2.4}],"zips":[[12,23,9,19],[21,23,20,13],[16,4,13,9]],"stages":[{"name":"The rooftops","objectives":[{"type":"hack","label":"Cut the spotter relay","targets":[[12,22]],"need":3}],"spawns":null,"addTurns":0,"enemies":[["marksman",11,23],["marksman",16,22],["trooper",6,23],["trooper",20,23],["heavy",13,24],["infiltrator",2,22],["medic",17,23]],"reinf":[[3,[["trooper",12,20],["trooper",5,20]]]]},{"front":21,"name":"The drowned market","objectives":[{"type":"repair","label":"Restart the drainage pump","targets":[[2,14]],"need":4}],"spawns":[[10,23],[11,23],[13,23],[12,24]],"addTurns":9,"enemies":[["marksman",20,13],["marksman",9,19],["trooper",4,14],["trooper",10,13],["heavy",3,15],["engineer",6,13],["infiltrator",15,14],["medic",1,15]],"reinf":[[3,[["trooper",2,10],["trooper",20,10]]]]},{"front":10,"name":"The docks","objectives":[{"type":"extract"}],"spawns":[[2,15],[3,15],[5,15],[6,14]],"addTurns":9,"enemies":[["trooper",4,9],["trooper",12,8],["heavy",9,5],["marksman",16,4],["marksman",22,4],["medic",10,1],["infiltrator",18,8]],"reinf":[[2,[["trooper",3,1],["trooper",17,1]]],[4,[["heavy",10,1]]]]}],"secondaries":[{"id":"mg","type":"mg","stage":1,"targets":[[12,17]],"need":2,"label":"Build an MG nest"}],"points":[{"type":"supply","x":12,"z":21},{"type":"supply","x":0,"z":10},{"type":"supply","x":23,"z":10}],"traps":[{"type":"flood","x":23,"z":15,"tiles":[[19,16],[12,16],[4,16]]},{"type":"crane","x":23,"z":9,"area":[[11,8],[12,8],[11,9],[12,9]],"crate":[11,8]},{"type":"barrels","x":7,"z":15},{"type":"fuel","x":16,"z":20,"area":[[17,20],[18,20],[17,21],[18,21]]}]});
{const a=OPERATIONS.find(o=>o.id==='x4');OPERATIONS.push({id:'x4d',title:'Tidewater Hold',tag:'Hold the roofs, the market and the docks',long:true,defend:true,turns:11,xp:190,civ:6,channels:true,h:a.h,map:a.map,feat:a.feat,mat:a.mat,zips:a.zips,points:a.points,traps:a.traps,bld:a.bld,tunnels:a.tunnels,vents:a.vents,winches:a.winches,extras:a.extras,
  brief:{resistance:["Security are coming over the rooftops for the floodgate key. If they take it, they decide when the lower market floods, every storm, for good.","They will cut our spotter relay, restart the pump to flush us out of the market, then try to carry the key to their boats. Hold the roofs, then the market, then the docks.","Every turn you hold counts. Heavies can smash the sheet walls, theirs and ours, so don’t trust a wall to stop them."],
    security:["The Resistance are coming over the rooftops for the floodgate key, and with it the power to flood the lower market whenever they like.","They will cut our spotter relay, restart the pump, and try to carry the key out by boat. Hold the roofs, then the market, then the docks.","Every turn you hold counts. Heavies can smash the sheet walls, theirs and ours, so don’t trust a wall to stop them."]},
  debrief:{resistance:"They never got the key off the docks. The floodgates stay with the people who live behind them.",security:"The attack broke on the docks and the key stays with Security. The floodgates are secure."},
  stages:[{name:'The rooftops',pspawns:[[17,23],[6,23],[20,23],[2,22]],espawns:[[5,30],[17,30],[11,31],[12,31],[4,30],[6,30]],size:6,pool:['trooper','engineer','trooper','medic','infiltrator','heavy'],objectives:[{type:'hack',dlabel:'Stop them cutting the relay',label:'Cut the spotter relay',targets:[[12,22]],need:4}],addTurns:0},
    {name:'The drowned market',pspawns:[[4,14],[3,15],[1,15],[6,13]],espawns:[[10,23],[11,23],[13,23],[12,24],[10,24],[10,22]],size:7,pool:['trooper','infiltrator','heavy','trooper','medic','engineer','marksman'],objectives:[{type:'repair',dlabel:'Stop them restarting the pump',label:'Restart the drainage pump',targets:[[2,14]],need:5}],addTurns:6},
    {name:'The docks',pspawns:[[10,1],[9,5],[12,8],[4,9]],espawns:[[2,15],[3,15],[5,15],[6,14],[1,15],[0,15]],size:7,pool:['trooper','infiltrator','heavy','trooper','medic','trooper','marksman'],objectives:[{type:'extract',dlabel:'Stop them reaching the boats'}],addTurns:6}],
  secondaries:[]})}
OPERATIONS.push({"id":"x5","title":"Service Lift","tag":"Foundry floor, the gantries, the atrium","long":true,"turns":11,"xp":200,"civ":4,"brief":{"resistance":["The Founders broadcast to every screen in the Ark from a core in their atrium, and every night they tell the decks we are thieves. Tonight we tell it differently.","Escort our maintenance bot across the foundry floor with the lift parts and repair the cargo lift over the casting pit. Then ride it up into the atrium and hack the broadcast core.","The casting pit is deep. Lights jump the gaps, mediums grab the ledges, and heavies take the gantries, build the bridge or charge through the hoarding."],"security":["Resistance agitators have broken into the Founders’ atrium through the industrial lifts and are holding the broadcast core. Command wants it back before the morning bulletin.","Escort the maintenance bot across the foundry with the lift parts and repair the cargo lift over the casting pit. Then ride up into the atrium and hack the broadcast core back.","The casting pit is deep. Lights jump the gaps, mediums grab the ledges, and heavies take the gantries, build the bridge or charge through the hoarding."]},"debrief":{"resistance":"The core is ours for one bulletin, and the whole Ark hears the decks speak. They will never quite forget it.","security":"The core is back under Founders’ control and the morning bulletin goes out on time. The service lift is sealed."},"h":["000000022222222220000000","000000022222222220000000","000000001000000100000000","444440000000000000044444","444420000000000000024444","444400000000000000004444","444400000000000000004444","444400000000000000004444","000000000000000000000000","000000000000000000000000","000000444000000444000000","000000444000000444000000","000000000000000000000000","000000000000000000000000","200000200000000000000002","200000200000000000000002","222222222222222222222222","200000000000200002000002","200000000000200002000002","000000000000000000000000","000000000000000000000000","000000000000000000000000","000000000000000000000000","000000020000000000000000","000000040000000000000000","000000044400000000000000","000000000000000000000000","000000000000000004666600","000000000000000002666600","000000000000000000666600","000000000000000000000000","000000000000000000000000"],"map":["BBB....C....T...C....BBB","BBB......w....w......BBB","........................","......X.....M....X......","..........C..C..........","........w......w........","........................","...........ww...........","......X..........X......","BBnBBBBBBBBDDBBBBBBBBgBB","........................",".........C...T.....C....","....w...............w...","..C..................C..","........................","........................","........................","........................","........................",".....w............w.BBBB","BBBB....C..w...C....BBBB","........................",".BBBBB.............BBBB.",".BBBBB.....w....C..BBBB.",".BBBBB.............BBBB.",".BBBBB.............BBBB.","..........C...C.........",".BB.BBB...............BB",".B....B......w........BB",".B.C.....C.....C......BB",".Bw.C.B.........w.....BB",".BBBBBB...PP.PP.......BB"],"feat":["........................","........................","........................","........................","........................","........................","........................","...L................L...","........................","........................","........................","...............L........","........................","........................","._____.________________.",".__=__.__=_____________.","........................",".________________.__=__.",".________________._____.","........................","........................","........................","........................","........................","..........r...r.........","........................","........................","..........r...r.........","........................","..................L.....","........................","........................"],"themeRows":[[0,9,"founders"]],"bld":[{"t":"block","x":0,"z":0,"w":3,"d":2,"lv":0,"face":"s","st":5},{"t":"block","x":21,"z":0,"w":3,"d":2,"lv":0,"face":"s","st":5},{"t":"apt","x":0,"z":3,"w":4,"d":5,"lv":4,"face":"e"},{"t":"apt","x":20,"z":3,"w":4,"d":5,"lv":4,"face":"w"},{"t":"deck","x":4,"z":3,"w":1,"d":2,"lv":0,"face":"e"},{"t":"deck","x":19,"z":3,"w":1,"d":2,"lv":0,"face":"w"},{"t":"atrium","x":6,"z":3,"w":12,"d":6,"lv":0,"face":"s","use":"plaza"},{"t":"piperack","x":0,"z":9,"w":2,"d":1,"lv":0,"face":"s"},{"t":"piperack","x":3,"z":9,"w":8,"d":1,"lv":0,"face":"s"},{"t":"piperack","x":13,"z":9,"w":8,"d":1,"lv":0,"face":"s"},{"t":"piperack","x":22,"z":9,"w":2,"d":1,"lv":0,"face":"s"},{"t":"ctrl","x":15,"z":10,"w":3,"d":2,"lv":4,"face":"s"},{"t":"ctrl","x":6,"z":10,"w":3,"d":2,"lv":4,"face":"s"},{"t":"silo","x":20,"z":19,"w":4,"d":2,"lv":0,"face":"w","st":3},{"t":"piperack","x":0,"z":20,"w":4,"d":1,"lv":0,"face":"s"},{"t":"refinery","x":1,"z":22,"w":5,"d":4,"lv":0,"face":"e"},{"t":"warehouse","x":1,"z":27,"w":6,"d":5,"lv":0,"face":"e","doors":[[6,29],[3,27]],"use":"works"},{"t":"silo","x":19,"z":22,"w":4,"d":4,"lv":0,"face":"w","st":3.6},{"t":"ctrl","x":18,"z":27,"w":4,"d":3,"lv":6,"face":"w"},{"t":"deck","x":17,"z":27,"w":1,"d":2,"lv":0,"face":"w"},{"t":"piperack","x":22,"z":27,"w":2,"d":5,"lv":0,"face":"w"},{"t":"deck","x":7,"z":23,"w":1,"d":3,"lv":0,"face":"e"},{"t":"deck","x":8,"z":25,"w":2,"d":1,"lv":0,"face":"e"}],"tunnels":[[16,31,22,21],[7,21,4,11]],"vents":[[8,21,3,10],[20,21,19,12]],"winches":[[16,12,16,11],[8,12,8,11],[17,30,18,29]],"zips":[[19,28,15,23],[2,3,7,6],[16,10,13,13]],"stages":[{"name":"The foundry floor","objectives":[{"type":"escort","path":[[12,30],[12,29],[12,28],[12,27],[12,26],[12,25],[12,24],[12,23],[12,22]],"hp":340}],"spawns":null,"addTurns":0,"enemies":[["marksman",19,27],["marksman",8,24],["trooper",11,24],["trooper",15,25],["heavy",12,22],["engineer",17,22],["medic",9,22]],"reinf":[[3,[["trooper",10,21],["trooper",14,21]]],[5,[["infiltrator",22,21]]]]},{"front":21,"name":"The gantries","objectives":[{"type":"repair","label":"Repair the cargo lift","targets":[[13,11]],"need":4,"clears":[[11,9],[12,9]]}],"spawns":[[11,22],[12,22],[13,22],[14,22]],"addTurns":9,"enemies":[["marksman",0,15],["marksman",23,17],["trooper",6,15],["trooper",17,18],["heavy",12,12],["medic",10,11],["infiltrator",20,16],["engineer",7,12]],"reinf":[[3,[["trooper",3,11],["trooper",20,11]]]]},{"front":9,"name":"The atrium","objectives":[{"type":"hack","label":"Hack the broadcast core","targets":[[12,0]],"need":4}],"spawns":[[11,11],[12,11],[10,12],[14,12]],"addTurns":9,"enemies":[["trooper",9,2],["trooper",14,2],["heavy",12,1],["marksman",2,4],["marksman",21,4],["medic",11,2],["infiltrator",16,7]],"reinf":[[2,[["trooper",8,0],["trooper",15,0]]],[4,[["heavy",13,1]]]]}],"secondaries":[{"id":"mg","type":"mg","stage":2,"targets":[[12,3]],"need":2,"label":"Build an MG nest"}],"points":[{"type":"supply","x":23,"z":31},{"type":"supply","x":0,"z":21},{"type":"bridge","x":11,"z":19,"tiles":[[12,18],[12,17]]},{"type":"searchlight","x":23,"z":2,"dir":[-1,0],"len":8}],"traps":[{"type":"steam","x":0,"z":26,"line":[[6,26],[7,26],[8,26]]},{"type":"barrels","x":16,"z":28},{"type":"gantry","x":0,"z":19,"tiles":[[1,16],[2,16],[3,16],[4,16],[5,16]]},{"type":"barrels","x":22,"z":13},{"type":"fuel","x":23,"z":26,"area":[[17,24],[18,24],[17,25],[18,25]]}]});
{const a=OPERATIONS.find(o=>o.id==='x5');OPERATIONS.push({id:'x5d',title:'Service Lift: Lockdown',tag:'Hold the foundry, the gantries and the atrium',long:true,defend:true,turns:11,xp:200,civ:4,h:a.h,map:a.map,feat:a.feat,themeRows:a.themeRows,zips:a.zips,points:a.points,traps:a.traps,bld:a.bld,tunnels:a.tunnels,vents:a.vents,winches:a.winches,
  brief:{resistance:["Security are coming up through the foundry to take back the broadcast core. We have it for one more night, and one more night is all we need.","They will push a bot with lift parts across the foundry, repair the cargo lift, and come up into the atrium to hack the core. Hold every line.","The gantries are your friend: a charge on the support drops the walkway, and anyone on it."],
    security:["The Resistance are coming up through the industrial lifts for the Founders’ broadcast core.","They will push a maintenance bot across the foundry, repair the cargo lift over the casting pit, and try to hack the core in the atrium. Hold every line.","The gantries are your friend: a charge on the support drops the walkway, and anyone on it."]},
  debrief:{resistance:"They never reached the core. The broadcast is still ours, and tonight the decks are listening.",security:"The attack stalled on the gantries and the core is secure. The Founders sleep well."},
  stages:[{name:'The foundry floor',pspawns:[[11,24],[15,25],[12,22],[9,22]],espawns:[[10,31],[11,31],[13,31],[14,31],[9,31],[10,30]],size:6,pool:['trooper','engineer','trooper','medic','infiltrator','heavy'],objectives:[{type:'escort',dlabel:'Stop the bot',path:a.stages[0].objectives[0].path,hp:220}],addTurns:0},
    {name:'The gantries',pspawns:[[12,12],[10,11],[7,12],[6,15]],espawns:[[11,22],[12,22],[13,22],[14,22],[10,22],[11,21]],size:7,pool:['trooper','infiltrator','heavy','trooper','medic','engineer','marksman'],objectives:[{type:'repair',dlabel:'Stop them repairing the lift',label:'Repair the cargo lift',targets:[[13,11]],need:5,clears:[[11,9],[12,9]]}],addTurns:6},
    {name:'The atrium',pspawns:[[12,1],[11,2],[14,2],[9,2]],espawns:[[11,11],[12,11],[10,12],[14,12],[10,11],[11,12]],size:7,pool:['trooper','infiltrator','heavy','trooper','medic','trooper','marksman'],objectives:[{type:'hack',dlabel:'Stop them hacking the core',label:'Hack the broadcast core',targets:[[12,0]],need:5}],addTurns:6}],
  secondaries:[]})}
OPERATIONS.push({"id":"c1","title":"Harbour Row","tag":"Control: hold the zone, first to 100","long":true,"channels":true,"control":true,"turns":26,"win":100,"zoneTurns":6,"xp":150,"civ":8,"brief":{"resistance":["Harbour Row is ours in the morning and theirs by dark, and it has been like that for weeks. The market, the clinic, the pump house: whoever stands in them when the shift bell goes gets the water that night.","Hold the live zone alone at the end of each round and we score. The fight moves every six turns, and you will hear where it goes next two turns before it does. First to a hundred owns the Row.","They will keep sending people up from the north gate. Our militia will stand with you, and the drop point is the south end."],"security":["Harbour Row changes hands every day, and command is done with it. We take the district one block at a time: the market, the pump house, the clinic, the tower, the bridge.","Hold the live zone alone at the end of each round and we score. The fight moves every six turns, and you will hear where it goes next two turns before it does. First to a hundred owns the Row.","The Resistance will keep pushing in from the north end. Militia from the loyal blocks will stand with you, and the drop point is the south end."]},"debrief":{"resistance":"The Row is ours tonight. The water goes to the people who live here.","security":"Harbour Row is under control. The pumps run on our schedule now."},"h":["0000000000000000000000000000","0000000000000000000000000000","0000000000000000000000000000","0000000000000000000000000000","0000888880000000000000000000","0000888880000000000000000000","0000888888000000000000000000","0000888886000000000000000000","0000888884000000000000000000","0000000002000000000000044440","0000000000000000000000044440","0000444400000000000000044440","0000444400000000004440000000","0000444400000000004440000000","0000888000000000000000000000","0000888000000000000000000000","0000000000000000000000000000","0000000000000000000000000000","0000000000000000000000000000","0000000000000000000000000000","0000000000000000000000000000","0000000000000000000008888880","0000000000004440000000888880","0000000000004440000000888880","0000000000004440000000000000","4444000000000000000000000000","4444000000000000000000000000","4444000000000000000000000000"],"map":["............................",".BBB......BB........BBBB.BB.",".BBB......BBBBB.....BBBB.BB.",".BBB.....C..BBB.............",".................C.......wBB",".....C..............C.....BB","BBB............BB.....w...BB","BBB....C.......BB.......C.BB","BBB..........C..............","BBB..............B...w......",".....w....X.....X...........","............................","..C.........w.w.............","...........C...C.w........w.","............w.w.............",".............w..........C...","..........X.....X...C.......","..C...C..w..................",".............C....w...C.....","..X....X....~~.~~~~.~~~~~.~~","...CC...w..C....C.......w...",".........BB.....X...X.......",".....w...BB......C.w........","..X....X.BB.....X...X.......",".............w..............","........C...................","..................w.........","...........PP..PP..........."],"feat":["............................","............................","............................","............................","............................","............................","............................","............................","....L.......................","............................",".......................L....","............................","............................","............................","............................",".......L....................","............................","............................","............................","............................","............................","............................","............................","......................L.....","............................","............................","....L.......................","............................"],"bld":[{"t":"deck","x":14,"z":19,"w":1,"d":1,"lv":0,"face":"s"},{"t":"deck","x":19,"z":19,"w":1,"d":1,"lv":0,"face":"s"},{"t":"deck","x":25,"z":19,"w":1,"d":1,"lv":0,"face":"s"},{"t":"home","x":4,"z":4,"w":5,"d":5,"lv":8,"face":"e"},{"t":"tank","x":1,"z":1,"w":3,"d":3,"lv":0,"face":"e"},{"t":"deck","x":9,"z":6,"w":1,"d":3,"lv":0,"face":"e"},{"t":"deck","x":9,"z":9,"w":1,"d":1,"lv":0,"face":"e"},{"t":"stack","x":0,"z":6,"w":3,"d":4,"lv":0,"face":"e","st":3},{"t":"distillery","x":20,"z":1,"w":4,"d":2,"lv":0,"face":"s"},{"t":"pump","x":25,"z":1,"w":2,"d":2,"lv":0,"face":"s"},{"t":"yard","x":19,"z":4,"w":7,"d":5,"lv":0,"face":"s","use":"scrap"},{"t":"home","x":23,"z":9,"w":4,"d":3,"lv":4,"face":"w"},{"t":"stack","x":26,"z":4,"w":2,"d":4,"lv":0,"face":"w","st":3},{"t":"hall","x":10,"z":10,"w":7,"d":7,"lv":0,"face":"s","use":"market"},{"t":"cantina","x":18,"z":12,"w":3,"d":2,"lv":4,"face":"w"},{"t":"yard","x":17,"z":12,"w":1,"d":3,"lv":0,"face":"s","use":"bar"},{"t":"yard","x":9,"z":17,"w":1,"d":2,"lv":0,"face":"s","use":"noodles"},{"t":"home","x":4,"z":11,"w":4,"d":3,"lv":4,"face":"e","col":"#c98a2a"},{"t":"home","x":4,"z":14,"w":3,"d":2,"lv":8,"face":"e"},{"t":"shack","x":12,"z":2,"w":3,"d":2,"lv":0,"face":"s"},{"t":"shack","x":15,"z":6,"w":2,"d":2,"lv":0,"face":"w"},{"t":"radio","x":10,"z":1,"w":2,"d":2,"lv":0,"face":"s"},{"t":"shrine","x":17,"z":9,"w":1,"d":1,"lv":0,"face":"s"},{"t":"hall","x":2,"z":19,"w":6,"d":5,"lv":0,"face":"e","use":"clinic"},{"t":"home","x":0,"z":25,"w":4,"d":3,"lv":4,"face":"n","col":"#4f6b3a"},{"t":"stack","x":9,"z":21,"w":2,"d":3,"lv":0,"face":"w","st":3},{"t":"hall","x":16,"z":21,"w":5,"d":3,"lv":0,"face":"n","use":"fishery"},{"t":"home","x":22,"z":21,"w":5,"d":3,"lv":8,"face":"w"},{"t":"bridge","x":21,"z":21,"w":1,"d":1,"lv":8,"face":"s"},{"t":"home","x":12,"z":22,"w":3,"d":3,"lv":4,"face":"n"}],"tunnels":[[1,18,9,2],[26,26,26,12]],"vents":[[3,17,7,10],[21,17,16,9]],"winches":[[8,9,8,8],[21,24,22,23],[24,12,24,11]],"zips":[[5,5,10,9],[24,10,18,12],[24,22,19,18]],"zones":[{"name":"The market","x":13,"z":13,"r":2},{"name":"The pump house","x":22,"z":6},{"name":"The clinic","x":5,"z":21},{"name":"The water tower","x":6,"z":6},{"name":"The canal bridge","x":19,"z":19}],"espawns":[[12,0],[13,0],[14,0],[15,0],[8,0],[18,0]],"stages":[{"name":"Control","objectives":[{"type":"control"}],"spawns":null,"addTurns":0,"size":8,"pool":["trooper","engineer","heavy","medic","infiltrator","trooper","marksman"],"enemies":[["trooper",12,1],["engineer",15,1],["heavy",8,1],["medic",18,1]],"reinf":[]}],"secondaries":[],"points":[{"type":"supply","x":1,"z":24},{"type":"supply","x":27,"z":2}],"traps":[{"type":"barrels","x":11,"z":17},{"type":"barrels","x":7,"z":3},{"type":"fuel","x":19,"z":8,"area":[[19,7],[20,7],[19,6],[20,8]]},{"type":"steam","x":27,"z":10,"line":[[26,9],[25,9],[24,8]]},{"type":"flood","x":27,"z":20,"tiles":[[25,19],[19,19]]}]});
const CONTROL_MAPS=['c1'];// control
const OP_BY_ID=Object.fromEntries(OPERATIONS.map(o=>[o.id,o]));
// The campaign is the operations, in this order per faction. Old missions stay as skirmishes.
const CAMPAIGN={resistance:['x1','x1d','x2','x3d','x4','x4d','x5','x5d'],security:['x1','x1d','x2d','x3','x4','x4d','x5','x5d']};
const OPEN_OPS=true;// testing: every operation playable from the start (set false to lock them in order again)
const EPILOGUE={resistance:'The gates are open and the water flows. The Ark isn’t saved, but for the first time in a long time it belongs to the people living on it.',
  security:'Order holds. The pumps run, the rations go out and the floodgates stay shut. Whether that is the same thing as peace is a question for another day.'};

/* ---------- save ---------- */
/* ---------- replays, sandboxed runs and tallies ----------
   The last finished mission per faction is kept (seed, squad, rivals and the
   command log) under its own key, not in the campaign save. Replays, spectated
   battles and balance runs play inside a sandbox: the save is copied first and
   put back afterwards, and nothing is persisted in between. */
const REPLAY_KEY='arkside.replay.v1',REPLAY={rate:0,until:0,stop:false};let SANDBOX=null;
// Replays only play back on the balance numbers they were recorded with.
const TUNING_VER=hashSeed(JSON.stringify(TUNING));
// Turn budgets as played: the op's turns (or a tuning override) plus the
// attacking side's bonus, and each stage's added turns plus its bonus.
function opTurns(m){const t=TUNING.turns[m.id]||m.turns||null;return t!=null&&m.stages&&!m.control?t+TUNING.attackTurns.start:t}
function stageTurnsOf(m,st){return (st.addTurns||0)+(m.control?0:TUNING.attackTurns.stage)}
function replaySave(won){if(S.auto||!S.head)return;try{const all=JSON.parse(localStorage.getItem(REPLAY_KEY)||'{}');all[CUR.faction]={tv:TUNING_VER,head:S.head,cmds:S.cmds,won:!!won,turns:S.turn,title:M.title,digest:stateDigest()};localStorage.setItem(REPLAY_KEY,JSON.stringify(all))}catch(e){}}
function replayLoad(f){try{const r=JSON.parse(localStorage.getItem(REPLAY_KEY)||'{}')[f];return r&&r.tv===TUNING_VER?r:null}catch(e){return null}}
function sandboxIn(head){if(!SANDBOX)SANDBOX={save:JSON.stringify(SAVE),cur:{...CUR}};SAVE.coached=true;SAVE.settings.diff=head.diff||'normal';if(head.gfx)SAVE.settings.gfx=head.gfx;
  SAVE.rivals=SAVE.rivals||{resistance:null,security:null};SAVE.rivals[head.faction]=head.rivals?JSON.parse(JSON.stringify(head.rivals)):null;setFaction(head.faction);CUR.mi=head.mi;CUR.op=head.op}
function sandboxOut(){if(!SANDBOX)return;SAVE=fillSave(JSON.parse(SANDBOX.save));const c=SANDBOX.cur;SANDBOX=null;setFaction(c.faction);Object.assign(CUR,c);REPLAY.rate=0;REPLAY.until=0;REPLAY.stop=false}
// Everything a replay must reproduce: turn, stage, objective progress, and every unit's place and health.
function stateDigest(){return{turn:S.turn,stage:S.stage||0,objIdx:S.objIdx,prog:S.prog,over:!!S.over,won:S.result?S.result.won:null,units:units.filter(u=>u.team!=='c').map(u=>[u.nid,u.team,u.x,u.z,u.hp,u.down?1:0,u.gone?1:0])}}
// Play a recorded mission back. rate 0 is instant; until is the turn to reach instantly before animating.
async function runReplay(R,o={}){sandboxIn(R.head);REPLAY.rate=o.rate||0;REPLAY.until=o.until||0;REPLAY.stop=false;const m=curMission();if(!m||m.id!==R.head.mid)throw new Error('replay mission not found: '+R.head.mid);
  startMission(m,JSON.parse(JSON.stringify(R.head.ops)),{seed:R.head.seed,replay:true,noFog:!!o.noFog});
  for(const c of R.cmds){if(S.over||REPLAY.stop)break;setPhase(S.phase);if(o.onCmd)o.onCmd(c);
    if(c.t==='end')await endPlayerTurn();else if(c.t==='retreat')endMission(false,'You pulled the squad out.');else await order(c)}
  return S}
function tally(u,kind,what){if(!S.tally||!u)return;const T=S.tally[u.team==='e'?'e':'p'];if(!T)return;T[kind][what]=(T[kind][what]||0)+1}
function tallyRoute(u,p){if(!S.tally||u.cls==='civ'||u.cls==='bot')return;let x=u.x,z=u.z;for(const[nx,nz]of p){const a=G[z][x],b=G[nz][nx],md=Math.abs(nx-x)+Math.abs(nz-z);let k=null;
    if((S.zips||[]).some(q=>q.x1===x&&q.z1===z&&q.x2===nx&&q.z2===nz))k='zipline';else if((S.winches||[]).some(q=>q.x1===x&&q.z1===z&&q.x2===nx&&q.z2===nz))k='winch';
    else if(a.tunnel&&b.tunnel&&md>1)k='tunnel';else if(a.vent&&b.vent&&md>1)k='vent';
    else if(md===2&&(x===nx||z===nz)){const m=G[(z+nz)/2][(x+nx)/2];k=m&&m.obj==='rail'?'vault':'gap'}else if(b.ladder&&Math.abs(b.h-a.h)>.5||a.ladder&&Math.abs(b.h-a.h)>.5)k='ladder';
    if(k)tally(u,'routes',k);x=nx;z=nz}}
const SAVE_KEY='arkside.campaign.v1';
const uid=()=>'op'+Math.random().toString(36).slice(2,9);
function mkOp(look){return{id:uid(),look,name:look.name,callsign:look.callsign,faction:look.faction,body:look.body,cls:look.cls,weapon:look.weapon,xp:0,injured:0}}
function newSave(){return{v:1,roster:{resistance:BASE_ROSTER.resistance.map(mkOp),security:BASE_ROSTER.security.map(mkOp)},prog:{resistance:0,security:0},opProg:{resistance:0,security:0},rivals:{resistance:null,security:null},stars:{},settings:{fast:false,speed:'watch',since:true,sound:true,gfx:'high',music:true,diff:'normal',units:'animated'}}}
function fillSave(v){v.stars=v.stars||{};v.coached=!!v.coached;v.opProg=Object.assign({resistance:0,security:0},v.opProg||{});v.rivals=Object.assign({resistance:null,security:null},v.rivals||{});v.settings=Object.assign({fast:false,sound:true,gfx:'high',music:true,diff:'normal',units:'animated'},v.settings||{});if(!SPEEDS.hasOwnProperty(v.settings.speed))v.settings.speed=v.settings.fast?'fast':'watch';if(v.settings.since==null)v.settings.since=true;return v}
function validSave(s){return s&&s.v===1&&s.roster&&Array.isArray(s.roster.resistance)&&Array.isArray(s.roster.security)&&s.prog}
function readSave(){try{const v=JSON.parse(localStorage.getItem(SAVE_KEY)||'null');if(validSave(v)){for(const f of ['resistance','security'])v.roster[f]=v.roster[f].map(o=>({...o,look:clean(o.look)}));return fillSave(v)}}catch(e){}return null}
let SAVE=readSave()||newSave();
// Enemy speed cycles Watch, Fast, Instant. settings.fast is still written so an
// older build reading this save keeps Fast or Normal.
const aiSpeed=()=>SPEEDS[SAVE.settings.speed]??1;
function cycleSpeed(){const o=['watch','fast','instant'];SAVE.settings.speed=o[(o.indexOf(SAVE.settings.speed)+1)%3];SAVE.settings.fast=SAVE.settings.speed!=='watch';if(S&&S.phase&&S.phase!=='player'&&S.phase!=='over')SPD=aiSpeed();persist()}
const speedLabel=()=>'Enemy speed: '+SPEED_LABEL[SAVE.settings.speed];
function persist(){if(SANDBOX)return;try{localStorage.setItem(SAVE_KEY,JSON.stringify(SAVE))}catch(e){}}
// Head-and-shoulders snapshot of the operative's own 3D model (portraitHTML in units.js).
const opPortrait=op=>portraitHTML({...op.look,cls:op.cls,weapon:op.weapon,body:op.body});

/* ---------- sound ---------- */
let AC=null,NOISE=null;
function ac(){if(!AC){try{AC=new(window.AudioContext||window.webkitAudioContext)()}catch(e){return null}}if(AC.state==='suspended')AC.resume();return AC}
const SFXB={};let SFX_LOADING=false;
const SFX_MAP={shot:['rifle',.5],heavy:['auto',.45],shotgun:['shotgun',.6],boom:['boom',.9],debris:['debris',.35],hit:['flesh',.55],miss:['rico',.35],step:['step',.2],jump:['jump',.35],land:['land',.45],build:['build',.6],reload:['reload',.5],ready:['ready',.4],throw:['throw',.5],shell:['shell',.22]};
function loadSfx(a){if(SFX_LOADING||typeof SFX_DATA!=='object'||!SFX_DATA)return;SFX_LOADING=true;for(const[k,arr]of Object.entries(SFX_DATA)){SFXB[k]=[];for(const b64 of arr){const bin=atob(b64),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);try{a.decodeAudioData(u.buffer,buf=>SFXB[k].push(buf),()=>{})}catch(e){}}}}
document.addEventListener('pointerdown',()=>{const a=ac();if(a)loadSfx(a)},{once:true,capture:true});
function sample(name,vol,pos){const a=ac();if(!a)return false;loadSfx(a);const list=SFXB[name];if(!list||!list.length)return false;const src=a.createBufferSource();src.buffer=list[Math.floor(Math.random()*list.length)];src.playbackRate.value=.94+Math.random()*.12;
  const g=a.createGain();g.gain.value=vol;src.connect(g);let out=g;
  if(pos&&typeof cam!=='undefined'&&cam&&a.createStereoPanner){const v=pos.clone().project(cam);const pn=a.createStereoPanner();pn.pan.value=Math.max(-1,Math.min(1,v.x*.75));g.connect(pn);out=pn;if(Math.abs(v.x)>1.15||Math.abs(v.y)>1.15)g.gain.value=vol*.45}
  out.connect(a.destination);src.start();return true}
function sfx(kind,pos){if(!SAVE.settings.sound)return;if(!SPD&&kind!=='hit'&&kind!=='alarm')return;const a=ac();if(!a)return;const sm2=SFX_MAP[kind];if(sm2&&sample(sm2[0],sm2[1],pos))return;if(['step','jump','land','build','reload','ready','throw','shell','debris'].includes(kind))return;const t=a.currentTime;
  if(!NOISE){NOISE=a.createBuffer(1,a.sampleRate,a.sampleRate);const d=NOISE.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1}
  const noise=(dur,freq,q,vol,type='lowpass')=>{const s=a.createBufferSource();s.buffer=NOISE;const f=a.createBiquadFilter();f.type=type;f.frequency.value=freq;f.Q.value=q;const g=a.createGain();g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+dur);s.connect(f);f.connect(g);g.connect(a.destination);s.start(t);s.stop(t+dur)};
  const tone=(f0,f1,dur,vol,type='square',dl=0)=>{const o=a.createOscillator();o.type=type;o.frequency.setValueAtTime(f0,t+dl);o.frequency.exponentialRampToValueAtTime(f1,t+dl+dur);const g=a.createGain();g.gain.setValueAtTime(vol,t+dl);g.gain.exponentialRampToValueAtTime(.001,t+dl+dur);o.connect(g);g.connect(a.destination);o.start(t+dl);o.stop(t+dl+dur)};
  if(kind==='shot'){noise(.12,2400,.7,.3,'bandpass');tone(180,60,.08,.12,'triangle')}
  if(kind==='heavy'){noise(.16,1300,.6,.4,'bandpass');tone(120,40,.12,.18,'triangle')}
  if(kind==='boom'){noise(.9,480,.5,.75);tone(90,30,.6,.35,'sine')}
  if(kind==='hit')tone(320,140,.07,.1,'square');
  if(kind==='miss')noise(.08,5000,1,.07,'highpass');
  if(kind==='ui')tone(880,660,.05,.04,'sine');
  if(kind==='alarm'){tone(660,660,.14,.09,'square');tone(880,880,.14,.09,'square',.17)}
  if(kind==='good'){tone(523,523,.1,.07,'sine');tone(784,784,.15,.07,'sine',.1)}
  if(kind==='win')[523,659,784,1046].forEach((f,i)=>tone(f,f,.25,.07,'triangle',i*.12));
  if(kind==='lose')[392,330,262].forEach((f,i)=>tone(f,f*.98,.35,.07,'triangle',i*.18))}
const PAR={x4:22,x4d:0,x5:24,x5d:0,x1:20,x2:22,x2d:0,x3:22,x3d:0,c1:18,r1:6,r2:7,r3:8,r4:11,s1:6,s2:8,s3:6,s4:10};
const starStr=n=>'★'.repeat(n)+'☆'.repeat(3-n);

/* ---------- music ---------- */
const MUSIC_SRC={resistance:typeof MUSIC_RES==='string'?MUSIC_RES:null,security:typeof MUSIC_SEC==='string'?MUSIC_SEC:null};
const MUS={el:{},cur:null,timers:{}};
function musicEl(f){if(!MUSIC_SRC[f])return null;if(!MUS.el[f]){const a=new Audio(MUSIC_SRC[f]);a.loop=true;a.preload='auto';a.volume=0;MUS.el[f]=a}return MUS.el[f]}
function musicVol(){return document.body.dataset.view==='game'?.28:.5}
function fadeAudio(a,to,ms,done){clearInterval(MUS.timers[a.src.length]);const from=a.volume,t0=performance.now();MUS.timers[a.src.length]=setInterval(()=>{const k=Math.min(1,(performance.now()-t0)/ms);a.volume=Math.max(0,Math.min(1,from+(to-from)*k));if(k>=1){clearInterval(MUS.timers[a.src.length]);if(done)done()}},40)}
function playMusic(f){const want=SAVE.settings.music&&SAVE.settings.sound&&!document.hidden?f:null;
  for(const k in MUS.el){const a=MUS.el[k];if(k!==want&&!a.paused)fadeAudio(a,0,700,()=>a.pause())}
  MUS.cur=want;if(!want)return;const a=musicEl(want);if(!a)return;if(a.paused){a.volume=0;const p=a.play();if(p&&p.catch)p.catch(()=>{})}fadeAudio(a,musicVol(),900)}
document.addEventListener('visibilitychange',()=>playMusic(document.body.dataset.view==='title'?null:CUR.faction));

/* ---------- press-and-hold info ---------- */
const MOVE_TIP={light:'Light: wall-hops two levels (2 moves), climbs one level for 1, vaults rails free, jumps any gap, drops three levels, crawls through vents (1 move to the linked vent), rides winch lifts, fits through narrow gaps.',medium:'Medium: climbs one level for 2 moves, wall-climbs two levels for 3, jumps gaps and grabs ledges a level up, vaults rails, drop-rolls three levels, rides winch lifts up to roofs, fits through narrow gaps but not vents.',heavy:'Heavy: mantles up one level for 2 moves, shoulder-charges through barricades and sheet walls (2 moves, smashes them flat), drops two levels, can’t fit through vents or gaps.'};
function tipHTML(k){const[a,b]=k.split(':');
  if(a==='rv')return `<b>${RIVAL_TRAITS[b].name}</b>${RIVAL_TRAITS[b].desc}`;
  if(a==='ab'){if(b==='dismantle')return '<b>Dismantle</b>'+AB.dismantle.desc;const A=AB[b],i=Object.values(CLASS_AB).findIndex(l=>l.includes(b)),lv=i>=0?AB_LVL[CLASS_AB[Object.keys(CLASS_AB)[i]].indexOf(b)]:1;return `<b>${A.name}</b>${A.desc}<small>Cooldown ${A.cd} turn${A.cd>1?'s':''}. Unlocks at level ${lv}.</small>`}
  if(a==='cls')return `<b>${b[0].toUpperCase()+b.slice(1)}</b>${CLASS_DESC[b]}<small>Abilities: ${CLASS_AB[b].map((x,i)=>AB[x].name+' (Lv '+AB_LVL[i]+')').join(', ')}</small>`;
  if(a==='wpn'){const w=WPN[b];return `<b>${w.name}</b>${w.dmg} damage${w.burst?` over a ${w.burst}-round burst`:''}, range ${w.range}, accuracy ${w.acc}. Best within ${w.opt} tiles; accuracy drops beyond that.`}
  if(a==='move')return `<b>Move</b>How many tiles this operative can cover in a turn. ${MOVE_TIP[b]||''}`;
  if(k==='action')return '<b>Action</b>One per turn: shoot, use an ability, work on an objective, go on overwatch or swap class.';
  if(k==='hunk')return '<b>Hunker down</b>Ends this operative’s turn. Until your next turn their cover counts for more: enemies get an extra −20 to hit them while they’re in half or full cover. No help in the open.';
  if(k==='ow')return '<b>Overwatch</b>Ends this operative’s turn. They fire at the first enemy that moves within range and sight, at −10 accuracy.';
  if(k==='swap')return '<b>Swap class</b>Only on a command post you hold. Change class (abilities change, weapon stays). Uses the action.';
  if(k==='wait')return '<b>Done</b>Skip any remaining orders for this operative.';
  if(a==='sec'){const sc=S.sec.find(x=>x.id===b);if(!sc)return '';return `<b>${sc.label}</b>${{hack:'Opens the side door, giving a new route through.',build:'Builds stairs so heavies can reach the walkway.',mg:'Builds an MG nest that fires at enemies at the end of every turn.'}[sc.type]}<small>Optional. ${SEC_FAST[sc.type][0].toUpperCase()+SEC_FAST[sc.type].slice(1)}s work twice as fast. Needs ${sc.need} progress.</small>`}
  if(k==='obj'&&M&&M.defend){const o=curObj();return `<b>${DEF_VERB[o.type]}</b>Undo the enemy’s progress from an adjacent tile. ${DEF_FAST[o.type][0].toUpperCase()+DEF_FAST[o.type].slice(1)}s undo twice as much.`}
  if(k==='obj'){const o=curObj();if(o.type==='escort')return '<b>Repair the bot</b>The bot is disabled. Two units of progress get it moving again. Engineers do it in one.';return `<b>${OBJ_VERB[o.type]}</b>Work on the objective from an adjacent tile. ${OBJ_FAST[o.type][0].toUpperCase()+OBJ_FAST[o.type].slice(1)}s make double progress.`}
  if(k==='perks')return '<b>Levels and perks</b>Each level adds +8 health and +3 accuracy, and lets you choose a perk. Level 3 adds +1 move. New abilities unlock at levels 2 and 4.';
  if(a==='perk')return `<b>${PERKS[b].name}</b>${PERKS[b].desc}`;
  if(k==='redeploy')return '<b>Redeploy</b>Come back at the drop point at the start of your next turn with half health (move only). Or stay down and wait: a medic can revive you where you fell. After 3 turns you redeploy automatically.';
  if(k==='undo')return '<b>Undo move</b>Puts the operative back, along with anything the move set off (overwatch shots, being spotted, the cartridge). Tap again to undo earlier moves this turn. Shooting, abilities and ending the turn can’t be undone, and nor can a move that completes an objective.';
  if(k==='unit:me'&&S.sel)return unitTip(S.sel);
  return ''}
function unitTip(u){if(u.cls==='bot')return `<b>Maintenance bot</b>${u.down?'Disabled. Stand next to it and repair it.':'Moves up to 2 tiles along its route at the end of its side’s turn, as long as its side has someone next to it and the other side doesn’t outnumber them there.'}<small>${u.hp}/${u.maxHp} health.</small>`;if(u.op){return `<b>${esc(u.name)}</b>Lv ${u.lvl} ${u.body} ${u.cls}. ${u.hp}/${u.maxHp} health${u.shield?`, +${u.shield} shield`:''}.<small>${u.weapon.name}: ${u.weapon.dmg} dmg, range ${u.weapon.range}. ${MOVE_TIP[u.body]}</small>${u.down?`<small>Down. Back on their feet in ${Math.max(1,3-(u.downTurns||0))} turn(s) at the drop point, or sooner if a medic revives them.</small>`:''}`}
  if(u.cls==='turret'&&u.team==='p')return `<b>Your turret</b>${u.hp}/${u.maxHp} health. Fires at the end of your turn.`;
  if(u.rival)return rivalTip(u);const T=ETYPES[u.type]||{};return `<b>${esc(u.name)}</b>${T.desc||''}<small>${u.hp}/${u.maxHp} health. ${u.weapon.name}: ${u.weapon.dmg} dmg, range ${u.weapon.range}.${u.ow?' On overwatch.':''}${u.stun>0?' Stunned.':''}</small>`}
function tileTip(t){{const tr=t.trap||t.trapZone,pt=t.point;if(tr&&trapLive(tr)){mechShowArea(tr);const I=TRAP_INFO[tr.type];return `<b>${I[0]}</b>${I[1]}<small>One use. Enemies can set it off too. Danger area shown in red.</small>`}if(pt){const I=PT_INFO[pt.type];return `<b>${I[0]}</b>${I[1]}${pt.used||pt.on===false?'<small>Used.</small>':''}`}}const lv=t.h>=2?'High level':t.h>=1?'Mid level':t.type==='ramp'?'Stairs':'Ground';const bits=[];if(botRoute().has(key(t.x,t.z)))bits.push('Bot route. Can’t build on the bot’s route.');
  if(t.pass==='light')bits.push('Crawl vent: light bodies only. Half cover.');if(t.pass==='nonheavy')bits.push('Narrow gap: no heavies.');
  if(t.type==='ramp')bits.push('Stairs: the only way up for heavies.');if(t.cp)bits.push(`${t.cp==='health'?'Health':'Supply'} command post (${t.owner==='p'?'yours':t.owner==='e'?'enemy':'unclaimed'}). ${t.cp==='health'?'Heals the holder’s team 10 a turn.':'Speeds up the holder’s cooldowns.'} Stand here to swap class.`);
  if(t.obj==='crate'||t.obj==='pillar')bits.push('Full cover. Blocks sight.');if(t.obj==='wall')bits.push('Barricade: half cover. Grenades destroy it, and heavies can charge through it.');if(t.obj==='bldg')bits.push('Building: full cover, blocks sight.');if(t.bridge)bits.push('Rope bridge.');if(t.tunnel)bits.push('Drain tunnel: climb in here and come out at the other end, out of sight.');if(t.vent)bits.push('Vent crawlspace: lights slip through to the linked vent for 1 move.');if(t.winch)bits.push('Winch lift: lights and mediums ride up to the roof for 1 move.');if(t.winchTop)bits.push('Top of a winch lift.');if(t.obj==='sheet')bits.push('Sheet wall: full cover, blocks sight. Grenades flatten it, and heavies can charge through it.');if(t.obj==='term')bits.push('Objective.');
  if(t.zone)bits.push('Hold zone.');if(t.exit)bits.push('Exit.');if(t.type==='water')bits.push('Water: impassable.');
  return `<b>${lv}</b>${bits.join(' ')||'Open ground.'}`}
let tipT=null,tipShownAt=0,suppressClick=false;
function showTip(html,x,y){if(!html)return;const e=$('#tip');e.innerHTML=html;e.hidden=false;const w=Math.min(300,innerWidth-24);e.style.width=w+'px';const r=e.getBoundingClientRect();let left=Math.max(12,Math.min(innerWidth-w-12,x-w/2)),top=y-r.height-16;if(top<12)top=y+20;e.style.left=left+'px';e.style.top=Math.min(innerHeight-r.height-12,top)+'px';tipShownAt=performance.now();if(navigator.vibrate)try{navigator.vibrate(8)}catch(_){}}
function hideTip(){const e=$('#tip');if(e)e.hidden=true}
document.addEventListener('pointerdown',e=>{suppressClick=false;const el=e.target.closest('[data-tip]');clearTimeout(tipT);if(performance.now()-tipShownAt>150)hideTip();if(!el)return;const sx=e.clientX,sy=e.clientY;
  tipT=setTimeout(()=>{suppressClick=true;const r=el.getBoundingClientRect();showTip(tipHTML(el.dataset.tip),r.left+r.width/2,r.top)},e.pointerType==='mouse'?600:420);
  const cancel=ev=>{if(ev.type!=='pointermove'||Math.hypot(ev.clientX-sx,ev.clientY-sy)>10){clearTimeout(tipT);document.removeEventListener('pointermove',cancel);document.removeEventListener('pointerup',cancel)}};
  document.addEventListener('pointermove',cancel);document.addEventListener('pointerup',cancel)},true);
document.addEventListener('click',e=>{if(suppressClick){suppressClick=false;e.preventDefault();e.stopPropagation()}},true);
document.addEventListener('contextmenu',e=>{if(e.target.closest('[data-tip],#stage'))e.preventDefault()});

/* ---------- views ---------- */
const VIEWS=['title','camp','brief','roster','game','debrief','creator'];
let CUR={faction:'resistance',mi:0};
function show(v){for(const n of VIEWS)$('#v-'+n).hidden=n!==v;document.body.dataset.view=v;window.scrollTo(0,0);if(v==='game')requestAnimationFrame(fit);playMusic(v==='title'?null:CUR.faction)}
function toast(t){const e=$('#toast');e.textContent=t;e.classList.add('show');clearTimeout(e._t);e._t=setTimeout(()=>e.classList.remove('show'),2600)}
function setFaction(f){CUR.faction=f;document.body.dataset.faction=f}

/* ---------- painted portraits (assets/portraits, embedded as PORTRAITS) ----------
   Story speakers in briefings and debriefs, and soldier paintings as faction
   art on the title and campaign screens. Operative portraits stay 3D renders. */
const PAINT=typeof PORTRAITS==='object'&&PORTRAITS?PORTRAITS:{};
const SPEAKERS={'res-leader':'Resistance leader','sec-commander':'Security commander','prisoner':'Resistance organiser'};
const paintSoldiers=f=>Object.keys(PAINT).filter(k=>k.startsWith(f==='security'?'sec-':'res-'));
const paintImg=(k,cls,alt='')=>PAINT[k]?`<img class="${cls}" src="${PAINT[k]}" alt="${esc(alt)}" decoding="async" loading="lazy" draggable="false">`:'';
function speakerOf(m,f){const k=m.portrait||(f==='security'?'sec-commander':'res-leader');return{k:'story-'+k,label:SPEAKERS[k]||''}}
function speakerFig(m,f,cls){const sp=speakerOf(m,f);if(!PAINT[sp.k])return'';return `<figure class="painted ${cls}">${paintImg(sp.k,'',sp.label)}<figcaption>${sp.label}</figcaption></figure>`}
// Can this browser draw 3D at all? Checked once, before anyone picks a squad,
// so a browser without WebGL gets a plain reason instead of an empty battlefield.
function webglOK(){if(webglOK.v!=null)return webglOK.v;let ok=false;try{const c=document.createElement('canvas'),gl=window.WebGLRenderingContext&&(c.getContext('webgl')||c.getContext('experimental-webgl'));ok=!!gl;const lc=gl&&gl.getExtension('WEBGL_lose_context');if(lc)lc.loseContext()}catch(e){ok=false}return webglOK.v=ok}
const NO3D='This browser can’t draw 3D graphics (WebGL is switched off or unavailable), so the battles can’t run here. Try Chrome or Safari with hardware acceleration turned on, or another device. Menus, the roster and your save still work.';
function viewTitle(){
  const p=SAVE.prog;
  $('#v-title').innerHTML=`<div class="hero-art">${PAINT['title-banner']?`<img src="${PAINT['title-banner']}" alt="The Ark at sea, Resistance and Security trading fire across the water" decoding="async" draggable="false">`:skylineSVG('resistance',170)}</div><div class="title-hero"><div class="stripe"></div><h1 class="logo">Ark<span>side</span></h1><p>Two sides of a drowning city. Pick one.</p><p class="tagline">Turn-based squad tactics: lead four operatives street by street, and use each one’s build to find your own way through.</p></div>${typeof THREE==='undefined'||!webglOK()?`<div class="no3d" role="alert"><b>Battles won’t run in this browser</b><p>${typeof THREE==='undefined'?'The 3D engine couldn’t load. Check your connection and reload.':NO3D}</p></div>`:''}
  <div class="facs">${['resistance','security'].map(f=>`<button type="button" class="fac ${f}" data-f="${f}">${(()=>{const l=paintSoldiers(f);return l.length?paintImg(pick(l),'fac-art'):''})()}<i class="fbar"></i><small class="kick">${f==='resistance'?'Fight for the people':'Keep the order'}</small><b>${FACTIONS[f].label}</b><span>${f==='resistance'?'Water, freedom and a way off the Ark.':'Keep the Ark running, whatever it costs.'}</span><em>${(SAVE.opProg[f]||0)>=CAMPAIGN[f].length?'Campaign complete':`Operation ${Math.min(CAMPAIGN[f].length,(SAVE.opProg[f]||0)+1)} of ${CAMPAIGN[f].length}`}</em></button>`).join('')}</div>
  <details class="tools"><summary>Share operatives</summary><p class="small">Design operatives in the Roster (Recruit operative, or Edit look). To share them, tap “Show export code” and copy it. To bring operatives in, paste a code here (old codes from the standalone Operative Creator work too) and each joins their faction’s roster.</p><textarea id="impCreator" spellcheck="false" placeholder="Paste an operative code"></textarea><div class="row"><button type="button" class="btn" id="doExp">Show export code</button><button type="button" class="btn" id="doImp">Import operatives</button></div></details>
  <details class="tools"><summary>Settings</summary><div class="row"><button type="button" class="btn" id="setDiff"></button><button type="button" class="btn" id="setGfx"></button><button type="button" class="btn" id="setSnd"></button><button type="button" class="btn" id="setMus"></button><button type="button" class="btn" id="setSpd"></button><button type="button" class="btn" id="setSince"></button><button type="button" class="btn" id="setWatch">Watch a battle</button></div><p class="small">Low graphics turns off shadows, waves and some scenery. Try it if the game feels sluggish. Each faction’s theme plays once you pick a side.</p><p class="small credits">Characters and soldier models by Quaternius (CC0), with the Toon Shooter exports via Tiny Strike. Sound effects from the OpenSpades free asset pak and its contributors. Full list in assets/CREDITS.md.</p></details>
  <details class="tools"><summary>Save data</summary><p class="small">Progress saves automatically in this browser. Copy your save code to move it to another device.</p><textarea id="saveCode" spellcheck="false"></textarea><div class="row"><button type="button" class="btn" id="expSave">Show save code</button><button type="button" class="btn" id="impSave">Load save code</button><button type="button" class="btn warn" id="resetSave">Reset everything</button></div></details>`;
  const st=()=>{$('#setDiff').textContent='Difficulty: '+DF().label;$('#setGfx').textContent='Graphics: '+(HI()?'High':'Low');$('#setSnd').textContent='Sound: '+(SAVE.settings.sound?'On':'Off');$('#setMus').textContent='Music: '+(SAVE.settings.music?'On':'Off');$('#setSpd').textContent=speedLabel();$('#setSince').textContent='Turn summary: '+(SAVE.settings.since?'On':'Off')};st();
  $('#setDiff').onclick=()=>{const o=['easy','normal','hard'];SAVE.settings.diff=o[(o.indexOf(SAVE.settings.diff||'normal')+1)%3];persist();st()};$('#setGfx').onclick=()=>{SAVE.settings.gfx=HI()?'low':'high';persist();st()};$('#setSnd').onclick=()=>{SAVE.settings.sound=!SAVE.settings.sound;persist();st();sfx('ui')};$('#setMus').onclick=()=>{SAVE.settings.music=!SAVE.settings.music;persist();st();playMusic(null)};$('#setSpd').onclick=()=>{cycleSpeed();st()};$('#setSince').onclick=()=>{SAVE.settings.since=!SAVE.settings.since;persist();st()};$('#setWatch').onclick=()=>watchBattle(viewTitle);
  $('#v-title').querySelectorAll('.fac').forEach(b=>b.onclick=()=>{setFaction(b.dataset.f);viewCamp()});
  $('#doExp').onclick=()=>{const t=$('#impCreator'),all=['resistance','security'].flatMap(f=>SAVE.roster[f].map(o=>({...o.look,name:o.name,callsign:o.callsign||o.look.callsign,cls:o.cls,weapon:o.weapon,body:o.body,faction:f})));t.value=JSON.stringify(all);t.select();toast(`Export code for ${all.length} operatives ready to copy`)};
  $('#doImp').onclick=()=>{try{let arr=JSON.parse($('#impCreator').value);if(!Array.isArray(arr))arr=[arr];let n=0;let full=0;for(const o of arr){if(!o||typeof o!=='object')continue;const look=clean(o);if(SAVE.roster[look.faction].length>=ROSTER_CAP){full++;continue}SAVE.roster[look.faction].push(mkOp(look));n++}persist();toast((n?`${n} operative${n>1?'s':''} imported`:'No operatives imported')+(full?`. ${full} skipped: rosters hold ${ROSTER_CAP}.`:''));$('#impCreator').value=''}catch(e){toast('That doesn’t look like a creator export code')}};
  $('#expSave').onclick=()=>{$('#saveCode').value=JSON.stringify(SAVE);$('#saveCode').select()};
  $('#impSave').onclick=()=>{try{const v=JSON.parse($('#saveCode').value);if(!validSave(v))throw 0;for(const f of ['resistance','security'])v.roster[f]=v.roster[f].map(o=>({...o,look:clean(o.look)}));SAVE=fillSave(v);persist();viewTitle();toast('Save loaded')}catch(e){toast('That save code isn’t valid')}};
  let armed=false;$('#resetSave').onclick=e=>{if(!armed){armed=true;e.target.textContent='Tap again to confirm';return}SAVE=newSave();persist();viewTitle();toast('Fresh start')};
  show('title');
}
function viewCamp(){
  const f=CUR.faction,prog=SAVE.prog[f];
  $('#v-camp').innerHTML=`<div class="chead">${(()=>{const l=paintSoldiers(f);return l.length?paintImg(pick(l),''):skylineSVG(f,150)})()}<div class="chead-t"><span class="kick">${FACTIONS[f].label} campaign</span><h2 class="vh">Operations</h2></div></div><div class="bar"><button type="button" class="btn ghost bk">‹ Factions</button><button type="button" class="btn pri" id="toRoster"><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M9 11a4 4 0 1 1 0-8 4 4 0 0 1 0 8Zm7 2a3 3 0 1 1 0-6 3 3 0 0 1 0 6ZM1 20c0-3.3 3.6-6 8-6s8 2.7 8 6v1H1v-1Zm17 1v-1c0-1.6-.6-3-1.6-4.2 3.3.3 5.6 2 5.6 4.2v1h-4Z"/></svg>Roster (${SAVE.roster[f].length})</button></div>
  ${(SAVE.prog[f]||0)===0&&(SAVE.opProg[f]||0)===0?`<button type="button" class="firstmis" id="firstMis"><small class="kick">New to Arkside? Start here</small><b>First mission: ${MISSIONS[f][0].title}</b><span>A short single-board mission with tips on moving, cover and ending your turn, and on what makes each build different. Then take on the operations below.</span></button>`:''}
  ${prog>=4?`<div class="epi"><b>Campaign complete</b><p>${EPILOGUE[f]}</p><p class="small">Replay any mission to keep levelling your operatives.</p></div>`:''}
  <div class="missions">${CAMPAIGN[f].map((id,i)=>{const o=OP_BY_ID[id],op=SAVE.opProg[f]||0,lock=!OPEN_OPS&&i>op,done=i<op;return `<button type="button" class="mis op${lock?' locked':''}${done?' done':''}" data-op="${id}" ${lock?'disabled':''}>${i===0&&f==='resistance'?'<span class="tape"></span>':''}<span class="brk"></span><em>${i+1}</em><span class="mt"><b>${o.title}</b><span>${lock?THEME_LABEL[THEME_OF[id]]+' · locked':o.tag}</span>${lock?'':`<span class="pips">${o.stages.map(()=>`<i${done?' class="on"':''}></i>`).join('')}</span>`}</span><span class="mr">${lock?'<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M7 10V7a5 5 0 0 1 10 0v3h2v12H5V10h2Zm2 0h6V7a3 3 0 0 0-6 0v3Z"/></svg>':`<span class="tag ${o.defend?'d':'a'}">${o.defend?'Defend':'Attack'}</span><i class="stars">${starStr(SAVE.stars[id]||0)}</i>`}</span></button>`}).join('')}</div>
  <div class="kick sec-h">Skirmishes</div><p class="small">Shorter missions on a single board, playable alongside the campaign.</p>
  <div class="missions">${MISSIONS[f].map((m,i)=>`<button type="button" class="mis${i>prog?' locked':''}${i<prog?' done':''}" data-i="${i}" ${i>prog?'disabled':''}>${i===0&&f==='resistance'?'':''}<span class="brk"></span><em>${i+1}</em><span class="mt"><b>${m.title}</b><span>${i>prog?THEME_LABEL[THEME_OF[m.id]]+' · locked':m.tag}</span>${i>prog?'':`<small>${THEME_LABEL[THEME_OF[m.id]]}, ${TIMES[TIME_OF[m.id]].label.toLowerCase()}</small>`}</span><span class="mr">${i>prog?'<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M7 10V7a5 5 0 0 1 10 0v3h2v12H5V10h2Zm2 0h6V7a3 3 0 0 0-6 0v3Z"/></svg>':`${SAVE.stars[m.id]?`<i class="stars">${starStr(SAVE.stars[m.id])}</i>`:i<prog?'<i class="stars">Complete</i>':''}`}</span></button>`).join('')}</div>`;
  $('#v-camp').insertAdjacentHTML('beforeend',`<div class="kick sec-h">Control</div><p class="small">Hold the live zone, first to 100. Replayable by either faction.</p><div class="missions">${CONTROL_MAPS.map(id=>{const o=OP_BY_ID[id];return `<button type="button" class="mis op" data-op="${id}"><span class="brk"></span><em>C</em><span class="mt"><b>${o.title}</b><span>${o.tag}</span><small>${THEME_LABEL[THEME_OF[id]]}, ${TIMES[TIME_OF[id]].label.toLowerCase()}</small></span><span class="mr"><span class="tag a">Control</span><i class="stars">${starStr(SAVE.stars[id]||0)}</i></span></button>`}).join('')}</div>`);
  $('#v-camp').insertAdjacentHTML('beforeend',rivalsBoard(f));
  $('#v-camp .bk').onclick=viewTitle;$('#toRoster').onclick=viewRoster;
  $('#v-camp').querySelectorAll('.mis.op').forEach(b=>b.onclick=()=>{CUR.mi=-1;CUR.op=b.dataset.op;viewBrief()});
  $('#v-camp').querySelectorAll('.mis:not(.op)').forEach(b=>b.onclick=()=>{CUR.mi=+b.dataset.i;viewBrief()});
  const fm=$('#firstMis');if(fm)fm.onclick=()=>{CUR.mi=0;viewBrief()};
  show('camp');
}
function opStats(op){const l=lvlOf(op.xp),B=EB[op.body],P=new Set(op.perks||[]);return{l,hp:B.hp+8*(l-1)+(P.has('tough')?15:0),move:B.move+(l>=3?1:0)+(P.has('quick')?1:0),acc:WPN[op.weapon].acc+3*(l-1)+(P.has('steady')?8:0)}}
function abilList(cls,l){return CLASS_AB[cls].map((a,i)=>({id:a,ok:l>=AB_LVL[i],at:AB_LVL[i]}))}
function opCard(op,extra=''){const s=opStats(op),nx=LEVELS[s.l]||null,pr=nx?Math.round((op.xp-LEVELS[s.l-1])/(nx-LEVELS[s.l-1])*100):100;
  return `<div class="pf">${opPortrait(op)}</div><div class="oc"><b>${esc(op.name)} <i>Lv ${s.l}</i></b><span>${BODY[op.body].label} ${op.cls}, ${WPN[op.weapon].name.toLowerCase()}</span><div class="xp"><s style="width:${pr}%"></s></div>${extra}</div>`}
function perkPicker(op){const opts=perkOptions(op);const o=$('#modal');o.innerHTML=`<div class="mcard"><h3>${esc(op.name)}: choose a perk</h3><p class="small">One perk per level after the first. Choices are permanent.</p>${opts.map(id=>`<button type="button" class="perkopt" data-id="${id}"><b>${PERKS[id].name}</b><span>${PERKS[id].desc}</span></button>`).join('')||'<p>No perks left to choose.</p>'}<button type="button" class="btn ghost" id="mclose">Not now</button></div>`;o.hidden=false;
  o.querySelectorAll('.perkopt').forEach(b=>b.onclick=()=>{op.perks=[...(op.perks||[]),b.dataset.id];persist();o.hidden=true;toast(`${op.name} gained ${PERKS[b.dataset.id].name}`);viewRoster()});$('#mclose').onclick=()=>o.hidden=true}
function viewRoster(){
  const f=CUR.faction;
  $('#v-roster').innerHTML=`<div class="bar"><button type="button" class="btn ghost bk">‹ Campaign</button></div><h2 class="vh">Roster <small>${SAVE.roster[f].length} of ${ROSTER_CAP} operatives</small></h2><p class="small">Change an operative’s starting class and weapon here. In the field, they can also swap class at a command post you hold.</p>
  <button type="button" class="go crt-recruit" ${SAVE.roster[f].length>=ROSTER_CAP?'disabled':''}>${SAVE.roster[f].length>=ROSTER_CAP?'Roster full: dismiss someone to recruit':'Recruit operative'}</button>
  <div class="rlist">${SAVE.roster[f].map(op=>{const s=opStats(op);return `<div class="rcard">${opCard(op,`<p class="st" data-tip="perks">${s.hp} health, move ${s.move}, accuracy ${s.acc}${op.injured?' <em>Recovering</em>':''}${perkPicks(op)?` <button type="button" class="chip perkbtn" data-perkop="${op.id}">Choose perk (${perkPicks(op)})</button>`:''}${(op.perks||[]).length?`<span class="perks">${op.perks.map(pk=>`<span data-tip="perk:${pk}">${PERKS[pk].name}</span>`).join('')}</span>`:''}</p>
   <div class="chips">${Object.keys(CLASS_AB).map(c=>`<button type="button" class="chip${op.cls===c?' on':''}" data-op="${op.id}" data-c="${c}" data-tip="cls:${c}">${c}</button>`).join('')}</div>
   <div class="chips wpn">${(BODY_WPN[op.body]||[]).map(w=>`<button type="button" class="chip${op.weapon===w?' on':''}" data-op="${op.id}" data-w="${w}" data-tip="wpn:${w}">${WPN[w].name}</button>`).join('')}</div>
   <p class="ab">${abilList(op.cls,s.l).map(a=>`<span data-tip="ab:${a.id}" class="${a.ok?'':'lk'}">${AB[a.id].name}${a.ok?'':` (Lv ${a.at})`}</span>`).join('')}</p>
   <div class="btns crt-rbtns"><button type="button" class="btn" data-edit="${op.id}">Edit look</button><button type="button" class="btn ghost" data-dismiss="${op.id}">Dismiss</button></div>`)}</div>`}).join('')}</div>`;
  $('#v-roster .bk').onclick=viewCamp;$('#v-roster .crt-recruit').onclick=()=>viewCreator(null);
  $('#v-roster').querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>viewCreator(SAVE.roster[f].find(o=>o.id===b.dataset.edit)));
  $('#v-roster').querySelectorAll('[data-dismiss]').forEach(b=>b.onclick=()=>crtDismiss(b,SAVE.roster[f].find(o=>o.id===b.dataset.dismiss)));
  $('#v-roster').querySelectorAll('.perkbtn').forEach(b=>b.onclick=e=>{e.stopPropagation();perkPicker(SAVE.roster[f].find(o=>o.id===b.dataset.perkop))});
  $('#v-roster').querySelectorAll('.chip:not(.perkbtn)').forEach(b=>b.onclick=()=>{const op=SAVE.roster[f].find(o=>o.id===b.dataset.op);if(b.dataset.w){op.weapon=b.dataset.w}else{op.cls=b.dataset.c;op.look={...op.look,cls:op.cls}}persist();viewRoster()});
  show('roster');
}
let PICK=[];
function curMission(){return CUR.mi<0?OP_BY_ID[CUR.op]:MISSIONS[CUR.faction][CUR.mi]}
// The top of the briefing: what to do first, how many turns there are, and
// what finishing it gets you. The full transmission sits underneath.
function briefLead(m){const cap=t=>t?t[0].toUpperCase()+t.slice(1):t,turns=opTurns(m)?`${opTurns(m)} turns`:'No turn limit';let first,next='';
  if(m.control){first='Hold the live zone';next=`First to ${m.win} points wins. The zone moves every ${m.zoneTurns} turns.`}
  else if(m.stages){const s0=m.stages[0],s1=m.stages[1];first=cap(s0.objectives.map(o=>objLabel(o,null)).join(', then '));
    if(s1)next=m.defend?`If this line falls, you fall back to ${s1.name.toLowerCase()} with ${stageTurnsOf(m,s1)} more turns to hold. Last until time runs out to win.`:`Completing it opens stage 2, ${s1.name.toLowerCase()}, adds ${stageTurnsOf(m,s1)} turns and moves your drop point up.`}
  else{const os=m.objectives.map(o=>objLabel(o,null));first=cap(os[0]);if(os.length>1)next=`Then ${os.slice(1).join(', then ')}.`}
  return `<div class="lead"><span class="kick">${m.defend?'Hold the line':'Your objective'}</span><b>${first}<i> · ${turns}</i></b>${next?`<small>${next}</small>`:''}</div>`}
function viewBrief(){
  const f=CUR.faction,m=curMission(),avail=SAVE.roster[f].filter(o=>!o.injured);
  PICK=PICK.filter(id=>avail.some(o=>o.id===id));if(!PICK.length)PICK=avail.slice(0,4).map(o=>o.id);
  const sp=speakerOf(m,f);
  $('#v-brief').innerHTML=`<div class="speaker">${PAINT[sp.k]?paintImg(sp.k,'',sp.label):''}<button type="button" class="btn ghost bk">‹ Campaign</button><div class="nameplate"><b>${sp.label}</b><small>Incoming transmission</small></div></div>
  <span class="kick">${CUR.mi<0?(m.control?'Control':CAMPAIGN[f].includes(CUR.op)?'Operation '+(CAMPAIGN[f].indexOf(CUR.op)+1):'Operation'):'Skirmish '+(CUR.mi+1)} · ${THEME_LABEL[THEME_OF[m.id]]} · ${TIMES[TIME_OF[m.id]].label.toLowerCase()}</span><h2 class="vh">${m.title}</h2>${briefLead(m)}<details class="tools txmore"><summary>Full transmission</summary>${rivalsBriefLines(m)}${routesLine(m)}<div class="story tx">${(Array.isArray(m.brief)?m.brief:m.brief[f]).map(p=>`<p>${p}</p>`).join('')}</div>${m.control?ctlBriefHTML(m):m.stages?`<div class="kick sec-h">${m.defend?'Lines of defence':'Stages'}</div><ol class="steps">${m.stages.map((st,i)=>`<li>${st.name}<small>${(st.objectives||[]).map(o=>objLabel(o,null)).join(', then ')}${i&&stageTurnsOf(m,st)?` · +${stageTurnsOf(m,st)} turns`:''}</small></li>`).join('')}</ol><p class="small">${m.defend?`Hold for ${opTurns(m)} turns. Each line that falls adds more turns to survive. Defuse charges, shoot the bot and stop the carrier. Optional: ${m.secondaries.map(x=>x.label[0].toLowerCase()+x.label.slice(1)).join(', ')}.`:`You start with ${opTurns(m)} turns. Optional objectives open new routes: ${m.secondaries.map(x=>x.label[0].toLowerCase()+x.label.slice(1)).join(', ')}.`}</p>`:''}
  </details><div class="no3d" id="no3dBrief" role="alert" hidden><b>Battles won’t run in this browser</b><p></p></div>
  <div class="moves"><b>Moving around the Ark</b><span><i>Light</i> wall-hops two levels, climbs cheaply, vaults free and fits through crawl vents.</span><span><i>Medium</i> wall-climbs two levels, grabs ledges across gaps, drop-rolls and squeezes through narrow gaps.</span><span><i>Heavy</i> mantles up one level and shoulder-charges straight through barricades and sheet walls.</span><small>Difficulty: ${DF().label}. Change it in Settings on the title screen.</small></div>
  <div class="kick sec-h">Squad <span id="pc"></span></div><div class="squad4" id="sq4"></div>
  <details class="tools pickd"><summary>Change squad</summary><p class="small">Tap to add or remove. Up to four.</p><div class="plist">${SAVE.roster[f].map(op=>`<button type="button" class="pk${PICK.includes(op.id)?' on':''}" data-id="${op.id}" ${op.injured?'disabled':''}>${opCard(op,op.injured?'<p class="st"><em>Recovering, back next mission</em></p>':'')}</button>`).join('')}</div></details>
  <div class="sticky dock"><button type="button" class="go" id="deploy">Deploy squad</button></div>`;
  const upd=()=>{$('#pc').textContent=`(${PICK.length} of 4)`;$('#deploy').disabled=!PICK.length;
    $('#sq4').innerHTML=[0,1,2,3].map(i=>{const op=SAVE.roster[f].find(o=>o.id===PICK[i]);return op?`<div class="op4"><div class="av">${opPortrait(op)}</div><b>${esc(op.name)}</b><small>${op.cls}</small></div>`:'<div class="op4 empty"><div class="av"></div><b>Empty</b><small>Add below</small></div>'}).join('')};upd();
  $('#v-brief .bk').onclick=viewCamp;
  $('#v-brief').querySelectorAll('.pk').forEach(b=>b.onclick=()=>{const id=b.dataset.id,i=PICK.indexOf(id);if(i>=0)PICK.splice(i,1);else if(PICK.length<4)PICK.push(id);else{toast('Four operatives maximum');return}b.classList.toggle('on',PICK.includes(id));upd()});
  $('#deploy').onclick=async()=>{if(typeof THREE==='undefined'||!webglOK()){const n=$('#no3dBrief');n.hidden=false;n.querySelector('p').textContent=typeof THREE==='undefined'?'The 3D engine couldn’t load. Check your connection and reload.':NO3D;n.scrollIntoView({block:'center'});return}const ops=PICK.map(id=>SAVE.roster[f].find(o=>o.id===id));await RIG.wait(4000);show('game');startMission(m,ops)};
  show('brief');
}

/* ===================== TACTICAL ENGINE ===================== */
let G=[],N=12,NX=12,NZ=12,units=[],S={},M=null,TERMS=[];
const tileAt=(x,z)=>x>=0&&z>=0&&x<NX&&z<NZ?G[z][x]:null;
const topY=t=>t.type==='water'?-.3:t.h*.5;
const W=(x,z)=>new THREE.Vector3(x-(NX-1)/2,0,z-(NZ-1)/2);
const cheb=(a,b)=>Math.max(Math.abs(a.x-b.x),Math.abs(a.z-b.z));
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const squad=()=>units.filter(u=>u.team==='p'&&u.op);
const living=team=>units.filter(u=>u.team===team&&!u.down&&!u.gone);
const foes=()=>living('e').filter(u=>u.cls!=='turret');
const unitAt=(x,z,ign)=>units.find(u=>u!==ign&&!u.gone&&u.x===x&&u.z===z&&!(u.down&&u.team==='e'));
// What stops a unit (or the escort bot) entering a tile: anything standing
// there except its own side's turrets and MG nests, which it passes through.
const moveBlocker=(x,z,u)=>{const o=unitAt(x,z,u);return o&&!(o.cls==='turret'&&o.team===u.team)&&o.cls!=='civ'?o:null};
// Path tiles the escort bot still has to cross: the rest of this stage's
// route, or all of a later stage's. Nothing may be built on them.
function botRoute(){const out=new Set();if(!M)return out;const stages=M.stages?M.stages.map(st=>st.objectives||[]):[M.objectives||[]],from=M.stages?S.stage:0;
  stages.forEach((obs,k)=>{if(k<from)return;for(const o of obs){if(o.type!=='escort'||!o.path)continue;const start=(k===from&&S.bot)?S.bot.step+1:0;for(let i=start;i<o.path.length;i++)out.add(key(o.path[i][0],o.path[i][1]))}});return out}
function buildBlocked(u){const r=botRoute(),out=[];for(const[dx,dz]of D4){const t=tileAt(u.x+dx,u.z+dz);if(t&&t.type!=='water'&&!t.obj&&!t.cp&&!unitAt(t.x,t.z)&&r.has(key(t.x,t.z)))out.push(t)}return out}

function parseMap(m){const rows=m.map,hs=m.h;NZ=rows.length;NX=rows[0].length;N=Math.max(NX,NZ);G=[];TERMS=[];const spawns=[],zone=[],exits=[];let item=null;const cps=[];
  for(let z=0;z<NZ;z++){G.push([]);for(let x=0;x<NX;x++){const ch=rows[z][x],hd=hs?+hs[z][x]:0,t={x,z,h:hd/2,type:'floor',obj:null};
    if(hd%2===1)t.type='ramp';if(ch==='~'){t.type='water';t.h=0}
    if(ch==='C')t.obj='crate';if(ch==='w')t.obj='wall';if(ch==='X')t.obj='pillar';if(ch==='F')t.obj='sheet';if(ch==='B')t.obj='bldg';if(ch==='T'){t.obj='term';TERMS.push(t)}
    if(ch==='D')t.obj='gate';if(ch==='K')t.obj='door';if(ch==='Y')t.obj='scaffold';if(ch==='M')t.mg=true;if(ch==='n')t.pass='light';if(ch==='g')t.pass='nonheavy';
    if(ch==='H'||ch==='S'){t.cp=ch==='H'?'health':'supply';t.owner=null;cps.push(t)}
    if(ch==='P'||ch==='Q')spawns.push(t);if(ch==='Z'||ch==='Q'){t.zone=true;zone.push(t)}if(ch==='E'){t.exit=true;exits.push(t)}if(ch==='I'){t.item=true;item=t}
    G[z].push(t)}}
  parseFeat(m);if(typeof bldParse==='function')bldParse(m);
  return{spawns,zone,exits,item,cps}}
function stepCost(u,a,b){return moveCost(u,a,b)}// movement rules live in mechanics.js
function reach(u,limit){const lim=limit??u.move,d=new Map([[key(u.x,u.z),0]]),prev=new Map(),climb=new Set(),kind=new Map(),thru=new Set(),open=[[u.x,u.z]];
  while(open.length){let bi=0;for(let i=1;i<open.length;i++)if(d.get(key(open[i][0],open[i][1]))<d.get(key(open[bi][0],open[bi][1])))bi=i;
    const[x,z]=open.splice(bi,1)[0],dd=d.get(key(x,z)),a=G[z][x];
    for(const[dx,dz]of D4){const nx=x+dx,nz=z+dz,b=tileAt(nx,nz);if(!b)continue;const k=key(nx,nz);const bl=unitAt(nx,nz,u);if(bl&&bl.cls==='turret'&&bl.team!==u.team)continue;if(bl)thru.add(k);const c=stepCost(u,a,b);if(!c)continue;const nd=dd+c;if(nd>lim)continue;
      if(d.has(k)&&d.get(k)<=nd)continue;d.set(k,nd);prev.set(k,key(x,z));kind.delete(k);if(b.h-a.h>.5)climb.add(k);else climb.delete(k);if(!open.some(o=>o[0]===nx&&o[1]===nz))open.push([nx,nz])}
    for(const[nx,nz,c,kd]of moveLinks(u,x,z)){const k=key(nx,nz);const bl=unitAt(nx,nz,u);if(bl&&bl.cls==='turret'&&bl.team!==u.team)continue;if(bl)thru.add(k);const nd=dd+c;if(nd>lim)continue;if(d.has(k)&&d.get(k)<=nd)continue;d.set(k,nd);prev.set(k,key(x,z));kind.set(k,kd);climb.delete(k);if(!open.some(o=>o[0]===nx&&o[1]===nz))open.push([nx,nz])}}
  for(const k of thru)d.delete(k);// units pass through each other (not enemy turrets), but can't stop on an occupied tile
  return{d,prev,climb,kind}}
function pathTo(r,x,z){const out=[];let k=key(x,z);while(r.prev.has(k)){out.unshift(k.split(',').map(Number));k=r.prev.get(k)}return out}
function los(a,b){const dx=b.x-a.x,dz=b.z-a.z,steps=Math.ceil(Math.hypot(dx,dz)*4),hm=Math.max(a.h,b.h);
  for(let i=1;i<steps;i++){const t=i/steps,x=Math.round(a.x+dx*t),z=Math.round(a.z+dz*t);if((x===a.x&&z===a.z)||(x===b.x&&z===b.z))continue;const tl=G[z][x];
    if(tl.obj==='crate'||tl.obj==='sheet'||tl.obj==='bldg'||tl.obj==='term'||tl.obj==='pillar'||tl.obj==='gate'||tl.obj==='door'||tl.smoke)return false;if(tl.h>hm+.4)return false}return true}
function coverOf(t,from){let best=0;for(const[dx,dz]of D4){const n=tileAt(t.x+dx,t.z+dz);if(!n)continue;if(dx*(from.x-t.x)+dz*(from.z-t.z)<=0)continue;
    let c=0;if(n.obj==='crate'||n.obj==='sheet'||n.obj==='bldg'||n.obj==='term'||n.obj==='pillar'||n.obj==='gate'||n.obj==='door'||(n.obj==='wall'&&n.fort)||n.h-t.h>=1)c=2;else if(n.obj==='wall'||n.obj==='rail'||n.obj==='pt'||n.obj==='scaffold'||n.pass==='light'||n.h-t.h>=.5)c=1;best=Math.max(best,c)}return best}
function marked(e){return S.reveals.some(r=>Math.hypot(e.x-r.x,e.z-r.z)<=r.r)}
function hitChance(att,tgt,mod=0){const a=G[att.z][att.x],t=G[tgt.z][tgt.x],d=dist(att,tgt),w=att.weapon;if(d>w.range+.01||!los(a,t))return 0;
  const C=TUNING.combat;let c=w.acc+mod-Math.max(0,d-w.opt)*C.rangeFalloff;if(att.trait){if(att.trait==='eagle'&&d>w.opt)c+=TUNING.rivals.eagle;if(att.trait==='heights'&&t.h-a.h>=.5)c-=TUNING.rivals.heights}/* rivals */const cv=tgt.cls==='turret'?0:coverOf(t,a);c-=cv===2?C.cover.full:cv===1?C.cover.half:0;if(cv>0&&tgt.hunk)c-=C.hunker;if(cv>0&&tgt.perks&&tgt.perks.has('dug'))c-=10;if(att.perks&&att.perks.has('eagle')&&att.team==='p'&&marked(tgt))c+=C.marked;if(att.perks&&att.perks.has('ghost')&&att.disg>0)c+=20;{const dh=a.h-t.h;if(dh>=.5)c+=C.heightBonus[dh>=2?2:dh>=1?1:0];else if(dh<=-.5)c-=C.lowGround}
  if(att.team==='p'&&!S.alerted)c+=C.unaware;if(att.team==='p'&&marked(tgt))c+=C.marked;return Math.max(C.minChance,Math.min(C.maxChance,Math.round(c)))}
function canSee(team,u){return team==='e'||S.vis.has(key(u.x,u.z))}

/* ---------- scene ---------- */
const stage=$('#stage');let renderer=null,scene,cam,tileGroup,hl,selRing,tex;
const camState={angle:Math.PI/4,target:new THREE.Vector3(),zoom:1};
const lam=c=>new THREE.MeshLambertMaterial({color:c});
let toon;
function initRenderer(){if(renderer)return true;if(typeof THREE==='undefined')return false;try{renderer=new THREE.WebGLRenderer({antialias:true,alpha:true})}catch(e){return false}
  renderer.setPixelRatio(HI()?Math.min(2,devicePixelRatio||1):1);renderer.shadowMap.enabled=HI();renderer.shadowMap.type=THREE.PCFSoftShadowMap;stage.prepend(renderer.domElement);cam=new THREE.OrthographicCamera(-6,6,6,-6,.1,200);tex=toonTex();toon=c=>new THREE.MeshToonMaterial({color:c,gradientMap:tex});
  new ResizeObserver(fit).observe(stage);bindInput();requestAnimationFrame(frame);return true}
function fit(){if(!renderer)return;const w=stage.clientWidth,h=stage.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);const ww=Math.max(6.6*w/h,5.4),hh=ww*h/w;cam.left=-ww;cam.right=ww;cam.top=hh;cam.bottom=-hh;cam.updateProjectionMatrix()}
/* ---------- Ark environment: themes, textures, props ---------- */
const THEME_OF={x4:'container',x4d:'container',x5:'industrial',x5d:'industrial',x1:'container',x1d:'container',x2:'founders',x2d:'founders',x3:'industrial',x3d:'industrial',c1:'container',r1:'container',r2:'industrial',r3:'container',r4:'founders',s1:'container',s2:'industrial',s3:'container',s4:'founders'};
const CONT_COLS=['#a4462c','#2f6e8a','#c98a2a','#4f6b3a','#8a2f2a','#c4572a','#3d5f7a','#b8b2a2'];
const THEMES={
  container:{floor:{tex:'deck',cols:['#8f7462','#806452','#977a63','#7a6252']},side:'#5a4d44',raisedTex:'corr',raisedCols:CONT_COLS,raisedTop:'deck',raisedTopCols:['#9a7d66','#8a7060'],rail:'#d07a2a',edge:'#e0a020'},
  founders:{floor:{tex:'white',cols:['#eceff1','#e2e7ea','#f2f4f5']},side:'#c9d2d8',raisedTex:'white',raisedCols:['#f4f6f7','#e9eef1'],raisedTop:'white',raisedTopCols:['#f7f9fa','#eef2f4'],rail:'#ffffff',edge:'#38b6e8',glass:true},
  industrial:{floor:{tex:'conc',cols:['#a3a6a7','#979b9d','#aeb0b0']},side:'#6e7376',raisedTex:'conc',raisedCols:['#b9bcbd','#adb1b3'],raisedTop:'grate',raisedTopCols:['#9aa0a4'],rail:'#e2b21f',edge:'#e2b21f'}};
let TH=THEMES.container,TX=null,ANIM=[],SEA=null;
// A map can mix districts by row (M.themeRows: [[z0,z1,theme],...]), so an
// operation can climb from the industrial decks into the Founders' halls.
function tileTheme(t){for(const[a,b,th]of M.themeRows||[])if(t.z>=a&&t.z<=b)return th;return THEME_OF[M.id]||'container'}
function inTheme(t,f){const o=TH;TH=THEMES[tileTheme(t)]||o;try{return f()}finally{TH=o}}
function cvTex(draw,s=128){const c=document.createElement('canvas');c.width=c.height=s;const g=c.getContext('2d');draw(g,s);const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=4;return t}
function speckle(g,s,n,a,R){for(let i=0;i<n;i++){const v=R()<.5?0:255;g.fillStyle=`rgba(${v},${v},${v},${a*R()})`;g.fillRect(R()*s,R()*s,1+R()*2,1+R()*2)}}
function makeTextures(){if(TX)return;const R=rng(77);TX={};
  TX.deck=cvTex((g,s)=>{g.fillStyle='#b8b8b8';g.fillRect(0,0,s,s);speckle(g,s,900,.18,R);
    g.strokeStyle='rgba(0,0,0,.18)';g.lineWidth=1.5;for(let y=6;y<s;y+=10)for(let x=(y/10)%2?4:9;x<s;x+=10){g.beginPath();g.moveTo(x,y);g.lineTo(x+4,y-3);g.stroke()}
    g.fillStyle='rgba(0,0,0,.4)';g.fillRect(0,0,s,2);g.fillRect(0,0,2,s);g.fillRect(s/2-1,0,2,s);g.fillStyle='rgba(255,255,255,.35)';g.fillRect(2,2,s,1);g.fillRect(s/2+1,0,1,s);
    g.fillStyle='rgba(0,0,0,.35)';for(const[x,y]of[[8,8],[s/2-8,8],[s/2+8,8],[s-8,8],[8,s-8],[s/2-8,s-8],[s/2+8,s-8],[s-8,s-8]]){g.beginPath();g.arc(x,y,2,0,7);g.fill()}
    g.fillStyle='rgba(90,50,20,.18)';for(let i=0;i<5;i++){g.beginPath();g.arc(R()*s,R()*s,6+R()*14,0,7);g.fill()}});
  TX.corr=cvTex((g,s)=>{g.fillStyle='#d2d2d2';g.fillRect(0,0,s,s);for(let x=0;x<s;x+=12){const gr=g.createLinearGradient(x,0,x+12,0);gr.addColorStop(0,'rgba(255,255,255,.35)');gr.addColorStop(.45,'rgba(255,255,255,0)');gr.addColorStop(.6,'rgba(0,0,0,.28)');gr.addColorStop(1,'rgba(0,0,0,.05)');g.fillStyle=gr;g.fillRect(x,0,12,s)}
    g.fillStyle='rgba(0,0,0,.35)';g.fillRect(0,0,s,7);g.fillRect(0,s-7,s,7);speckle(g,s,500,.15,R);
    for(let i=0;i<6;i++){const x=R()*s,gr=g.createLinearGradient(0,7,0,7+30+R()*60);gr.addColorStop(0,'rgba(120,55,20,.45)');gr.addColorStop(1,'rgba(120,55,20,0)');g.fillStyle=gr;g.fillRect(x,7,2+R()*4,100)}});
  TX.conc=cvTex((g,s)=>{g.fillStyle='#cacac6';g.fillRect(0,0,s,s);speckle(g,s,1600,.14,R);g.fillStyle='rgba(0,0,0,.05)';for(let i=0;i<8;i++){g.beginPath();g.arc(R()*s,R()*s,8+R()*18,0,7);g.fill()}
    g.fillStyle='rgba(0,0,0,.28)';g.fillRect(0,0,s,2);g.fillRect(0,0,2,s);g.fillStyle='rgba(0,0,0,.12)';g.fillRect(0,s/2,s,1)});
  TX.white=cvTex((g,s)=>{g.fillStyle='#f6f7f8';g.fillRect(0,0,s,s);speckle(g,s,300,.05,R);g.fillStyle='rgba(30,60,80,.14)';g.fillRect(0,0,s,2);g.fillRect(0,0,2,s);g.fillStyle='rgba(30,60,80,.07)';g.fillRect(0,s/2,s,1);g.fillRect(s/2,0,1,s)});
  TX.grate=cvTex((g,s)=>{g.fillStyle='#3a3d40';g.fillRect(0,0,s,s);g.fillStyle='#a4a8ab';for(let y=0;y<s;y+=8)g.fillRect(0,y,s,3);for(let x=0;x<s;x+=16)g.fillRect(x,0,3,s);speckle(g,s,300,.15,R)});
  TX.side=cvTex((g,s)=>{g.fillStyle='#9a9a9a';g.fillRect(0,0,s,s);speckle(g,s,700,.14,R);g.fillStyle='rgba(0,0,0,.22)';for(let y=0;y<s;y+=22)g.fillRect(0,y,s,2);g.fillStyle='rgba(0,0,0,.4)';g.fillRect(0,0,s,4)});
  TX.wood=cvTex((g,s)=>{g.fillStyle='#b98e5c';g.fillRect(0,0,s,s);for(let y=0;y<s;y+=16){g.fillStyle='rgba(0,0,0,.28)';g.fillRect(0,y,s,2);g.fillStyle='rgba(70,40,15,.12)';for(let i=0;i<6;i++)g.fillRect(R()*s,y+3+R()*10,10+R()*30,1)}g.fillStyle='rgba(0,0,0,.35)';g.fillRect(0,0,6,s);g.fillRect(s-6,0,6,s);g.save();g.translate(0,0);g.strokeStyle='rgba(60,35,15,.6)';g.lineWidth=6;g.beginPath();g.moveTo(6,6);g.lineTo(s-6,s-6);g.stroke();g.restore()});
  TX.hazard=cvTex((g,s)=>{g.fillStyle='#e2b21f';g.fillRect(0,0,s,s);g.fillStyle='#1d1d1d';for(let i=-s;i<s*2;i+=24){g.beginPath();g.moveTo(i,0);g.lineTo(i+12,0);g.lineTo(i+12-s,s);g.lineTo(i-s,s);g.fill()}});
  TX.graf=cvTex((g,s)=>{g.clearRect(0,0,s,s);const cols=['#ff5fa2','#ffe14a','#5fe0ff','#ffffff','#7dff7a'];g.lineCap='round';
    for(let i=0;i<4;i++){g.strokeStyle=cols[Math.floor(R()*cols.length)];g.lineWidth=5+R()*7;g.globalAlpha=.85;g.beginPath();g.moveTo(10+R()*30,30+R()*70);g.bezierCurveTo(R()*s,R()*s,R()*s,R()*s,s-10-R()*30,30+R()*70);g.stroke()}
    g.globalAlpha=.9;g.fillStyle='#ffffff';g.beginPath();g.moveTo(s/2,24);g.bezierCurveTo(s/2+26,62,s/2+22,96,s/2,96);g.bezierCurveTo(s/2-22,96,s/2-26,62,s/2,24);g.fill();g.fillStyle='#1a7fd0';g.beginPath();g.arc(s/2,74,12,0,7);g.fill()});
}
const MC={};function sm(c,tex,extra){const k=c+'|'+(tex||'')+'|'+(extra?JSON.stringify(extra):'');return MC[k]||(MC[k]=new THREE.MeshLambertMaterial(Object.assign({color:c},tex?{map:TX[tex]}:{},extra||{})))}
const lamT=(c,tex,extra)=>new THREE.MeshLambertMaterial(Object.assign({color:c},tex?{map:TX[tex]}:{},extra||{}));
const hsh=(x,z,k=0)=>((x*73856093)^(z*19349663)^(k*83492791))>>>0;
const pickC=(arr,t,k)=>arr[hsh(t.x,t.z,k)%arr.length];
function setBase(o){o.traverse(m=>{if(!m.material)return;for(const mt of [].concat(m.material))if(mt.color&&!mt.userData.base)mt.userData.base=mt.color.clone()})}
function tint(o,f){o.traverse(m=>{if(!m.material)return;for(const mt of [].concat(m.material))if(mt.userData&&mt.userData.base)mt.color.copy(mt.userData.base).multiplyScalar(f)})}
function shadowy(o,cast=true){o.traverse(m=>{if(m.isMesh){m.castShadow=cast&&!(m.material&&m.material.side===THREE.BackSide);m.receiveShadow=true}})}

function tileMesh(t){return inTheme(t,()=>tileMesh_(t))}
function tileMesh_(t){const p=W(t.x,t.z),hgt=topY(t)+.45;let topTex,topCol,sideTex='side',sideCol=TH.side;
  if(t.type==='ramp'){topTex='grate';topCol='#a8adb0'}
  else if(t.h>=1){topTex=TH.raisedTop;topCol=pickC(TH.raisedTopCols,t,1);sideTex=TH.raisedTex;sideCol=pickC(TH.raisedCols,t,2)}
  else{topTex=TH.floor.tex;topCol=pickC(TH.floor.cols,t,3)}
  if(t.zone)topCol='#d8b54e';if(t.exit)topCol='#5fae7a';
  // ground variety (world.js): deck plate, planks, concrete, grating over water
  const gm=t.type!=='ramp'&&t.h<1&&!t.zone&&!t.exit?groundOf(t):'';
  const wv0=HI()?hsh(t.x,t.z,17)%4:0,wv=TH.glass&&wv0!==3?0:wv0,top=gm?new THREE.MeshLambertMaterial({map:gm==='grateW'?worldTex()[gm]:envMap(worldTex()[gm],wv),color:gm==='grateW'?0xffffff:pickC(['#ffffff','#f2ece4','#e8e2da'],t,4)}):new THREE.MeshLambertMaterial({color:topCol,map:envMap(TX[topTex],t.type==='ramp'?0:wv)}),side=new THREE.MeshLambertMaterial({color:sideCol,map:HI()&&t.h>=1?envDrip(TX[sideTex],hsh(t.x,t.z,18)%3):TX[sideTex]});
  if(t.bldSkin){side.visible=false;if(t.bridge)top.visible=false}
  const m=new THREE.Mesh(new THREE.BoxGeometry(.98,hgt,.98),[side,side,top,side,side,side]);m.position.set(p.x,topY(t)-hgt/2,p.z);m.userData.tile=t;
  const add=(geo,mat,x,y,z)=>{const c=new THREE.Mesh(geo,mat);c.position.set(x,y,z);c.userData.tile=t;m.add(c);return c};const ty=hgt/2;
  const lowSide=(t.ladder||t.step)&&typeof mechLowSide==='function'?mechLowSide(t):null;
  for(const[dx,dz]of D4){const n=tileAt(t.x+dx,t.z+dz);if(t.bldSkin&&!t.bridge&&t.bld&&t.bld.t!=='tower')continue;if(!(t.h>=1&&t.type!=='ramp'&&n&&n.h<t.h-.5&&n.type!=='ramp'))continue;
    add(new THREE.BoxGeometry(dx?.06:.98,.03,dz?.06:.98),lamT(TH.edge),dx*.46,ty+.015,dz*.46);
    if(lowSide&&lowSide.dx===dx&&lowSide.dz===dz){for(const s of[-.42,.42])add(new THREE.BoxGeometry(.05,.34,.05),lamT(TH.glass?'#ffffff':TH.rail),dx*.46+(dz?s:0),ty+.17,dz*.46+(dx?s:0));continue}// opening where the ladder or climb step comes up
    if(TH.glass){add(new THREE.BoxGeometry(dx?.03:.94,.3,dz?.03:.94),lamT('#bfe6ff',null,{transparent:true,opacity:.38}),dx*.47,ty+.17,dz*.47);add(new THREE.BoxGeometry(dx?.05:.96,.03,dz?.05:.96),lamT('#ffffff'),dx*.47,ty+.33,dz*.47)}
    else{for(const s of[-.42,.42])add(new THREE.BoxGeometry(.04,.32,.04),lamT(TH.rail),dx*.46+(dz?s:0),ty+.16,dz*.46+(dx?s:0));add(new THREE.BoxGeometry(dx?.04:.92,.04,dz?.04:.92),lamT(TH.rail),dx*.46,ty+.31,dz*.46)}}
  if(!t.bldSkin&&t.h>=1&&TH===THEMES.container&&hsh(t.x,t.z,9)%5===0){for(const[dx,dz]of D4){const n=tileAt(t.x+dx,t.z+dz);if(n&&n.h<t.h){const d=add(new THREE.PlaneGeometry(.8,.5),lamT('#ffffff','graf',{transparent:true,depthWrite:false}),dx*.495,ty-.35,dz*.495);d.rotation.y=Math.atan2(dx,dz);break}}}
  if(t.exit){const c=add(new THREE.BoxGeometry(.5,.02,.12),new THREE.MeshBasicMaterial({color:0xeafff0}),0,ty+.01,0)}
  if(t.zone){const c=add(new THREE.BoxGeometry(.9,.012,.9),lamT('#f2d47a',null,{transparent:true,opacity:.35}),0,ty+.006,0)}
  shadowy(m,false);setBase(m);envTileDetail(t,m,ty);tileGroup.add(m);t.mesh=m}

function objMesh(t){return inTheme(t,()=>objMesh_(t))}
function objMesh_(t){const p=W(t.x,t.z),y=topY(t),g=new THREE.Group();g.position.set(p.x,y,p.z);const theme=TH===THEMES.founders?'f':TH===THEMES.industrial?'i':'c';
  const box=(w,h,d,mat,yy,x=0,z=0)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);m.position.set(x,yy,z);g.add(m);return m};
  if((t.obj==='crate'||t.obj==='wall'||t.obj==='sheet')&&!(t.bld&&typeof bldProp==='function'&&bldProp(t,g)))envCover(t,g,theme);
  if(t.obj==='gate'){box(.98,1.6,.5,lamT('#3a3f45','side'),.8);box(1,.12,.52,lamT('#ffffff','hazard'),1.45);box(1,.12,.52,lamT('#ffffff','hazard'),.15);for(const x of[-.3,0,.3])box(.06,1.3,.52,lamT('#5a6066'),.8,x,0)}
  if(t.obj==='door'){box(.98,1.5,.5,lamT(pickC(CONT_COLS,t,11),'corr'),.75);box(.5,1.1,.04,lamT('#2a2d31'),.6,0,.27);const lt=new THREE.Mesh(new THREE.BoxGeometry(.12,.08,.04),new THREE.MeshBasicMaterial({color:0x38e0ff}));lt.position.set(.18,.85,.29);g.add(lt)}
  if(t.obj==='scaffold'){for(const x of[-.4,.4])for(const z of[-.4,.4]){const pp=new THREE.Mesh(new THREE.CylinderGeometry(.03,.03,.9,6),lamT('#c9a046'));pp.position.set(x,.45,z);g.add(pp)}box(.9,.05,.9,lamT('#b98e5c','wood'),.5);box(.9,.05,.2,lamT('#e0a020'),.02,0,.4)}
  if(t.obj==='pillar'&&!(t.bld&&typeof bldPillar==='function'&&bldPillar(t,g))){
    if(theme==='c'){box(.92,.72,.92,lamT(pickC(CONT_COLS,t,6),'corr'),.36);box(.92,.72,.92,lamT(pickC(CONT_COLS,t,7),'corr'),1.1).rotation.y=Math.PI/2;
      const pole=new THREE.Mesh(new THREE.CylinderGeometry(.03,.03,.9,6),lamT('#d8d8d8'));pole.position.set(.3,1.9,.3);g.add(pole);const tb=new THREE.Group();tb.position.set(.3,2.35,.38);for(let i=0;i<3;i++){const b=new THREE.Mesh(new THREE.BoxGeometry(.05,.42,.02),lamT('#f0f0f0'));b.position.y=.2;const a=new THREE.Group();a.rotation.z=i*Math.PI*2/3;a.add(b);tb.add(a)}g.add(tb);ANIM.push(dt=>tb.rotation.z+=dt*3)}
    else if(theme==='f'){const c=new THREE.Mesh(new THREE.CylinderGeometry(.36,.42,1.3,20),lamT('#f4f6f7','white'));c.position.y=.65;g.add(c);const top=new THREE.Mesh(new THREE.SphereGeometry(.4,20,10,0,Math.PI*2,0,Math.PI/2),lamT('#bfe6ff'));top.position.y=1.3;g.add(top);const band=new THREE.Mesh(new THREE.CylinderGeometry(.385,.385,.06,20),lamT('#38b6e8'));band.position.y=1.05;g.add(band)}
    else{const tk=new THREE.Mesh(new THREE.CylinderGeometry(.4,.4,1.3,18),lamT('#4fd18a',null,{transparent:true,opacity:.82,emissive:'#1a5a35'}));tk.position.y=.7;g.add(tk);for(const yy of[.08,.7,1.32]){const r=new THREE.Mesh(new THREE.CylinderGeometry(.43,.43,.08,18),lamT('#5f6569'));r.position.y=yy;g.add(r)}
      for(let i=0;i<5;i++){const b=new THREE.Mesh(new THREE.SphereGeometry(.04,6,4),new THREE.MeshBasicMaterial({color:0xc8ffd8}));b.position.set((Math.random()-.5)*.4,.2,(Math.random()-.5)*.4);g.add(b);const sp=.3+Math.random()*.4,ph=Math.random();ANIM.push((dt,tt)=>b.position.y=.2+((tt*sp+ph)%1)*1)}}}
  if(t.obj==='term'){const kind=t.kind;
    if(kind==='repair'){const c=new THREE.Mesh(new THREE.CylinderGeometry(.32,.38,.75,14),lamT('#7d858a','conc'));c.position.y=.37;g.add(c);box(.9,.14,.22,lamT('#e2b21f'),.5);const w=new THREE.Mesh(new THREE.TorusGeometry(.22,.04,6,14),lamT('#c8321f'));w.position.set(0,.6,.36);g.add(w);
      t.lamp=new THREE.Mesh(new THREE.SphereGeometry(.09,10,8),new THREE.MeshBasicMaterial({color:0xff5a2a}));t.lamp.position.y=.85;g.add(t.lamp)}
    else if(kind==='plant'){box(.62,1.15,.62,lamT('#2c3a46','conc'),.57);box(.66,.08,.66,lamT('#38b6e8'),.95);const a=new THREE.Mesh(new THREE.CylinderGeometry(.03,.03,.7,6),lamT('#9aa4ad'));a.position.y=1.5;g.add(a);const d=new THREE.Mesh(new THREE.SphereGeometry(.2,12,6,0,Math.PI*2,0,Math.PI/2),lamT('#e9eef1'));d.rotation.x=-Math.PI/2.4;d.position.set(0,1.35,.15);g.add(d);
      t.lamp=new THREE.Mesh(new THREE.SphereGeometry(.08,10,8),new THREE.MeshBasicMaterial({color:0x5fc8ff}));t.lamp.position.y=1.88;g.add(t.lamp)}
    else{box(.66,.62,.48,lamT(theme==='f'?'#f2f4f5':'#3a4046',theme==='f'?'white':'conc'),.31);box(.68,.04,.5,lamT('#38b6e8'),.6);t.lamp=new THREE.Mesh(new THREE.BoxGeometry(.52,.04,.36),new THREE.MeshBasicMaterial({color:0x38e0ff}));t.lamp.position.set(0,.68,.04);t.lamp.rotation.x=-.5;g.add(t.lamp)}}
  g.traverse(o=>o.userData.tile=t);shadowy(g);setBase(g);tileGroup.add(g);t.objMesh=g}
function passMesh(t){return inTheme(t,()=>passMesh_(t))}
function passMesh_(t){const p=W(t.x,t.z),g=new THREE.Group();g.position.set(p.x,topY(t),p.z);const bl=(dx,dz)=>{const n=tileAt(t.x+dx,t.z+dz);return !n||!!n.obj||n.type==='water'};
  const alongZ=bl(1,0)||bl(-1,0);g.rotation.y=alongZ?0:Math.PI/2;const box=(w,h,d,c,x,y,z,tx)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),lamT(c,tx));m.position.set(x,y,z);g.add(m);return m};
  if(t.pass==='light'){box(.98,.42,.7,TH===THEMES.container?pickC(CONT_COLS,t,8):'#6e7376',TH===THEMES.container?'corr':'conc',0,.72,0);for(const sx of[-.45,.45])box(.08,.5,.7,'#3a3d40',null,sx,.25,0);
    for(let i=0;i<3;i++){const pp=new THREE.Mesh(new THREE.CylinderGeometry(.05,.05,.98,8),lamT('#8a9096'));pp.rotation.z=Math.PI/2;pp.position.set(0,.47+i*.0,-.25+i*.25);g.add(pp)}
    box(.6,.012,.12,'#38e0ff',null,0,.012,.3);box(.6,.012,.12,'#38e0ff',null,0,.012,-.3)}
  else{for(const sx of[-.42,.42])box(.14,1.5,.98,pickC(CONT_COLS,t,sx>0?9:10),'corr',sx,.75,0);box(.5,.012,.12,'#e0a020',null,0,.012,.3);box(.5,.012,.12,'#e0a020',null,0,.012,-.3)}
  g.traverse(o=>o.userData.tile=t);shadowy(g);setBase(g);tileGroup.add(g);t.passMesh=g}
function mgSpot(t){const p=W(t.x,t.z),r=new THREE.Mesh(new THREE.RingGeometry(.28,.4,24),new THREE.MeshBasicMaterial({color:0xe0a020,transparent:true,opacity:.7,side:THREE.DoubleSide}));r.rotation.x=-Math.PI/2;r.position.set(p.x,topY(t)+.02,p.z);r.userData.tile=t;tileGroup.add(r);t.mgMesh=r}
function botModel(){const g=new THREE.Group(),Y='#e2b21f',D='#2b2e32';const add=(geo,c,x,y,z)=>{const m=new THREE.Mesh(geo,toon(c));m.position.set(x,y,z);g.add(m);return m};
  for(const sx of[-.28,.28])add(new THREE.BoxGeometry(.16,.2,.7),D,sx,.1,0);add(new THREE.BoxGeometry(.5,.32,.6),Y,0,.34,0);add(new THREE.BoxGeometry(.52,.06,.62),'#1d1d1d',0,.52,0);
  const head=add(new THREE.BoxGeometry(.28,.18,.24),'#4a4f55',0,.66,.12);add(new THREE.BoxGeometry(.2,.06,.02),'#38e0ff',0,.68,.25);add(new THREE.CylinderGeometry(.012,.012,.4,5),D,.18,.75,-.15);
  const tip=new THREE.Mesh(new THREE.SphereGeometry(.035,8,6),new THREE.MeshBasicMaterial({color:0xff5a2a}));tip.position.set(.18,.96,-.15);g.add(tip);g.userData.tip=tip;addOutlines(g,.015);return g}
function cpMesh(t){const p=W(t.x,t.z),g=new THREE.Group();g.position.set(p.x,topY(t),p.z);
  const base=new THREE.Mesh(new THREE.CylinderGeometry(.42,.46,.07,24),lamT(t.cp==='health'?'#2c9d68':'#d9a520'));base.position.y=.035;g.add(base);
  const icon=new THREE.Mesh(t.cp==='health'?new THREE.BoxGeometry(.3,.02,.09):new THREE.BoxGeometry(.2,.02,.2),new THREE.MeshBasicMaterial({color:0xffffff}));icon.position.y=.08;g.add(icon);if(t.cp==='health'){const i2=icon.clone();i2.rotation.y=Math.PI/2;g.add(i2)}
  const pole=new THREE.Mesh(new THREE.CylinderGeometry(.025,.025,1.2,6),lamT('#d8d8d8'));pole.position.set(.32,.6,-.32);g.add(pole);
  t.flag=new THREE.Mesh(new THREE.BoxGeometry(.36,.22,.02),new THREE.MeshBasicMaterial({color:0x999999}));t.flag.position.set(.5,1.06,-.32);g.add(t.flag);const fl=t.flag,ph=t.x+t.z;ANIM.push((dt,tt)=>fl.rotation.y=Math.sin(tt*3+ph)*.25);
  g.traverse(o=>o.userData.tile=t);shadowy(g);setBase(g);tileGroup.add(g);t.cpMesh=g}
function setOwner(t,team){t.owner=team;t.flag.material.color.set(team==='p'?FACTIONS[CUR.faction].accent:team==='e'?FACTIONS[ENEMY_OF[CUR.faction]].accent:'#999999')}

/* ---------- world dressing ---------- */
function addAt(o,x,y,z,ry=0){o.position.set(x,y,z);o.rotation.y=ry;scene.add(o);return o}
function containerProp(cols,R,n=1+Math.floor(R()*3)){const g=new THREE.Group();for(let i=0;i<n;i++){const b=new THREE.Mesh(new THREE.BoxGeometry(2,.9,.9),sm(cols[Math.floor(R()*cols.length)],'corr'));b.position.set((R()-.5)*.3,.45+i*.9,(R()-.5)*.3);b.rotation.y=(R()<.3?Math.PI/2:0)+(R()-.5)*.1;g.add(b)}return g}
function boatProp(R){const g=new THREE.Group(),hc=['#e9eef1','#a4462c','#2f6e8a','#d8d2c0'][Math.floor(R()*4)];const h=new THREE.Mesh(new THREE.CylinderGeometry(.55,.4,2.6,4,1),sm(hc));h.rotation.set(Math.PI/2,Math.PI/4,0);h.scale.set(1,1,.45);h.position.y=.05;g.add(h);
  const c=new THREE.Mesh(new THREE.BoxGeometry(.7,.5,.6),sm('#f4f4f4'));c.position.set(-.3,.45,0);g.add(c);if(R()<.6){const k=containerProp(CONT_COLS,R,1);k.scale.setScalar(.45);k.position.set(.5,.2,0);g.add(k)}
  if(R()<.5){const tp=new THREE.Mesh(new THREE.PlaneGeometry(1.1,.9),sm(['#2f6eb8','#c8321f','#e0a020'][Math.floor(R()*3)],null,{side:THREE.DoubleSide}));tp.rotation.x=-Math.PI/2+.3;tp.position.set(.3,.95,0);g.add(tp)}
  const ph=R()*6;ANIM.push((dt,tt)=>{g.position.y=-.28+Math.sin(tt*1.2+ph)*.05;g.rotation.z=Math.sin(tt*.9+ph)*.04});return g}
function turbineProp(R,white){const g=new THREE.Group(),col=white?'#f4f6f7':'#c9c3b8';const p=new THREE.Mesh(new THREE.CylinderGeometry(.06,.12,4,8),sm(col));p.position.y=2;g.add(p);
  const hub=new THREE.Group();hub.position.set(0,4.05,.15);for(let i=0;i<3;i++){const a=new THREE.Group();a.rotation.z=i*Math.PI*2/3;const b=new THREE.Mesh(new THREE.BoxGeometry(.14,1.5,.03),sm(white?'#ffffff':['#e9e2d0','#c8321f','#2f6e8a'][i%3]));b.position.y=.75;a.add(b);hub.add(a)}g.add(hub);
  const sp=1+R()*1.5;ANIM.push(dt=>hub.rotation.z+=dt*sp);return g}
function towerProp(R,h,r){const g=new THREE.Group();const body=new THREE.Mesh(new THREE.CylinderGeometry(r*.72,r,h,28),sm('#f2f5f7'));body.position.y=h/2;g.add(body);
  for(let y=h*.15;y<h;y+=h*.14){const gl=new THREE.Mesh(new THREE.CylinderGeometry(r*(1-.28*y/h)+.05,r*(1-.28*y/h)+.05,h*.035,28),sm('#8fcbea'));gl.position.y=y;g.add(gl)}
  for(const y of[h*.42,h*.7]){const gd=new THREE.Mesh(new THREE.TorusGeometry(r*(1-.28*y/h)+.15,.18,6,28),sm('#5aa35a'));gd.rotation.x=Math.PI/2;gd.position.y=y;g.add(gd)}
  const top=new THREE.Mesh(new THREE.SphereGeometry(r*.72,28,12,0,Math.PI*2,0,Math.PI/2),sm('#bfe6ff'));top.position.y=h;g.add(top);return g}
function craneProp(){const g=new THREE.Group(),y='#e2b21f';const c=new THREE.Mesh(new THREE.BoxGeometry(.4,7,.4),sm(y));c.position.y=3.5;g.add(c);const b=new THREE.Mesh(new THREE.BoxGeometry(6,.3,.3),sm(y));b.position.set(1.6,7,0);g.add(b);const cab=new THREE.Mesh(new THREE.BoxGeometry(.8,.6,.6),sm('#3a3d40'));cab.position.set(0,6.6,0);g.add(cab);
  const cb=new THREE.Mesh(new THREE.CylinderGeometry(.02,.02,3,4),sm('#222'));cb.position.set(4,5.5,0);g.add(cb);const ld=new THREE.Mesh(new THREE.BoxGeometry(1.4,.6,.6),sm('#2f6e8a','corr'));ld.position.set(4,3.8,0);g.add(ld);return g}
function tankProp(R){const g=new THREE.Group();const t=new THREE.Mesh(new THREE.CylinderGeometry(.8,.8,3,18),sm('#4fd18a',null,{transparent:true,opacity:.85,emissive:'#1a5a35'}));t.position.y=1.5;g.add(t);for(const y of[.1,1.5,2.95]){const r=new THREE.Mesh(new THREE.CylinderGeometry(.85,.85,.15,18),sm('#5f6569'));r.position.y=y;g.add(r)}return g}
function dressWorld(theme){const R=rng(M.id.charCodeAt(1)*131+7),half=N/2;
  const ring=(lo,hi)=>{const pl=lo-half,ph=hi-half;for(let k=0;k<200;k++){const x=(R()*2-1)*(NX/2+ph),z=(R()*2-1)*(NZ/2+ph);if(Math.abs(x)>=NX/2+pl||Math.abs(z)>=NZ/2+pl)return[x,z]}return[NX/2+ph,NZ/2+ph]};
  const lo=!HI(),near=(theme==='founders'?14:20)>>(lo?1:0);
  for(let i=0;i<near;i++){const[x,z]=ring(half+2.5,half+8),r=R();
    if(theme==='container'){if(r<.5)addAt(containerProp(CONT_COLS,R,1+Math.floor(R()*2)),x,-.3,z,R()*Math.PI);else addAt(boatProp(R),x,-.28,z,R()*Math.PI*2)}
    else if(theme==='industrial'){if(r<.35){const tk=addAt(tankProp(R),x,-.3,z);tk.scale.setScalar(.6)}else if(r<.75)addAt(containerProp(CONT_COLS,R,1),x,-.3,z,R()*6);else addAt(boatProp(R),x,-.28,z,R()*6)}
    else{addAt(boatProp(R),x,-.28,z,R()*6)}}
  for(let i=0;i<8;i++){const[x,z]=ring(half+11,half+20),r=R();
    if(theme==='container')addAt(r<.6?turbineProp(R,false):containerProp(CONT_COLS,R,3),x,-.3,z,R()*6);
    else if(theme==='industrial')addAt(r<.4?craneProp():r<.7?tankProp(R):turbineProp(R,false),x,-.3,z,R()*6);
    else addAt(r<.5?towerProp(R,5+R()*7,1.2+R()*.8):turbineProp(R,true),x,-.3,z,R()*6)}
  // pontoons under near props
  // far Ark skyline: Founders' district on one side, container sprawl on the other
  if(lo)return;// Low graphics: no distant city detail
  const ft=towerProp(R,26,3.4);addAt(ft,-38,-.3,-30);const ft2=towerProp(R,17,2.6);addAt(ft2,-26,-.3,-44);const ft3=towerProp(R,13,2.2);addAt(ft3,-48,-.3,-16);
  for(let i=0;i<10;i++){const a=-2.6+R()*1.6,r=40+R()*20;addAt(towerProp(R,6+R()*12,1.4+R()*1.6),Math.cos(a)*r,-.3,Math.sin(a)*r)}
  const hull=new THREE.Mesh(new THREE.SphereGeometry(30,40,12,0,Math.PI*2,0,Math.PI/2),sm('#e6ecef'));hull.scale.set(1.4,.08,1);addAt(hull,-40,-.6,-36);
  const cc=CONT_COLS,inst={};for(const c of cc){inst[c]=new THREE.InstancedMesh(new THREE.BoxGeometry(2,.9,.9),sm(c,'corr'),70);inst[c].count=0;scene.add(inst[c])}
  const mm=new THREE.Matrix4(),q=new THREE.Quaternion(),sc=new THREE.Vector3(1,1,1),ps=new THREE.Vector3();
  for(let i=0;i<(lo?150:420);i++){const a=.2+R()*2.6,r=34+R()*30,x=Math.cos(a)*r,z=Math.sin(a)*r,stack=Math.floor(R()*4*(1-(r-34)/40))+1;for(let s=0;s<stack;s++){const c=cc[Math.floor(R()*cc.length)],im=inst[c];if(im.count>=70)continue;q.setFromAxisAngle(new THREE.Vector3(0,1,0),R()<.5?0:Math.PI/2);ps.set(x+(R()-.5)*.4,.15+s*.9,z+(R()-.5)*.4);mm.compose(ps,q,sc);im.setMatrixAt(im.count++,mm)}}
  for(const c of cc)inst[c].instanceMatrix.needsUpdate=true;
  for(let i=0;i<(lo?6:14);i++){const a=.2+R()*2.6,r=36+R()*26;addAt(turbineProp(R,false),Math.cos(a)*r,-.3,Math.sin(a)*r,R()*6).scale.setScalar(1.4)}
  for(let i=0;i<9;i++){const a=R()*Math.PI*2,r=24+R()*30;addAt(boatProp(R),Math.cos(a)*r,-.28,Math.sin(a)*r,R()*6)}
  for(let i=0;i<(lo?3:8);i++){const cl=new THREE.Group();for(let j=0;j<4;j++){const s=new THREE.Mesh(new THREE.IcosahedronGeometry(2+R()*2,1),sm('#ffffff',null,{emissive:'#bcd8e8'}));s.position.set(j*2.4-3,(R()-.5),(R()-.5)*2);s.scale.y=.45;cl.add(s)}const a=R()*Math.PI*2,r=45+R()*25;addAt(cl,Math.cos(a)*r,22+R()*10,Math.sin(a)*r);const sp=.15+R()*.2;ANIM.push(dt=>{cl.position.x+=dt*sp;if(cl.position.x>80)cl.position.x=-80})}}
function buildScene(info){
  makeTextures();ANIM=[];const theme=THEME_OF[M.id]||'container';TH=THEMES[theme];document.body.dataset.theme=theme;
  applyTime();renderer.setPixelRatio(HI()?Math.min(2,devicePixelRatio||1):1);renderer.shadowMap.enabled=HI();
  scene=new THREE.Scene();scene.fog=new THREE.Fog(TM.fog,40,125);
  scene.add(new THREE.HemisphereLight(...TM.hemi));
  const sun=new THREE.DirectionalLight(TM.sun[0],TM.sun[1]);sun.position.set(...TM.sun[2]);sun.castShadow=HI();sun.shadow.mapSize.set(2048,2048);const sc=sun.shadow.camera;sc.left=-N*.8;sc.right=N*.8;sc.top=N*.8;sc.bottom=-N*.8;sc.near=1;sc.far=50;sun.shadow.bias=-.0008;scene.add(sun);scene.add(sun.target);
  const fill=new THREE.DirectionalLight(TM.fill[0],TM.fill[1]);fill.position.set(-8,6,-6);scene.add(fill);
  const seaGeo=new THREE.PlaneGeometry(90,90,64,64);seaGeo.rotateX(-Math.PI/2);const seaMat=new THREE.MeshPhongMaterial({color:TM.sea,specular:TM.lamps?0x1c2a3a:0x6fa8bd,shininess:45,flatShading:true});
  SEA=new THREE.Mesh(seaGeo,seaMat);SEA.position.y=-.34;SEA.receiveShadow=true;scene.add(SEA);SEA.userData.base=Float32Array.from(seaGeo.attributes.position.array);
  const far=new THREE.Mesh(new THREE.PlaneGeometry(600,600),new THREE.MeshPhongMaterial({color:TM.far,specular:0x335566,shininess:20}));far.rotation.x=-Math.PI/2;far.position.y=-.42;scene.add(far);
  const deck=new THREE.Mesh(new THREE.BoxGeometry(NX+.6,.5,NZ+.6),lamT('#4a4440','side'));deck.position.y=-.62;deck.receiveShadow=true;scene.add(deck);
  tileGroup=new THREE.Group();scene.add(tileGroup);
  for(const row of G)for(const t of row){if(t.type==='water'||t.type==='gap')continue;tileMesh(t);if(t.obj&&t.obj!=='rail'&&t.obj!=='pt')objMesh(t);if(t.cp)cpMesh(t);if(t.pass)passMesh(t);if(t.mg)mgSpot(t)}
  dressWorld(theme);worldBuild(theme);if(typeof bldBuildAll==='function')bldBuildAll();{const rb=document.getElementById('roofBtn');if(rb){rb.hidden=!BLD.some(b=>b.roof);rb.setAttribute('aria-pressed',String(!!window.ROOFS_LIFTED))}}mechBuild();mechModels();addLamps(theme);addBanners(theme);addBirds();PARTS=[];FXL=new THREE.PointLight(0xffb060,0,7,1.5);FXL.position.set(0,-5,0);scene.add(FXL);
  if(info.item){const g=new THREE.Mesh(new THREE.CylinderGeometry(.12,.12,.36,12),new THREE.MeshBasicMaterial({color:0x7dffd0}));const p=W(info.item.x,info.item.z);g.position.set(p.x,topY(info.item)+.25,p.z);scene.add(g);S.itemMesh=g}
  selRing=new THREE.Mesh(new THREE.RingGeometry(.4,.5,32),new THREE.MeshBasicMaterial({color:0xffe2a0,side:THREE.DoubleSide,transparent:true,opacity:.9}));selRing.rotation.x=-Math.PI/2;selRing.visible=false;scene.add(selRing);
  hl=new THREE.Group();scene.add(hl)}
function animateWorld(dt,t){for(const f of ANIM)f(dt,t);updateParts(dt);if(SEA&&HI()){const a=SEA.geometry.attributes.position,b=SEA.userData.base;for(let i=0;i<a.count;i++){const x=b[i*3],z=b[i*3+2];a.array[i*3+1]=Math.sin(x*.45+t*1.1)*.07+Math.cos(z*.38+t*.8)*.06}a.needsUpdate=true}}

/* ---------- atmosphere: time of day ---------- */
const HI=()=>SAVE.settings.gfx!=='low';
const TIMES={
  day:{label:'Midday',sky:'linear-gradient(#2f86cf,#7fbbe2 45%,#cfe5ef 80%)',fog:0xcfe5ef,hemi:[0xd6ecff,0x5e6a78,.7],sun:[0xffe6c4,.95,[7,14,5]],fill:[0x8fc4ff,.3],sea:0x165a75,far:0x1a6582},
  morning:{label:'Morning',sky:'linear-gradient(#4a8fc9,#a9cfe6 50%,#f3dcc0 88%)',fog:0xeedfcb,hemi:[0xf6e6d6,0x5a6676,.7],sun:[0xffd8a8,.95,[11,9,-3]],fill:[0x98c4ff,.28],sea:0x1d6280,far:0x2a6a86},
  golden:{label:'Golden hour',sky:'linear-gradient(#3a6aa8,#e3a56a 62%,#ffcf88 88%)',fog:0xf0c08a,hemi:[0xffd8a8,0x6a4a3a,.62],sun:[0xffb870,.98,[-11,6,8]],fill:[0x8fb0ff,.2],sea:0x2a4f6a,far:0x3a5a70},
  overcast:{label:'Overcast',sky:'linear-gradient(#7d8c9a,#aeb9c3 55%,#d2d9de 88%)',fog:0xc5cdd3,hemi:[0xe6ebf0,0x6a6a6a,.86],sun:[0xffffff,.42,[4,14,4]],fill:[0xffffff,.18],sea:0x2e5868,far:0x3a6070},
  dusk:{label:'Dusk',sky:'linear-gradient(#1c2340,#5a3a5e 50%,#e08a5a 88%)',fog:0x8a6a7a,hemi:[0xb0a0d0,0x3a2a2a,.58],sun:[0xff9a6a,.6,[-12,5,6]],fill:[0x8090ff,.22],sea:0x1a2f48,far:0x223650,lamps:true},
  night:{label:'Night',sky:'linear-gradient(#070b1a,#16203a 60%,#2c3c5c 92%)',fog:0x1e2840,hemi:[0x7080c0,0x20202a,.58],sun:[0xb8c8ff,.45,[6,12,-6]],fill:[0x6070ff,.2],sea:0x0f2034,far:0x14263a,lamps:true}};
const TIME_OF={x4:'overcast',x4d:'dusk',x5:'day',x5d:'night',x1:'morning',x1d:'golden',x2:'night',x2d:'dusk',x3:'overcast',x3d:'night',c1:'golden',r1:'morning',r2:'day',r3:'overcast',r4:'golden',s1:'overcast',s2:'day',s3:'night',s4:'dusk'};
const THEME_LABEL={container:'Container City',founders:'Founders’ district',industrial:'Industrial decks'};
let TM=TIMES.day,FXL=null;
function applyTime(){TM=TIMES[TIME_OF[M.id]]||TIMES.day;$('#stage').style.background=TM.sky}

/* ---------- lamps, banners, birds ---------- */
function bannerTex(f){return cvTex((g,s)=>{g.fillStyle=f==='resistance'?'#c9581c':'#2a7fbd';g.fillRect(0,0,s,s);g.fillStyle='rgba(0,0,0,.18)';g.fillRect(0,0,s,10);g.fillRect(0,s-10,s,10);g.fillStyle='#ffffff';
  if(f==='resistance'){g.beginPath();g.moveTo(s/2,22);g.bezierCurveTo(s/2+30,62,s/2+26,102,s/2,102);g.bezierCurveTo(s/2-26,102,s/2-30,62,s/2,22);g.fill();g.fillStyle='#c9581c';g.beginPath();g.arc(s/2,78,11,0,7);g.fill()}
  else{g.beginPath();g.moveTo(s/2-30,26);g.lineTo(s/2+30,26);g.lineTo(s/2+30,62);g.quadraticCurveTo(s/2+30,92,s/2,104);g.quadraticCurveTo(s/2-30,92,s/2-30,62);g.closePath();g.fill();g.fillStyle='#2a7fbd';g.beginPath();g.moveTo(s/2-16,54);g.lineTo(s/2,70);g.lineTo(s/2+16,54);g.lineTo(s/2+16,64);g.lineTo(s/2,80);g.lineTo(s/2-16,64);g.fill()}})}
function addLamps(theme){const lit=!!TM.lamps,hx=NX/2+.15,hz=NZ/2+.15,h=hz,R=rng(5),posts=[];
  for(let i=1;i<NX;i+=3)for(const[x,z]of[[i-(NX-1)/2,-hz],[i-(NX-1)/2,hz]])posts.push([x,z]);for(let i=1;i<NZ;i+=3)for(const[x,z]of[[-hx,i-(NZ-1)/2],[hx,i-(NZ-1)/2]])posts.push([x,z]);
  const pole=sm(theme==='founders'?'#f2f4f5':'#4a4f54'),bulbOn=new THREE.MeshBasicMaterial({color:0xffd690}),bulbOff=sm('#c9c9c0'),halo=new THREE.MeshBasicMaterial({color:0xffc070,transparent:true,opacity:.22,depthWrite:false});
  for(const[x,z]of posts){if(R()<.35)continue;const g=new THREE.Group();const p=new THREE.Mesh(new THREE.CylinderGeometry(.035,.05,1.7,6),pole);p.position.y=.85;g.add(p);
    const arm=new THREE.Mesh(new THREE.BoxGeometry(.32,.04,.04),pole);arm.position.set(.14,1.68,0);g.add(arm);const b=new THREE.Mesh(new THREE.SphereGeometry(.08,10,8),lit?bulbOn:bulbOff);b.position.set(.28,1.6,0);g.add(b);
    if(lit){const hh=new THREE.Mesh(new THREE.SphereGeometry(.3,10,8),halo);hh.position.copy(b.position);g.add(hh)}addAt(g,x,-.37,z,Math.atan2(-x,-z)-Math.PI/2)}
  if(theme==='container'){const cols=[0xffd27a,0xff7a7a,0x7ad8ff,0x9aff8a],mats=cols.map(c=>lit?new THREE.MeshBasicMaterial({color:c}):sm('#d8d4c8'));
    for(const side of[-1,1]){for(let k=0;k<NX-1;k+=2){const x0=k-(NX-1)/2,x1=x0+2,y0=1.9;for(let j=0;j<=8;j++){const t=j/8,x=x0+(x1-x0)*t,y=y0-Math.sin(t*Math.PI)*.35;const b=new THREE.Mesh(new THREE.SphereGeometry(.045,6,4),mats[(j+k)%4]);b.position.set(x,y,side*(h+.05));scene.add(b)}}}}
  if(lit&&HI()){const n=3;for(let i=0;i<n;i++){const l=new THREE.PointLight(0xffc880,.7,9,1.6);l.position.set(0,2.6,(i-(n-1)/2)*NZ/3);scene.add(l)}}}
function addBanners(theme){const fs=theme==='container'?['resistance','resistance']:theme==='founders'?['security','security']:['resistance','security'];const h=N/2+.2,hx=NX/2+.2,hz=NZ/2+.2;
  [[-hx,-hz],[hx,hz]].forEach(([x,z],i)=>{const f=fs[i],g=new THREE.Group();const p=new THREE.Mesh(new THREE.CylinderGeometry(.04,.05,3,6),sm('#d8d8d8'));p.position.y=1.5;g.add(p);
    const cl=new THREE.Mesh(new THREE.PlaneGeometry(.9,1.3,6,1),new THREE.MeshLambertMaterial({map:bannerTex(f),side:THREE.DoubleSide}));cl.position.set(.47,2.3,0);g.add(cl);
    const base=Float32Array.from(cl.geometry.attributes.position.array);ANIM.push((dt,t)=>{const a=cl.geometry.attributes.position;for(let k=0;k<a.count;k++){const bx=base[k*3];a.array[k*3+2]=Math.sin(t*3+bx*4)*.06*(bx+.45)}a.needsUpdate=true});
    addAt(g,x,-.37,z,i?Math.PI*.75:-Math.PI/4)})}
function addBirds(){const n=HI()?6:2,mat=new THREE.MeshBasicMaterial({color:0xf4f4f4,side:THREE.DoubleSide});
  for(let i=0;i<n;i++){const b=new THREE.Group();const wl=new THREE.Group(),wr=new THREE.Group();const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute([0,0,-.08,0,0,.1,.42,0,0],3));
    const l=new THREE.Mesh(geo,mat),r=new THREE.Mesh(geo,mat);r.scale.x=-1;wl.add(l);wr.add(r);b.add(wl,wr);scene.add(b);
    const rad=6+Math.random()*7,hgt=5+Math.random()*4,sp=.25+Math.random()*.2,ph=Math.random()*6,cx=(Math.random()-.5)*6,cz=(Math.random()-.5)*6;
    ANIM.push((dt,t)=>{const a=t*sp+ph;b.position.set(cx+Math.cos(a)*rad,hgt+Math.sin(t*.7+ph)*.4,cz+Math.sin(a)*rad);b.rotation.y=-a;const f=Math.sin(t*9+ph)*.6;wl.rotation.z=f;wr.rotation.z=-f})}}

/* ---------- effects ---------- */
let PARTS=[];const partGeo=new THREE.BoxGeometry(.06,.06,.06),puffGeo=new THREE.IcosahedronGeometry(.16,0);
function burst(pos,n,col,speed,life,grav=-6,size=1,up=.5){if(!scene)return;n=HI()?n:Math.ceil(n/2);for(let i=0;i<n;i++){const m=new THREE.Mesh(partGeo,new THREE.MeshBasicMaterial({color:col,transparent:true}));m.position.copy(pos);m.scale.setScalar(size*(.6+Math.random()*.8));
  const v=new THREE.Vector3(Math.random()-.5,Math.random()*up+.15,Math.random()-.5).normalize().multiplyScalar(speed*(.4+Math.random()*.8));scene.add(m);PARTS.push({m,v,life,max:life,grav,spin:Math.random()*8})}}
function puff(pos,n,col,life=1.2){if(!scene)return;n=HI()?n:Math.ceil(n/2);for(let i=0;i<n;i++){const m=new THREE.Mesh(puffGeo,new THREE.MeshLambertMaterial({color:col,transparent:true,opacity:.7,depthWrite:false}));m.position.copy(pos).add(new THREE.Vector3((Math.random()-.5)*.4,Math.random()*.2,(Math.random()-.5)*.4));scene.add(m);
  PARTS.push({m,v:new THREE.Vector3((Math.random()-.5)*.3,.5+Math.random()*.4,(Math.random()-.5)*.3),life,max:life,grav:0,grow:1.6,puff:true})}}
function updateParts(dt){for(let i=PARTS.length-1;i>=0;i--){const p=PARTS[i];p.life-=dt;if(p.life<=0||!p.m.parent){if(p.m.parent)p.m.parent.remove(p.m);PARTS.splice(i,1);continue}
  p.v.y+=p.grav*dt;p.m.position.addScaledVector(p.v,dt);const k=p.life/p.max;p.m.material.opacity=p.puff?.7*k:Math.min(1,k*1.6);if(p.grow)p.m.scale.setScalar(1+(1-k)*p.grow);if(p.spin){p.m.rotation.x+=p.spin*dt;p.m.rotation.y+=p.spin*dt}
  if(!p.puff&&p.m.position.y<-.3){p.v.set(0,0,0);p.grav=0}}}
function flashLight(pos,col,inten,ms){if(!FXL)return;FXL.color.set(col);FXL.position.copy(pos);const t0=performance.now();const st=now=>{const k=Math.min(1,(now-t0)/ms);FXL.intensity=inten*(1-k);if(k<1)requestAnimationFrame(st)};requestAnimationFrame(st)}
function shake(a){camState.shake=Math.max(camState.shake||0,a)}
function flashUnit(u,col){if(u.rig){rigFlash(u.model,col);return}if(!u.mats)return;const c=new THREE.Color(col);for(const m of u.mats)m.emissive.copy(c);const t0=performance.now();const st=now=>{const k=Math.min(1,(now-t0)/260);for(const m of u.mats)m.emissive.copy(c).multiplyScalar(1-k);if(k<1)requestAnimationFrame(st)};requestAnimationFrame(st)}

/* ---------- menu art ---------- */
function skylineSVG(f,h=150){const R=rng(f==='security'?31:17),sec=f==='security';let s='';
  const sky=sec?['#2a6aa8','#9fcde6','#e6f2f6']:['#3a7fc4','#9fcfe8','#f3dcc0'];
  s+=`<defs><linearGradient id="sk${f}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky[0]}"/><stop offset=".6" stop-color="${sky[1]}"/><stop offset="1" stop-color="${sky[2]}"/></linearGradient></defs><rect width="400" height="${h}" fill="url(#sk${f})"/><circle cx="${sec?320:80}" cy="40" r="16" fill="#fff6dc" opacity=".9"/>`;
  for(let i=0;i<3;i++)s+=`<ellipse cx="${60+i*130+R()*30}" cy="${22+R()*20}" rx="${26+R()*16}" ry="7" fill="#fff" opacity=".75"/>`;
  const by=h-34;
  for(const[x,w,hh]of[[230,26,96],[262,20,70],[292,16,54],[208,14,48]]){s+=`<rect x="${x}" y="${by-hh}" width="${w}" height="${hh+4}" rx="${w/2}" fill="#f4f7f9"/><ellipse cx="${x+w/2}" cy="${by-hh+2}" rx="${w/2}" ry="${w/2.4}" fill="#bfe6ff"/>`;for(let y=by-hh+14;y<by;y+=12)s+=`<rect x="${x}" y="${y}" width="${w}" height="3" fill="#8fcbea"/>`;s+=`<rect x="${x-2}" y="${by-hh*.55}" width="${w+4}" height="4" rx="2" fill="#5aa35a"/>`}
  const cols=CONT_COLS;for(let i=0;i<46;i++){const x=R()*190+(R()<.2?310:0),stack=1+Math.floor(R()*3);for(let k=0;k<stack;k++)s+=`<rect x="${x.toFixed(0)}" y="${by-8-k*8}" width="${16+Math.floor(R()*8)}" height="8" fill="${cols[Math.floor(R()*cols.length)]}" stroke="rgba(0,0,0,.18)" stroke-width=".6"/>`}
  for(const x of[40,150,350]){s+=`<rect x="${x}" y="${by-60}" width="2" height="60" fill="#e4ddd0"/><g transform="translate(${x+1} ${by-60})"><path d="M0 0 L-3 -22 L3 -22 Z" fill="#f2efe6"/><path d="M0 0 L-3 -22 L3 -22 Z" fill="#f2efe6" transform="rotate(120)"/><path d="M0 0 L-3 -22 L3 -22 Z" fill="#f2efe6" transform="rotate(240)"/></g>`}
  s+=`<rect y="${by}" width="400" height="${h-by}" fill="${sec?'#1a5f7c':'#1d6280'}"/>`;for(let i=0;i<14;i++)s+=`<path d="M${R()*400} ${by+6+R()*(h-by-8)} q6 -2 12 0" stroke="#bfe3f0" stroke-width="1.2" fill="none" opacity=".55"/>`;
  for(let i=0;i<3;i++){const x=30+R()*340,y=by+8+R()*12;s+=`<path d="M${x} ${y} h26 l-4 6 h-18 Z" fill="${['#e9eef1','#a4462c','#2f6e8a'][i]}"/><rect x="${x+6}" y="${y-6}" width="9" height="6" fill="#f4f4f4"/>`}
  return `<svg class="skyline" viewBox="0 0 400 ${h}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${s}</svg>`}

/* ---------- operative models ---------- */
function rebuildModel(u){if(!u.model||u.cls==='turret'||!u.look)return;const old=u.model;u.lie.remove(old);const m=unitModel(u);u.lie.add(m);u.model=m;
  m.traverse(o=>{o.userData.unit=u;if(o.isMesh){o.castShadow=!(o.material.side===THREE.BackSide);o.receiveShadow=true}});u.mats=[];if(!u.rig)m.traverse(o=>{if(o.isMesh&&o.material.emissive&&!u.mats.includes(o.material))u.mats.push(o.material)})}

const ringGeo=new THREE.RingGeometry(.3,.38,28);
function palFor(l){const F=FACTIONS[l.faction],c1=F.pal[l.primary],c2=F.pal[l.secondary],sk=SKIN[l.skin];
  return{[C.tee]:c1,[C.teeD]:shade(c1,-22),[C.khaki]:c2,[C.khakiD]:shade(c2,-20),[C.rig]:shade(c2,-40),[C.rigD]:shade(c2,-52),[C.skin]:sk,[C.skinD]:shade(sk,-18),[C.hair]:HAIRC[l.hairCol],[C.acc]:F.accent,[C.wood]:l.faction==='security'?'#3a4048':'#7a5331'}}
function turretModel(team){const g=new THREE.Group(),col=team==='p'?FACTIONS[CUR.faction].accent:FACTIONS[ENEMY_OF[CUR.faction]].accent;
  for(let i=0;i<3;i++){const l=new THREE.Mesh(new THREE.CylinderGeometry(.03,.03,.5,6),toon('#3a3d42'));const a=i*Math.PI*2/3;l.position.set(Math.cos(a)*.14,.2,Math.sin(a)*.14);l.rotation.set(Math.sin(a)*.4,0,-Math.cos(a)*.4);g.add(l)}
  const head=new THREE.Mesh(new THREE.BoxGeometry(.3,.2,.36),toon('#4a4f54'));head.position.y=.48;g.add(head);const bar=new THREE.Mesh(new THREE.CylinderGeometry(.035,.035,.42,8),toon('#26282c'));bar.rotation.x=Math.PI/2;bar.position.set(0,.5,.32);g.add(bar);
  const st=new THREE.Mesh(new THREE.BoxGeometry(.31,.05,.37),toon(col));st.position.y=.6;g.add(st);addOutlines(g,.015);return g}
// Animated soldier (src/units.js); a plain capsule soldier if the models couldn't load.
function disguiseLook(u){const f=typeof civFaction==='function'?civFaction():ENEMY_OF[CUR.faction],sec=f==='security',L=u.look;
  return LOOK({faction:f,sex:L.sex,body:L.body==='heavy'?'medium':L.body,cls:'soldier',weapon:'rifle',skin:L.skin,face:L.face,facial:L.facial,hair:L.hair,hairCol:L.hairCol,expr:L.expr,
    headgear:sec?'cap':'beanie',facegear:'none',armour:'none',top:sec?'jacket':'hoodie',legs:sec?'cargo':'jeans',gloves:'none',primary:sec?2:1,secondary:sec?5:3,mark:'none'})}
function unitModel(u){u.rig=null;u.anim=null;u.disgShown=u.disg>0;const look=u.disg>0&&u.op?disguiseLook(u):u.look;const kc=u.disgShown?'civ':u.cls,m=buildRigged({...look,cls:kc},u.wkey,kc,{outline:HI()});if(m){u.rig=m.userData.rig;if(u.disgShown&&u.rig.gun)u.rig.gun.visible=false;return m}return capsuleSoldier({...u.look,cls:u.cls},HI())}
function makeUnitMesh(u){
  let model;if(u.cls==='bot')model=botModel();else if(u.cls==='turret')model=turretModel(u.team);else model=unitModel(u);u.model=model;if(u.cls==='bot')u.rig=null
  const lie=new THREE.Group();lie.add(model);const g=new THREE.Group();g.add(lie);
  // No faction rings under units (the selected operative has selRing, shootable enemies get a red ring in refresh). The ring object
  // is kept detached so code that toggles it stays harmless.
  const ring=new THREE.Mesh(ringGeo,new THREE.MeshBasicMaterial({color:0xffffff,side:THREE.DoubleSide}));ring.visible=false;
  if(u.cls==='leader'||u.leader){const crown=new THREE.Mesh(new THREE.OctahedronGeometry(.08),new THREE.MeshBasicMaterial({color:0xffd23a}));crown.position.y=1.3;g.add(crown)}
  g.traverse(o=>o.userData.unit=u);shadowy(g);u.mats=[];if(!u.rig)g.traverse(o=>{if(o.isMesh&&o.material&&o.material.emissive&&!u.mats.includes(o.material))u.mats.push(o.material)});u.ph=Math.random()*6;ring.castShadow=false;scene.add(g);u.group=g;u.lie=lie;u.ringMesh=ring;place(u);g.rotation.y=u.team==='p'?Math.PI:0;
  if(u.team==='e'){const gh=document.createElement('div');gh.className='lkp';gh.textContent='?';gh.style.display='none';$('#hud').appendChild(gh);u.gh=gh}
  const el=document.createElement('div');el.className='ub '+u.team;el.innerHTML=`<span></span><i><b></b></i>`;$('#hud').appendChild(el);u.el=el;updBar(u)}
function place(u){const t=G[u.z][u.x],p=W(u.x,u.z);u.group.position.set(p.x,topY(t),p.z)}
function updBar(u){const tags=[];if(u.ow)tags.push('OW');if(u.hunk)tags.push('Hunkered');if(u.disg>0)tags.push('Disguised');if(u.stun>0)tags.push('Stunned');if(u.shield>0)tags.push('+'+u.shield);if(u.carry)tags.push('Cartridge');if(u.down&&u.op)tags.push(u.redeploy?'Redeploying':'Back in '+Math.max(1,3-(u.downTurns||0)));
  u.el.querySelector('span').textContent=(u.cls==='bot'&&u.down?'Bot (disabled)':(u.short||u.name))+(tags.length?' · '+tags.join(' '):'');u.el.querySelector('b').style.width=Math.max(0,u.hp/u.maxHp*100)+'%';u.el.classList.toggle('down',u.down)}
let UNIT_SEQ=0;
function newUnit(o){return Object.assign({nid:++UNIT_SEQ,perks:new Set(),moved:false,acted:false,down:false,ow:false,stun:0,disg:0,shield:0,carry:false,kills:0,cd:{},vis:6},o)}
const DIFF=TUNING.difficulty;
const DF=()=>DIFF[SAVE.settings.diff]||DIFF.normal;
function SK(){return TUNING.skill[SAVE.settings.diff]||TUNING.skill.normal}
function spawnEnemy(type,x,z,R){const T=ETYPES[type],ef=ENEMY_OF[CUR.faction],B=EB[T.body],sc=(CUR.mi<0?2:CUR.mi)*5,D=DF();
  const look=T.cls==='turret'?null:LOOK({faction:ef,sex:R()<.45?'female':'male',body:T.body,cls:T.cls,weapon:'rifle',skin:Math.floor(R()*6),hairCol:Math.floor(R()*7),face:['long','square','angular','broad'][Math.floor(R()*4)],facial:['none','stubble','beard','goatee'][Math.floor(R()*4)],hair:['buzz','crop','shaved','slick'][Math.floor(R()*4)],
    headgear:ef==='security'?(T.body==='heavy'?'riothelm':['helmet','cap','none'][Math.floor(R()*3)]):['bandana','beanie','none','none'][Math.floor(R()*4)],armour:ef==='security'?(T.body==='heavy'?'riot':'carrier'):(T.body==='heavy'?'scrap':'rig'),primary:type==='leader'?4:Math.floor(R()*3),secondary:1+Math.floor(R()*3),top:['tee','long','jacket','hoodie'][Math.floor(R()*4)]});
  const w=WPN[T.w];const u=newUnit({team:'e',type,name:T.label,short:T.label,cls:T.cls,body:T.body,hp:Math.round((T.hp+sc)*D.hp*(S.rivalsOn&&T.cls!=='turret'?TUNING.rivals.enemyHpWithRivals:1)),maxHp:Math.round((T.hp+sc)*D.hp*(S.rivalsOn&&T.cls!=='turret'?TUNING.rivals.enemyHpWithRivals:1)),move:T.move??B.move,vis:B.vis,weapon:{...w,acc:w.acc+T.acc+D.acc+(S.rivalsOn&&T.cls!=='turret'?TUNING.rivals.enemyAccWithRivals:0),dmg:Math.round(w.dmg*T.dmg*D.dmg)},x,z,look,wkey:T.w,leader:type==='leader'});
  units.push(u);makeUnitMesh(u);return u}

/* ---------- start ---------- */
function startMission(m,ops,opts={}){
  if(!initRenderer()){$('#hud').innerHTML=`<div class="fail"><p>${typeof THREE==='undefined'?'The 3D engine couldn’t load. Check your connection and reload.':NO3D}</p><button type="button" class="btn" id="failBack">‹ Back to the briefing</button></div>`;$('#failBack').onclick=()=>viewBrief();return}
  M=m;units=[];UNIT_SEQ=0;$('#hud').innerHTML='';
  S={cmds:[],undo:null,undoStack:[],aim:null,sheet:null,logHist:[],reacted:false,phase:'player',sel:null,mode:null,turn:1,objIdx:0,prog:{},carrier:null,hold:0,vis:new Set(),explored:new Set(),alerted:!!m.alerted,reveals:[],credit:{},busy:false,reach:null,over:false,item:null,stats:{shots:0,hits:0,downs:0,civ:0}};setPhase('player');sinceHide();
  const seed=opts.seed!=null?opts.seed>>>0:NEXT_SEED!=null?NEXT_SEED:(Math.random()*4294967296)>>>0;NEXT_SEED=null;S.seed=seed;S.R=seededRng(seed);S.replaying=!!opts.replay;S.auto=!!(opts.replay||opts.auto);S.noFog=!!opts.noFog;S.tally={p:{routes:{},abil:{},traps:{}},e:{routes:{},abil:{},traps:{}}};S.downs={p:0,e:0};setPhase('player');
  S.head={v:1,faction:CUR.faction,mi:CUR.mi,op:CUR.op||null,mid:m.id,seed,diff:SAVE.settings.diff||'normal',gfx:SAVE.settings.gfx,ops:JSON.parse(JSON.stringify(ops)),rivals:JSON.parse(JSON.stringify((SAVE.rivals||{})[CUR.faction]||null))};
  if(m.stages){m.objectives=m.stages.flatMap((st,i)=>st.objectives.map(o=>({...o,stage:i})));m.enemies=m.stages[0].enemies;m.reinf=m.stages[0].reinf}
  S.stage=0;S.stageTurn=1;S.turnsLeft=opTurns(m);S.poolIdx=0;if(m.defend){m.enemies=[];m.reinf=[];S.alerted=true}S.sec=(m.secondaries||[]).map(sc=>({...sc,done:false}));S.bot=null;
  const info=parseMap(m);mechInit(m);S.info=info;S.item=info.item;S.civInfo=info;
  for(const o of m.objectives)if(o.targets)for(const[x,z]of o.targets){G[z][x].kind=o.type}for(const sc of S.sec)for(const[x,z]of sc.targets)G[z][x].sec=sc
  S.coach=!SAVE.coached&&!S.auto&&CUR.mi===0&&!m.stages&&!m.control?0:-1;S.coachMoves=0;
  buildScene(info);setTimeout(coachShow,1200);S.itemHome=info.item;if(m.defend){info.spawns=m.stages[0].pspawns.map(([x,z])=>G[z][x]);S.espawns=m.stages[0].espawns}if(m.control){S.espawns=m.espawns;S.alerted=true}
  ops.forEach((op,i)=>{const sp=info.spawns[i],l=lvlOf(op.xp),B=EB[op.body],w=WPN[op.weapon];
    const P=new Set(op.perks||[]),st=opStats(op),wp={...w,acc:st.acc};if(P.has('marksman')&&op.weapon==='sniper')wp.range+=2;
    const u=newUnit({op,team:'p',name:op.name,short:op.name,cls:op.cls,body:op.body,lvl:l,hp:st.hp+DF().php,maxHp:st.hp+DF().php,move:st.move,vis:B.vis+(P.has('eagle')?1:0),weapon:wp,x:sp.x,z:sp.z,look:op.look,wkey:op.weapon,perks:P});units.push(u);makeUnitMesh(u)});
  for(const[t,x,z]of m.enemies)spawnEnemy(t,x,z,S.R);spawnCivilians(info);if(m.defend)topUpAttackers(99);rivalsStart(m,info);ctlStart(m);spawnEscortBot(curObj());
  const sp=info.spawns[0],p=W(sp.x,sp.z);camState.target.set(p.x*.5,0,p.z*.5);camState.zoom=1;camState.angle=Math.PI/4;fit();
  $('#mtitle').textContent=m.title;$('#sheet').hidden=true;$('#menuSheet').hidden=true;$('#miniWrap').hidden=true;$('#toasts').innerHTML='';S.sel=squad()[0];computeVis();refresh();banner('Your turn');
  if(S.coach<0&&!S.auto){const s0=S;if(!S.alerted)setTimeout(()=>S===s0&&log('You haven’t been spotted. Shots on unaware enemies get +20 accuracy.'),1500);setTimeout(()=>S===s0&&log('Tip: press and hold anything for details. Swipe the bottom panel to switch operative.'),5200)}}

/* ---------- fog ---------- */
function computeVis(){const vis=new Set();mechBeamVis(vis);
  const see=(u,r)=>{const a=G[u.z][u.x];for(let z=Math.max(0,u.z-r);z<=Math.min(NZ-1,u.z+r);z++)for(let x=Math.max(0,u.x-r);x<=Math.min(NX-1,u.x+r);x++){if(Math.hypot(x-u.x,z-u.z)>r+.01)continue;if(los(a,G[z][x]))vis.add(key(x,z))}};
  for(const u of living('p'))see(u,u.cls==='turret'?4:u.vis);
  for(const r of S.reveals)for(let z=0;z<NZ;z++)for(let x=0;x<NX;x++)if(Math.hypot(x-r.x,z-r.z)<=r.r)vis.add(key(x,z));
  S.vis=vis;for(const k of vis)S.explored.add(k);applyFog()}
function applyFog(){for(const row of G)for(const t of row){if(t.type==='water')continue;const k=key(t.x,t.z),f=S.over||S.noFog||S.vis.has(k)?1:S.explored.has(k)?.66:.4;
    if(t._f===f)continue;t._f=f;if(t.mesh)tint(t.mesh,f);if(t.objMesh)tint(t.objMesh,f);if(t.cpMesh)tint(t.cpMesh,f);if(t.passMesh)tint(t.passMesh,f)}
  for(const u of units)if(u.team==='c'){const v=!u.gone&&(S.over||S.vis.has(key(u.x,u.z)));u.group.visible=v||(S.noFog&&!u.gone);u.seen=v}
  for(const u of units)if(u.team==='e'){const v=S.over||(!u.gone&&S.vis.has(key(u.x,u.z))&&!(u.ghostT>0&&!squad().some(p=>!p.down&&cheb(p,u)<=1)));const was=u.seen;u.group.visible=v||(S.noFog&&!u.gone);u.seen=v;if(v&&!was&&u.rival&&!u.down)sinceNote('spot:'+u.nid,`Rival spotted: ${u.name}`);if(v&&!u.down)u.last=[u.x,u.z];else if(u.last&&S.vis.has(key(u.last[0],u.last[1])))u.last=null}
  if(S.itemMesh)S.itemMesh.visible=!S.carrier&&(S.over||S.explored.has(key(S.item.x,S.item.z)))}

/* ---------- objectives ---------- */
function curObj(){return M.objectives[S.objIdx]}
function objLabel(o,st){const p=st?st.prog:{};
  if(o.dlabel&&(st?M:curMission()).defend){if(!st)return o.dlabel.toLowerCase();if(o.type==='escort'&&S.bot)return S.bot.down?'Bot disabled, keep it down':`${o.dlabel} (${S.bot.step}/${o.path.length-1})`;if(o.type==='extract')return S.carrier?'Stop the carrier!':o.dlabel;const pr=o.targets?Math.max(0,...o.targets.map(([x,z])=>p[key(x,z)]||0)):0;return `${o.dlabel} (${pr}/${o.need})`}
  if(o.type==='rescue'){if(!st)return 'get her to the boats';const pz=S.prisoner;return pz&&pz.down?`She’s down: revive her (${Math.max(0,3-(pz.downTurns||0))} turns)`:'Get her to the boats'}
  if(o.type==='escort'){if(!st)return 'escort the maintenance bot';const b=S.bot;if(!b)return 'Escort the bot';return b.down?`Bot disabled: repair it (${S.prog.bot||0}/2)`:`Escort the bot (${b.step}/${o.path.length-1})`}
  if(o.type==='extract'&&(st?M:curMission()).stages){return st?(S.carrier?'Carry the cache to the boats':'Grab the cache from the lab'):'extract the cache by boat'}
  if(o.type==='capture')return st?`Take both command posts (${S.info.cps.filter(t=>t.owner==='p').length}/${S.info.cps.length})`:'take both command posts';
  if(o.type==='eliminate')return st?`Clear the area (${foes().length} left)`:'clear the area';
  if(o.type==='extract')return st?(S.carrier?`Carry the cartridge to the exit`:'Find and pick up the cartridge'):'grab the cartridge and reach the exit';
  if(o.type==='control')return ctlLabel(st);
  if(o.type==='hold')return st?`Hold the square (${S.hold}/${o.turns} turns)`:`hold the square for ${o.turns} turns`;
  if(o.type==='kill')return st?'Down the cell leader before he escapes':'down the cell leader before he escapes';
  if(o.label){const pr=Math.min(o.need,Math.max(0,...o.targets.map(([x,z])=>p[key(x,z)]||0)));return st?`${o.label} (${pr}/${o.need})`:o.label.toLowerCase()}
  const done=o.targets.filter(([x,z])=>(p[key(x,z)]||0)>=o.need).length;const verb={hack:'Hack',plant:'Destroy',repair:'Repair'}[o.type],what={hack:o.targets.length>1?'terminals':'the terminal',plant:'the relays',repair:'the pump'}[o.type];
  return st?`${verb} ${what} (${o.targets.length>1?done+'/'+o.targets.length:Math.min(o.need,Math.max(0,...o.targets.map(([x,z])=>p[key(x,z)]||0)))+'/'+o.need})`:`${verb.toLowerCase()} ${what}`}
function objTargetsNear(u){const o=curObj();if(M.defend){if(!o||!o.targets)return[];return o.targets.map(([x,z])=>G[z][x]).filter(t=>(S.prog[key(t.x,t.z)]||0)>0&&(S.prog[key(t.x,t.z)]||0)<o.need&&cheb(u,t)<=1)}if(o&&o.type==='escort'&&S.bot&&S.bot.down&&cheb(u,S.bot)<=1)return[G[S.bot.z][S.bot.x]];if(!o||!o.targets)return[];return o.targets.map(([x,z])=>G[z][x]).filter(t=>(S.prog[key(t.x,t.z)]||0)<o.need&&cheb(u,t)<=1)}
function objDone(){const o=curObj();if(!o)return true;
  if(o.type==='escort')return !!(S.bot&&S.bot.step>=o.path.length-1);
  if(o.type==='rescue'){const pz=S.prisoner;return !!(pz&&!pz.down&&G[pz.z][pz.x].exit)}
  if(o.type==='capture')return S.info.cps.every(t=>t.owner==='p');
  if(o.type==='eliminate')return foes().length===0&&!pendingReinf();
  if(o.type==='kill')return units.some(u=>u.leader&&u.down);
  if(o.type==='control')return S.ctl&&S.ctl.score.p>=M.win;
  if(o.type==='hold')return S.hold>=o.turns;
  if(o.type==='extract')return !!S.extracted;
  return o.targets.every(([x,z])=>(S.prog[key(x,z)]||0)>=o.need)}
function pendingReinf(){return(M.reinf||[]).some(([t])=>t>=S.turn)&&curObj().type!=='eliminate'?false:false}
function advanceObj(){let changed=false;while(S.objIdx<M.objectives.length&&objDone()){const done=M.objectives[S.objIdx];S.objIdx++;changed=true;if(done.clears)clearTiles(done.clears);if(S.objIdx<M.objectives.length){const nx=curObj();if(M.stages&&nx.stage>S.stage)enterStage(nx.stage);else{banner('Objective complete');log('New objective: '+objLabel(nx,S))}}}
  if(S.objIdx>=M.objectives.length){if(M.defend)endMission(false,'They completed their objective.');else endMission(true);return true}return false}

/* ---------- first-mission coaching ---------- */
// On the first skirmish of either side, until the player finishes or skips
// it: select, move (and cover), act or move the rest, end the turn, then on
// turn 2 what makes each build different and the mission goal.
function coachSteps(){const passes=G.some(r=>r.some(t=>t.pass)),smash=G.some(r=>r.some(t=>t.obj==='wall'||t.obj==='sheet')),o=M.objectives[0],goal=objLabel(o,null);
  return[
    {on:'select',t:'Tap one of your operatives (a portrait on the left, or the soldier on the map) to select them.'},
    {on:'move',t:'The highlighted tiles show where they can move this turn. Tap one to move there. Crates and walls give cover, so try to finish a move right beside one.'},
    {on:'move2',t:'After moving, an operative can still act: tap an enemy they can see to shoot, or use Overwatch to fire at anything that moves into view. Move the rest of your squad too.'},
    {on:'end',t:'When everyone’s done, tap END (bottom right). The enemy then takes their turn.'},
    {on:'ok',t:`Each build moves its own way: lights fit through crawl gaps and vents, mediums squeeze through narrow gaps, heavies charge through barricades.${passes?' Try sending a light or medium through the gaps in the crate wall.':smash?' Try walking a heavy into a barricade.':''}`},
    {on:'ok',t:`Your goal: ${goal}.${o.type==='capture'?' Stand on a command post to take it.':''} It’s always at the top of the screen. Press and hold anything for details. You haven’t been spotted yet, so shots on unaware enemies get +20 accuracy.`}]}
function coachShow(){const el=$('#coach');if(!el)return;if(!S||S.coach==null||S.coach<0||S.over){el.hidden=true;return}const st=coachSteps()[S.coach];if(!st){coachDone();return}
  el.innerHTML=`<small class="kick">First mission tips · ${S.coach+1} of ${coachSteps().length}</small><p>${st.t}</p><div class="row">${st.on==='ok'?'<button type="button" class="btn pri" id="coachOk">Got it</button>':''}<button type="button" class="btn ghost" id="coachSkip">Skip tips</button></div>`;el.hidden=false;
  const ok=$('#coachOk');if(ok)ok.onclick=()=>{S.coach++;coachShow()};$('#coachSkip').onclick=coachDone}
function coachHide(){const el=$('#coach');if(el)el.hidden=true}
function coachDone(){S.coach=-1;SAVE.coached=true;persist();coachHide()}
function coach(ev){if(!S||S.coach==null||S.coach<0)return;
  if(ev==='end'){if(S.coach<=3){S.coach=4;S.coachWait=true;coachHide()}return}   // the build tips wait for turn 2
  if(ev==='turn'){if(S.coachWait){S.coachWait=false;coachShow()}return}
  const st=coachSteps()[S.coach];if(!st)return;if(ev==='move')S.coachMoves++;
  if(st.on===ev||(st.on==='move2'&&ev==='move'&&S.coachMoves>=2)){S.coach++;coachShow()}}

/* ---------- stages, escort, secondaries ---------- */
function clearTiles(list){for(const[x,z]of list){const t=G[z][x];if(t.objMesh){explode(t);tileGroup.remove(t.objMesh);t.objMesh=null}t.obj=null}computeVis()}
function enterStage(k){S.stage=k;S.stageTurn=1;const st=M.stages[k];if(st.spawns)S.info.spawns=st.spawns.map(([x,z])=>G[z][x]);if(st.pspawns){S.info.spawns=st.pspawns.map(([x,z])=>G[z][x]);S.espawns=st.espawns}const add=stageTurnsOf(M,st);if(S.turnsLeft!=null)S.turnsLeft+=add;
  if(!M.defend)for(const e of living('e'))if(e.cls!=='turret')e.fallback=true;
  for(const[t,x,z]of st.enemies||[]){if(unitAt(x,z)||G[z][x].obj)continue;const e=spawnEnemy(t,x,z,S.R);e.fresh=false}
  rivalsStage();S.alerted=true;const o=curObj();if(o.type==='rescue'&&!S.prisoner)spawnPrisoner();spawnEscortBot(o);
  if(M.defend){banner(`Fall back: ${st.name}`,'enemy');sfx('alarm');log(`The line has fallen. Fall back to ${st.name.toLowerCase()}. Your drop point has moved back.${add?` Hold for ${add} more turns.`:''}`)}else{banner(`Stage ${k+1}: ${st.name}`);sfx('good');log(`Stage ${k+1} of ${M.stages.length}: ${st.name}.${add?` +${add} turns.`:''} Your drop point has moved up.`)}
  const tg=o.type==='escort'?o.path[0]:o.targets?o.targets[0]:null;if(tg)camTo(W(tg[0],tg[1]));applyFog();refresh()}
// The escort robot appears when its stage starts, including the first stage.
function spawnEscortBot(o){if(!o||o.type!=='escort'||S.bot)return;const[x,z]=o.path[0];const b=newUnit({team:M.defend?'e':'p',name:'Maintenance bot',short:'Bot',cls:'bot',body:'bot',hp:o.hp,maxHp:o.hp,move:0,vis:3,weapon:{...WPN.turret,dmg:0,range:0},x,z,step:0});units.push(b);makeUnitMesh(b);b.group.rotation.y=Math.PI;S.bot=b}
async function moveBot(){const b=S.bot,o=curObj();if(!b||!o||o.type!=='escort'||b.down)return;const att=M.defend?living('e').filter(x=>x.cls!=='turret'&&x.cls!=='bot'):squad().filter(p=>!p.down),def=M.defend?squad().filter(p=>!p.down):living('e').filter(x=>x.cls!=='turret');
  const na=att.filter(p=>cheb(p,b)<=1).length,nd=def.filter(e=>cheb(e,b)<=1).length,escorted=na>0,blocked=nd>na;
  if(!escorted){if(!M.defend)log('The bot needs someone next to it to keep moving.');return}if(blocked){log(M.defend?'You outnumber them at the bot, so it’s stuck!':'More enemies than allies at the bot, so it’s stuck.');return}
  let moved=0;for(let i=0;i<2&&b.step<o.path.length-1;i++){const[nx,nz]=o.path[b.step+1];if(moveBlocker(nx,nz,b)){if(!moved)log('Something is blocking the bot’s route.');break}await moveAlong(b,[[nx,nz]]);b.step++;moved++}
  if(moved){log(`The bot advances (${b.step}/${o.path.length-1}).`);if(b.model&&b.model.userData.tip)b.model.userData.tip.material.color.set(0x7dffb0)}}
function secNear(u){return S.sec.filter(sc=>!sc.done&&sc.stage<=S.stage&&sc.targets.some(([x,z])=>Math.max(Math.abs(u.x-x),Math.abs(u.z-z))<=1))}
const DEF_FAST={plant:'engineer',hack:'operative',repair:'engineer'},DEF_VERB={plant:'Defuse',hack:'Reset',repair:'Sabotage'};
const SEC_FAST={hack:'operative',build:'engineer',mg:'engineer'};
async function doSecondary(u,sc){if(sc.type==='mg'&&botRoute().has(key(sc.targets[0][0],sc.targets[0][1]))){log('Can’t build on the bot’s route.');return}clearUndo();S.busy=true;const[x,z]=sc.targets[0],t=G[z][x];await face(u,x,z);const add=SEC_FAST[sc.type]===u.cls?2:1;S.prog['sec:'+sc.id]=Math.min(sc.need,(S.prog['sec:'+sc.id]||0)+add);u.acted=true;S.credit[u.op.id]=(S.credit[u.op.id]||0)+1;
  const pr=S.prog['sec:'+sc.id];if(pr<sc.need){popup(u,`${pr}/${sc.need}`,'good');log(`${sc.label}: ${pr}/${sc.need}`)}
  else{sc.done=true;popup(u,'Done','good');
    if(sc.type==='hack'){sfx('good');if(t.objMesh){tileGroup.remove(t.objMesh);t.objMesh=null}t.obj=null;log('Side door open. A new route is clear.')}
    if(sc.type==='build'){sfx('build',W(x,z));if(t.objMesh){tileGroup.remove(t.objMesh);t.objMesh=null}t.obj=null;t.type='ramp';const pl=new THREE.Mesh(new THREE.BoxGeometry(.9,.06,.9),lamT('#b98e5c','wood'));const pp=W(x,z);pl.position.set(pp.x,topY(t)+.03,pp.z);pl.userData.tile=t;tileGroup.add(pl);log('Stairs built. Heavies can use this route now.')}
    if(sc.type==='mg'){sfx('build',W(x,z));if(t.mgMesh){tileGroup.remove(t.mgMesh)}const tu=newUnit({team:'p',name:'MG nest',short:'MG nest',cls:'turret',body:'turret',hp:90,maxHp:90,move:0,vis:5,weapon:{...WPN.turret,dmg:22,range:7,acc:76},x,z});units.push(tu);makeUnitMesh(tu);tu.group.rotation.y=Math.PI;log('MG nest built. It fires at the end of every turn.')}}
  computeVis();S.busy=false;afterOrder()}

/* ---------- objective marker, swipe ---------- */
function objPoint(){const o=curObj();if(!o||S.over)return null;let t=null,label='Objective';
  if(o.type==='escort'&&S.bot)return{v:S.bot.group.position.clone().setY(S.bot.group.position.y+1.1),label:M.defend?(S.bot.down?'Bot down':'Stop the bot'):S.bot.down?'Repair the bot':'Bot'};
  if(o.type==='extract'){if(S.carrier){const e=S.info.exits[0];t=e;label='Exit'}else{t=S.item;label='Pick up'}}
  else if(o.type==='control'){const zn=ctlZone();t=G[zn.z][zn.x];label=zn.name.replace(/^The /,'').replace(/^./,c=>c.toUpperCase())}
  else if(o.type==='hold'){const zt=S.info.zone;t=zt[Math.floor(zt.length/2)];label='Hold'}
  else if(o.type==='capture'){t=S.info.cps.find(c=>c.owner!=='p');label='Capture'}
  else if(o.type==='kill'){const l=units.find(u=>u.leader&&!u.down&&u.seen);if(l)return{v:l.group.position.clone().setY(l.group.position.y+1.3),label:'Target'};return null}
  else if(o.type==='eliminate')return null;
  else if(o.type==='rescue'){if(S.prisoner&&S.prisoner.down)return{v:S.prisoner.group.position.clone().setY(S.prisoner.group.position.y+1),label:'Revive her'};t=S.info.exits[0];label='Boats'}
  else if(o.targets){const tg=o.targets.find(([x,z])=>(S.prog[key(x,z)]||0)<o.need);if(tg){t=G[tg[1]][tg[0]];label=M.defend?'Defend':o.label||OBJ_VERB[o.type]||'Objective'}}
  if(!t)return null;const p=W(t.x,t.z);p.y=topY(t)+1;return{v:p,label}}
const _ov=new THREE.Vector3();
let miniT=0;
function drawMini(){const c=$('#mini');if(!c||!G.length||$('#miniWrap').hidden)return;const sc=Math.max(3,Math.floor(Math.min(150/NX,220/NZ)));c.width=NX*sc;c.height=NZ*sc;c.style.width=NX*sc+'px';c.style.height=NZ*sc+'px';const x=c.getContext('2d');x.clearRect(0,0,c.width,c.height);
  for(const row of G)for(const t of row){const k=key(t.x,t.z);if(!S.explored.has(k)&&!S.over){x.fillStyle='rgba(0,0,0,.55)';x.fillRect(t.x*sc,t.z*sc,sc,sc);continue}
    x.fillStyle=t.type==='water'?'#1d5a78':t.obj?'#24272a':t.pass?'#38a0c8':t.h>=2?'#b9b3a6':t.h>=1?'#8f897e':'#5e5a54';if(t.zone)x.fillStyle='#b8963c';if(t.exit)x.fillStyle='#3f9a5c';x.fillRect(t.x*sc,t.z*sc,sc,sc);
    if(!S.vis.has(k)&&!S.over){x.fillStyle='rgba(0,0,0,.35)';x.fillRect(t.x*sc,t.z*sc,sc,sc)}}
  const dot=(u,col,r)=>{x.fillStyle=col;x.beginPath();x.arc(u.x*sc+sc/2,u.z*sc+sc/2,r,0,7);x.fill()};
  const op=objPoint();if(op){const o=curObj();let tx,tz;if(o.type==='escort'&&S.bot){tx=S.bot.x;tz=S.bot.z}else{const p=op.v;tx=p.x+(NX-1)/2;tz=p.z+(NZ-1)/2}x.strokeStyle='#ffc04a';x.lineWidth=2;x.strokeRect(tx*sc-1,tz*sc-1,sc+2,sc+2)}
  for(const u of units){if(u.gone)continue;if(u.team==='e'){if(u.seen&&!u.down)dot(u,'#ff4a3a',Math.max(1.6,sc*.38))}else if(u.cls==='bot')dot(u,'#ffd23a',sc*.45);else if(u.op)dot(u,u.down?'#777':FACTIONS[CUR.faction].accent,Math.max(1.8,sc*.42))}
  const ct=camState.target;x.strokeStyle='rgba(255,255,255,.8)';x.lineWidth=1;const cx=(ct.x+(NX-1)/2)*sc+sc/2,cz=(ct.z+(NZ-1)/2)*sc+sc/2;x.strokeRect(cx-sc*2.5,cz-sc*2.5,sc*5,sc*5)}
document.addEventListener('pointerdown',e=>{const c=e.target.closest&&e.target.closest('#mini');if(!c)return;const r=c.getBoundingClientRect(),sc=c.width/NX,tx=(e.clientX-r.left)/sc,tz=(e.clientY-r.top)/sc;camState.follow=W(tx,tz)});
function updObjMark(){const el=$('#objMark');if(!el)return;const op=document.body.dataset.view==='game'?objPoint():null;if(!op){el.hidden=true;return}
  _ov.copy(op.v).project(cam);const w=stage.clientWidth,h=stage.clientHeight;let x=(_ov.x+1)/2*w,y=(1-_ov.y)/2*h;const m=34,inside=x>m&&x<w-m&&y>m+40&&y<h-m&&_ov.z<1;
  el.hidden=false;el.classList.toggle('edge',!inside);el.querySelector('span').textContent=op.label;
  if(inside){el.style.transform=`translate(${x}px,${y}px) translate(-50%,-50%)`;el.querySelector('i').style.rotate='0deg'}
  else{const cx=w/2,cy=h/2,dx=x-cx,dy=y-cy,k=Math.min((w/2-m)/Math.abs(dx||1e-6),(h/2-m)/Math.abs(dy||1e-6));const ex=cx+dx*k,ey=cy+dy*k;el.style.transform=`translate(${ex}px,${ey}px) translate(-50%,-50%)`;el.querySelector('i').style.rotate=Math.atan2(dy,dx)+'rad'}}
{let sx=null,sy=null;const pn=$('#detail');pn.addEventListener('touchstart',e=>{const t=e.touches[0];sx=t.clientX;sy=t.clientY},{passive:true});
  pn.addEventListener('touchend',e=>{if(sx==null)return;const t=e.changedTouches[0],dx=t.clientX-sx,dy=t.clientY-sy;sx=null;if(dy<-40&&Math.abs(dy)>Math.abs(dx)&&S.sel){openSheet('info');return}if(Math.abs(dx)<60||Math.abs(dy)>Math.abs(dx)*.6||S.phase!=='player'||S.busy)return;
    const sq=squad().filter(p=>!p.down||true);if(!sq.length)return;let i=sq.indexOf(S.sel);i=(i+(dx<0?1:-1)+sq.length)%sq.length;select(sq[i])},{passive:true})}

/* ---------- UI ---------- */
function log(t){if(S){(S.logHist=S.logHist||[]).push(t);if(S.logHist.length>60)S.logHist.shift()}const box=$('#toasts');if(!box)return;const d=document.createElement('div');d.className='toastm';d.textContent=t;box.appendChild(d);
  while(box.children.length>2)box.firstChild.remove();setTimeout(()=>{d.classList.add('out');setTimeout(()=>d.remove(),400)},3200)}
/* "Since your last turn": a short card at the start of your turn listing what
   changed while you weren't in control. Entries are keyed so repeats merge
   (three hits on one operative read as one line). */
function sinceStart(){S.since=new Map();sinceHide()}
function sinceNote(k,text){if(!S.since||S.phase==='player'||S.over)return;S.since.delete(k);S.since.set(k,{text})}
function sinceHit(u,n){if(!S.since||S.phase==='player'||S.over||u.team==='c'||!(u.team==='p'||u.seen))return;const k='hit:'+u.nid,o=S.since.get(k)||{n:0,dmg:0};o.n++;o.dmg+=n;o.u=u;o.text=null;S.since.set(k,o)}
function sinceDown(u){if(!S.since||S.phase==='player'||S.over)return;const o=S.since.get('hit:'+u.nid);if(o)o.down=true;else if(u.team==='p'||u.seen)S.since.set('hit:'+u.nid,{n:0,dmg:0,u,down:true})}
function sinceLines(){const out=[];for(const o of (S.since||new Map()).values()){if(o.text){out.push(o.text);continue}const u=o.u,who=u.team==='p'?esc(u.name):esc(u.name||'Enemy');
    out.push(o.down?`${who} went down${o.dmg?` (${o.dmg} damage)`:''}`:`${who} took ${o.dmg} damage${o.n>1?` (${o.n} hits)`:''}`)}return out}
function sinceShow(){const el=$('#since');if(!el)return;if(S.auto){el.hidden=true;return}if(!$('#coach').hidden){el.hidden=true;return}const L=sinceLines();if(!SAVE.settings.since||!L.length||S.over){el.hidden=true;return}
  const shown=L.slice(0,5);el.innerHTML=`<b>Since your last turn</b><ul>${shown.map(t=>`<li>${t}</li>`).join('')}</ul>${L.length>5?`<small>+ ${L.length-5} more</small>`:''}<small class="x">Tap to dismiss</small>`;el.hidden=false}
function sinceHide(){const el=$('#since');if(el)el.hidden=true}
function banner(t,cls){const b=$('#banner');b.textContent=t;b.className=cls||'';void b.offsetWidth;b.classList.add('show')}
function popup(u,text,cls){if(cls==='good')sfx('good');const p=document.createElement('div');p.className='pop '+(cls||'');p.textContent=text;$('#hud').appendChild(p);const v=u.group.position.clone();v.y+=1.05;const q=v.project(cam);
  p.style.left=(q.x+1)/2*stage.clientWidth+'px';p.style.top=(1-q.y)/2*stage.clientHeight+'px';setTimeout(()=>p.remove(),1100)}
const isDone=u=>u.down||(u.moved&&u.acted);
function focus(u){if(!u)return;if(S.phase==='player')camState.follow=u;else camTo(u)}
// Phases. Your turn plays at Watch speed; everything else follows Enemy speed.
// On the enemy turn the squad rail and action row fade and ignore taps.
function setPhase(p){S.phase=p;SPD=S.auto?(REPLAY.rate&&S.turn>=REPLAY.until&&!REPLAY.stop?1/REPLAY.rate:0):p==='player'||p==='over'?1:aiSpeed();if(SPD&&window.TEST_SPD)SPD=window.TEST_SPD;document.body.classList.toggle('enemyturn',p!=='player'&&p!=='over')}
// Camera on the enemy turn (Watch and Fast): frame each visible action, hold
// still when it's already on screen, and stop framing for the rest of the turn
// once you move the camera yourself.
const camV=new THREE.Vector3();
function onScreen(p,m=.7){camV.set(p.x,p.y||0,p.z).project(cam);return Math.abs(camV.x)<m&&Math.abs(camV.y)<m}
function camTo(target,pts){if(!cam)return;if(S.phase==='player'){camState.follow=target;return}if(!SPD||S.camMoved)return;
  const ps=(pts||[target]).map(p=>p.group?p.group.position:p);if(ps.every(p=>onScreen(p)))return;camState.follow=target}
function camHomeSave(){S.camHome={x:camState.target.x,z:camState.target.z};S.camMoved=false}
function camHomeRestore(){const h=S.camHome;S.camHome=null;if(!h||S.camMoved)return false;camState.follow=null;const tg=camState.target,x0=tg.x,z0=tg.z;if(Math.hypot(h.x-x0,h.z-z0)>.05)tween(450,k=>{const e=ease(k);tg.x=x0+(h.x-x0)*e;tg.z=z0+(h.z-z0)*e});return true}
function select(u){if(S.phase!=='player'||S.busy||S.auto)return;if(u&&u!==S.sel)sfx('ui');S.sel=u;S.mode=null;S.swap=false;S.aim=null;if(S.sheet==='info'&&!u)openSheet(null);if(u)focus(u);refresh();if(u&&u.team==='p')coach('select')}
function abilsOf(u){if(!u.op)return[];return CLASS_AB[u.cls].filter((a,i)=>u.lvl>=AB_LVL[i])}
const pipGeo=new THREE.BoxGeometry(.12,.06,.12),pipMat=new THREE.MeshBasicMaterial({color:0xffffff});
function pips(t,n){const p=W(t.x,t.z);for(let i=0;i<n;i++){const m=new THREE.Mesh(pipGeo,pipMat);m.position.set(p.x-.3+i*.17,topY(t)+.06,p.z-.3);m.userData.tile=t;hl.add(m)}}
const climbGeo=new THREE.ConeGeometry(.09,.18,4),climbMat=new THREE.MeshBasicMaterial({color:0xffb347});
function climbMark(t){const p=W(t.x,t.z),m=new THREE.Mesh(climbGeo,climbMat);m.position.set(p.x+.3,topY(t)+.14,p.z+.3);m.userData.tile=t;hl.add(m)}
// A bright line round the edge of the move area, so its reach reads at a glance.
const edgeMat=new THREE.MeshBasicMaterial({color:0xd8f6ff,transparent:true,opacity:.95,depthWrite:false});
function reachOutline(d,u){const inA=(x,z)=>(x===u.x&&z===u.z)||d.has(key(x,z));
  for(const k of [...d.keys(),key(u.x,u.z)]){const[x,z]=k.split(',').map(Number),t=G[z][x],p=W(x,z),y=topY(t)+.045;
    for(const[dx,dz]of D4){if(inA(x+dx,z+dz))continue;const m=new THREE.Mesh(new THREE.BoxGeometry(dx?.05:.98,.02,dz?.05:.98),edgeMat);m.position.set(p.x+dx*.47,y,p.z+dz*.47);m.userData.tile=t;m.renderOrder=3;hl.add(m)}}}
function hlTile(t,col,op){const m=new THREE.Mesh(new THREE.PlaneGeometry(.9,.9),new THREE.MeshBasicMaterial({color:col,transparent:true,opacity:op,depthWrite:false}));m.rotation.x=-Math.PI/2;const p=W(t.x,t.z);m.position.set(p.x,topY(t)+.03,p.z);m.userData.tile=t;hl.add(m)}
/* ---------- map-first HUD (overhaul stage B) ----------
   Everything floats over the map in small translucent pieces: an
   objective pill, a menu button, a squad rail, one row of round action
   buttons, toasts. Icons are simple shapes drawn for Arkside. */
const ICON={shield:'M12 2 4 5v6c0 5 3.4 9.4 8 11 4.6-1.6 8-6 8-11V5l-8-3Z',wrench:'M22 19 13 10l.9-3.2-3.7-3.7L7 4l2.6 2.6-1 2.4L6 8.9 3 6.3 2 9.5l3.7 3.7 3.2-.9L18 21l4-2Z',
  eye:'M12 5c5 0 9 4.5 10 7-1 2.5-5 7-10 7S3 14.5 2 12c1-2.5 5-7 10-7Zm0 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z',cross:'M9 2h6v7h7v6h-7v7H9v-7H2V9h7V2Z',
  grenade:'M14 3h4v2h-2v2.1A7 7 0 1 1 9 7.1V5h5V3Zm-2 6a5 5 0 1 0 0 10 5 5 0 0 0 0-10Z',resupply:'M12 2 2 7l10 5 10-5-10-5Zm-8 9 8 4 8-4v6l-8 4-8-4v-6Z',
  suppress:'M2 11h9v2H2zm11 0h9v2h-9zM11 2h2v9h-2zm0 11h2v9h-2zM5 4l3 3-1.4 1.4-3-3zm14 0 1.4 1.4-3 3L16 7z',patch:'M9 2h6v7h7v6h-7v7H9v-7H2V9h7V2Z',
  adrenaline:'M13 2 4 14h6l-1 8 9-12h-6l1-8Z',surgery:'M12 21 3.5 12.6A5 5 0 0 1 12 6a5 5 0 0 1 8.5 6.6L12 21Zm-1-11v3H8v2h3v3h2v-3h3v-2h-3v-3h-2Z',
  barricade:'M2 8h20v4H2zm0 6h20v4H2zM4 4h3v4H4zm13 0h3v4h-3zM4 18h3v3H4zm13 0h3v3h-3z',turret:'M8 4h8v6H8zm8 2h6v2h-6zM11 10h2v4h-2zm-4 10 4-6h2l4 6h-2l-3-4-3 4z',
  armourup:'M12 2 4 5v6c0 5 3.4 9.4 8 11 4.6-1.6 8-6 8-11V5l-8-3Zm-1 6h2v3h3v2h-3v3h-2v-3H8v-2h3V8Z',spot:'M11 2h2v4h-2zm0 16h2v4h-2zM2 11h4v2H2zm16 0h4v2h-4zM12 8a4 4 0 1 1 0 8 4 4 0 0 1 0-8Z',
  disguise:'M3 8c3-2 6-2 9 0 3-2 6-2 9 0v3c0 3-2 5-5 5-2 0-3-1-4-3-1 2-2 3-4 3-3 0-5-2-5-5V8Zm4 2a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3Zm10 0a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3Z',
  emp:'M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20Zm1 3-6 9h4l-1 5 6-9h-4l1-5Z',done:'m9 16.2-3.5-3.5L4 14.2l5 5 11-11-1.5-1.5L9 16.2Z',
  swap:'M7 7h11l-3-3 1.4-1.4L22 8l-5.6 5.4L15 12l3-3H7V7Zm10 10H6l3 3-1.4 1.4L2 16l5.6-5.4L9 12l-3 3h11v2Z',flag:'M5 2h2v20H5zm3 1h11l-3 4 3 4H8z',
  key:'M7 9a5 5 0 1 1 4.9 6H11v2H9v2H7v2H3v-4l4.1-4.1A5 5 0 0 1 7 9Zm5-1a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3Z',redeploy:'M11 2h2v10l3-3 1.4 1.4L12 15.8 6.6 10.4 8 9l3 3V2ZM4 17h16v4H4z',
  cancel:'M6.4 5 12 10.6 17.6 5 19 6.4 13.4 12l5.6 5.6-1.4 1.4-5.6-5.6L6.4 19 5 17.6l5.6-5.6L5 6.4z',fire:'M11 2h2v5h-2zm0 15h2v5h-2zM2 11h5v2H2zm15 0h5v2h-5zM12 9a3 3 0 1 1 0 6 3 3 0 0 1 0-6Z',
  dot:'M12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10Z'};
const AB_ICON={grenade:'grenade',resupply:'resupply',suppress:'suppress',patch:'patch',adrenaline:'adrenaline',surgery:'surgery',barricade:'barricade',turret:'turret',armourup:'armourup',spot:'spot',disguise:'disguise',emp:'emp'};
const CLS_ICON={soldier:'shield',engineer:'wrench',operative:'eye',medic:'cross'};
const ico=k=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="${ICON[k]||ICON.dot}"/></svg>`;
const hudBtn=(a,label,icon,o={})=>`<button type="button" class="act ab${o.cls?' '+o.cls:''}" data-a="${a}"${o.id?` data-id="${o.id}"`:''}${o.c?` data-c="${o.c}"`:''}${o.tip?` data-tip="${o.tip}"`:''}${o.dis?' disabled':''}>${ico(icon)}${o.cd?`<span class="cd">${o.cd}</span>`:''}<span class="lbl">${label}</span></button>`;
const endBtn=(small)=>`<button type="button" class="endturn act" data-a="end" id="endTurn"${S.busy?' disabled':''}>${small?'End ›':'End turn ›'}</button>`;
function railHTML(u){return squad().map((p,i)=>{const pct=Math.round(Math.max(0,p.hp)/p.maxHp*100),col=p.down?'#777':pct<50?'var(--warn)':'var(--good)';
  return `<button type="button" class="ch${p===u?' on':''}${isDone(p)?' done':''}${p.down?' dn':''}" data-n="${i}" style="--hp:${pct};--c:${col}" aria-label="${esc(p.name)}, ${p.down?'down':pct+'% health'}"><span class="ring"></span><span class="av">${p.op&&p.op.look?opPortrait(p.op):esc(p.name[0])}</span><span class="cls">${ico(CLS_ICON[p.cls]||'dot')}</span><span class="pips"><i class="${p.moved?'u':''}"></i><i class="${p.acted?'u':''}"></i></span></button>`}).join('')}
function whoHTML(u,extra=''){const pct=Math.round(Math.max(0,u.hp)/u.maxHp*100);return `<div class="who" data-a="info" role="button" tabindex="0" aria-label="Details for ${esc(u.name)}"><b>${esc(u.name)}</b>${u.cls}<span class="hp"><i style="width:${pct}%"></i></span>${u.down?'Down':u.hp}${u.shield?` +${u.shield}`:''}${extra}</div>`}
function detailSheet(u){const s=u.op?opStats(u.op):null,perks=u.perks&&u.perks.size?[...u.perks].map(k=>(typeof PERKS!=='undefined'&&PERKS[k]&&PERKS[k].name)||k).join(', '):'none';
  return `<div class="grab"></div><h3>${esc(u.name)}</h3><p class="sub">Lv ${u.lvl||1} ${u.body} ${u.cls} · ${u.weapon.name.toLowerCase()}, ${u.weapon.dmg} dmg, range ${u.weapon.range} · perks: ${perks}</p>
  <div class="kv"><div><small>Health</small><b>${u.down?'Down':`${u.hp}/${u.maxHp}`}</b></div><div><small>Move</small><b>${u.moved?'Used':u.move}</b></div><div><small>Accuracy</small><b>${u.weapon.acc}</b></div><div><small>Action</small><b>${u.acted?'Used':'Ready'}</b></div></div>
  <p class="sub">${MOVE_TIP[u.body]||''}</p>
  <div class="ablist">${abilsOf(u).map(a=>`<div>${ico(AB_ICON[a])}<span><b>${AB[a].name}</b>${AB[a].desc}${u.cd[a]?` Ready in ${u.cd[a]} turn${u.cd[a]>1?'s':''}.`:` Cooldown ${AB[a].cd}.`}</span></div>`).join('')}</div>`}
function objSheet(){const o=curObj();let h=`<div class="grab"></div><h3>${M.title}</h3><p class="sub">${S.turnsLeft!=null?`${S.turnsLeft} turns left`:`Turn ${S.turn}`}${M.stages?` · stage ${S.stage+1} of ${M.stages.length}`:''}</p>`;
  if(M.stages)h+=`<ol class="olist">${M.stages.map((st,i)=>`<li class="${i<S.stage?'ok':i===S.stage?'now':''}"><b>${st.name}</b><span class="od">${i===S.stage&&o?objLabel(o,S):(st.objectives||[]).map(x=>objLabel(x,null)).join(', then ')}</span></li>`).join('')}</ol>`;
  else h+=`<ol class="olist">${M.objectives.map((x,i)=>`<li class="${i<S.objIdx?'ok':i===S.objIdx?'now':''}"><b>${i===S.objIdx?objLabel(x,S):objLabel(x,null)}</b></li>`).join('')}</ol>`;
  if(S.sec&&S.sec.length)h+=`<small class="kick">Optional</small><ol class="olist">${S.sec.map(sc=>`<li class="${sc.done?'ok':''}"><b>${sc.label}</b>${sc.done?'Done':''}</li>`).join('')}</ol>`;
  return h}
function openSheet(kind){const sh=$('#sheet');S.sheet=kind;if(!kind){sh.hidden=true;return}const u=S.sel;
  if(kind==='info'&&!u){S.sheet=null;sh.hidden=true;return}sh.className='sheet';sh.innerHTML=kind==='info'?detailSheet(u):objSheet();sh.hidden=false}
function refresh(){
  hl.clear();$('#hud').querySelectorAll('.tg').forEach(e=>e.remove());const u=S.sel;S.reach=null;selRing.visible=!!u&&!u.down&&S.phase==='player'&&!S.auto;
  if(u&&S.phase==='player'&&!u.down&&!S.auto){
    if(S.mode){for(const t of abilityTargets(u,S.mode))hlTile(t,0xffc04a,.45);if(AB[S.mode].tgt==='build')for(const t of buildBlocked(u))hlTile(t,0x555555,.5)}
    else{if(!u.moved){S.reach=reach(u);const seenE=living('e').filter(e=>e.seen);for(const k of S.reach.d.keys()){const[x,z]=k.split(',').map(Number);if(x===u.x&&z===u.z)continue;const t=G[z][x];let cv=-1;if(seenE.length){cv=2;for(const e of seenE)cv=Math.min(cv,coverOf(t,G[e.z][e.x]))}hlTile(t,cv===2?0x3aa0ff:0x5fc8ff,cv===2?.55:cv===1?.46:.36);if(cv>0)pips(t,cv);if(S.reach.climb.has(k))climbMark(t);if(t.obj&&smashable(t))smashMark(t)}reachOutline(S.reach.d,u);mechArcs(S.reach)}
      if(!u.acted)for(const e of living('e')){if(!e.seen)continue;const c=hitChance(u,e);if(!c)continue;const r=new THREE.Mesh(new THREE.RingGeometry(.36,.46,28),new THREE.MeshBasicMaterial({color:0xff4a3a,side:THREE.DoubleSide}));r.rotation.x=-Math.PI/2;const p=W(e.x,e.z);r.position.set(p.x,topY(G[e.z][e.x])+.04,p.z);r.userData.unit=e;r.userData.pulse=true;hl.add(r);
        const fl=e.cls!=='turret'&&coverOf(G[e.z][e.x],G[u.z][u.x])===0,mm=fl?TUNING.combat.flankDamage:1,lo=Math.round(u.weapon.dmg*TUNING.combat.damageSpread[0]*mm),hi=Math.round(u.weapon.dmg*(TUNING.combat.damageSpread[0]+TUNING.combat.damageSpread[1])*mm);const lab=document.createElement('div');lab.className='tg'+(S.aim===e?' aim':'');lab.innerHTML=S.aim===e?`${c}% · ${lo}–${hi} dmg`:`${c}%`;lab._u=e;$('#hud').appendChild(lab)}}}
  $('#roster').innerHTML=railHTML(u);
  const det=$('#detail');if(S.aim&&(S.aim.trap?!trapShot(u,S.aim.trap):(!u||u.acted||u.down||S.aim.down||!S.aim.seen||!hitChance(u,S.aim))))S.aim=null;
  if(S.phase!=='player'||S.auto){det.innerHTML=''}
  else if(!u){det.innerHTML=`<div class="bar"><span class="sp"></span>${endBtn()}</div>`}
  else if(S.aim&&S.aim.trap){const tt=S.aim.trap,c=trapShot(u,tt);mechShowArea(tt);
    det.innerHTML=`<div class="who aimwho"><b>${TRAP_INFO[tt.type][0]}</b>Danger area in red. One use.</div><div class="bar">${hudBtn('aimcancel','Cancel','cancel',{cls:'pill ghost'})}<span class="sp"></span><button type="button" class="act fire" data-a="fire">Fire ${c}%</button></div>`}
  else if(S.aim){const v=S.aim,c=hitChance(u,v),cv=coverOf(G[v.z][v.x],G[u.z][u.x]),fl=v.cls!=='turret'&&cv===0;
    det.innerHTML=`<div class="who aimwho"><b>${esc(v.name)}</b>${cv===2?'Full cover':cv===1?'Half cover':'No cover'}${fl?' · flanked +20% dmg':''}${!S.alerted?' · unaware +20':''}</div><div class="bar">${hudBtn('aimcancel','Cancel','cancel',{cls:'pill ghost'})}<span class="sp"></span><button type="button" class="act fire" data-a="fire">Fire ${c}%</button></div>`}
  else{let btns='';const t=G[u.z][u.x];
    if(u.down){btns+=hudBtn('redeploy',u.redeploy?'Cancel':'Redeploy','redeploy',{tip:'redeploy',cls:u.redeploy?'pri':''})}
    else if(S.swap){btns=Object.keys(CLASS_AB).filter(c=>c!==u.cls).map(c=>hudBtn('swapto',c,CLS_ICON[c],{c})).join('')+hudBtn('swapcancel','Cancel','cancel')}
    else if(S.mode){btns=hudBtn('modecancel','Cancel','cancel')}
    else{for(const a of abilsOf(u)){const cd=u.cd[a]||0,ok=!u.acted&&!cd&&(AB[a].tgt==='self'||abilityTargets(u,a).length>0);btns+=hudBtn('ab',AB[a].name,AB_ICON[a],{id:a,tip:'ab:'+a,dis:!ok,cd:cd||0})}
      if(u.cls==='engineer'&&!u.acted&&abilityTargets(u,'dismantle').length)btns+=hudBtn('ab','Dismantle','wrench',{id:'dismantle',tip:'ab:dismantle'});
      const near=objTargetsNear(u);if(near.length&&!u.acted){const o=curObj(),vt=o.type==='escort'?'repair':o.type;btns+=M.defend?hudBtn('obj',`${DEF_VERB[o.type]} −${DEF_FAST[o.type]===u.cls?2:1}`,'flag',{tip:'obj',cls:'obj'}):hudBtn('obj',`${o.type==='escort'?'Repair bot':OBJ_VERB[vt]} +${OBJ_FAST[vt]===u.cls?2:1}`,'flag',{tip:'obj',cls:'obj'})}
      if(!u.acted)for(const sc of secNear(u))btns+=hudBtn('sec',`${sc.label} +${SEC_FAST[sc.type]===u.cls?2:1}`,'key',{id:sc.id,tip:'sec:'+sc.id,cls:'sec'});
      mechActions(u).forEach((a,i)=>{btns+=hudBtn('mech',a.label,a.icon,{id:String(i),cls:a.k==='trap'?'trap':'sec'})});
      if(!u.acted)btns+=hudBtn('ow','Overwatch','eye',{tip:'ow'});if(!u.acted)btns+=hudBtn('hunk','Hunker','shield',{tip:'hunk'});
      if(t.cp&&t.owner==='p'&&!u.acted)btns+=hudBtn('swap','Swap class','swap',{tip:'swap'});
      btns+=hudBtn('wait','Done','done',{tip:'wait',dis:isDone(u)})}
    const hint=u.down?'Down. A medic can revive them, or redeploy them.':S.mode?(AB[S.mode].info||AB[S.mode].desc):S.swap?'Pick a new class. Their weapon stays the same.':'';
    det.innerHTML=`${whoHTML(u,hint?`<em>${hint}</em>`:'')}<div class="bar"><div class="acts">${btns}</div><span class="sp"></span>${S.mode||S.swap?'':endBtn(true)}</div>`}
  if(S.sheet==='info'&&u)$('#sheet').innerHTML=detailSheet(u);if(S.sheet==='obj')$('#sheet').innerHTML=objSheet();
  $('#undoBtn').hidden=!(S.undo&&S.phase==='player'&&!S.busy);const o=curObj();$('#obj').textContent=o?objLabel(o,S):'';$('#objStage').textContent=(M.control?'Control · ':M.stages?`Stage ${S.stage+1} of ${M.stages.length} · `:'')+(S.turnsLeft!=null?'turns left':'turn');$('#turn').textContent=S.turnsLeft!=null?S.turnsLeft:S.turn;keyHints()}
function abilityTargets(u,id){const A=AB[id],out=[];
  if(A.tgt==='tile')for(const row of G)for(const t of row){if(t.type!=='water'&&dist(u,t)<=A.range&&!(t.x===u.x&&t.z===u.z))out.push(t)}
  if(A.tgt==='ally')for(const p of living('p').concat(units.filter(q=>q.team==='p'&&q.down&&!q.gone&&(q.op||q.ally)))){if(p.cls==='turret')continue;if(id==='adrenaline'&&(p===u||!p.moved||p.down))continue;
    if(id==='patch'&&!(p.down||p.hp<p.maxHp))continue;if(id==='resupply'&&p===u)continue;if((A.range===1?cheb(u,p)<=1:dist(u,p)<=A.range))out.push(G[p.z][p.x])}
  if(A.tgt==='enemy')for(const e of living('e'))if(e.seen&&hitChance(u,e)>0)out.push(G[e.z][e.x]);
  if(A.tgt==='build'){const r=botRoute();for(const[dx,dz]of D4){const t=tileAt(u.x+dx,u.z+dz);if(t&&t.type!=='water'&&!t.obj&&!t.cp&&!unitAt(t.x,t.z)&&!r.has(key(t.x,t.z)))out.push(t)}}
  if(A.tgt==='dismantle')for(const[dx,dz]of D4){const t=tileAt(u.x+dx,u.z+dz);if(!t)continue;const o=unitAt(t.x,t.z);if((o&&o.cls==='turret'&&o.team===u.team)||(t.obj==='wall'&&t.built===u.team))out.push(t)}
  return[...new Set(out)]}
$('#roster').addEventListener('click',e=>{const b=e.target.closest('.ch');if(b)select(squad()[+b.dataset.n])});
$('#detail').addEventListener('click',async e=>{if(e.target.closest('.who[data-a="info"]')){openSheet(S.sheet==='info'?null:'info');return}
  const b=e.target.closest('.act');if(!b||b.disabled||S.busy||S.phase!=='player')return;const u=S.sel,a=b.dataset.a;
  if(a==='end'){endTurnTap();return}
  if(a==='aimcancel'){S.aim=null;refresh();return}if(a==='modecancel'){S.mode=null;refresh();return}
  if(a==='mech'){await order({t:'mech',u:u.nid,i:+b.dataset.id});return}
  if(a==='fire'&&S.aim&&S.aim.trap){const tt=S.aim.trap;S.aim=null;await order({t:'trap',u:u.nid,i:S.traps.indexOf(tt)});return}
  if(a==='fire'){const v=S.aim;S.aim=null;if(!v||!u)return;await order({t:'shoot',u:u.nid,v:v.nid});return}
  if(a==='redeploy'){await order({t:'redeploy',u:u.nid});return}
  if(a==='wait'){await order({t:'wait',u:u.nid});return}
  if(a==='hunk'){await order({t:'hunk',u:u.nid});return}
  if(a==='ow'){await order({t:'ow',u:u.nid});return}
  if(a==='swap'){S.swap=true;refresh();return}if(a==='swapcancel'){S.swap=false;refresh();return}
  if(a==='swapto'){await order({t:'swap',u:u.nid,c:b.dataset.c});return}
  if(a==='obj'){await order({t:'obj',u:u.nid});return}
  if(a==='sec'){await order({t:'sec',u:u.nid,id:b.dataset.id});return}
  if(a==='ab'){const id=b.dataset.id;if(AB[id].tgt==='self'){await order({t:'ab',u:u.nid,id,x:u.x,z:u.z});return}S.mode=S.mode===id?null:id;refresh()}});
let endArmed=false;function endTurnTap(){if(S.phase!=='player'||S.busy||S.auto)return;const eb=$('#endTurn');if(!endArmed&&squad().some(p=>!isDone(p))){endArmed=true;if(eb)eb.textContent='Confirm';log('Some of your squad still have orders. Tap again to end the turn.');setTimeout(()=>{endArmed=false;const b=$('#endTurn');if(b)b.textContent=b.closest('.acts')||S.sel?'End ›':'End turn ›'},2600);return}endArmed=false;sfx('ui');S.aim=null;openSheet(null);endPlayerTurn()}
let retreatArmed=false;$('#retreat').onclick=()=>{if(S.over)return;if(!retreatArmed){retreatArmed=true;$('#retreat').textContent='Sure?';setTimeout(()=>{retreatArmed=false;$('#retreat').textContent='Retreat'},2500);return}retreatArmed=false;$('#retreat').textContent='Retreat';$('#menuSheet').hidden=true;rec({t:'retreat'});endMission(false,'You pulled the squad out.')};

async function tap(cx,cy){if(S.phase!=='player'||S.busy||S.auto)return;const h=pickAt(cx,cy),u=S.sel;
  if(S.mode&&u){const t=h.unit?G[h.unit.z][h.unit.x]:h.tile;if(t&&abilityTargets(u,S.mode).includes(t)){await order({t:'ab',u:u.nid,id:S.mode,x:t.x,z:t.z});return}if(t&&AB[S.mode].tgt==='build'&&buildBlocked(u).includes(t)){log('Can’t build on the bot’s route.');return}S.mode=null;refresh();return}
  {const mv=h.tile&&u&&S.reach&&S.reach.d.has(key(h.tile.x,h.tile.z)),tt=h.tile&&(h.tile.trap||(!mv&&!h.unit&&h.tile.trapZone));if(tt&&u&&TRAP_SHOOT.has(tt.type)&&trapShot(u,tt)){if(S.aim&&S.aim.trap===tt){S.aim=null;await order({t:'trap',u:u.nid,i:S.traps.indexOf(tt)});return}S.aim={trap:tt};mechShowArea(tt);sfx('ui');refresh();return}}
  if(h.unit){const v=h.unit;if(v.team==='p'){if(v.op)select(v);return}
    if(u&&!u.down&&!u.acted&&!v.down&&v.seen){const c=hitChance(u,v);if(c){if(S.aim===v){S.aim=null;await order({t:'shoot',u:u.nid,v:v.nid});return}S.aim=v;sfx('ui');refresh();return}}if(v.seen&&!v.down)log(`${v.name}: ${v.hp}/${v.maxHp} health, ${v.weapon.name.toLowerCase()}, range ${v.weapon.range}${u&&!u.acted&&!u.down&&!hitChance(u,v)?'. Out of range or no line of sight':''}`);return}
  if(h.tile&&u&&S.reach&&S.reach.d.has(key(h.tile.x,h.tile.z))&&!(h.tile.x===u.x&&h.tile.z===u.z))await order({t:'move',u:u.nid,x:h.tile.x,z:h.tile.z})}
/* ---------- orders and the command log ----------
   Every player order is a small command ({t:'move',u:nid,x,z} and so on)
   recorded in S.cmds and run through order(), the same path a replay or a bot
   uses. Undo pops the move's command and rewinds the dice to where they were. */
const byNid=n=>units.find(x=>x.nid===n);
function rec(c){if(S.cmds&&!S.replaying)S.cmds.push({...c,turn:S.turn})}
async function order(c){if(S.over)return;const u=byNid(c.u);if(!u)return;
  switch(c.t){
  case 'move':{const r=reach(u),k=key(c.x,c.z);if(u.moved||u.down||!r.d.has(k)||(c.x===u.x&&c.z===u.z))return;S.busy=true;hl.clear();$('#hud').querySelectorAll('.tg').forEach(e=>e.remove());
    const snap=undoSnap(u);snap.rs=S.R.get();snap.cl=S.cmds.length;rec(c);S.reacted=false;
    await moveAlong(u,pathTo(r,c.x,c.z));u.moved=true;mechSpotCheck();coach('move');

    // Every move can be undone, along with anything it set off (overwatch
    // shots, being spotted, new contacts, the cartridge). Only a move that
    // ends the mission or completes an objective (which spawns the next
    // stage) can't be.
    const fixed=S.over||S.objIdx!==snap.objIdx||S.stage!==snap.stage||units.length!==snap.units.length||S.extracted;
    if(fixed)clearUndo();else{S.undoStack.push(snap);S.undo=snap}S.busy=false;afterOrder();if(fixed&&!S.over)setTimeout(()=>log('That move completed an objective, so it can’t be undone.'),250);
    return}
  case 'shoot':{const v=byNid(c.v);if(!v||u.acted||u.down)return;rec(c);clearUndo();S.busy=true;refresh();await shoot(u,v);u.acted=true;u.disg=0;S.busy=false;afterOrder();return}
  case 'trap':{const t=(S.traps||[])[c.i];if(!t)return;rec(c);await fireAtTrap(u,t);return}
  case 'ab':{const t=tileAt(c.x,c.z);if(!t||!AB[c.id])return;rec(c);await doAbility(u,c.id,t);return}
  case 'obj':rec(c);await doObjective(u);return;
  case 'sec':{const sc=S.sec.find(x=>x.id===c.id);if(!sc)return;rec(c);await doSecondary(u,sc);return}
  case 'mech':{const act=mechActions(u)[c.i];if(!act)return;rec(c);await mechDo(u,act);return}
  case 'redeploy':rec(c);u.redeploy=!u.redeploy;log(u.redeploy?`${u.name} will redeploy at the drop point at the start of your next turn.`:`${u.name} will wait for a medic.`);refresh();return;
  case 'wait':rec(c);clearUndo();u.moved=u.acted=true;S.mode=null;afterOrder();return;
  case 'hunk':rec(c);sfx('ready',u.group.position);clearUndo();u.hunk=true;u.ow=false;u.acted=true;u.moved=true;updBar(u);log(`${u.name} hunkers down${D4.some(([dx,dz])=>{const n=tileAt(u.x+dx,u.z+dz);return n&&((n.obj&&n.obj!=='pt')||n.h-G[u.z][u.x].h>=.5)})?'':'. No cover here, so it won’t help much'}.`);afterOrder();return;
  case 'ow':rec(c);sfx('ready',u.group.position);clearUndo();u.ow=true;u.acted=true;u.moved=true;updBar(u);log(`${u.name} is on overwatch`);afterOrder();return;
  case 'swap':if(!CLASS_AB[c.c])return;rec(c);clearUndo();u.cls=c.c;u.cd={};rebuildModel(u);u.acted=true;S.swap=false;popup(u,c.c,'good');log(`${u.name} swaps to ${u.cls}`);afterOrder();return}}
function doUndo(){if(S.busy||S.phase!=='player'||S.auto)return;const s=S.undoStack.pop();if(!s)return;undoRestore(s);if(s.rs!=null){S.R.set(s.rs);S.cmds.length=s.cl}S.undo=S.undoStack[S.undoStack.length-1]||null;sfx('ui');log(`${s.u.name}’s move undone`);S.sel=null;select(s.u)}
function clearUndo(){S.undo=null;S.undoStack=[]}
// Full snapshot of everything a move can change, so undo puts it all back.
function undoSnap(mover){return{u:mover,objIdx:S.objIdx,stage:S.stage,alerted:S.alerted,carrier:S.carrier,extracted:S.extracted,item:S.item,itemFlag:S.item?!!S.item.item:false,
  prog:JSON.parse(JSON.stringify(S.prog)),stats:{...S.stats},credit:{...S.credit},vis:new Set(S.vis),explored:new Set(S.explored),reveals:JSON.parse(JSON.stringify(S.reveals||[])),
  owners:S.info.cps.map(t=>t.owner),units:units.map(u=>({u,x:u.x,z:u.z,rot:u.group.rotation.y,hp:u.hp,down:u.down,gone:u.gone,ow:u.ow,shield:u.shield,stun:u.stun,acted:u.acted,moved:u.moved,seen:u.seen,last:u.last?[...u.last]:null,carry:u.carry,downTurns:u.downTurns,disg:u.disg,kills:u.kills,cd:{...u.cd}}))}}
function undoRestore(s){
  for(const o of s.units){const u=o.u,wasCarry=u.carry;Object.assign(u,{x:o.x,z:o.z,hp:o.hp,down:o.down,gone:o.gone,ow:o.ow,shield:o.shield,stun:o.stun,acted:o.acted,moved:o.moved,seen:o.seen,last:o.last,carry:o.carry,downTurns:o.downTurns,disg:o.disg,kills:o.kills,cd:o.cd});
    place(u);u.group.rotation.y=o.rot;if(!u.rig&&u.lie&&u.cls!=='bot'){u.lie.rotation.x=u.down?-Math.PI/2:0;u.lie.position.y=u.down?.08:0}if(u.ringMesh)u.ringMesh.visible=!u.down;
    if(wasCarry&&!u.carry&&u.carryMesh){u.group.remove(u.carryMesh);u.carryMesh=null}if(!wasCarry&&u.carry&&!u.carryMesh)attachCarry(u);if(u.el)updBar(u)}
  Object.assign(S,{alerted:s.alerted,carrier:s.carrier,extracted:s.extracted,item:s.item,prog:s.prog,stats:s.stats,credit:s.credit,vis:s.vis,explored:s.explored,reveals:s.reveals});
  if(S.item){S.item.item=s.itemFlag;if(S.itemMesh){const p=W(S.item.x,S.item.z);S.itemMesh.position.set(p.x,topY(S.item)+.25,p.z);S.itemMesh.visible=!S.carrier}}
  S.info.cps.forEach((t,i)=>{if(t.owner!==s.owners[i]){if(s.owners[i])setOwner(t,s.owners[i]);else{t.owner=null;t.flag.material.color.set('#999999')}}});
  computeVis();applyFog()}
$('#undoBtn').onclick=doUndo;
function afterOrder(){computeVis();if(checkEnd())return;if(advanceObj())return;
  if(S.sel&&isDone(S.sel)){const nx=squad().find(p=>!isDone(p));if(nx){S.sel=nx;focus(nx)}}refresh();
  if(squad().every(isDone)&&!S.auto){setTimeout(()=>{if(S.phase==='player'&&!S.busy&&!S.auto)endPlayerTurn()},700)}}

/* ---------- actions ---------- */
function face(u,x,z){const dx=x-u.x,dz=z-u.z;if(!dx&&!dz)return Promise.resolve();const to=Math.atan2(dx,dz),from=u.group.rotation.y,d=((to-from+Math.PI*3)%(Math.PI*2))-Math.PI;return tween(130,k=>u.group.rotation.y=from+d*k)}
function alarm(why){if(S.alerted)return;S.alerted=true;sfx('alarm');banner('Spotted!','enemy');log(why||'The enemy is alerted');refresh()}
async function moveAlong(u,p){tallyRoute(u,p);if(u.rig)u.rig.hold_(u.body==='light'?'Run':'Walk',(u.body==='light'?1.25:1.7)/RS());try{await moveSteps(u,p)}finally{if(u.rig)u.rig.release()}
  const t=G[u.z][u.x];if(t.cp&&t.owner!==u.team&&!u.down&&u.cls!=='turret'){setOwner(t,u.team);log(`${u.team==='p'?u.name+' takes':'The enemy takes'} the ${t.cp} command post`);if(u.team==='p')popup(u,'Post taken','good')}
  if(u.carry&&t.exit&&!u.down){S.extracted=true}}
async function moveSteps(u,p){if(u.cls!=='civ'&&(u.team==='p'||u.seen)){const l=p[p.length-1];camTo(u,l?[u,W(l[0],l[1])]:[u])}for(const[x,z]of p){if(u.team==='e'&&u.seen&&camState.follow!==u)camState.follow=u;if(u.down)break;{const st=G[z][x];if(st.obj&&smashable(st)&&u.body==='heavy'){const sh=u.team==='p'||u.seen||S.vis.has(key(x,z));if(sh)await face(u,x,z);mechSmash(u,st,sh);if(sh){computeVis&&u.team==='p'&&computeVis();await sleep(260)}}}if(u.team==='e'&&!u.seen&&!S.vis.has(key(x,z))){u.x=x;u.z=z;place(u);applyFog();enemyPickup(u,G[z][x]);if(await reactions(u))break;continue}await face(u,x,z);{const t0=G[u.z][u.x],t1=G[z][x];
      // vent: shrink into the grate, pop out of the other one
      if(t0.vent&&t0.vent===t1.vent&&u.body==='light'&&Math.abs(x-u.x)+Math.abs(z-u.z)>1){const sc=u.group.scale.clone();if(u.team==='p'||u.seen)sfx('step',u.group.position);await tween(180,k=>u.group.scale.set(sc.x*(1-k*.85),sc.y*(1-k*.85),sc.z*(1-k*.85)));u.group.visible=false;await sleep(120);u.x=x;u.z=z;place(u);u.group.visible=u.team==='p'||u.seen||S.vis.has(key(x,z));await tween(180,k=>u.group.scale.set(sc.x*(.15+k*.85),sc.y*(.15+k*.85),sc.z*(.15+k*.85)));u.group.scale.copy(sc);if(u.team==='p')computeVis();else applyFog();if(await reactions(u))break;continue}
      // winch: hauled straight up the rope, then step onto the roof
      if(t0.winch&&t0.winch.x2===x&&t0.winch.z2===z&&u.body!=='heavy'){const a=u.group.position.clone(),b=W(x,z);b.y=topY(t1);if(u.team==='p'||u.seen)sfx('jump',a);if(u.rig)u.rig.once('Jump_Idle',1/RS());await tween(320,k=>{u.group.position.set(a.x,a.y+(b.y+.35-a.y)*k*k,a.z)});await tween(160,k=>{u.group.position.set(a.x+(b.x-a.x)*k,b.y+.35-.35*k,a.z+(b.z-a.z)*k)});u.x=x;u.z=z;if(u.team==='p'||u.seen)sfx('land',b);if(u.team==='p')computeVis();else applyFog();if(await reactions(u))break;continue}
      if(t0.tunnel&&t1.tunnel&&(S.tunnels||[]).some(tn=>(tn.x1===u.x&&tn.z1===u.z&&tn.x2===x&&tn.z2===z)||(tn.x2===u.x&&tn.z2===u.z&&tn.x1===x&&tn.z1===z))&&Math.abs(x-u.x)+Math.abs(z-u.z)>1){const y0=u.group.position.y;if(u.team==='p'||u.seen)sfx('step',u.group.position);await tween(260,k=>u.group.position.y=y0-k*1.2);u.group.visible=false;await sleep(200);u.x=x;u.z=z;place(u);const y1=u.group.position.y;u.group.position.y=y1-1.2;u.group.visible=u.team==='p'||u.seen||S.vis.has(key(x,z));await tween(260,k=>u.group.position.y=y1-1.2*(1-k));if(u.team==='p')computeVis();else applyFog();if(await reactions(u))break;continue}}const a=u.group.position.clone(),t=G[z][x],b=W(x,z);b.y=topY(t);const far=Math.hypot(b.x-a.x,b.z-a.z)>1.4,dy=Math.abs(b.y-a.y),hop=dy>.3||far,heard=u.team==='p'||u.seen;if(hop&&u.rig)u.rig.once('Jump',1.2/RS());if(hop){if(heard)sfx('jump',u.group.position);setTimeout(()=>{burst(b.clone(),5,0x9a8f80,1.1,.4,-4,1.1,.4);if(heard)sfx('land',b)},(230+dy*160)*SPD)}else if(heard)sfx('step',u.group.position);u.crouch=t.pass==='light'?.55:1;
    await tween(hop?250+dy*160:170,k=>{u.group.position.lerpVectors(a,b,k);if(hop)u.group.position.y+=Math.sin(k*Math.PI)*(.3+dy*.55);});u.x=x;u.z=z;
    if(u.team==='p'){computeVis();if(M.defend&&t.item&&!S.carrier&&S.item===t&&t!==S.itemHome){t.item=false;S.item=S.itemHome;S.itemHome.item=true;const hp=W(S.item.x,S.item.z);S.itemMesh.position.set(hp.x,topY(S.item)+.25,hp.z);popup(u,'Recovered','good');log(`${u.name} recovers the cache and returns it to the lab.`)}
      if(!M.defend&&t.item&&!S.carrier&&S.item===t&&(!M.stages||(curObj()&&curObj().type==='extract'))){S.carrier=u;u.carry=true;t.item=false;updBar(u);popup(u,'Cartridge','good');log(`${u.name} has the cartridge. Get to the exit!`);attachCarry(u)}
      rivalIntel(u,t);if(!S.alerted&&!(u.disg>0)){const sp=foes().find(e=>dist(e,u)<=e.vis&&los(G[e.z][e.x],t));if(sp)alarm(`${u.name} was spotted`)}}
    else{applyFog();enemyPickup(u,t)}
    if(await reactions(u))break}}
function enemyPickup(u,t){if(M.defend&&u.team==='e'&&u.cls!=='bot'&&t.item&&!S.carrier&&S.item===t&&curObj()&&curObj().type==='extract'){S.carrier=u;u.carry=true;t.item=false;updBar(u);log('The enemy has the cache! Stop the carrier.');banner('Cache taken','enemy');attachCarry(u)}}
function attachCarry(u){const c=new THREE.Mesh(new THREE.CylinderGeometry(.1,.1,.3,10),new THREE.MeshBasicMaterial({color:0x7dffd0}));c.position.y=1.15;u.group.add(c);u.carryMesh=c;if(S.itemMesh)S.itemMesh.visible=false}
function dropCarry(u){if(!u.carry)return;u.carry=false;S.carrier=null;if(u.carryMesh)u.group.remove(u.carryMesh);const t=G[u.z][u.x];S.item=t;t.item=true;const p=W(t.x,t.z);S.itemMesh.position.set(p.x,topY(t)+.25,p.z);S.itemMesh.visible=true;log('The cartridge is on the ground. Pick it back up!')}
async function reactions(m){const _r=0;if(m.team==='c')return false;for(const o of units){if(!o.ow||o.down||o.gone||o.team===m.team||o.stun>0)continue;if(m.down)return true;
    if(o.team==='e'&&m.disg>0&&cheb(o,m)>1)continue;if(o.team==='p'&&!S.vis.has(key(m.x,m.z)))continue;const c=hitChance(o,m,-10);if(!c)continue;
    S.reacted=true;o.ow=false;updBar(o);log(`${o.team==='p'?o.name:'Enemy'} overwatch fire!`);await shoot(o,m,o.perks&&o.perks.has('sharp')?10:-10);if(o.team==='p')alarm()}return m.down}
function muzzle(u){if(u.rig&&u.rig.gun)return rigMuzzleWorld(u.rig,new THREE.Vector3());const v=u.group.position.clone();v.y+=u.cls==='turret'?.5:u.body==='heavy'?.62:.58;v.x+=Math.sin(u.group.rotation.y)*.34;v.z+=Math.cos(u.group.rotation.y)*.34;return v}
async function tracer(a,b,hit,col){if(!SPD)return;if(a.rig){a.rig.once('Idle_Shoot',1/RS());if(a.rig.barrels){const br=a.rig.barrels;tween(160,k=>br.rotation.z+=.5)}await sleep(90)}sfx(a.wkey==='shotgun'?'shotgun':['smg','mpistol','lmg','minigun'].includes(a.wkey)?'heavy':'shot',a.group.position);const from=muzzle(a),to=b.group.position.clone();to.y+=.45;if(!hit){to.x+=(Math.random()-.5)*1.2;to.z+=(Math.random()-.5)*1.2;to.y+=.3}
  const ln=new THREE.Line(new THREE.BufferGeometry().setFromPoints([from,to]),new THREE.LineBasicMaterial({color:col,transparent:true}));scene.add(ln);
  const fl=new THREE.Mesh(new THREE.SphereGeometry(.09,8,6),new THREE.MeshBasicMaterial({color:0xfff0a0}));fl.position.copy(from);scene.add(fl);flashLight(from,0xffd27a,1.6,120);
  if(hit)burst(to,6,0xffd27a,2.4,.35,-5,.8,.8);else{const d=to.clone();d.y=Math.max(0,d.y-.5);burst(d,5,0xb8ab96,1.4,.45,-6,1,.6)}
  await tween(150,k=>{ln.material.opacity=1-k;fl.scale.setScalar(1+k)});scene.remove(ln);scene.remove(fl)}
async function shoot(a,b,mod=0){if(a.team==='e'){if(b.aiT!==S.turn){b.aiT=S.turn;b.aiN=0}b.aiN++}if(a.team==='p'||a.seen||b.team==='p'){const pa=a.group.position,pb=b.group.position;camTo(new THREE.Vector3((pa.x+pb.x)/2,0,(pa.z+pb.z)/2),[pa,pb])}await face(a,b.x,b.z);const c=hitChance(a,b,mod),n=a.weapon.burst||1,fl=b.cls!=='turret'&&coverOf(G[b.z][b.x],G[a.z][a.x])===0;let dmg=0,hits=0;
  if(a.team==='e'&&!a.seen){a.group.visible=true;a.el.style.display=''}
  for(let i=0;i<n;i++){const hit=rnd()*100<c;if(hit){hits++;dmg+=a.weapon.dmg/n*(TUNING.combat.damageSpread[0]+rnd()*TUNING.combat.damageSpread[1])}await tracer(a,b,hit,a.team==='p'?0xffd27a:0x8fd8ff);await sleep(50)}
  if(a.team==='p'&&a.op){S.stats.shots++;if(hits)S.stats.hits++}if(a.team==='p')alarm(`${a.name} opened fire`);
  if(n>1)setTimeout(()=>sfx('shell',a.group.position),300);if(hits){if(fl)dmg*=TUNING.combat.flankDamage;damage(b,Math.round(dmg),a,fl)}else{civStray(a,b);popup(b,'Miss','miss');sfx('miss',b.group.position);log(`${a.team==='p'?a.name:b.team==='p'?'Enemy':''} missed`)}rivalAfterShot(a);await sleep(320)}
function damage(u,n,by,fl){if(by&&by.team==='p'&&u.team==='e'&&!u.rival&&u.cls!=='turret'&&u.cls!=='bot')n=Math.round(n*TUNING.combat.gruntDamage);if(u.cls==='bot')n=Math.round(n*TUNING.combat.botDamage);if(u.trait==='fireproof'&&S.dmgKind==='blast')n=Math.round(n/2);/* rivals */if(u.perks&&u.perks.has('jugg'))n=Math.round(n*.85);if(by&&by.perks&&by.perks.has('marksman')&&by.wkey==='sniper'&&G[by.z][by.x].h>G[u.z][u.x].h)n+=10;let left=n;if(u.shield>0){const s=Math.min(u.shield,left);u.shield-=s;left-=s}sfx('hit',u.group&&u.group.position);if(u.team==='p'&&navigator.vibrate)try{navigator.vibrate(35)}catch(e){}flashUnit(u,0xff2a1a);if(n>=35)shake(.12);u.hp=Math.max(0,u.hp-left);popup(u,'−'+n+(fl?' flanked':''),u.team==='p'?'hurt':'');updBar(u);sinceHit(u,n);
  if(u.hp<=0&&!u.down&&u.cls==='bot'){u.down=true;puff(u.group.position.clone(),8,0x3a3430,2);if(M.defend){log('Bot disabled! They will try to repair it.');banner('Bot down')}else{log('The bot is disabled! Repair it to keep going.');banner('Bot disabled','enemy')}updBar(u);return}
  if(u.hp<=0&&!u.down){u.down=true;u.ow=false;if(S.downs&&u.team!=='c')S.downs[u.team==='e'?'e':'p']++;puff(u.group.position.clone(),4,0x9a8f80,.9);if(u.op)S.stats.downs++;if(u.rig)u.rig.setBase('Death');else tween(300,k=>{u.lie.rotation.x=-Math.PI/2*k;u.lie.position.y=.08*k});u.ringMesh.visible=false;if(by&&((by.team==='p'&&u.team==='e')||(by.team==='e'&&u.team==='p')))by.kills=(by.kills||0)+1;rivalDowned(u,by);allyDowned(u);sinceDown(u);if(u.cls==='civ'&&by&&by.team==='p'&&civFaction()===CUR.faction){S.stats.civ=(S.stats.civ||0)+1;log(`${u.name} was one of ours.`)}
    if(u.carry)dropCarry(u);if(u.cls==='turret'){u.gone=true;u.group.visible=false;u.el.remove()}log(u.team==='p'?`${u.name} is down!`:`${u.name} down`)}
  else{if(u.rig)u.rig.once('HitReact',1/RS());if(by)log(`${by.team==='p'?by.name:'Enemy'} hits for ${n}`)}}
async function doObjective(u){const o=curObj(),t=objTargetsNear(u)[0];if(!t)return;if(M.defend){clearUndo();S.busy=true;await face(u,t.x,t.z);const k=key(t.x,t.z),sub=DEF_FAST[o.type]===u.cls?2:1;S.prog[k]=Math.max(0,(S.prog[k]||0)-sub);u.acted=true;S.credit[u.op.id]=(S.credit[u.op.id]||0)+1;popup(u,S.prog[k]?`${S.prog[k]}/${o.need}`:'Undone','good');log(S.prog[k]?`${u.name} sets them back (${S.prog[k]}/${o.need}).`:`${u.name} undoes all their progress.`);S.busy=false;afterOrder();return}if(o.type==='escort'){clearUndo();S.busy=true;await face(u,t.x,t.z);S.prog.bot=(S.prog.bot||0)+(u.cls==='engineer'?2:1);u.acted=true;S.credit[u.op.id]=(S.credit[u.op.id]||0)+1;if(S.prog.bot>=2){const b=S.bot;b.down=false;b.hp=Math.round(b.maxHp*.5);S.prog.bot=0;b.ringMesh.visible=true;updBar(b);popup(b,'Repaired','good');log('The bot is running again.')}else popup(u,'1/2','good');S.busy=false;afterOrder();return}clearUndo();S.busy=true;await face(u,t.x,t.z);const add=(OBJ_FAST[o.type]===u.cls?2:1)+(o.type==='plant'&&u.perks.has('demo')?1:0),k=key(t.x,t.z);S.prog[k]=Math.min(o.need,(S.prog[k]||0)+add);u.acted=true;
  S.credit[u.op.id]=(S.credit[u.op.id]||0)+1;const done=S.prog[k]>=o.need;
  if(t.lamp)await tween(400,kk=>t.lamp.material.color.setHSL(.15+.2*Math.sin(kk*Math.PI),1,.6));
  if(done){if(o.type==='plant'){await explode(t,false);tileGroup.remove(t.objMesh);t.obj=null;const r=new THREE.Mesh(new THREE.BoxGeometry(.7,.15,.7),lam('#2a2622'));const p=W(t.x,t.z);r.position.set(p.x,topY(t)+.07,p.z);tileGroup.add(r)}
    else if(t.lamp)t.lamp.material.color.set(0x7dffb0)}
  popup(u,done?{hack:'Hacked',plant:'Destroyed',repair:'Repaired'}[o.type]:`${S.prog[k]}/${o.need}`,'good');log(done?`${OBJ_VERB[o.type]} complete`:`${u.name} makes progress (${S.prog[k]}/${o.need})`);
  if(o.type!=='repair')alarm('The enemy noticed the tampering');S.busy=false;afterOrder()}
async function explode(t,dmgIt){const b=W(t.x,t.z);sfx('boom',b);setTimeout(()=>sfx('debris',b),180);b.y=topY(t)+.2;const ex=new THREE.Mesh(new THREE.SphereGeometry(1,16,12),new THREE.MeshBasicMaterial({color:0xffa040,transparent:true}));ex.position.copy(b);scene.add(ex);
  flashLight(b.clone().setY(b.y+.6),0xff9a40,4,520);shake(.28);burst(b,22,0xff9a3a,4.5,.7,-9,1.3,1.2);burst(b,12,0x3a3430,3.5,1,-9,1.6,1);puff(b,9,0x5a5550,1.6);
  await tween(420,k=>{ex.scale.setScalar(.2+k*1.3);ex.material.opacity=1-k});scene.remove(ex)}
async function doAbility(u,id,t){tally(u,'abil',id);clearUndo();S.busy=true;S.mode=null;hl.clear();const A=AB[id];
  if(t&&!(t.x===u.x&&t.z===u.z))await face(u,t.x,t.z);
  if(id==='grenade'||id==='emp'){sfx('throw',u.group.position);const a=muzzle(u),b=W(t.x,t.z);b.y=topY(t)+.1;const g=new THREE.Mesh(new THREE.SphereGeometry(.08,8,6),new THREE.MeshBasicMaterial({color:id==='emp'?0x5fd8ff:0x556036}));scene.add(g);
    await tween(480,k=>{g.position.lerpVectors(a,b,k);g.position.y+=Math.sin(k*Math.PI)*1.6});scene.remove(g);
    if(id==='grenade'){for(const tr of S.traps||[])if(tr.type==='barrels'&&trapLive(tr)&&cheb(tr,t)<=1)trapFire(tr,u);explode(t);S.dmgKind='blast';for(const v of units)if(!v.down&&!v.gone&&cheb(v,t)<=1)damage(v,TUNING.abilities.grenade.dmg+(u.perks.has('demo')?TUNING.abilities.grenade.demo:0)+Math.round(rnd()*TUNING.abilities.grenade.spread),v.team==='e'?u:null);S.dmgKind=null;
      for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){const n=tileAt(t.x+dx,t.z+dz);if(n&&(n.obj==='wall'||n.obj==='sheet')){tileGroup.remove(n.objMesh);n.obj=null;n.objMesh=null}}}
    else{const ring=new THREE.Mesh(new THREE.RingGeometry(.2,1.5,32),new THREE.MeshBasicMaterial({color:0x5fd8ff,transparent:true,side:THREE.DoubleSide}));ring.rotation.x=-Math.PI/2;ring.position.copy(b);scene.add(ring);tween(400,k=>{ring.scale.setScalar(.3+k);ring.material.opacity=1-k}).then(()=>scene.remove(ring));
      for(const v of living('e'))if(cheb(v,t)<=1){v.stun=1;v.ow=false;updBar(v);popup(v,'Stunned','good')}}
    alarm();await sleep(420)}
  if(id==='suppress'){const e=unitAt(t.x,t.z);if(e){await tracer(u,e,true,0xffd27a);await tracer(u,e,true,0xffd27a);damage(e,TUNING.abilities.suppress.dmg,u);e.stun=1;e.ow=false;updBar(e);popup(e,'Pinned','good')}alarm()}
  if(id==='resupply'){sfx('reload',u.group.position);const p=unitAt(t.x,t.z);if(p){p.cd={};popup(p,'Resupplied','good');refresh()}}
  if(id==='patch'){const p=units.find(q=>q.team==='p'&&!q.gone&&(q.op||q.ally)&&q.x===t.x&&q.z===t.z);if(p){if(p.down){const sg=u.perks.has('surgeon');p.down=false;p.hp=sg?TUNING.abilities.patch.surgeonRevive:TUNING.abilities.patch.revive;p.moved=false;p.acted=!sg;p.downTurns=0;p.redeploy=false;p.ringMesh.visible=true;if(p.rig){p.rig.setBase('Idle');await sleep(450)}else await tween(280,k=>{p.lie.rotation.x=-Math.PI/2*(1-k);p.lie.position.y=.08*(1-k)});log(`${p.name} is back up. They can move but not act this turn.`)}else p.hp=Math.min(p.maxHp,p.hp+TUNING.abilities.patch.heal);popup(p,'+'+TUNING.abilities.patch.heal,'good');updBar(p)}}
  if(id==='adrenaline'){const p=squad().find(q=>q.x===t.x&&q.z===t.z);if(p){p.moved=false;popup(p,'Adrenaline','good');log(`${p.name} can move again`)}}
  if(id==='surgery'){for(const p of squad())if(!p.down&&dist(p,u)<=TUNING.abilities.surgery.range){p.hp=Math.min(p.maxHp,p.hp+TUNING.abilities.surgery.heal);popup(p,'+'+TUNING.abilities.surgery.heal,'good');updBar(p)}}
  if(id==='dismantle'){const o=unitAt(t.x,t.z);sfx('build',W(t.x,t.z));if(o&&o.cls==='turret'&&o.team===u.team){o.gone=true;o.group.visible=false;if(o.el)o.el.remove();log(`${u.name} dismantles the ${o.name.toLowerCase()}.`)}else if(t.obj==='wall'){t.obj=null;t.fort=false;t.built=null;if(t.objMesh){tileGroup.remove(t.objMesh);t.objMesh=null}log(`${u.name} dismantles the barricade.`)}computeVis();refresh()}
  if(id==='barricade'){sfx('build',W(t.x,t.z));t.obj='wall';t.built=u.team;t.fort=u.perks.has('fortify');objMesh(t);const m=t.objMesh;m.scale.setScalar(.01);await tween(280,k=>m.scale.setScalar(Math.max(.01,k)));log('Barricade up')}
  if(id==='turret'){sfx('build',W(t.x,t.z));const th=u.perks.has('fortify')?TUNING.abilities.turret.fortifyHp:TUNING.abilities.turret.hp;const tu=newUnit({team:'p',name:'Turret',short:'Turret',cls:'turret',body:'turret',hp:th,maxHp:th,move:0,vis:4,weapon:{...WPN.turret},x:t.x,z:t.z});units.push(tu);makeUnitMesh(tu);tu.group.rotation.y=u.group.rotation.y;log('Turret deployed')}
  if(id==='armourup'){const p=unitAt(t.x,t.z)||u;p.shield=TUNING.abilities.armourup.shield;updBar(p);popup(p,'+'+TUNING.abilities.armourup.shield+' shield','good')}
  if(id==='spot'){S.reveals.push({x:t.x,z:t.z,r:3,turns:2});log('Area spotted');rivalSpot(t);const c=new THREE.Mesh(new THREE.RingGeometry(2.8,3,40),new THREE.MeshBasicMaterial({color:0xffd23a,transparent:true,side:THREE.DoubleSide}));c.rotation.x=-Math.PI/2;const p=W(t.x,t.z);c.position.set(p.x,topY(t)+.05,p.z);scene.add(c);tween(900,k=>c.material.opacity=1-k).then(()=>scene.remove(c))}
  if(id==='disguise'){u.disg=u.perks.has('ghost')?TUNING.abilities.disguise.ghostTurns:TUNING.abilities.disguise.turns;updBar(u);popup(u,'Disguised','good')}
  u.cd[id]=A.cd;u.acted=true;if(id!=='disguise'&&['grenade','suppress','emp'].includes(id))u.disg=0;S.busy=false;afterOrder()}

/* ---------- turns ---------- */
async function turretsFire(team){for(const tu of units.filter(x=>x.cls==='turret'&&x.team===team&&!x.down&&!x.gone)){if(tu.stun>0){tu.stun--;continue}
  let best=null;for(const v of living(team==='p'?'e':'p')){if(v.cls==='turret')continue;if(team==='p'&&!v.seen)continue;if(team==='e'&&v.disg>0&&cheb(v,tu)>1)continue;const c=hitChance(tu,v);if(c&&(!best||c>best.c))best={v,c}}
  if(best&&(team==='p'||S.alerted)){if(team==='e')focus(tu);await shoot(tu,best.v);if(checkEnd())return}}}
function startTurnEffects(team){for(const t of S.info.cps){if(t.owner!==team)continue;for(const v of living(team)){if(v.cls==='turret')continue;
    if(t.cp==='health'&&v.hp<v.maxHp){v.hp=Math.min(v.maxHp,v.hp+TUNING.abilities.healthPoint);updBar(v)}if(t.cp==='supply')for(const k in v.cd)v.cd[k]=Math.max(0,v.cd[k]-1)}}
  for(const v of units.filter(x=>x.team===team&&!x.gone)){for(const k in v.cd)v.cd[k]=Math.max(0,v.cd[k]-1);v.ow=false;v.hunk=false;if(v.disg>0)v.disg--;v.moved=v.acted=false;if(v.stun>0&&v.cls!=='turret'){v.moved=v.acted=true;v.stun--}updBar(v)}}
async function endPlayerTurn(){if(S.phase!=='player'||S.over)return;rec({t:'end'});coach('end');clearUndo();mechTurnTick('p');camHomeSave();setPhase('enemy');sinceStart();S.sel=null;S.mode=null;refresh();await alliesAct();if(checkEnd())return;if(!M.defend)await moveBot();if(advanceObj())return;await turretsFire('p');if(checkEnd()||advanceObj())return;await enemyTurn()}
async function enemyTurn(){banner('Enemy turn','enemy');await sleep(800);startTurnEffects('e');for(const e of living('e'))if(e.ghostT>0)e.ghostT--;if(M.defend){topUpAttackers();rivalsFill();assignRoles()}if(M.control){const alive=living('e').filter(x=>x.cls!=='turret'&&x.cls!=='bot').length;topUpAttackers(alive<=2?3:2);ctlRivalReturns();rivalsFill();assignRoles()}
  for(const[t,list]of(S.noReinf?[]:M.stages?(M.stages[S.stage].reinf||[]):(M.reinf||[])))if(t===(M.stages?S.stageTurn:S.turn)){let any=false,cnt=0;for(const[type,x,z]of list){if(cnt>=DF().wave)break;if(unitAt(x,z)||G[z][x].obj)continue;cnt++;const e=spawnEnemy(type,x,z,S.R);e.fresh=true;any=true}if(any){log('Enemy reinforcements have arrived');sinceNote('reinf','Enemy reinforcements arrived');S.alerted=true;applyFog();await sleep(500)}}
  for(const e of [...living('e')]){if(S.over)return;if(e.fresh){e.fresh=false;continue}if(e.cls==='turret'||e.cls==='bot')continue;if(e.moved&&e.acted)continue;await aiAct(e);updBar(e);if(checkEnd())return;if(S.over)return}
  await mechEnemyTraps();if(checkEnd())return;await civTurn();
  await turretsFire('e');if(checkEnd())return;mechTurnTick('e');if(checkEnd())return;if(M.defend){await moveBot();if(advanceObj())return}
  const o=curObj();if(o&&o.type==='hold'&&squad().some(p=>!p.down&&G[p.z][p.x].zone)){S.hold++;log(`Square held (${S.hold}/${o.turns})`)}if(M.control&&ctlTick())return;
  if(advanceObj())return;
  S.turn++;S.stageTurn++;if(S.turnsLeft!=null){S.turnsLeft--;if(S.turnsLeft<=0){if(M.defend)endMission(true);else if(M.control){const C=S.ctl.score;endMission(C.p>C.e,C.p>C.e?'':C.p===C.e?'Time ran out with the score level. The Row stays contested.':'Time ran out and they were ahead.')}else endMission(false,'Out of time. The enemy held the line.');return}if(S.turnsLeft<=2)log(M.defend?`Hold on! ${S.turnsLeft} turn${S.turnsLeft>1?'s':''} to go.`:`${S.turnsLeft} turn${S.turnsLeft>1?'s':''} left to complete the objective!`)}S.reveals=S.reveals.filter(r=>--r.turns>0);startTurnEffects('p');redeployDowned();if(checkEnd())return;setPhase('player');computeVis();banner('Your turn');coach('turn');
  S.sel=squad().find(p=>!isDone(p))||squad().find(p=>!p.down)||null;if(!camHomeRestore())focus(S.sel);refresh();sinceShow()}
function redeployDowned(){for(const u of (M.control?units.filter(q=>q.team==='p'&&!q.gone&&(q.op||q.ally)):squad())){if(!u.down)continue;u.downTurns=(u.downTurns||0)+1;if(u.op&&u.op.guest){updBar(u);if(u.downTurns===2)log('Mara Quill is still down. Revive her next turn or the breakout fails.');continue}if(u.downTurns<(M.control?2:3)&&!u.redeploy){updBar(u);continue}u.redeploy=false;
    const free=S.info.spawns.filter(t=>!unitAt(t.x,t.z,u));let t=free[0];if(!t){let best=null;for(const row of G)for(const c of row){if(c.type==='water'||c.obj||c.pass||unitAt(c.x,c.z,u))continue;const d=Math.min(...S.info.spawns.map(s2=>dist(s2,c)));if(!best||d<best.d)best={c,d}}t=best&&best.c}if(!t)continue;
    u.down=false;u.downTurns=0;u.hp=Math.round(u.maxHp*.5);u.shield=0;u.x=t.x;u.z=t.z;place(u);if(u.rig)u.rig.setBase('Idle');else{u.lie.rotation.x=0;u.lie.position.y=0}u.ringMesh.visible=true;u.moved=false;u.acted=true;updBar(u);popup(u,'Redeployed','good');log(`${u.name} redeploys at the drop point with half health. Move only this turn.`)}}
function topUpAttackers(max){const st=M.stages[S.stage];const alive=living('e').filter(x=>x.cls!=='turret'&&x.cls!=='bot').length;let n=Math.min((st.size||6)+(S.rivalsOn?1:0)-alive,max??Math.max(1,DF().wave));let any=false;
  for(const[x,z]of S.espawns){if(n<=0)break;if(unitAt(x,z)||G[z][x].obj)continue;const type=st.pool[S.poolIdx++%st.pool.length];const e=spawnEnemy(type,x,z,S.R);e.fresh=max!==99;n--;any=true}if(any&&max!==99){log('Enemy reinforcements are pushing in.');applyFog()}}
function objSpots(){const o=curObj();if(!o)return[];if(o.type==='control'){const z=ctlZone();return[G[z.z][z.x]]}if(o.type==='escort')return S.bot?[S.bot]:[];if(o.type==='extract')return S.carrier?S.info.exits:(S.item?[S.item]:[]);if(o.targets)return o.targets.filter(([x,z])=>(S.prog[key(x,z)]||0)<o.need).map(([x,z])=>G[z][x]);return[]}
function assignRoles(){const o=curObj(),sp=objSpots();const att=living('e').filter(x=>x.cls!=='turret'&&x.cls!=='bot');for(const e of att)e.role=e.body==='light'?'flank':'escort';if(!sp.length)return;
  const fast={plant:'soldier',repair:'engineer',hack:'operative'}[o.type];const d=e=>Math.min(...sp.map(t=>dist(e,t)))-(e.cls===fast?3:0)-(o.type==='escort'&&S.bot&&S.bot.down&&e.cls==='engineer'?4:0);
  if(S.carrier&&S.carrier.team==='e')S.carrier.role='push';att.filter(e=>e.role!=='push').sort((a,b)=>d(a)-d(b)).slice(0,o.type==='control'?4:o.type==='extract'&&S.carrier?1:2).forEach(e=>e.role='push')}
async function aiWork(e,o,t){await face(e,t.x,t.z);const k=key(t.x,t.z),fast={plant:'soldier',repair:'engineer',hack:'operative'}[o.type];S.prog[k]=Math.min(o.need,(S.prog[k]||0)+(e.cls===fast?2:1));e.acted=true;
  if(S.vis.has(k)){popup(e,`${S.prog[k]}/${o.need}`,'hurt')}log(`The enemy is working on the objective (${S.prog[k]}/${o.need}).`);sinceNote('obj:'+k,`Enemy work on the objective: ${S.prog[k]}/${o.need}`);if(t.lamp)t.lamp.material.color.set(0xff5a2a);
  if(S.prog[k]>=o.need){if(o.type==='plant'){await explode(t,false);if(t.objMesh)tileGroup.remove(t.objMesh);t.obj=null}else if(t.lamp)t.lamp.material.color.set(0x7dffb0);banner('Objective lost','enemy');sinceNote('objlost:'+k,'Objective lost');advanceObj()}}
async function pushAct(e){const o=curObj();if(!o)return;if(o.type==='control')return ctlPushAct(e);
  if(o.type==='extract'){if(e.carry){const far=reach(e,60);let best=null;for(const t of S.info.exits){const k=key(t.x,t.z);if(far.d.has(k)&&(!best||far.d.get(k)<far.d.get(key(best.x,best.z))))best=t}if(best){await moveAlong(e,pathTo(far,best.x,best.z).slice(0,e.move));if(S.extracted&&!e.down){advanceObj()}}return}
    if(S.item&&!S.carrier){const far=reach(e,60),k=key(S.item.x,S.item.z);if(far.d.has(k)){await moveAlong(e,pathTo(far,S.item.x,S.item.z).slice(0,e.move));return}}return aiShootOrMove(e)}
  if(o.type==='escort'&&S.bot){const b=S.bot;if(cheb(e,b)<=1){if(b.down){await face(e,b.x,b.z);S.prog.ebot=(S.prog.ebot||0)+(e.cls==='engineer'?2:1);e.acted=true;if(S.prog.ebot>=2){b.down=false;b.hp=Math.round(b.maxHp*.5);S.prog.ebot=0;updBar(b);log('They got the bot running again.')}else log('The enemy is repairing the bot.');return}const bs=bestShot(e);if(bs&&bs.c>=30)await shoot(e,bs.t);return}
    const r=reach(e);let pick=null,bs=1e9;for(const k of r.d.keys()){const[x,z]=k.split(',').map(Number);if(Math.max(Math.abs(x-b.x),Math.abs(z-b.z))>1)continue;const sc=r.d.get(k)-coverHere(x,z)*2;if(sc<bs){bs=sc;pick=[x,z]}}
    if(pick){await moveAlong(e,pathTo(r,pick[0],pick[1]));if(!e.down&&b.down&&cheb(e,b)<=1&&!e.acted)return pushAct(e);const sh=bestShot(e);if(sh&&sh.c>=30&&!e.acted)await shoot(e,sh.t);return}return approach(e,b)}
  const sp=objSpots();if(!sp.length)return aiShootOrMove(e);const t=sp[0];if(cheb(e,t)<=1){await aiWork(e,o,t);return}
  const r=reach(e);let pick=null,bs=1e9;for(const k of r.d.keys()){const[x,z]=k.split(',').map(Number);if(Math.max(Math.abs(x-t.x),Math.abs(z-t.z))>1)continue;const sc=r.d.get(k)-coverHere(x,z)*2;if(sc<bs){bs=sc;pick=[x,z]}}
  if(pick){await moveAlong(e,pathTo(r,pick[0],pick[1]));if(!e.down&&cheb(e,t)<=1&&curObj()===o)await aiWork(e,o,t);return}return approach(e,t)}
function coverHere(x,z){const t=G[z][x];let c=0;for(const p of squad())if(!p.down)c+=coverOf(t,G[p.z][p.x]);return c}
async function approach(e,t){const far=reach(e,60),best=[...far.d.keys()].map(k=>k.split(',').map(Number)).sort((a,b)=>Math.hypot(a[0]-t.x,a[1]-t.z)-Math.hypot(b[0]-t.x,b[1]-t.z))[0];if(best){await moveAlong(e,pathTo(far,best[0],best[1]).slice(0,e.move))}if(!e.down){const sh=bestShot(e);if(sh&&sh.c>=30)await shoot(e,sh.t)}}
async function aiShootOrMove(e){const sh=bestShot(e);if(sh&&sh.c>=40){await shoot(e,sh.t);return}const sp=objSpots();if(sp.length)return approach(e,sp[0])}
function knownTargets(e){return living('p').filter(p=>p.cls==='turret'||!(p.disg>0)||cheb(p,e)<=1)}
function bestShot(e){let best=null;for(const t of knownTargets(e)){const c=hitChance(e,t);if(!c)continue;const s=c+(t.hp<40?15:0)+(t.carry?20:0)+(t.cls==='turret'?-10:0)+(t.cls==='bot'?(t.down?-60:-25):0)+(e.trait==='vengeful'&&t.op&&e.nemesis===t.op.id?25:0)+skillAim(e,t);if(!best||s>best.s)best={t,c,s}}return best}
// Difficulty: Hard focuses the weakest, most exposed or already-hit operative; Easy spreads its fire and wobbles.
function skillAim(e,t){const K=SK();let s=0;const hit=t.aiT===S.turn?t.aiN||0:0;if(K.focus&&t.team==='p'&&t.cls!=='turret'){s+=(1-t.hp/t.maxHp)*K.focus+(coverOf(G[t.z][t.x],G[e.z][e.x])===0?K.focus*.5:0)+(hit?K.focus*.5:0)}if(K.spread)s-=hit*K.spread;if(K.noise)s+=rnd()*K.noise;return s}
async function aiAct(e){const K=SK();
  if((M.defend||M.control)&&e.role==='push'){if(e.seen)focus(e);await sleep(e.seen?260:60);if(e.stun>0)return;await pushAct(e);return}
  if(!S.alerted){const sp=living('p').find(p=>p.cls!=='turret'&&!(p.disg>0)&&dist(e,p)<=e.vis&&los(G[e.z][e.x],G[p.z][p.x]));if(sp){alarm(`${sp.name} has been spotted`)}else return}
  if(e.seen)focus(e);await sleep(e.seen?280:60);
  if(e.leader){const ex=S.info.exits;if(!ex.length)return;const far=reach(e,40);let best=null;for(const t of ex){if(far.d.has(key(t.x,t.z))&&(!best||far.d.get(key(t.x,t.z))<far.d.get(key(best.x,best.z))))best=t}
    if(best){const p=pathTo(far,best.x,best.z).slice(0,e.move);await moveAlong(e,p);if(G[e.z][e.x].exit&&!e.down){endMission(false,'The cell leader reached the boats and got away.');return}}
    else{const b=bestShot(e);if(b)await shoot(e,b.t)}return}
  if(K.retreat&&e.rival&&e.hp<e.maxHp*K.retreat&&!e.retreated&&await aiRetreat(e))return;
  if(e.cls==='medic'&&K.revive&&await aiRevive(e))return;
  if(e.cls==='medic'){const hurt=living('e').filter(a=>a!==e&&a.cls!=='turret'&&a.hp<a.maxHp*.6).sort((a,b)=>a.hp-b.hp)[0];
    if(hurt){const r=reach(e);let spot=null;for(const k of r.d.keys()){const[x,z]=k.split(',').map(Number);if(Math.max(Math.abs(x-hurt.x),Math.abs(z-hurt.z))<=1){spot=[x,z];break}}
      if(spot){await moveAlong(e,pathTo(r,spot[0],spot[1]));if(e.down)return;await face(e,hurt.x,hurt.z);const heal=e.trait==='surgeon'?hurt.maxHp:TUNING.ai.medicHeal;hurt.hp=Math.min(hurt.maxHp,hurt.hp+heal);updBar(hurt);if(hurt.seen)popup(hurt,'+'+(e.trait==='surgeon'?'full':TUNING.ai.medicHeal),'good');return}}}
  if(e.cls==='engineer'&&!e.built){const spots=D4.map(([dx,dz])=>tileAt(e.x+dx,e.z+dz)).filter(t=>t&&t.type!=='water'&&!t.obj&&!t.cp&&!unitAt(t.x,t.z)&&!botRoute().has(key(t.x,t.z)));if(spots.length&&bestShot(e)){const t=spots[0];e.built=true;const tu=spawnEnemy('turret',t.x,t.z,S.R);tu.fresh=false;if(e.trait==='fortify'){tu.hp+=TUNING.rivals.fortifyTurret;tu.maxHp+=TUNING.rivals.fortifyTurret}tu.moved=tu.acted=true;applyFog();if(tu.seen)log('An enemy engineer deployed a turret');return}}
  let b=bestShot(e);const thr=e.type==='marksman'?TUNING.ai.shootAtMarksman:TUNING.ai.shootAt;
  if(b&&b.c>=thr){await shoot(e,b.t);return}
  const r=reach(e),ps=knownTargets(e);if(!ps.length)return;let pick=null,bs=-1e9;const ox=e.x,oz=e.z;
  for(const k of r.d.keys()){const[x,z]=k.split(',').map(Number);e.x=x;e.z=z;let shot=0,flank=0;for(const t of ps){const c=hitChance(e,t);if(c>shot){shot=c;flank=coverOf(G[t.z][t.x],G[z][x])===0?1:0}}
    let cov=2;for(const t of ps)cov=Math.min(cov,coverOf(G[z][x],G[t.z][t.x]));const near=Math.min(...ps.map(t=>dist(e,t)));const tl=G[z][x];
    let sc=shot+cov*TUNING.ai.coverWeight+tl.h*TUNING.ai.heightWeight+rnd()*4;if(e.fallback&&M.stages){const fr=M.stages[S.stage].front;if(fr!=null&&z>fr)sc-=(z-fr)*6}sc+=e.type==='marksman'?Math.min(near,7)*1.2:e.type==='infiltrator'?flank*22*K.flank-near*2:-near*1.6+(K.flank>1?flank*20*(K.flank-1):0);
    if(tl.cp&&tl.owner!=='e')sc+=14;if(tl.zone&&curObj()&&curObj().type==='hold')sc+=10;const ct=S.carrier;if(ct)sc-=dist({x,z},ct)*1.5;sc+=objectiveGuard(x,z);
    if(sc>bs){bs=sc;pick=[x,z]}}
  e.x=ox;e.z=oz;if(pick&&!(pick[0]===ox&&pick[1]===oz))await moveAlong(e,pathTo(r,pick[0],pick[1]));if(e.down)return;
  b=bestShot(e);if(b&&b.c>=TUNING.ai.shootAfterMove)await shoot(e,b.t);else if(K.ow==='always'||(coverOf(G[e.z][e.x],G[ps[0].z][ps[0].x])>=1&&(K.ow>=1||rnd()<K.ow))){e.ow=true;updBar(e)}}
// Hard: a badly hurt rival pulls back to the best cover away from your squad, once, and shoots if it still can.
async function aiRetreat(e){const ps=knownTargets(e);if(!ps.length)return false;const r=reach(e),ox=e.x,oz=e.z;let pick=null,bs=-1e9;
  for(const k of r.d.keys()){const[x,z]=k.split(',').map(Number);if(G[z][x].trapZone)continue;let cov=2;for(const t of ps)cov=Math.min(cov,coverOf(G[z][x],G[t.z][t.x]));const near=Math.min(...ps.map(t=>Math.hypot(t.x-x,t.z-z)));const sc=cov*20+Math.min(near,8)*2;if(sc>bs){bs=sc;pick=[x,z]}}
  if(!pick||(pick[0]===ox&&pick[1]===oz))return false;e.retreated=true;await moveAlong(e,pathTo(r,pick[0],pick[1]));if(e.down)return true;if(e.seen)log(`${e.name} pulls back to cover.`);const b=bestShot(e);if(b&&b.c>=TUNING.ai.shootAt)await shoot(e,b.t);return true}
// Hard: medics get a downed rival back on their feet before anything else.
async function aiRevive(e){const dn=units.filter(a=>a.team==='e'&&a.rival&&a.down&&!a.gone);if(!dn.length)return false;const r=reach(e);let spot=null,who=null,bd=1e9;
  for(const a of dn)for(const k of r.d.keys()){const[x,z]=k.split(',').map(Number);if(Math.max(Math.abs(x-a.x),Math.abs(z-a.z))<=1&&r.d.get(k)<bd){bd=r.d.get(k);spot=[x,z];who=a}}
  if(!spot)return false;if(spot[0]!==e.x||spot[1]!==e.z)await moveAlong(e,pathTo(r,spot[0],spot[1]));if(e.down||!who.down)return true;await face(e,who.x,who.z);
  who.down=false;who.hp=TUNING.abilities.patch.revive;who.moved=who.acted=true;who.retreated=false;who.ringMesh.visible=true;if(who.rig)who.rig.setBase('Idle');else{who.lie.rotation.x=0;who.lie.position.y=0}updBar(who);e.acted=true;
  if(who.seen){popup(who,'Revived','hurt')}log(`The enemy medic gets ${who.seen?who.name:'someone'} back up.`);sinceNote('rev:'+who.nid+':'+S.turn,`${who.name} was revived`);return true}
function objectiveGuard(x,z){const o=curObj();if(o&&o.type==='escort'&&S.bot)return -Math.hypot(S.bot.x-x,S.bot.z-z)*.5;if(!o||!o.targets)return 0;let s=0;for(const[tx,tz]of o.targets)if((S.prog[key(tx,tz)]||0)<o.need)s-=Math.hypot(tx-x,tz-z)*.6;return s}

/* ---------- end ---------- */
function checkEnd(){if(S.over)return true;if(S.prisoner&&S.prisoner.down&&(S.prisoner.downTurns||0)>=3){endMission(false,'Mara Quill was left behind. Without her, the breakout is over.');return true}if(!squad().some(p=>!p.down)){endMission(false,'The whole squad is down.');return true}return false}
function endMission(won,why){if(S.over)return;S.over=true;coachHide();sinceHide();setPhase('over');applyFog();refresh();
  const f=CUR.faction,m=M,res=[];let recruit=null;
  for(const u of squad()){const op=SAVE.roster[f].find(o=>o.id===u.op.id);if(!op)continue;const before=lvlOf(op.xp);
    let xp=won?m.xp:25;xp+=u.kills*15+(S.credit[op.id]||0)*25;if(won&&S.info.cps.length&&S.info.cps.every(t=>t.owner==='p'))xp+=20;xp=Math.max(0,xp-(S.stats.civ||0)*5);
    op.xp+=xp;const after=lvlOf(op.xp);if(won&&u.down)op.injured=2;res.push({op,xp,before,after,kills:u.kills,down:u.down})}
  for(const op of SAVE.roster[f])if(op.injured>0)op.injured--;
  if(won&&CUR.mi<0&&CUR.op){const oi=CAMPAIGN[f].indexOf(CUR.op);if(oi>=0&&oi>=(SAVE.opProg[f]||0))SAVE.opProg[f]=oi+1}
  if(won&&CUR.mi>=0){if(CUR.mi>=SAVE.prog[f]){SAVE.prog[f]=CUR.mi+1;if(m.recruit&&RECRUITS[m.recruit]){recruit=RECRUITS[m.recruit];SAVE.roster[f].push(mkOp(recruit))}}}
  const par=PAR[m.id]||8,third=m.defend?S.stage===0:S.turn<=par,stars=won?1+(S.stats.downs===0?1:0)+(third?1:0):0;if(won)SAVE.stars[m.id]=Math.max(SAVE.stars[m.id]||0,stars);
  const summary={stars,par,third,defend:!!m.defend,turns:S.turn,downs:S.stats.downs,acc:S.stats.shots?Math.round(S.stats.hits/S.stats.shots*100):null,kills:res.reduce((a,r)=>a+r.kills,0),civ:S.stats.civ||0,ctl:M.control?{...S.ctl.score}:null};
  summary.rivals=rivalsEnd(won,res.length?Math.round(res.reduce((a,r)=>a+r.xp,0)/res.length):0);persist();sfx(won?'win':'lose');
  S.result={won:!!won,why:why||''};replaySave(won);if(!S.auto)setTimeout(()=>viewDebrief(won,why,res,recruit,summary),1300);banner(won?'Mission complete':'Mission failed',won?'':'enemy')}
function viewDebrief(won,why,res,recruit,sm){const f=CUR.faction,m=M;
  $('#v-debrief').innerHTML=`<h2 class="vh"><small>${m.title}</small>${won?'Mission complete':'Mission failed'}</h2>
  <div class="debrief-say">${speakerFig(m,f,'debrief-art')}<div class="story"><p>${won?(typeof m.debrief==='string'?m.debrief:m.debrief[f]):why+' Regroup and try again: everyone still keeps some of the experience they earned.'}</p></div></div>
  ${won?`<div class="stars"><b>${starStr(sm.stars)}</b><ul><li class="ok">Mission complete</li><li class="${sm.downs===0?'ok':''}">Nobody went down${sm.downs?` (${sm.downs} did)`:''}</li><li class="${sm.third?'ok':''}">${sm.defend?'The first line never fell':`Done within ${sm.par} turns (you took ${sm.turns})`}</li></ul></div>`:''}
  ${rivalsDebrief(sm)}${ctlDebriefLine(sm)}${sm.civ?`<p class="small">${sm.civ} of your own people hit by your fire: −${sm.civ*5} XP each.</p>`:''}<p class="small">${sm.kills} enemies downed${sm.acc!==null?`, ${sm.acc}% of attacks landed`:''}.</p>
  <div class="dlist">${res.map(r=>{const l=r.after,nx=LEVELS[l]||null,pr=nx?Math.round((r.op.xp-LEVELS[l-1])/(nx-LEVELS[l-1])*100):100;const unl=[];for(let L=r.before+1;L<=r.after;L++){CLASS_AB[r.op.cls].forEach((a,i)=>{if(AB_LVL[i]===L)unl.push(AB[a].name)});if(L===3)unl.push('+1 move')}
    return `<div class="dcard"><div class="pf">${opPortrait(r.op)}</div><div class="oc"><b>${esc(r.op.name)} <i>Lv ${l}</i></b><span>+${r.xp} XP${r.kills?`, ${r.kills} kill${r.kills>1?'s':''}`:''}${r.down&&won?', injured':''}</span><div class="xp"><s style="width:${pr}%"></s></div>${r.after>r.before?`<p class="lvup">Level up!${unl.length?' Unlocked '+unl.join(', ')+'.':''} New perk to choose in the Roster.</p>`:''}</div></div>`}).join('')}</div>
  ${recruit?`<div class="recruit"><div class="pf">${portraitHTML(recruit)}</div><div><b>New recruit: ${esc(recruit.name)}</b><span>${BODY[recruit.body].label} ${recruit.cls} “${esc(recruit.callsign)}”</span></div></div>`:''}
  ${won&&SAVE.prog[f]>=4&&CUR.mi===3?`<div class="epi"><b>Campaign complete</b><p>${EPILOGUE[f]}</p></div>`:''}
  <div class="row"><button type="button" class="go" id="cont">Continue</button>${won?'':'<button type="button" class="btn" id="retry">Retry mission</button>'}${replayLoad(f)?'<button type="button" class="btn" id="watchRep">Watch the replay</button>':''}</div>`;
  $('#cont').onclick=viewCamp;if(!won)$('#retry').onclick=viewBrief;if($('#watchRep'))$('#watchRep').onclick=()=>watchReplay(f,()=>show('debrief'));show('debrief')}
/* Watch the replay: the whole mission again with no fog, at 1, 2 or 4 times
   speed, with a turn scrubber. Seeking replays instantly up to that turn. */
function repBar(html){const b=$('#repBar');b.innerHTML=html;b.hidden=false;return b}
async function watchReplay(f,back,R){R=R||replayLoad(f);if(!R)return;const maxT=Math.max(1,R.turns||1,...R.cmds.map(c=>c.turn||1));let target=0,exit=false;REPLAY.rate=1;
  const draw=()=>{repBar(`<div class="rb-top"><b>Replay</b><span id="rbTurn">Turn 1 of ${maxT}</span><button type="button" class="btn" id="rbExit">Exit</button></div>
    <input type="range" id="rbScrub" min="1" max="${maxT}" step="1" value="1" aria-label="Turn">
    <div class="rb-speed">${[1,2,4].map(r=>`<button type="button" class="btn${REPLAY.rate===r?' pri':''}" data-r="${r}">${r}×</button>`).join('')}</div>`);
    const b=$('#repBar');b.querySelectorAll('[data-r]').forEach(x=>x.onclick=()=>{REPLAY.rate=+x.dataset.r;b.querySelectorAll('[data-r]').forEach(y=>y.classList.toggle('pri',y===x));if(S&&S.auto)setPhase(S.phase)});
    $('#rbExit').onclick=()=>{exit=true;REPLAY.stop=true;SPD=0};
    $('#rbScrub').onchange=e=>{target=+e.target.value;REPLAY.stop=true;SPD=0}};
  const sync=()=>{const t=$('#rbTurn'),sc=$('#rbScrub');if(t&&S)t.textContent=`Turn ${S.turn} of ${maxT}`;if(sc&&S&&document.activeElement!==sc)sc.value=S.turn};
  draw();show('game');const iv=setInterval(sync,250);
  try{for(;;){await runReplay(R,{rate:REPLAY.rate,until:target,noFog:true,onCmd:sync});if(exit)break;if(REPLAY.stop){REPLAY.stop=false;continue}
      sync();const b=$('#repBar');b.insertAdjacentHTML('beforeend',`<p class="rb-end">${R.won?'Mission complete':'Mission failed'}. <button type="button" class="btn" id="rbAgain">Watch again</button></p>`);
      const again=await new Promise(res=>{$('#rbAgain').onclick=()=>res(true);$('#rbExit').onclick=()=>res(false)});if(!again)break;target=0;draw()}}
  catch(e){console.warn('replay failed',e);toast('The replay couldn’t be played back.')}
  finally{clearInterval(iv);$('#repBar').hidden=true;sandboxOut();back()}}

/* ---------- input + loop ---------- */
const ray=new THREE.Raycaster(),mv=new THREE.Vector2();
function pickAt(cx,cy){const r=renderer.domElement.getBoundingClientRect();mv.set((cx-r.left)/r.width*2-1,-(cy-r.top)/r.height*2+1);ray.setFromCamera(mv,cam);
  let first=null;for(const h of ray.intersectObjects(scene.children,true)){const ud=h.object.userData;if(!h.object.visible)continue;if(ud.unit&&!ud.unit.gone&&(ud.unit.team==='p'||ud.unit.seen))return{unit:ud.unit};if(ud.tile&&h.object.parent===hl)return{tile:ud.tile};if(ud.tile&&!first)first=ud.tile}return first?{tile:first}:{}}
function zoomCam(f){camState.zoom=Math.max(.55,Math.min(2.4,camState.zoom*f))}
function rotateCam(d){if(S.phase!=='player')S.camMoved=true;const from=camState.angle,to=from+d*Math.PI/2;tween(320,k=>camState.angle=from+(to-from)*ease(k))}
const setCtl=()=>{$('#spd').textContent=speedLabel();$('#sinceT').textContent='Turn summary: '+(SAVE.settings.since?'On':'Off');$('#snd').textContent='Sound: '+(SAVE.settings.sound?'On':'Off')};
$('#spd').onclick=()=>{cycleSpeed();setCtl()};$('#sinceT').onclick=()=>{SAVE.settings.since=!SAVE.settings.since;persist();setCtl();if(!SAVE.settings.since)sinceHide()};
$('#snd').onclick=()=>{SAVE.settings.sound=!SAVE.settings.sound;persist();setCtl();sfx('ui');playMusic(CUR.faction)};setCtl();
$('#rotR').onclick=()=>rotateCam(1);
$('#since').onclick=sinceHide;
/* Keyboard (laptops). 1 to 4 pick operatives, Q W E R the action buttons in
   order, F aims at the best shot and fires on a second press, Esc backs out,
   Space or Enter ends the turn (same confirm as the button), Z undoes, arrows
   or Shift+WASD pan, + and - zoom, [ and ] rotate. Key labels only appear once
   a key has been pressed, and vanish again on the next touch. */
const ACT_KEYS=['q','w','e','r'];
function keyHints(){const kb=(t)=>`<kbd class="kb" aria-hidden="true">${t}</kbd>`;
  $('#roster').querySelectorAll('.ch').forEach((b,i)=>{if(i<4&&!b.querySelector('.kb'))b.insertAdjacentHTML('beforeend',kb(i+1))});
  $('#detail').querySelectorAll('.acts .act').forEach((b,i)=>{if(i<4&&!b.querySelector('.kb'))b.insertAdjacentHTML('beforeend',kb(ACT_KEYS[i].toUpperCase()))});
  const f=$('#detail [data-a="fire"]');if(f&&!f.querySelector('.kb'))f.insertAdjacentHTML('beforeend',kb('F'));
  const e=$('#endTurn');if(e&&!e.querySelector('.kb'))e.insertAdjacentHTML('beforeend',kb('Space'))}
function panCam(dx,dz){camState.follow=null;if(S.phase!=='player')S.camMoved=true;const a=camState.angle,st=1.6/camState.zoom,tg=camState.target;tg.x+=(dx*Math.cos(a)+dz*Math.sin(a))*st;tg.z+=(-dx*Math.sin(a)+dz*Math.cos(a))*st;tg.x=Math.max(-NX/2-2,Math.min(NX/2+2,tg.x));tg.z=Math.max(-NZ/2-2,Math.min(NZ/2+2,tg.z))}
function fireKey(){const f=$('#detail [data-a="fire"]');if(f){f.click();return}const u=S.sel;if(!u||u.down||u.acted||S.phase!=='player'||S.busy)return;
  const best=living('e').filter(e=>e.seen&&!e.down).map(e=>({e,c:hitChance(u,e)})).filter(o=>o.c>0).sort((a,b)=>b.c-a.c)[0];if(best){S.mode=null;S.aim=best.e;sfx('ui');refresh()}else log(`${u.name} has no shot from here.`)}
function escKey(){if(!$('#menuSheet').hidden){$('#menuSheet').hidden=true;return}if(!$('#miniWrap').hidden){$('#miniWrap').hidden=true;return}if(S.sheet){openSheet(null);return}if(!$('#since').hidden){sinceHide();return}
  if(S.aim){S.aim=null;refresh();return}if(S.mode){S.mode=null;refresh();return}if(S.swap){S.swap=false;refresh();return}}
document.addEventListener('keydown',e=>{if(document.body.dataset.view!=='game'||!S||!M||e.ctrlKey||e.metaKey||e.altKey)return;const tg=e.target;if(tg&&(tg.tagName==='INPUT'||tg.tagName==='TEXTAREA'||tg.isContentEditable))return;
  const k=e.key.length===1?e.key.toLowerCase():e.key;let done=true;document.body.classList.add('kbd');
  if(k==='Escape')escKey();
  else if(!$('#menuSheet').hidden)done=false;
  else if(k==='ArrowLeft'||(e.shiftKey&&k==='a'))panCam(-1,0);else if(k==='ArrowRight'||(e.shiftKey&&k==='d'))panCam(1,0);else if(k==='ArrowUp'||(e.shiftKey&&k==='w'))panCam(0,-1);else if(k==='ArrowDown'||(e.shiftKey&&k==='s'))panCam(0,1);
  else if(k==='+'||k==='=')zoomCam(1.15);else if(k==='-'||k==='_')zoomCam(1/1.15);else if(k==='[')rotateCam(-1);else if(k===']')rotateCam(1);
  else if(S.phase!=='player'||S.busy||S.over||S.auto)done=false;
  else if(k>='1'&&k<='4'){const p=squad()[+k-1];if(p)select(p)}
  else if(ACT_KEYS.includes(k)){const b=$('#detail').querySelectorAll('.acts .act')[ACT_KEYS.indexOf(k)];if(b&&!b.disabled)b.click()}
  else if(k==='f')fireKey();else if(k==='z'){if(S.undo)doUndo()}
  else if(k===' '||k==='Enter'){if(tg&&tg.blur)tg.blur();endTurnTap()}
  else done=false;
  if(done)e.preventDefault()});
document.addEventListener('pointerdown',e=>{if(e.pointerType!=='mouse')document.body.classList.remove('kbd')},true);
$('#roofBtn').onclick=()=>{window.ROOFS_LIFTED=!window.ROOFS_LIFTED;$('#roofBtn').setAttribute('aria-pressed',String(!!window.ROOFS_LIFTED));toast(window.ROOFS_LIFTED?'Roofs see-through':'Roofs back on')};
$('#menuBtn').onclick=()=>{$('#menuSheet').hidden=false;$('#logList').innerHTML=(S.logHist||[]).slice().reverse().map(t=>`<li>${esc(t)}</li>`).join('')||'<li>No messages yet.</li>'};
$('#menuClose').onclick=()=>$('#menuSheet').hidden=true;$('#menuSheet').addEventListener('click',e=>{if(e.target.id==='menuSheet')$('#menuSheet').hidden=true});
$('#objPill').onclick=()=>openSheet(S.sheet==='obj'?null:'obj');
$('#mapBtn').onclick=()=>{const w=$('#miniWrap');w.hidden=!w.hidden;if(!w.hidden)drawMini()};
{let sy=null;const sh=$('#sheet');sh.addEventListener('touchstart',e=>{sy=e.touches[0].clientY},{passive:true});sh.addEventListener('touchend',e=>{if(sy!=null&&e.changedTouches[0].clientY-sy>40)openSheet(null);sy=null},{passive:true});sh.addEventListener('click',e=>{if(e.target.closest('.grab'))openSheet(null)})}
function bindInput(){const cv=renderer.domElement,ptrs=new Map();let drag=null,pinch=null;
  let hold=null;cv.addEventListener('pointerdown',e=>{cv.setPointerCapture(e.pointerId);ptrs.set(e.pointerId,{x:e.clientX,y:e.clientY});if(ptrs.size===1){drag={x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY,moved:false};clearTimeout(hold);const hx=e.clientX,hy=e.clientY;hold=setTimeout(()=>{if(!drag||drag.moved||ptrs.size!==1)return;const h=pickAt(hx,hy);const html=h.unit?unitTip(h.unit):h.tile?tileTip(h.tile):'';if(html){drag.held=true;showTip(html,hx,hy-10)}},450)}else clearTimeout(hold);
    if(ptrs.size===2){const[a,b]=[...ptrs.values()];pinch={d:Math.hypot(a.x-b.x,a.y-b.y),z:camState.zoom,a:Math.atan2(b.y-a.y,b.x-a.x),ca:camState.angle};drag=null}});
  cv.addEventListener('pointermove',e=>{if(!ptrs.has(e.pointerId))return;ptrs.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(pinch&&ptrs.size===2){if(S.phase!=='player')S.camMoved=true;const[a,b]=[...ptrs.values()];camState.zoom=Math.max(.55,Math.min(2.4,pinch.z*Math.hypot(a.x-b.x,a.y-b.y)/pinch.d));let da=Math.atan2(b.y-a.y,b.x-a.x)-pinch.a;da=Math.atan2(Math.sin(da),Math.cos(da));if(Math.abs(da)>.06)camState.angle=pinch.ca-da;return}
    if(drag){const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(Math.hypot(e.clientX-drag.sx,e.clientY-drag.sy)>8){drag.moved=true;clearTimeout(hold)}
      if(drag.moved){camState.follow=null;if(S.phase!=='player')S.camMoved=true;const s=(cam.top-cam.bottom)/camState.zoom/stage.clientHeight,a=camState.angle,limx=NX/2+2,lim=NZ/2+2;camState.target.x-=(dx*Math.cos(a)+dy*Math.sin(a)*1.4)*s;camState.target.z-=(-dx*Math.sin(a)+dy*Math.cos(a)*1.4)*s;
        camState.target.x=Math.max(-limx,Math.min(limx,camState.target.x));camState.target.z=Math.max(-lim,Math.min(lim,camState.target.z))}drag.x=e.clientX;drag.y=e.clientY}});
  cv.addEventListener('pointerup',e=>{clearTimeout(hold);if(drag&&!drag.moved&&!drag.held&&ptrs.size===1)tap(e.clientX,e.clientY);ptrs.delete(e.pointerId);if(ptrs.size<2)pinch=null;if(!ptrs.size)drag=null});
  cv.addEventListener('pointercancel',e=>{ptrs.delete(e.pointerId);drag=null;pinch=null});
  cv.addEventListener('wheel',e=>{e.preventDefault();zoomCam(e.deltaY<0?1.1:1/1.1)},{passive:false})}
const tmpV=new THREE.Vector3(),t00=performance.now();let lastF=performance.now();
function overlayPos(el,u,yOff){tmpV.copy(u.group.position);tmpV.y+=yOff;tmpV.project(cam);el.style.transform=`translate(${(tmpV.x+1)/2*stage.clientWidth}px,${(1-tmpV.y)/2*stage.clientHeight}px) translate(-50%,-100%)`}
function frame(now){requestAnimationFrame(frame);const fdt=Math.min(.1,(now-lastF)/1000);lastF=now;if(document.body.dataset.view!=='game'||!scene)return;const t=(now-t00)/1000,a=camState.angle,tg=camState.target;animateWorld(fdt,t);
  if(camState.follow){const f=camState.follow,fp=f.group?f.group.position:f,wgt=camState.zoom>1.15?1:camState.zoom>.9?.75:.6;tg.x+=(fp.x*wgt-tg.x)*(1-Math.pow(.004,fdt));tg.z+=(fp.z*wgt-tg.z)*(1-Math.pow(.004,fdt))}
  cam.position.set(tg.x+Math.sin(a)*24,tg.y+19,tg.z+Math.cos(a)*24);cam.lookAt(tg);if(camState.shake>0){cam.position.x+=(Math.random()-.5)*camState.shake;cam.position.y+=(Math.random()-.5)*camState.shake;camState.shake=Math.max(0,camState.shake-fdt*.9)}cam.zoom=camState.zoom;cam.updateProjectionMatrix();
  for(const u of units){if(u.gone)continue;if(u.rig){u.rig.setBase(u.down?'Death':(u.ow||(u.crouch||1)<1)?'Duck':'Idle');if(u.group.visible)u.rig.update(fdt/RS())}else if(u.lie&&u.cls!=='turret'&&u.cls!=='bot'){const cr=u.down?1:(u.crouch||1);u.lie.scale.y+=(cr-u.lie.scale.y)*.25}
    if(u.ow&&!u.down&&!u.owRing){const r=new THREE.Mesh(new THREE.RingGeometry(u.weapon.range-.07,u.weapon.range,80),new THREE.MeshBasicMaterial({color:u.team==='p'?0xffc04a:0xff5a4a,transparent:true,opacity:.4,side:THREE.DoubleSide,depthWrite:false}));r.rotation.x=-Math.PI/2;scene.add(r);u.owRing=r}
    if(u.owRing){if(!u.ow||u.down){scene.remove(u.owRing);u.owRing=null}else{u.owRing.position.set(u.group.position.x,u.group.position.y+.06,u.group.position.z);u.owRing.visible=u.team==='p'||u.seen;u.owRing.material.opacity=.3+.12*Math.sin(t*4)}}}
  for(const u of units){if(u.gone)continue;if(u.op&&u.model&&!!u.disgShown!==(u.disg>0)&&!u.down){rebuildModel(u);if(u.rig)u.rig.setBase((u.ow||(u.crouch||1)<1)?'Duck':'Idle');}const hide=u.team==='e'&&(!(u.seen||S.noFog)||u.down);u.el.style.display=hide?'none':'';if(!hide)overlayPos(u.el,u,u.down?.35:u.cls==='turret'?.85:u.body==='heavy'?1.2:1.16)}
  $('#hud').querySelectorAll('.tg').forEach(l=>overlayPos(l,l._u,l._u.body==='heavy'?1.2:l._u.cls==='turret'?.85:1.16));updObjMark();if(now-miniT>250){miniT=now;drawMini()}
  for(const u of units){if(!u.gh)continue;const on=!S.over&&!S.noFog&&!u.seen&&u.last&&!u.down&&!u.gone;u.gh.style.display=on?'':'none';if(on){const p=W(u.last[0],u.last[1]);tmpV.set(p.x,topY(G[u.last[1]][u.last[0]])+.5,p.z).project(cam);u.gh.style.transform=`translate(${(tmpV.x+1)/2*stage.clientWidth}px,${(1-tmpV.y)/2*stage.clientHeight}px) translate(-50%,-50%)`}}
  if(S.sel&&selRing.visible){selRing.position.copy(S.sel.group.position);selRing.position.y+=.025;selRing.scale.setScalar(1+.06*Math.sin(t*5))}
  for(const m of hl.children)if(m.userData.pulse)m.scale.setScalar(1+.08*Math.sin(t*6));
  if(S.itemMesh)S.itemMesh.rotation.y=t*1.5;
  renderer.render(scene,cam)}

setFaction('resistance');viewTitle();
if('serviceWorker' in navigator&&location.protocol==='https:'&&/github\.io$/.test(location.hostname)){window.addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}))}
window.ARKSIDE={MUS,moveAlong,advanceObj,camState,pickAt,get scene(){return scene},select,refresh,place,computeVis,get S(){return S},get units(){return units},get G(){return G},get cam(){return cam},tap,enemyTurn,endPlayerTurn,hitChance,startMission,MISSIONS,SAVE:()=>SAVE,viewBrief,CUR};
