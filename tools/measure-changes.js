// The measured change model, pilot: regular sound changes counted from ancestor–descendant word
// pairs, one documented step at a time (docs/ROADMAP.md, "A change model measured from
// ancestor–descendant pairs"). Reads raw/pairs/*.json (tools/extract-pairs.js, tools/pairs-ipa.mjs).
//
// For each edge (Old English > Middle English, Middle English > English):
//  1. every pair is aligned sound by sound (Needleman–Wunsch on Panini's feature distance, plus a
//     move that lets one vowel become a diphthong or the reverse);
//  2. each ancestor sound is put in an environment (vowels: stressed, unstressed, final;
//     consonants: initial, final, between vowels, before a consonant, after one);
//  3. per ancestor sound, an outcome other than itself that most of its words show (at least half,
//     and at least MIN words) is one regular change event, unconditioned if it holds across all
//     environments, else conditioned on the environment where it holds. The unit is the event,
//     never the word: a change that hits 200 words is still one event;
//  4. words that don't follow their environment's main outcome are counted as irregular;
//  5. each event is sorted into Panini's change types with the classifier Index Diachronica uses.
// Usage: node tools/measure-changes.js [--list]
const fs = require('fs');
const path = require('path');
const Ph = require('../src/phonology.js');
const { sound, changeType } = require('./classify-change.js');

const DIR = path.join(__dirname, '..', 'raw', 'pairs');
const MIN = 5;
// edges: file, ancestor and descendant fields, and dates (years CE) of the two stages
const EDGES = [
  { name: 'Old English > Middle English', family: 'English', branch: 'Germanic', attested: true, file: 'ang-enm.json', a: 'ancIpa', b: 'descIpa', from: 900, to: 1400 },
  { name: 'Middle English > English', family: 'English', branch: 'Germanic', attested: true, file: 'enm-en.json', a: 'ancIpa', b: 'descIpa', from: 1400, to: 2000 },
];
// and one edge per ancestor and daughter from tools/edges.js (tools/extract-pairs.js writes raw/pairs/<id>.json)
const MIN_PAIRS = 150;
const NOISE = [];
const ALIAS = { Norwegian: 'Norwegian Bokmål' }; // Wiktionary uses both for the same descendants
const fixIpa = s => (s || '').replace(/ε/g, 'ɛ'); // eSpeak's Danish writes a Greek epsilon
{
  const { EDGES: MORE, MODERN } = require('./edges.js');
  for (const E of MORE) {
    const file = path.join(DIR, E.id + '.json');
    if (!fs.existsSync(file)) continue;
    const by = new Map();
    for (const r of JSON.parse(fs.readFileSync(file, 'utf8'))) {
      const lang = ALIAS[r.lang] || r.lang;
      if (!by.has(lang)) by.set(lang, new Map());
      if (!by.get(lang).has(r.anc)) by.get(lang).set(r.anc, Object.assign({}, r, { descIpa: fixIpa(r.descIpa) }));
    }
    for (const [lang, m] of by) if (m.size >= MIN_PAIRS) {
      EDGES.push({ name: `${E.name} > ${lang}`, family: E.name, branch: E.branch || E.name, attested: !!E.attested, rows: [...m.values()], a: 'ancIpa', b: 'descIpa', from: E.date, to: (E.daughterTo && E.daughterTo[lang]) || E.to || MODERN });
      // the same pairs with the ancestor read by eSpeak too: both sides in one transcription system
      if (E.ancVoice) EDGES.push({ name: `${E.name} (eSpeak) > ${lang}`, family: E.name, branch: E.branch || E.name, attested: !!E.attested, variant: 'espeak', rows: [...m.values()], a: 'ancIpaEs', b: 'descIpa', from: E.date, to: E.to || MODERN });
    }
    // notation alone: the same ancestor words in Wiktionary's IPA and in eSpeak's
    if (E.ancVoice) NOISE.push({ name: E.name, rows: [...new Map([...by.values()].flatMap(m => [...m.values()]).map(r => [r.anc, r])).values()] });
  }
}

