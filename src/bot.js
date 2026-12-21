/* =====================================================================
   Player-side bot. Plays your squad using exactly the orders a player can
   give (order() commands), so a bot game records and replays like any other.
   Used by "Watch a battle" (Settings) and by tools/balance.mjs.

   Each operative, in turn:
   1. works the objective if it's standing at it (or defuses, when defending)
   2. medics revive or patch whoever needs it most
   3. soldiers throw a grenade that catches two or more enemies
   4. takes a good shot (55% or better) if there is one
   5. otherwise moves: towards the objective, preferring cover from the
      enemies it can see, high ground and a shot at the end of the move
   6. then works the objective, shoots (30% or better) or goes on overwatch
   ===================================================================== */
const BOT={goodShot:55,okShot:30};

// Where the squad should be heading for the current objective, as a tile.
function botGoal(){const o=curObj();if(!o)return null;const T=(x,z)=>tileAt(x,z);
  if(M.defend){if(o.type==='escort'&&S.bot)return T(S.bot.x,S.bot.z);if(o.targets){const hot=o.targets.filter(([x,z])=>(S.prog[key(x,z)]||0)>0).sort((a,b)=>(S.prog[key(b[0],b[1])]||0)-(S.prog[key(a[0],a[1])]||0))[0]||o.targets[0];return T(hot[0],hot[1])}}
  if(o.type==='escort'&&S.bot)return T(S.bot.x,S.bot.z);
  if(o.type==='extract')return S.carrier?S.info.exits[0]:S.item;
  if(o.type==='control'){const zn=ctlZone();return T(zn.x,zn.z)}
  if(o.type==='hold'){const zt=S.info.zone;return zt[Math.floor(zt.length/2)]}
  if(o.type==='capture')return S.info.cps.find(c=>c.owner!=='p')||null;
  if(o.type==='kill'||o.type==='eliminate'){const k=living('e').filter(e=>e.cls!=='turret'&&(e.seen||e.last)).map(e=>e.seen?e:{x:e.last[0],z:e.last[1]});const l=units.find(u=>u.leader&&!u.down&&(u.seen||u.last));const t=l?(l.seen?l:{x:l.last[0],z:l.last[1]}):k[0];return t?T(t.x,t.z):(S.info.exits[0]||null)}
  if(o.type==='rescue'){if(S.prisoner&&S.prisoner.down)return T(S.prisoner.x,S.prisoner.z);return S.info.exits[0]||null}
  if(o.targets){const tg=o.targets.find(([x,z])=>(S.prog[key(x,z)]||0)<o.need);if(tg)return T(tg[0],tg[1])}
  return null}

// Cost to reach the goal from every tile, for this body: a Dijkstra search
// backwards over the same moves reach() allows (steps, climbs, drops, vaults,
// gap jumps, vents, winches, tunnels, ziplines), so one-way routes count the
// right way round. Starts from every tile next to the goal, since objectives
// are worked from an adjacent tile. Cached per turn, objective and body.
const botFieldCache=new Map();
// relaxed: treat barricades and sheet walls as passable (cost 3), for working out which wall to clear.
function botField(u,g,relaxed){if(!g)return null;const k=[S.turn,S.objIdx,S.stage,g.x,g.z,u.body,u.perks?[...u.perks].join():'',relaxed?1:0].join('|');if(botFieldCache.owner!==S){botFieldCache.clear();botFieldCache.owner=S}let f=botFieldCache.get(k);if(f)return f;if(botFieldCache.size>60)botFieldCache.clear();
  const rev=new Map(),walk=t=>t&&t.type!=='water'&&t.type!=='gap'&&!t.flood,add=(a,b,c)=>{const kb=key(b.x,b.z);if(!rev.has(kb))rev.set(kb,[]);rev.get(kb).push([a,c])};
  for(const row of G)for(const a of row){if(!walk(a)||(a.obj&&!((u.body==='heavy'||relaxed)&&smashable(a))))continue;for(const[dx,dz]of D4){const b=tileAt(a.x+dx,a.z+dz);if(!b)continue;let c=moveCost(u,a,b);if(!c&&relaxed&&smashable(b)&&Math.abs(b.h-a.h)<=.5)c=3;if(c)add(a,b,c)}
    for(const[nx,nz,c]of moveLinks(u,a.x,a.z)){const b=tileAt(nx,nz);if(b)add(a,b,c)}}
  f=new Map();const open=[];for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){const t=tileAt(g.x+dx,g.z+dz);if(walk(t)&&(!t.obj||(dx===0&&dz===0&&!t.obj))){f.set(key(t.x,t.z),0);open.push(t)}}
  while(open.length){let bi=0;for(let i=1;i<open.length;i++)if(f.get(key(open[i].x,open[i].z))<f.get(key(open[bi].x,open[bi].z)))bi=i;const b=open.splice(bi,1)[0],db=f.get(key(b.x,b.z));
    for(const[a,c]of rev.get(key(b.x,b.z))||[]){const ka=key(a.x,a.z),nd=db+c;if(f.has(ka)&&f.get(ka)<=nd)continue;f.set(ka,nd);if(!open.includes(a))open.push(a)}}
  botFieldCache.set(k,f);return f}
