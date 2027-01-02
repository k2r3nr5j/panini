// Do long runs stay like real languages? Measures, on the same core meanings:
//   runs3   share of words with a run of three identical sounds (jjj)
//   homoph  share of words that sound exactly like another word in the list
//   vowels  vowel qualities that make up at least 2% of all vowels
//   len     mean word length in sounds
//   top     share of all sounds taken by the single commonest sound
// first for the real languages Panini ships (NorthEuraLex and others: the target range), then for
// the living languages after a long simulation from English, with the hand-written catalog and
// with the measured table.
// Usage: node tools/degeneracy.js [centuries=140] [seeds=3]
const path = require('path');
const E = require(path.join(__dirname, '../src/engine.js'));
const D = require(path.join(__dirname, '../src/data.js'));
const Ph = require(path.join(__dirname, '../src/phonology.js'));

const CENT = +(process.argv[2] || 140), SEEDS = +(process.argv[3] || 3);
const CORE = Object.keys(D.BASE_MEANINGS); // the core list of about 150 meanings
function metrics(forms) {
  const segsList = forms.map(f => Ph.parse(f).segs).filter(s => s.length);
  const keys = segsList.map(s => Ph.render(s, { noStress: true }));
  const count = new Map(); keys.forEach(k => count.set(k, (count.get(k) || 0) + 1));
  const vq = new Map(); let nv = 0; const all = new Map(); let ns = 0;
  for (const s of segsList) for (const x of s) {
    const k = Ph.phonemeKey(Object.assign({}, x, { stress: false, long: false, nas: false }));
    all.set(k, (all.get(k) || 0) + 1); ns++;
    if (x.t === 'V') { vq.set(k, (vq.get(k) || 0) + 1); nv++; }
  }
  const runs3 = segsList.filter(s => s.some((x, i) => i >= 2 && Ph.phonemeKey(x) === Ph.phonemeKey(s[i - 1]) && Ph.phonemeKey(x) === Ph.phonemeKey(s[i - 2]))).length;
  return {
    runs3: runs3 / segsList.length, homoph: keys.filter(k => count.get(k) > 1).length / keys.length,
    vowels: [...vq.values()].filter(n => n / nv >= 0.02).length, len: segsList.reduce((a, s) => a + s.length, 0) / segsList.length,
    top: Math.max(...all.values()) / ns,
  };
}
const fmt = m => `runs3 ${(100 * m.runs3).toFixed(1).padStart(4)}%  homoph ${(100 * m.homoph).toFixed(1).padStart(4)}%  vowels ${m.vowels.toFixed(1).padStart(4)}  len ${m.len.toFixed(1)}  top ${(100 * m.top).toFixed(0)}%`;
const avg = ms => { const o = {}; for (const k of Object.keys(ms[0])) o[k] = ms.reduce((s, m) => s + m[k], 0) / ms.length; return o; };
const range = (ms, k) => { const v = ms.map(m => m[k]).sort((a, b) => a - b); return [v[Math.floor(v.length * 0.05)], v[Math.floor(v.length * 0.95)]]; };
const load = id => new Promise(res => D.loadLanguage(id, (err, spec) => res(err ? null : spec)));

(async () => {
  const real = [];
  for (const l of D.LANGUAGES) {
    const spec = await load(l.id); if (!spec) continue;
    const words = new Map(E.parseLexicon(spec.text).words.map(w => [w.gloss, Ph.render(w.segs)]));
    const forms = CORE.filter(g => words.has(g)).map(g => words.get(g));
    if (forms.length >= 80) real.push(metrics(forms));
  }
  console.log(`real languages (${real.length}), mean:  ${fmt(avg(real))}`);
  console.log(`  5–95% range: runs3 ${range(real, 'runs3').map(x => (100 * x).toFixed(1)).join('–')}%, homoph ${range(real, 'homoph').map(x => (100 * x).toFixed(1)).join('–')}%, vowels ${range(real, 'vowels').join('–')}, len ${range(real, 'len').map(x => x.toFixed(1)).join('–')}, top ${range(real, 'top').map(x => (100 * x).toFixed(0)).join('–')}%`);
  const eng = await load('eng');
  for (const [label, cfg] of [['hand-written catalog', { table: 'off' }], ['all families (average)', { table: 'all' }], ['invented family pattern', { table: 'synthetic' }]]) {
    const ms = [];
    for (let s = 0; s < SEEDS; s++) {
      const R = E.simulate(Object.assign({ seed: 'degen-' + s, centuries: CENT, start: eng, nLanguages: 4 }, cfg));
      for (const l of R.lineages.filter(x => x.endType === 'alive')) { const w = l.snaps.at(-1).words; ms.push(metrics(CORE.filter(g => w[g]).map(g => w[g][0]))); }
    }
    console.log(`${CENT} centuries from English, ${label} (${ms.length} languages): ${fmt(avg(ms))}`);
  }
})();