const key = s => Ph.phonemeKey(Object.assign({}, s, { stress: false }));
const GAP = 2.2;
function sub(a, b) {
  if (a.t === b.t) return Ph.distance(Object.assign({}, a, { stress: false }), Object.assign({}, b, { stress: false }));
  if ((a.t === 'V' && Ph.isGlide(b)) || (b.t === 'V' && Ph.isGlide(a))) return 1.2; // i ~ j, u ~ w
  return 99;
}
// distance contributed by ancestor consonants and by ancestor vowels, per ancestor sound of each kind
function split(a, steps) {
  const o = { C: 0, V: 0, nC: 0, nV: 0 };
  for (const [as, bs] of steps) {
    if (!as.length) continue;
    const t = as[0].t, c = !bs.length ? GAP : bs.length === as.length && as.length === 1 ? Math.min(GAP * 2, sub(as[0], bs[0])) : 0.6 + Math.min(...as.flatMap(x => bs.map(y => sub(x, y))));
    o[t] += c; o['n' + t] += as.length;
  }
  return o;
}
const addSplit = (acc, o) => { for (const k of Object.keys(o)) acc[k] = (acc[k] || 0) + o[k]; };
const diph = (x, y) => x && y && x.t === 'V' && (y.t === 'V' || Ph.isGlide(y));
// align ancestor a with descendant b; returns [[aSegs, bSegs], ...] with one ancestor sound (or none) per step
function align(a, b) {
  const n = a.length, m = b.length, D = [], P = [];
  for (let i = 0; i <= n; i++) { D.push(new Array(m + 1).fill(Infinity)); P.push(new Array(m + 1).fill(null)); }
  D[0][0] = 0;
  for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) {
    const d = D[i][j]; if (d === Infinity) continue;
    const go = (ii, jj, c, mv) => { if (ii <= n && jj <= m && d + c < D[ii][jj]) { D[ii][jj] = d + c; P[ii][jj] = mv; } };
    if (i < n && j < m) go(i + 1, j + 1, sub(a[i], b[j]), [1, 1]);
    if (i < n) go(i + 1, j, GAP, [1, 0]);
    if (j < m) go(i, j + 1, GAP, [0, 1]);
    if (i < n && j + 1 < m && a[i].t === 'V' && diph(b[j], b[j + 1])) go(i + 1, j + 2, Math.min(sub(a[i], b[j]), sub(a[i], b[j + 1])) + 0.6, [1, 2]); // diphthongization
    if (i + 1 < n && j < m && b[j].t === 'V' && diph(a[i], a[i + 1])) go(i + 2, j + 1, Math.min(sub(a[i], b[j]), sub(a[i + 1], b[j])) + 0.6, [2, 1]); // monophthongization
  }
  const steps = []; let i = n, j = m;
  while (i > 0 || j > 0) { const [di, dj] = P[i][j]; steps.unshift([a.slice(i - di, i), b.slice(j - dj, j)]); i -= di; j -= dj; }
  return { steps, cost: D[n][m] };
}
function envOf(w, i) {
  const s = w[i], p = w[i - 1], n = w[i + 1];
  if (s.t === 'V') return i === w.length - 1 && w.filter(Ph.isNuc).length > 1 ? 'final' : (s.stress || w.filter(Ph.isNuc).length === 1) ? 'stressed' : 'unstressed';
  if (i === 0) return 'initial';
  if (i === w.length - 1) return 'final';
  if (Ph.isV(p) && Ph.isV(n)) return 'VV';
  if (Ph.isC(n)) return 'preC';
  return 'postC';
}
// the finer context for the correspondence table, shared with the engine (src/tablechange.js)
const { ctxOf } = require('../src/tablechange.js');
const ENV_NOTATION = { initial: '#_', final: '_#', VV: 'V_V', preC: '_C', postC: 'C_', stressed: '[+stress]', unstressed: '[-stress]', '': '' };
const outKey = segs => segs.length ? segs.map(key).join('') : '∅';
const asSound = k => k === '∅' ? null : sound(k);

