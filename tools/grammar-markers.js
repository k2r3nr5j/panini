// What the feature table can't say about markers (docs/MEASURED.md section 23, "Where markers come from"):
//   sources  which word (or other marker, '~DAT') a new marker grows from: MAGRAM's recorded grammaticalization paths
//            (Bisang & Malchukov; CC BY 4.0). Every family counts once, as for the 'all' sound table.
//   word     how often a language without case endings uses a word there rather than nothing: WALS chapters 24, 98 and 105 among
//            languages chapter 49 lists without case; every family counts once.
// Usage: node tools/grammar-markers.js   prints both, with a test of the sources on families left out
const { csv, RAW } = require('./grammar-features.js'), rows = (...p) => { const [h, ...z] = csv(RAW(...p)); return z.filter(r => r.length > 1).map(r => Object.fromEntries(h.map((k, i) => [k, r[i]]))); };
const TARGET = { DEFINITE: 'DEF', INDEFINITE: 'INDEF', 'INDEFINITE ARTICLE': 'INDEF', 'INDEFINITE MARKER': 'INDEF', PLURAL: 'PL', PAST: 'PAST', 'PAST, NEAR': 'PAST', 'PAST, DISTANT': 'PAST', FUTURE: 'FUT', 'FUTURE, NEAR': 'FUT',
  'PATIENT (CASE)': 'ACC', 'A-POSSESSIVE': 'GEN', 'RECIPIENT (CASE)': 'DAT', ALLATIVE: 'DAT', LOCATIVE: 'LOC', COMITATIVE: 'COM', 'ABLATIVE (SPATIAL)': 'ABL' };
// MAGRAM's label for a source -> Panini's meaning, only where they say the same; anything else (a nominalizer, a relativizer …) has no word here and is left out
const SAME = { COPULA: 'be', COMITATIVE: '~COM', LOCATIVE: '~LOC', 'IN (SPATIAL)': '~LOC', ALLATIVE: '~DAT', 'ABLATIVE (SPATIAL)': '~ABL', "'grasp, take'": 'take', "'people, world'": 'people', "'middle, center'": 'middle', "'interior, hole'": 'inside', "'be inside'": 'inside', "'abide, reside'": 'dwell', "'back (body part)'": 'back',
  "'behind, above'": 'behind', "'together with'": 'together', "'armpit, side, place'": 'side', "'end'": 'finish', "'towards'": '~DAT' };
