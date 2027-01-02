// Grammar change: rates, family flavour and tests (docs/MEASURED.md section 23).
//
// Every feature of tools/grammar-features.js is a continuous-time Markov chain on dated family trees, so history that
// languages share (Romance before it split) counts once, and several changes on one branch are allowed for.
// A family b changes state s of feature f at rate base(f, s) * exp(p_b + z_bfs): p ~ N(0, tau^2) is its pace,
// z ~ N(0, sigma^2) its flavour. sigma = 0 means families differ only in pace.
//
// Usage: node tools/grammar-table.js fit|null|sisters|steps|context|recapture|amount|trees [--reps 40] [--write]
//   fit      base rates, coding noise, tau and sigma, Indo-European's share; --write saves src/grammartable.js
//   null     the same fit on data simulated without a flavour, and with the fitted one (is sigma real?)
//   sisters  is a language better predicted by its sisters' flavour than by the base? (five folds per family)
//   steps    recorded steps (Latin > Old French ...) predicted without their own branch
//   trees    do the pooled rates depend on which of the 100 Indo-European trees is used?
//   context  does another feature's state change the rate? judged on families left out

const fs = require('fs'), path = require('path'), os = require('os');
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');
const { TRY, units, FEATURES, tips, load, prune } = require('./grammar-features.js');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : +process.argv[i + 1]; };
const mean = a => a.reduce((x, y) => x + y, 0) / a.length, sum = a => a.reduce((x, y) => x + y, 0);
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const gauss = r => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
const lse = a => { const m = Math.max(...a); return m === -Infinity ? m : m + Math.log(sum(a.map(x => Math.exp(x - m)))); };

// ---------- likelihood of one feature on one tree ----------
function expm(Q, k, t) { // P = exp(Qt), row to column
  if (k === 2) { const a = Q[1], b = Q[2], s = a + b, e = s > 0 ? (1 - Math.exp(-s * t)) / s : 0; return [1 - a * e, a * e, b * e, 1 - b * e]; }
  let m = 0; for (let i = 0; i < k; i++) m = Math.max(m, -Q[i * k + i] * t);
  const n = Math.max(0, Math.ceil(Math.log2(m / 0.25 + 1e-12))), h = t / 2 ** n, mul = (A, B) => { const C = new Array(k * k).fill(0); for (let i = 0; i < k; i++) for (let l = 0; l < k; l++) { const a = A[i * k + l]; if (a) for (let j = 0; j < k; j++) C[i * k + j] += a * B[l * k + j]; } return C; };
  const X = Q.map(x => x * h), X2 = mul(X, X), X3 = mul(X2, X), X4 = mul(X2, X2); let P = X.map((x, i) => (i % (k + 1) === 0 ? 1 : 0) + x + X2[i] / 2 + X3[i] / 6 + X4[i] / 24);
  for (let i = 0; i < n; i++) P = mul(P, P);
  return P;
}
// a tree and one feature's data, flattened children first; tips without data are dropped
function flat(tree, get, k, eps) {
  const N = []; (function go(n) {
    const c = n.c.map(go).filter(x => x >= 0);
    if (!n.c.length) { const S = get(n.n); if (!S) return -1; N.push({ t: n.t, c: [], L: Array.from({ length: k }, (_, i) => S.includes(i) ? 1 - eps : eps / (k - 1) * (k - S.length > 0 ? 1 : 0)), S, n: n.n }); return N.length - 1; }
    if (!c.length) return -1; if (c.length === 1) { N[c[0]].t += n.t; return c[0]; } N.push({ t: n.t, c }); return N.length - 1;
  })(tree); return N;
}
function logL(N, Q, k, pi) {
  if (!N.length) return 0; let ll = 0; const up = new Array(N.length);
  for (let i = 0; i < N.length; i++) { const n = N[i]; let L = n.L;
    if (!L) { L = new Array(k).fill(1); for (const c of n.c) for (let s = 0; s < k; s++) L[s] *= up[c][s]; const m = Math.max(...L); if (!(m > 0)) return -1e9; ll += Math.log(m); L = L.map(x => x / m); }
    if (i === N.length - 1) { let z = 0; for (let s = 0; s < k; s++) z += pi[s] * L[s]; return ll + Math.log(z); }
    const P = expm(Q, k, n.t), u = new Array(k).fill(0); for (let s = 0; s < k; s++) for (let j = 0; j < k; j++) u[s] += P[s * k + j] * L[j]; up[i] = u; }
}
function rates(x, k, u) { // x: log rate of each s -> j (j != s), u: log multiplier for each source state
  const Q = new Array(k * k).fill(0); let i = 0;
  for (let s = 0; s < k; s++) { let o = 0; for (let j = 0; j < k; j++) if (j !== s) { const r = Math.exp(x[i++] + (u ? u[s] : 0)); Q[s * k + j] = r; o += r; } Q[s * k + s] = -o; }
  return Q;
}
const station = (Q, k) => TRY.root === 'flat' ? new Array(k).fill(1 / k) : expm(Q, k, 1e5).slice(0, k); // chances of the first state
function nelder(f, x0, step = 0.6, it = 900) { const n = x0.length; let S = [x0, ...x0.map((_, i) => x0.map((v, j) => v + (i === j ? step : 0)))].map(x => ({ x, y: f(x) }));
  for (let t = 0; t < it; t++) { S.sort((a, b) => a.y - b.y); if (S[n].y - S[0].y < 1e-4) break; const c = x0.map((_, j) => mean(S.slice(0, n).map(s => s.x[j]))), at = a => { const x = c.map((v, j) => v + a * (S[n].x[j] - v)); return { x, y: f(x) }; };
    const r = at(-1); if (r.y < S[0].y) { const e = at(-2); S[n] = e.y < r.y ? e : r; } else if (r.y < S[n - 1].y) S[n] = r; else { const q = at(r.y < S[n].y ? -0.5 : 0.5); if (q.y < Math.min(r.y, S[n].y)) S[n] = q; else S = S.map((s, i) => i ? (x => ({ x, y: f(x) }))(s.x.map((v, j) => (v + S[0].x[j]) / 2)) : s); } }
  return S.sort((a, b) => a.y - b.y)[0]; }