function measure(edge, list, given) {
  const rows = (given || edge.rows || JSON.parse(fs.readFileSync(path.join(DIR, edge.file), 'utf8'))).filter(r => r[edge.a] && r[edge.b]);
  const tokens = []; // { a, env, out, word }
  const ins = new Map();
  let changedWords = 0, dist = 0, pairs = 0; const cv = {};
  for (const r of rows) {
    const A = Ph.parse(r[edge.a]), B = Ph.parse(r[edge.b]);
    if (A.unknown.length || B.unknown.length || !A.segs.length || !B.segs.length) continue;
    const a = A.segs, b = B.segs;
    const { steps, cost } = align(a, b);
    pairs++; dist += cost / Math.max(a.length, b.length); addSplit(cv, split(a, steps));
    if (Ph.render(a, { noStress: true }) !== Ph.render(b, { noStress: true })) changedWords++;
    let ai = 0;
    for (let s = 0; s < steps.length; s++) {
      const [as, bs] = steps[s];
      if (!as.length) { // insertion: located by the next ancestor sound
        const k = outKey(bs), env = ai >= a.length ? '_#' : ai === 0 ? '#_' : (Ph.isC(a[ai - 1]) && Ph.isC(a[ai]) ? 'C_C' : 'V_');
        const id = k + ' / ' + env; ins.set(id, (ins.get(id) || 0) + 1); continue;
      }
      tokens.push({ a: as.map(key).join(''), env: envOf(a, ai), ctx: ctxOf(a, ai, as.length), out: outKey(bs), word: r.anc });
      ai += as.length;
    }
  }
  // the full correspondence table: for each ancestor sound and environment, how often it occurs
  // (its opportunities) and every outcome with its count
  const corr = new Map();
  for (const t of tokens) {
    const k = t.a + '|' + t.ctx;
    if (!corr.has(k)) corr.set(k, { a: t.a, env: t.ctx, opp: 0, outs: {} });
    const c = corr.get(k); c.opp++; c.outs[t.out] = (c.outs[t.out] || 0) + 1;
  }
  // per ancestor sound: overall and per-environment outcomes
  const by = new Map();
  for (const t of tokens) { if (!by.has(t.a)) by.set(t.a, []); by.get(t.a).push(t); }
  const top = ts => { const c = new Map(); for (const t of ts) c.set(t.out, (c.get(t.out) || 0) + 1); const [o, n] = [...c].sort((x, y) => y[1] - x[1])[0]; return { o, n, share: n / ts.length }; };
  const events = []; let irregular = 0, regularTokens = 0;
  for (const [a, ts] of by) {
    if (ts.length < MIN) continue;
    const all = top(ts);
    const envs = new Map(); for (const t of ts) { if (!envs.has(t.env)) envs.set(t.env, []); envs.get(t.env).push(t); }
    // unconditioned only if the same outcome holds in every environment with enough words
    const everywhere = all.o !== a && [...envs.values()].every(et => et.length < MIN || (top(et).o === all.o && top(et).share >= 0.5));
    const general = everywhere ? all.o : a; // the sound's usual fate
    if (general !== a) events.push({ a, b: general, env: '', n: all.n, of: ts.length });
    for (const [env, et] of envs) {
      const e = top(et);
      const main = e.share >= 0.5 && e.n >= MIN ? e.o : general;
      if (main !== general && e.share >= 0.5 && e.n >= MIN) events.push({ a, b: main, env, n: e.n, of: et.length });
      for (const t of et) { regularTokens++; if (t.out !== main) irregular++; }
    }
  }
  for (const [id, n] of ins) if (n >= MIN) { const [b, env] = id.split(' / '); events.push({ a: '∅', b, env: env, n, of: n, insertion: true }); }
  for (const e of events) {
    const envNote = e.insertion ? e.env : ENV_NOTATION[e.env];
    const A = e.a === '∅' ? null : asSound(e.a), B = asSound(e.b);
    // a vowel becoming ə where it is unstressed is reduction (the shared classifier doesn't see stress)
    const toSchwa = B && B.segs.length === 1 && B.seg.t === 'V' && B.seg.h === 1 && B.seg.b === 'c' && !B.seg.r;
    e.type = A && A.seg && A.seg.t === 'V' && toSchwa && (e.env === 'unstressed' || e.env === 'final') ? 'reduction'
      : changeType(A, B, envNote || '') || 'unclassified';
    e.notation = `${e.a} > ${e.b}${envNote ? ' / ' + envNote : ''}`;
  }
  const span = (edge.to - edge.from) / 1000;
  const types = {}; for (const e of events) types[e.type] = (types[e.type] || 0) + 1;
  // Panini's rules are cut coarser: f > v, s > z, θ > ð between vowels is one intervocalic-voicing
  // rule. Events of the same type in the same environment count as one rule.
  const rules = new Map(); for (const e of events) { const k = e.type + '|' + e.env; if (!rules.has(k)) rules.set(k, []); rules.get(k).push(e); }
  console.log(`\n${edge.name} (${edge.from}–${edge.to}): ${pairs} pairs`);
  console.log(`  words changed ${(100 * changedWords / pairs).toFixed(0)}%, mean alignment distance per sound ${(dist / pairs).toFixed(2)}, irregular ${(100 * irregular / regularTokens).toFixed(1)}% of sounds`);
  console.log(`  ${events.length} regular change events (${(events.length / span).toFixed(0)} per millennium); grouped as Panini cuts its rules, ${rules.size} (${(rules.size / span / 10).toFixed(1)} per century; Panini's default is 1.5)`);
  console.log('  by type:', Object.entries(types).sort((x, y) => y[1] - x[1]).map(([k, v]) => `${k} ${v}`).join(', '));
  if (list) for (const e of events.sort((x, y) => y.n - x.n)) console.log(`    ${e.notation.padEnd(24)} ${String(e.n).padStart(4)}/${String(e.of).padEnd(5)} ${e.type}`);
  return { edge: edge.name, from: edge.from, to: edge.to, pairs, changedWords, dist: dist / pairs, distC: cv.C / cv.nC, distV: cv.V / cv.nV, irregular: irregular / regularTokens, events, rules: rules.size, rows, corr: [...corr.values()] };
}

