// Grammar change: one coding for every language (docs/MEASURED.md section 23).
//
// The 56 non-alignment columns of the DiACL table (Carling & Cathcart 2021, CC BY 4.0) and the matching Grambank features
// (CC BY 4.0) become one set of features that each say one thing. A value the source leaves open ("both orders",
// or an article whose place Grambank doesn't record) is kept open: a list of the states it could be.
// Exports load() -> { FEATURES, families: [{ id, macro, tree, }] }; run it to print what lines up.
//
// Usage: node tools/grammar-features.js

const fs = require('fs'), path = require('path');
const RAW = (...p) => path.join(__dirname, '..', 'raw', ...p);

function csv(file, sep = ',') {
  const s = fs.readFileSync(file, 'utf8'), rows = []; let r = [], c = '', q = false;
  for (let i = 0; i < s.length; i++) { const ch = s[i];
    if (q) { if (ch === '"') { if (s[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += ch; }
    else if (ch === '"' && c === '') q = true; else if (ch === sep) { r.push(c); c = ''; }
    else if (ch === '\n') { r.push(c.replace(/\r$/, '')); rows.push(r); r = []; c = ''; } else c += ch; }
  if (c || r.length) { r.push(c); rows.push(r); }
  return rows;
}
const table = f => { const [h, ...z] = csv(f); return z.map(r => Object.fromEntries(h.map((k, i) => [k, r[i]]))); };

// id, states, and what each source says. d(k) finds a DiACL value by part of its column name; g(id) is a Grambank value.
// A reader returns a state, a list of possible states, or null (unknown).
const yn = v => v === '1' ? 'yes' : v === '0' ? 'no' : null;
const anyOf = (...v) => v.includes('1') ? 'yes' : v.every(x => x === '0') ? 'no' : null;
const two = (v, a, b) => v === '1' ? a : v === '2' ? b : v === '3' ? [a, b] : null;
const pick = (v, a, b, x, y) => { const p = v.includes(a), q = v.includes(b); return p && q ? [x, y] : p ? x : q ? y : null; };
// assumptions that can be switched for the checks: GRAMMAR_TRY='{"eps":0.02}' node tools/grammar-table.js ...
const TRY = JSON.parse(process.env.GRAMMAR_TRY || '{}');
const FEATURES = [
  { id: 'order', name: 'main clause: verb last, middle or first', states: ['SOV', 'SVO', 'VSO'], // verb-second counts as verb in the middle
    d: d => { const v = d('Main clauses|'); return /SOV\/SVO/.test(v) ? ['SOV', 'SVO'] : /SOV/.test(v) ? 'SOV' : TRY.v2 && /V2/.test(v) ? ['SOV', 'SVO'] : /SVO|V2/.test(v) ? 'SVO' : /VSO/.test(v) ? 'VSO' : null; },
    g: g => { const a = [['GB133', 'SOV'], ['GB132', 'SVO'], ['GB131', 'VSO']].filter(([k]) => g(k) === '1').map(x => x[1]); return a.length ? a : null; } },
  { id: 'adj', name: 'adjective and noun', states: ['AN', 'NA'], d: d => pick(d('Noun-adjective|'), 'Adjective - Noun', 'Noun - Adjective', 'AN', 'NA'), g: g => two(g('GB193'), 'AN', 'NA') },
  { id: 'gen', name: 'possessor and noun', states: ['GN', 'NG'], d: d => pick(d('Noun-Possessor|'), 'Possessor - Noun', 'Noun - Possessor', 'GN', 'NG'), g: g => two(g('GB065'), 'GN', 'NG') },
  { id: 'num', name: 'number and noun', states: ['NumN', 'NNum'], g: g => two(g('GB024'), 'NumN', 'NNum') },
  { id: 'adp', name: 'adpositions', states: ['pre', 'post'], d: d => { const a = d('Adpositions|Prep') === 'Prepositions', b = d('Adpositions|Post') === 'Postpositions'; return a && b ? ['pre', 'post'] : a ? 'pre' : b ? 'post' : null; },
    g: g => { const a = g('GB074') === '1', b = g('GB075') === '1'; return a && b ? ['pre', 'post'] : a ? 'pre' : b ? 'post' : null; } },
  { id: 'wh', name: 'question words first', states: ['no', 'yes'], d: d => ({ 'WH-initial (no inversion)': 'yes', 'No WH-initial (no inversion)': 'no' })[d('WH-initial')] },
  { id: 'def', name: 'definite article', states: ['none', 'word', 'suffix'], // DiACL gives Irish, Breton and others both (their article is a word), and Bulgarian and Albanian neither, only "obligatory on the first member"
    d: d => { const w = d('DEF.ART'), s = d('|N-DEF'), o = d('DEF-FIRST'); return w === 'Definite article' ? 'word' : s === 'Definite suffix on noun' || /^Obligatory/.test(o) ? 'suffix' : w === 'No definite article' ? 'none' : null; },
    g: g => ({ 0: 'none', 1: ['word', 'suffix'] })[g('GB020')] },
  { id: 'indef', name: 'indefinite article', states: ['no', 'yes'], g: g => yn(g('GB021')) },
  { id: 'case', name: 'case on nouns', states: ['none', 'few', 'many'], // many: beyond subject, object, possessor and recipient (place, source, company ...)
    d: d => d('|CASE-N') === 'No case on noun' ? (d('Nominal cases|OBL') === 'Peripheral cases' ? ['none', 'many'] : 'none') : // no case on nouns, yet cases listed: marked on the phrase
       d('Nominal cases|OBL') === 'Peripheral cases' ? 'many' : d('|CASE-N') === 'Case on noun' ? 'few' : null,
    g: g => { const a = g('GB070'), b = g('GB072'); return a === '0' && b === '0' ? 'none' : a === '1' && b === '0' ? 'few' : b === '1' ? ['few', 'many'] : null; } },
  { id: 'prcase', name: 'case on pronouns', states: ['no', 'yes'], d: d => ({ 'Difference A and O (pronouns)': 'yes', 'No difference A and O (pronouns)': 'no' })[d('Pronominal Cases|A≠O')], g: g => yn(g('GB071')) },
  { id: 'plural', name: 'plural of nouns', states: ['none', 'affix', 'word'], g: g => g('GB044') === '1' ? 'affix' : g('GB044') === '0' ? (g('GB318') === '1' ? 'word' : g('GB318') === '0' ? 'none' : ['none', 'word']) : null },
  { id: 'gender', name: 'gender', states: ['none', 'two', 'more'], // more: a neuter beside masculine and feminine, or noun classes
    d: d => { const m = d('Noun class|M/F') === 'Masculine/feminine distinction', n = d('Noun class|NEUTR') === 'Neuter gender', a = d('Noun class|ANIM') === 'Noun class for animates'; return m && n ? 'more' : m || n || a ? 'two' : 'none'; }, // animacy inside a gender isn't a gender of its own
    g: g => { const v = anyOf(g('GB051'), g('GB052'), g('GB053'), g('GB054')); return v === 'yes' ? ['two', 'more'] : v === 'no' ? 'none' : null; } },
  { id: 'past', name: 'past marked on the verb', states: ['no', 'yes'], g: g => yn(g('GB083')) },
  { id: 'future', name: 'future marked on the verb', states: ['no', 'yes'], d: d => ({ 'Synthetic Future': 'yes', 'No synthetic Future': 'no' })[d('FUT.Synth')], g: g => yn(g('GB084')) },
  { id: 'sagr', name: 'verb agrees with subject', states: ['no', 'yes'], d: d => { const v = d('progressive, A|'); return /No A/.test(v) ? 'no' : /Agreement/.test(v) ? 'yes' : null; }, g: g => anyOf(g('GB089'), g('GB090'), g('GB091'), g('GB092')) },
  { id: 'oagr', name: 'verb agrees with object', states: ['no', 'yes'], d: d => { const v = d('progressive, O|'); return /No O/.test(v) ? 'no' : /Agreement/.test(v) ? 'yes' : null; }, g: g => anyOf(g('GB093'), g('GB094')) },
  { id: 'neg', name: 'negation on the verb', states: ['no', 'yes'], g: g => yn(g('GB107')) },
  { id: 'q', name: 'question particle', states: ['no', 'yes'], g: g => anyOf(g('GB262'), g('GB263'), g('GB264')) },
  { id: 'copula', name: 'copula with nouns', states: ['no', 'yes'], g: g => yn(g('GB117')) },
];

// ---------- trees ----------
function newick(s) {
  s = s.replace(/\[[^\]]*\]/g, ''); s = s.slice(s.indexOf('(')).trim().replace(/;$/, '');
  const root = { c: [], t: 0 }, st = [root]; let cur = null, last = '';
  for (const k of s.match(/\(|\)|,|:[^,()]+|'[^']*'|[^,():]+/g)) {
    if (k === '(') { const n = { c: [], t: 0 }; st.at(-1).c.push(n); st.push(n); cur = n; } else if (k === ')') cur = st.pop();
    else if (k[0] === ':') cur.t = +k.slice(1); else if (k !== ',') { const n = k.replace(/'/g, '').trim(); if (last === ')') cur.n = n; else { cur = { c: [], t: 0, n }; st.at(-1).c.push(cur); } }
    last = k;
  }
  return root.c.length === 1 ? root.c[0] : root;
}
// keep the tips in `ok`, join branches that no longer split; times become centuries
function prune(n, ok, unit) {
  if (!n.c.length) return ok.has(n.n) ? { n: n.n, t: n.t * unit, c: [] } : null;
  const c = n.c.map(x => prune(x, ok, unit)).filter(Boolean);
  if (!c.length) return null;
  if (c.length === 1) { c[0].t += n.t * unit; return c[0]; }
  return { n: n.n, t: n.t * unit, c };
}
const tips = n => n.c.length ? n.c.flatMap(tips) : [n.n];
const find = (n, name) => n.n === name && n.c.length ? n : n.c.map(x => find(x, name)).find(Boolean);

// dated trees outside Indo-European (phlorest, CC BY 4.0), and how many centuries one unit is
const TREES = { Austronesian: ['gray_et_al2009', 10], Bantu: ['grollemund_et_al2015', 0.01], 'Pama-Nyungan': ['bouckaert_et_al2018', 0.01], 'Sino-Tibetan': ['zhang_et_al2019', 0.01],
  'Uto-Aztecan': ['greenhill_et_al2023', 0.01], Dravidian: ['kolipakam_et_al2018', 0.01], Turkic: ['hruschka_et_al2015', 0.01], Uralic: ['honkola_et_al2013', 1], Semitic: ['kitchen_et_al2009', 0.01] };
// Indo-European branches: the node each hangs from in DiACL's trees
const IE = { Romance: 'Latin_advent', Celtic: 'Proto-Celtic', Germanic: 'Proto-Germanic', 'Balto-Slavic': 'Proto-Balto-Slavic', Iranian: 'Proto-Iranian', 'Indo-Aryan': null };
const ISO = { English: 'eng', French: 'fra', German: 'deu', Dutch: 'nld', Danish: 'dan', Swedish: 'swe', Icelandic: 'isl', Faroese: 'fao', Spanish: 'spa', Italian: 'ita', Portuguese: 'por', Catalan: 'cat', Romanian: 'ron', Irish: 'gle', Scottish_Gaelic: 'gla', Manx: 'glv',
  Welsh: 'cym', Breton: 'bre', Cornish: 'cor', Russian: 'rus', Polish: 'pol', Czech: 'ces', Bulgarian: 'bul', Ukrainian: 'ukr', Slovene: 'slv', Lithuanian: 'lit', Latvian: 'lav', Modern_Greek: 'ell', Hindi: 'hin', Urdu: 'urd', Bengali: 'ben', Marathi: 'mar', Punjabi: 'pan', Gujarati: 'guj',
  Sindhi: 'snd', Sinhalese: 'sin', Maldivian: 'div', Oriya: 'ory', Assamese: 'asm', Nepali: 'npi', Maithili: 'mai', Konkani: 'gom', Khowar: 'khw', Kashmiri: 'kas', Persian: 'pes', Pashto: 'pbu', Tajik: 'tgk', Wakhi: 'wbl', Shughni: 'sgh', Baluchi: 'bcc', Kurdish_Kurmanji: 'kmr', Kurdish_Sorani: 'ckb',
  Ossetian_Iron: 'oss', Modern_Armenian: 'hye', Albanian_Tosk: 'als', Yiddish: 'ydd', Frisian: 'fry', Upper_Sorbian: 'hsb', Sardinian: 'sro', Friulian: 'fur', Romansh: 'roh', Kati: 'bsh', Prasun: 'prn', Ashkun: 'ask' };
// spelled differently in Grambank
const NAMES = { Modern_Greek: 'Modern Greek', Norwegian_Bokmål: 'Norwegian', Modern_Armenian: 'Eastern Armenian', Albanian_Tosk: 'Northern Tosk Albanian', Persian: 'Western Farsi', Frisian: 'Western Frisian', Slovene: 'Slovenian', Punjabi: 'Eastern Panjabi', Oriya: 'Odia', Pashto: 'Southern Pashto', Ossetian_Iron: 'Iron Ossetian', Provençal: 'Occitan', Sardinian: 'Campidanese Sardinian', Kurdish_Sorani: 'Central Kurdish' };
const OLD = { Latin: 'Latin', Old_English: 'Old English', Classical_Greek: 'Ancient Greek' };

// Published columns used exactly as they come, with no merging of ours: GRAMMAR_TRY='{"src":"gbi"}' takes the curated
// Grambank features of Graff et al. 2025 (CC BY 4.0; '?' and 'NA' are unknown), '{"src":"diacl"}' each DiACL column by itself
// (its authors' method), leaving out only those with more than three states, which the flavour grid can't hold.
let GBI = null, RAWCOL = null;
if (TRY.src === 'gbi') { const [h, ...z] = csv(RAW('gbi', 'repo', 'curated_data', 'GBI', 'statisticalGBI', 'statisticalGBI.csv')), g = h.indexOf('glottocode'); GBI = new Map(z.map(r => [r[g], r]));
  FEATURES.length = 0; h.forEach((id, i) => { if (!/^GB/.test(id)) return; const st = [...new Set(z.map(r => r[i]))].filter(v => v && v !== '?' && v !== 'NA').sort(); if (st.length > 1 && st.length < 4) FEATURES.push({ id, name: id, states: st, col: i }); }); }
if (TRY.src === 'diacl') { const [h, ...z] = csv(RAW('diacl-ie', 'diacl_qualitative_wide.tsv'), '\t'); RAWCOL = 1;
  FEATURES.length = 0; h.forEach((id, i) => { if (!i) return; const st = [...new Set(z.map(r => r[i]))].filter(v => v && v !== 'NA').sort(); if (st.length > 1 && st.length < 4) FEATURES.push({ id: 'D' + i, name: id, states: st, col: i }); }); }

let memo = null;
function load(treeNo = 0) {
  if (!memo) {
    const GL = table(RAW('grambank', 'languages.csv')), gb = new Map(), want = new Set(FEATURES.flatMap(f => f.g ? f.g.toString().match(/GB\d+/g) : []));
    for (const l of fs.readFileSync(RAW('grambank', 'values.csv'), 'utf8').split('\n')) { const m = /^(GB\d+)-([^,]+),\2,\1,([^,]*),/.exec(l); if (m && (GBI ? m[1] === 'GB028' || m[1] === 'GB131' || m[1] === 'GB193' : want.has(m[1]))) { if (!gb.has(m[2])) gb.set(m[2], {}); gb.get(m[2])[m[1]] = m[3]; } }
    const [H, ...rows] = csv(RAW('diacl-ie', 'diacl_qualitative_wide.tsv'), '\t');
    memo = { GL, gb, H, D: new Map(rows.map(r => [r[0], r])), IEt: fs.readFileSync(RAW('diacl-ie', 'IE.newick'), 'utf8').split('\n').filter(Boolean), other: null };
  }
  const { GL, gb, H, D, IEt } = memo;
  const asList = v => v == null ? null : Array.isArray(v) ? v : [v];
  const code = GBI && new Map(GL.map(l => [l.ID, l.Glottocode])), cell = (row, f) => row && f.states.includes(row[f.col]) ? [row[f.col]] : null;
  const readG = id => { if (GBI) { const row = GBI.get(code.get(id)); return Object.fromEntries(FEATURES.map(f => [f.id, cell(row, f)])); } if (RAWCOL) return Object.fromEntries(FEATURES.map(f => [f.id, null])); const v = gb.get(id); return Object.fromEntries(FEATURES.map(f => [f.id, v && f.g ? asList(f.g(k => v[k])) : null])); };
  const readD = l => { if (GBI) return {}; if (RAWCOL) return Object.fromEntries(FEATURES.map(f => [f.id, cell(D.get(l), f)])); const r = D.get(l), d = k => { const i = H.findIndex(h => h.includes(k)); if (i < 0) throw Error('no column ' + k); return r[i]; }; return Object.fromEntries(FEATURES.map(f => [f.id, f.d ? asList(f.d(d)) : null])); };
  if (!memo.other) {
    const has = new Map(GL.filter(l => gb.has(l.ID)).map(l => [l.Glottocode, l.ID])); memo.other = [];
    for (const [id, [dir, unit]] of Object.entries(TREES)) {
      const L = table(RAW('phlorest', dir, 'cldf', 'languages.csv')), tr = newick(fs.readFileSync(RAW('phlorest', dir, 'cldf', 'summary.trees'), 'utf8').split('\n').find(l => /^\s*tree /i.test(l))), names = new Set(tips(tr)), seen = new Set(), ok = new Map();
      // dialects that share one Grambank description count once
      for (const l of L) { const n = names.has(l.ID) ? l.ID : names.has(l.Name) ? l.Name : null, g = has.get(l.Glottocode); if (n && g && !seen.has(g)) { seen.add(g); ok.set(n, g); } }
      memo.other.push({ id, macro: id, tree: prune(tr, ok, unit), data: Object.fromEntries([...ok].map(([n, g]) => [n, readG(g)])), all: names.size });
    }
    const iso = new Map(GL.filter(l => l.ISO639P3code).map(l => [l.ISO639P3code, l.ID])), byName = new Map(GL.map(l => [l.Name, l.ID])); memo.ie = {};
    for (const l of D.keys()) { const a = readD(l), g = iso.get(ISO[l]) || byName.get(NAMES[l] || l.replace(/_/g, ' ')) || OLD[l] && (GL.find(x => x.Name.startsWith(OLD[l])) || {}).ID, b = g && gb.has(g) ? readG(g) : {}; memo.ie[l] = Object.fromEntries(FEATURES.map(f => [f.id, a[f.id] || b[f.id] || null])); }
  }
  const T = newick(IEt[treeNo]), ok = new Set(tips(T).filter(n => memo.ie[n]));
  return { FEATURES, stages: memo.ie, ieTree: prune(T, ok, 0.01), families: memo.other };
}
// The units that count as witnesses: nine families, six branches of Indo-European, and the rest of Indo-European.
function units(treeNo = 0) {
  const o = load(treeNo), T = o.ieTree, used = new Set(), out = o.families.map(f => ({ ...f }));
  for (const [id, node] of Object.entries(IE)) {
    const n = node ? find(T, node) : find(T, 'Proto-Indo-Iranian').c.find(x => tips(x).includes('Hindi')); if (!n) throw Error('no node for ' + id);
    const t = tips(n); t.forEach(x => used.add(x)); out.push({ id, macro: 'Indo-European', tree: n, data: Object.fromEntries(t.map(x => [x, o.stages[x]])) });
  }
  const rest = tips(T).filter(x => !used.has(x)); out.push({ id: 'other Indo-European', macro: 'Indo-European', tree: prune(T, new Set(rest), 1), data: Object.fromEntries(rest.map(x => [x, o.stages[x]])) });
  // checks: leave families out, or use only values the source states outright
  if (TRY.closed) for (const u of out) u.data = Object.fromEntries(Object.entries(u.data).map(([n, d]) => [n, Object.fromEntries(Object.entries(d).map(([k, v]) => [k, v && v.length === 1 ? v : null]))]));
  if (GBI || RAWCOL) for (const u of out) if (u.tree) { const ok = new Set(tips(u.tree).filter(n => u.data[n] && FEATURES.some(f => u.data[n][f.id]))); u.tree = prune(u.tree, ok, 1); }
  return out.filter(u => u.tree).filter(u => !(TRY.drop || []).includes(u.id) && !(TRY.macro === 'IE' && u.macro !== 'Indo-European') && !(TRY.macro === 'other' && u.macro === 'Indo-European'));
}
module.exports = { TRY, load, units, FEATURES, tips, find, prune, newick, csv, RAW };

if (require.main === module) {
  const { families, ieTree, stages } = load(); const names = n => n.c.length ? [n.n, ...n.c.flatMap(names)] : [];
  console.log('Indo-European nodes:', names(ieTree).filter(x => x && !/advent/.test(x)).join(' '));
  for (const f of families) { const depth = n => n.t + (n.c.length ? Math.max(...n.c.map(depth)) : 0); console.log(f.id.padEnd(14), String(tips(f.tree).length).padStart(4), 'languages of', f.all, 'in the tree; depth', Math.round(depth(f.tree)), 'centuries'); }
  const all = [...families.map(f => [f.id, Object.values(f.data)]), ['Indo-European', tips(ieTree).map(t => stages[t])]];
  for (const F of FEATURES) console.log(F.id.padEnd(8) + all.map(([n, v]) => { const k = v.filter(x => x[F.id]); return `${n.slice(0, 6)} ${k.length}:` + F.states.map(s => k.filter(x => x[F.id].length === 1 && x[F.id][0] === s).length).join('/'); }).join('  '));
}