// ---------- data ----------
const EPS = TRY.eps || 0.04; // share of codings that are wrong (fitted by 'fit': see its first lines)
const dataOf = (U, f, eps, skip) => U.map(u => flat(u.tree, n => { const v = u.data[n] && u.data[n][f.id]; return v && !(skip && skip.has(u.id + '|' + n)) ? v.map(s => f.states.indexOf(s)) : null; }, f.states.length, eps));
// pooled rates: every tree at once; a weak prior (log rate ~ N(log 0.01, 1.5^2)) keeps unseen changes finite. pace: log pace per unit
function pooled(f, Ns, pace) { const k = f.states.length, P0 = Math.log(TRY.prior || 0.01), V0 = TRY.priorSd || 1.5;
  return nelder(x => { const Q = rates(x, k), pi = station(Q, k); let l = 0; Ns.forEach((N, b) => { if (N.length) l += logL(N, pace ? rates(x, k, new Array(k).fill(pace[b])) : Q, k, pi); }); return -l + sum(x.map(v => (v - P0) ** 2)) / (2 * V0 * V0); }, new Array(k * (k - 1)).fill(P0 - 0.5)); }

// log-likelihood of each unit on a grid of multipliers u (one per source state) around the base
const STEP = 0.75, GRID = Array.from({ length: 11 }, (_, i) => (i - 5) * STEP), G = GRID.length;
const cells = k => k === 2 ? GRID.flatMap(a => GRID.map(b => [a, b])) : GRID.flatMap(a => GRID.flatMap(b => GRID.map(c => [a, b, c])));
const CELL = { 2: cells(2), 3: cells(3) };
function gridOf(f, N, x) { const k = f.states.length; if (!N.length) return null; const pi = station(rates(x, k), k); return Float64Array.from(CELL[k], u => logL(N, rates(x, k, u), k, pi)); }
// log marginal likelihood given a centre m (per state) and spread sigma; optionally the mean of u under the posterior
function marg(g, k, m, sigma, post) {
  if (sigma < 0.2) { // no spread: interpolate at m
    const pos = m.map(v => Math.min(G - 1.001, Math.max(0, v / STEP + 5))); let l = 0;
    for (let c = 0; c < 1 << k; c++) { let w = 1, ix = 0; for (let s = 0; s < k; s++) { const lo = Math.floor(pos[s]), fr = pos[s] - lo, hi = c >> s & 1; w *= hi ? fr : 1 - fr; ix = ix * G + lo + hi; } if (w) l += w * g[ix]; } return post ? [l, m] : l; }
  const W = m.map(v => { const w = GRID.map(u => Math.exp(-((u - v) ** 2) / (2 * sigma * sigma))), z = sum(w); return w.map(x => x / z); });
  let mx = -Infinity; for (const v of g) if (v > mx) mx = v; let z = 0; const e = new Array(k).fill(0), C = CELL[k];
  for (let i = 0; i < g.length; i++) { const d = g[i] - mx; if (d < -40) continue; let w = Math.exp(d), r = i; for (let s = k - 1; s >= 0; s--) { w *= W[s][r % G]; r = (r - r % G) / G; } z += w; if (post) for (let s = 0; s < k; s++) e[s] += w * C[i][s]; }
  const l = mx + Math.log(z); return post ? [l, e.map(x => x / z)] : l;
}
const PS = Array.from({ length: 25 }, (_, i) => (i - 12) * 0.2);
// one unit: log marginal over its pace, posterior mean pace, and posterior mean u per feature
function unitFit(gs, F, M, sigma, tau, post) {
  const ls = (tau < 0.05 ? [0] : PS).map(p => { let l = tau < 0.05 ? 0 : -p * p / (2 * tau * tau); gs.forEach((g, f) => { if (g) l += marg(g, F[f].states.length, M[f].map(v => v + p), sigma); }); return l; });
  const z = tau < 0.05 ? 0 : lse(PS.map(p => -p * p / (2 * tau * tau))), L = lse(ls) - z; if (!post) return L;
  const w = ls.map(l => Math.exp(l - lse(ls))), pm = tau < 0.05 ? 0 : sum(w.map((x, i) => x * PS[i])); return { L, p: pm, u: gs.map((g, f) => g ? marg(g, F[f].states.length, M[f].map(v => v + pm), sigma, true)[1] : null) };
}
// centre of the families (each one witness), for given spreads: EM on the centres
function centre(GS, F, sigma, tau, it = 6, M0) { let M = M0 || F.map(f => f.states.map(() => 0));
  // without a flavour every family sits exactly at the centre, so the centre is found directly, given the paces
  if (sigma < 0.2) { for (let t = 0; t < 3; t++) { const p = GS.map(gs => unitFit(gs, F, M, sigma, tau, true).p); M = M.map((m, f) => nelder(x => -sum(GS.map((g, b) => g[f] ? marg(g[f], x.length, x.map(v => v + p[b]), 0) : 0)) + sum(x.map(v => v * v)) / 18, m, 0.4, 200).x); } return M; }
  for (let t = 0; t < it; t++) { const r = GS.map(gs => unitFit(gs, F, M, sigma, tau, true)); M = M.map((m, f) => m.map((v, s) => { const z = r.filter(q => q.u[f]).map(q => q.u[f][s] - q.p); return z.length ? Math.max(-3, Math.min(3, (sum(z) + v * 0.5) / (z.length + 0.5))) : v; }));
    const mp = sum(r.map(q => q.p)) / r.length; M = M.map(m => m.map(v => Math.max(-3, Math.min(3, v + mp)))); } return M; }
