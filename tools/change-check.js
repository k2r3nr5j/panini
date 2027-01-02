// Do simulated languages change as much as real ones? (docs/MEASURED.md section 21)
//   sound   inherited words only: the groups of tools/fit-table.js with a recorded ancestor (raw/pairs), real daughters
//           against one simulated lineage per run over the same span, from the same words. Two models: the family's
//           own table (fitted to these same daughters), and held out: an invented pattern from a table built without
//           the family's whole branch. Four measures, the same for both sides:
//             edit   sounds different (edit distance / length, as tools/pace-check.js)
//             class  the same on consonants cut to ten broad classes, which hardly depends on notation
//             split  share of the ancestor's sounds that don't go to that sound's commonest outcome. A consistent
//                    relabelling (two notations for one sound) costs nothing, so this is free of transcription bias;
//                    it misses changes that hit a sound everywhere
//             keep   share of the ancestor's sounds that come out unchanged (tools/measure-changes.js's alignment)
//   words   share of IE-CoR's basic meanings still continuing the ancestor's word (the rates are fitted to IE-CoR)
//   total   both together, on the languages Panini ships, as the likeness left above chance (chance: the same two
//           lists with the meanings shuffled). Near 0 both sides are saturated and the comparison says nothing
//   grammar share of grammar settings that differ from the ancestor's (src/grammardata.js: hand sketches of old languages,
//           WALS for modern ones), only settings given for both; a marker counts as affix, word or none
// Usage: node tools/change-check.js sound|words|total|grammar [--strict] [--runs 24] [--words 500] [--jobs 7] [--json file]
const fs = require('fs'), path = require('path'), os = require('os'), { execFile, execFileSync } = require('child_process');
const E = require('../src/engine.js'), D = require('../src/data.js'), Ph = require('../src/phonology.js');
const args = process.argv.slice(2), arg = (k, d) => args.includes(k) ? args[args.indexOf(k) + 1] : d;
const CFG = JSON.parse(process.env.PANINI_CFG || '{}'); // extra engine settings, e.g. {"lexTie": 0.5}
const RUNS = +arg('--runs', 24), WORDS = +arg('--words', 500), JOBS = +arg('--jobs', 7), PART = args[0];
const mean = a => a.reduce((x, y) => x + y, 0) / a.length, q = (a, p) => a.slice().sort((x, y) => x - y)[Math.floor((a.length - 1) * p)];
const lev = (a, b) => { const d = Array.from({ length: b.length + 1 }, (_, j) => j); for (let i = 1; i <= a.length; i++) { let p = d[0]; d[0] = i; for (let j = 1; j <= b.length; j++) { const t = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, p + (a[i - 1] === b[j - 1] ? 0 : 1)); p = t; } } return d[b.length]; };
const rng = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const shuffle = (a, r) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const quiet = f => { const l = console.log; console.log = () => {}; try { return f(); } finally { console.log = l; } };
const key = s => Ph.phonemeKey(Object.assign({}, s, { stress: false }));
const cls = s => { const c = Ph.render([Object.assign({}, s, { stress: false })], { noStress: true }).normalize('NFD')[0]; return /[pbfvɸβʙ]/.test(c) ? 'P' : /[tdθðʈɖ]/.test(c) ? 'T' : /[szʃʒɕʑʂʐçc]/.test(c) ? 'S' : /[kgɡxɣqɢχʁɟ]/.test(c) ? 'K' : /[mɱ]/.test(c) ? 'M' : /[nɲŋɳɴ]/.test(c) ? 'N' : /[lrɾɹɭʀɽʎɻʟ]/.test(c) ? 'R' : /[wʋɥ]/.test(c) ? 'W' : /[jʝ]/.test(c) ? 'J' : 'H'; };
const nd = (a, b) => lev(a, b) / Math.max(a.length, b.length, 1);
const memo = new Map(), seg = f => { if (!memo.has(f)) { const p = Ph.parse(f); memo.set(f, p.unknown.length || !p.segs.length ? null : { s: p.segs.map(key), c: p.segs.filter(x => x.t !== 'V').map(cls) }); } return memo.get(f); };
const dist = ps => { let d = 0, n = 0, c = 0, m = 0; for (const [x, y] of ps) { const a = seg(x), b = seg(y); if (!a || !b) continue; d += nd(a.s, b.s); n++; if (a.c.length) { c += nd(a.c, b.c); m++; } } return { edit: d / n, class: c / m, n }; };
const pool = async (jobs, f) => { const out = []; let i = 0; await Promise.all(Array.from({ length: JOBS }, async () => { while (i < jobs.length) { const k = i++; out[k] = await f(jobs[k]); } })); return out; };
const self = (a, env) => new Promise((ok, no) => execFile('node', [__filename, ...a, '--runs', RUNS, '--words', WORDS], { env: Object.assign({}, process.env, env || {}), maxBuffer: 1 << 27 }, (e, out) => e ? no(e) : ok(JSON.parse(out.split('\n').find(l => l.startsWith('JSON')).slice(4)))));
const pc = x => (100 * x).toFixed(0) + '%', f2 = x => x.toFixed(2);
// mean and 95% interval over branches, each counting once (resampling branches)
const boot = (by, stat) => { const ks = Object.keys(by), r = rng(1), v = []; for (let b = 0; b < 4000; b++) v.push(stat(ks.map(() => by[ks[Math.floor(r() * ks.length)]]))); return [stat(ks.map(k => by[k])), q(v, .025), q(v, .975)]; };

