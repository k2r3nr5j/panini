// Panini — the catalog of sound changes.
// Each entry looks at the language's *current* inventory and builds a concrete, regular rule
// (or returns null when nothing in the language fits). The engine then applies that one rule
// to every word in the lexicon. Weights are rough cross-linguistic frequencies, adjusted
// at run time by the state of the language (see engine.js).

const Ph = (typeof require !== 'undefined') ? require('./phonology.js') : window.PaniniPhon;
const { isV, isC, isNuc, isObs, isSon, isGlide, clone } = Ph;

// ---------- environment helpers ----------
const at = (w, i) => (i >= 0 && i < w.length) ? w[i] : null;
const E = {
  VV: (w, i) => isV(at(w, i - 1)) && isV(at(w, i + 1)),
  // between nuclei, allowing a sonorant before (e.g. Spanish lenition after r, l)
  VsonV: (w, i) => (isV(at(w, i - 1)) || (isSon(at(w, i - 1)) && isV(at(w, i - 2)))) && isV(at(w, i + 1)),
  final: (w, i) => i === w.length - 1,
  initial: (w, i) => i === 0,
  beforeC: (w, i) => isC(at(w, i + 1)) && !at(w, i + 1).syl,
  beforeCorEnd: (w, i) => i === w.length - 1 || (isC(at(w, i + 1)) && !at(w, i + 1).syl),
  afterV: (w, i) => isV(at(w, i - 1)),
  beforeFront: (w, i) => { const n = at(w, i + 1); return (isV(n) && n.b === 'f') || (isC(n) && n.place === 'pal' && n.manner === 'approx'); },
  beforeV: (w, i) => isV(at(w, i + 1)),
  unstressed: (w, i) => !w[i].stress,
  any: () => true,
};
const ENV_TEXT = { VV: 'V_V', VsonV: 'V_V', final: '_#', initial: '#_', beforeC: '_C', beforeCorEnd: '_{C,#}', afterV: 'V_', beforeFront: '_[front V]', beforeV: '_V', any: '' };

// make a regular rule from a segment predicate + feature change + environment
function segRule({ id, family, name, desc, target, change, env, envText }) {
  return {
    id, family, name, desc, envText: envText || '',
    target, change, env,
    applyWord(w) {
      const out = [];
      let changed = false;
      for (let i = 0; i < w.length; i++) {
        if (target(w[i]) && env(w, i)) {
          const r = change(clone(w[i]), w, i);
          changed = true;
          if (r === null) continue;
          if (Array.isArray(r)) out.push(...r); else out.push(r);
        } else out.push(w[i]);
      }
      return changed ? out : w;
    },
  };
}

// custom rule with explicit notation
function customRule({ id, family, name, desc, notation, applyWord }) {
  return { id, family, name, desc, notation, applyWord };
}

const pick = (rng, arr) => arr[Math.floor(rng() * arr.length)];
function weightedPick(rng, items) { const tot = items.reduce((s, x) => s + x.w, 0); let r = rng() * tot; for (const x of items) { r -= x.w; if (r <= 0) return x; } return items[items.length - 1]; }

// Sounds one feature step away from `s`, that render as a plain IPA symbol (see sound-shift)
const C_PLACE_STEPS = { lab: ['labdent'], labdent: ['lab'], dent: ['alv'], alv: ['dent', 'post', 'retro'], post: ['alv', 'retro', 'pal'], retro: ['alv', 'post'], pal: ['post', 'vel'], vel: ['pal', 'uvu'], uvu: ['vel'] };
const C_MANNER_STEPS = { stop: ['affr', 'fric'], affr: ['stop', 'fric'], fric: ['stop', 'affr'], trill: ['tap', 'approx'], tap: ['trill', 'approx'], approx: [], lat: [], nasal: [], latfric: ['lat'] };
function plainSymbol(seg) {
  const r = Ph.renderSeg(seg, false);
  if (/[?̠̟̬̊]/.test(r)) return false; // a nearest-place or voicing hack: not a real sound in our table
  const back = Ph.parse(r).segs;
  return back.length === 1 && Ph.phonemeKey(back[0]) === r;
}
function neighbours(s) {
  const out = [];
  const add = (f) => { const n = Object.assign(clone(s), f, { stress: false }); delete n._n; if (plainSymbol(n) && Ph.phonemeKey(n) !== Ph.phonemeKey(s)) out.push(n); };
  if (s.t === 'C') {
    if (isObs(s) && s.place !== 'glot') add({ voice: !s.voice });
    for (const m of C_MANNER_STEPS[s.manner] || []) if (s.place !== 'glot') add({ manner: m, asp: m === 'fric' ? false : s.asp });
    for (const p of C_PLACE_STEPS[s.place] || []) add({ place: p });
    if (s.palz) add({ palz: false }); if (s.labz) add({ labz: false }); if (s.asp) add({ asp: false });
  } else {
    if (s.h > 0) add({ h: s.h - 1 }); if (s.h < 3) add({ h: s.h + 1 });
    for (const b of ['f', 'c', 'b']) if (b !== s.b) add({ b, r: b === 'b' && s.h < 3 ? true : b === 'f' ? false : s.r });
    add({ r: !s.r });
    if (s.nas) add({ nas: false }); if (s.long) add({ long: false });
  }
  return out;
}
const has = (inv, pred) => inv.some(pred);

// v = vowel spec helpers
const V = (h, b, r, extra) => Object.assign({ t: 'V', h, b, r }, extra || {});
const stopToFric = s => { s.manner = 'fric'; if (s.place === 'alv') s.place = 'dent'; return s; };

