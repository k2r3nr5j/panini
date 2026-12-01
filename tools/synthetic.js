// Synthetic family templates (docs/MEASURED.md section 12).
//
// An invented or unmeasured language needs a family template of its own: a family's characteristic
// way of changing sounds, drawn around a base (Indo-European's template if it is Indo-European,
// else all families') with the measured spread of real families around that base.
//
// 1. Spreads. Each measured family (an ancestor's table) is compared with a base built from every
//    family outside its branch: the position of a family nobody measured.
//    - hazard: h_family = h_base · g, g ~ Gamma(κ, mean 1); 1/κ by moments, (h_f/h_b − 1)² minus
//      the sampling variance of h_f (delta method on −ln(share unchanged), per daughter);
//    - outcomes among changes: o_family ~ Dirichlet(α · o_base); α by moments, (p − m)² minus
//      the multinomial sampling variance of p;
//    - novelty: the share of a family's changes going to outcomes the base never shows;
//    - sisters: daughters around their family's full vector (unchanged + outcomes), Dirichlet α_sis,
//      pooled over all sister sets (as tools/bootstrap-table.js, per family there).
//    Also: Indo-European families around Indo-European outside their branch.
// 2. Plausibility. Do synthetic families differ from the base as much as real families do, and no
//    more? Each real daughter is scored by the base (log-likelihood per opportunity, as
//    tools/consistency.js). Then, with the same cells, opportunities and span, daughters are
//    generated (family drawn around the base, daughter around the family, counts multinomial) and
//    scored by the same base. Generators:
//      synthetic  family template drawn around the base with the measured spread
//      base       no family layer: daughters drawn straight around the base
//      own        calibration: the daughter's real sisters' template as the family (daughters with
//                 sisters only); checks the daughter layer, so that synthetic vs real tests the family layer
//    Synthetic should score like real; "base" should score too well.
// Writes raw/pairs/synthetic.json. Usage: node tools/synthetic.js [--draws 20]
const fs = require('fs');
const path = require('path');
const { chooseEdges, rawFamily } = require('./build-change-table.js');
const { MIN, template, cellLL, branchOf, macroOf } = require('./templates.js');

const args = process.argv.slice(2);
const DRAWS = +(args.includes('--draws') ? args[args.indexOf('--draws') + 1] : 20);
const DIR = path.join(__dirname, '..', 'raw', 'pairs');
const edges = JSON.parse(fs.readFileSync(path.join(DIR, 'correspondences.json'), 'utf8'));
const fams = chooseEdges(edges, null);
const all = [...fams.values()].flat();
const FLOOR = 0.03, MIN_HAZ = 30, MIN_CHANGED = 10;

// ---------- random numbers ----------
let seed = 7; const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return (seed + 0.5) / 0x80000000; };
const normal = () => Math.sqrt(-2 * Math.log(rnd())) * Math.cos(2 * Math.PI * rnd());
function gamma(a) { // Marsaglia–Tsang, shape a, scale 1
  if (a < 1) return gamma(a + 1) * Math.pow(rnd(), 1 / a);
  const d = a - 1 / 3, c = 1 / Math.sqrt(9 * d);
  for (;;) { let x, v; do { x = normal(); v = 1 + c * x; } while (v <= 0); v = v * v * v; const u = rnd(); if (Math.log(u) < 0.5 * x * x + d - d * v + d * Math.log(v)) return d * v; }
}
const dirichlet = ps => { const g = ps.map(p => p > 0 ? gamma(p) : 0); const s = g.reduce((a, b) => a + b, 0) || 1; return g.map(x => x / s); };
function multinomial(n, ps) { const out = ps.map(() => 0); for (let i = 0; i < n; i++) { let r = rnd(), j = 0; for (; j < ps.length - 1; j++) { r -= ps[j]; if (r <= 0) break; } out[j]++; } return out; }

