// Balance runner: plays whole operations headless, bot against bot, on
// seeded runs, and reports how each one plays out.
//
//   node tools/balance.mjs [games] [operation] [side] [--diff easy|normal|hard] [--xp N] [--label name] [--par N]
//
//   games      games per operation and side (default 6)
//   operation  an operation id (x1, x2d, c1...) or "all" (default all)
//   side       resistance, security or both (default both)
//   --diff     difficulty (default normal)
//   --xp       experience given to each operative, so the squad has the
//              abilities a player would have by then (default 300, level 3)
//   --label    name for the report files (default: date and difficulty)
//   --par      pages run in parallel (default 4)
//
// The player side is the player bot (src/bot.js), which only gives the orders
// a player can. The enemy side is the normal enemy AI. Seeds are 1..games, so
// a run can be repeated exactly, and any single game can be watched by
// playing that operation with ?seed=<seed>.
//
// Writes docs/balance/<label>.json (every game) and docs/balance/<label>.md
// (the report), and prints the summary table.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {serve} from './serve.mjs';
import {launch} from './browser.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const flag = (n, d) => { const i = argv.indexOf('--' + n); if (i < 0) return d; const v = argv[i + 1]; argv.splice(i, 2); return v; };
const DIFF = flag('diff', 'normal'), XP = +flag('xp', 300), PAR = +flag('par', 4), LABEL0 = flag('label', null);
const GAMES = +(argv[0] || 6), OPARG = argv[1] || 'all', SIDEARG = argv[2] || 'both';
const LABEL = LABEL0 || `${new Date().toISOString().slice(0, 10)}-${DIFF}`;

const {url, close} = await serve(ROOT);
const {browser, newPage} = await launch();
const pages = [];
async function getPage() {
  const page = await newPage({viewport: {width: 640, height: 480}, deviceScaleFactor: 1});
  page.errs = [];
  page.on('console', m => { if (m.type() === 'error') page.errs.push(m.text()) });
  page.on('pageerror', e => page.errs.push('exception: ' + e.message));
  await page.goto(url + 'index.html');
  await page.waitForFunction(() => window.ARKSIDE, null, {timeout: 30000});
  await page.evaluate(async () => { SAVE.settings.sound = false; SAVE.coached = true; await RIG.wait(8000); });
  return page;
}

// Which operations each side can play.
const first = await getPage(); pages.push(first);
const opsBySide = await first.evaluate(() => {
  const out = {};
  for (const f of ['resistance', 'security']) out[f] = [...new Set(CAMPAIGN[f].concat(OPEN_OPS || []))].filter(id => OP_BY_ID[id]);
  return out;
});
const sides = SIDEARG === 'both' ? ['resistance', 'security'] : [SIDEARG];
const jobs = [];
for (const f of sides) for (const op of opsBySide[f]) if (OPARG === 'all' || OPARG === op) for (let g = 1; g <= GAMES; g++) jobs.push({faction: f, op, seed: g, diff: DIFF, xp: XP});
if (!jobs.length) { console.error(`No operations match "${OPARG}" for ${SIDEARG}.`); process.exit(1); }
console.log(`Balance run "${LABEL}": ${jobs.length} games (${GAMES} per operation and side), ${DIFF}, squad xp ${XP}\n`);

const results = [];
const t0 = Date.now();
async function worker(page) {
  while (jobs.length) {
    const j = jobs.shift(); page.errs.length = 0;
    let r;
    try {
      r = await Promise.race([
        page.evaluate(o => balanceGame(o), j),
        new Promise((_, rej) => setTimeout(() => rej(new Error('timed out after 6 minutes')), 360000)),
      ]);
    } catch (e) {
      r = {...j, error: String(e.message).slice(0, 300), stuck: true};
      try { await page.close(); } catch (_) {}
      page = await getPage();
    }
    r.consoleErrors = [...page.errs];
    if (!r.over && !r.error) r.stuck = true;
    results.push(r);
    const tag = `${r.op}/${r.faction.slice(0, 3)} #${r.seed}`;
    console.log(`${tag.padEnd(14)} ${r.error ? 'ERROR ' + r.error.split('\n')[0] : r.stuck ? 'STUCK' : (r.atkWon ? 'attack won ' : 'attack lost') + ` t${r.turns}${r.budget ? '/' + r.budget : ''} stage ${r.stage + 1}/${r.stages}`}${r.consoleErrors.length ? ' [' + r.consoleErrors.length + ' console errors]' : ''} (${Math.round((r.ms || 0) / 1000)}s)`);
  }
}
try {
  while (pages.length < PAR) pages.push(await getPage());
  await Promise.all(pages.map(p => worker(p)));
} finally { await browser.close(); close(); }

