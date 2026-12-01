// Panini — sound change drawn from the measured change table (src/changetable.js, built by
// tools/build-change-table.js from ancestor–descendant word pairs).
//
// A cell is a sound in a context: the class of the sound before and after it (# word edge,
// C consonant, F front vowel or j, V any other vowel), with ' before a stressed vowel. Each cell
// has a hazard (chance per century that the sound changes there) and the outcomes it changes
// into. Each century every cell the language has can fire; a fired cell becomes one regular rule
// that also covers the sound's other contexts where the same outcome is about as likely, and the
// sound's voicing partner where the table shows the partner changing the same way.
const Ph = (typeof require !== 'undefined') ? require('./phonology.js') : window.PaniniPhon;

// ---------- contexts (shared with tools/measure-changes.js) ----------
const cls = x => !x ? '#' : Ph.isV(x) ? (x.b === 'f' ? 'F' : 'V') : (Ph.isGlide(x) && x.place === 'pal') ? 'F' : 'C';
function ctxOf(w, i, len) {
  const s = w[i];
  const stress = s.t === 'V' ? (s.stress || w.filter(Ph.isNuc).length === 1 ? "'" : '') : '';
  return `${stress}${cls(w[i - 1])}_${cls(w[i + len])}`;
}
// segments are replaced, never edited, once in a word (stress aside, which the key ignores), so keys can be cached
const KEY = new WeakMap();
const keyOf = s => { let k = KEY.get(s); if (k === undefined) { k = Ph.phonemeKey(Object.assign({}, s, { stress: false })); KEY.set(s, k); } return k; };
const seqKey = (w, i, len) => { let k = ''; for (let j = i; j < i + len; j++) k += keyOf(w[j]); return k; };

// ---------- the table, with back-off ----------
let DATA = null;
function data() {
  if (DATA) return DATA;
  // under Node, PANINI_CHANGE_TABLE can name another table file (tools/fit-table.js's held-out test)
  const alt = typeof process !== 'undefined' && process.env && process.env.PANINI_CHANGE_TABLE;
  const src = (typeof require !== 'undefined') ? (() => { try { return require(alt || './changetable.js').CHANGE_TABLE; } catch (_) { return null; } })() : (window.PaniniChangeTable || {}).CHANGE_TABLE;
  DATA = src || null;
  return DATA;
}
const FEATS = ['place', 'manner', 'voice', 'h', 'b', 'r', 'long', 'nas', 'asp', 'palz', 'labz', 't'];
// carry an outcome measured on sound `from` over to sound `to` by its feature difference
function transfer(from, to, outKey) {
  if (outKey === '∅') return '∅';
  const o = Ph.parse(outKey).segs, f = Ph.parse(from).segs[0];
  if (o.length !== 1 || !f) return null;
  const d = {}; for (const k of FEATS) if (o[0][k] !== f[k]) d[k] = o[0][k];
  if (d.t) return null;
  const n = Object.assign({}, Ph.parse(to).segs[0], d);
  const r = Ph.renderSeg(n, false);
  return /[?̠̟̬̊]/.test(r) ? null : r;
}
// the cell for sound `a` in context `ctx`: the family's, else all families', else the nearest
// measured sound's in the same context, with its outcomes carried over by feature difference
const backoffCache = new Map();
// back-off: the nearest measured sound within this feature distance, at this fraction of its hazard
// (chosen; docs/MEASURED.md section 5)
const BACKOFF_DISTANCE = 2.5, BACKOFF_HAZARD = 0.7;
let PARSED = null;
const allParsed = () => PARSED || (PARSED = Object.entries(data().families.all.cells).map(([kk, c]) => { const [b, ctx] = kk.split('|'); const segs = Ph.parse(b).segs; return segs.length === 1 ? { b, ctx, seg: Object.assign(segs[0], { stress: false }), c } : null; }).filter(Boolean));
function cell(fam, a, ctx) {
  const T = data(); if (!T) return null;
  const F = T.families[fam] || T.families.all;
  const k = a + '|' + ctx;
  if (F.cells[k]) return F.cells[k];
  if (T.families.all.cells[k]) return T.families.all.cells[k];
  const ck = fam + '|' + k;
  if (backoffCache.has(ck)) return backoffCache.get(ck);
  let res = null;
  const segs = Ph.parse(a).segs;
  if (segs.length === 1) {
    let best = null, bd = BACKOFF_DISTANCE;
    for (const { b, ctx: bctx, seg, c } of allParsed()) {
      if (bctx !== ctx || seg.t !== segs[0].t) continue;
      const dd = Ph.distance(Object.assign({}, segs[0], { stress: false }), seg);
      if (dd < bd) { bd = dd; best = [b, c]; }
    }
    if (best) {
      const o = best[1].o.map(([b, p]) => [transfer(best[0], a, b), p]).filter(x => x[0] && x[0] !== a);
      if (o.length) res = { h: best[1].h * BACKOFF_HAZARD, o, borrowed: best[0] };
    }
  }
  backoffCache.set(ck, res);
  return res;
}

