// Starting grammars from WALS (Dryer & Haspelmath 2013, CC-BY 4.0) for Panini's starting languages.
//
// Reads raw/wals/{values,languages}.csv (https://github.com/cldf-datasets/wals) and the
// language lists of the other imports (for Glottocodes), and writes src/grammardata.js:
// { languageId: { order, adj, gen, num, adp, wh, m: { PL: 'suffix' | 'prefix' | 'word' | 'none', ... } } }.
// A setting WALS lacks is left out, and src/grammar.js fills it in from the usual correlations.
// Usage: node tools/import-wals.js

const fs = require('fs');
const path = require('path');
const { readCsv } = require('./import-northeuralex.js');
const { IECOR, SAGART } = require('./import-ancient.js');

const ROOT = path.join(__dirname, '..');
const RAW = n => path.join(ROOT, 'raw', n);

// hand-made sketches where WALS has nothing (reconstructed languages), after the handbooks
const HAND = {
  pie: { order: 'SOV', adj: 'AN', gen: 'GN', num: 'NumN', adp: 'post', wh: 'front', src: 'hand: Fortson 2010, Ringe 2006',
    m: { PL: 'suffix', DEF: 'none', INDEF: 'none', PAST: 'suffix', FUT: 'suffix', NEG: 'word', Q: 'none', ACC: 'suffix', GEN: 'suffix', DAT: 'suffix', LOC: 'suffix', COM: 'suffix', ABL: 'suffix' } },
  map: { order: 'VSO', adj: 'NA', gen: 'NG', num: 'NumN', adp: 'pre', wh: 'front', src: 'hand: Blust 2009, Ross 2002',
    m: { PL: 'word', DEF: 'word', INDEF: 'none', PAST: 'prefix', FUT: 'word', NEG: 'word', Q: 'word', ACC: 'word', GEN: 'word', DAT: 'word', LOC: 'word', COM: 'word', ABL: 'word' } },
  pmp: { order: 'VSO', adj: 'NA', gen: 'NG', num: 'NumN', adp: 'pre', wh: 'front', src: 'hand: Blust 2009',
    m: { PL: 'word', DEF: 'word', INDEF: 'none', PAST: 'prefix', FUT: 'word', NEG: 'word', Q: 'word', ACC: 'word', GEN: 'word', DAT: 'word', LOC: 'word', COM: 'word', ABL: 'word' } },
  poc: { order: 'SVO', adj: 'NA', gen: 'NG', num: 'NumN', adp: 'pre', wh: 'insitu', src: 'hand: Lynch, Ross & Crowley 2002',
    m: { PL: 'word', DEF: 'word', INDEF: 'none', PAST: 'none', FUT: 'word', NEG: 'word', Q: 'word', ACC: 'none', GEN: 'word', DAT: 'word', LOC: 'word', COM: 'word', ABL: 'word' } },
  och: { order: 'SVO', adj: 'AN', gen: 'GN', num: 'NumN', adp: 'pre', wh: 'insitu', src: 'hand: Pulleyblank 1995',
    m: { PL: 'none', DEF: 'none', INDEF: 'none', PAST: 'none', FUT: 'none', NEG: 'word', Q: 'word', ACC: 'none', GEN: 'word', DAT: 'word', LOC: 'word', COM: 'word', ABL: 'word' } },
};
// ancient languages WALS lacks, after the standard grammars
const cases = (n, aff, adp) => { const o = ['ACC', 'GEN', 'DAT', 'LOC', 'ABL', 'COM']; const need = [2, 3, 4, 6, 6, 8]; return Object.fromEntries(o.map((k, i) => [k, n >= need[i] ? aff : 'word'])); };
const anc = (order, adj, gen, adp, n, def, extra, src) => ({ order, adj, gen, num: 'NumN', adp, wh: 'front', src: 'hand: ' + src,
  m: Object.assign({ PL: 'suffix', DEF: def, INDEF: 'none', PAST: 'suffix', FUT: 'suffix', NEG: 'word', Q: 'word' }, cases(n, 'suffix', adp), extra || {}) });