// Occupied tiles drop out of a reach() map, so fall back to the best neighbour.
function botDist(f,g,x,z){if(!g)return 0;let d=f&&f.get(key(x,z));if(d!=null)return d;let m=Infinity;if(f)for(const[dx,dz]of D4){const n=f.get(key(x+dx,z+dz));if(n!=null)m=Math.min(m,n+1)}return m<Infinity?m:Math.max(Math.abs(g.x-x),Math.abs(g.z-z))*1.6+4}
const botSeen=()=>living('e').filter(e=>e.seen&&!e.down&&e.cls!=='bot');
function botBestShot(u){if(u.acted||u.down)return null;let best=null;for(const e of botSeen()){const c=hitChance(u,e);if(c&&(!best||c>best.c||(c===best.c&&e.hp<best.e.hp)))best={e,c}}return best}

async function botTurn(){for(const u of squad()){if(S.over||S.phase!=='player')return;await botAct(u);if(S.over)return}}

async function botAct(u){
  if(u.down){if(!u.redeploy&&(u.downTurns||0)>=1&&!squad().some(m=>m.cls==='medic'&&!m.down&&!isDone(m)&&dist(m,u)<=6))await order({t:'redeploy',u:u.nid});return}
  if(isDone(u))return;
  if(await botWork(u))return;
  if(await botDash(u))return;
  if(await botOpen(u))return;
  if(!u.acted&&await botSupport(u))return;
  const b=botBestShot(u);if(b&&b.c>=BOT.goodShot){await order({t:'shoot',u:u.nid,v:b.e.nid});if(S.over)return;if(!u.moved&&!u.down)await botMove(u,true);return}
  if(!u.moved)await botMove(u,false);if(S.over||u.down)return;
  if(await botWork(u))return;
  if(await botOpen(u))return;
  if(!u.acted){const b2=botBestShot(u);if(b2&&b2.c>=BOT.okShot){await order({t:'shoot',u:u.nid,v:b2.e.nid});return}}
  if(!u.acted&&!u.down)await order({t:botSeen().length?'ow':'wait',u:u.nid})}

// Objective work at the unit's feet.
async function botWork(u){if(u.acted||u.down)return false;const near=objTargetsNear(u);if(!near.length)return false;
  if(M.defend&&!near.some(t=>(S.prog[key(t.x,t.z)]||0)>0))return false;
  await order({t:'obj',u:u.nid});return u.acted}

// If the objective is a move away, go and work it now rather than shooting
// first (a shot spends the action the objective needs). Prefer cover.
async function botDash(u){if(u.moved||u.acted||u.down)return false;const r=reach(u),seen=botSeen(),ox=u.x,oz=u.z;let pick=null,bs=-1e9;
  for(const k of r.d.keys()){const[x,z]=k.split(',').map(Number);const t=G[z][x];if(t.trapZone)continue;u.x=x;u.z=z;const ok=objTargetsNear(u).length&&(!M.defend||objTargetsNear(u).some(q=>(S.prog[key(q.x,q.z)]||0)>0));
    if(ok){let cov=seen.length?2:1;for(const e of seen)cov=Math.min(cov,coverOf(t,G[e.z][e.x]));const sc=cov*10+t.h-r.d.get(k)*.1;if(sc>bs){bs=sc;pick=[x,z]}}}
  u.x=ox;u.z=oz;if(!pick)return false;await order({t:'move',u:u.nid,x:pick[0],z:pick[1]});if(S.over||u.down)return true;return botWork(u)}