// ---------- sound ----------
const IE = new Set(['Romance', 'Germanic', 'Indo-Aryan', 'Iranian', 'Celtic', 'Slavic', 'Greek', 'Armenian']);
function groups() {
  const M = require('./measure-changes.js'), es = new Set(M.EDGES.filter(e => e.variant === 'espeak').map(e => e.family)), g = {};
  for (const e of M.EDGES) { if (!e.attested || (es.has(e.family) && e.variant !== 'espeak')) continue; const k = `${e.family} (${e.from}–${e.to})`; (g[k] = g[k] || Object.assign([], { family: e.family, branch: e.branch, T: Math.round((e.to - e.from) / 100) })).push(e); }
  return g;
}
function one(name, table) {
  const M = require('./measure-changes.js'), g = groups()[name], a = g[0].a;
  const rowsOf = e => e.rows || JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'raw', 'pairs', e.file), 'utf8'));
  const cells = rows => { const r = quiet(() => M.measure({ name: 'x', a: 'a', b: 'b', from: 0, to: 100 }, false, rows)); let k = 0, n = 0, top = 0; const by = {}; for (const c of r.corr) { k += c.outs[c.a] || 0; n += c.opp; const o = by[c.a] = by[c.a] || {}; for (const [x, m] of Object.entries(c.outs)) o[x] = (o[x] || 0) + m; } for (const o of Object.values(by)) top += Math.max(...Object.values(o)); return { keep: k / n, split: 1 - top / n }; };
  const all = [...new Map(g.flatMap(rowsOf).filter(r => r[a] && seg(r[a])).map(r => [r.anc, r[a]])).entries()], anc = new Map(shuffle(all, rng(5)).slice(0, WORDS));
  const score = ps => Object.assign(dist(ps), cells(ps.map(([x, y], i) => ({ anc: 'w' + i, a: x, b: y }))));
  const real = g.map(e => { const ps = rowsOf(e).filter(r => anc.has(r.anc) && r[e.b] && seg(r[e.b])).map(r => [anc.get(r.anc), r[e.b]]); return Object.assign({ to: e.name.split(' > ')[1] }, score(ps)); }).filter(r => r.n >= 30);
  // rare sounds make the commonest outcome look commoner in short lists, so simulated lists are cut to the real length
  const w = [...anc.values()], size = Math.round(mean(real.map(r => r.n))), text = w.map((f, i) => `w${i} = ${f}`).join('\n'), sim = [];
  for (let s = 0; s < RUNS; s++) { const R = E.simulate({ seed: 'cc' + s, centuries: g.T, start: { name: 'A', text, stress: 'free' }, nMode: 'exactly', nLanguages: 1, lambda: 0, mu: 0, burstProb: 0, ...CFG, lexRate: 0, table }), end = R.lineages.find(l => l.endType === 'alive').snaps.at(-1).words; sim.push(score(shuffle(w.map((f, i) => end['w' + i] && [f, end['w' + i][0]]).filter(Boolean), rng(s)).slice(0, size))); }
  return { name, family: g.family, branch: g.branch, T: g.T, words: w.length, real, sim };
}
async function sound() {
  const G = groups(), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'panini-cc-')), out = {}, files = {};
  for (const b of new Set(Object.values(G).map(g => g.branch))) { files[b] = path.join(tmp, b.replace(/\W/g, '') + '.js'); execFileSync('node', [path.join(__dirname, 'build-change-table.js'), '--without', b, '--out', files[b]]); }
  const names = Object.keys(G);
  out.own = await pool(names, n => self(['one', n, G[n].family]));
  out.held = await pool(names, n => self(['one', n, IE.has(G[n].branch) ? 'synthetic:Indo-European' : 'synthetic'], { PANINI_CHANGE_TABLE: files[G[n].branch] }));
  fs.rmSync(tmp, { recursive: true });
  for (const [m, label] of [['own', "the family's own table"], ['held', 'held out: an invented pattern, the branch unseen']]) {
    console.log(`\n${label} (${RUNS} runs)\n${'group'.padEnd(40)} cent  words  edit: real / sim (10–90%)      class: real / sim    split: real / sim   unchanged: real / sim`);
    for (const r of out[m]) { const R = k => mean(r.real.map(x => x[k])), S = k => r.sim.map(x => x[k]); console.log(`${r.name.padEnd(40)} ${String(r.T).padStart(3)}  ${String(r.words).padStart(5)}   ${f2(R('edit'))} / ${f2(mean(S('edit')))} (${f2(q(S('edit'), .1))}–${f2(q(S('edit'), .9))})        ${f2(R('class'))} / ${f2(mean(S('class')))}          ${f2(R('split'))} / ${f2(mean(S('split')))}         ${pc(R('keep'))} / ${pc(mean(S('keep')))}`); }
    for (const k of ['edit', 'class', 'split', 'keep']) {
      const by = {}; for (const r of out[m]) (by[r.branch] = by[r.branch] || []).push({ r: mean(r.real.map(x => x[k])), s: mean(r.sim.map(x => x[k])) });
      const b = Object.fromEntries(Object.entries(by).map(([x, v]) => [x, { r: mean(v.map(y => y.r)), s: mean(v.map(y => y.s)) }])), v = boot(b, z => mean(z.map(x => x.s)) / mean(z.map(x => x.r)));
      const pit = out[m].flatMap(r => r.real.map(d => ({ b: r.name, p: mean(r.sim.map(s => s[k] < d[k] ? 1 : s[k] === d[k] ? .5 : 0)) }))), gs = {}; for (const x of pit) (gs[x.b] = gs[x.b] || []).push(x.p);
      const sh = f => mean(Object.values(gs).map(a => mean(a.map(p => f(p) ? 1 : 0))));
      console.log(`  ${k.padEnd(6)} simulated ÷ real ${f2(v[0])} (95% ${f2(v[1])}–${f2(v[2])}, ${Object.keys(b).length} branches)   real daughters below the simulated 10–90% range ${pc(sh(p => p < .1))}, inside ${pc(sh(p => p >= .1 && p <= .9))}, above ${pc(sh(p => p > .9))} (right: 10, 80, 10)`);
    }
  }
  return out;
}

