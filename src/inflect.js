// Panini — real inflected forms and how they evolve (docs/MEASURED.md section 23).
//
// data/forms/<id>.js holds a starting language's own tables: "child" plural "children", Latin "bonam" (accusative, feminine).
// A word's forms aren't kept in the lexicon: the engine logs every sound law a language went through (L.laws), and a form is
// run through that log when a sentence needs it, so it changes exactly as the words do. A word that joined the language later
// takes the endings of the words most like it (same kind and gender, most similar ending).
// Uncommon patterns slowly give way to the common one, at the rate English verbs did (Lieberman et al. 2007).
const Inf = {}, Phx = typeof module !== 'undefined' && typeof require !== 'undefined' ? require('./phonology.js') : window.PaniniPhon;
const REGULAR = 1 - Math.pow(98 / 177, 1 / 12);
const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; return (h >>> 0) / 4294967296; };
const CASES = new Set(['NOM', 'ACC', 'GEN', 'DAT', 'ERG', 'LOC', 'COM', 'ABL', 'ALL', 'ILL', 'OBL']), TENSE = new Set(['PRS', 'PST', 'FUT']);
const parsed = new Map();
Inf.attrs = key => { if (parsed.has(key)) return parsed.get(key); const a = {}; for (const x of key.split(' ')) { if (CASES.has(x)) a.c = x; else if (TENSE.has(x)) a.t = x; else if (x === 'SG' || x === 'PL') a.n = x; else if (x === 'D' || x === 'I') a.d = x; else if (x === 'PRED') a.pred = 1; else if (x === 'NEG') a.neg = 1; else if (/^[123]+$/.test(x)) a.p = x; else a.g = x; } parsed.set(key, a); return a; };
const DEFAULT = { c: 'NOM', n: 'SG', p: '3', t: 'PRS' }, WEIGHT = { t: 40, c: 20, n: 10, p: 6, g: 5, d: 4, pred: 30, neg: 50 };
// how well a table's cell fits what is asked (null: it says something else); `need`: what it must say itself
function fit(a, want, need) {
  let s = 0; for (const k of need) if (a[k] == null) return null;
  for (const k in a) { const w = want[k] == null ? DEFAULT[k] : want[k]; if (w == null) { s -= 1; continue; } if (k === 'g' || k === 'p' ? !a[k].includes(w) : a[k] !== w) return null; s += WEIGHT[k]; }
  return s;
}
Inf.choose = (keys, want, need = []) => { let b = -1, bs = -1e9; keys.forEach((k, i) => { const s = fit(Inf.attrs(k), want, need); if (s != null && s > bs) { bs = s; b = i; } }); return b; };
const bareOf = s => s.normalize('NFD').replace(/\u0301/g, '').normalize('NFC');
const applyDiff = (base, cut, add) => { const u = [...base]; return u.slice(0, u.length - cut).join('') + add; };