// Route openers: ladders to drop, bridges to build, ziplines to rig, and
// secondary objectives (side doors, stairs, MG nests). Done when standing at
// one; a hurt operative also uses a supply station.
const OPENERS=['hatch','bridge','zipanchor'];
async function botOpen(u){if(u.acted||u.down)return false;const acts=mechActions(u);
  let i=acts.findIndex(a=>a.k==='pt'&&a.a==='work'&&OPENERS.includes(S.points[a.i].type));
  if(i<0&&u.hp<u.maxHp*.5)i=acts.findIndex(a=>a.k==='pt'&&a.a==='heal');
  if(i>=0){await order({t:'mech',u:u.nid,i});return u.acted}
  const sc=secNear(u)[0];if(sc){await order({t:'sec',u:u.nid,id:sc.id});return u.acted}return false}
function botOpeners(){const out=[];for(const p of S.points||[])if(!p.used&&OPENERS.includes(p.type))out.push(tileAt(p.x,p.z));for(const sc of S.sec||[])if(!sc.done&&sc.stage<=S.stage)out.push(tileAt(sc.targets[0][0],sc.targets[0][1]));return out.filter(Boolean)}
// The goal for this operative: the objective if it can get there, otherwise
// the nearest route opener it can reach.
function botGoalFor(u){const g=botGoal();if(!g)return{g:null};const f=botField(u,g);if(botReachable(f,u.x,u.z))return{g};
  const r=reach(u,300);let best=null,bd=1e9;for(const t of botOpeners()){for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){const d=r.d.get(key(t.x+dx,t.z+dz));if(d!=null&&d<bd){bd=d;best=t}}}
  return best?{g:best}:{g,relaxed:true}}
function botReachable(f,x,z){if(!f)return false;if(f.has(key(x,z)))return true;for(const[dx,dz]of D4)if(f.has(key(x+dx,z+dz)))return true;return false}

// Medics revive and heal; soldiers grenade clusters.
async function botSupport(u){const ab=abilsOf(u),ready=a=>ab.includes(a)&&!(u.cd[a]>0);
  if(ready('patch')){const ts=abilityTargets(u,'patch').map(t=>squad().concat(units.filter(q=>q.ally)).find(p=>p.x===t.x&&p.z===t.z)).filter(Boolean).sort((a,b)=>(b.down-a.down)||(a.hp/a.maxHp-b.hp/b.maxHp));
    const p=ts[0];if(p&&(p.down||p.hp<p.maxHp*.55)){await order({t:'ab',u:u.nid,id:'patch',x:p.x,z:p.z});return true}}
  if(ready('grenade')&&!S.over){const G2=botGoalFor(u);if(G2.relaxed&&G2.g){const f=botField(u,G2.g,true),here=botDist(f,G2.g,u.x,u.z);let wb=null;
      for(const t of abilityTargets(u,'grenade')){if(!smashable(t))continue;const d=f.get(key(t.x,t.z));if(d==null||d>=here)continue;if(units.some(v=>!v.down&&!v.gone&&(v.team==='p'||v.team==='c')&&cheb(v,t)<=1))continue;if(!wb||d<wb.d)wb={t,d}}
      if(wb){await order({t:'ab',u:u.nid,id:'grenade',x:wb.t.x,z:wb.t.z});return true}}}
  if(ready('grenade')){let best=null;for(const t of abilityTargets(u,'grenade')){let n=0,mine=0;for(const v of units){if(v.down||v.gone||cheb(v,t)>1)continue;if(v.team==='e'&&v.seen&&v.cls!=='bot')n++;else if(v.team==='p'||v.team==='c')mine++}if(n>=2&&!mine&&(!best||n>best.n))best={t,n}}
    if(best){await order({t:'ab',u:u.nid,id:'grenade',x:best.t.x,z:best.t.z});return true}}
  return false}

