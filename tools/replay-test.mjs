// Replay test: play a mission, then replay it headless from its seed and
// command log, and check the final state matches exactly (turn, stage,
// objective progress, and every unit's tile, health and status).
//
// The live run is played by the player bot with animations on (4x speed), and
// includes a move that is undone, so undo has to rewind the dice and pop the
// command. The replay runs at Instant speed, so the check also proves that
// animation speed never changes the outcome. Also checks ?seed= in the address.
//
//   node tools/replay-test.mjs             # 4 cases, 3 turns each
//   node tools/replay-test.mjs --turns 5
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {serve} from './serve.mjs';
import {launch} from './browser.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const TURNS = +(args[args.indexOf('--turns')+1] || 0) || 3;
const CASES = [
  {faction:'resistance', mi:1, op:null, seed:101},
  {faction:'security', mi:2, op:null, seed:202},
  {faction:'resistance', mi:-1, op:'x2', seed:303},
  {faction:'security', mi:-1, op:'x1d', seed:404},
];

const {url, close} = await serve(ROOT);
const {browser, newPage} = await launch();
const errors = [];
let failed = false;

async function run(c) {
  const page = await newPage({viewport:{width:800,height:600}, deviceScaleFactor:1});
  const tag = c.op || `${c.faction} ${c.mi+1}`;
  page.on('console', m => { if (m.type()==='error') errors.push(`[${tag}] console: ${m.text()}`) });
  page.on('pageerror', e => errors.push(`[${tag}] exception: ${e.message}`));
  await page.goto(url + 'index.html');
  await page.waitForFunction(()=>window.ARKSIDE, null, {timeout:20000});
  const live = await page.evaluate(async ([c, turns]) => {
    SAVE.settings.sound = false; await RIG.wait(8000);
    if (c.op && !OP_BY_ID[c.op]) return JSON.stringify({skip: 'no operation ' + c.op});
    sandboxIn({faction:c.faction, mi:c.mi, op:c.op, diff:'normal', gfx:'high', rivals:null});
    REPLAY.rate = 4; show('game');
    const m = curMission(), ops = botSquad(c.faction).map(o=>JSON.parse(JSON.stringify(o)));
    startMission(m, ops, {auto:true, seed:c.seed});
    let undone = 0;
    for (let t = 0; t < turns && !S.over; t++) {
      setPhase(S.phase);
      if (t === 1) { // a move, then undo it
        const u = squad().find(p=>!p.down&&!p.moved);
        if (u) { const r = reach(u), ks = [...r.d.keys()].filter(k=>k!==key(u.x,u.z)); const k = ks[ks.length-1];
          if (k) { const n = S.cmds.length; const [x,z] = k.split(',').map(Number); await order({t:'move',u:u.nid,x,z});
            if (S.undo) { S.auto = false; doUndo(); S.auto = true; if (S.cmds.length === n) undone++; } } }
      }
      await botTurn(); if (S.over) break; await endPlayerTurn();
    }
    return JSON.stringify({head:S.head, cmds:S.cmds, digest:stateDigest(), undone, title:M.title});
  }, [c, TURNS]);
  const L = JSON.parse(live);
  if (L.skip) { console.log(`${tag.padEnd(16)} skipped: ${L.skip}`); await page.close(); return; }
  const rep = await page.evaluate(async (L) => {
    const R = JSON.parse(L); const t0 = performance.now();
    await runReplay({head:R.head, cmds:R.cmds}, {rate:0});
    const d = stateDigest(), ms = Math.round(performance.now()-t0); sandboxOut();
    return JSON.stringify({d, ms});
  }, live);
  const R = JSON.parse(rep);
  const a = JSON.stringify(L.digest), b = JSON.stringify(R.d);
  const ok = a === b;
  if (!ok) { failed = true; errors.push(`[${tag}] replay differs\n  live:   ${a.slice(0,600)}\n  replay: ${b.slice(0,600)}`); }
  console.log(`${tag.padEnd(16)} ${L.title}: ${L.cmds.length} commands, turn ${L.digest.turn}${L.digest.over?' (ended)':''}, undo popped ${L.undone}, replay ${R.ms} ms: ${ok?'identical':'DIFFERENT'}`);
  await page.close();
}

try {
  for (const c of CASES) await run(c);
  // ?seed= starts the next mission on that seed
  const page = await newPage({viewport:{width:800,height:600}});
  await page.goto(url + 'index.html?seed=arkside');
  await page.waitForFunction(()=>window.ARKSIDE);
  const s = await page.evaluate(async () => { SAVE.settings.sound = false; SAVE.coached = true; await RIG.wait(8000); setFaction('resistance'); CUR.mi = 0; viewBrief(); document.querySelector('#deploy').click();
    for (let i = 0; i < 100 && !ARKSIDE.units.length; i++) await new Promise(r=>setTimeout(r,50)); return [S.seed, hashSeed('arkside'), NEXT_SEED]; });
  if (s[0] !== s[1] || s[2] !== null) { failed = true; errors.push(`?seed= not applied: ${s}`); } else console.log(`?seed=arkside    mission seed ${s[0]}, used once`);
  await page.close();
} finally { await browser.close(); close(); }

if (errors.length) { console.error('\nErrors:\n' + errors.join('\n')); failed = true; }
console.log(failed ? '\nREPLAY TEST FAILED' : '\nREPLAY TEST PASSED');
process.exit(failed ? 1 : 0);
