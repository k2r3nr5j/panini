// Panini — phonology: feature-based segments, IPA parsing and rendering.
// Every word is an array of segment objects. Sound changes edit features, then the
// segment is re-rendered to IPA, so a change written once applies to every sound it fits.

const P = {};

P.PLACES = ['lab', 'labdent', 'dent', 'alv', 'post', 'retro', 'pal', 'vel', 'uvu', 'phar', 'glot'];
P.PLACE_NAMES = { lab: 'Bilabial', labdent: 'Labiodental', dent: 'Dental', alv: 'Alveolar', post: 'Postalveolar', retro: 'Retroflex', pal: 'Palatal', vel: 'Velar', uvu: 'Uvular', phar: 'Pharyngeal', glot: 'Glottal' };
P.MANNERS = ['stop', 'affr', 'fric', 'latfric', 'nasal', 'trill', 'tap', 'lat', 'approx'];
P.MANNER_NAMES = { stop: 'Stop', affr: 'Affricate', fric: 'Fricative', latfric: 'Lateral fricative', nasal: 'Nasal', trill: 'Trill', tap: 'Tap', lat: 'Lateral', approx: 'Approximant' };
P.OBSTRUENT = new Set(['stop', 'affr', 'fric', 'latfric']);

// [symbol, place, manner, voiced]
const CBASE = [
  ['p', 'lab', 'stop', 0], ['b', 'lab', 'stop', 1], ['ɸ', 'lab', 'fric', 0], ['β', 'lab', 'fric', 1], ['m', 'lab', 'nasal', 1], ['w', 'lab', 'approx', 1],
  ['f', 'labdent', 'fric', 0], ['v', 'labdent', 'fric', 1], ['ʋ', 'labdent', 'approx', 1], ['p͡f', 'labdent', 'affr', 0], ['b͡v', 'labdent', 'affr', 1], ['ɱ', 'labdent', 'nasal', 1],
  ['t̪', 'dent', 'stop', 0], ['d̪', 'dent', 'stop', 1], ['θ', 'dent', 'fric', 0], ['ð', 'dent', 'fric', 1], ['t͡θ', 'dent', 'affr', 0], ['d͡ð', 'dent', 'affr', 1], ['n̪', 'dent', 'nasal', 1], ['l̪', 'dent', 'lat', 1],
  ['t', 'alv', 'stop', 0], ['d', 'alv', 'stop', 1], ['s', 'alv', 'fric', 0], ['z', 'alv', 'fric', 1], ['t͡s', 'alv', 'affr', 0], ['d͡z', 'alv', 'affr', 1], ['n', 'alv', 'nasal', 1], ['l', 'alv', 'lat', 1], ['ɬ', 'alv', 'latfric', 0], ['ɮ', 'alv', 'latfric', 1], ['r', 'alv', 'trill', 1], ['ɾ', 'alv', 'tap', 1], ['ɹ', 'alv', 'approx', 1],
  ['ʃ', 'post', 'fric', 0], ['ʒ', 'post', 'fric', 1], ['t͡ʃ', 'post', 'affr', 0], ['d͡ʒ', 'post', 'affr', 1],
  ['ʈ', 'retro', 'stop', 0], ['ɖ', 'retro', 'stop', 1], ['ʂ', 'retro', 'fric', 0], ['ʐ', 'retro', 'fric', 1], ['ʈ͡ʂ', 'retro', 'affr', 0], ['ɖ͡ʐ', 'retro', 'affr', 1], ['ɳ', 'retro', 'nasal', 1], ['ɭ', 'retro', 'lat', 1], ['ɽ', 'retro', 'tap', 1], ['ɻ', 'retro', 'approx', 1],
  ['c', 'pal', 'stop', 0], ['ɟ', 'pal', 'stop', 1], ['ç', 'pal', 'fric', 0], ['ʝ', 'pal', 'fric', 1], ['t͡ɕ', 'pal', 'affr', 0], ['d͡ʑ', 'pal', 'affr', 1], ['ɲ', 'pal', 'nasal', 1], ['ʎ', 'pal', 'lat', 1], ['j', 'pal', 'approx', 1],
  ['k', 'vel', 'stop', 0], ['g', 'vel', 'stop', 1], ['x', 'vel', 'fric', 0], ['ɣ', 'vel', 'fric', 1], ['k͡x', 'vel', 'affr', 0], ['g͡ɣ', 'vel', 'affr', 1], ['ŋ', 'vel', 'nasal', 1], ['ɰ', 'vel', 'approx', 1], ['ʟ', 'vel', 'lat', 1],
  ['q', 'uvu', 'stop', 0], ['ɢ', 'uvu', 'stop', 1], ['χ', 'uvu', 'fric', 0], ['ʁ', 'uvu', 'fric', 1], ['ʀ', 'uvu', 'trill', 1], ['ɴ', 'uvu', 'nasal', 1],
  ['ħ', 'phar', 'fric', 0], ['ʕ', 'phar', 'fric', 1],
  ['ʔ', 'glot', 'stop', 0], ['h', 'glot', 'fric', 0], ['ɦ', 'glot', 'fric', 1],
];
const C_BY_KEY = new Map();
const C_BY_SYM = new Map();
for (const [s, place, manner, v] of CBASE) {
  C_BY_KEY.set(`${place}|${manner}|${v}`, s);
  C_BY_SYM.set(s, { t: 'C', place, manner, voice: !!v });
}
// Aliases accepted on input
// Deprecated affricate ligatures and under-tie spellings are accepted; output always uses the tie bar.
const C_ALIAS = { 'ɡ': 'g', 'ʦ': 't͡s', 'ʣ': 'd͡z', 'ʧ': 't͡ʃ', 'ʤ': 'd͡ʒ', 'ʨ': 't͡ɕ', 'ʥ': 'd͡ʑ', 't͜s': 't͡s', 'd͜z': 'd͡z', 't͜ʃ': 't͡ʃ', 'd͜ʒ': 'd͡ʒ', 't͜ɕ': 't͡ɕ', 'd͜ʑ': 'd͡ʑ', 'ɕ': 'ç', 'ʑ': 'ʝ', 'ɫ': 'l', 'ʍ': 'w' };