// F: a language's forms; ctx: { words0, words, laws, path: [[lineage, from, to]], seed, gen, kindOf(gloss), dead }
Inf.make = function make(F, ctx) {
  const { words0, words, laws } = ctx, runs = new Map(), tables = new Map();
  const run = (ipa, gloss) => { // one form through the language's sound laws
    const id = gloss + '|' + ipa; if (runs.has(id)) return runs.get(id); let segs = Phx.parse(ipa).segs, rule = ctx.stress0;
    if (rule) segs = Phx.applyStress(segs, rule);
    for (const l of laws) { if (l.stress) rule = l.stress; if (l.skip && l.skip.has(gloss)) continue; const out = l.f(segs); if (out === segs || !out.some(Phx.isNuc)) continue; segs = Phx.restress(out, rule || l.rule); }
    const r = Phx.render(segs); runs.set(id, r); return r; };
  const wideOf = g => ctx.wide && !(F.W && F.W[g]) ? ctx.wide.at(g) : null, entry = g => F.W && F.W[g] || wideOf(g); // a word of the wide list has its own tables (src/wide.js)
  const old = g => words[g] && words0[g] && words[g][1] === 'inherited' && entry(g);
  // a word's table at the start: [[key, form, cut, add]]
  const table = g => { if (tables.has(g)) return tables.get(g); const w = entry(g), T = F.W && F.W[g] ? F : ctx.wide, b = w && words0[g] && words0[g][0], out = w && b ? T.P[w[1]].map(([k, cut, add]) => [T.K[k], applyDiff(b0(b), cut || 0, add || '')]) : []; tables.set(g, out); return out; };
  const free = ctx.stress0 === 'free', b0 = b => free ? b : bareOf(b);
  // the current form of a word, in place of what the log gives, where the word itself took another path (an exception, an irregular change)
  const mend = (g, form) => { const was = bareOf(run(words0[g][0], g)), now = bareOf(words[g][0]), f = bareOf(form); if (was === now) return form; const [c, a] = diff(was, f); return c <= [...now].length ? applyDiff(now, c, a) : form; };
  const diff = (a, b) => { const x = [...a], y = [...b]; let i = 0; while (i < x.length && i < y.length && x[i] === y[i]) i++; return [x.length - i, y.slice(i).join('')]; };
  const own = (g, want, need) => { const t = table(g); if (!t.length) return null; const i = Inf.choose(t.map(x => x[0]), want, need); return i < 0 ? null : { key: t[i][0], ipa: mend(g, run(t[i][1], g)) }; };
  // the pattern of similar words
  const pool = {}; for (const g of Object.keys(F.W || {})) if (words0[g] && words[g] && words[g][1] === 'inherited' && F.P[F.W[g][1]].length) { const k = ctx.kindOf(g); (pool[k] = pool[k] || []).push(g); }
  const tail = (a, b) => { let n = 0; const x = [...a], y = [...b]; while (n < x.length && n < y.length && x[x.length - 1 - n] === y[y.length - 1 - n]) n++; return n; };
  const pattern = (g, want, need, base, skip) => {
    if (ctx.kindOf(g) === 'X') return null; // pronouns and numbers follow no pattern
    const kind = ctx.kindOf(g), gd = I.gender(g), all = (pool[kind] || []).filter(m => m !== skip && m !== g), near = all.filter(m => !gd || (F.W[m][0] || gd) === gd), b = bareOf(base);
    const ms = (near.length >= 5 ? near : all).map(m => [m, tail(b, bareOf(words[m][0]))]).sort((x, y) => y[1] - x[1]).slice(0, 40), votes = new Map(); let n = 0;
    for (const [m, t] of ms) { const o = own(m, want, need); if (!o) continue; n++; const [c, a] = diff(bareOf(words[m][0]), bareOf(o.ipa)); if (c > t + 1 && c > 1) continue; if (c > [...b].length - 1) continue; const id = c + '|' + a, v = votes.get(id) || { c, a, s: 0, n: 0 }; v.s += Math.pow(3, Math.min(t, 3)); v.n++; votes.set(id, v); }
    if (n < 4 || !votes.size) return null; const best = [...votes.values()].sort((x, y) => y.s - x.s)[0]; if (best.n < 2) return null; return { ipa: Phx.render(Phx.parse(applyDiff(b, best.c, best.a)).segs), share: best.s / [...votes.values()].reduce((s, v) => s + v.s, 0) }; };
  const levelled = (g, key) => { let keep = 1, u = 1; for (const [id, from, to] of ctx.path) { const n = Math.max(0, Math.min(to, ctx.gen) - from); if (!n) continue; keep = Math.pow(1 - REGULAR, n); u = hash(`${ctx.seed}|${id}|${g}|${key}`); if (u >= keep) return true; } return false; };
  const cache = new Map();
  const I = {
    F, run,
    gender(g) { const w = entry(g); if (words[g] && old(g)) return w[0] || ''; if (!words[g] || ctx.kindOf(g) !== 'N') return ''; const b = bareOf(words[g][0]), v = {}; for (const m of pool.N || []) { const d = F.W[m][0]; if (d) v[d] = (v[d] || 0) + Math.pow(3, Math.min(3, tail(b, bareOf(words[m][0])))); } const t = Object.entries(v).sort((x, y) => y[1] - x[1])[0]; return t ? t[0] : ''; },
    // the word in the form asked for: { ipa, how: 'table' | 'pattern' }, or null when neither the word nor words like it have one
    form(g, want, need = []) {
      if (!words[g]) return null; const id = g + JSON.stringify(want) + need; if (cache.has(id)) return cache.get(id); let r = null;
      const o = old(g) ? own(g, want, need) : null; if (o) { r = { ipa: o.ipa, how: 'table', g: Inf.attrs(o.key).g }; if (ctx.gen > 0 && levelled(g, o.key)) { const p = pattern(g, want, need, words[g][0]); if (p) r = { ipa: p.ipa, how: 'pattern' }; } }
      // a word of the starting language that no source has this form of: say so rather than guess (a guess is right about two times in three)
      else if (!(words0[g] && words[g][1] === 'inherited')) { const p = pattern(g, want, need, words[g][0]); if (p) r = { ipa: p.ipa, how: 'pattern' }; }
      cache.set(id, r); return r; },
    most(g) { return F.sup && F.sup[g] && words[g] && words[g][1] === 'inherited' ? run(F.sup[g], g) : null; },
    more(g) { return F.cmp && F.cmp[g] && words[g] && words[g][1] === 'inherited' ? run(F.cmp[g], g) : null; }, // "bigger"
    // the number under which a pronoun's table holds the word itself: Turkish "biz" has a singular of its own, Finnish "me" is in the plural of "minä"
    numberOf(g, many) { const w = F.W && F.W[g], n = (w ? F.P[w[1]] : []).filter(y => Inf.attrs(F.K[y[0]]).c === 'NOM' && !y[1] && !y[2]).map(y => Inf.attrs(F.K[y[0]]).n || '-'); return many && n.includes('PL') ? 'PL' : n[0] || ''; },
    pattern, table, has(kind, c) { return (pool[kind] || []).some(g => F.P[F.W[g][1]].some(([k]) => { const a = Inf.attrs(F.K[k]); return a.c === c || a.t === c || a.n === c; })); }, size: kind => (pool[kind] || []).length,
    // a grammatical word ("the", "is") in the form asked for
    word(k, want, strict) { const m = F.m && F.m[k], e = words['~' + k]; if (!e) return null; if (m && m[2] != null && e[1] === 'inherited') { const c = F.P[m[2]].map(([x, cut, add]) => [F.K[x], applyDiff(m[0], cut || 0, add || '')]), i = Inf.choose(c.map(x => x[0]), want); if (i >= 0) return bareOf(run(c[i][1], '~' + k)); if (strict) return null; } return bareOf(e[0]); },
  };
  return I;
};
if (typeof module !== 'undefined') module.exports = Inf; else window.PaniniInflect = Inf;