// Pick a tile in reach. Progress towards the goal matters most; cover from
// visible enemies, height and a shot from the new spot break ties.
async function botMove(u,afterShot){const r=reach(u),G2=botGoalFor(u),g=G2.g,f=botField(u,g,G2.relaxed),seen=botSeen(),ox=u.x,oz=u.z,d0=botDist(f,g,ox,oz);let pick=null,bs=-1e9;
  // Push harder as the turn budget runs out: progress counts double once the turns left are fewer than about twice the moves still needed.
  const left=S.turnsLeft!=null?S.turnsLeft:99,need=d0/Math.max(1,u.move),push=left<need*2+2?14:7;
  for(const k of r.d.keys()){const[x,z]=k.split(',').map(Number);const t=G[z][x];if(t.trapZone)continue;u.x=x;u.z=z;
    const d=botDist(f,g,x,z);let sc=(d0-d)*(afterShot?2:push);if(g&&cheb({x,z},g)<=1)sc+=12;
    // Extraction needs the carrier standing on an exit and someone standing on the item; others keep the exits clear.
    const o2=curObj();if(o2&&o2.type==='extract'){if(u.carry&&t.exit)sc+=400;else if(t.exit)sc-=15;if(!S.carrier&&S.item&&x===S.item.x&&z===S.item.z)sc+=200}
    if(o2&&o2.type==='rescue'){if(u===S.prisoner&&t.exit)sc+=400;else if(t.exit)sc-=15}
    let cov=seen.length?2:1,shot=0;for(const e of seen){cov=Math.min(cov,coverOf(t,G[e.z][e.x]));if(!u.acted)shot=Math.max(shot,hitChance(u,e))}
    sc+=cov*(seen.length?10:2)+t.h*2+shot*.15;if(seen.length&&cov===0)sc-=8;
    if(sc>bs){bs=sc;pick=[x,z]}}
  u.x=ox;u.z=oz;if(pick&&!(pick[0]===ox&&pick[1]===oz))await order({t:'move',u:u.nid,x:pick[0],z:pick[1]})}

/* ---------- Watch a battle ----------
   Any mission or operation with bots on both sides. Runs in the sandbox, so
   nothing it does reaches the campaign save. */
async function botBattle(o){const f=o.faction;sandboxIn({faction:f,mi:o.mi,op:o.op||null,diff:o.diff||SAVE.settings.diff||'normal',gfx:o.gfx||SAVE.settings.gfx,rivals:o.rivals!==undefined?o.rivals:((SAVE.rivals||{})[f]||null)});
  REPLAY.rate=o.rate||0;REPLAY.until=0;REPLAY.stop=false;const m=curMission();const ops=(o.ops||botSquad(f)).map(op=>JSON.parse(JSON.stringify(op)));
  startMission(m,ops,{auto:true,noFog:!!o.noFog,seed:o.seed});const cap=o.maxTurns||60;
  while(!S.over&&!REPLAY.stop&&S.turn<=cap){setPhase(S.phase);await botTurn();if(S.over||REPLAY.stop)break;await endPlayerTurn()}
  return S}