// How much do words change in Panini over the same span, scored the same way? Simulates from the
// edge's own ancestor words (one lineage, no splits) and aligns each simulated descendant with its
// ancestor.
function simulated(edge, rows, seeds) {
  const E = require('../src/engine.js');
  const words = rows.filter(r => !Ph.parse(r[edge.a]).unknown.length).slice(0, 2000);
  const res = {};
  const text = words.map((r, i) => `w${i} = ${r[edge.a]}`).join('\n');
  let changed = 0, dist = 0, n = 0; const cv = {};
  for (let s = 0; s < seeds; s++) {
    const R = E.simulate({ seed: 'measure-' + s, centuries: Math.round((edge.to - edge.from) / 100), start: { name: 'A', text, stress: 'free' }, nMode: 'exactly', nLanguages: 1, lambda: 0, mu: 0 });
    const l = R.lineages.find(x => x.endType === 'alive');
    const end = l.snaps.at(-1).words;
    words.forEach((r, i) => {
      const w = end['w' + i]; if (!w) return;
      const a = Ph.parse(r[edge.a]).segs, b = Ph.parse(w[0]).segs;
      n++; if (Ph.render(a, { noStress: true }) !== Ph.render(b, { noStress: true })) changed++;
      const al = align(a, b); dist += al.cost / Math.max(a.length, b.length); addSplit(cv, split(a, al.steps));
    });
    // the method's own error: measure the simulated pairs, where the true rules are known
    if (s === 0) {
      const simRows = words.map((r, i) => end['w' + i] && { anc: 'w' + i, [edge.a]: r[edge.a], [edge.b]: end['w' + i][0] }).filter(Boolean);
      const log = console.log; console.log = () => {};
      const m = measure(edge, false, simRows);
      console.log = log;
      const truth = l.events.filter(e => e.kind === 'sound' && e.id !== 'marginal-merger').length, mm = l.events.filter(e => e.id === 'marginal-merger').length;
      console.log(`  method check on Panini's output: ${truth} rules applied plus ${mm} leftover mergers (3% irregular); measured ${m.rules} rules, ${(100 * m.irregular).toFixed(1)}% irregular`);
      Object.assign(res, { truth: truth + mm, measuredRules: m.rules, methodIrr: m.irregular });
    }
  }
  console.log(`  Panini over the same span: words changed ${(100 * changed / n).toFixed(0)}%, mean alignment distance per sound ${(dist / n).toFixed(2)}`);
  return Object.assign(res, { changed: changed / n, dist: dist / n, distC: cv.C / cv.nC, distV: cv.V / cv.nV });
}