function spreads(GS, F, sig = [0, 0.4, 0.6, 0.8, 1, 1.2, 1.5], ta = [0.4, 0.6, 0.8, 1, 1.3]) { const out = [], score = (M, s, t) => sum(GS.map(g => unitFit(g, F, M, s, t)));
  // every tau is judged on the same converged centre, so none gets more rounds than another; then centre and tau once more
  for (const s of sig) { let M = centre(GS, F, s, 0.7, out.length > 1 ? 5 : 10, out.length > 1 ? out.at(-1).M : null), best = null;
    for (let it = 0; it < 2; it++) { best = null; for (const t of ta) { const L = score(M, s, t); if (!best || L > best.L) best = { s, t, L, M }; } if (!it) M = centre(GS, F, s, best.t, 2, M); }
    out.push(best); }
  return out; }

// ---------- simulated data, same trees and same gaps ----------
function simulate(U, F, X, M, paces, sigma, rnd) {
  return U.map((u, b) => { const data = Object.fromEntries(Object.keys(u.data).map(n => [n, {}]));
    F.forEach((f, i) => { const k = f.states.length, z = f.states.map((_, s) => M[i][s] + paces[b] + sigma * gauss(rnd)), Q = rates(X[i], k, z), pi = station(rates(X[i], k), k), draw = p => { let r = rnd(); for (let s = 0; s < k; s++) { r -= p[s]; if (r <= 0) return s; } return k - 1; };
      (function go(n, s) { if (n.t && s >= 0) s = draw(expm(Q, k, n.t).slice(s * k, s * k + k)); if (n.c.length) return n.c.forEach(c => go(c, s)); const o = u.data[n.n] && u.data[n.n][f.id]; if (!o) return; if (rnd() < EPS) s = Math.floor(rnd() * k); const v = f.states[s]; data[n.n][f.id] = o.length > 1 && o.includes(v) ? o : [v]; })({ t: 0, c: u.tree.c }, draw(pi)); });
    return { ...u, data }; });
}

// ---------- workers ----------
const JOBS = {
  pool: ({ f, eps, tree, without, pace }) => { const U = units(tree || 0).filter(u => u.id !== without); return pooled(FEATURES[f], dataOf(U, FEATURES[f], eps), pace && U.map(u => pace[u.id])); },
  grid: ({ b, X, skip }) => { const u = units()[b]; return FEATURES.map((f, i) => gridOf(f, dataOf([u], f, EPS, skip && new Set(skip))[0], X[i])); },
  boot: ({ X, M, paces, sigma, seed }) => { const S = simulate(units(), FEATURES, X, M, paces, sigma, mulberry(seed)), GS = S.map(u => FEATURES.map((f, i) => gridOf(f, dataOf([u], f, EPS)[0], X[i]))); return spreads(GS, FEATURES, [0, 0.4, 0.7, 1, 1.4], [0.45, 0.6, 0.9]).map(({ s, t, L }) => ({ s, t, L })); },
  plaus: ({ b, reps }) => { const D = require('../src/grammardraw.js'), u = units()[b], rnd = mulberry(100 + b), k1 = FEATURES.map((f, i) => i).filter(i => D.cell(TRY.src, 'all', FEATURES[i].id, FEATURES[i].states[0]) && u.data && Object.values(u.data).some(d => d[FEATURES[i].id])), N = {}, n = {};
    const Q = (fam, f) => { const k = f.states.length, q = new Array(k * k).fill(0); f.states.forEach((s, a) => { const c = D.cell(TRY.src, fam, f.id, s); if (!c) return; for (const [t, p] of c.o) q[a * k + f.states.indexOf(t)] = c.h * p; q[a * k + a] = -c.h; }); return q; };
    const base = k1.map(i => Q('all', FEATURES[i])), pi = base.map((q, j) => station(q, FEATURES[k1[j]].states.length)), sc = uu => { let l = 0, m = 0; k1.forEach((i, j) => { const f = FEATURES[i], d = dataOf([uu], f, EPS)[0]; if (!d.length) return; l += logL(d, base[j], f.states.length, pi[j]); m += Object.values(uu.data).filter(x => x[f.id]).length; }); return l / m; };
    const sim = fam => { const pace = fam === 'all' ? 0 : D.pace(TRY.src, fam), data = Object.fromEntries(Object.keys(u.data).map(x => [x, {}])); k1.forEach((i, j) => { const f = FEATURES[i], k = f.states.length, q = Q(fam, f).map(v => v * Math.exp(pace)), draw = p => { let r = rnd(); for (let s = 0; s < k; s++) { r -= p[s]; if (r <= 0) return s; } return k - 1; };
      (function go(x, s) { if (x.t && s >= 0) s = draw(expm(q, k, x.t).slice(s * k, s * k + k)); if (x.c.length) return x.c.forEach(c => go(c, s)); if (!u.data[x.n] || !u.data[x.n][f.id]) return; if (rnd() < EPS) s = Math.floor(rnd() * k); data[x.n][f.id] = [f.states[s]]; })({ t: 0, c: u.tree.c }, draw(pi[j])); }); return { ...u, data }; };
    const R = [...Array(reps).keys()]; return { real: sc(u), none: mean(R.map(() => sc(sim('all')))), drawn: mean(R.map(x => sc(sim(`synthetic#${b}-${x}`)))) }; },
  context: job => require('./grammar-context.js').run(job, module.exports),
};
module.exports = { logL, expm, station, nelder, flat, units, load, FEATURES, mean, sum, EPS, rates, gauss, mulberry, centre, simulate };
if (!isMainThread && workerData === 'grammar') parentPort.on('message', ({ id, job, a }) => parentPort.postMessage({ id, r: JOBS[job](a) }));
function pool(tasks) { const n = Math.min(arg('jobs', 7), os.cpus().length - 1, tasks.length), out = new Array(tasks.length); let next = 0, done = 0;
  return new Promise((ok, no) => { const W = Array.from({ length: n }, () => new Worker(__filename, { workerData: 'grammar' })); const give = w => { if (next < tasks.length) { const id = next++; w.postMessage({ id, job: tasks[id][0], a: tasks[id][1] }); } };
    for (const w of W) { w.on('error', no); w.on('message', ({ id, r }) => { out[id] = r; if (++done === tasks.length) { W.forEach(x => x.terminate()); ok(out); } else give(w); }); give(w); } }); }