// ---------- 1. spreads ----------
const baseCache = new Map();
const baseFor = (br, macro) => { // template of every family outside branch br (within `macro` if given)
  const key = br + '|' + (macro || ''); if (baseCache.has(key)) return baseCache.get(key);
  const T = template(all.filter(e => branchOf(e) !== br && (!macro || macroOf(branchOf(e)) === macro)));
  baseCache.set(key, T); return T;
};
// hazard spread by maximum likelihood: a family's hazard in a cell is h_base · e^(μ + σz), z ~ N(0, 1),
// one z per family and cell; the family's pooled unchanged count is binomial with P = e^(−h·t) at its
// mean span. The likelihood integrates over z (Gauss–Hermite, 24 nodes); μ, σ by grid search.
const GH = (() => { // nodes and weights for ∫ f(z) φ(z) dz, by Golub–Welsch on the Hermite (probabilists') recurrence
  const n = 24, x = [], w = [];
  // probabilists' Hermite: Jacobi matrix off-diagonal sqrt(k); eigenvalues by simple QR-free bisection on Sturm sequence
  const off = Array.from({ length: n - 1 }, (_, k) => Math.sqrt(k + 1));
  const count = lam => { let c = 0, q = -lam; if (q < 0) c++; for (let i = 1; i < n; i++) { q = -lam - off[i - 1] ** 2 / (q || 1e-300); if (q < 0) c++; } return c; };
  for (let k = 0; k < n; k++) { let lo = -12, hi = 12; for (let it = 0; it < 200; it++) { const m = (lo + hi) / 2; if (count(m) > k) hi = m; else lo = m; } x.push((lo + hi) / 2); }
  // weights from He_{n-1}: w = n! / (n He_{n-1}(x))^2 · normalised to sum 1
  for (const xi of x) { let p0 = 1, p1 = xi; for (let k = 1; k < n - 1; k++) { const p2 = xi * p1 - k * p0; p0 = p1; p1 = p2; } w.push(1 / (n * p1 * p1)); }
  const s = w.reduce((a, b) => a + b, 0); return { x, w: w.map(v => v / s) };
})();
// One z per family and cell, plus a family pace p (shared by all of a family's cells, p ~ N(0, τ²)):
// h = h_base · e^(μ + p + σz). Fitted by alternating: p per family by maximum likelihood given μ and σ;
// τ² = their variance minus their sampling variance (bootstrap over cells); μ and σ refitted with
// each family's base shifted by its p. Three rounds. A measured family's table carries its own pace;
// an invented family draws p at its root (the engine's root sound clock).
function hazardFit(level) {
  const byFam = []; // [{ fam, obs: [{ hb, t, keep, opp }] }]
  for (const [f, es] of fams) {
    const br = branchOf(es[0]);
    if (level !== 'all' && macroOf(br) !== level) continue;
    const B = baseFor(br, level === 'all' ? null : level); if (!B.size) continue;
    const tf = es.reduce((s, e) => s + (e.to - e.from) / 100, 0) / es.length;
    const pool = new Map(); for (const e of es) for (const c of e.cells) { const k = c.a + '|' + c.env; if (!pool.has(k)) pool.set(k, { keep: 0, opp: 0 }); const y = pool.get(k); y.keep += c.outs[c.a] || 0; y.opp += c.opp; }
    const obs = []; for (const [k, y] of pool) { const b = B.get(k); if (b && b.h > 0 && y.opp >= MIN) obs.push({ hb: b.h, t: tf, keep: y.keep, opp: y.opp }); }
    if (obs.length) byFam.push({ fam: f, obs, p: 0 });
  }
  const cellLL = (o, shift, sg) => { let m = 0; for (let i = 0; i < GH.x.length; i++) { const lp = -o.hb * Math.exp(shift + sg * GH.x[i]) * o.t; m += GH.w[i] * Math.exp(o.keep * lp + (o.opp - o.keep) * Math.log(Math.max(1e-300, -Math.expm1(lp)))); } return Math.log(Math.max(m, 1e-300)); };
  const ll = (mu, sg) => { let L = 0; for (const F of byFam) for (const o of F.obs) L += cellLL(o, mu + F.p, sg); return L; };
  const fitMuSg = () => {
    let best = { L: -Infinity };
    for (let mu = -3; mu <= 1.001; mu += 0.1) for (let sg = 0.1; sg <= 3.001; sg += 0.1) { const L = ll(mu, sg); if (L > best.L) best = { L, mu, sg }; }
    for (let mu = best.mu - 0.1; mu <= best.mu + 0.1001; mu += 0.02) for (let sg = Math.max(0.02, best.sg - 0.1); sg <= best.sg + 0.1001; sg += 0.02) { const L = ll(mu, sg); if (L > best.L) best = { L, mu, sg }; }
    return best;
  };
  const fitP = (obs, mu, sg) => { let bp = 0, bl = -Infinity; for (let p = -3; p <= 3.001; p += 0.05) { const L = obs.reduce((s, o) => s + cellLL(o, mu + p, sg), 0); if (L > bl) { bl = L; bp = p; } } return bp; };
  let best = fitMuSg();
  const first = { mu: best.mu, sigma: best.sg };
  let tau = 0, noise = 0;
  for (let round = 0; round < 3; round++) {
    for (const F of byFam) F.p = fitP(F.obs, best.mu, best.sg);
    const m = byFam.reduce((s, F) => s + F.p, 0) / byFam.length; for (const F of byFam) F.p -= m; // the mean goes into μ
    best = fitMuSg();
  }
  // sampling variance of each family's p: bootstrap over its cells (20 draws)
  for (const F of byFam) { const ps = []; for (let b = 0; b < 20; b++) ps.push(fitP(F.obs.map(() => F.obs[Math.floor(rnd() * F.obs.length)]), best.mu, best.sg)); const mm = ps.reduce((a, x) => a + x, 0) / ps.length; F.noise = ps.reduce((a, x) => a + (x - mm) ** 2, 0) / (ps.length - 1); }
  const vp = byFam.reduce((s, F) => s + F.p * F.p, 0) / (byFam.length - 1);
  noise = byFam.reduce((s, F) => s + F.noise, 0) / byFam.length;
  const tauMoments = Math.sqrt(Math.max(0, vp - noise)), alternating = { mu: best.mu, sigma: best.sg };
  // the fit used: μ, σ and τ jointly by marginal likelihood, the family pace integrated out (Gauss–Hermite
  // over p, outside the per-cell integral over z), so noisy per-family estimates can't bias μ or τ
  const marg = (mu, sg, tau) => {
    let L = 0;
    for (const F of byFam) {
      const lj = GH.x.map(x => F.obs.reduce((s, o) => s + cellLL(o, mu + tau * x, sg), 0));
      const mx = Math.max(...lj); L += mx + Math.log(lj.reduce((s, l, j) => s + GH.w[j] * Math.exp(l - mx), 0));
    }
    return L;
  };
  let mb = { L: -Infinity };
  for (let sg = Math.max(0.3, best.sg - 0.3); sg <= best.sg + 0.101; sg += 0.1) for (let tau = 0; tau <= 1.201; tau += 0.1) for (let mu = best.mu - 0.4; mu <= best.mu + 0.601; mu += 0.1) { const L = marg(mu, sg, tau); if (L > mb.L) mb = { L, mu, sg, tau }; }
  for (let sg = mb.sg - 0.05; sg <= mb.sg + 0.051; sg += 0.025) for (let tau = Math.max(0, mb.tau - 0.05); tau <= mb.tau + 0.051; tau += 0.025) for (let mu = mb.mu - 0.05; mu <= mb.mu + 0.051; mu += 0.025) { const L = marg(mu, sg, tau); if (L > mb.L) mb = { L, mu, sg, tau }; }
  best = { mu: mb.mu, sg: mb.sg }; tau = mb.tau;
  return { mu: +best.mu.toFixed(2), sigma: +best.sg.toFixed(2), tau: +tau.toFixed(2), tauMoments: +tauMoments.toFixed(2), alternating, paceSdRaw: +Math.sqrt(vp).toFixed(2), paceNoise: +Math.sqrt(noise).toFixed(2), withoutPace: first, cells: byFam.reduce((s, F) => s + F.obs.length, 0), families: byFam.length, paces: Object.fromEntries(byFam.map(F => [F.fam, +F.p.toFixed(2)])) };
}
function spreads(level) { // level: 'all' or 'Indo-European'
  let hNum = 0, hN = 0; const hDev = [];
  let oNum = 0, oDen = 0, novel = 0, changedTot = 0;
  for (const [f, es] of fams) {
    const br = branchOf(es[0]);
    if (level !== 'all' && macroOf(br) !== level) continue;
    const B = baseFor(br, level === 'all' ? null : level);
    if (!B.size) continue;
    const R = rawFamily(es), tf = es.reduce((s, e) => s + (e.to - e.from) / 100, 0) / es.length;
    const byCell = new Map(); for (const e of es) for (const c of e.cells) { const k = c.a + '|' + c.env; if (!byCell.has(k)) byCell.set(k, []); byCell.get(k).push({ c, t: (e.to - e.from) / 100 }); }
    for (const [k, x] of R) {
      const b = B.get(k); if (!b) continue;
      // hazard
      if (x.n >= MIN_HAZ && b.h > 0 && 1 - Math.exp(-b.h * tf) >= 0.05) {
        const ds = byCell.get(k);
        const v = ds.reduce((s, { c, t }) => { const q = Math.max(FLOOR, (c.outs[c.a] || 0) / c.opp); return s + (1 - q) / (c.opp * q * t * t); }, 0) / (ds.length * ds.length);
        const r = x.h / b.h;
        hNum += (r - 1) ** 2 - v / (b.h * b.h); hN++; hDev.push(Math.log(Math.max(r, 1e-3)));
      }
      // outcomes among changes
      const n = x.changed || 0;
      if (n >= MIN_CHANGED) {
        changedTot += n;
        for (const [o, p] of x.outs) if (!b.o.get(o)) novel += n * p;
        const outs = new Set([...x.outs.keys(), ...b.o.keys()]);
        for (const o of outs) {
          const m = b.o.get(o) || 0, p = x.outs.get(o) || 0;
          if (m <= 0 || m >= 1) continue;
          oNum += m * (1 - m); oDen += Math.max(0, (p - m) ** 2 - m * (1 - m) / n);
        }
      }
    }
  }
  hDev.sort((a, b) => a - b);
  const kappa = hN / hNum;
  return { ...hazardFit(level), kappa, cellsH: hN, sdLogRatio: Math.sqrt(hDev.reduce((s, v) => s + v * v, 0) / hDev.length), medianLogRatio: hDev[Math.floor(hDev.length / 2)], alpha: oNum / oDen - 1, novelty: novel / changedTot };
}
// sisters around their family's full vector, pooled (method of moments)
function sisterAlpha() {
  let num = 0, den = 0;
  for (const es of fams.values()) {
    const bySpan = new Map(); for (const e of es) { const s = e.from + '|' + e.to; if (!bySpan.has(s)) bySpan.set(s, []); bySpan.get(s).push(e); }
    for (const sis of bySpan.values()) {
      if (sis.length < 2) continue;
      const maps = sis.map(e => new Map(e.cells.map(c => [c.a + '|' + c.env, c])));
      for (const k of new Set(maps.flatMap(m => [...m.keys()]))) {
        const ws = maps.map(m => m.get(k)).filter(c => c && c.opp >= MIN);
        if (ws.length < 2) continue;
        for (const o of new Set(ws.flatMap(c => Object.keys(c.outs)))) {
          const ps = ws.map(c => (c.outs[o] || 0) / c.opp), m = ps.reduce((a, b) => a + b, 0) / ps.length;
          if (m <= 0 || m >= 1) continue;
          const v = ps.reduce((a, b) => a + (b - m) ** 2, 0) / (ps.length - 1);
          const samp = ws.reduce((a, c) => a + m * (1 - m) / c.opp, 0) / ws.length;
          num += m * (1 - m); den += Math.max(0, v - samp);
        }
      }
    }
  }
  return num / den - 1;
}
if (args.includes('--gh')) { const E = f => GH.x.reduce((s, x, i) => s + GH.w[i] * f(x), 0); console.log('GH check: E[z²]', E(z => z * z).toFixed(6), 'E[z⁴]', E(z => z ** 4).toFixed(6), 'E[e^z]', E(Math.exp).toFixed(6), 'vs', Math.exp(0.5).toFixed(6)); process.exit(0); }
const S = { all: spreads('all'), ie: spreads('Indo-European'), sisters: sisterAlpha() };
// --params '{"all":{"mu":-0.98,"tau":0.57},...}' overrides fitted values for the plausibility test (to compare choices)
if (args.includes('--params')) { const P = JSON.parse(args[args.indexOf('--params') + 1]); for (const [k, v] of Object.entries(P)) Object.assign(S[k === 'Indo-European' ? 'ie' : k], v); console.log('plausibility with overrides:', JSON.stringify(P)); }
console.log('spread of families around a base built without their branch');
for (const [n, s] of [['all families', S.all], ['Indo-European around Indo-European', S.ie]])
  console.log(`  ${n.padEnd(36)} hazard e^(μ+p+σz): μ ${s.mu}, σ ${s.sigma}, family pace τ ${s.tau} (marginal likelihood; by moments on per-family estimates ${s.tauMoments}, raw ${s.paceSdRaw}, noise ${s.paceNoise}; without a pace term μ ${s.withoutPace.mu.toFixed(2)}, σ ${s.withoutPace.sigma.toFixed(2)}; ${s.families} families, ${s.cells} cells; moments: κ ${s.kappa.toFixed(2)}, sd of log ratio ${s.sdLogRatio.toFixed(2)}, median ${s.medianLogRatio.toFixed(2)}, ${s.cellsH} cells)  outcomes α ${s.alpha.toFixed(2)}  novel outcomes ${(100 * s.novelty).toFixed(1)}% of changes`);