module.exports = { align, split, measure, EDGES };
if (require.main === module) main();
function main() {
const list = process.argv.includes('--list');
const only = process.argv.slice(2).filter(a => !a.startsWith('--'));
const out = EDGES.filter(e => !only.length || only.some(o => e.name.includes(o))).map(e => {
  const r = measure(e, list); r.sim = simulated(e, r.rows, 2); delete r.rows; return r;
});
const meta = r => { const e = EDGES.find(x => x.name === r.edge); return { family: e.family, branch: e.branch || e.family, variant: e.variant || 'wiktionary' }; };
// a run limited to some edges must not overwrite the shared outputs the table is built from
if (!only.length) fs.writeFileSync(path.join(DIR, 'correspondences.json'), JSON.stringify(out.map(r => Object.assign({ edge: r.edge, from: r.from, to: r.to, pairs: r.pairs }, meta(r), { cells: r.corr }))));
if (!only.length) fs.writeFileSync(path.join(DIR, 'events.json'), JSON.stringify(out.map(r => Object.assign({}, r, { corr: undefined })), null, 1));
// the transcription noise floor: one language read by two systems, aligned the same way
for (const N of NOISE) {
  const acc = {}; let d = 0, n = 0, same = 0;
  for (const r of N.rows) {
    if (!r.ancIpa || !r.ancIpaEs) continue;
    const A = Ph.parse(r.ancIpa), B = Ph.parse(r.ancIpaEs);
    if (A.unknown.length || B.unknown.length || !A.segs.length || !B.segs.length) continue;
    const al = align(A.segs, B.segs); d += al.cost / Math.max(A.segs.length, B.segs.length); n++; addSplit(acc, split(A.segs, al.steps));
    if (Ph.render(A.segs, { noStress: true }) === Ph.render(B.segs, { noStress: true })) same++;
  }
  console.log(`\nnoise floor, ${N.name} in Wiktionary's IPA against eSpeak's (${n} words): identical ${(100 * same / n).toFixed(0)}%, distance per sound ${(d / n).toFixed(2)} (consonants ${(acc.C / acc.nC).toFixed(2)}, vowels ${(acc.V / acc.nV).toFixed(2)})`);
}
// summary: real against Panini; rules corrected by the method's over-count on Panini's own output
const pad = (x, n) => String(x).padStart(n);
console.log('\nedge                                         cent  pairs  changed real/Panini  dist real/Panini  rules  per cent. (corrected)  irregular real/method');
for (const r of out) r.line = '';
console.log('\nconsonants and vowels: distance per ancestor sound, real / Panini');
for (const r of out) console.log(`${r.edge.padEnd(44)} consonants ${r.distC.toFixed(2)} / ${r.sim.distC.toFixed(2)}   vowels ${r.distV.toFixed(2)} / ${r.sim.distV.toFixed(2)}`);
for (const r of out) {
  const c = (r.to - r.from) / 100, f = r.sim.truth ? r.sim.measuredRules / r.sim.truth : 1;
  console.log(`${r.edge.padEnd(44)} ${pad(c, 4)} ${pad(r.pairs, 6)}   ${pad((100 * r.changedWords / r.pairs).toFixed(0), 3)}% / ${pad((100 * r.sim.changed).toFixed(0), 3)}%        ${r.dist.toFixed(2)} / ${r.sim.dist.toFixed(2)}     ${pad(r.rules, 4)}   ${pad((r.rules / c).toFixed(1), 4)} (${(r.rules / f / c).toFixed(1)})            ${(100 * r.irregular).toFixed(0)}% / ${(100 * r.sim.methodIrr).toFixed(0)}%`);
}
}