const CACHE = path.join(__dirname, '..', 'raw', 'pairs', `grammar-fit${TRY.tag ? '-' + TRY.tag : ''}.json`);
const CONTEXTS = path.join(__dirname, '..', 'raw', 'pairs', `grammar-links${TRY.tag ? '-' + TRY.tag : ''}.json`);
const f2 = (x, d = 2) => x == null || Number.isNaN(x) ? "-" : x.toFixed(d);
async function base(eps = EPS, without) { return (await pool(FEATURES.map((_, f) => ['pool', { f, eps, without }]))).map(r => r.x); }
async function fit() {
  const eps = TRY.tag && !TRY.noise ? [EPS] : [0, 0.01, 0.02, 0.04, 0.07], n = FEATURES.length, r = await pool(eps.flatMap(e => FEATURES.map((_, f) => ['pool', { f, eps: e || 1e-6 }])));
  console.log('coding noise: ' + eps.map((e, i) => `${e}: ${f2(-sum(r.slice(i * n, i * n + n).map(x => x.y)), 1)}`).join('  ') + `   (log-likelihood; ${EPS} is used)`);
  console.log(`(pooled rates ${Math.round(process.uptime())} s)`); const X = r.slice(eps.indexOf(EPS) * n, eps.indexOf(EPS) * n + n).map(x => x.x), U = units(), GS = await pool(U.map((_, b) => ['grid', { b, X }]));
  console.log(`(grids ${Math.round(process.uptime())} s)`); const S = spreads(GS, FEATURES, [0, 0.4, 0.6, 0.8, 1, 1.2, 1.5, 2], [0.3, 0.45, 0.6, 0.75, 0.9, 1.1, 1.4]), B = S.reduce((a, b) => b.L > a.L ? b : a);
  console.log('flavour sigma, best pace spread tau, log-likelihood:'); for (const s of S) console.log(`  ${f2(s.s, 1)}  ${f2(s.t, 1)}  ${f2(s.L, 1)}${s === B ? '  <- best' : ''}`);
  const post = GS.map(g => unitFit(g, FEATURES, B.M, B.s, B.t, true)); console.log('pace of each family: ' + U.map((u, b) => `${u.id} x${f2(Math.exp(post[b].p))}`).join(', '));
  // do Indo-European branches share part of their flavour? rho: the share of sigma^2 they have in common
  const ie = U.map((u, b) => b).filter(b => U[b].macro === 'Indo-European'), rho = [0, 0.2, 0.4, 0.6, 0.8].map(q => { let L = 0;
    FEATURES.forEach((f, i) => { const k = f.states.length, bs = ie.filter(b => GS[b][i]); if (!bs.length) return; if (!q) { L += sum(bs.map(b => marg(GS[b][i], k, B.M[i].map(v => v + post[b].p), B.s))); return; }
      const s1 = B.s * Math.sqrt(q), s2 = B.s * Math.sqrt(1 - q), g = [-2, -1.33, -0.67, 0, 0.67, 1.33, 2], C = k === 2 ? g.flatMap(a => g.map(b => [a, b])) : g.flatMap(a => g.flatMap(b => g.map(c => [a, b, c])));
      const lw = C.map(c => -sum(c.map(x => x * x)) / 2), z = lse(lw); L += lse(C.map((c, j) => lw[j] - z + sum(bs.map(b => marg(GS[b][i], k, B.M[i].map((v, s) => v + post[b].p + s1 * c[s]), s2))))); }); return [q, L]; });
  console.log('share of flavour common to Indo-European branches: ' + rho.map(([q, L]) => `${q}: ${f2(L - rho[0][1], 1)}`).join('  ') + '  (log-likelihood against none)');
  const table = {}; console.log('\nbase rates, % per century of leaving each state, and where to; range over families (their own estimate, 10-90%)');
  FEATURES.forEach((f, i) => { const k = f.states.length, Q = rates(X[i], k, B.M[i]), h = {}, o = {}; f.states.forEach((s, a) => { const out = -Q[a * k + a]; h[s] = +out.toPrecision(3); o[s] = Object.fromEntries(f.states.map((t, j) => [t, j === a ? 0 : +(Q[a * k + j] / out).toFixed(3)]).filter(x => x[1] > 0));
      const e = post.filter(q => q.u[i]).map(q => Math.exp(q.u[i][a] - B.M[i][a])).sort((x, y) => x - y), at = q => 100 * out * e[Math.round(q * (e.length - 1))]; console.log(`  ${f.id.padEnd(7)} ${s.padEnd(6)} ${f2(100 * out).padStart(6)}%  (${f2(at(0.1))}-${f2(at(0.9))})  -> ${Object.entries(o[s]).map(([t, v]) => `${t} ${Math.round(100 * v)}%`).join(', ')}`); }); table[f.id] = { h, o }; });
  const fam = Object.fromEntries(U.map((u, b) => [u.id, { pace: +post[b].p.toFixed(2), z: Object.fromEntries(FEATURES.map((f, i) => [f.id, post[b].u[i] ? post[b].u[i].map((v, s) => +(v - B.M[i][s] - post[b].p).toFixed(2)) : null]).filter(x => x[1])) }]));
  fs.writeFileSync(CACHE, JSON.stringify({ X, M: B.M, sigma: B.s, tau: B.t, paces: post.map(p => p.p), ids: U.map(u => u.id), macro: U.map(u => u.macro), u: post.map(p => p.u), rho: rho.reduce((a, b) => b[1] > a[1] ? b : a)[0], gain: B.L - S[0].L, table, S0: { M: S[0].M, t: S[0].t, p: GS.map(g => unitFit(g, FEATURES, S[0].M, 0, S[0].t, true).p) } }));
  if (process.argv.includes('--write')) { fs.writeFileSync(path.join(__dirname, '..', 'src', 'grammartable.js'), `// Panini — generated by tools/grammar-table.js from the DiACL table of Carling & Cathcart (2021), Grambank (Skirgård et al. 2023) and phlorest's dated trees (all CC BY 4.0). Do not edit by hand.\n// h: chance per century of leaving a state; o: what it becomes; contexts: how many times faster a feature is gained, and lost, when the other one is on; families: log pace and log multiplier per state (docs/MEASURED.md section 23). Not used by the engine yet.\nconst GRAMMAR_TABLE = ${JSON.stringify({ sigma: B.s, tau: B.t, base: table, contexts: fs.existsSync(CONTEXTS) ? JSON.parse(fs.readFileSync(CONTEXTS)) : [], families: fam })};\nif (typeof module !== 'undefined') module.exports = { GRAMMAR_TABLE }; else window.PaniniGrammarTable = { GRAMMAR_TABLE };\n`); console.log('wrote src/grammartable.js'); }
}
async function trees() { const T = [0, 25, 50, 75], n = FEATURES.length, r = await pool(T.flatMap(tree => FEATURES.map((_, f) => ['pool', { f, eps: EPS, tree }]))), out = i => FEATURES.flatMap((f, j) => { const k = f.states.length, Q = rates(r[i * n + j].x, k); return f.states.map((_, s) => Math.log(-Q[s * k + s])); });
  const a = out(0); for (let i = 1; i < T.length; i++) { const d = out(i).map((v, j) => Math.abs(v - a[j])).sort((x, y) => x - y); console.log(`tree ${T[i]} against tree 0: rates differ by a median factor of ${f2(Math.exp(d[d.length >> 1]))}, at most ${f2(Math.exp(d.at(-1)))}`); } }
