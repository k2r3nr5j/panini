// What does a human language look like as a state? A profile of real languages' word forms and
// sounds, and a test of whether it tells real languages from Panini's degenerate long runs.
//
// Features, on the core vocabulary (D.BASE_MEANINGS, about 150 meanings), the same for real and
// simulated languages (FEATURES below). Each is transformed to a roughly symmetric scale (log for
// lengths and counts, logit for shares, with a small floor so 0% and 100% stay finite) and the
// real languages' vectors are fitted with a multivariate normal; its covariance is shrunk toward
// the diagonal (weight SHRINK) so it can be estimated from about 140 languages. A language's
// distance from the human range is its Mahalanobis distance d.
//
// Evidence test:
//   - every real language against a profile fitted without it (leave-one-out): the 95th and 99th
//     percentiles of those distances are the thresholds for "outside";
//   - short simulations (10–20 centuries from real languages) should fall inside;
//   - long runs (140 centuries from English) should fall outside if the profile captures what is
//     wrong with them; the features that contribute most are listed.
// Real languages: every attested starting language Panini ships (NorthEuraLex and the ancient
// lists), reconstructed ones left out. Mostly Eurasian: see docs/MEASURED.md.
// Usage: node tools/state-profile.js [--seeds 2] [--json]
const fs = require('fs');
const path = require('path');
const E = require('../src/engine.js');
const D = require('../src/data.js');
const Ph = require('../src/phonology.js');
let Typ = null; try { Typ = require('../src/typology.js'); } catch (_) {}

const args = process.argv.slice(2);
const SEEDS = +(args.includes('--seeds') ? args[args.indexOf('--seeds') + 1] : 2);
const SHRINK = 0.3;
// floor on each feature's spread: with about 110 languages of about 150 words, the data can't resolve
// shares much below one word in a few thousand, and a feature where nearly every real language sits
// at zero (triple runs) would otherwise make one such word count as five standard deviations
const SD_FLOOR = 0.5;
const CORE = Object.keys(D.BASE_MEANINGS);
const keyOf = s => Ph.phonemeKey(Object.assign({}, s, { stress: false }));

// ---------- features ----------
const logit = (p, n) => { const e = 0.5 / Math.max(n, 1); const q = Math.min(1 - e, Math.max(e, p)); return Math.log(q / (1 - q)); };
function features(forms) {
  const words = forms.map(f => Ph.parse(f).segs).filter(s => s.length);
  const n = words.length;
  const keys = words.map(w => w.map(keyOf).join(''));
  const count = new Map(); keys.forEach(k => count.set(k, (count.get(k) || 0) + 1));
  const lens = words.map(w => w.length);
  const meanLen = lens.reduce((a, b) => a + b, 0) / n;
  const sdLen = Math.sqrt(lens.reduce((a, b) => a + (b - meanLen) ** 2, 0) / n);
  const snd = new Map(); let nseg = 0, nv = 0; const vq = new Map(); const cons = new Map();
  let runs = 0, finalV = 0, clusterSum = 0, clusterN = 0;
  for (const w of words) {
    let run = 1, maxRun = 1, cl = 0;
    w.forEach((x, i) => {
      const k = keyOf(x); snd.set(k, (snd.get(k) || 0) + 1); nseg++;
      if (x.t === 'V') { nv++; const q = Ph.phonemeKey(Object.assign({}, x, { stress: false, long: false, nas: false })); vq.set(q, (vq.get(q) || 0) + 1); }
      else cons.set(k, (cons.get(k) || 0) + 1);
      if (i > 0 && k === keyOf(w[i - 1])) { run++; maxRun = Math.max(maxRun, run); } else run = 1;
      if (x.t === 'C' && !x.syl) cl++; else { if (cl) { clusterSum += cl; clusterN++; } cl = 0; }
    });
    if (cl) { clusterSum += cl; clusterN++; }
    if (maxRun >= 3) runs++;
    if (w[w.length - 1].t === 'V') finalV++;
  }
  const shares = [...snd.values()].map(c => c / nseg);
  const entropy = -shares.reduce((a, p) => a + p * Math.log(p), 0) / Math.log(Math.max(2, shares.length));
  const homoph = keys.filter(k => count.get(k) > 1).length / n;
  return {
    'word length': Math.log(meanLen),
    'spread of word length': Math.log(sdLen + 0.1),
    'homophones': logit(homoph, n),
    'triple runs': logit(runs / n, n),
    'commonest sound': logit(Math.max(...shares), nseg),
    'evenness of sounds': logit(entropy, 100),
    'vowel share': logit(nv / nseg, nseg),
    'vowel qualities': Math.log([...vq.values()].filter(c => c / nv >= 0.02).length + 1),
    'consonants in use': Math.log([...cons.values()].filter(c => c / (nseg - nv) >= 0.01).length + 1),
    'vowel-final words': logit(finalV / n, n),
    'cluster length': Math.log(clusterN ? clusterSum / clusterN : 1),
    'inventory typicality': Typ ? logit(Typ.typicality([...snd.keys()]), 100) : 0,
  };
}
const NAMES = Object.keys(features(['pata', 'kiti']));

