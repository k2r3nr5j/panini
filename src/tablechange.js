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
const keyOf = Ph.keyOf;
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
  if (fam.startsWith('synthetic')) return synthCell(fam, a, ctx);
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

// ---------- synthetic family templates (docs/MEASURED.md section 12) ----------
// An invented or unmeasured language gets a family pattern of its own, drawn around a base (the
// Indo-European table for an Indo-European language, else all families) with the spread measured
// between real families (tools/synthetic.js): in each cell, hazard h_base · e^(μ + σz), z normal (times the
// family's pace e^p, p ~ N(0, τ), which the engine applies through the root's sound clock),
// and outcomes Dirichlet(α · mean), the mean being the base's outcome shares (1 − ν) plus, with share
// ν, what the same sound becomes in its other contexts (outcomes a family takes that the base
// doesn't have in that cell). Name: 'synthetic' or 'synthetic:<base>', then '#<seed>'; a cell is
// drawn from the seed and the cell's key, so it is the same wherever and whenever it is asked for:
// every language of a run shares one pattern (a family flavour), and a continued run keeps it.
// tau: the spread of a family's overall pace, drawn once per run as the root's sound clock (engine.js)
const SYNTH = {
  all: { mu: -0.05, sigma: 1.2, tau: 0.57, alpha: 1.25, novelty: 0.17 },              // families around all families (σ, τ fitted; μ calibrated in the engine, MEASURED.md section 12)
  'Indo-European': { mu: 0, sigma: 1.2, tau: 0.57, alpha: 1.05, novelty: 0.198 }, // Indo-European families around Indo-European (fitted)
};
const SYNTH_MIN_SHARE = 0.01; // outcomes drawn below this share are dropped (chosen: keeps cells small)
function hash32(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function rngFrom(str) { let a = hash32(str); return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return (((t ^ (t >>> 14)) >>> 0) + 0.5) / 4294967296; }; }
const gauss = rng => Math.sqrt(-2 * Math.log(rng())) * Math.cos(2 * Math.PI * rng());
function gammaDraw(rng, a) { // Marsaglia–Tsang, shape a, scale 1
  if (a < 1) return gammaDraw(rng, a + 1) * Math.pow(rng(), 1 / a);
  const d = a - 1 / 3, c = 1 / Math.sqrt(9 * d);
  for (;;) { let x, v; do { x = gauss(rng); v = 1 + c * x; } while (v <= 0); v = v * v * v; const u = rng(); if (Math.log(u) < 0.5 * x * x + d - d * v + d * Math.log(v)) return d * v; }
}
const synthCache = new Map(), poolCache = new Map();
// what each sound becomes in any context of a base table: mean share over its contexts
function soundPool(base) {
  if (poolCache.has(base)) return poolCache.get(base);
  const T = data(), acc = new Map();
  for (const F of [T.families.all, T.families[base]]) if (F) for (const [k, c] of Object.entries(F.cells)) {
    const a = k.split('|')[0]; if (!acc.has(a)) acc.set(a, new Map());
    const m = acc.get(a); for (const [o, p] of c.o) m.set(o, (m.get(o) || 0) + p);
  }
  poolCache.set(base, acc); return acc;
}
function synthCell(fam, a, ctx) {
  const k = fam + '|' + a + '|' + ctx;
  if (synthCache.has(k)) return synthCache.get(k);
  const m = /^synthetic(?::([^#]+))?(?:#(.*))?$/.exec(fam) || [];
  const base = m[1] && data().families[m[1]] ? m[1] : 'all', sp = SYNTH[base] || SYNTH.all;
  const b = cell(base, a, ctx);
  let res = null;
  if (b && b.o.length) {
    const rng = rngFrom((m[2] || '') + '|' + base + '|' + a + '|' + ctx);
    const own = new Map(b.o), nov = new Map();
    for (const [o, p] of soundPool(base).get(a) || []) if (!own.has(o) && o !== a) nov.set(o, p);
    const nt = [...nov.values()].reduce((x, y) => x + y, 0), nu = nt > 0 ? sp.novelty : 0;
    const ot = b.o.reduce((x, [, p]) => x + p, 0);
    const keys = [...own.keys(), ...nov.keys()];
    const mean = [...[...own.values()].map(p => (1 - nu) * p / ot), ...[...nov.values()].map(p => nu * p / nt)];
    const g = mean.map(p => gammaDraw(rng, p * sp.alpha)), gt = g.reduce((x, y) => x + y, 0) || 1;
    let o = keys.map((key, i) => [key, g[i] / gt]).filter(([, p]) => p >= SYNTH_MIN_SHARE).sort((x, y) => y[1] - x[1]);
    const ok = o.reduce((x, [, p]) => x + p, 0) || 1;
    o = o.map(([key, p]) => [key, +(p / ok).toFixed(3)]);
    res = { h: b.h * Math.exp(sp.mu + sp.sigma * gauss(rng)), o, synthetic: base };
  }
  synthCache.set(k, res);
  return res;
}

// ---------- drawing this century's rules ----------
// opportunities: every (sound, context) the lexicon has, with how many times it occurs
const WORD_OPP = new WeakMap(); // each finished word's own list
function wordOpp(w) {
  let o = WORD_OPP.get(w); if (o) return o;
  const T = data(); o = [];
  for (let i = 0; i < w.length; i++) {
      for (const len of [1, 2]) {
        if (i + len > w.length) continue;
        if (len === 2 && !(Ph.isV(w[i]) && (Ph.isV(w[i + 1]) || Ph.isGlide(w[i + 1])))) continue; // diphthongs only
        const a = seqKey(w, i, len);
        if (len === 2 && !(T && T.multi && T.multi[a])) continue;
        o.push(a + '|' + ctxOf(w, i, len));
    }
  }
  WORD_OPP.set(w, o); return o;
}
// kept on the language (L._opp) until a word changes (touch() in engine.js clears it)
function opportunities(L) {
  if (L._opp) return L._opp;
  const opp = new Map();
  for (const e of L.entries.values()) for (const k of wordOpp(e.form)) opp.set(k, (opp.get(k) || 0) + 1);
  return (L._opp = opp);
}
// the same, with each key split into sound and context, and the contexts of each sound
const SPLIT = new Map();
const split = k => { let s = SPLIT.get(k); if (!s) SPLIT.set(k, s = k.split('|')); return s; };
// the cell of a split key, remembered per family table
const CELLS = new Map();
function cellAt(fam, k) {
  let m = CELLS.get(fam); if (!m) { if (CELLS.size > 40) CELLS.clear(); CELLS.set(fam, m = new Map()); }
  let c = m.get(k); if (c === undefined) { const [a, ctx] = split(k); c = cell(fam, a, ctx) || null; m.set(k, c); } return c;
}
function contexts(L) {
  const opp = opportunities(L); if (L._ctx && L._ctx.opp === opp) return L._ctx.by;
  const by = new Map(); for (const k of opp.keys()) { const [a, ctx] = split(k); if (!by.has(a)) by.set(a, []); by.get(a).push(ctx); }
  L._ctx = { opp, by }; return by;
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
// With `one`, exactly one rule: its cell is drawn by the cells' rates (used when the pull turns a change away).
function drawRules(L, fam, rng, scale, one) {
  if (!data()) return [];
  const opp = opportunities(L);
  const fired = [], done = new Set();
  let pickCell = null;
  if (one) {
    let t = 0; const cs = []; for (const [k] of opp) { const c = cellAt(fam, k); if (!c || !c.o.length) continue; t += 1 - Math.exp(-c.h * scale); cs.push([k, t]); }
    if (!cs.length) return []; const u = rng() * t; pickCell = cs.find(c => c[1] >= u)[0];
  }
  let expected = 0; // expected number of cells firing this century
  for (const [k] of opp) {
    if (one && k !== pickCell) continue;
    const [a, ctx] = split(k);
    const c = cellAt(fam, k); if (!c || !c.o.length) continue;
    const pf = 1 - Math.exp(-c.h * scale);
    expected += pf;
    if (done.has(a)) continue;
    if (!one && rng() >= pf) continue;
    const b = pickOut(rng, c.o);
    const pb = (c.o.find(x => x[0] === b) || [0, 0])[1] * (1 - Math.exp(-c.h));
    // the rule's reach: the sound's other contexts where the same outcome is about as likely
    const ctxs = new Set([ctx]);
    for (const ctx2 of contexts(L).get(a)) {
      if (ctx2 === ctx) continue;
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
  const inputs = [...new Set(parts.map(p => Ph.parse(p.a).segs.map(keyOf)[0]))];
  return {
    inputs, // the first sound of each input
    id: 'table', family: 'table', name: `${who} ${verb}${all.length <= 2 ? ' (' + all.map(CTX_TEXT).join('; ') + ')' : ''}`,
    desc: `${who} ${verb} in ${all.length === 1 ? 'one context' : all.length + ' contexts'}, drawn from ${fam.startsWith('synthetic') ? 'an invented family pattern, measured spread around ' + (/^synthetic:([^#]+)/.test(fam) ? fam.replace(/^synthetic:([^#]+).*/, '$1') : 'all measured families') : fam === 'all' ? 'changes measured in all measured families' : 'changes measured in the ' + fam + ' family'}.`,
    notation: `${lhs} > ${rhs} / ${envText}`,
    applyWord(w) {
      const ks = Ph.keysOf(w); if (!inputs.some(k => ks.includes(k))) return w;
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
const isSynthetic = fam => typeof fam === 'string' && fam.startsWith('synthetic');
const API = { ctxOf, keyOf, cell, drawRules, opportunities, FAMILY_NAMES, data, isSynthetic, SYNTH, rngFrom, gauss, gammaDraw };
if (typeof module !== 'undefined') module.exports = API; else window.PaniniTableChange = API;
