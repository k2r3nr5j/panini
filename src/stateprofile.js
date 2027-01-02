// Panini — what a human language looks like as a state, and how far a language is from it.
// The features (core vocabulary: word length and its spread, homophones, triple runs, commonest
// sound, evenness of sounds, vowel share, vowel qualities, consonants in use, vowel-final words,
// cluster length, PHOIBLE typicality) and the profile, a multivariate normal fitted to real
// languages by tools/state-profile.js (src/stateprofiledata.js). The engine uses the distance to
// accept or reject sound changes (docs/MEASURED.md section 10).
const _r = typeof require !== 'undefined';
const Ph = _r ? require('./phonology.js') : window.PaniniPhon;
const Typ = _r ? (() => { try { return require('./typology.js'); } catch (_) { return null; } })() : (window.PaniniTypology || null);
const DATA = _r ? (() => { try { return require('./stateprofiledata.js').STATE_PROFILE; } catch (_) { return null; } })() : ((window.PaniniStateProfile || {}).STATE_PROFILE || null);

const QKEY = new WeakMap();
const qualityOf = s => { let k = QKEY.get(s); if (k === undefined) { k = Ph.phonemeKey(Object.assign({}, s, { stress: false, long: false, nas: false })); QKEY.set(s, k); } return k; };
const logit = (p, n) => { const e = 0.5 / Math.max(n, 1); const q = Math.min(1 - e, Math.max(e, p)); return Math.log(q / (1 - q)); };

// what one word adds to the features, worked out once per finished word
const PART = new WeakMap();
function partOf(w) {
  let p = PART.get(w); if (p) return p;
  const ks = Ph.keysOf(w), qs = w.map(x => x.t === 'V' ? qualityOf(x) : null);
  let run = 1, maxRun = 1, cl = 0, prev = null, sum = 0, n = 0;
  w.forEach((x, i) => {
    const k = ks[i]; if (prev !== null && k === prev) { run++; if (run > maxRun) maxRun = run; } else run = 1;
    prev = k; if (x.t === 'C' && !x.syl) cl++; else { if (cl) { sum += cl; n++; } cl = 0; }
  });
  if (cl) { sum += cl; n++; }
  PART.set(w, p = { key: ks.join(''), ks, qs, runs: maxRun >= 3 ? 1 : 0, sum, n, finalV: w[w.length - 1].t === 'V' ? 1 : 0 }); return p;
}
// words: array of segment arrays (the core vocabulary)
function features(words) {
  words = words.filter(w => w.length);
  const n = words.length;
  const parts = words.map(partOf), keys = parts.map(p => p.key);
  const count = new Map(); keys.forEach(k => count.set(k, (count.get(k) || 0) + 1));
  const lens = words.map(w => w.length);
  const meanLen = lens.reduce((a, b) => a + b, 0) / n;
  const sdLen = Math.sqrt(lens.reduce((a, b) => a + (b - meanLen) ** 2, 0) / n);
  const snd = new Map(); let nseg = 0, nv = 0; const vq = new Map(); const cons = new Map();
  let runs = 0, finalV = 0, clusterSum = 0, clusterN = 0;
  for (const p of parts) {
    const { ks, qs } = p;
    for (let i = 0; i < ks.length; i++) {
      const k = ks[i], q = qs[i]; snd.set(k, (snd.get(k) || 0) + 1);
      if (q !== null) { nv++; vq.set(q, (vq.get(q) || 0) + 1); } else cons.set(k, (cons.get(k) || 0) + 1);
    }
    nseg += ks.length; clusterSum += p.sum; clusterN += p.n; runs += p.runs; finalV += p.finalV;
  }
  let maxShare = 0, ent = 0;
  for (const c of snd.values()) { const p = c / nseg; if (p > maxShare) maxShare = p; ent -= p * Math.log(p); }
  const entropy = ent / Math.log(Math.max(2, snd.size));
  let homoph = 0; for (const k of keys) if (count.get(k) > 1) homoph++;
  let vqn = 0; for (const c of vq.values()) if (c / nv >= 0.02) vqn++;
  let cn = 0; for (const c of cons.values()) if (c / (nseg - nv) >= 0.01) cn++;
  return [
    Math.log(meanLen), Math.log(sdLen + 0.1), logit(homoph / n, n), logit(runs / n, n), logit(maxShare, nseg), logit(entropy, 100),
    logit(nv / nseg, nseg), Math.log(vqn + 1), Math.log(cn + 1), logit(finalV / n, n), Math.log(clusterN ? clusterSum / clusterN : 1),
    Typ ? logit(Typ.typicality([...snd.keys()]), 100) : 0,
  ];
}
const NAMES = ['word length', 'spread of word length', 'homophones', 'triple runs', 'commonest sound', 'evenness of sounds', 'vowel share', 'vowel qualities', 'consonants in use', 'vowel-final words', 'cluster length', 'inventory typicality'];
// squared Mahalanobis distance from the profile P ({ mean, inv }) or the shipped one
function dist2(f, P) {
  P = P || DATA; if (!P) return 0;
  let s = 0; const z = f.map((x, i) => x - P.mean[i]);
  for (let a = 0; a < z.length; a++) { let r = 0; for (let b = 0; b < z.length; b++) r += P.inv[a][b] * z[b]; s += z[a] * r; }
  return s;
}
const API = { features, dist2, NAMES, get data() { return DATA; } };
if (_r) module.exports = API; else window.PaniniStateProfileLib = API;
