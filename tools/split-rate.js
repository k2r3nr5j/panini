// How often do languages split? Fits the engine's `lambda` to real families: how many living languages a
// family has (Glottolog) and how old it is (published dates). A birth-death process that first split t
// centuries ago, both sides surviving, leaves N languages with probability (N-1)(1-b)^2 b^(N-2),
// b = l(E-1)/(lE-m), E = e^((l-m)t) (Kendall 1948). Extinction m can't be read off counts, so it is held fixed.
// Run: node tools/split-rate.js
const { csv, raw } = require('./clics-lib.js');
const L = csv(raw('glottolog', 'languages.csv')), P = new Map(csv(raw('glottolog', 'classification.csv')).map(r => [r.Glottocode, r.Path.split('/')]));
// [name in Glottolog, age in centuries (first split), source]; independent families first, then groups inside them
const DEEP = [['Indo-European', 73, 'midpoint of Chang 2015, Heggarty 2023'], ['Austronesian', 52, 'Gray 2009'], ['Sino-Tibetan', 72, 'Sagart 2019'], ['Dravidian', 45, 'Kolipakam 2018'], ['Uralic', 53, 'Honkola 2013'], ['Turkic', 21, 'Savelyev & Robbeets 2020'], ['Pama-Nyungan', 57, 'Bouckaert 2018'], ['Uto-Aztecan', 41, 'Greenhill 2023'], ['Semitic', 57, 'Kitchen 2009'], ['Japonic', 22, 'Lee & Hasegawa 2011'], ['Narrow Bantu', 50, 'Grollemund 2015'], ['Tupi-Guarani', 25, 'O’Hagan 2019, about'], ['Mongolic', 8, 'history: the Mongol empire']];
const INSIDE = [['Romance', 20, 'history'], ['Germanic', 23, 'history'], ['Slavic', 15, 'history'], ['Polynesian', 25, 'archaeology'], ['Indo-Aryan', 35, 'Vedic']];
const living = name => { const n = L.filter(l => l.Level === 'family' && l.Name === name); if (!n.length) return null; const g = n[0].Glottocode; return L.filter(l => l.Level === 'language' && !l.Last_Year_Of_Documentation && (P.get(l.Glottocode) || []).includes(g)).length; };
const load = S => S.map(([name, t, src]) => ({ name, t, src, n: living(name) })).filter(f => { if (!(f.n >= 2)) console.log('not found:', f.name, f.n); return f.n >= 2; });
const ll = (f, l, m) => { const E = Math.exp((l - m) * f.t), b = Math.abs(l - m) < 1e-9 ? l * f.t / (1 + l * f.t) : l * (E - 1) / (l * E - m); return Math.log(f.n - 1) + 2 * Math.log(1 - b) + (f.n - 2) * Math.log(b); };
const fit = (F, m) => { let best = [-1e9, 0]; for (let l = 0.02; l < 0.5; l += 0.0005) { const s = F.reduce((a, f) => a + ll(f, l, m), 0); if (s > best[0]) best = [s, l]; } return best; };
const A = load(DEEP), B = load(INSIDE);
for (const f of [...A, ...B]) console.log(f.name.padEnd(16), String(f.t).padStart(3), 'centuries', String(f.n).padStart(5), 'living   alone:', fit([f], 0.03)[1].toFixed(3), ' ', f.src);
for (const m of [0, 0.03, 0.06]) {
  const [s, l] = fit(A, m), bs = []; let x = 7; const rnd = () => (x = x * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 400; i++) bs.push(fit(A.map(() => A[Math.floor(rnd() * A.length)]), m)[1]); bs.sort((a, b) => a - b);
  console.log(`extinction ${m}: splits ${l.toFixed(3)} (95% ${bs[10].toFixed(3)}-${bs[389].toFixed(3)}), log likelihood ${s.toFixed(1)}; at 0.11: ${A.reduce((a, f) => a + ll(f, 0.11, m), 0).toFixed(1)}; groups inside families ${fit(B, m)[1].toFixed(3)}`);
}

// Both rates together. Extinction shows in how much faster young groups seem to grow than old ones. The groups
// descended from one attested starting language are added, small ones too, as the count from that language on
// (it need not have split yet): P(N) = (1-b) b^(N-1). They sit inside Indo-European, so this is a rough pooling.
const STEM = load([['Romance', 20], ['North Germanic', 9], ['Goidelic', 12], ['Slavic', 15], ['Indo-Aryan', 35], ['Greek', 24], ['Turkic', 23], ['Japonic', 23], ['Armenic', 25], ['Albanian', 20]]);
const DP = A.filter(f => !['Turkic', 'Japonic'].includes(f.name));
const stem = (f, l, m) => { const E = Math.exp((l - m) * f.t), b = Math.abs(l - m) < 1e-9 ? l * f.t / (1 + l * f.t) : l * (E - 1) / (l * E - m); return Math.log(1 - b) + (f.n - 1) * Math.log(b); };
console.log(STEM.map(f => `${f.name} ${f.n} after ${f.t}`).join(', '));
const both = (D, S) => { let best = [-1e9]; const prof = {}; for (let m = 0; m <= 0.3; m += 0.01) for (let l = m; l < 0.6; l += 0.004) { const s = D.reduce((a, f) => a + ll(f, l, m), 0) + S.reduce((a, f) => a + stem(f, l, m), 0); if (s > best[0]) best = [s, l, m]; const k = m.toFixed(2); if (!(prof[k] && prof[k][0] > s)) prof[k] = [s, l]; } return { best, prof }; };
const r = both(DP, STEM), rs = []; { let x = 11; const rnd = () => (x = x * 16807 % 2147483647) / 2147483647, re = F => F.map(() => F[Math.floor(rnd() * F.length)]); for (let i = 0; i < 100; i++) rs.push(both(re(DP), re(STEM)).best); }
const ci = k => { const v = rs.map(b => b[k]).sort((a, b) => a - b); return `${v[2].toFixed(3)}-${v[97].toFixed(3)}`; };
console.log(`together: splits ${r.best[1].toFixed(3)} (95% ${ci(1)}), extinction ${r.best[2].toFixed(3)} (95% ${ci(2)})`);
console.log(Object.entries(r.prof).filter((_, i) => i % 3 === 0).map(([m, [s, l]]) => `m ${m}: l ${l.toFixed(3)} ll ${s.toFixed(1)}`).join(' | '));
// Counts can't separate the two rates (the fit runs to the edge of the grid), so extinction stays at 0.03 and only splitting is fitted.
const only = (D, S, m = 0.03) => { let best = [-1e9]; for (let l = 0.03; l < 0.5; l += 0.001) { const s = D.reduce((a, f) => a + ll(f, l, m), 0) + S.reduce((a, f) => a + stem(f, l, m), 0); if (s > best[0]) best = [s, l]; } return best[1]; };
{ let x = 5; const rnd = () => (x = x * 16807 % 2147483647) / 2147483647, re = F => F.map(() => F[Math.floor(rnd() * F.length)]);
  for (const [n, D, S] of [['old families', DP, []], ['from one starting language', [], STEM], ['all', DP, STEM]]) { const b = Array.from({ length: 300 }, () => only(re(D), re(S))).sort((p, q) => p - q); console.log(`extinction 0.03, ${n}: splits ${only(D, S).toFixed(3)} (95% ${b[7].toFixed(3)}-${b[292].toFixed(3)})`); } }