const saved = () => JSON.parse(fs.readFileSync(CACHE, 'utf8'));
async function nullTest() { const c = saved(), R = arg('reps', 28), U = units(), run = (sigma, o) => Array.from({ length: R }, (_, i) => ['boot', { X: c.X, M: c.M, paces: c.paces, sigma, seed: o + i }]);
  const r = await pool([...run(0, 1), ...run(c.sigma, 1001)]); for (const [n, z] of [['simulated without a flavour', r.slice(0, R)], [`simulated with sigma ${c.sigma}`, r.slice(R)]]) { const b = z.map(S => S.reduce((a, x) => x.L > a.L ? x : a)), g = b.map((x, i) => x.L - z[i][0].L).sort((a, x) => a - x), cnt = {}; b.forEach(x => cnt[x.s] = (cnt[x.s] || 0) + 1); console.log(`${n} (${R} runs): gain in log-likelihood over sigma 0: median ${f2(g[R >> 1], 1)}, largest ${f2(g[R - 1], 1)}, smallest ${f2(g[0], 1)}; sigma found: ${Object.entries(cnt).map(([k, v]) => `${k} x${v}`).join(', ')}`); } }
async function sisters() { const c = saved(), U = units(), K = 5, rnd = mulberry(7), full = await pool(U.map((_, b) => ['grid', { b, X: c.X }])), T = [];
  U.forEach((u, b) => { const t = tips(u.tree).filter(n => FEATURES.some(f => u.data[n][f.id])).map(n => [rnd(), n]).sort((a, x) => a[0] - x[0]).map(x => x[1]); if (t.length >= 7) for (let k = 0; k < K; k++) T.push([b, t.filter((_, i) => i % K === k).map(n => u.id + '|' + n)]); });
  const red = await pool(T.map(([b, skip]) => ['grid', { b, X: c.X, skip }])), res = {}, per = {};
  U.forEach((u, b) => { const others = full.filter((_, i) => i !== b), Ms = centre(others, FEATURES, c.sigma, c.tau, 4), M0 = centre(others, FEATURES, 0, c.tau, 4); // the base without this family
    T.forEach(([bb, skip], i) => { if (bb !== b) return; const n = sum(skip.map(x => FEATURES.filter(f => u.data[x.split('|')[1]][f.id]).length)), d = (M, s, t) => unitFit(full[b], FEATURES, M, s, t) - unitFit(red[i], FEATURES, M, s, t); const q = res[u.id] = res[u.id] || [0, 0, 0, 0]; q[0] += n; q[1] += d(M0, 0, 0); q[2] += d(M0, 0, c.tau); q[3] += d(Ms, c.sigma, c.tau); }); });
  console.log('held-out languages, log-likelihood per value: base; + the family\'s pace; + its flavour'); for (const [k, [n, a, b, d]] of Object.entries(res)) console.log(`  ${k.padEnd(20)} ${String(n).padStart(5)} values  ${f2(a / n, 3)}  ${f2(b / n, 3)}  ${f2(d / n, 3)}   flavour - pace ${f2((d - b) / n, 3)}`);
  const v = Object.values(res), r2 = mulberry(3), st = z => [sum(z.map(q => (q[2] - q[1]) / q[0])) / z.length, sum(z.map(q => (q[3] - q[2]) / q[0])) / z.length], bs = Array.from({ length: 5000 }, () => st(v.map(() => v[Math.floor(r2() * v.length)]))), ci = i => { const s = bs.map(x => x[i]).sort((a, b) => a - b); return `${f2(st(v)[i], 3)} (95% ${f2(s[125], 3)} to ${f2(s[4875], 3)})`; }; console.log(`families equal, bootstrap over families: pace - base ${ci(0)};  flavour - pace ${ci(1)}`); }

