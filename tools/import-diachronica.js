// Count attested sound changes in Index Diachronica (v10.2, compiled by "Pogostick Man" and
// contributors; CC BY-NC-SA 3.0) by Panini change type, overall and per language family, and
// count which change types follow which within one language's history.
//
// Reads raw/diachronica/index-diachronica.tex (https://chridd.nfshost.com/diachronica/) and
// writes src/changedata.js with the counts only (no rules are copied). The classification is
// automatic and coarse: each rule's input and output sounds are decoded from TIPA, read into
// features with Panini's own parser, and compared, with the environment deciding between
// close types (intervocalic voicing versus voicing elsewhere ...). Rules it cannot read are
// counted as unclassified and reported.
// Usage: node tools/import-diachronica.js

const fs = require('fs');
const path = require('path');
const Ph = require('../src/phonology.js');
const { CATALOG } = require('../src/changes.js');

const ROOT = path.join(__dirname, '..');
const TEX = fs.readFileSync(path.join(ROOT, 'raw', 'diachronica', 'index-diachronica.tex'), 'utf8');

// ---------- TIPA (the ASCII encoding used inside \ipa{...}) ----------
const TIPA1 = { '@': 'ə', 0: 'ʉ', 1: 'ɨ', 2: 'ʌ', 3: 'ɜ', 4: 'ɥ', 5: 'ɐ', 6: 'ɐ', 7: 'ɤ', 8: 'ɵ', 9: 'ɘ', A: 'ɑ', B: 'β', C: 'ç', D: 'ð', E: 'ɛ', F: 'ɸ', G: 'ɣ', H: 'ɦ', I: 'ɪ', J: 'ʝ', K: 'ʁ', L: 'ʎ', M: 'ɱ', N: 'ŋ', O: 'ɔ', P: 'ʔ', Q: 'ʕ', R: 'ʀ', S: 'ʃ', T: 'θ', U: 'ʊ', V: 'ʋ', W: 'ʍ', X: 'χ', Y: 'ʏ', Z: 'ʒ', ':': 'ː' };
const MACROS = { textbeltl: 'ɬ', textltailn: 'ɲ', textctz: 'ʑ', textctc: 'ɕ', textbardotlessj: 'ɟ', textturnmrleg: 'ɰ', textlyoghlig: 'ɮ', ae: 'æ', o: 'ø', oe: 'œ', OE: 'ɶ', textcrh: 'ħ', textturnw: 'ʍ', textctn: 'ɲ', textturna: 'ɐ', textrhoticity: '', textsubarch: '', textsubring: '', textsubsquare: '', textsuperimposetilde: '', textsoftsign: 'ʲ', texthardsign: '', textdoublebarpipe: 'ǂ', i: 'i', j: 'j', l: 'ɬ', L: 'ʟ', AA: 'ɒ', aa: 'ɒ', textesh: 'ʃ', textyogh: 'ʒ', textipa: '' };
function decodeIpa(src) {
  let s = src.replace(/\\super\s*(\w)/g, (m, c) => ({ j: 'ʲ', w: 'ʷ', h: 'ʰ', H: 'ʱ' }[c] || ''));
  s = s.replace(/\\:(\w)/g, (m, c) => ({ t: 'ʈ', d: 'ɖ', n: 'ɳ', l: 'ɭ', s: 'ʂ', z: 'ʐ', r: 'ɽ', R: 'ɻ', g: 'ɠ', G: 'ʛ' }[c] || c));
  s = s.replace(/\\;(\w)/g, (m, c) => ({ R: 'ʀ', G: 'ɢ', N: 'ɴ', B: 'ʙ', H: 'ʜ', L: 'ʟ' }[c] || c));
  s = s.replace(/\\([a-zA-Z]+)\s?/g, (m, n) => MACROS[n] != null ? MACROS[n] : '');
  s = s.replace(/\\./g, '').replace(/[{}*]/g, '');
  return [...s].map(ch => TIPA1[ch] != null ? TIPA1[ch] : ch).join('');
}