// Vowels: height 0 high .. 3 low; backness f/c/b; rounded
const VTABLE = {
  '0f0': 'i', '0f1': 'y', '0c0': 'ɨ', '0c1': 'ʉ', '0b0': 'ɯ', '0b1': 'u',
  '1f0': 'e', '1f1': 'ø', '1c0': 'ə', '1c1': 'ɵ', '1b0': 'ɤ', '1b1': 'o',
  '2f0': 'ɛ', '2f1': 'œ', '2c0': 'ɜ', '2c1': 'ɞ', '2b0': 'ʌ', '2b1': 'ɔ',
  '3f0': 'æ', '3f1': 'ɶ', '3c0': 'a', '3c1': 'ɒ', '3b0': 'ɑ', '3b1': 'ɒ',
};
const V_BY_SYM = new Map();
for (const [k, s] of Object.entries(VTABLE)) {
  if (V_BY_SYM.has(s)) continue;
  V_BY_SYM.set(s, { t: 'V', h: +k[0], b: k[1], r: k[2] === '1' });
}
V_BY_SYM.set('ɘ', { t: 'V', h: 1, b: 'c', r: false });
V_BY_SYM.set('ɐ', { t: 'V', h: 3, b: 'c', r: false });
V_BY_SYM.set('ɪ', { t: 'V', h: 0, b: 'f', r: false });
V_BY_SYM.set('ʊ', { t: 'V', h: 0, b: 'b', r: true });
V_BY_SYM.set('ʏ', { t: 'V', h: 0, b: 'f', r: true });
V_BY_SYM.set('ᵻ', { t: 'V', h: 0, b: 'c', r: false });

