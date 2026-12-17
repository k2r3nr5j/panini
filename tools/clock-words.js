// How strongly does a branch's rate move word replacement? Sounds and words share one branch rate x (log scale,
// engine.js "relaxed clocks"): sound change runs at e^x, word replacement at e^(w·x). This fits w to sister languages.
// Data: IE-CoR, sets of sisters from one recorded ancestor. Each daughter's log replacement pace, given every meaning's
// own rate (src/ratedata.js); its noise comes from resampling meanings. Model: the spread sisters should have is w² times
// that of x, whose branch spread (0.55) and drift (0.094) come from sound change (tools/clock-uncorrelated.js).
// Usage: node tools/clock-words.js
const { csv, raw } = require('./clics-lib.js'), fs = require('fs'), path = require('path');
const R = require('../src/ratedata.js'), K = JSON.parse(fs.readFileSync(path.join(__dirname, 'concept-keys.json'), 'utf8')), D = require('../src/data.js');
const RATE = Object.fromEntries(Object.entries(R.RATES).map(([m, r]) => [m, r / 1e4])); // stored × 10⁴
let z = 3; const rnd = () => (z = (z * 16807) % 2147483647) / 2147483647, g = () => Math.sqrt(-2 * Math.log(rnd())) * Math.cos(2 * Math.PI * rnd());
const mean = a => a.reduce((x, y) => x + y, 0) / a.length, vr = a => { const m = mean(a); return a.reduce((t, x) => t + (x - m) ** 2, 0) / (a.length - 1); };
const L = csv(raw('iecor', 'languages.csv')), NAME = Object.fromEntries(L.map(l => [l.ID, l.Name]));
const DATE = Object.fromEntries(L.map(l => [l.ID, l.normalMean ? +l.normalMean : l.logNormalMean ? +l.logNormalOffset + +l.logNormalMean : 0]));
// recorded ancestor → living daughters (the pairs of tools/replacement-rates.js, sets of 3 or more)
const SETS = [['112', [17, 25, 39, 42, 56, 59, 62, 63, 68, 76, 122, 189, 220, 281, 305, 311]], ['110', [32, 195, 201, 210, 211]], ['302', [36, 23, 58, 304, 20, 69, 145]], ['105', [10, 35, 50, 51, 65, 111, 119, 144, 222, 266, 272]]];
const gl = {}; for (const p of csv(raw('iecor', 'parameters.csv'))) gl[p.ID] = K[p.Concepticon_ID] || (D.MEANINGS[p.Name] ? p.Name : null);
const sets = new Map(), lex = new Map(); for (const c of csv(raw('iecor', 'cognates.csv'))) (sets.get(c.Form_ID) || sets.set(c.Form_ID, []).get(c.Form_ID)).push(c.Cognateset_ID);
for (const f of csv(raw('iecor', 'forms.csv'))) { const k = f.Language_ID + '|' + f.Parameter_ID; if (!lex.has(k)) lex.set(k, new Set()); for (const s of sets.get(f.ID) || []) lex.get(k).add(s); }
const pace = (rows, T) => { let lo = -4, hi = 4; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; let d = 0; for (const [r, k] of rows) { const h = r * T * Math.exp(m); d += k ? -h : h * Math.exp(-h) / Math.max(1e-12, 1 - Math.exp(-h)); } if (d > 0) lo = m; else hi = m; } return (lo + hi) / 2; };
const data = SETS.map(([a, ds]) => { const T0 = DATE[a] / 100; const xs = ds.map(d => { const T = (DATE[a] - DATE[d]) / 100, rows = []; for (const [id, m] of Object.entries(gl)) { const x = lex.get(a + '|' + id), y = lex.get(d + '|' + id); if (!m || !(RATE[m] > 0) || !x || !y || !x.size || !y.size) continue; rows.push([RATE[m], [...x].some(s => y.has(s)) ? 1 : 0]); } const bs = Array.from({ length: 200 }, () => pace(rows.map(() => rows[Math.floor(rnd() * rows.length)]), T)); return { name: NAME[d], k: pace(rows, T), e: vr(bs), n: rows.length, kept: mean(rows.map(r => r[1])) }; }); return { anc: NAME[a], T: Math.round(T0), xs }; });
// a daughter's mean x since the ancestor, on birth–death trees reaching n languages (as tools/clock-uncorrelated.js)
const S0 = 0.55, SIG = 0.094;
function unit(T, n) { let sum = 0, runs = 0; for (let t = 0; t < 40000 && runs < 1500; t++) { let A = [{ a: 0, k: S0 * g() }]; for (let c = 0; c < T; c++) { const N = []; for (const l of A) { l.k += SIG * g(); l.a += l.k / T; const u = rnd(); if (c < T - 1 && u < 0.03) continue; if (u > 0.83 || c === 0) N.push({ a: l.a, k: S0 * g() }, { a: l.a, k: S0 * g() }); else N.push(l); } A = N; if (!A.length || A.length > 60) break; } if (A.length < n || A.length > 60) continue; sum += vr(A.sort(() => rnd() - .5).slice(0, n).map(l => l.a)); runs++; } return sum / runs; }
for (const s of data) { s.v = vr(s.xs.map(x => x.k)); s.noise = mean(s.xs.map(x => x.e)); s.u = unit(s.T, s.xs.length); console.log(`${s.anc}: ${s.T} centuries, ${s.xs.length} sisters, spread of log pace ${Math.sqrt(s.v).toFixed(2)}, of which sampling noise ${Math.sqrt(s.noise).toFixed(2)}; left ${Math.sqrt(Math.max(0, s.v - s.noise)).toFixed(2)}; the branch rate alone would give ${Math.sqrt(s.u).toFixed(2)}\n    ${s.xs.map(x => `${x.name} ${Math.exp(x.k).toFixed(2)}`).join(', ')}`); }
const ll = (w, S) => S.reduce((t, s) => { const v = w * w * s.u + s.noise, d = s.xs.length - 1; return t - d / 2 * (Math.log(v) + s.v / v); }, 0);
const fit = S => { let b = [-1e9, 0]; for (let w = 0; w <= 2.5; w += 0.01) { const l = ll(w, S); if (l > b[0]) b = [l, w]; } return b; };
const [l0, w] = fit(data), ok = []; for (let x = 0; x <= 2.5; x += 0.01) if (ll(x, data) > l0 - 1.92) ok.push(x);
console.log(`w = ${w.toFixed(2)} (95% ${ok[0].toFixed(2)}–${ok.at(-1).toFixed(2)}); each set alone: ${data.map(s => `${s.anc} ${fit([s])[1].toFixed(2)}`).join(', ')}; against w = 0: 2Δl ${(2 * (l0 - ll(0, data))).toFixed(1)}; against w = 1: ${(2 * (l0 - ll(1, data))).toFixed(1)}; the old spread 0.2 is w = ${(0.2 / S0).toFixed(2)}: ${(2 * (l0 - ll(0.2 / S0, data))).toFixed(1)}`);