// ---------- words and total ----------
const load = id => { let r = null; D.loadLanguage(id, (e, s) => { r = e ? null : s; }); return r; };
const lexOf = s => { const w = {}; for (const line of s.text.split('\n')) { const m = line.match(/^(.+?)\s*=\s*(.+)$/); if (m && m[1][0] !== '~') w[m[1].trim()] = m[2].split(/[,;~]/)[0].trim(); } return w; };
// [Panini ancestor, IE-CoR id, branch, table, [[Panini descendant, IE-CoR id, centuries]]]
const CASES = [
  ['lat', 112, 'Romance', 'Latin', [['ita', 39, 20], ['spa', 68, 20], ['fra', 25, 20], ['por', 56, 20], ['ron', 59, 20], ['cat', 17, 20]]],
  ['vsn', 105, 'Indo-Aryan', 'Sanskrit', [['hin', 35, 32], ['ben', 10, 32]]], ['sga', 127, 'Celtic', 'Old Irish', [['gle', 38, 12]]],
  ['chu', 100, 'Slavic', 'Proto-Slavic', [['bul', 15, 11], ['rus', 60, 11]]], ['pal', 178, 'Iranian', 'Proto-Iranian', [['pes', 54, 15]]],
  ['ang', 298, 'Germanic', 'English', [['eng', 22, 11]]], ['grc', 110, 'Greek', 'Ancient Greek', [['ell', 32, 24]]],
  ['och', null, 'Sinitic', 'synthetic', [['cmn', null, 26]]],
  ['pie', null, 'Indo-European', 'synthetic:Indo-European', [['hit', null, 31], ['vsn', null, 33], ['grc', null, 40], ['lat', null, 45], ['got', null, 49], ['xcl', null, 50], ['sga', null, 53], ['ang', null, 54], ['chu', null, 55], ['eng', null, 65], ['rus', null, 65], ['hin', null, 65], ['pes', null, 65]]]];