const own = { ALLATIVE: 'DAT', COMITATIVE: 'COM', LOCATIVE: 'LOC', "'towards'": 'DAT' };
function paths(known) {
  const out = [], lost = [];
  for (const r of rows('magram', 'repo', 'raw', 'MAGRAM_database.csv')) {
    const k = TARGET[r['Target:Meaning_simplified'].trim()]; if (!k) continue;
    const s = r['Source:Meaning_simplified'].trim(), full = r['Source:Meaning'];
    if (own[s] === k || s === r['Target:Meaning_simplified'].trim()) continue; // the same marker carrying on
    const plain = /^'(.*)'$/.exec(s), dem = /DEMONSTR|DISTAL|PROXIMAL/.test(s + r['Source:Label_Group']) && (k === 'DEF');
    const w = dem ? (/distal/i.test(full + s) ? ['that'] : /proximal|'this'/i.test(full + s) ? ['this'] : ['that', 'this']) : s === 'PERSONAL PRONOUN' ? [k === 'PL' ? 'they' : 'he'] : /get up/.test(full) ? ['get up'] : /'want'/.test(full) ? ['want'] : SAME[s] ? [SAME[s]] : plain ? [plain[1]] : null;
    if (w && w.every(x => x[0] === '~' || known(x))) out.push({ k, w, fam: r.Family, lang: r.Language }); else lost.push(`${k}: ${s}`);
  }
  return { out, lost };
}
const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
const byFamily = P => { const F = new Map(); for (const p of P) { if (!F.has(p.fam)) F.set(p.fam, new Map()); for (const w of p.w) F.get(p.fam).set(p.lang + '|' + w, 1 / p.w.length); } const n = {}; for (const m of F.values()) { const t = [...m.values()].reduce((a, b) => a + b, 0); for (const [x, v] of m) { const w = x.split('|')[1]; n[w] = (n[w] || 0) + v / t / F.size; } } return Object.entries(n).sort((a, b) => b[1] - a[1]); };
// measured shares, updated from a prior: the pathways listed for Gr.SOURCES (after the World Lexicon of Grammaticalization), all alike, worth `w` families
const PRIOR = require('../src/grammar.js').SOURCES, WEIGHT = 2; // best held-out log score of 0, 1, 2, 4, 8, 16
const blend = (k, P, w = WEIGHT) => { const n = new Set(P.map(p => p.fam)).size, m = {}, t = w === Infinity ? 1 : w / ((n + w) || 1); for (const [x, p] of byFamily(P)) m[x] = (1 - t) * p; for (const x of PRIOR[k]) m[x] = (m[x] || 0) + t / PRIOR[k].length; return Object.entries(m).filter(([, p]) => p > 0).sort((a, b) => b[1] - a[1]); };
function sources() { const D = require('../src/data.js'), M = new Set(Object.keys(D.MEANINGS)), { out, lost } = paths(x => M.has(x)), res = {}; for (const k of new Set(Object.values(TARGET))) res[k] = blend(k, out.filter(p => p.k === k)).map(([w, p]) => [w, +p.toPrecision(3)]); return { res, out, lost }; }
function word() {
  const code = new Map(rows('wals', 'codes.csv').map(c => [c.ID, c.Name])), L = new Map(rows('wals', 'languages.csv').map(l => [l.ID, l])), V = new Map(); for (const v of rows('wals', 'values.csv')) { if (!V.has(v.Language_ID)) V.set(v.Language_ID, {}); V.get(v.Language_ID)[v.Parameter_ID] = code.get(v.Code_ID); }
  const [h, ...z] = csv(RAW('gbi', 'repo', 'curated_data', 'GBI', 'statisticalGBI', 'statisticalGBI.csv')), G = new Map(z.map(r => [r[h.indexOf('glottocode')], r]));
  const share = (ch, val, ok = () => true) => { const F = {}; let n = 0; for (const [l, x] of V) { if (!/^No morph/.test(x['49A'] || '') || !x[ch]) continue; const v = val(x[ch]); if (v == null || !ok(G.get(L.get(l).Glottocode))) continue; n++; (F[L.get(l).Family || l] = F[L.get(l).Family || l] || []).push(v); } return { p: +mean(Object.values(F).map(mean)).toFixed(2), n, families: Object.keys(F).length }; };
  const is = (id, v) => r => !!r && r[h.indexOf(id)] === v, give = x => /^Indirect/.test(x) ? 1 : /^Mixed/.test(x) ? 0.5 : 0, poss = x => /^(Dependent|Double)/.test(x) ? 1 : /^(Head|No )/.test(x) ? 0 : null;
  return { DAT: { on: 'GB105', yes: share('105A', give, is('GB105', '1')), no: share('105A', give, is('GB105', '0')), any: share('105A', give) }, GEN: { on: 'GB591mC', yes: share('24A', poss, is('GB591mC', '1')), no: share('24A', x => /^Head/.test(x) ? null : poss(x)), any: share('24A', poss) } /* no: the possessed noun isn't marked either, so head-marking languages don't count */, ACC: { any: share('98A', x => /accusative/.test(x) ? 1 : /^Neutral/.test(x) ? 0 : null) } };
}
// The same for the markers of src/constructions.js (passive, causative, classifiers …), under the MAGRAM targets each names in `path`.
// Their word lists there are the prior, weighted as above; a marker MAGRAM has no path for keeps its list with equal odds.
const MARKER = { REFLEXIVE: 'REFL', CAUSATIVE: 'CAUS', NOMINALIZER: 'NMLZ', BENEFACTIVE: 'BEN', EXIST: 'EXIST', INSTRUMENTAL: 'INS', DIMINUTIVE: 'DIM', PROGRESSIVE: 'PROG' };
const WORD = { 'W-QUESTION': ['what', 'which'], 'INTERROGATIVE PROFORM': ['what'], DEMONSTRATIVE: ['that', 'this'], 'DISTAL (SPATIAL)': ['that'], 'PROXIMAL (SPATIAL)': ['this'], 'PERSONAL PRONOUN': ['he'], 'A-POSSESSIVE': ['~GEN'], "'remain'": ['stay'], "'say'": ['say'], "'get'": ['get'], "'body'": ['body'], "'live'": ['live'] };
function extra() {
  const Cx = require('../src/constructions.js'), M = require('../src/data.js').MEANINGS, db = rows('magram', 'repo', 'raw', 'MAGRAM_database.csv'), res = {}, info = [];
  for (const [k, m] of Object.entries(Cx.MARKERS)) {
    if (!m.path) continue; const to = new Set([].concat(m.path)), P = []; let lost = 0;
    for (const r of db) {
      if (!to.has(r['Target:Meaning_simplified'].trim())) continue; const s = r['Source:Meaning_simplified'].trim(), plain = /^'(.*)'$/.exec(s); if (to.has(s) || MARKER[s] === k) continue; // the same marker carrying on
      const w = WORD[s] || (SAME[s] ? [SAME[s]] : MARKER[s] ? ['~X:' + MARKER[s]] : plain ? [plain[1]] : null);
      if (w && w.every(x => x[0] === '~' || M[x])) P.push({ w, fam: r.Family, lang: r.Language }); else lost++;
    }
    const n = new Set(P.map(p => p.fam)).size, t = WEIGHT / (n + WEIGHT), mix = {}; for (const [x, p] of byFamily(P)) mix[x] = (1 - t) * p; for (const x of m.from) mix[x] = (mix[x] || 0) + (n ? t : 1) / m.from.length;
    if (n) res['X:' + k] = Object.entries(mix).sort((a, b) => b[1] - a[1]).map(([x, p]) => [x, +p.toPrecision(3)]);
    info.push([k, P.length, n, lost]);
  }
  return { res, info };
}
module.exports = { sources, word, extra };
if (require.main === module) {
  const { res, out, lost } = sources();
  for (const [k, v] of Object.entries(res)) { const P = out.filter(p => p.k === k); console.log(k.padEnd(6), String(P.length).padStart(2), 'paths', String(new Set(P.map(p => p.fam)).size).padStart(2), 'families:', v.map(([w, p]) => `${w} ${Math.round(100 * p)}`).join(', ')); }
  const X = extra(); for (const [k, paths, n, gone] of X.info) console.log(('X:' + k).padEnd(9), String(paths).padStart(2), 'paths', String(n).padStart(2), 'families,', gone, 'left out:', (X.res['X:' + k] || []).slice(0, 8).map(([w, p]) => `${w} ${Math.round(100 * p)}`).join(', '));
  console.log('left out, no matching word:', lost.length, 'of', lost.length + out.length); const n = {}; lost.forEach(x => { n[x] = (n[x] || 0) + 1; }); console.log('  ', Object.entries(n).sort((a, b) => b[1] - a[1]).map(([x, c]) => `${x}${c > 1 ? ' ×' + c : ''}`).join('; '));
  // families left out: the chance each way of choosing gives to the source that was really used. w: how many families' worth the prior list counts for
  const W = [0, 1, 2, 4, 8, 16, Infinity], S = W.map(() => []), G = W.map(() => []);
  for (const k of Object.keys(res)) { const P = out.filter(p => p.k === k); for (const f of new Set(P.map(p => p.fam))) { const rest = P.filter(p => p.fam !== f), mine = P.filter(p => p.fam === f); W.forEach((w, i) => { const m = new Map(blend(k, rest, w)), c = mine.map(p => p.w.reduce((s, x) => s + (m.get(x) || 0), 0)); S[i].push(mean(c)); G[i].push(mean(c.map(x => Math.log(0.95 * x + 0.05 / 50)))); }); } }
  const ci = d => { const b = Array.from({ length: 4000 }, () => mean(d.map(() => d[Math.floor(Math.random() * d.length)]))).sort((a, b) => a - b); return `${mean(d).toFixed(3)} (${b[100].toFixed(3)} to ${b[3900].toFixed(3)})`; };
  console.log(`held-out families, ${S[0].length} marker × family. prior weight: chance given to the real source; log score; each minus the list alone`); W.forEach((w, i) => console.log(String(w).padStart(9), mean(S[i]).toFixed(3), mean(G[i]).toFixed(3), '|', ci(S[i].map((x, j) => x - S[6][j])), '|', ci(G[i].map((x, j) => x - G[6][j]))));
  console.log(JSON.stringify(word()));
}