// ---------- drawing this century's rules ----------
// opportunities: every (sound, context) the lexicon has, with how many times it occurs
function opportunities(L) {
  const T = data();
  const opp = new Map();
  for (const e of L.entries.values()) {
    const w = e.form;
    for (let i = 0; i < w.length; i++) {
      for (const len of [1, 2]) {
        if (i + len > w.length) continue;
        if (len === 2 && !(Ph.isV(w[i]) && (Ph.isV(w[i + 1]) || Ph.isGlide(w[i + 1])))) continue; // diphthongs only
        const a = seqKey(w, i, len);
        if (len === 2 && !(T && T.multi && T.multi[a])) continue;
        const k = a + '|' + ctxOf(w, i, len);
        opp.set(k, (opp.get(k) || 0) + 1);
      }
    }
  }
  return opp;
}
const pickOut = (rng, o) => { const tot = o.reduce((s, x) => s + x[1], 0); let r = rng() * tot; for (const x of o) { r -= x[1]; if (r <= 0) return x[0]; } return o[o.length - 1][0]; };
function partnerOf(a) {
  const s = Ph.parse(a).segs; if (s.length !== 1 || !Ph.isObs(s[0]) || s[0].place === 'glot') return null;
  const p = Ph.renderSeg(Object.assign({}, s[0], { voice: !s[0].voice, stress: false }), false);
  return /[?̬̊]/.test(p) ? null : p;
}
const voiceShift = (out, voice) => { if (out === '∅') return out; const s = Ph.parse(out).segs; if (s.length !== 1 || !Ph.isObs(s[0])) return null; const r = Ph.renderSeg(Object.assign({}, s[0], { voice, stress: false }), false); return /[?̬̊]/.test(r) ? null : r; };