function iecor() {
  const { csv, raw } = require('./clics-lib.js'), K = JSON.parse(fs.readFileSync(path.join(__dirname, 'concept-keys.json'), 'utf8'));
  const g = new Map(csv(raw('iecor', 'parameters.csv')).map(p => [p.ID, K[p.Concepticon_ID]]).filter(x => x[1])), sets = new Map(), lex = new Map();
  for (const c of csv(raw('iecor', 'cognates.csv'))) (sets.get(c.Form_ID) || sets.set(c.Form_ID, []).get(c.Form_ID)).push(c.Cognateset_ID);
  for (const f of csv(raw('iecor', 'forms.csv'))) if (g.has(f.Parameter_ID)) { const k = f.Language_ID + '|' + g.get(f.Parameter_ID); if (!lex.has(k)) lex.set(k, new Set()); for (const s of sets.get(f.ID) || []) lex.get(k).add(s); }
  return { lex, glosses: [...new Set(g.values())] };
}
function lineage(i) { // one ancestor, all runs
  const [anc, aid, branch, table, desc] = CASES[i], S = load(anc), A = lexOf(S), T = Math.max(...desc.map(d => d[2])), IC = aid ? iecor() : null, r = rng(9);
  const sims = Array.from({ length: RUNS }, (_, s) => E.simulate({ seed: 'cl' + s, start: S, centuries: T, nMode: 'exactly', nLanguages: 1, lambda: 0, mu: 0, burstProb: 0, ...CFG, table }).lineages.find(l => l.endType === 'alive'));
  // likeness left above chance
  const left = (X, Y, gl) => { const z = shuffle(gl, r), o = dist(gl.map(g => [X[g], Y[g]])), c = dist(gl.map((g, j) => [X[g], Y[z[j]]])); return { edit: 1 - o.edit / c.edit, class: 1 - o.class / c.class, raw: o.edit, chance: c.edit }; };
  return desc.map(([did, dl, T]) => {
    const B0 = load(did), B = lexOf(B0), gl = Object.keys(A).filter(g => B[g] && seg(A[g]) && seg(B[g])), at = sims.map(l => l.snaps.filter(x => x.gen <= T).at(-1).words);
    const o = { name: `${S.name} > ${B0.name}`, branch, T, n: gl.length, real: left(A, B, gl), sim: at.map(w => { const gs = gl.filter(g => w[g]); return left(A, Object.fromEntries(gs.map(g => [g, w[g][0]])), gs); }) };
    if (IC) { const bl = IC.glosses.filter(g => { const a = IC.lex.get(aid + '|' + g), b = IC.lex.get(dl + '|' + g); return a && b && a.size && b.size && A[g]; }); o.basic = { n: bl.length, real: mean(bl.map(g => [...IC.lex.get(aid + '|' + g)].some(s => IC.lex.get(dl + '|' + g).has(s)) ? 1 : 0)), sim: at.map(w => mean(bl.filter(g => w[g]).map(g => w[g][1] === 'inherited' ? 1 : 0))) }; }
    return o;
  });
}
async function lexical(which) {
  const R = (await pool(CASES.map((_, i) => i).filter(i => which === 'total' || CASES[i][1]), i => self(['lineage', String(i)]))).flat();
  if (which === 'words') {
    console.log(`basic words kept (IE-CoR), ${RUNS} runs`);
    for (const r of R) console.log(`${r.name.padEnd(48)} ${String(r.T).padStart(2)} cent  ${r.basic.n} meanings  real ${pc(r.basic.real)}  sim ${pc(mean(r.basic.sim))} (${pc(q(r.basic.sim, .1))}–${pc(q(r.basic.sim, .9))})`);
    const by = {}; for (const r of R) (by[r.branch] = by[r.branch] || []).push({ r: 1 - r.basic.real, s: 1 - mean(r.basic.sim) });
    const v = boot(Object.fromEntries(Object.entries(by).map(([b, x]) => [b, { r: mean(x.map(y => y.r)), s: mean(x.map(y => y.s)) }])), z => mean(z.map(x => x.s)) / mean(z.map(x => x.r)));
    console.log(`  words replaced, simulated ÷ real ${f2(v[0])} (95% ${f2(v[1])}–${f2(v[2])}, ${Object.keys(by).length} branches)`);
  } else {
    console.log(`likeness to the ancestor left above chance (1 = identical, 0 = unrelated), ${RUNS} runs`);
    for (const r of R) console.log(`${r.name.padEnd(48)} ${String(r.T).padStart(2)} cent ${String(r.n).padStart(5)} meanings  all sounds: real ${f2(r.real.edit)} sim ${f2(mean(r.sim.map(x => x.edit)))} (${f2(q(r.sim.map(x => x.edit), .1))}–${f2(q(r.sim.map(x => x.edit), .9))})   consonant classes: real ${f2(r.real.class)} sim ${f2(mean(r.sim.map(x => x.class)))} (${f2(q(r.sim.map(x => x.class), .1))}–${f2(q(r.sim.map(x => x.class), .9))})   [raw ${f2(r.real.raw)}, chance ${f2(r.real.chance)}]`);
  }
  return R;
}
// ---------- grammar ----------
const kind = t => t === 'none' ? 'none' : /fix/.test(t) ? 'affix' : 'word';
const flat = g => { const o = {}; for (const k of ['order', 'adj', 'gen', 'num', 'adp', 'wh']) if (g[k]) o[k] = g[k]; for (const [k, m] of Object.entries(g.m || {})) o['~' + k] = kind(m.type || m);
  // strict: WALS gives one number of cases, spread over six markers here, so case counts once (affixes on at least half
  // of those given); the question particle is left out (a marker the hand sketches and WALS code differently)
  if (args.includes('--strict')) { const c = ['ACC', 'GEN', 'DAT', 'LOC', 'COM', 'ABL'].map(k => '~' + k).filter(k => o[k]); if (c.length) { const a = c.filter(k => o[k] === 'affix').length; for (const k of c) delete o[k]; o['~case'] = a * 2 >= c.length ? 'affix' : 'word'; } delete o['~Q']; }
  return o; };