const COMB = {
  ACUTE: '́', GRAVE: '̀', MACRON: '̄', TILDE: '̃', RING_BELOW: '̥', SYLLABIC: '̩',
  BRIDGE: '̪', TIE: '͡', TIE_BELOW: '͜', BREVE: '̆', RING_ABOVE: '̊', INV_BREVE_BELOW: '̯',
};

P.isV = s => s && s.t === 'V';
P.isC = s => s && s.t === 'C';
P.isNuc = s => s && (s.t === 'V' || (s.t === 'C' && s.syl));
P.isObs = s => P.isC(s) && P.OBSTRUENT.has(s.manner);
P.isSon = s => P.isC(s) && !P.OBSTRUENT.has(s.manner);
P.isGlide = s => P.isC(s) && s.manner === 'approx' && (s.place === 'pal' || s.place === 'lab') && !s.syl;
P.clone = s => Object.assign({}, s);

// ---------- Parsing ----------
const LARYNGEAL = { '1': 'h', '₁': 'h', '2': 'χ', '₂': 'χ', '3': 'ʁʷ', '₃': 'ʁʷ' };

P.parse = function parse(input) {
  // r-colored vowels as eSpeak writes them, before decomposing
  const str = (input || '').replace(/ɚ/g, 'əɹ').replace(/ɝ/g, 'ɜɹ').normalize('NFD').replace(/c\u0327/g, 'ç').trim(); // keep ç whole: NFD splits it into c + cedilla
  const out = [];
  const unknown = [];
  let pendingStress = false;
  let pendingPrenas = false; // ᵐb ⁿd ᵑg: a nasal onset written before the stop
  let i = 0;
  const isComb = ch => /[̀-ͯ]/.test(ch);
  while (i < str.length) {
    let ch = str[i];
    if (ch === ' ' || ch === '-' || ch === '.' || ch === '*' || ch === '/' || ch === '|') { i++; continue; }
    if (ch === 'ˈ' || ch === "'") { pendingStress = true; i++; continue; }
    if (ch === 'ˌ') { i++; continue; }
    if ('ᵐⁿᵑᶯᶮᶬᶰ'.includes(ch)) { pendingPrenas = true; i++; continue; }
    // modifier letters that attach to the previous segment
    const prev = out[out.length - 1];
    if (prev && 'ʰʱʷʲː:'.includes(ch)) {
      if (ch === 'ʰ' || ch === 'ʱ') prev.asp = true;
      else if (ch === 'ʷ') prev.labz = true;
      else if (ch === 'ʲ') prev.palz = true;
      else if (ch === 'ː' || ch === ':') {
        if (prev.t === 'V') prev.long = true; else out.push(P.clone(prev));
      }
      i++; continue;
    }
    // laryngeals: h₁ h₂ h₃, h1 h2 h3, H
    if ((ch === 'h' && LARYNGEAL[str[i + 1]]) || ch === 'H') {
      const sym = ch === 'H' ? 'χ' : LARYNGEAL[str[i + 1]];
      const seg = P.clone(C_BY_SYM.get(sym[0]));
      if (sym.length > 1) seg.labz = true;
      out.push(seg);
      i += ch === 'H' ? 1 : 2;
      continue;
    }
    // try multi-char symbols (tie-bar affricates and two-letter aliases)
    let base = null, len = 1;
    for (const L of [3, 2]) {
      const sub = str.substr(i, L);
      const al = C_ALIAS[sub];
      if (al) { base = al; len = L; break; }
      if (C_BY_SYM.has(sub)) { base = sub; len = L; break; }
    }
    if (!base) { base = C_ALIAS[ch] || ch; }
    i += len;
    // collect combining marks
    const marks = [];
    while (i < str.length && isComb(str[i])) { marks.push(str[i]); i++; }
    let seg;
    if (C_BY_SYM.has(base)) seg = P.clone(C_BY_SYM.get(base));
    else if (V_BY_SYM.has(base)) seg = P.clone(V_BY_SYM.get(base));
    else if (base === 'y' && false) seg = null;
    else { unknown.push(base); continue; }
    const hasSyl = marks.includes(COMB.RING_BELOW) || marks.includes(COMB.SYLLABIC);
    const hasAcute = marks.includes(COMB.ACUTE);
    if (seg.t === 'V') {
      if (marks.includes(COMB.MACRON)) seg.long = true;
      if (marks.includes(COMB.TILDE)) seg.nas = true;
      if (hasAcute || pendingStress) seg.stress = true;
      if (marks.includes(COMB.INV_BREVE_BELOW)) { // non-syllabic vowel = glide
        seg = P.clone(C_BY_SYM.get(seg.b === 'b' && seg.r ? 'w' : 'j'));
      }
      pendingStress = false;
    } else {
      if (marks.includes(COMB.BRIDGE) && seg.place === 'alv') seg.place = 'dent';
      if (hasSyl && P.isSon(seg)) {
        seg.syl = true;
        if (hasAcute || pendingStress) seg.stress = true;
        pendingStress = false;
      } else if (hasAcute) {
        // PIE-style ḱ ǵ: palatovelars; ń ś etc: palatalized
        if (seg.place === 'vel') seg.palz = true;
        else if (seg.place === 'alv' && seg.manner === 'fric') seg.place = 'post';
        else seg.palz = true;
      }
    }
    if (pendingPrenas && seg.t === 'C') { seg.prenas = true; pendingPrenas = false; }
    out.push(seg);
  }
  return { segs: out, unknown };
};

