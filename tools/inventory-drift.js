// How far do descendants' sound inventories drift from their ancestor's, in real histories and in
// Panini's? For documented ancestor–descendant pairs (Latin > Spanish, Old English > English ...)
// it compares the two word lists on the meanings both have, then simulates from the same ancestor
// for the same span and compares the simulated descendants on the same meanings.
//   kept    share of the ancestor's phonemes still present
//   new     share of the descendant's phonemes the ancestor never had
//   jacc    Jaccard overlap of the two inventories
//   freq    overlap of the two sound-frequency distributions (sum of min(p, q)): how alike they sound
//   size    inventory size
//   typ     mean PHOIBLE frequency of the phonemes (how typical the system is)
//   rare    sounds found in under 3% of PHOIBLE's languages
// Real pairs mix transcription sources (IE-CoR for the old languages, NorthEuraLex for the modern
// ones), so part of the real drift is notation, not history. Read the real rows as a rough target.
// Usage: [WITHOUT=sound-shift,marginal-merger] node tools/inventory-drift.js [seeds=4] ['{"profile":"all"}']
const path = require('path');
// WITHOUT=id,id leaves those catalog entries out (to measure what they add)
if (process.env.WITHOUT) { const C = require(path.join(__dirname, '../src/changes.js')).CATALOG; for (const id of process.env.WITHOUT.split(',')) { const i = C.findIndex(c => c.id === id); if (i >= 0) C.splice(i, 1); } }
const E = require(path.join(__dirname, '../src/engine.js'));
const D = require(path.join(__dirname, '../src/data.js'));
const Ph = require(path.join(__dirname, '../src/phonology.js'));
let TYP = null;
try { TYP = require(path.join(__dirname, '../src/typology.js')); } catch (_) { /* not built yet */ }

const SEEDS = +(process.argv[2] || 4);
const extraOpts = process.argv[3] ? JSON.parse(process.argv[3]) : {};
// ancestor, descendants, centuries between them
const PAIRS = [
  ['lat', ['spa', 'ita', 'fra', 'por', 'ron'], 20],
  ['ang', ['eng'], 11],
  ['non', ['isl', 'swe', 'dan', 'nor'], 8],
  ['goh', ['deu'], 11],
  ['grc', ['ell'], 24],
  ['chu', ['rus', 'bul'], 10],
  ['sga', ['gle'], 12],
  ['vsn', ['hin', 'ben'], 32],
];

const load = id => new Promise(res => D.loadLanguage(id, (err, spec) => res(err ? null : spec)));
const wordsOf = spec => { const m = new Map(); for (const w of E.parseLexicon(spec.text).words) m.set(w.gloss, w.segs); return m; };
function freqs(forms) {
  const f = new Map(); let n = 0;
  for (const segs of forms) for (const s of segs) { const k = Ph.phonemeKey(Object.assign({}, s, { stress: false })); f.set(k, (f.get(k) || 0) + 1); n++; }
  for (const [k, v] of f) f.set(k, v / n);
  return f;
}
function compare(A, B) { // A, B: frequency maps
  const a = new Set(A.keys()), b = new Set(B.keys());
  const inter = [...b].filter(k => a.has(k)).length;
  let freq = 0; for (const [k, p] of A) freq += Math.min(p, B.get(k) || 0);
  return { kept: inter / a.size, nw: (b.size - inter) / b.size, jacc: inter / (a.size + b.size - inter), freq, size: b.size, typ: TYP ? TYP.typicality([...b]) : 0, rare: TYP ? [...b].filter(k => TYP.freq(k) < 0.03).length : 0 };
}
const avg = rs => { const o = {}; for (const k of Object.keys(rs[0])) o[k] = rs.reduce((s, r) => s + r[k], 0) / rs.length; return o; };
const fmt = r => `kept ${r.kept.toFixed(2)}  new ${r.nw.toFixed(2)}  jacc ${r.jacc.toFixed(2)}  freq ${r.freq.toFixed(2)}  size ${r.size.toFixed(1).padStart(4)}${TYP ? `  typ ${r.typ.toFixed(2)}  rare ${r.rare.toFixed(1)}` : ''}`;

(async () => {
  const realAll = [], simAll = [];
  for (const [anc, descs, cent] of PAIRS) {
    const aSpec = await load(anc);
    if (!aSpec) { console.log(`${anc}: not found`); continue; }
    const aw = wordsOf(aSpec);
    const real = [];
    let glosses = null;
    for (const d of descs) {
      const dSpec = await load(d); if (!dSpec) continue;
      const dw = wordsOf(dSpec);
      const shared = [...aw.keys()].filter(g => dw.has(g));
      glosses = glosses ? glosses.filter(g => shared.includes(g)) : shared;
      real.push(compare(freqs(shared.map(g => aw.get(g))), freqs(shared.map(g => dw.get(g)))));
    }
    const sim = [];
    for (let s = 0; s < SEEDS; s++) {
      const R = E.simulate(Object.assign({ seed: `drift-${anc}-${s}`, centuries: cent, start: aSpec, nLanguages: 3 }, extraOpts));
      const A = freqs(glosses.map(g => aw.get(g)));
      for (const l of R.lineages.filter(x => x.endType === 'alive')) {
        const words = l.snaps.at(-1).words;
        const forms = glosses.filter(g => words[g]).map(g => Ph.parse(words[g][0]).segs);
        sim.push(compare(A, freqs(forms)));
      }
    }
    const r = avg(real), m = avg(sim);
    realAll.push(r); simAll.push(m);
    const base = compare(freqs(glosses.map(g => aw.get(g))), freqs(glosses.map(g => aw.get(g))));
    console.log(`${anc} > ${descs.join(' ')}, ${cent} centuries, ${glosses.length} meanings, ancestor has ${base.size} sounds${TYP ? `, typ ${base.typ.toFixed(2)}` : ''}`);
    console.log(`   real       ${fmt(r)}`);
    console.log(`   simulated  ${fmt(m)}`);
  }
  console.log(`\nmean real       ${fmt(avg(realAll))}`);
  console.log(`mean simulated  ${fmt(avg(simAll))}`);
})();