Object.assign(HAND, {
  lat: anc('SOV', 'NA', 'NG', 'pre', 6, 'none', {}, 'Pinkster 2015'),
  grc: anc('SOV', 'AN', 'GN', 'pre', 5, 'word', {}, 'Smyth 1920'),
  koine: anc('SVO', 'AN', 'NG', 'pre', 5, 'word', {}, 'Wallace 1996'),
  vsn: anc('SOV', 'AN', 'GN', 'post', 8, 'none', { COM: 'suffix' }, 'Macdonell 1916'),
  pli: anc('SOV', 'AN', 'GN', 'post', 8, 'none', { COM: 'suffix' }, 'Geiger 1943'),
  got: anc('SOV', 'AN', 'NG', 'pre', 4, 'word', { FUT: 'word' }, 'Wright 1910'),
  ang: anc('SOV', 'AN', 'GN', 'pre', 4, 'word', { FUT: 'word' }, 'Campbell 1959'),
  non: anc('SVO', 'AN', 'NG', 'pre', 4, 'suffix', { FUT: 'word' }, 'Gordon 1957'),
  goh: anc('SOV', 'AN', 'GN', 'pre', 4, 'word', { FUT: 'word' }, 'Braune 2004'),
  chu: anc('SVO', 'AN', 'NG', 'pre', 7, 'none', { COM: 'suffix' }, 'Lunt 2001'),
  hit: anc('SOV', 'AN', 'GN', 'post', 8, 'none', { COM: 'suffix', Q: 'none' }, 'Hoffner & Melchert 2008'),
  sga: anc('VSO', 'NA', 'NG', 'pre', 5, 'word', { ACC: 'suffix', GEN: 'suffix', DAT: 'suffix', LOC: 'word', ABL: 'word' }, 'Thurneysen 1946'),
  ave: anc('SOV', 'AN', 'GN', 'post', 8, 'none', { COM: 'suffix' }, 'Hoffmann & Forssman 2004'),
  xcl: anc('SOV', 'AN', 'GN', 'pre', 6, 'none', {}, 'Thomson 1989'),
});

function main() {
  const wl = readCsv('languages.csv', RAW('wals'));
  const byGlotto = new Map(), byIso = new Map();
  const vals = new Map();
  for (const v of readCsv('values.csv', RAW('wals'))) { if (!vals.has(v.Language_ID)) vals.set(v.Language_ID, {}); vals.get(v.Language_ID)[v.Parameter_ID] = +v.Value; }
  // several WALS entries can share a code (a language and its dialects): keep the best documented
  const n = id => Object.keys(vals.get(id) || {}).length;
  const keep = (map, k, id) => { if (!map.has(k) || n(id) > n(map.get(k))) map.set(k, id); };
  for (const l of wl) { if (l.Glottocode) keep(byGlotto, l.Glottocode, l.ID); for (const i of (l.ISO_codes || l.ISO639P3code || '').split(/\s+/).filter(Boolean)) keep(byIso, i, l.ID); }

  // Panini id -> [glottocode, iso]
  const ours = [];
  for (const l of readCsv('languages.csv', RAW('northeuralex'))) ours.push([l.ID, l.Glottocode, l.ISO639P3code || l.ID]);
  const ie = new Map(readCsv('languages.csv', RAW('iecor')).map(l => [l.ID, l]));
  for (const [iid, [id]] of Object.entries(IECOR)) { const l = ie.get(iid); if (l) ours.push([id, l.Glottocode, l.ISO639P3code]); }
  const st = new Map(readCsv('languages.csv', RAW('sagartst')).map(l => [l.ID, l]));
  for (const [sid, [id]] of Object.entries(SAGART)) { const l = st.get(sid); if (l) ours.push([id, l.Glottocode, l.ISO639P3code]); }

  const out = {};
  let hits = 0;
  for (const [id, glotto, iso] of ours) {
    const w = byGlotto.get(glotto) || byIso.get(iso) || byIso.get(id);
    const v = w && vals.get(w);
    if (!v) continue;
    const g = fromWals(v); g.src = `WALS: ${wl.find(x => x.ID === w).Name}`;
    out[id] = g; hits++;
  }
  // known corrections where WALS's coarse codes mislead
  const fix = { eng: { FUT: 'word' }, arb: { DEF: 'prefix' }, heb: { DEF: 'prefix' } };
  for (const [id, m] of Object.entries(fix)) if (out[id]) Object.assign(out[id].m, m);
  Object.assign(out, HAND);
  // word order: the treebanks and DiACL where WALS is silent, then the closest relatives (tools/clause-data.js)
  const wOf = new Map(ours.map(([id, glotto, iso]) => [id, vals.get(byGlotto.get(glotto) || byIso.get(iso) || byIso.get(id))])), Gf = require('../src/grammardraw.js'), I = Gf.index();
  const coded = (id, k) => { const f = Gf.START.langs[id]; if (!f || f[0] === '~') return null; const v = x => { const c = f[I.at.get(x)]; return c === '.' ? null : I.states[I.at.get(x)][+c]; }, on = x => v(x) === '1';
    if (k === 'order') { const o = ['GB133C', 'GB132', 'GB131'].filter(on); return o.length === 1 ? { GB133C: 'SOV', GB132: 'SVO', GB131: 'VSO' }[o[0]] : null; }
    if (k === 'adp') return on('GB074c') !== on('GB075c') ? on('GB075c') ? 'post' : 'pre' : null;
    return { gen: { 1: 'GN', 2: 'NG' }[v('GB065e')], num: { 1: 'NumN', 2: 'NNum' }[v('GB024e')], adj: null }[k] || null; };
  const log = require('./clause-data.js')(out, HAND, id => wOf.get(id), coded);
  console.log(log.join('\n')); console.log(Object.entries(out).filter(([, g]) => g.guess).map(([id, g]) => `${id} from relatives: ${g.guess.join(' ')}`).join('\n'));
  fs.writeFileSync(path.join(ROOT, 'src', 'grammardata.js'), `// Panini — generated by tools/import-wals.js from WALS (Dryer & Haspelmath 2013, CC-BY 4.0), Universal Dependencies treebanks, DiACL (CC BY 4.0) and a few hand-made sketches. Bulgarian and Estonian clause order is counted in treebanks under CC BY-NC-SA (no commercial use). Do not edit by hand.
const GRAMMARS = ${JSON.stringify(out)};
if (typeof module !== 'undefined') module.exports = { GRAMMARS }; else window.PaniniGrammarData = { GRAMMARS };
`);
  console.log(`WALS grammars for ${hits} of ${ours.length} languages, plus ${Object.keys(HAND).length} hand-made`);
}

