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
  { name: 'Old English > Middle English', file: 'ang-enm.json', a: 'ancIpa', b: 'descIpa', from: 900, to: 1400 },
  { name: 'Middle English > English', file: 'enm-en.json', a: 'ancIpa', b: 'descIpa', from: 1400, to: 2000 },
];

const key = s => Ph.phonemeKey(Object.assign({}, s, { stress: false }));
const GAP = 2.2;
function sub(a, b) {
  if (a.t === b.t) return Ph.distance(Object.assign({}, a, { stress: false }), Object.assign({}, b, { stress: false }));
  if ((a.t === 'V' && Ph.isGlide(b)) || (b.t === 'V' && Ph.isGlide(a))) return 1.2; // i ~ j, u ~ w
  return 99;
}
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
const ENV_NOTATION = { initial: '#_', final: '_#', VV: 'V_V', preC: '_C', postC: 'C_', stressed: '[+stress]', unstressed: '[-stress]', '': '' };
const outKey = segs => segs.length ? segs.map(key).join('') : '∅';
const asSound = k => k === '∅' ? null : sound(k);

function measure(edge, list, given) {
  const rows = (given || JSON.parse(fs.readFileSync(path.join(DIR, edge.file), 'utf8'))).filter(r => r[edge.a] && r[edge.b]);
  const tokens = []; // { a, env, out, word }
  const ins = new Map();
  let changedWords = 0, dist = 0, pairs = 0;
  for (const r of rows) {
    const A = Ph.parse(r[edge.a]), B = Ph.parse(r[edge.b]);
    if (A.unknown.length || B.unknown.length || !A.segs.length || !B.segs.length) continue;
    const a = A.segs, b = B.segs;
    const { steps, cost } = align(a, b);
    pairs++; dist += cost / Math.max(a.length, b.length);
    if (Ph.render(a, { noStress: true }) !== Ph.render(b, { noStress: true })) changedWords++;
    let ai = 0;
    for (let s = 0; s < steps.length; s++) {
      const [as, bs] = steps[s];
      if (!as.length) { // insertion: located by the next ancestor sound
        const k = outKey(bs), env = ai >= a.length ? '_#' : ai === 0 ? '#_' : (Ph.isC(a[ai - 1]) && Ph.isC(a[ai]) ? 'C_C' : 'V_');
        const id = k + ' / ' + env; ins.set(id, (ins.get(id) || 0) + 1); continue;
      }
      tokens.push({ a: as.map(key).join(''), env: envOf(a, ai), out: outKey(bs), word: r.anc });
      ai += as.length;
    }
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
  return { edge: edge.name, from: edge.from, to: edge.to, pairs, changedWords, dist: dist / pairs, irregular: irregular / regularTokens, events, rules: rules.size, rows };
}

// How much do words change in Panini over the same span, scored the same way? Simulates from the
// edge's own ancestor words (one lineage, no splits) and aligns each simulated descendant with its
// ancestor.
function simulated(edge, rows, seeds) {
  const E = require('../src/engine.js');
  const words = rows.filter(r => !Ph.parse(r[edge.a]).unknown.length);
  const text = words.map((r, i) => `w${i} = ${r[edge.a]}`).join('\n');
  let changed = 0, dist = 0, n = 0;
  for (let s = 0; s < seeds; s++) {
    const R = E.simulate({ seed: 'measure-' + s, centuries: Math.round((edge.to - edge.from) / 100), start: { name: 'A', text, stress: 'free' }, nMode: 'exactly', nLanguages: 1, lambda: 0, mu: 0 });
    const l = R.lineages.find(x => x.endType === 'alive');
    const end = l.snaps.at(-1).words;
    words.forEach((r, i) => {
      const w = end['w' + i]; if (!w) return;
      const a = Ph.parse(r[edge.a]).segs, b = Ph.parse(w[0]).segs;
      n++; if (Ph.render(a, { noStress: true }) !== Ph.render(b, { noStress: true })) changed++;
      dist += align(a, b).cost / Math.max(a.length, b.length);
    });
    // the method's own error: measure the simulated pairs, where the true rules are known
    if (s === 0) {
      const simRows = words.map((r, i) => end['w' + i] && { anc: 'w' + i, [edge.a]: r[edge.a], [edge.b]: end['w' + i][0] }).filter(Boolean);
      const log = console.log; console.log = () => {};
      const m = measure(edge, false, simRows);
      console.log = log;
      const truth = l.events.filter(e => e.kind === 'sound' && e.id !== 'marginal-merger').length, mm = l.events.filter(e => e.id === 'marginal-merger').length;
      console.log(`  method check on Panini's output: ${truth} rules applied plus ${mm} leftover mergers (3% irregular); measured ${m.rules} rules, ${(100 * m.irregular).toFixed(1)}% irregular`);
    }
  }
  console.log(`  Panini over the same span: words changed ${(100 * changed / n).toFixed(0)}%, mean alignment distance per sound ${(dist / n).toFixed(2)}`);
}

const list = process.argv.includes('--list');
const out = EDGES.map(e => { const r = measure(e, list); simulated(e, r.rows, 3); delete r.rows; return r; });
fs.writeFileSync(path.join(DIR, 'events.json'), JSON.stringify(out, null, 1));