function botSquad(f){return SAVE.roster[f].filter(op=>!op.injured).sort((a,b)=>b.xp-a.xp).slice(0,4)}
function battleList(f){const out=MISSIONS[f].map((m,i)=>({label:m.title,mi:i,op:null}));for(const id of CAMPAIGN[f].concat(OPEN_OPS||[]))if(OP_BY_ID[id]&&!out.some(x=>x.op===id))out.push({label:OP_BY_ID[id].title+(OP_BY_ID[id].defend?' (defence)':''),mi:-1,op:id});return out}
async function watchBattle(back){let f='resistance';const pick=()=>{const L=battleList(f);$('#modal').innerHTML=`<div class="mcard"><small class="kick">Watch a battle</small><h3>Pick a side and a battle</h3>
    <p class="small">Bots play both sides, with no fog. Nothing here touches your campaign.</p>
    <div class="row">${['resistance','security'].map(x=>`<button type="button" class="btn${x===f?' pri':''}" data-f="${x}">${x==='resistance'?'Resistance':'Security'}</button>`).join('')}</div>
    <div class="blist" style="display:grid;gap:6px;margin:10px 0;max-height:46vh;overflow:auto">${L.map((b,i)=>`<button type="button" class="btn" data-i="${i}">${esc(b.label)}</button>`).join('')}</div>
    <div class="row"><button type="button" class="btn" id="wbClose">Close</button></div></div>`;$('#modal').hidden=false;
    $('#modal').querySelectorAll('[data-f]').forEach(b=>b.onclick=()=>{f=b.dataset.f;pick()});$('#wbClose').onclick=()=>{$('#modal').hidden=true};
    $('#modal').querySelectorAll('[data-i]').forEach(b=>b.onclick=()=>{$('#modal').hidden=true;runWatch(L[+b.dataset.i])})};
  const runWatch=async sel=>{if(typeof THREE==='undefined'||!webglOK()){toast(NO3D);return}await RIG.wait(4000);let exit=false;REPLAY.rate=1;
    repBar(`<div class="rb-top"><b>Battle</b><span id="rbTurn">Turn 1</span><button type="button" class="btn" id="rbExit">Exit</button></div><div class="rb-speed">${[1,2,4].map(r=>`<button type="button" class="btn${r===1?' pri':''}" data-r="${r}">${r}×</button>`).join('')}</div>`);
    const b=$('#repBar');b.querySelectorAll('[data-r]').forEach(x=>x.onclick=()=>{REPLAY.rate=+x.dataset.r;b.querySelectorAll('[data-r]').forEach(y=>y.classList.toggle('pri',y===x));if(S&&S.auto)setPhase(S.phase)});
    $('#rbExit').onclick=()=>{exit=true;REPLAY.stop=true;SPD=0};show('game');const iv=setInterval(()=>{const t=$('#rbTurn');if(t&&S)t.textContent=`Turn ${S.turn}${S.turnsLeft!=null?` · ${S.turnsLeft} left`:''}`},250);
    try{await botBattle({faction:sel.mi<0?f:f,mi:sel.mi,op:sel.op,rate:1,noFog:true});if(!exit&&S.over){b.insertAdjacentHTML('beforeend',`<p class="rb-end">${S.result&&S.result.won?'The bots won it.':'The bots lost.'}</p>`);await new Promise(res=>{$('#rbExit').onclick=()=>res()})}}
    catch(e){console.warn('battle failed',e);toast('That battle couldn’t be played.')}
    finally{clearInterval(iv);$('#repBar').hidden=true;sandboxOut();back()}};
  pick()}

/* ---------- Balance runs (tools/balance.mjs) ----------
   One whole game, bot against bot, at Instant speed and without drawing
   frames. Returns what the balance report needs. */
async function balanceGame(o){const f=o.faction,t0=performance.now();let error=null;
  const ops=JSON.parse(JSON.stringify(botSquad(f))).map(op=>({...op,xp:Math.max(op.xp,o.xp||0),injured:0}));
  try{await botBattle({faction:f,mi:-1,op:o.op,seed:o.seed,diff:o.diff||'normal',rate:0,rivals:null,ops,maxTurns:o.maxTurns||80})}catch(e){error=String(e&&e.stack||e).slice(0,300)}
  const m=M,st=m.stages||[],won=S.result?S.result.won:null,defend=!!m.defend,atkWon=won==null?null:defend?!won:won;
  const out={op:o.op,title:m.title,faction:f,seed:o.seed,diff:o.diff||'normal',defend,won,atkWon,over:!!S.over,why:S.result?S.result.why:'',
    turns:S.turn,budget:opTurns(m),budgetMax:opTurns(m)?opTurns(m)+(m.stages||[]).slice(1).reduce((a,st)=>a+stageTurnsOf(m,st),0):null,turnsLeft:S.turnsLeft,stage:S.stage||0,stages:st.length||1,stageName:st[S.stage||0]?st[S.stage||0].name:'',
    downs:{...S.downs},tally:JSON.parse(JSON.stringify(S.tally)),error,ms:Math.round(performance.now()-t0)};
  sandboxOut();return out}