function fromWals(v) {
  const g = { m: {} };
  const affixSide = ({ 5: 'prefix', 6: 'prefix', 4: null })[v['26A']] || 'suffix'; // WALS 26A: prefixing or suffixing
  const set = (k, val) => { if (val != null) g[k] = val; };
  set('order', ({ 1: 'SOV', 2: 'SVO', 3: 'VSO', 4: 'VOS', 5: 'OVS', 6: 'OSV' })[v['81A']]);
  set('order2', ({ 1: ['SOV', 'SVO'], 2: ['VSO', 'VOS'], 3: ['SVO', 'VSO'], 4: ['SVO', 'VOS'], 5: ['SOV', 'OVS'] })[v['81B']]); // no dominant order: these two
  if (v['102A'] === 1 || v['102A'] === 2) g.subjOnly = 1; // the verb marks no object
  set('adj', ({ 1: 'AN', 2: 'NA' })[v['87A']]);
  set('adp', ({ 1: 'post', 2: 'pre' })[v['85A']]);
  set('gen', ({ 1: 'GN', 2: 'NG' })[v['86A']]);
  set('num', ({ 1: 'NumN', 2: 'NNum' })[v['89A']]);
  set('wh', ({ 1: 'front', 2: 'insitu' })[v['93A']]);
  const m = (k, val) => { if (val != null) g.m[k] = val; };
  m('PL', ({ 1: 'prefix', 2: 'suffix', 3: 'suffix', 4: 'none', 5: 'prefix', 6: 'suffix', 7: 'word', 8: 'word', 9: 'none' })[v['33A']]);
  m('DEF', ({ 1: 'word', 2: 'word', 3: affixSide, 4: 'none', 5: 'none' })[v['37A']]);
  if (v['37A'] === 2) g.defDem = true;
  m('INDEF', ({ 1: 'word', 2: 'word', 3: affixSide, 4: 'none', 5: 'none' })[v['38A']]);
  if (v['38A'] === 2) g.indefOne = true;
  const ta = ({ 1: 'prefix', 2: 'suffix', 3: 'none', 4: 'suffix', 5: 'none' })[v['69A']];
  m('PAST', ta);
  // a future affix mostly in strongly affixing languages; otherwise a separate word ("will")
  // (WALS 67A: whether the future is an ending; without it, by how strongly the language uses endings)
  if (ta) m('FUT', (ta === 'prefix' || ta === 'suffix') && (v['67A'] ? v['67A'] === 1 : [2, 5, 6].includes(v['26A'])) ? ta : 'word');
  const neg = ({ 1: 'word', 2: 'word', 3: 'prefix', 4: 'suffix' })[v['143A']] || ({ 1: 'suffix', 2: 'word', 3: 'word', 4: 'word', 5: 'word', 6: 'word' })[v['112A']];
  m('NEG', neg);
  const q = v['116A'];
  m('Q', q === 1 || q === 2 || q === 3 ? 'word' : q ? 'none' : null);
  // cases: WALS gives how many and where; the commonest ones get affixes first
  const nCase = ({ 1: 0, 2: 2, 3: 3, 4: 4, 5: 5, 6: 6, 7: 8, 8: 10, 9: 0 })[v['49A']];
  const where = ({ 1: 'suffix', 2: 'prefix', 6: 'word', 7: 'word', 9: null })[v['51A']];
  if (nCase != null) {
    const aff = where === 'suffix' || where === 'prefix' ? where : null;
    const order = ['ACC', 'GEN', 'DAT', 'LOC', 'ABL', 'COM'];
    order.forEach((k, i) => { const need = [2, 3, 4, 6, 6, 8][i]; m(k, aff && nCase >= need ? aff : (k === 'ACC' ? (where === 'word' ? 'word' : 'none') : 'word')); });
  }
  return g;
}

main();
