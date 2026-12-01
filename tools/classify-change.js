// Sort one sound change into Panini's change types, from its input and output sounds and its
// environment. Shared by tools/import-diachronica.js (rules from Index Diachronica) and
// tools/measure-changes.js (changes measured from ancestor–descendant word pairs), so both
// count the same things under the same names.
// A sound is { ipa, segs, seg } (see sound()), a class { cls } (Index Diachronica's V, C, N ...), or null for ∅.
// The environment is a string in sound-change notation: '_#', '#_', 'V_V', '_C', '_[+front]' ...
const Ph = require('../src/phonology.js');

const CLASS = {
  V: { t: 'V' }, E: { t: 'V', b: 'f' }, B: { t: 'V', b: 'b' }, M: { t: 'V', diph: true },
  C: { t: 'C' }, O: { t: 'C', obs: true }, S: { t: 'C', manner: 'stop' }, T: { t: 'C', manner: 'stop', voice: false }, D: { t: 'C', manner: 'stop', voice: true },
  F: { t: 'C', manner: 'fric' }, A: { t: 'C', manner: 'affr' }, N: { t: 'C', manner: 'nasal' }, L: { t: 'C', liquid: true }, R: { t: 'C', son: true },
  W: { t: 'C', manner: 'approx' }, J: { t: 'C', manner: 'approx' }, H: { t: 'C', place: 'glot' }, K: { t: 'C', place: 'vel' }, P: { t: 'C', place: 'lab' }, Q: { t: 'C', place: 'uvu' }, Z: { t: 'C' },
};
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

// classify, with the narrow one-step types folded into sound-shift
function changeType(a, b, env) { const t = classify(a, b, env); return SHIFT.has(t) ? 'sound-shift' : t; }

module.exports = { CLASS, sound, classify, changeType, SHIFT };
