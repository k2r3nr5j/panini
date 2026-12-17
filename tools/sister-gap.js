// Icelanders can read Old Norse, Danes can't: do simulated sister languages differ that much in how conservative they are?
// Old Norse > Icelandic, Danish, Swedish, Norwegian (8 centuries) against simulated sisters: independent lineages from
// Old Norse, as if they split at once, which gives the engine its widest gaps. Measures, all on the same footing:
//   words    share of IE-CoR's basic meanings with a new word
//   sounds   broad consonant classes changed on inherited words (hardly depends on notation)
//   grammar  share of settings changed (case counted once, as change-check.js --strict)
//   known    share of basic meanings whose word an Old Norse reader could recognise: at most a third of the consonant
//            classes differ (chance: meanings shuffled)
// With --trees the sisters come from branching families instead, as on the page: four living languages of one run.
// Usage: node tools/sister-gap.js [runs] [--trees]
const fs = require('fs'), path = require('path');
const E = require('../src/engine.js'), D = require('../src/data.js'), Ph = require('../src/phonology.js'), { GRAMMARS: G } = require('../src/grammardata.js'), { csv, raw } = require('./clics-lib.js');
const CFG = JSON.parse(process.env.PANINI_CFG || '{}'); // extra engine settings, e.g. {"lexTie": 0.5}
const N = +process.argv[2] || 100, T = 8, mean = a => a.reduce((x, y) => x + y, 0) / a.length, q = (a, p) => a.slice().sort((x, y) => x - y)[Math.floor((a.length - 1) * p)], pc = x => (100 * x).toFixed(0).padStart(3) + '%';
const load = id => { let r; D.loadLanguage(id, (e, s) => { r = s; }); return r; };
const lexOf = s => { const w = {}; for (const l of s.text.split('\n')) { const m = l.match(/^(.+?)\s*=\s*(.+)$/); if (m && m[1][0] !== '~') w[m[1].trim()] = m[2].split(/[,;~]/)[0].trim(); } return w; };
const cls = s => { const c = Ph.render([Object.assign({}, s, { stress: false })], { noStress: true }).normalize('NFD')[0]; return /[pbfvɸβʙ]/.test(c) ? 'P' : /[tdθðʈɖ]/.test(c) ? 'T' : /[szʃʒɕʑʂʐçc]/.test(c) ? 'S' : /[kgɡxɣqɢχʁɟ]/.test(c) ? 'K' : /[mɱ]/.test(c) ? 'M' : /[nɲŋɳɴ]/.test(c) ? 'N' : /[lrɾɹɭʀɽʎɻʟ]/.test(c) ? 'R' : /[wʋɥ]/.test(c) ? 'W' : /[jʝ]/.test(c) ? 'J' : 'H'; };
const sk = f => Ph.parse(f).segs.filter(x => x.t !== 'V').map(cls);
const lev = (a, b) => { const d = Array.from({ length: b.length + 1 }, (_, j) => j); for (let i = 1; i <= a.length; i++) { let p = d[0]; d[0] = i; for (let j = 1; j <= b.length; j++) { const t = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, p + (a[i - 1] === b[j - 1] ? 0 : 1)); p = t; } } return d[b.length]; };
const nd = (x, y) => { const a = sk(x), b = sk(y); return lev(a, b) / Math.max(a.length, b.length, 1); };
const K = JSON.parse(fs.readFileSync(path.join(__dirname, 'concept-keys.json'), 'utf8')), gl = new Map(csv(raw('iecor', 'parameters.csv')).map(p => [p.ID, K[p.Concepticon_ID]]).filter(x => x[1]));
const sets = new Map(), lex = new Map(); for (const c of csv(raw('iecor', 'cognates.csv'))) (sets.get(c.Form_ID) || sets.set(c.Form_ID, []).get(c.Form_ID)).push(c.Cognateset_ID);
for (const f of csv(raw('iecor', 'forms.csv'))) if (gl.has(f.Parameter_ID)) { const k = f.Language_ID + '|' + gl.get(f.Parameter_ID); if (!lex.has(k)) lex.set(k, new Set()); for (const s of sets.get(f.ID) || []) lex.get(k).add(s); }
const kind = t => t === 'none' ? 'none' : /fix/.test(t) ? 'affix' : 'word';
const flat = g => { const o = {}; for (const k of ['order', 'adj', 'gen', 'num', 'adp', 'wh']) if (g[k]) o[k] = g[k]; const m = Object.fromEntries(Object.entries(g.m).map(([k, v]) => [k, kind(v.type || v)])); for (const k of ['PL', 'DEF', 'INDEF', 'PAST', 'FUT', 'NEG']) if (m[k]) o[k] = m[k]; if (m.GEN) o.case = ['ACC', 'GEN', 'DAT'].filter(k => m[k] === 'affix').length >= 2 ? 'affix' : 'word'; return o; };
const S = load('non'), A = lexOf(S), A0 = flat(G.non);
const LANGS = [['isl', 36], ['nor', 58], ['swe', 69], ['dan', 20]], basic = [...new Set(gl.values())].filter(g => A[g] && lex.get('302|' + g)?.size && LANGS.every(([id, n]) => lex.get(n + '|' + g)?.size));
const gk = Object.keys(A0).filter(k => k !== 'case' && LANGS.every(([id]) => flat(G[id])[k])).concat('case');
const GDAN = { case: 'word' }; // WALS has no case count for Danish and Norwegian; like Swedish, nouns have no case endings left
const known = (B, gs) => mean(gs.map(g => nd(A[g], B[g]) <= 1 / 3 ? 1 : 0));
const real = LANGS.map(([id, n]) => { const B = lexOf(load(id)), g = basic.filter(x => B[x]), kept = new Set(basic.filter(x => [...lex.get('302|' + x)].some(s => lex.get(n + '|' + x).has(s)))), f = Object.assign({}, flat(G[id])); if (!f.case) f.case = GDAN.case; return { name: load(id).name, words: 1 - kept.size / basic.length, sounds: mean(g.filter(x => kept.has(x)).map(x => nd(A[x], B[x]))), grammar: mean(gk.map(k => A0[k] !== f[k] ? 1 : 0)), known: known(B, g) }; });
console.log(`${basic.length} basic meanings, ${gk.length} grammar settings (${gk.join(' ')})`);
const M = ['words', 'sounds', 'grammar', 'known'];
for (const r of real) console.log(r.name.padEnd(28), M.map(m => `${m} ${pc(r[m])}`).join('   '));
const gap = Object.fromEntries(M.map(m => [m, Math.abs(real[3][m] - real[0][m])]));
console.log('Icelandic against Danish'.padEnd(28), M.map(m => `${m} ${pc(gap[m])}`).join('   '));
const cor = (a, b) => { const x = mean(a), y = mean(b); return a.reduce((t, v, i) => t + (v - x) * (b[i] - y), 0) / Math.sqrt(a.reduce((t, v) => t + (v - x) ** 2, 0) * b.reduce((t, v) => t + (v - y) ** 2, 0)); };
console.log(`real, 4 sisters: correlation words–sounds ${cor(real.map(r => r.words), real.map(r => r.sounds)).toFixed(2)}, words–grammar ${cor(real.map(r => r.words), real.map(r => r.grammar)).toFixed(2)}, sounds–grammar ${cor(real.map(r => r.sounds), real.map(r => r.grammar)).toFixed(2)}`);
for (const table of ['Old Norse', 'synthetic']) {
  const TREES = process.argv.includes('--trees'), fams = [];
  const sim = Array.from({ length: N }, (_, i) => { const R = E.simulate({ seed: (table === 'synthetic' ? 'sgx' : 'sg') + i, start: S, centuries: T, ...(TREES ? { nMode: 'exactly', nLanguages: 4 } : { nMode: 'exactly', nLanguages: 1, lambda: 0, mu: 0 }), ...CFG, table: table === 'synthetic' ? 'synthetic:Indo-European' : table }), out = R.lineages.filter(l => l.endType === 'alive').map(l => { const s = l.snaps.at(-1), B = Object.fromEntries(Object.entries(s.words).map(([g, v]) => [g, v[0]])), g = basic.filter(x => B[x]), k = g.filter(x => s.words[x][1] === 'inherited'), f = flat(s.grammar); return { words: 1 - k.length / g.length, sounds: mean(k.map(x => nd(A[x], B[x]))), grammar: mean(gk.map(k => A0[k] !== f[k] ? 1 : 0)), known: known(B, g) }; }); fams.push(out); return out; }).flat();
  console.log(`\nsimulated, ${table} table, ${N} runs`);
  for (const m of M) { const v = sim.map(x => x[m]), gs = [], four = []; for (let i = 0; i < N; i++) for (let j = 0; j < i; j++) gs.push(Math.abs(v[i] - v[j])); let z = 5; const rnd = () => (z = (z * 16807) % 2147483647) / 2147483647; if (TREES) for (const f of fams) { const s = f.map(x => x[m]); four.push(Math.max(...s) - Math.min(...s)); } else for (let t = 0; t < 4000; t++) { const s = Array.from({ length: 4 }, () => v[Math.floor(rnd() * v.length)]); four.push(Math.max(...s) - Math.min(...s)); }
    console.log(`  ${m.padEnd(8)} median ${pc(q(v, .5))} (10–90% ${pc(q(v, .1))}–${pc(q(v, .9))}, sd ${pc(Math.sqrt(mean(v.map(x => (x - mean(v)) ** 2))))})   widest gap among four sisters: median ${pc(q(four, .5))}; at least Icelandic–Danish's ${pc(gap[m])} in ${pc(mean(four.map(x => x >= gap[m] - 1e-9 ? 1 : 0)))} of families   as conservative as Icelandic ${pc(mean(v.map(x => (m === 'known' ? x >= real[0][m] : x <= real[0][m]) ? 1 : 0)))}, as changed as Danish ${pc(mean(v.map(x => (m === 'known' ? x <= real[3][m] : x >= real[3][m]) ? 1 : 0)))}`); }
  console.log(`  correlation words–sounds ${cor(sim.map(r => r.words), sim.map(r => r.sounds)).toFixed(2)}, words–grammar ${cor(sim.map(r => r.words), sim.map(r => r.grammar)).toFixed(2)}, sounds–grammar ${cor(sim.map(r => r.sounds), sim.map(r => r.grammar)).toFixed(2)}`);
}