// ---------- reading one side of a rule into a list of sound descriptions ----------
// A sound is { ipa, seg } (a parsed segment), a class { cls: 'V' | 'C' | ... }, or null for ∅.
const CLASS = {
  V: { t: 'V' }, E: { t: 'V', b: 'f' }, B: { t: 'V', b: 'b' }, M: { t: 'V', diph: true },
  C: { t: 'C' }, O: { t: 'C', obs: true }, S: { t: 'C', manner: 'stop' }, T: { t: 'C', manner: 'stop', voice: false }, D: { t: 'C', manner: 'stop', voice: true },
  F: { t: 'C', manner: 'fric' }, A: { t: 'C', manner: 'affr' }, N: { t: 'C', manner: 'nasal' }, L: { t: 'C', liquid: true }, R: { t: 'C', son: true },
  W: { t: 'C', manner: 'approx' }, J: { t: 'C', manner: 'approx' }, H: { t: 'C', place: 'glot' }, K: { t: 'C', place: 'vel' }, P: { t: 'C', place: 'lab' }, Q: { t: 'C', place: 'uvu' }, Z: { t: 'C' },
};
function side(text) {
  // keep \ipa{...} groups and bare class letters; split into space-separated items
  const items = [];
  const re = /\\ipa\{((?:[^{}]|\{[^{}]*\})*)\}|\\O\b|\\\{([^}]*)\\\}|([A-Z])(\[[^\]]*\])?|(\S)/g;
  let m;
  while ((m = re.exec(text))) {
    if (m[0] === '\\O') items.push(null);
    else if (m[1] != null) for (const w of decodeIpa(m[1]).split(/\s+/).filter(Boolean)) items.push(sound(w.split(',')[0]));
    else if (m[2] != null) { const first = m[2].split(',')[0]; const ipa = first.replace(/\\ipa\{([^}]*)\}/g, (x, y) => decodeIpa(y)); items.push(CLASS[ipa] ? { cls: ipa } : sound(ipa)); }
    else if (m[3]) items.push({ cls: m[3], feat: m[4] || '' });
  }
  return items;
}
function sound(w) {
  w = w.replace(/[()'ʼ"%$#_]/g, '');
  if (!w) return null;
  const r = Ph.parse(w);
  if (!r.segs.length) return { junk: w };
  return { ipa: w, segs: r.segs, seg: r.segs[0] };
}

// ---------- classification ----------
const isV = x => x && (x.seg ? x.seg.t === 'V' : x.cls && CLASS[x.cls] && CLASS[x.cls].t === 'V');
const isC = x => x && (x.seg ? x.seg.t === 'C' : x.cls && CLASS[x.cls] && CLASS[x.cls].t === 'C');
const F = x => x && (x.seg || (x.cls && CLASS[x.cls]) || {});
function classify(a, b, env) {
  const fin = /_\s*\\?#/.test(env), ini = /\\?#\s*_/.test(env), vv = /V\s*_\s*V|V_V/.test(env);
  const frontEnv = /_\s*(\\ipa\{[^}]*[ieɛjI]|E|\\ipa\{j)/.test(env) || /\[\+front\]|front vowel/.test(env);
  const multiA = a && a.segs && a.segs.length > 1, multiB = b && b.segs && b.segs.length > 1;
  if (a == null && b == null) return null;
  if (a && b && a.cls && b.cls) return null; // C > C [+feature]: too abstract to sort
  if (a && b && a.ipa && a.ipa === b.ipa) return null; // a split or a non-change
  if (b == null) { // loss
    if (!a) return null;
    const fa = F(a);
    if (fa.place === 'glot' || (a.seg && ['h', 'ʔ', 'ɦ'].includes(a.ipa))) return 'h-loss';
    if (isV(a)) return fin ? 'apocope' : 'syncope';
    if (a.ipa && /ː$/.test(a.ipa)) return 'degemination';
    if (isC(a)) return fin ? 'final-consonant-loss' : /C\s*_|_\s*C/.test(env) ? 'cluster-reduction' : vv || /V\S*_\S*V|V_/.test(env) ? 'intervocalic-loss' : ini ? 'initial-loss' : 'consonant-loss';
    return null;
  }
  if (a == null) { // insertion
    if (ini) return 'prothesis';
    if (fin && isV(b)) return 'final-vowel';
    if (isV(b)) return 'final-epenthesis';
    return 'consonant-insertion';
  }
  if (multiA && isV(a) && a.segs.every(s => s.t === 'V' || Ph.isGlide(s)) && isV(b) && !multiB) return 'monophthongization';
  if (multiB && isV(a) && b.segs.some(s => Ph.isGlide(s))) return isV(a) && (b.segs[0].t === 'C') ? 'breaking' : 'breaking';
  if (a.seg && a.seg.syl && multiB) return 'syllabic-resonants';
  const fa = F(a), fb = F(b);
  if (multiA && a.segs.filter(x => x.t === 'C').length >= 2 && !multiB && isC(b)) return 'cluster-reduction';
  if (isC(a) && isC(b)) {
    const liq = x => x.manner === 'lat' || x.manner === 'trill' || x.manner === 'tap';
    if (liq(fa) && liq(fb)) return 'consonant-merger';
    if (fb.place === 'glot' && fa.place !== 'glot') return fa.place === 'vel' && fa.manner === 'stop' ? 'polynesian-shift' : fa.place === 'vel' || fa.place === 'uvu' ? 'x-to-h' : 'debuccalization';
    if (fb.place === 'retro' && (fa.place === 'alv' || fa.place === 'dent')) return 'retroflexion';
    if ((fa.place === 'vel' || fa.place === 'uvu') && (fb.place === 'pal' || fb.place === 'post' || (fb.manner === 'affr' && fb.place !== 'vel'))) return fa.palz ? 'satem' : 'velar-palatalization';
    if ((fa.place === 'alv' || fa.place === 'dent') && (fb.place === 'post' || fb.place === 'pal' || (fb.manner === 'affr' && frontEnv))) return 'coronal-palatalization';
    if (fa.labz && !fb.labz) return 'delabialization';
    if (fa.asp && !fb.asp && fa.manner === fb.manner) return 'deaspiration';
    if (fa.manner === 'fric' && fa.place === 'alv' && (fb.manner === 'trill' || fb.manner === 'tap')) return 'rhotacism';
    if ((fa.manner === 'trill' || fa.manner === 'tap') && fb.manner !== fa.manner && (fb.manner === 'trill' || fb.manner === 'tap' || fb.manner === 'approx' || fb.place === 'uvu')) return 'r-change';
    if (fa.place === 'dent' && fa.manner === 'fric') return 'theta-shift';
    if (fa.manner === 'approx' && fa.place === 'lab' && fb.manner !== 'approx') return 'w-fortition';
    if (fa.manner === 'approx' && fa.place === 'pal' && fb.manner !== 'approx') return 'j-fortition';
    if (fa.place === 'uvu' && fb.place === 'vel') return 'uvular-fronting';
    if (fa.manner === 'lat' && fb.manner === 'approx') return 'l-vocalization';
    if (fa.manner === 'nasal' && fb.manner === 'nasal') return 'nasal-assimilation';
    if (fa.manner === 'affr' && fb.manner === 'fric') return 'deaffrication';
    if (fa.manner === 'stop' && fb.manner === 'affr') return 'affrication';
    if (fa.place === 'lab' && fa.manner === 'stop' && fb.manner === 'fric' && ini) return 'initial-p-weakening';
    if (fa.manner === 'stop' && (fb.manner === 'fric' || fb.manner === 'approx')) return vv ? 'intervocalic-spirantization' : 'spirantization';
    if (fa.manner === 'fric' && fb.manner === 'approx') return vv ? 'intervocalic-spirantization' : 'spirantization';
    if ((fa.manner === 'fric' || fa.manner === 'approx') && (fb.manner === 'stop' || fb.manner === 'affr')) return 'fortition';
    if (fa.palz && !fb.palz && fa.place === fb.place) return 'depalatalization';
    if (fb.manner === 'nasal' && fa.manner !== 'nasal') return 'nasalization';
    if (fa.voice === false && fb.voice === true && fa.manner === fb.manner) return vv ? 'intervocalic-voicing' : 'voicing';
    if (fa.voice === true && fb.voice === false && fa.manner === fb.manner) return fin ? 'final-devoicing' : 'devoicing';
    if (b.prenas || (b.ipa && /^[ᵐⁿᵑ]/.test(b.ipa))) return 'prenasalization';
    if (a.ipa && /ː/.test(a.ipa) && b.ipa && !/ː/.test(b.ipa)) return 'degemination';
    if (fa.manner && fb.manner && fa.manner === fb.manner && fa.place !== fb.place) return 'consonant-merger';
    return 'consonant-other';
  }
  if (isV(a) && isV(b)) {
    if (fa.nas !== true && fb.nas === true) return 'vowel-nasalization';
    if (fa.long && fb.long === false) return 'length-loss';
    if (!fa.long && fb.long) return 'open-syllable-lengthening';
    if (fa.h != null && fb.h != null) {
      if (fb.h < fa.h) { if (fa.long && fb.long && fb.h === 0) return 'long-vowel-shift'; return fin ? 'final-raising' : 'raising'; }
      if (fb.h > fa.h) return /_\S*[aɑA]|\[\+low\]/.test(env) ? 'height-harmony' : fa.h === 0 ? 'high-lowering' : 'lowering';
    }
    if (fa.b && fb.b && fa.b !== fb.b) { if (fb.b === 'f') return /[ij]/.test(env) ? 'umlaut' : fa.r && fa.h === 0 ? 'u-fronting' : 'fronting'; return 'backing'; }
    if (fa.r && !fb.r && fa.b === 'f') return 'unrounding';
    if (fb.h === 1 && fb.b === 'c') return 'reduction';
    return 'vowel-merger';
  }
  if (isV(a) && isC(b) && Ph.isGlide(b.seg || {})) return 'hiatus-glide';
  if (isC(a) && isV(b)) return a.seg && a.seg.syl ? 'syllabic-resonants' : fa.manner === 'lat' ? 'l-vocalization' : 'vocalization';
  return null;
}

// one sound moving one feature step, which the catalog's sound-shift covers (added 2026-11-30)
const SHIFT = new Set(['consonant-other', 'voicing', 'fronting', 'depalatalization', 'affrication']);

// ---------- walk the document ----------
const lines = TEX.split('\n');
let family = null, history = null;
const BASE = {}, FAM = {}, NEXT = {}, HIST = {};
const tally = (o, k, n = 1) => { o[k] = (o[k] || 0) + n; };
let total = 0, unclassified = 0;
const histories = new Map();
for (const raw of lines) {
  const sec = raw.replace(/\\'\{\\i\}/g, 'í').match(/^\\section\{([^}]*)\}/);
  if (sec) { family = sec[1]; history = null; continue; }
  const sub = raw.match(/^\\(sub)+section\{([^}]*)\}/);
  if (sub) { history = family + ' / ' + sub[2]; histories.set(history, []); continue; }
  if (!raw.includes('\\change') || !family || /Vowel Shifts|Most-Wanted|Key to/.test(family)) continue;
  const line = raw.replace(/\\\\\s*$/, '');
  const [lhsRhs, ...envParts] = line.split(/\s\/\s/);
  const env = envParts.join(' / ');
  const steps = lhsRhs.split(/\\change\\?\s*/);
  if (steps.length < 2) continue;
  const types = new Set();
  for (let i = 0; i + 1 < steps.length; i++) {
    const A = side(steps[i]), B = side(steps[i + 1]);
    const n = Math.max(A.length, B.length);
    for (let j = 0; j < n; j++) {
      if (A.length !== B.length && A.length !== 1 && B.length !== 1) break; // can't pair the sounds up
      const a = A.length === n ? A[j] : A[0], b = B.length === n ? B[j] : B[0];
      if ((a && a.junk) || (b && b.junk)) continue;
      const t0 = classify(a === undefined ? null : a, b === undefined ? null : b, env);
      const t = SHIFT.has(t0) ? 'sound-shift' : t0;
      if (process.env.DEBUG && t === process.env.DEBUG && Math.random() < 0.02) console.log('  ', a && (a.ipa || a.cls), '>', b && (b.ipa || b.cls), '/', env.slice(0, 40));
      if (t) types.add(t);
    }
  }
  total++;
  if (!types.size) { unclassified++; continue; }
  for (const t of types) { tally(BASE, t); FAM[family] = FAM[family] || { n: 0 }; tally(FAM[family], t); }
  FAM[family].n++;
  if (history) histories.get(history).push([...types]);
  if (history) { HIST[history] = HIST[history] || { family, n: 0 }; HIST[history].n++; for (const t of types) tally(HIST[history], t); }
}
// which type tends to come within the next three rules of another, in one language's history
for (const seq of histories.values()) {
  for (let i = 0; i < seq.length; i++) for (let k = i + 1; k <= i + 3 && k < seq.length; k++)
    for (const a of seq[i]) for (const b of seq[k]) { NEXT[a] = NEXT[a] || {}; tally(NEXT[a], b); }
}
const ids = new Set(CATALOG.map(c => c.id));
const covered = Object.entries(BASE).filter(([k]) => ids.has(k)).reduce((s, [, v]) => s + v, 0);
// keep only what the engine can use: catalog types, and pairs seen at least 3 times
const keep = o => Object.fromEntries(Object.entries(o).filter(([k]) => ids.has(k) || k === 'n'));
for (const f of Object.keys(FAM)) FAM[f] = keep(FAM[f]);
for (const a of Object.keys(NEXT)) { if (!ids.has(a)) { delete NEXT[a]; continue; } NEXT[a] = Object.fromEntries(Object.entries(NEXT[a]).filter(([b, c]) => ids.has(b) && c >= 3)); }
// ---------- a profile for each starting language: its own history if Index Diachronica has one,
// otherwise the histories of its closest relatives (same branch), otherwise none (the family's profile applies)
const D = require('../src/data.js');
const target = h => h.split(' / ').pop().replace(/^.* to /, '').replace(/\\.*$/, '').trim();
const histList = Object.entries(HIST).map(([h, c]) => ({ h, t: target(h), c }));
const BRANCH = {
  Germanic: ['Common Germanic', 'West Germanic', 'Proto-Norse', 'Gothic'], 'Balto-Slavic': ['Proto-Slavic', 'Polish', 'Old Russian'], Slavic: ['Proto-Slavic', 'Polish', 'Old Russian'],
  Italic: ['Proto-Italic', 'Proto-Latino-Falsican'], Romance: ['Proto-Italic', 'Proto-Latino-Falsican'], Celtic: ['Proto-Celtic', 'Old Irish', 'Middle Welsh'], 'Indo-Aryan': ['Proto-Indo-Aryan', 'Proto-Indo-Iranian'],
  Iranian: ['Avestan', 'Proto-Indo-Iranian'], Armenic: ['Armenian'], Armenian: ['Armenian'], 'Graeco-Phrygian': ['Greek'], Hellenic: ['Greek'], Albanian: ['Albanian'], Anatolian: ['Hittite', 'Common Anatolian', 'Luwian'],
  Tocharian: ['Tocharian'], Finnic: ['Pre-Finnic', 'Proto-Finnic', 'Livonian'], 'West Oghuz': ['Proto-Turkic'], Kipchak: ['Proto-Turkic', 'Proto-Kypchak'], Uzbek: ['Proto-Turkic'], 'North Siberian Turkic': ['Sakha', 'Proto-Turkic'],
  Bolgar: ['Proto-Turkic'], 'Eastern Mongolic': ['Proto-Mongolic'], 'Northern Tungusic': ['Proto-Tungusic'], 'Manchu-Jurchen': ['Proto-Tungusic'], 'Central Tungusic': ['Proto-Tungusic'], Korean: ['Proto-Korean'], Japanesic: ['Modern Japanese', 'Proto-Japonic'],
  'South Dravidian': ['Proto-Dravidian', 'Colloquial Tamil'], Sinitic: ['Middle Chinese', 'Old Mandarin'], Daghestanian: ['Avar', 'Lak', 'Dargi', 'Lezghi', 'Tsez', 'Proto-Lezgic', 'Proto-Avar-Andic'], Nakh: ['Nakh'],
  Circassian: ['Adyghe', 'Kabardian', 'Proto-Circassian'], 'Abkhaz-Abaza': ['Abkhaz', 'Abzhywa', 'Abaza', 'Proto-Abazgi'], 'Georgian-Zan': ['Georgian', 'Zan'], Basque: ['Basque', 'Aquitanian'], Eskimo: ['Proto-Eskimo', 'Yup\'ik'], Aleut: ['Proto-Aleut'],
  Austronesian: ['Proto-Malayo-Polynesian', 'Proto-Oceanic'], Burmish: ['Lahu'],
};
const word = (t, k) => new RegExp('(^|[ -])' + k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[ -])', 'i').test(t);
const LANGS = {};
for (const m of D.LANGUAGES) {
  const nm = m.name.replace(/\s*\(.*\)$/, '');
  let hits = histList.filter(x => word(x.t, nm) && !/^(Old|Proto|Middle) /.test(x.t) === !/^(Old|Proto|Middle) /.test(nm));
  let label = nm;
  if (hits.reduce((n, x) => n + x.c.n, 0) < 20) { if (hits.length) label = nm + ' and relatives'; const keys = BRANCH[m.sub] || BRANCH[(m.sub || '').split(',')[0]] || BRANCH[m.family] || []; const more = histList.filter(x => !hits.includes(x) && keys.some(k => word(x.t, k) || x.t === k)); if (!hits.length) label = (m.sub || m.family || '').split(',')[0]; hits = hits.concat(more); }
  if (!hits.length) continue;
  const counts = { n: 0 }; let fam = null;
  for (const x of hits) { for (const [k, v] of Object.entries(x.c)) if (k !== 'family') counts[k] = (counts[k] || 0) + v; fam = fam || x.c.family; }
  if (counts.n < 20) continue;
  LANGS[m.id] = { label, family: fam, ...keep(counts) };
}

const out = { source: 'Index Diachronica v10.2 (CC BY-NC-SA 3.0), classified by tools/import-diachronica.js', rules: total, classified: total - unclassified,
  histories: histories.size, LANGS, BASE: keep(BASE), unmatched: Object.fromEntries(Object.entries(BASE).filter(([k]) => !ids.has(k))), FAMILIES: Object.fromEntries(Object.entries(FAM).filter(([, v]) => v.n >= 40)), NEXT };
fs.writeFileSync(path.join(ROOT, 'src', 'changedata.js'), `// Panini — generated by tools/import-diachronica.js. Do not edit by hand.
// Counts of attested sound changes by Panini change type, derived from Index Diachronica v10.2
// (compiled by Pogostick Man and contributors, https://chridd.nfshost.com/diachronica/),
// licensed CC BY-NC-SA 3.0; these derived counts are shared under the same license.
const CHANGE_DATA = ${JSON.stringify(out)};
if (typeof module !== 'undefined') module.exports = { CHANGE_DATA }; else window.PaniniChangeData = { CHANGE_DATA };
`);
console.log(`${total} rules in ${histories.size} histories; ${total - unclassified} classified (${Math.round(100 * (total - unclassified) / total)}%); ${Math.round(100 * covered / Object.values(BASE).reduce((a, b) => a + b, 0))}% of classifications map to a catalog type`);
console.log('top types:', Object.entries(BASE).sort((a, b) => b[1] - a[1]).slice(0, 40).map(([k, v]) => `${k}${ids.has(k) ? '' : '*'} ${v}`).join(', '));
console.log('languages with their own or a close profile:', Object.keys(LANGS).length, Object.entries(LANGS).slice(0, 60).map(([k, v]) => `${k}:${v.label}`).join(' '));
console.log('families:', Object.entries(out.FAMILIES).map(([k, v]) => `${k} ${v.n}`).join(', '));