// ---------- Rendering ----------
// The plain symbol for a place, manner and voicing, worked out once each.
const BASE = {};
function baseSym(s) {
  const a = BASE[s.place] || (BASE[s.place] = {}), b = a[s.manner] || (a[s.manner] = [null, null]), v = s.voice ? 1 : 0;
  return b[v] || (b[v] = findSym(s));
}
function findSym(s) {
  let sym = C_BY_KEY.get(`${s.place}|${s.manner}|${s.voice ? 1 : 0}`);
  if (!sym && s.manner === 'affr') {
    const st = C_BY_KEY.get(`${s.place}|stop|${s.voice ? 1 : 0}`) || C_BY_KEY.get(`alv|stop|${s.voice ? 1 : 0}`);
    const fr = C_BY_KEY.get(`${s.place}|fric|${s.voice ? 1 : 0}`) || 's';
    sym = st + '͡' + fr;
  }
  if (!sym) {
    const other = C_BY_KEY.get(`${s.place}|${s.manner}|${s.voice ? 0 : 1}`);
    if (other) sym = other + (s.voice ? '̬' : '̊');
  }
  if (!sym) {
    // nearest place with same manner
    const pi = P.PLACES.indexOf(s.place);
    for (let d = 1; d < P.PLACES.length && !sym; d++) {
      for (const q of [pi - d, pi + d]) {
        const k = P.PLACES[q] && C_BY_KEY.get(`${P.PLACES[q]}|${s.manner}|${s.voice ? 1 : 0}`);
        if (k) { sym = k + (q < pi ? '̠' : '̟'); break; }
      }
    }
  }
  return sym || '?';
}
function renderC(s) {
  let sym = baseSym(s);
  if (s.prenas) sym = ({ lab: 'ᵐ', labdent: 'ᶬ', pal: 'ᶮ', vel: 'ᵑ', uvu: 'ᶰ', retro: 'ᶯ' }[s.place] || 'ⁿ') + sym;
  if (s.syl) sym += '̩';
  if (s.palz && s.place !== 'pal') sym += 'ʲ';
  if (s.labz) sym += 'ʷ';
  if (s.asp) sym += 'ʰ';
  return sym;
}
function renderV(s, showStress) {
  let sym = VTABLE[`${s.h}${s.b}${s.r ? 1 : 0}`] || 'ə';
  if (s.nas) sym += '̃';
  if (showStress && s.stress) sym += '́';
  if (s.long) sym += 'ː';
  return sym;
}
P.renderSeg = (s, showStress) => s.t === 'V' ? renderV(s, showStress) : (renderC(s) + (showStress && s.syl && s.stress ? '́' : ''));
P.phonemeKey = s => P.renderSeg(s, false);
// The same, remembered: for words that are finished (a word's sounds are replaced, never edited, stress aside).
const SEG_KEY = new WeakMap(), WORD_KEYS = new WeakMap();
P.keyOf = s => { let k = SEG_KEY.get(s); if (k === undefined) { k = P.renderSeg(s, false); SEG_KEY.set(s, k); } return k; };
P.keysOf = w => { let k = WORD_KEYS.get(w); if (!k) { k = w.map(P.keyOf); WORD_KEYS.set(w, k); } return k; };
P.render = function render(segs, opts) {
  const nuclei = segs.filter(P.isNuc).length;
  const show = !(opts && opts.noStress) && nuclei > 1;
  return segs.map(s => P.renderSeg(s, show)).join('').normalize('NFC');
};