// rules that fire this century in language L, for family table `fam`, at pace `scale`.
// The returned list carries `expected`, the expected number of cells firing (for the leftover catalog's share).
function drawRules(L, fam, rng, scale) {
  if (!data()) return [];
  const opp = opportunities(L);
  const fired = [], done = new Set();
  let expected = 0; // expected number of cells firing this century
  for (const [k] of opp) {
    const [a, ctx] = k.split('|');
    const c = cell(fam, a, ctx); if (!c || !c.o.length) continue;
    const pf = 1 - Math.exp(-c.h * scale);
    expected += pf;
    if (done.has(a)) continue;
    if (rng() >= pf) continue;
    const b = pickOut(rng, c.o);
    const pb = (c.o.find(x => x[0] === b) || [0, 0])[1] * (1 - Math.exp(-c.h));
    // the rule's reach: the sound's other contexts where the same outcome is about as likely
    const ctxs = new Set([ctx]);
    for (const [k2] of opp) {
      const [a2, ctx2] = k2.split('|'); if (a2 !== a || ctx2 === ctx) continue;
      const c2 = cell(fam, a, ctx2); if (!c2) continue;
      const p2 = (c2.o.find(x => x[0] === b) || [0, 0])[1] * (1 - Math.exp(-c2.h));
      if (rng() < Math.min(1, p2 / (pb || 1e-9))) ctxs.add(ctx2);
    }
    const parts = [{ a, b, ctxs }];
    // the voicing partner, where the table shows it changing the same way
    const pa = partnerOf(a), pbOut = pa && voiceShift(b, !Ph.parse(a).segs[0].voice);
    if (pa && pbOut) {
      const pc = cell(fam, pa, ctx);
      const pp = pc ? (pc.o.find(x => x[0] === pbOut) || [0, 0])[1] : 0;
      if (pp >= 0.25 * (c.o.find(x => x[0] === b) || [0, 1])[1]) parts.push({ a: pa, b: pbOut, ctxs: new Set(ctxs) });
    }
    for (const p of parts) done.add(p.a);
    fired.push(makeRule(parts, fam));
  }
  fired.expected = expected;
  return fired;
}
const BEFORE = { '#': 'at the start of a word', C: 'after a consonant', V: 'after a vowel', F: 'after a front vowel' };
const AFTER = { '#': 'at the end of a word', C: 'before a consonant', V: 'before a vowel', F: 'before a front vowel' };
const CTX_TEXT = c => { const st = c.startsWith("'"), [b, a] = c.replace("'", '').split('_'); return `${st ? 'stressed, ' : ''}${BEFORE[b]}, ${AFTER[a]}`; };
function makeRule(parts, fam) {
  const out = new Map(parts.map(p => [p.a, { segs: p.b === '∅' ? [] : Ph.parse(p.b).segs, ctxs: p.ctxs, len: Ph.parse(p.a).segs.length }]));
  const lhs = parts.map(p => p.a).join(' '), rhs = parts.map(p => p.b).join(' ');
  const who = parts.map(p => p.a).join(' and '), lost = parts.every(p => p.b === '∅');
  const verb = lost ? (parts.length > 1 ? 'are lost' : 'is lost') : (parts.length > 1 ? 'become ' : 'becomes ') + parts.map(p => p.b === '∅' ? 'nothing' : p.b).join(' and ');
  const all = [...parts[0].ctxs];
  const envText = all.length > 3 ? `${all.length} contexts` : all.join(', ');
  return {
    inputs: [...new Set(parts.map(p => Ph.parse(p.a).segs.map(keyOf)[0]))], // the first sound of each input
    id: 'table', family: 'table', name: `${who} ${verb}${all.length <= 2 ? ' (' + all.map(CTX_TEXT).join('; ') + ')' : ''}`,
    desc: `${who} ${verb} in ${all.length === 1 ? 'one context' : all.length + ' contexts'}, drawn from changes measured in ${fam === 'all' ? 'all measured families' : 'the ' + fam + ' family'}.`,
    notation: `${lhs} > ${rhs} / ${envText}`,
    applyWord(w) {
      let ch = false; const o = [];
      for (let i = 0; i < w.length;) {
        let hit = null;
        for (const [a, r] of out) {
          if (i + r.len > w.length || seqKey(w, i, r.len) !== a) continue;
          if (r.ctxs.has(ctxOf(w, i, r.len))) { hit = r; break; }
        }
        if (!hit) { o.push(w[i]); i++; continue; }
        const stress = w[i].stress;
        hit.segs.forEach((s, j) => o.push(Object.assign({}, s, { stress: j === 0 && s.t === 'V' ? stress : false })));
        if (!hit.segs.length && stress) { /* a stressed sound dropped: stress moves by rule later */ }
        i += hit.len; ch = true;
      }
      return ch ? o : w;
    },
  };
}

const FAMILY_NAMES = () => (data() ? Object.keys(data().families) : []);
const API = { ctxOf, keyOf, cell, drawRules, opportunities, FAMILY_NAMES, data };
if (typeof module !== 'undefined') module.exports = API; else window.PaniniTableChange = API;