// ---------- report ----------
const groups = {};
for (const r of results) (groups[`${r.op}|${r.faction}`] ||= []).push(r);
const pct = (a, b) => b ? Math.round(a / b * 100) : 0;
const avg = (xs) => xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length * 10) / 10 : 0;
const rows = [], flags = [];
const usage = {p: {routes: {}, abil: {}, traps: {}}, e: {routes: {}, abil: {}, traps: {}}};
for (const [k, rs] of Object.entries(groups)) {
  const [op, f] = k.split('|'), ok = rs.filter(r => !r.error && !r.stuck), n = ok.length;
  const atk = ok.filter(r => r.atkWon).length, defend = rs[0].defend;
  const failStage = {};
  for (const r of ok) if (!r.atkWon) failStage[r.stage + 1] = (failStage[r.stage + 1] || 0) + 1;
  const worst = Object.entries(failStage).sort((a, b) => b[1] - a[1])[0];
  const row = {op, title: rs[0].title, side: f, defend, games: rs.length, played: n, attackWin: pct(atk, n),
    turns: avg(ok.map(r => r.turns)), budget: rs[0].budget, budgetMax: rs[0].budgetMax, failStage, worstStage: worst ? {stage: +worst[0], share: pct(worst[1], n)} : null,
    downsPlayer: avg(ok.map(r => r.downs ? r.downs.p : 0)), downsEnemy: avg(ok.map(r => r.downs ? r.downs.e : 0)),
    errors: rs.filter(r => r.error || (r.consoleErrors || []).length).length, stuck: rs.filter(r => r.stuck).length};
  rows.push(row);
  for (const r of ok) for (const side of ['p', 'e']) for (const kind of ['routes', 'abil', 'traps']) for (const [w, c] of Object.entries((r.tally || {})[side]?.[kind] || {})) usage[side][kind][w] = (usage[side][kind][w] || 0) + c;
  if (n && (row.attackWin < 40 || row.attackWin > 60)) flags.push(`${op} (${f}${defend ? ', you defend' : ''}): attackers win ${row.attackWin}%, outside 40 to 60%`);
  if (row.worstStage && row.worstStage.share > 60) flags.push(`${op} (${f}): attackers fail at stage ${row.worstStage.stage} in ${row.worstStage.share}% of games`);
  if (row.errors) flags.push(`${op} (${f}): ${row.errors} game(s) with errors`);
  if (row.stuck) flags.push(`${op} (${f}): ${row.stuck} stuck game(s)`);
}
rows.sort((a, b) => a.op.localeCompare(b.op) || a.side.localeCompare(b.side));
const total = results.length, games = results.filter(r => !r.error && !r.stuck).length;
const perGame = (o) => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${Math.round(v / Math.max(1, games) * 10) / 10}`).join(', ') || 'none';
const mins = Math.round((Date.now() - t0) / 60000);
const md = [
  `# Balance run: ${LABEL}`, '',
  `${total} games, ${GAMES} per operation and side, difficulty ${DIFF}, squad experience ${XP} (level 3). Seeds 1 to ${GAMES}. Took ${mins} minutes.`,
  `"Attack win" is how often the attacking side won: you on attack operations, the enemy on defence operations (marked "you defend"). Healthy: 40 to 60%, no stage failed in more than 60% of games, no errors or stuck games.`, '',
  '| Operation | Side | Games | Attack win | Turns used | Turns available (start + stage bonuses) | Attackers fail at | Downs (you / enemy) | Errors | Stuck |',
  '|---|---|---|---|---|---|---|---|---|---|',
  ...rows.map(r => `| ${r.op} ${r.title}${r.defend ? ' (you defend)' : ''} | ${r.side} | ${r.played}/${r.games} | ${r.attackWin}% | ${r.turns} | ${r.budget ?? '-'}${r.budgetMax && r.budgetMax !== r.budget ? ` (up to ${r.budgetMax})` : ''} | ${Object.entries(r.failStage).map(([s, c]) => `stage ${s}: ${c}`).join(', ') || '-'} | ${r.downsPlayer} / ${r.downsEnemy} | ${r.errors} | ${r.stuck} |`),
  '', '## Outside the healthy ranges', '', ...(flags.length ? flags.map(f => `- ${f}`) : ['- Nothing.']),
  '', '## How often things get used (per game)', '',
  `- Your routes: ${perGame(usage.p.routes)}`, `- Enemy routes: ${perGame(usage.e.routes)}`,
  `- Your abilities: ${perGame(usage.p.abil)}`, `- Enemy abilities: ${perGame(usage.e.abil)}`,
  `- Traps you set off: ${perGame(usage.p.traps)}`, `- Traps the enemy set off: ${perGame(usage.e.traps)}`, '',
];
fs.mkdirSync(path.join(ROOT, 'docs', 'balance'), {recursive: true});
fs.writeFileSync(path.join(ROOT, 'docs', 'balance', `${LABEL}.json`), JSON.stringify({label: LABEL, diff: DIFF, xp: XP, games: GAMES, rows, usage, results}, null, 1));
fs.writeFileSync(path.join(ROOT, 'docs', 'balance', `${LABEL}.md`), md.join('\n'));
console.log('\n' + md.join('\n'));
console.log(`\nWrote docs/balance/${LABEL}.md and .json`);