console.log(`  sisters around their family (full vector, pooled): α_sis ${S.sisters.toFixed(2)}`);

// ---------- 2. plausibility ----------
// a cell's generated counts: family cell x (h, o Map), daughter drawn with α_sis around it
function generate(a, opp, x, t) {
  const keep = Math.exp(-x.h * t), names = [a, ...x.o.keys()];
  const P = [keep, ...[...x.o.values()].map(v => (1 - keep) * v)];
  const pd = S.sisters > 0 && isFinite(S.sisters) ? dirichlet(P.map(p => p * S.sisters)) : P;
  const n = multinomial(opp, pd), outs = {};
  names.forEach((o, i) => { if (n[i]) outs[o] = (outs[o] || 0) + n[i]; });
  return outs;
}
// novel outcomes: what the same sound becomes in its other contexts in the base (mean share over contexts)
const poolCache = new WeakMap();
function poolOf(B) {
  if (poolCache.has(B)) return poolCache.get(B);
  const acc = new Map();
  for (const [k, x] of B) { const a = k.split('|')[0]; if (!acc.has(a)) acc.set(a, { n: 0, o: new Map() }); const y = acc.get(a); y.n++; for (const [o, v] of x.o) y.o.set(o, (y.o.get(o) || 0) + v); }
  poolCache.set(B, acc); return acc;
}
// a synthetic family's cell: hazard scaled by Gamma(κ) (mean 1); outcomes Dirichlet(α · mean), the
// mean being the base's shares (1 − ν) plus the sound's outcomes in its other contexts (ν)
function drawFamilyCell(b, sp, a, B, pace = 0) {
  const y = poolOf(B).get(a), nov = new Map();
  if (y) { for (const [o, v] of y.o) if (!b.o.get(o) && o !== a) nov.set(o, v); }
  const nt = [...nov.values()].reduce((s, v) => s + v, 0), nu = nt > 0 ? sp.novelty : 0;
  const keys = [...b.o.keys(), ...nov.keys()];
  const mean = [...[...b.o.values()].map(v => (1 - nu) * v), ...[...nov.values()].map(v => nu * v / nt)];
  const o = keys.length > 1 ? dirichlet(mean.map(m => m * sp.alpha)) : keys.map(() => 1);
  return { h: b.h * Math.exp(sp.mu + pace + sp.sigma * normal()), o: new Map(keys.map((k, i) => [k, o[i]])) };
}
function score(d, B, gen) { // mean log-likelihood per opportunity under base B; gen(cell, b) -> outs or null for the real counts
  // also its parts: the unchanged counts' share of the log-likelihood (keep), the changed counts' (chg),
  // and the share of opportunities left unchanged (kept)
  const t = (d.to - d.from) / 100; let ll = 0, n = 0, keep = 0, kept = 0, nov = 0;
  for (const c of d.cells) {
    if (c.opp < MIN) continue;
    const b = B.get(c.a + '|' + c.env); if (!b || !b.o.size) continue;
    const outs = gen ? gen(c, b, t) : c.outs;
    if (!outs) return null;
    const l = cellLL(c.a, outs, b, t); ll += l; n += c.opp;
    const k = outs[c.a] || 0; kept += k;
    for (const [o, m] of Object.entries(outs)) if (o !== c.a && !b.o.get(o)) nov += m;
    if (k) keep += cellLL(c.a, { [c.a]: k }, b, t) * (Object.keys(outs).length > 1 ? 1 : 1);
  }
  if (!n) return null;
  PARTS = { keep: keep / n, chg: (ll - keep) / n, kept: kept / n, novel: nov / Math.max(1, n - kept) };
  return ll / n;
}
let PARTS = null;
const rows = [];
for (const [f, es] of fams) {
  const br = branchOf(es[0]), macro = macroOf(br);
  const bySpan = new Map(); for (const e of es) { const s = e.from + '|' + e.to; if (!bySpan.has(s)) bySpan.set(s, []); bySpan.get(s).push(e); }
  for (const d of es) {
    for (const level of ['all', 'Indo-European']) {
      if (level === 'Indo-European' && macro !== level) continue;
      const B = baseFor(br, level === 'all' ? null : level), sp = level === 'all' ? S.all : S.ie;
      const real = score(d, B, null); if (real === null) continue;
      const realParts = PARTS;
      let avgParts = null;
      // g(cell, b, t) generates a cell's counts; `each` runs before each draw (a synthetic family's pace)
      const avg = (g, each) => { let s = 0; const p = { keep: 0, chg: 0, kept: 0, novel: 0 }; for (let i = 0; i < DRAWS; i++) { if (each) each(); s += score(d, B, g); for (const k in p) p[k] += PARTS[k] / DRAWS; } avgParts = p; return s / DRAWS; };
      // a synthetic family: one draw per family per replicate, cell by cell (cells are drawn independently)
      let pace = 0; // one pace per synthetic family, shared by all its cells
      const synthetic = avg((c, b, t) => generate(c.a, c.opp, drawFamilyCell(b, sp, c.a, B, pace), t), () => { pace = sp.tau * normal(); });
      const synParts = avgParts;
      const base = avg((c, b, t) => generate(c.a, c.opp, b, t));
      const sis = bySpan.get(d.from + '|' + d.to).filter(e => e !== d);
      let own = null;
      if (sis.length) { const O = template(sis); own = avg((c, b, t) => generate(c.a, c.opp, O.get(c.a + '|' + c.env) || b, t)); }
      rows.push({ family: f, branch: br, edge: d.edge, level, real, synthetic, base, own, realParts, synParts });
    }
  }
}
// means with 95% intervals by a bootstrap over branches
function report(label, rs, fn) {
  const brs = [...new Set(rs.map(r => r.branch))];
  const m = xs => xs.reduce((a, b) => a + b, 0) / xs.length;
  const est = m(rs.map(fn)), reps = [];
  for (let i = 0; i < 2000; i++) { const pick = brs.map(() => brs[Math.floor(rnd() * brs.length)]); reps.push(m(pick.flatMap(b => rs.filter(r => r.branch === b).map(fn)))); }
  reps.sort((a, b) => a - b);
  console.log(`  ${label.padEnd(40)} ${est >= 0 ? '+' : ''}${est.toFixed(3)}  (95% ${reps[50].toFixed(3)} to ${reps[1949].toFixed(3)})  ${rs.length} daughters, ${brs.length} branches`);
}
console.log(`\nplausibility: log-likelihood per opportunity under the base (higher = closer to the base), ${DRAWS} draws`);
for (const level of ['all', 'Indo-European']) {
  const rs = rows.filter(r => r.level === level);
  console.log(`base: ${level === 'all' ? 'all families outside the branch' : 'Indo-European outside the branch'}`);
  report('real daughters', rs, r => r.real);
  report('synthetic − real', rs, r => r.synthetic - r.real);
  report('  of which unchanged counts', rs, r => r.synParts.keep - r.realParts.keep);
  report('  of which changed counts', rs, r => r.synParts.chg - r.realParts.chg);
  report('  share unchanged, synthetic − real', rs, r => r.synParts.kept - r.realParts.kept);
  report('  changed counts, per change', rs, r => r.synParts.chg / (1 - r.synParts.kept) - r.realParts.chg / (1 - r.realParts.kept));
  report('  novel share of changes, real', rs, r => r.realParts.novel);
  report('  novel share of changes, synthetic − real', rs, r => r.synParts.novel - r.realParts.novel);
  report('base (no family layer) − real', rs, r => r.base - r.real);
  const ow = rs.filter(r => r.own !== null);
  report('calibration: own − real (with sisters)', ow, r => r.own - r.real);
  report('synthetic − real (same daughters)', ow, r => r.synthetic - r.real);
}
console.log('\nby family (base: all families; real, synthetic, own):');
const byF = new Map(); for (const r of rows.filter(r => r.level === 'all')) { if (!byF.has(r.family)) byF.set(r.family, []); byF.get(r.family).push(r); }
for (const [f, rs] of byF) { const m = k => rs.filter(r => r[k] !== null).reduce((s, r) => s + r[k], 0) / Math.max(1, rs.filter(r => r[k] !== null).length); console.log(`  ${f.padEnd(26)} ${m('real').toFixed(3)}  ${m('synthetic').toFixed(3)}  ${rs.some(r => r.own !== null) ? m('own').toFixed(3) : '  —  '}`); }
fs.writeFileSync(path.join(DIR, 'synthetic.json'), JSON.stringify({ spreads: S, rows }, null, 1));