function grammar() {
  const { GRAMMARS: G } = require('../src/grammardata.js'), Gr = require('../src/grammar.js'), by = {};
  // grammar moves on its own rates; marker forms matter only once worn to one sound, so the engine runs on its whole word list
  for (const [anc, , branch, table, desc] of CASES) {
    if (!G[anc]) { console.log('no grammar for', anc); continue; }
    const a = flat(G[anc]), S = load(anc), T = Math.max(...desc.map(d => d[2]));
    const sims = Array.from({ length: RUNS }, (_, s) => E.simulate({ seed: 'cg' + s, start: S, centuries: T, nMode: 'exactly', nLanguages: 1, lambda: 0, mu: 0, burstProb: 0, ...CFG, table }).lineages.find(l => l.endType === 'alive'));
    for (const [did, , t] of desc) {
      if (!G[did]) continue; const b = flat(G[did]), ks = Object.keys(a).filter(k => b[k]); if (ks.length < 6) continue;
      const set = ks.filter(k => k[0] !== '~'), mk = ks.filter(k => k[0] === '~'), df = (y, z, x = a) => z.length ? mean(z.map(k => x[k] !== y[k] ? 1 : 0)) : 0;
      // against the simulation's own start: real starting forms can correct a setting of the sketch, and that isn't change
      const ys = sims.map(l => flat(l.snaps.filter(x => x.gen <= t).at(-1).grammar)), y0 = sims.map(l => flat(l.snaps[0].grammar)), sd = z => mean(ys.map((y, i) => df(y, z, y0[i]))), r = { r: df(b, ks), s: sd(ks), rs: df(b, set), ss: sd(set), rm: df(b, mk), sm: sd(mk) };
      const at = ys.map((y, i) => df(y, ks, y0[i])); (by[anc === 'pie' ? 'PIE' : branch] = by[anc === 'pie' ? 'PIE' : branch] || []).push(r);
      console.log(`${(S.name + ' > ' + load(did).name).padEnd(48)} ${String(t).padStart(2)} cent ${String(ks.length).padStart(3)} settings  changed: real ${pc(r.r)} sim ${pc(r.s)} (${pc(q(at, .1))}–${pc(q(at, .9))})   order ${pc(r.rs)} / ${pc(r.ss)}   markers ${pc(r.rm)} / ${pc(r.sm)}   real: ${ks.filter(k => a[k] !== b[k]).map(k => `${k.replace('~', '')} ${a[k]}→${b[k]}`).join(', ')}`);
    }
  }
  for (const [label, f] of [['without Proto-Indo-European', k => k !== 'PIE'], ['Proto-Indo-European only', k => k === 'PIE']]) { const z = Object.fromEntries(Object.entries(by).filter(([k]) => f(k)).map(([k, v]) => [k, { r: mean(v.map(x => x.r)), s: mean(v.map(x => x.s)) }])), st = x => mean(x.map(y => y.s)) / mean(x.map(y => y.r)), v = Object.keys(z).length > 1 ? boot(z, st) : [st(Object.values(z))]; console.log(`  ${label}: simulated ÷ real ${f2(v[0])}${v[1] != null ? ` (95% ${f2(v[1])}–${f2(v[2])}, ${Object.keys(z).length} branches)` : ''}`); }
}
(async () => {
  if (PART === 'grammar') return grammar();
  if (PART === 'one') return console.log('JSON' + JSON.stringify(one(args[1], args[2])));
  if (PART === 'lineage') return console.log('JSON' + JSON.stringify(lineage(+args[1])));
  const o = PART === 'sound' ? await sound() : PART === 'words' || PART === 'total' ? await lexical(PART) : console.log('usage: sound | words | total | grammar');
  if (o && arg('--json')) fs.writeFileSync(arg('--json'), JSON.stringify(o));
})();
