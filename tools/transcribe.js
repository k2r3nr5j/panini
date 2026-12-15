// Learns to turn one notation into another from known pairs (a language's spelling → Panini's IPA, a
// speech engine's IPA → the word list's IPA …), so added words are written the way the list writes them.
// 1. Align source symbols with sounds by EM: each symbol gives 0–3 sounds, in order.
// 2. A symbol's output is voted by its contexts, from two symbols either side down to none; rarer, longer
//    contexts count in proportion to how often they were seen. Unseen symbols pass through `fallback`.
const Ph = require('../src/phonology.js');
const units = ipa => Ph.parse(ipa).segs.filter(s => s.t === 'C' || s.t === 'V' || true).map(s => Ph.render([Object.assign({}, s, { stress: false })]));
function editDist(a, b) { const d = Array.from({ length: b.length + 1 }, (_, j) => j); for (let i = 1; i <= a.length; i++) { let p = d[0]; d[0] = i; for (let j = 1; j <= b.length; j++) { const t = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, p + (a[i - 1] === b[j - 1] ? 0 : 1)); p = t; } } return d[b.length]; }
const MAX = 3;
function train(pairs, fallback) { // pairs: [[source symbols], [target units]]
  let P = null;
  const cost = (s, out, i, j, n, m) => { if (!P) { const same = out.length === 1 && (out[0] === s || out[0] === (fallback && fallback(s))); return (same ? 0.2 : 2 + Math.abs(out.length - 1)) + 2 * Math.abs(i / n - j / m); } const q = P.get(s); return -Math.log(((q && q.c.get(out.join(' ')) || 0) + 0.02) / ((q ? q.n : 0) + 1)); };
  let A = [];
  for (let it = 0; it < 7; it++) {
    A = [];
    for (const [S, T] of pairs) {
      const n = S.length, m = T.length; if (!n || !m || m > MAX * n) continue;
      const D = Array.from({ length: n + 1 }, () => new Float64Array(m + 1).fill(1e9)), B = Array.from({ length: n + 1 }, () => new Int8Array(m + 1)); D[0][0] = 0;
      for (let i = 0; i < n; i++) for (let j = 0; j <= m; j++) { if (D[i][j] >= 1e9) continue; for (let k = 0; k <= MAX && j + k <= m; k++) { const c = D[i][j] + cost(S[i], T.slice(j, j + k), i, j, n, m); if (c < D[i + 1][j + k]) { D[i + 1][j + k] = c; B[i + 1][j + k] = k; } } }
      if (D[n][m] >= 1e9) continue; const o = []; for (let i = n, j = m; i > 0; i--) { const k = B[i][j]; o.unshift(T.slice(j - k, j)); j -= k; } A.push([S, o, D[n][m] / n]);
    }
    P = new Map(); for (const [S, o] of A) S.forEach((s, i) => { if (!P.has(s)) P.set(s, { n: 0, c: new Map() }); const q = P.get(s), k = o[i].join(' '); q.n++; q.c.set(k, (q.c.get(k) || 0) + 1); });
  }
  const ctx = new Map(), keys = (S, i) => { const a = S[i - 1] || '#', aa = i > 1 ? S[i - 2] : '#', b = S[i + 1] || '#', bb = S[i + 2] || '#', c = S[i]; return [[c], [a, c], [c, b], [a, c, b], [c, b, bb], [aa, a, c, b], [a, c, b, bb], [aa, a, c, b, bb]].map((k, n) => n + '|' + k.join(' ')); };
  for (const [S, o] of A) S.forEach((_, i) => { const v = o[i].join(' '); for (const k of keys(S, i)) { let q = ctx.get(k); if (!q) ctx.set(k, q = { n: 0, c: new Map() }); q.n++; q.c.set(v, (q.c.get(v) || 0) + 1); } });
  const W = [1, 3, 3, 9, 6, 14, 14, 20];
  return S => S.flatMap((s, i) => {
    const vote = new Map(); let seen = false;
    keys(S, i).forEach((k, n) => { const q = ctx.get(k); if (!q) return; seen = true; for (const [v, c] of q.c) vote.set(v, (vote.get(v) || 0) + W[n] * c / (q.n + 1)); });
    if (!seen) { const f = fallback ? fallback(s) : s; return f ? [f] : []; }
    let b = null, m = -1; for (const [v, x] of vote) if (x > m) { m = x; b = v; } return b ? b.split(' ') : [];
  });
}
// share of sounds wrong on held-out words, 5 folds
function heldOut(pairs, fallback) { let d = 0, n = 0; for (let f = 0; f < 5; f++) { const t = train(pairs.filter((_, i) => i % 5 !== f), fallback); pairs.forEach(([S, T], i) => { if (i % 5 === f) { d += Math.min(T.length, editDist(t(S), T)); n += T.length; } }); } return n ? d / n : 1; }
module.exports = { train, heldOut, units, editDist };