// ---------- the profile: multivariate normal with shrunk covariance ----------
function fit(vecs) {
  const k = NAMES.length, n = vecs.length;
  const mean = NAMES.map((_, j) => vecs.reduce((a, v) => a + v[j], 0) / n);
  const C = NAMES.map((_, a) => NAMES.map((_, b) => vecs.reduce((s, v) => s + (v[a] - mean[a]) * (v[b] - mean[b]), 0) / (n - 1)));
  for (let a = 0; a < k; a++) for (let b = 0; b < k; b++) if (a !== b) C[a][b] *= 1 - SHRINK;
  for (let a = 0; a < k; a++) C[a][a] = Math.max(C[a][a], SD_FLOOR ** 2);
  return { mean, inv: invert(C), sd: C.map((r, i) => Math.sqrt(r[i])) };
}
function invert(M) { // Gauss–Jordan
  const n = M.length, A = M.map((r, i) => [...r, ...M.map((_, j) => (i === j ? 1 : 0))]);
  for (let i = 0; i < n; i++) {
    let p = i; for (let r = i + 1; r < n; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r;
    [A[i], A[p]] = [A[p], A[i]];
    const d = A[i][i]; for (let j = 0; j < 2 * n; j++) A[i][j] /= d;
    for (let r = 0; r < n; r++) if (r !== i) { const f = A[r][i]; for (let j = 0; j < 2 * n; j++) A[r][j] -= f * A[i][j]; }
  }
  return A.map(r => r.slice(n));
}
const dist = (P, v) => { const z = v.map((x, i) => x - P.mean[i]); let s = 0; for (let a = 0; a < z.length; a++) for (let b = 0; b < z.length; b++) s += z[a] * P.inv[a][b] * z[b]; return Math.sqrt(s); };
// which features push a language out: standardized deviation of each
const worst = (P, v, m = 3) => v.map((x, i) => [NAMES[i], (x - P.mean[i]) / P.sd[i]]).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, m).map(([k, z]) => `${k} ${z > 0 ? '+' : ''}${z.toFixed(1)}`).join(', ');

const load = id => new Promise(res => D.loadLanguage(id, (err, spec) => res(err ? null : spec)));
const vec = f => NAMES.map(k => f[k]);
const coreForms = words => CORE.filter(g => words[g]).map(g => words[g]);