// ---------- Stress ----------
P.nucleusIdx = segs => segs.map((s, i) => P.isNuc(s) ? i : -1).filter(i => i >= 0);
P.applyStress = function applyStress(segs, rule) {
  const nuc = P.nucleusIdx(segs);
  if (!nuc.length) return segs;
  if (rule === 'free') {
    if (nuc.some(i => segs[i].stress)) {
      let seen = false; // keep only the first stress mark
      for (const i of nuc) { if (segs[i].stress) { if (seen) segs[i].stress = false; seen = true; } }
      return segs;
    }
    segs[nuc[0]].stress = true;
    return segs;
  }
  for (const i of nuc) segs[i].stress = false;
  let target;
  if (rule === 'initial') target = nuc[0];
  else if (rule === 'final') target = nuc[nuc.length - 1];
  else target = nuc.length >= 2 ? nuc[nuc.length - 2] : nuc[0]; // penult
  segs[target].stress = true;
  return segs;
};

// The same for a finished word, which must not be edited: the word itself if its stress is already right,
// else a copy with the stress moved.
P.restress = function restress(segs, rule) {
  const nuc = []; let on = 0; segs.forEach((s, i) => { if (P.isNuc(s)) { nuc.push(i); if (s.stress) on++; } });
  if (!nuc.length) return segs;
  const want = rule === 'free' ? -1 : rule === 'initial' ? nuc[0] : rule === 'final' ? nuc[nuc.length - 1] : nuc.length >= 2 ? nuc[nuc.length - 2] : nuc[0];
  if (on === 1 && (want < 0 || segs[want].stress)) return segs;
  return P.applyStress(segs.map(P.clone), rule);
};

// ---------- Feature distance (for loanword adaptation) ----------
P.distance = function distance(a, b) {
  if (a.t !== b.t) return 99;
  if (a.t === 'V') {
    return Math.abs(a.h - b.h) * 1.2 + (a.b === b.b ? 0 : (a.b === 'c' || b.b === 'c' ? 0.8 : 1.5)) + (a.r === b.r ? 0 : 0.9) + (!!a.long === !!b.long ? 0 : 0.4) + (!!a.nas === !!b.nas ? 0 : 0.6);
  }
  const pd = Math.abs(P.PLACES.indexOf(a.place) - P.PLACES.indexOf(b.place)) * 0.6;
  const mclass = m => P.OBSTRUENT.has(m) ? 0 : 1;
  const md = a.manner === b.manner ? 0 : (mclass(a.manner) === mclass(b.manner) ? 1 : 2.5);
  return pd + md + (a.voice === b.voice ? 0 : 0.7) + (!!a.asp === !!b.asp ? 0 : 0.5) + (!!a.labz === !!b.labz ? 0 : 0.5) + (!!a.palz === !!b.palz ? 0 : 0.5) + (!!a.syl === !!b.syl ? 0 : 1.5) + (!!a.prenas === !!b.prenas ? 0 : 0.6);
};

if (typeof module !== 'undefined') module.exports = P; else window.PaniniPhon = P;