// recorded steps: [from, to, branch, centuries], as in tools/grammar-pilot.py
const STEPS = fs.readFileSync(path.join(__dirname, 'grammar-pilot.py'), 'utf8').split('STEPS = [')[1].split('\n]')[0].match(/\('(\w|[^\x00-\x7f])+', '[^']+', '[^']+', [\d.]+\)/g).map(s => { const m = s.match(/'([^']+)', '([^']+)', '([^']+)', ([\d.]+)/); return [m[1], m[2], m[3], +m[4]]; });
const EIGHT = new Set(['order', 'adj', 'gen', 'adp', 'wh', 'def', 'case', 'future']); // what today's grammar has too
const UNIT = { Slavic: 'Balto-Slavic', Greek: 'other Indo-European', Kartvelian: null };
function treeSpan() { const { ieTree } = load(), way = (n, x) => { if (n.n === x && !n.c.length) return [n]; for (const c of n.c) { const p = way(c, x); if (p) return [n, ...p]; } }; return (a, b) => { const p = way(ieTree, a), q = way(ieTree, b); if (!p || !q) return 0; let i = 0; while (p[i] === q[i]) i++; return sum([...p.slice(i), ...q.slice(i)].map(n => n.t)); }; }
// sigma = 0 without the grid: rates and paces fitted directly, paces unpenalised, so this is the most "pace only" can reach
async function exact() { const c = saved(), U = units(), dat = FEATURES.map(f => dataOf(U, f, EPS)); let pace = Object.fromEntries(U.map((u, b) => [u.id, c.S0.p[b]])), X, L;
  for (let it = 0; it < 3; it++) { X = (await pool(FEATURES.map((_, f) => ['pool', { f, eps: EPS, pace }]))).map(r => r.x); const pi = X.map((x, f) => { const k = FEATURES[f].states.length; return station(rates(x, k), k); }); L = 0;
    U.forEach((u, b) => { const g = v => sum(FEATURES.map((f, i) => { const k = f.states.length; return dat[i][b].length ? logL(dat[i][b], rates(X[i], k, new Array(k).fill(v)), k, pi[i]) : 0; })); let lo = pace[u.id] - 1.5, hi = pace[u.id] + 1.5; for (let q = 0; q < 14; q++) { const m1 = lo + (hi - lo) * 0.382, m2 = lo + (hi - lo) * 0.618; if (g(m1) > g(m2)) hi = m2; else lo = m1; } pace[u.id] = (lo + hi) / 2; L += g(pace[u.id]); }); console.log(`pace only, fitted directly, round ${it + 1}: ${f2(L, 1)}`); } }
// the sound model's plausibility test: is a drawn family as far from the base as a real one? (score: log-likelihood under the base, per value)
async function plausible() { const U = units(), r = await pool(U.map((_, b) => ['plaus', { b, reps: arg('reps', 20) }])), rnd = mulberry(5);
  const ci = d => { const m = Array.from({ length: 2000 }, () => mean(d.map(() => d[Math.floor(rnd() * d.length)]))).sort((a, b) => a - b); return `${f2(mean(d), 3)} (95% ${f2(m[50], 3)} to ${f2(m[1949], 3)})`; };
  console.log(`real languages under the base: ${f2(mean(r.map(x => x.real)), 3)} per value, families equal`); console.log('no family layer - real: ' + ci(r.map(x => x.none - x.real))); console.log('drawn family - real:    ' + ci(r.map(x => x.drawn - x.real))); }
async function steps() { const c = saved(), { stages } = load(), Gr = require('../src/grammar.js'), U = units(), rnd = mulberry(11), R = 400, by = {}, need = [...new Set(STEPS.map(s => s[2] in UNIT ? UNIT[s[2]] : s[2]))];
  const Xs = await pool(need.flatMap(w => FEATURES.map((_, f) => ['pool', { f, eps: EPS, without: w || undefined }]))), XO = Object.fromEntries(need.map((w, i) => [w, Xs.slice(i * FEATURES.length, (i + 1) * FEATURES.length).map(r => r.x)])), full = await pool(U.map((_, b) => ['grid', { b, X: c.X }]));
  const MO = Object.fromEntries(need.map(w => [w, centre(full.filter((_, b) => U[b].id !== w), FEATURES, c.sigma, c.tau, 5)])); let inside = 0, n = 0, nReal = 0;
  const old = (a, t) => { const g = Gr.make({ order: a.order && a.order[0], adj: a.adj && a.adj[0], gen: a.gen && a.gen[0], num: a.num && a.num[0], adp: a.adp && a.adp[0], wh: a.wh && (a.wh[0] === 'yes' ? 'front' : 'insitu'), m: { DEF: a.def ? { none: 'none', word: 'word', suffix: 'suffix' }[a.def[0]] : 'none', ACC: a.case && a.case[0] !== 'none' ? 'suffix' : 'none', GEN: a.case && a.case[0] !== 'none' ? 'suffix' : 'pre', LOC: a.case && a.case[0] === 'many' ? 'suffix' : 'pre', FUT: a.future && a.future[0] === 'yes' ? 'suffix' : 'none' } }, rnd);
    for (let i = 0; i < t; i++) Gr.evolve(g, i, rnd, { formOf: () => TRY.worn ? ['a'] : ['a', 'b'], setMarker() {}, dropMarker() {} }); const fx = k => /fix/.test(g.m[k].type); return { order: g.order, adj: g.adj, gen: g.gen, adp: g.adp, num: g.num, wh: g.wh === 'front' ? 'yes' : 'no', def: g.m.DEF.type === 'none' ? 'none' : fx('DEF') ? 'suffix' : 'word', case: fx('LOC') ? 'many' : fx('ACC') || fx('GEN') ? 'few' : 'none', future: fx('FUT') ? 'yes' : 'no' }; };
  const kinds = { real: {}, sim: {} }, one = [], nIn = {}; let expected = 0; const pit = []; for (const s of STEPS) nIn[s[2]] = (nIn[s[2]] || 0) + 1; // kinds: every branch weighs the same
  const span = TRY.time === 'tree' ? treeSpan() : null;
  for (let [a, b, br, t] of STEPS) { if (span) t = span(a, b) || t; const w = br in UNIT ? UNIT[br] : br, A = stages[a], B = stages[b], ks = FEATURES.map((f, i) => i).filter(i => { const x = A[FEATURES[i].id], y = B[FEATURES[i].id]; return x && y && x.length === 1 && y.length === 1; }), real = ks.filter(i => A[FEATURES[i].id][0] !== B[FEATURES[i].id][0]).length;
    const sims = []; let s8 = 0; const wt = 1 / nIn[br], evs = []; for (let r = 0; r < R; r++) { const p = c.tau * gauss(rnd); let ch = 0, c8 = 0; for (const i of ks) { const f = FEATURES[i], k = f.states.length, s = f.states.indexOf(A[f.id][0]), P = expm(rates(XO[w][i], k, f.states.map((_, q) => MO[w][i][q] + p + c.sigma * gauss(rnd))), k, t); let x = rnd(), j = 0; for (; j < k - 1; j++) { x -= P[s * k + j]; if (x <= 0) break; } if (TRY.noisy && rnd() < 2 * EPS) j = Math.floor(rnd() * k); if (j !== s) { ch++; c8 += EIGHT.has(f.id); const q = `${f.id} ${f.states[s]}>${f.states[j]}`; kinds.sim[q] = (kinds.sim[q] || 0) + wt / R; if (r === 0) evs.push(q); } } sims.push(ch); s8 += c8 / R; }
    for (const i of ks) { const f = FEATURES[i], x = A[f.id][0], y = B[f.id][0]; if (x !== y) { const q = `${f.id} ${x}>${y}`; kinds.real[q] = (kinds.real[q] || 0) + wt; } }
    const ok = ks.filter(i => EIGHT.has(FEATURES[i].id)), _ = nReal += real, rO = ok.filter(i => A[FEATURES[i].id][0] !== B[FEATURES[i].id][0]).length, sO = mean(Array.from({ length: 200 }, () => { const g = old(A, Math.round(t)); return ok.filter(i => { const id = FEATURES[i].id; return g[id] !== A[id][0]; }).length; }));
    sims.sort((x, y) => x - y); const lo = sims[R * 0.1], hi = sims[R * 0.9]; n++; inside += real >= lo && real <= hi; expected += sims.filter(x => x >= lo && x <= hi).length / R; pit.push((sims.filter(x => x < real).length + 0.5 * sims.filter(x => x === real).length) / R); one.push(sims); (by[br] = by[br] || []).push([real / ks.length, mean(sims) / ks.length, rO / ok.length, sO / ok.length, s8 / ok.length]); console.log(`  ${(a + ' > ' + b).padEnd(38)} ${String(t).padStart(4)} cent  changed: real ${String(real).padStart(2)} of ${ks.length}, table ${f2(mean(sims), 1)} (${lo}-${hi})`); }
  const v = Object.values(by).map(z => z[0].map((_, i) => mean(z.map(x => x[i])))), r2 = mulberry(5), st = (z, i, j) => sum(z.map(x => x[i])) / sum(z.map(x => x[j])), ci = (i, j) => { const q = Array.from({ length: 5000 }, () => st(v.map(() => v[Math.floor(r2() * v.length)]), i, j)).filter(isFinite).sort((a, b) => a - b); return `${f2(st(v, i, j))} (95% ${f2(q[Math.floor(q.length * 0.025)])}-${f2(q[Math.floor(q.length * 0.975)])}, ${v.length} branches)`; };
  console.log(`simulated / real: table, own branch left out ${ci(1, 0)};  today's grammar on the 8 settings it has ${ci(3, 2)}, the table on the same 8 ${ci(4, 2)}\nreal steps inside the simulated 10-90% range: ${inside} of ${n}; ${f2(expected, 1)} expected even if the model were exactly right (whole numbers near zero)`);
  { const v2 = z => mean(z.map(x => (x - 0.5) ** 2)), q = Array.from({ length: 4000 }, () => v2(one.map(s => { const x = s[Math.floor(rnd() * R)]; return (s.filter(y => y < x).length + 0.5 * s.filter(y => y === x).length) / R; }))).sort((a, b) => a - b), o = v2(pit); console.log(`spread of where real steps fall in the simulated range: ${f2(o, 3)}; if exactly right ${f2(q[2000], 3)} (95% ${f2(q[100], 3)}-${f2(q[3900], 3)}); smaller means the simulated range is too wide`); }
  const top = z => Object.entries(z).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([k, x]) => `${k} ${f2(x, 1)}`).join(', '), sr = sum(Object.values(kinds.real)), ss = sum(Object.values(kinds.sim)); console.log(`commonest changes, real: ${top(kinds.real)}\n                  table: ${top(kinds.sim)}\noverlap of the two mixes: ${Math.round(100 * sum(Object.keys(kinds.real).map(k => Math.min(kinds.real[k] / sr, (kinds.sim[k] || 0) / ss))))}%`);
  // the best overlap one could hope for: as many changes as really happened, drawn from the table's own mix
  { const ks = Object.keys(kinds.sim), d = () => { let x = rnd() * ss; for (const k of ks) { x -= kinds.sim[k]; if (x <= 0) return k; } return ks[0]; }, N = nReal, o = Array.from({ length: 1000 }, () => { const c = {}; for (let i = 0; i < N; i++) { const k = d(); c[k] = (c[k] || 0) + 1; } return sum(ks.map(k => Math.min((c[k] || 0) / N, kinds.sim[k] / ss))); }).sort((a, b) => a - b); console.log(`  ... ${Math.round(100 * o[500])}% (95% ${Math.round(100 * o[25])}-${Math.round(100 * o[975])}) if ${N} independent changes were drawn from the table itself`); }
  const grp = { 'case lost or reduced': /^case (many|few)>(none|few)/, 'SOV > SVO': /^order SOV>SVO/, 'new definite article': /^def none>/, 'question words': /^wh/, 'future ending': /^future/, 'object agreement gained': /^oagr no/, 'third gender lost': /^gender more/ }; console.log('per branch, real against table: ' + Object.entries(grp).map(([g, re]) => { const f = z => sum(Object.entries(z).filter(([k]) => re.test(k)).map(x => x[1])) / Object.keys(nIn).length; return `${g} ${f2(f(kinds.real))}/${f2(f(kinds.sim))}`; }).join('; ')); }
if (isMainThread && require.main === module) { const t = Date.now(); const again = part => async () => { const L = fs.existsSync(CONTEXTS) ? JSON.parse(fs.readFileSync(CONTEXTS)) : []; await require('./grammar-recapture.js')[part]({ ...module.exports, pool, STEPS, UNIT, TRY, tips }, saved(), L); }; ({ fit, exact, plausible, recapture: again('recapture'), amount: again('amount'), null: nullTest, sisters, steps, trees, context: async () => { const c = saved(); fs.writeFileSync(CONTEXTS, JSON.stringify(await require('./grammar-context.js').main(pool, c))); } })[process.argv[2]]().then(() => console.log(`(${Math.round((Date.now() - t) / 1000)} s)`)); }