(async () => {
  // real languages
  const real = [];
  for (const l of D.LANGUAGES) {
    if (/reconstructed/i.test(l.sub || '') || /^Proto|PIE/.test(l.name)) continue;
    const spec = await load(l.id); if (!spec) continue;
    const w = new Map(E.parseLexicon(spec.text).words.map(x => [x.gloss, Ph.render(x.segs)]));
    const forms = CORE.filter(g => w.has(g)).map(g => w.get(g));
    if (forms.length >= 80) real.push({ id: l.id, name: l.name, spec, v: vec(features(forms)) });
  }
  const P = fit(real.map(r => r.v));
  const loo = real.map((r, i) => ({ r, d: dist(fit(real.filter((_, j) => j !== i).map(x => x.v)), r.v) })).sort((a, b) => a.d - b.d);
  const q = p => loo[Math.floor(p * (loo.length - 1))].d;
  const T95 = q(0.95), T99 = q(0.99);
  console.log(`${real.length} real languages, ${NAMES.length} features`);
  console.log(`leave-one-out distance: median ${q(0.5).toFixed(1)}, 95th percentile ${T95.toFixed(1)}, 99th ${T99.toFixed(1)}`);
  console.log(`  most atypical real languages: ${loo.slice(-4).map(x => `${x.r.name} ${x.d.toFixed(1)} (${worst(P, x.r.v, 2)})`).join('; ')}`);
  console.log('\nmeans of the real languages (transformed scale) and sd:');
  console.log('  ' + NAMES.map((k, i) => `${k} ${P.mean[i].toFixed(2)}±${P.sd[i].toFixed(2)}`).join(', '));

  // simulations
  const sims = [
    ['short: 10 centuries from 6 languages, table', 10, ['spa', 'deu', 'rus', 'hin', 'fin', 'tur'], {}],
    ['short: 20 centuries from 6 languages, table', 20, ['spa', 'deu', 'rus', 'hin', 'fin', 'tur'], {}],
    ['long: 140 centuries from English, catalog', 140, ['eng'], { table: 'off' }],
    ['long: 140 centuries from English, table', 140, ['eng'], {}],
    ['long: 140 centuries from Japanese and Finnish, table', 140, ['jpn', 'fin'], {}],
  ];
  const out = {};
  for (const [label, cent, ids, cfg] of sims) {
    const ds = []; const reasons = new Map();
    for (const id of ids) {
      const spec = (real.find(r => r.id === id) || {}).spec || await load(id); if (!spec) continue;
      for (let s = 0; s < SEEDS; s++) {
        const R = E.simulate(Object.assign({ seed: `state-${id}-${s}`, centuries: cent, start: spec, nLanguages: 3 }, cfg));
        for (const l of R.lineages.filter(x => x.endType === 'alive')) {
          const v = vec(features(coreForms(Object.fromEntries(Object.entries(l.snaps.at(-1).words).map(([g, w]) => [g, w[0]])))));
          const d = dist(P, v); ds.push(d);
          if (d > T99) for (const part of worst(P, v, 2).split(', ')) { const name = part.replace(/ [+-][\d.]+$/, ''); reasons.set(name, (reasons.get(name) || 0) + 1); }
        }
      }
    }
    ds.sort((a, b) => a - b);
    const outside = ds.filter(d => d > T99).length / ds.length;
    out[label] = { n: ds.length, median: ds[Math.floor(ds.length / 2)], outside95: ds.filter(d => d > T95).length / ds.length, outside99: outside };
    console.log(`\n${label}: ${ds.length} languages, median distance ${out[label].median.toFixed(1)}; beyond the real 95th percentile ${(100 * out[label].outside95).toFixed(0)}%, beyond the 99th ${(100 * outside).toFixed(0)}%`);
    if (reasons.size) console.log(`  features most often behind it: ${[...reasons].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, n]) => `${k} (${n})`).join(', ')}`);
  }
  if (args.includes('--json')) fs.writeFileSync(path.join(__dirname, '..', 'raw', 'pairs', 'state-profile.json'), JSON.stringify({ names: NAMES, mean: P.mean, sd: P.sd, T95, T99, real: real.length, sims: out }, null, 1));
})();