// ---------- the catalog ----------
// Each entry: { id, family, weight, build(lang, rng) -> rule | null }
// lang.inv is an array of distinct phoneme segments currently in use.
const CATALOG = [
  // ===== Lenition =====
  {
    id: 'intervocalic-voicing', family: 'lenition', weight: 6,
    build: (L) => has(L.inv, s => isObs(s) && !s.voice && s.manner !== 'latfric' && s.place !== 'glot') && segRule({
      id: 'intervocalic-voicing', family: 'lenition', name: 'Intervocalic voicing',
      desc: 'Voiceless obstruents become voiced between vowels.',
      target: s => isObs(s) && !s.voice && s.place !== 'glot', change: s => { s.voice = true; s.asp = false; return s; }, env: E.VV, envText: 'V_V',
    }),
  },
  {
    id: 'intervocalic-spirantization', family: 'lenition', weight: 5,
    build: (L) => has(L.inv, s => isC(s) && s.manner === 'stop' && s.voice) && segRule({
      id: 'intervocalic-spirantization', family: 'lenition', name: 'Intervocalic spirantization',
      desc: 'Voiced stops weaken to fricatives between vowels.',
      target: s => isC(s) && s.manner === 'stop' && s.voice, change: s => { stopToFric(s); s.asp = false; return s; }, env: E.VsonV, envText: 'V_V',
    }),
  },
  {
    id: 'spirantization', family: 'lenition', weight: 1.5,
    build: (L, rng) => {
      const aspirated = has(L.inv, s => isC(s) && s.manner === 'stop' && !s.voice && s.asp);
      const onlyAsp = aspirated && rng() < 0.7;
      if (!has(L.inv, s => isC(s) && s.manner === 'stop' && !s.voice && s.place !== 'glot')) return null;
      return segRule({
        id: 'spirantization', family: 'lenition', name: onlyAsp ? 'Spirantization of aspirates' : 'Spirantization of voiceless stops',
        desc: onlyAsp ? 'Aspirated stops become fricatives (as in later Greek).' : 'Voiceless stops become fricatives everywhere except after s (a Grimm-style shift).',
        target: s => isC(s) && s.manner === 'stop' && !s.voice && s.place !== 'glot' && (!onlyAsp || s.asp),
        change: s => { stopToFric(s); s.asp = false; if (s.place === 'lab' && s.labz !== true) s.place = 'labdent'; return s; },
        env: (w, i) => { const p = at(w, i - 1); return !(p && isC(p) && p.manner === 'fric'); }, envText: onlyAsp ? '' : '[-fric]_',
      });
    },
  },
  {
    id: 'deaspiration', family: 'lenition', weight: 3,
    build: (L, rng) => {
      if (!has(L.inv, s => isC(s) && s.asp)) return null;
      const voicedAsp = has(L.inv, s => isC(s) && s.asp && s.voice);
      const mode = voicedAsp ? pick(rng, ['merge', 'devoice', 'fricative']) : 'merge';
      const names = { merge: 'Loss of aspiration', devoice: 'Devoicing of breathy stops', fricative: 'Breathy stops become fricatives' };
      const descs = {
        merge: 'Aspirated stops lose aspiration and merge with plain stops (as in Iranian, Slavic, Celtic).',
        devoice: 'Breathy-voiced stops become voiceless aspirates (bʰ > pʰ, as in Greek).',
        fricative: 'Breathy-voiced stops become fricatives (bʰ > β or f, as in Italic).',
      };
      return segRule({
        id: 'deaspiration', family: 'lenition', name: names[mode], desc: descs[mode],
        target: s => isC(s) && s.asp && (mode === 'merge' || s.voice),
        change: s => {
          if (mode === 'merge') s.asp = false;
          else if (mode === 'devoice') s.voice = false;
          else { s.asp = false; stopToFric(s); if (s.place === 'lab') s.place = 'labdent'; if (rngVoice(s)) s.voice = false; }
          return s;
        },
        env: E.any,
      });
      function rngVoice(s) { return s.place === 'labdent' || s.place === 'dent'; }
    },
  },
  {
    id: 'debuccalization', family: 'lenition', weight: 2.5,
    build: (L, rng) => {
      const mode = pick(rng, ['s-initial', 's-intervocalic', 'coda']);
      if (mode !== 'coda' && !has(L.inv, s => isC(s) && s.place === 'alv' && s.manner === 'fric' && !s.voice)) return null;
      if (mode === 'coda' && !has(L.inv, s => isC(s) && s.manner === 'stop' && !s.voice && s.place !== 'glot')) return null;
      if (mode === 'coda') return segRule({
        id: 'debuccalization', family: 'lenition', name: 'Glottalization of coda stops',
        desc: 'Voiceless stops before a consonant become glottal stops.',
        target: s => isC(s) && s.manner === 'stop' && !s.voice && s.place !== 'glot', change: s => ({ t: 'C', place: 'glot', manner: 'stop', voice: false }), env: E.beforeC, envText: '_C',
      });
      return segRule({
        id: 'debuccalization', family: 'lenition', name: mode === 's-initial' ? 's > h before vowels' : 's > h between vowels',
        desc: 'The sibilant s weakens to h (as in Greek, Iranian, Brythonic).',
        target: s => isC(s) && s.place === 'alv' && s.manner === 'fric' && !s.voice,
        change: s => ({ t: 'C', place: 'glot', manner: 'fric', voice: false }),
        env: mode === 's-initial' ? (w, i) => i === 0 && isV(at(w, 1)) : E.VV, envText: mode === 's-initial' ? '#_V' : 'V_V',
      });
    },
  },
  {
    id: 'h-loss', family: 'lenition', weight: 4,
    build: (L) => has(L.inv, s => isC(s) && s.place === 'glot') && segRule({
      id: 'h-loss', family: 'lenition', name: 'Loss of glottal consonants',
      desc: 'h and ʔ disappear.',
      target: s => isC(s) && s.place === 'glot' && !s.syl, change: () => null, env: E.any,
    }),
  },
  {
    id: 'rhotacism', family: 'lenition', weight: 2,
    build: (L) => has(L.inv, s => isC(s) && s.place === 'alv' && s.manner === 'fric') && segRule({
      id: 'rhotacism', family: 'lenition', name: 'Rhotacism',
      desc: 's becomes r between vowels (as in Latin and Germanic).',
      target: s => isC(s) && s.place === 'alv' && s.manner === 'fric', change: () => ({ t: 'C', place: 'alv', manner: 'trill', voice: true }), env: E.VV, envText: 'V_V',
    }),
  },
  {
    id: 'degemination', family: 'lenition', weight: 3,
    build: (L) => L.hasGeminates && customRule({
      id: 'degemination', family: 'lenition', name: 'Degemination', desc: 'Double consonants become single.',
      notation: 'CC > C (geminates)',
      applyWord: w => { const o = []; for (let i = 0; i < w.length; i++) { if (i > 0 && isC(w[i]) && Ph.phonemeKey(w[i]) === Ph.phonemeKey(w[i - 1])) continue; o.push(w[i]); } return o.length === w.length ? w : o; },
    }),
  },
  {
    id: 'final-consonant-loss', family: 'erosion', weight: 3.5,
    build: (L, rng) => {
      const classes = [
        ['stops', s => isC(s) && s.manner === 'stop'],
        ['nasals', s => isC(s) && s.manner === 'nasal' && !s.syl],
        ['s', s => isC(s) && s.place === 'alv' && s.manner === 'fric'],
        ['all consonants', s => isC(s) && !s.syl],
      ];
      const opts = classes.filter(([, p]) => L.finals.some(p));
      if (!opts.length) return null;
      const [nm, pred] = pick(rng, opts);
      return segRule({
        id: 'final-consonant-loss', family: 'erosion', name: `Loss of final ${nm}`,
        desc: `Word-final ${nm} disappear.`, target: pred, change: () => null,
        env: (w, i) => i === w.length - 1 && w.slice(0, -1).some(isNuc), envText: '_#',
      });
    },
  },
  {
    id: 'final-devoicing', family: 'erosion', weight: 4,
    build: (L) => L.finals.some(s => isObs(s) && s.voice) && segRule({
      id: 'final-devoicing', family: 'erosion', name: 'Final devoicing',
      desc: 'Voiced obstruents become voiceless at the end of a word (as in German, Russian, Turkish).',
      target: s => isObs(s) && s.voice, change: s => { s.voice = false; return s; }, env: E.final, envText: '_#',
    }),
  },

  // ===== Laryngeals / guttural effects =====
  {
    id: 'guttural-coloring', family: 'laryngeal', weight: 9,
    build: (L) => has(L.inv, s => isC(s) && (s.place === 'uvu' || s.place === 'phar') && s.manner === 'fric') && has(L.inv, s => isV(s) && s.b === 'f' && s.h === 1) && customRule({
      id: 'guttural-coloring', family: 'laryngeal', name: 'Coloring by uvular and pharyngeal consonants',
      desc: 'e next to a uvular or pharyngeal fricative is lowered and backed to a, or to o next to a rounded one (the PIE "laryngeal coloring").',
      notation: 'e > a / {χ,ħ}_ , _{χ,ħ};  e > o / ʁʷ_ , _ʁʷ',
      applyWord: w => {
        let ch = false;
        const o = w.map((s, i) => {
          if (!(isV(s) && s.b === 'f' && s.h === 1 && !s.r)) return s;
          const nb = [at(w, i - 1), at(w, i + 1)].find(n => isC(n) && (n.place === 'uvu' || n.place === 'phar') && n.manner === 'fric');
          if (!nb) return s;
          ch = true;
          const n = clone(s); n.h = 3; n.b = 'c';
          if (nb.labz) { n.h = 1; n.b = 'b'; n.r = true; }
          return n;
        });
        return ch ? o : w;
      },
    }),
  },
  {
    id: 'compensatory-lengthening', family: 'laryngeal', weight: 6,
    build: (L) => has(L.inv, s => isC(s) && s.manner === 'fric' && ['uvu', 'phar', 'glot'].includes(s.place)) && customRule({
      id: 'compensatory-lengthening', family: 'laryngeal', name: 'Guttural loss with compensatory lengthening',
      desc: 'A uvular, pharyngeal or glottal fricative after a vowel and before a consonant or word end disappears, and the vowel becomes long.',
      notation: 'VH > Vː / _{C,#}',
      applyWord: w => {
        const isH = s => isC(s) && s.manner === 'fric' && ['uvu', 'phar', 'glot'].includes(s.place) && !s.syl;
        let ch = false; const o = [];
        for (let i = 0; i < w.length; i++) {
          const s = w[i];
          if (isH(s) && isNuc(o[o.length - 1]) && E.beforeCorEnd(w, i)) {
            const p = clone(o.pop());
            if (isV(p)) p.long = true; else { o.push(p); continue; }
            o.push(p); ch = true; continue;
          }
          o.push(s);
        }
        return ch ? o : w;
      },
    }),
  },
  {
    id: 'guttural-vocalization', family: 'laryngeal', weight: 4,
    build: (L, rng) => {
      if (!has(L.inv, s => isC(s) && s.manner === 'fric' && ['uvu', 'phar', 'glot'].includes(s.place))) return null;
      const vowel = pick(rng, [V(0, 'f', false), V(3, 'c', false), V(1, 'c', false)]);
      const vs = Ph.renderSeg(vowel);
      return segRule({
        id: 'guttural-vocalization', family: 'laryngeal', name: `Gutturals between consonants become ${vs}`,
        desc: `A uvular, pharyngeal or glottal fricative between consonants turns into the vowel ${vs} (as PIE laryngeals did in Indo-Iranian and Greek).`,
        target: s => isC(s) && s.manner === 'fric' && ['uvu', 'phar', 'glot'].includes(s.place),
        change: () => clone(vowel),
        env: (w, i) => isC(at(w, i - 1)) && !at(w, i - 1).syl && (isC(at(w, i + 1)) && !at(w, i + 1).syl), envText: 'C_C',
      });
    },
  },
  {
    id: 'guttural-merger', family: 'laryngeal', weight: 2,
    build: (L) => has(L.inv, s => isC(s) && s.manner === 'fric' && ['uvu', 'phar'].includes(s.place)) && segRule({
      id: 'guttural-merger', family: 'laryngeal', name: 'Uvular and pharyngeal fricatives become h',
      desc: 'The back fricatives merge into h.',
      target: s => isC(s) && s.manner === 'fric' && ['uvu', 'phar'].includes(s.place), change: s => ({ t: 'C', place: 'glot', manner: 'fric', voice: false }), env: E.any,
    }),
  },

  // ===== Place changes =====
  {
    id: 'velar-palatalization', family: 'palatalization', weight: 6,
    build: (L, rng) => {
      if (!has(L.inv, s => isC(s) && s.place === 'vel' && (s.manner === 'stop' || s.manner === 'fric'))) return null;
      const outPlace = pick(rng, ['post', 'post', 'alv']);
      return segRule({
        id: 'velar-palatalization', family: 'palatalization', name: outPlace === 'post' ? 'Velars become t͡ʃ d͡ʒ before front vowels' : 'Velars become t͡s d͡z before front vowels',
        desc: 'k and g are pulled forward before front vowels and j and become affricates (as in Romance, Slavic, English church).',
        target: s => isC(s) && s.place === 'vel' && (s.manner === 'stop' || s.manner === 'fric') && !s.labz,
        change: s => { const fr = s.manner === 'fric'; s.place = outPlace; s.manner = fr ? 'fric' : 'affr'; s.palz = false; s.asp = false; return s; },
        env: E.beforeFront, envText: '_[front V]',
      });
    },
  },
  {
    id: 'satem', family: 'palatalization', weight: 8,
    build: (L, rng) => {
      if (!has(L.inv, s => isC(s) && s.place === 'vel' && s.palz)) return null;
      const mode = pick(rng, ['satem', 'satem', 'centum']);
      if (mode === 'centum') return segRule({
        id: 'satem', family: 'palatalization', name: 'Palatovelars merge with plain velars',
        desc: 'kʲ gʲ become k g (the "centum" merger of Latin, Greek, Germanic, Celtic).',
        target: s => isC(s) && s.place === 'vel' && s.palz, change: s => { s.palz = false; return s; }, env: E.any,
      });
      const mn = pick(rng, ['fric', 'affr']);
      return segRule({
        id: 'satem', family: 'palatalization', name: mn === 'fric' ? 'Palatovelars become sibilants' : 'Palatovelars become affricates',
        desc: 'kʲ gʲ move forward to sibilant sounds (the "satem" change of Indo-Iranian, Balto-Slavic, Armenian).',
        target: s => isC(s) && s.place === 'vel' && s.palz,
        change: s => { s.palz = false; s.place = mn === 'fric' ? 'alv' : 'post'; s.manner = mn; if (s.asp && mn === 'fric') s.asp = false; return s; }, env: E.any,
      });
    },
  },
  {
    id: 'delabialization', family: 'labiovelar', weight: 6,
    build: (L, rng) => {
      if (!has(L.inv, s => isC(s) && s.place === 'vel' && s.labz)) return null;
      const mode = pick(rng, ['plain', 'plain', 'labial']);
      return segRule({
        id: 'delabialization', family: 'labiovelar', name: mode === 'labial' ? 'Labiovelars become labials' : 'Labiovelars lose rounding',
        desc: mode === 'labial' ? 'kʷ gʷ become p b (as in Greek, Oscan-Umbrian and the "P-Celtic" languages).' : 'kʷ gʷ become plain k g (as in Indo-Iranian and Balto-Slavic).',
        target: s => isC(s) && s.place === 'vel' && s.labz,
        change: s => { s.labz = false; if (mode === 'labial') s.place = 'lab'; return s; }, env: E.any,
      });
    },
  },
  {
    id: 'coronal-palatalization', family: 'palatalization', weight: 3,
    build: (L, rng) => {
      if (!has(L.inv, s => isC(s) && (s.place === 'alv' || s.place === 'dent') && s.manner === 'stop')) return null;
      return segRule({
        id: 'coronal-palatalization', family: 'palatalization', name: 't d become t͡s d͡z before i and j',
        desc: 't and d become affricates before high front sounds (as in Japanese chi, Polish ć).',
        target: s => isC(s) && (s.place === 'alv' || s.place === 'dent') && s.manner === 'stop',
        change: s => { s.place = 'alv'; s.manner = 'affr'; return s; },
        env: (w, i) => { const n = at(w, i + 1); return (isV(n) && n.b === 'f' && n.h === 0) || (isC(n) && n.place === 'pal' && n.manner === 'approx'); }, envText: '_{i,j}',
      });
    },
  },
  {
    id: 'deaffrication', family: 'lenition', weight: 3,
    build: (L) => has(L.inv, s => isC(s) && s.manner === 'affr') && segRule({
      id: 'deaffrication', family: 'lenition', name: 'Deaffrication',
      desc: 'Affricates lose their stop part and become fricatives (as in French, Portuguese).',
      target: s => isC(s) && s.manner === 'affr', change: s => { s.manner = 'fric'; if (s.place === 'labdent') s.place = 'labdent'; return s; }, env: E.any,
    }),
  },
  {
    id: 'w-fortition', family: 'fortition', weight: 3,
    build: (L, rng) => {
      if (!has(L.inv, s => isC(s) && s.place === 'lab' && s.manner === 'approx' && !s.syl)) return null;
      const out = pick(rng, ['v', 'b', 'gw']);
      const r = { v: { place: 'labdent', manner: 'fric' }, b: { place: 'lab', manner: 'stop' }, gw: { place: 'vel', manner: 'stop', labz: true } }[out];
      const lbl = { v: 'v', b: 'b', gw: 'gʷ' }[out];
      return segRule({
        id: 'w-fortition', family: 'fortition', name: `w becomes ${lbl} before vowels`,
        desc: `The glide w hardens to ${lbl} (as in Latin > Romance, Germanic, Celtic).`,
        target: s => isC(s) && s.place === 'lab' && s.manner === 'approx' && !s.syl,
        change: s => Object.assign({ t: 'C', voice: true }, r), env: (w, i) => isV(at(w, i + 1)), envText: '_V',
      });
    },
  },
  {
    id: 'j-fortition', family: 'fortition', weight: 2,
    build: (L) => has(L.inv, s => isC(s) && s.place === 'pal' && s.manner === 'approx' && !s.syl) && segRule({
      id: 'j-fortition', family: 'fortition', name: 'Initial j becomes d͡ʒ',
      desc: 'Word-initial j hardens into an affricate (as in Latin iugum > Italian giogo).',
      target: s => isC(s) && s.place === 'pal' && s.manner === 'approx', change: () => ({ t: 'C', place: 'post', manner: 'affr', voice: true }), env: (w, i) => i === 0 && isV(at(w, 1)), envText: '#_V',
    }),
  },
  {
    id: 'theta-shift', family: 'place', weight: 2,
    build: (L, rng) => {
      if (!has(L.inv, s => isC(s) && s.place === 'dent' && s.manner === 'fric')) return null;
      const out = pick(rng, ['f', 't', 's']);
      return segRule({
        id: 'theta-shift', family: 'place', name: `θ ð become ${{ f: 'f v', t: 't d', s: 's z' }[out]}`,
        desc: 'Dental fricatives are unstable and often shift (as in Cockney f, Scandinavian t, Castilian s).',
        target: s => isC(s) && s.place === 'dent' && s.manner === 'fric',
        change: s => { if (out === 'f') s.place = 'labdent'; else if (out === 't') { s.place = 'alv'; s.manner = 'stop'; } else s.place = 'alv'; return s; }, env: E.any,
      });
    },
  },
  {
    id: 'x-to-h', family: 'lenition', weight: 3,
    build: (L) => has(L.inv, s => isC(s) && s.place === 'vel' && s.manner === 'fric' && !s.voice) && segRule({
      id: 'x-to-h', family: 'lenition', name: 'x becomes h', desc: 'The velar fricative weakens to h.',
      target: s => isC(s) && s.place === 'vel' && s.manner === 'fric' && !s.voice, change: () => ({ t: 'C', place: 'glot', manner: 'fric', voice: false }), env: E.any,
    }),
  },
  {
    id: 'uvular-fronting', family: 'place', weight: 2,
    build: (L) => has(L.inv, s => isC(s) && s.place === 'uvu' && s.manner === 'stop') && segRule({
      id: 'uvular-fronting', family: 'place', name: 'Uvular stops become velar', desc: 'q and ɢ merge with k and g.',
      target: s => isC(s) && s.place === 'uvu' && s.manner === 'stop', change: s => { s.place = 'vel'; return s; }, env: E.any,
    }),
  },
  {
    id: 'l-vocalization', family: 'lenition', weight: 2,
    build: (L) => has(L.inv, s => isC(s) && s.manner === 'lat' && !s.syl) && segRule({
      id: 'l-vocalization', family: 'lenition', name: 'l becomes w before consonants',
      desc: 'Coda l loses its tongue contact and becomes w (as in French autre from alter, Portuguese, Polish ł).',
      target: s => isC(s) && s.manner === 'lat' && !s.syl, change: () => ({ t: 'C', place: 'lab', manner: 'approx', voice: true }), env: (w, i) => isV(at(w, i - 1)) && E.beforeC(w, i), envText: 'V_C',
    }),
  },
  {
    id: 'r-change', family: 'place', weight: 1.5,
    build: (L, rng) => {
      if (!has(L.inv, s => isC(s) && s.place === 'alv' && s.manner === 'trill')) return null;
      const out = pick(rng, ['uvu', 'tap', 'approx']);
      const lbl = { uvu: 'ʁ', tap: 'ɾ', approx: 'ɹ' }[out];
      return segRule({
        id: 'r-change', family: 'place', name: `r becomes ${lbl}`, desc: 'The trilled r changes its articulation (as in French and German ʁ, English ɹ).',
        target: s => isC(s) && s.place === 'alv' && s.manner === 'trill',
        change: s => out === 'uvu' ? { t: 'C', place: 'uvu', manner: 'fric', voice: true, syl: s.syl } : Object.assign(s, { manner: out }), env: E.any,
      });
    },
  },

  // ===== Assimilation & clusters =====
  {
    id: 'nasal-assimilation', family: 'assimilation', weight: 4,
    build: (L) => L.clusterNasalStop && customRule({
      id: 'nasal-assimilation', family: 'assimilation', name: 'Nasal place assimilation',
      desc: 'A nasal takes the place of articulation of the stop after it (n > m before p, n > ŋ before k).',
      notation: 'N > [αplace] / _C[αplace]',
      applyWord: w => {
        let ch = false;
        const o = w.map((s, i) => {
          const n = at(w, i + 1);
          if (isC(s) && s.manner === 'nasal' && !s.syl && isObs(n) && n.place !== s.place && n.place !== 'glot' && n.place !== 'phar') {
            ch = true; const c = clone(s); c.place = n.place === 'labdent' ? 'labdent' : n.place; return c;
          }
          return s;
        });
        return ch ? o : w;
      },
    }),
  },
  {
    id: 'cluster-assimilation', family: 'assimilation', weight: 3,
    build: (L) => L.clusterStopStop && customRule({
      id: 'cluster-assimilation', family: 'assimilation', name: 'Stop clusters assimilate into geminates',
      desc: 'In a cluster of two stops the first becomes a copy of the second (as in Latin octo > Italian otto).',
      notation: 'C₁C₂ > C₂C₂ (stops)',
      applyWord: w => {
        let ch = false; const o = w.map((s, i) => {
          const n = at(w, i + 1);
          if (isC(s) && s.manner === 'stop' && isC(n) && (n.manner === 'stop' || n.manner === 'affr') && Ph.phonemeKey(s) !== Ph.phonemeKey(n)) { ch = true; const c = clone(n); c.manner = 'stop'; c.stress = false; return c; }
          return s;
        });
        return ch ? o : w;
      },
    }),
  },
  {
    id: 'cluster-reduction', family: 'erosion', weight: 3,
    build: (L) => L.maxCluster >= 3 && customRule({
      id: 'cluster-reduction', family: 'erosion', name: 'Three-consonant clusters lose their middle',
      desc: 'In a run of three consonants the middle one drops out (as in English castle with silent t).',
      notation: 'C₁C₂C₃ > C₁C₃',
      applyWord: w => {
        const o = []; let ch = false;
        for (let i = 0; i < w.length; i++) {
          const c = s => isC(s) && !s.syl;
          if (c(w[i]) && c(at(w, i - 1)) && c(at(w, i + 1)) && o.length) { ch = true; continue; }
          o.push(w[i]);
        }
        return ch ? o : w;
      },
    }),
  },
  {
    id: 'initial-cluster-simplification', family: 'erosion', weight: 2,
    build: (L) => L.initialClusters && customRule({
      id: 'initial-cluster-simplification', family: 'erosion', name: 'Initial clusters simplify',
      desc: 'Words starting with two obstruents lose the first one (as in English knee, gnaw, psychology).',
      notation: '#C₁C₂ > #C₂ (obstruents)',
      applyWord: w => (isObs(w[0]) && isObs(w[1]) && w.length > 2) ? w.slice(1) : w,
    }),
  },
  {
    id: 'prothesis', family: 'epenthesis', weight: 2,
    build: (L, rng) => L.initialSC && (() => {
      const v = L.commonVowel;
      return customRule({
        id: 'prothesis', family: 'epenthesis', name: `Prothetic ${Ph.renderSeg(v)} before s + consonant`,
        desc: `Words beginning with s plus a consonant gain an initial ${Ph.renderSeg(v)} (as in Latin schola > Spanish escuela).`,
        notation: `∅ > ${Ph.renderSeg(v)} / #_sC`,
        applyWord: w => (isC(w[0]) && w[0].place === 'alv' && w[0].manner === 'fric' && isC(w[1]) && !w[1].syl) ? [clone(v), ...w] : w,
      });
    })(),
  },
  {
    id: 'final-epenthesis', family: 'epenthesis', weight: 1.5,
    build: (L) => L.finalClusters && (() => {
      const v = L.commonVowel;
      return customRule({
        id: 'final-epenthesis', family: 'epenthesis', name: `Final clusters split by ${Ph.renderSeg(v)}`,
        desc: 'A vowel is inserted to break up consonant clusters at the end of a word.',
        notation: `∅ > ${Ph.renderSeg(v)} / C_C#`,
        applyWord: w => { const n = w.length; return (n > 2 && isC(w[n - 1]) && isC(w[n - 2]) && !w[n - 1].syl && !w[n - 2].syl) ? [...w.slice(0, n - 1), clone(v), w[n - 1]] : w; },
      });
    })(),
  },
  {
    id: 'syllabic-resonants', family: 'vocalization', weight: 12,
    build: (L, rng) => {
      if (!has(L.inv, s => isC(s) && s.syl)) return null;
      const v = pick(rng, [V(3, 'c', false), V(0, 'b', true), V(1, 'f', false), V(1, 'b', true), V(0, 'f', false)]);
      const vs = Ph.renderSeg(v);
      const order = pick(rng, ['before', 'before', 'after']);
      const nasalsLose = !!(rng() < 0.4 && v.h === 3);
      return customRule({
        id: 'syllabic-resonants', family: 'vocalization', name: `Syllabic resonants become ${order === 'before' ? vs + 'R' : 'R' + vs}${nasalsLose ? ' (nasals > ' + vs + ')' : ''}`,
        desc: `Syllabic r, l, m, n develop a full vowel ${vs}${nasalsLose ? '; syllabic nasals turn into plain ' + vs + ' (as in Greek and Sanskrit a from *n̩)' : ''}.`,
        notation: `R̩ > ${order === 'before' ? vs + 'R' : 'R' + vs}${nasalsLose ? ` ; N̩ > ${vs}` : ''}`,
        applyWord: w => {
          if (!w.some(s => isC(s) && s.syl)) return w;
          const o = [];
          for (const s of w) {
            if (isC(s) && s.syl) {
              const vv = clone(v); vv.stress = !!s.stress;
              const c = clone(s); c.syl = false; c.stress = false;
              if (nasalsLose && s.manner === 'nasal') o.push(vv);
              else if (order === 'before') o.push(vv, c); else o.push(c, vv);
            } else o.push(s);
          }
          return o;
        },
      });
    },
  },

  // ===== Vowels =====
  {
    id: 'monophthongization', family: 'vowel', weight: 5,
    build: (L) => L.diphthongs && customRule({
      id: 'monophthongization', family: 'vowel', name: 'Monophthongization',
      desc: 'Diphthongs collapse into long vowels: aj > eː, aw > oː, ej > iː, ow > uː (as in Latin, Sanskrit, Greek).',
      notation: 'Vj > Vː[front] ; Vw > Vː[back]',
      applyWord: w => {
        const o = []; let ch = false;
        for (let i = 0; i < w.length; i++) {
          const s = w[i], n = at(w, i + 1);
          if (isV(s) && isGlide(n) && !isV(at(w, i + 2))) {
            const m = clone(s); const front = n.place === 'pal';
            if (front) { m.h = Math.max(s.h === 3 ? 1 : s.h - 1, 0); m.b = 'f'; m.r = s.r && s.b === 'b' ? true : false; if (s.b === 'b' && s.r) { m.r = true; } }
            else { m.h = Math.max(s.h === 3 ? 1 : s.h - 1, 0); m.b = 'b'; m.r = true; }
            m.long = true; o.push(m); i++; ch = true; continue;
          }
          o.push(s);
        }
        return ch ? o : w;
      },
    }),
  },
  {
    id: 'vowel-merger', family: 'vowel', weight: 4,
    build: (L, rng) => {
      const vs = L.inv.filter(s => isV(s) && !s.long && !s.nas);
      if (vs.length < 4) return null;
      // merge a vowel into its nearest neighbour
      const a = pick(rng, vs);
      let best = null, bd = 99;
      for (const b of vs) { if (b === a) continue; const d = Ph.distance(a, b); if (d < bd) { bd = d; best = b; } }
      if (!best) return null;
      const ak = Ph.phonemeKey(a), bk = Ph.phonemeKey(best);
      return segRule({
        id: 'vowel-merger', family: 'vowel', name: `${ak} merges with ${bk}`,
        desc: `The vowel ${ak} becomes ${bk} everywhere.`,
        target: s => isV(s) && Ph.phonemeKey(s) === ak, change: s => Object.assign(s, { h: best.h, b: best.b, r: best.r }), env: E.any,
      });
    },
  },
  {
    id: 'indo-iranian-merger', family: 'vowel', weight: 1,
    build: (L) => {
      const mids = L.inv.filter(s => isV(s) && s.h === 1 && s.b !== 'c');
      if (mids.length < 2 || !has(L.inv, s => isV(s) && s.h === 3)) return null;
      return segRule({
        id: 'indo-iranian-merger', family: 'vowel', name: 'e and o merge into a',
        desc: 'The mid vowels e and o fall together with a (as in Indo-Iranian).',
        target: s => isV(s) && s.h === 1 && s.b !== 'c', change: s => Object.assign(s, { h: 3, b: 'c', r: false }), env: E.any,
      });
    },
  },
  {
    id: 'length-loss', family: 'vowel', weight: 3,
    build: (L) => has(L.inv, s => isV(s) && s.long) && segRule({
      id: 'length-loss', family: 'vowel', name: 'Loss of vowel length', desc: 'Long and short vowels merge.',
      target: s => isV(s) && s.long, change: s => { s.long = false; return s; }, env: E.any,
    }),
  },
  {
    id: 'long-vowel-shift', family: 'chain-shift', weight: 2,
    build: (L) => L.inv.filter(s => isV(s) && s.long).length >= 3 && customRule({
      id: 'long-vowel-shift', family: 'chain-shift', name: 'Long vowel chain shift',
      desc: 'Long vowels each rise one step, and the high long vowels break into diphthongs (like the English Great Vowel Shift).',
      notation: 'iː uː > ej ow ; eː oː > iː uː ; ɛː ɔː > eː oː ; aː > ɛː',
      applyWord: w => {
        let ch = false; const o = [];
        for (const s of w) {
          if (isV(s) && s.long) {
            ch = true;
            if (s.h === 0) { const a = clone(s); a.long = false; a.h = 1; const g = { t: 'C', place: s.b === 'b' ? 'lab' : 'pal', manner: 'approx', voice: true }; o.push(a, g); continue; }
            const a = clone(s); a.h -= 1; if (s.h === 3 && s.b === 'c') { a.b = 'f'; a.h = 2; } o.push(a); continue;
          }
          o.push(s);
        }
        return ch ? o : w;
      },
    }),
  },
  {
    id: 'reduction', family: 'erosion', weight: 4,
    build: (L) => L.unstressedFull && segRule({
      id: 'reduction', family: 'erosion', name: 'Unstressed vowels reduce to ə',
      desc: 'Vowels in unstressed syllables lose their quality (as in English and Old English endings).',
      target: s => isV(s) && !(s.h === 1 && s.b === 'c'), change: s => Object.assign(s, { h: 1, b: 'c', r: false, long: false, nas: false }),
      env: (w, i) => !w[i].stress && w.filter(isNuc).length > 1, envText: '[-stress]',
    }),
  },
  {
    id: 'apocope', family: 'erosion', weight: 5,
    build: (L) => L.finalVowels && customRule({
      id: 'apocope', family: 'erosion', name: 'Loss of final unstressed vowels',
      desc: 'Short unstressed vowels at the end of a word drop off (as in Old French, Romanian, many Germanic languages).',
      notation: 'V[-stress, -long] > ∅ / _#',
      applyWord: w => {
        const n = w.length; const s = w[n - 1];
        if (isV(s) && !s.stress && !s.long && w.slice(0, -1).some(isNuc)) {
          const o = w.slice(0, -1);
          // avoid leaving a final glide
          return o;
        }
        return w;
      },
    }),
  },
  {
    id: 'syncope', family: 'erosion', weight: 3,
    build: (L) => L.longWords && customRule({
      id: 'syncope', family: 'erosion', name: 'Syncope of unstressed medial vowels',
      desc: 'A short unstressed vowel between two single consonants in the middle of a long word drops out (as in Latin oculus > Italian occhio).',
      notation: 'V[-stress] > ∅ / VC_CV',
      applyWord: w => {
        for (let i = 2; i < w.length - 2; i++) {
          const s = w[i];
          if (isV(s) && !s.stress && !s.long && isC(w[i - 1]) && isC(w[i + 1]) && isV(w[i - 2]) && isV(w[i + 2]) && w.filter(isNuc).length >= 3) {
            return [...w.slice(0, i), ...w.slice(i + 1)];
          }
        }
        return w;
      },
    }),
  },
  {
    id: 'umlaut', family: 'vowel', weight: 3,
    build: (L) => L.hasBackVowels && customRule({
      id: 'umlaut', family: 'vowel', name: 'i-umlaut',
      desc: 'A back vowel moves to the front when i or j follows in the next syllable (as in German Mann > Männer, English foot > feet).',
      notation: 'V[back] > V[front] / _C(C)i',
      applyWord: w => {
        let ch = false;
        const o = w.map((s, i) => {
          if (!(isV(s) && s.b === 'b')) return s;
          let j = i + 1; while (j < w.length && isC(w[j]) && !(w[j].place === 'pal' && w[j].manner === 'approx')) j++;
          const n = at(w, j);
          if (j > i + 1 && j <= i + 3 && n && ((isV(n) && n.b === 'f' && n.h === 0) || (isC(n) && n.place === 'pal' && n.manner === 'approx'))) {
            ch = true; const c = clone(s); c.b = 'f'; return c;
          }
          return s;
        });
        return ch ? o : w;
      },
    }),
  },
  {
    id: 'u-fronting', family: 'vowel', weight: 1.5,
    build: (L) => has(L.inv, s => isV(s) && s.h === 0 && s.b === 'b' && s.r) && segRule({
      id: 'u-fronting', family: 'vowel', name: 'u becomes y', desc: 'The high back rounded vowel moves to the front (as in French, Dutch, Attic Greek).',
      target: s => isV(s) && s.h === 0 && s.b === 'b' && s.r, change: s => { s.b = 'f'; return s; }, env: E.any,
    }),
  },
  {
    id: 'unrounding', family: 'vowel', weight: 3,
    build: (L) => has(L.inv, s => isV(s) && s.b === 'f' && s.r) && segRule({
      id: 'unrounding', family: 'vowel', name: 'Front rounded vowels unround', desc: 'y and ø become i and e (as in Middle English, Yiddish, Greek).',
      target: s => isV(s) && s.b === 'f' && s.r, change: s => { s.r = false; return s; }, env: E.any,
    }),
  },
  {
    id: 'vowel-nasalization', family: 'vowel', weight: 2,
    build: (L) => L.vowelNasalCoda && customRule({
      id: 'vowel-nasalization', family: 'vowel', name: 'Vowel nasalization',
      desc: 'A vowel followed by a nasal consonant in the same syllable becomes a nasal vowel, and the consonant disappears (as in French, Portuguese).',
      notation: 'VN > Ṽ / _{C,#}',
      applyWord: w => {
        const o = []; let ch = false;
        for (let i = 0; i < w.length; i++) {
          const s = w[i];
          if (isC(s) && s.manner === 'nasal' && !s.syl && isV(o[o.length - 1]) && E.beforeCorEnd(w, i) && o.length) {
            const p = clone(o.pop()); p.nas = true; o.push(p); ch = true; continue;
          }
          o.push(s);
        }
        return ch ? o : w;
      },
    }),
  },
  {
    id: 'breaking', family: 'vowel', weight: 2,
    build: (L) => has(L.inv, s => isV(s) && s.h === 2 && !s.long) && customRule({
      id: 'breaking', family: 'vowel', name: 'Stressed ɛ ɔ break into je wo',
      desc: 'Stressed open-mid vowels become rising diphthongs (as in Latin petra > Spanish piedra, bonus > bueno).',
      notation: 'ɛ ɔ > je we / [+stress]',
      applyWord: w => {
        let ch = false; const o = [];
        for (const s of w) {
          if (isV(s) && s.h === 2 && !s.long && s.stress && s.b !== 'c') {
            ch = true;
            const g = { t: 'C', place: s.b === 'f' ? 'pal' : 'lab', manner: 'approx', voice: true };
            o.push(g, V(1, 'f', false, { stress: true }));
            continue;
          }
          o.push(s);
        }
        return ch ? o : w;
      },
    }),
  },
  {
    id: 'open-syllable-lengthening', family: 'vowel', weight: 2,
    build: (L) => has(L.inv, s => isV(s) && !s.long) && L.stressRule !== 'free_' && customRule({
      id: 'open-syllable-lengthening', family: 'vowel', name: 'Lengthening in stressed open syllables',
      desc: 'Short stressed vowels followed by a single consonant and a vowel become long (as in Middle English and Italian).',
      notation: 'V[+stress] > Vː / _CV',
      applyWord: w => {
        let ch = false; const o = w.map((s, i) => {
          if (isV(s) && s.stress && !s.long && isC(at(w, i + 1)) && isV(at(w, i + 2))) { ch = true; const c = clone(s); c.long = true; return c; }
          return s;
        });
        return ch ? o : w;
      },
    }),
  },
  {
    id: 'high-lowering', family: 'vowel', weight: 2,
    build: (L) => has(L.inv, s => isV(s) && s.h === 0 && !s.long && s.b !== 'c') && segRule({
      id: 'high-lowering', family: 'vowel', name: 'Short i u lower to e o',
      desc: 'Short high vowels open up and merge with mid vowels (as in Latin > Western Romance).',
      target: s => isV(s) && s.h === 0 && !s.long && s.b !== 'c', change: s => { s.h = 1; return s; }, env: E.any,
    }),
  },
  {
    id: 'final-raising', family: 'vowel', weight: 2,
    build: (L) => L.finals.some(s => isV(s) && s.h === 1 && s.b !== 'c') && segRule({
      id: 'final-raising', family: 'vowel', name: 'Final e o raise to i u',
      desc: 'Mid vowels at the end of a word rise (as in Portuguese, Sicilian, Bulgarian).',
      target: s => isV(s) && s.h === 1 && s.b !== 'c' && !s.stress, change: s => { s.h = 0; return s; }, env: E.final, envText: '_#',
    }),
  },
  {
    id: 'hiatus-glide', family: 'vowel', weight: 3,
    build: (L) => L.hiatus && customRule({
      id: 'hiatus-glide', family: 'vowel', name: 'High vowels before vowels become glides',
      desc: 'An unstressed i or u directly before another vowel turns into j or w (as in Latin filius > Spanish hijo, via filjo).',
      notation: 'i u > j w / _V',
      applyWord: w => {
        let ch = false; const o = w.map((s, i) => {
          if (isV(s) && s.h === 0 && !s.stress && isV(at(w, i + 1)) && w.filter(isNuc).length > 1) { ch = true; return { t: 'C', place: s.b === 'b' ? 'lab' : 'pal', manner: 'approx', voice: true }; }
          return s;
        });
        return ch ? o : w;
      },
    }),
  },
  {
    id: 'hiatus-loss', family: 'vowel', weight: 2,
    build: (L) => L.hiatus && customRule({
      id: 'hiatus-loss', family: 'vowel', name: 'Vowel contraction',
      desc: 'Two vowels in a row contract into one long vowel (keeping the quality of the stressed one).',
      notation: 'V₁V₂ > Vː',
      applyWord: w => {
        const o = []; let ch = false;
        for (let i = 0; i < w.length; i++) {
          const s = w[i], n = at(w, i + 1);
          if (isV(s) && isV(n)) { const keep = clone(n.stress ? n : s); keep.long = true; keep.stress = !!(s.stress || n.stress); o.push(keep); i++; ch = true; continue; }
          o.push(s);
        }
        return ch ? o : w;
      },
    }),
  },

  // ===== Changes common outside Indo-European (added 2026-11-30) =====
  {
    // l/r, Proto-Austronesian *C/*t, Dravidian ḻ > ɭ/j/ɾ: a rarer consonant merges with its nearest neighbour
    id: 'consonant-merger', family: 'merger', weight: 3,
    build: (L, rng) => {
      const cons = L.inv.filter(x => isC(x) && !x.syl);
      if (cons.length < 6) return null;
      const rare = cons.filter(x => x._n <= Math.max(3, 0.6 * cons.reduce((a, b) => a + b._n, 0) / cons.length));
      const pairs = [];
      for (const a of rare) for (const b of cons) if (a !== b && b._n >= a._n) { const d = Ph.distance(a, b); if (d <= 1.4) pairs.push({ a, b, w: 1 / (0.2 + d) }); }
      if (!pairs.length) return null;
      const t = pairs.length === 1 ? pairs[0] : pairs[Math.floor(rng() * pairs.length)];
      const ka = Ph.phonemeKey(t.a), kb = Ph.phonemeKey(t.b);
      return segRule({
        id: 'consonant-merger', family: 'merger', name: `${ka} merges with ${kb}`,
        desc: `The rarer consonant ${ka} falls together with its closest neighbour ${kb} (like l and r in many languages, or Proto-Austronesian *C and *t in the Philippines).`,
        target: s => isC(s) && Ph.phonemeKey(Object.assign(clone(s), { stress: false })) === ka,
        change: s => { const n = clone(t.b); delete n._n; n.stress = s.stress; return n; }, env: E.any,
      });
    },
  },
  {
    id: 'metathesis', family: 'metathesis', weight: 1.5,
    build: (L, rng) => {
      // either a consonant cluster swaps (sk > ks), or (Telugu–Kui) #CVL- > #CLV- with a liquid or retroflex
      const mode = rng() < 0.5 ? 'cluster' : 'onset';
      if (mode === 'onset') {
        const isL = s => isC(s) && !s.syl && (s.manner === 'trill' || s.manner === 'tap' || s.manner === 'lat' || s.place === 'retro');
        if (!L.inv.some(isL)) return null;
        return customRule({
          id: 'metathesis', family: 'metathesis', name: 'Liquids move into the first syllable\'s onset',
          desc: 'A liquid or retroflex after the first vowel jumps in front of it: CVL- > CLV- (as in Telugu–Kui, and Slavic *gord- > grad).',
          notation: '#CVL > #CLV / _C',
          applyWord: w => (w.length >= 4 && isC(w[0]) && !w[0].syl && isV(w[1]) && isL(w[2]) && isC(w[3]) && !w[3].syl) ? [w[0], w[2], w[1], ...w.slice(3)] : w,
        });
      }
      // the first sibilant–stop cluster the rule meets becomes the one that swaps, across the whole lexicon
      const pairKey = (a, b) => Ph.phonemeKey(a) + Ph.phonemeKey(b);
      let target = null;
      return customRule({
        id: 'metathesis', family: 'metathesis', name: 'Consonant clusters swap', desc: 'Two consonants side by side change places (as in Old English ascian > ask, Spanish peligro < periculum).',
        notation: 'C₁C₂ > C₂C₁',
        applyWord: w => {
          if (!target) {
            for (let i = 0; i + 1 < w.length; i++) if (isObs(w[i]) && isObs(w[i + 1]) && (w[i].manner === 'fric') !== (w[i + 1].manner === 'fric')) { target = pairKey(w[i], w[i + 1]); break; }
            if (!target) return w;
          }
          for (let i = 0; i + 1 < w.length; i++) if (isC(w[i]) && isC(w[i + 1]) && pairKey(w[i], w[i + 1]) === target) { const o = w.slice(); o[i] = w[i + 1]; o[i + 1] = w[i]; return o; }
          return w;
        },
      });
    },
  },
  {
    // Telugu and Kannada add -u to consonant-final words; Malagasy and many Bantu loans add -a or -i
    id: 'final-vowel', family: 'epenthesis', weight: 2.5,
    build: (L, rng) => {
      if (L.finalCRatio < 0.25) return null;
      const vs = L.inv.filter(x => isV(x) && !x.long && !x.nas && (x.h === 0 || x.h === 3 || (x.h === 1 && x.b === 'c')));
      if (!vs.length) return null;
      const v = Object.assign(clone(pick(rng, vs)), { stress: false }); delete v._n;
      const vk = Ph.renderSeg(v);
      return customRule({
        id: 'final-vowel', family: 'epenthesis', name: `A final ${vk} is added to consonant-final words`,
        desc: `Words that end in a consonant get a vowel ${vk} at the end (as Telugu and Kannada added -u, and Malagasy -a).`,
        notation: `∅ > ${vk} / C_#`,
        applyWord: w => isC(w[w.length - 1]) && !w[w.length - 1].syl ? [...w, clone(v)] : w,
      });
    },
  },
  {
    // Dravidian, Germanic a-umlaut: high vowels lower before a low vowel in the next syllable
    id: 'height-harmony', family: 'vowel', weight: 2,
    build: (L) => L.inv.some(x => isV(x) && x.h === 0) && L.inv.some(x => isV(x) && x.h === 3) && customRule({
      id: 'height-harmony', family: 'vowel', name: 'i u lower to e o before a',
      desc: 'A high vowel is lowered when the next syllable has a low vowel (as in Dravidian, and Germanic *wiraz > Old English wer).',
      notation: 'i u > e o / _C(C)a',
      applyWord: w => {
        let ch = false;
        const o = w.map((s, i) => {
          if (!(isV(s) && s.h === 0)) return s;
          let j = i + 1; while (j < w.length && isC(w[j]) && !w[j].syl) j++;
          if (j > i + 1 && j <= i + 3 && isV(w[j]) && w[j].h === 3) { ch = true; const c = clone(s); c.h = 1; return c; }
          return s;
        });
        return ch ? o : w;
      },
    }),
  },
  {
    // Kannada p- > h-, Celtic and Japanese p > f > h: one step at a time, at the start of a word
    id: 'initial-p-weakening', family: 'lenition', weight: 2,
    build: (L, rng) => {
      const hasP = L.inv.some(x => isC(x) && x.place === 'lab' && x.manner === 'stop' && !x.voice);
      const hasF = L.inv.some(x => isC(x) && (x.place === 'lab' || x.place === 'labdent') && x.manner === 'fric' && !x.voice);
      if (hasF && (!hasP || rng() < 0.5)) return segRule({
        id: 'initial-p-weakening', family: 'lenition', name: 'Initial f becomes h', desc: 'f (or ɸ) at the start of a word weakens to h (as in Kannada, Old Japanese, Spanish hacer < facere).',
        target: s => isC(s) && (s.place === 'lab' || s.place === 'labdent') && s.manner === 'fric' && !s.voice,
        change: s => Object.assign(s, { place: 'glot', manner: 'fric', voice: false }), env: E.initial, envText: '#_',
      });
      return hasP && segRule({
        id: 'initial-p-weakening', family: 'lenition', name: 'Initial p becomes f', desc: 'p at the start of a word becomes a fricative (the first step of p > f > h, as in Kannada and Celtic).',
        target: s => isC(s) && s.place === 'lab' && s.manner === 'stop' && !s.voice, change: s => Object.assign(s, { manner: 'fric', place: 'labdent' }), env: E.initial, envText: '#_',
      });
    },
  },
  {
    // Polynesian: k > ʔ everywhere (Hawaiian, Samoan), then t > k fills the gap (Hawaiian)
    id: 'polynesian-shift', family: 'place', weight: 1.5,
    build: (L) => {
      const hasK = L.inv.some(x => isC(x) && x.place === 'vel' && x.manner === 'stop' && !x.voice && !x.asp);
      const hasT = L.inv.some(x => isC(x) && (x.place === 'alv' || x.place === 'dent') && x.manner === 'stop' && !x.voice && !x.asp);
      if (hasK) return segRule({
        id: 'polynesian-shift', family: 'place', name: 'k becomes ʔ', desc: 'k weakens to a glottal stop everywhere (as in Hawaiian and Samoan).',
        target: s => isC(s) && s.place === 'vel' && s.manner === 'stop' && !s.voice && !s.asp, change: s => Object.assign(s, { place: 'glot', labz: false, palz: false }), env: E.any,
      });
      return hasT && segRule({
        id: 'polynesian-shift', family: 'place', name: 't becomes k', desc: 'With no k left, t moves back to k (as in Hawaiian, where Proto-Polynesian *tapu became kapu).',
        target: s => isC(s) && (s.place === 'alv' || s.place === 'dent') && s.manner === 'stop' && !s.voice && !s.asp, change: s => Object.assign(s, { place: 'vel' }), env: E.any,
      });
    },
  },
  {
    // Indo-Aryan, Swedish, Norwegian: r + coronal fuse into a retroflex
    id: 'retroflexion', family: 'assimilation', weight: 2,
    build: (L) => L.inv.some(x => isC(x) && (x.manner === 'trill' || x.manner === 'tap')) && customRule({
      id: 'retroflexion', family: 'assimilation', name: 'r + t d n l s fuse into retroflexes',
      desc: 'An r before a dental or alveolar consonant merges with it into a retroflex (as in Swedish and Norwegian rt > ʈ, and in Indo-Aryan).',
      notation: 'r + [coronal] > [retroflex]',
      applyWord: w => {
        let ch = false; const o = [];
        for (let i = 0; i < w.length; i++) {
          const s = w[i], n = w[i + 1];
          if (isC(s) && !s.syl && (s.manner === 'trill' || s.manner === 'tap') && isC(n) && !n.syl && (n.place === 'alv' || n.place === 'dent') && n.manner !== 'trill' && n.manner !== 'tap') {
            const r = clone(n); r.place = 'retro'; o.push(r); i++; ch = true; continue;
          }
          o.push(s);
        }
        return ch ? o : w;
      },
    }),
  },
  {
    // Oceanic and Bantu: a nasal before a voiced stop becomes part of it (ᵐb ⁿd ᵑg)
    id: 'prenasalization', family: 'assimilation', weight: 1.5,
    build: () => customRule({ // rejected by the engine when no word has a nasal + voiced stop
      id: 'prenasalization', family: 'assimilation', name: 'Nasal + voiced stop become prenasalized stops',
      desc: 'A nasal and a following voiced stop merge into one prenasalized consonant, ᵐb ⁿd ᵑg (as in Fijian, Proto-Oceanic and many Bantu languages).',
      notation: 'N + D > ᴺD',
      applyWord: w => {
        let ch = false; const o = [];
        for (let i = 0; i < w.length; i++) {
          const s = w[i], n = w[i + 1];
          if (isC(s) && s.manner === 'nasal' && !s.syl && isC(n) && n.manner === 'stop' && n.voice && !n.prenas) { const p = clone(n); p.prenas = true; o.push(p); i++; ch = true; continue; }
          o.push(s);
        }
        return ch ? o : w;
      },
    }),
  },

  // ===== Common changes the catalog lacked, found by counting Index Diachronica (2026-11-30) =====
  {
    id: 'raising', family: 'vowel', weight: 2.5,
    build: (L, rng) => {
      const mids = L.inv.filter(x => isV(x) && (x.h === 1 || x.h === 2) && x.b !== 'c');
      if (!mids.length) return null;
      const lng = rng() < 0.5 && mids.some(x => x.long);
      const pickLong = lng ? s => !!s.long : s => !s.long;
      return segRule({
        id: 'raising', family: 'vowel', name: `${lng ? 'Long m' : 'M'}id vowels rise`, desc: `${lng ? 'Long m' : 'M'}id vowels move up one step: e o > i u, ɛ ɔ > e o (as in Modern Greek, Ancient Greek ē > ī).`,
        target: s => isV(s) && (s.h === 1 || s.h === 2) && s.b !== 'c' && pickLong(s), change: s => { s.h -= 1; return s; }, env: E.any,
      });
    },
  },
  {
    id: 'lowering', family: 'vowel', weight: 1.5,
    build: (L) => L.inv.some(x => isV(x) && x.h === 1 && x.b !== 'c') && segRule({
      id: 'lowering', family: 'vowel', name: 'e o open to ɛ ɔ', desc: 'Close-mid vowels open up (as in many Romance and Slavic varieties).',
      target: s => isV(s) && s.h === 1 && s.b !== 'c', change: s => { s.h = 2; return s; }, env: E.any,
    }),
  },
  {
    id: 'backing', family: 'vowel', weight: 1,
    build: (L) => L.inv.some(x => isV(x) && x.b === 'c' && x.h >= 2) && segRule({
      id: 'backing', family: 'vowel', name: 'a moves back to ɑ', desc: 'The low central vowel moves back (as in British English bath, Hungarian a).',
      target: s => isV(s) && s.b === 'c' && s.h === 3, change: s => { s.b = 'b'; return s; }, env: E.any,
    }),
  },
  {
    // the commonest kind of loss in the data: a consonant between vowels weakens to nothing
    id: 'intervocalic-loss', family: 'lenition', weight: 3,
    build: (L, rng) => {
      const classes = [['voiced stops and fricatives', s => isObs(s) && s.voice && s.manner !== 'affr'], ['g ɣ', s => isC(s) && s.place === 'vel' && s.voice && (s.manner === 'stop' || s.manner === 'fric')], ['h', s => isC(s) && s.place === 'glot'], ['w j', s => Ph.isGlide(s)], ['d ð', s => isC(s) && (s.place === 'dent' || s.place === 'alv') && s.voice && (s.manner === 'stop' || s.manner === 'fric')]];
      const opts = classes.filter(([, p]) => L.inv.some(p));
      if (!opts.length) return null;
      const [nm, pred] = pick(rng, opts);
      return segRule({ id: 'intervocalic-loss', family: 'lenition', name: `Loss of ${nm} between vowels`, desc: `${nm} disappear between vowels (as Latin -d- and -g- in Spanish and French, Greek *s and *j).`, target: pred, change: () => null, env: E.VV, envText: 'V_V' });
    },
  },
  {
    id: 'fortition', family: 'fortition', weight: 1.5,
    build: (L) => L.inv.some(x => isC(x) && x.manner === 'fric' && x.voice && x.place !== 'glot') && segRule({
      id: 'fortition', family: 'fortition', name: 'Voiced fricatives harden to stops', desc: 'β ð ɣ (and v z) become stops b d g at the start of a word (as in Spanish and Modern Greek after nasals, and in many Austronesian languages).',
      target: s => isC(s) && s.manner === 'fric' && s.voice && ['lab', 'labdent', 'dent', 'vel', 'pal'].includes(s.place),
      change: s => { s.manner = 'stop'; if (s.place === 'labdent') s.place = 'lab'; if (s.place === 'dent') s.place = 'alv'; return s; }, env: E.initial, envText: '#_',
    }),
  },
  {
    id: 'devoicing', family: 'erosion', weight: 1.5,
    build: (L) => L.inv.some(x => isObs(x) && x.voice) && segRule({
      id: 'devoicing', family: 'erosion', name: 'Voiced stops lose voicing next to voiceless sounds', desc: 'A voiced obstruent becomes voiceless before a voiceless consonant (regressive assimilation, as in Russian and Dutch).',
      target: s => isObs(s) && s.voice, change: s => { s.voice = false; return s; }, env: (w, i) => isObs(w[i + 1]) && !w[i + 1].voice, envText: '_[−voice]',
    }),
  },

  // ===== Changes that replace or remove whole sounds (added 2026-11-30) =====
  // Most changes above are conditioned, so a language's commonest sounds survive in most words
  // and the inventory carries forward. These two move or remove whole phonemes.
  {
    // the "consonant-other", voicing, fronting and depalatalization rules of Index Diachronica:
    // one sound moves one feature step, usually everywhere (Hungarian s > ʃ, French u > y, Latin w > v ...)
    id: 'sound-shift', family: 'shift', weight: 4,
    build: (L, rng) => {
      const src = L.inv.filter(x => !x.syl && !x.prenas && x._n >= 3);
      if (!src.length) return null;
      const typ = L.typ || (() => 1);
      const have = new Set(L.inv.map(Ph.phonemeKey));
      for (let tries = 0; tries < 6; tries++) {
        const a = weightedPick(rng, src.map(x => ({ x, w: Math.sqrt(x._n) }))).x;
        const opts = neighbours(a).map(b => { const k = Ph.phonemeKey(b); return { b, k, w: (have.has(k) ? 0.25 : 1) * typ(k) }; }).filter(o => o.w > 0);
        if (!opts.length) continue;
        const { b, k } = weightedPick(rng, opts);
        const ak = Ph.phonemeKey(a);
        const envs = [['any', E.any, '', 6], ['initial', E.initial, '#_', 1], ['VV', E.VV, 'V_V', 1], ['final', E.final, '_#', 1], ['beforeC', E.beforeC, '_C', 1]];
        const [envId, env, envText] = weightedPick(rng, envs.map(e => ({ e, w: e[3] }))).e;
        const where = { any: '', initial: ' at the start of a word', VV: ' between vowels', final: ' at the end of a word', beforeC: ' before a consonant' }[envId];
        const into = b.t === 'V' ? Object.assign(clone(b), { long: !!b.long, nas: !!b.nas }) : b;
        return segRule({
          id: 'sound-shift', family: 'shift', name: `${ak} becomes ${k}${where}`,
          desc: `${ak} shifts to ${k}${where}${have.has(k) ? `, merging with the ${k} the language already has` : envId === 'any' ? ', so the language loses ' + ak + ' and gains a new sound' : ''} (like Hungarian s > ʃ, French u > y, Latin w > v).`,
          target: s => Ph.phonemeKey(Object.assign(clone(s), { stress: false })) === ak,
          change: s => { const n = clone(into); delete n._n; n.stress = s.stress; return n; }, env, envText,
        });
      }
      return null;
    },
  },
  {
    // a sound that has become a rare leftover is absorbed by its nearest common neighbour, so
    // remnants of earlier conditioned changes (and loans) do not pile up into a huge inventory
    id: 'marginal-merger', family: 'merger', weight: 1.5, structural: true,
    build: (L, rng, which) => {
      if (!L.marginal || !L.marginal.length) return null;
      const a = which || pick(rng, L.marginal);
      let best = null, bd = 99;
      for (const b of L.inv) {
        if (b === a || b.t !== a.t || b._n < 4 * a._n || !!b.syl !== !!a.syl) continue;
        const d = Ph.distance(a, b) - 0.3 * Math.log((L.typ || (() => 1))(Ph.phonemeKey(b)) + 0.01);
        if (d < bd) { bd = d; best = b; }
      }
      if (!best || bd > 4) return null;
      const ak = Ph.phonemeKey(a), bk = Ph.phonemeKey(best);
      const merge = segRule({
        id: 'marginal-merger', family: 'merger', name: `Rare ${ak} merges with ${bk}`,
        desc: `${ak} has become rare in the language, and the words that still have it switch to the similar, common ${bk}.`,
        target: s => Ph.keyOf(s) === ak,
        change: s => { const n = clone(best); delete n._n; n.stress = s.stress; return n; }, env: E.any,
      }), all = merge.applyWord;
      merge.applyWord = w => Ph.keysOf(w).includes(ak) ? all(w) : w; // few words have it
      return merge;
    },
  },

  // ===== Prosody =====
  {
    id: 'stress-shift', family: 'prosody', weight: 1.5,
    build: (L, rng) => {
      const opts = ['initial', 'penult', 'final'].filter(r => r !== L.stressRule);
      const r = pick(rng, opts);
      const lbl = { initial: 'the first syllable', penult: 'the second-to-last syllable', final: 'the last syllable' }[r];
      return customRule({
        id: 'stress-shift', family: 'prosody', name: `Stress moves to ${lbl}`,
        desc: `Stress becomes fixed on ${lbl} of every word (as when Germanic fixed stress on the root's first syllable).`,
        notation: `stress > ${r}`,
        newStressRule: r,
        applyWord: w => Ph.applyStress(w.map(clone), r),
      });
    },
  },
];

if (typeof module !== 'undefined') module.exports = { CATALOG, E, ENV_TEXT }; else window.PaniniChanges = { CATALOG, E, ENV_TEXT };
