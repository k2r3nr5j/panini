// Panini — the wide word list: some 12,000 more words, worked out only when someone looks for them (docs/MEASURED.md section 31).
//
// The simulation carries the main list, about 1,800 meanings. A wide word is grown on request instead, for every language and century of a run:
//   start     a real language's recorded word (data/wide/<id>.js); an invented language's is made, from related words where real languages do so
//   sounds    the language's own logged sound laws are replayed on it, as on inflected forms (src/inflect.js)
//   replaced  at the measured rate for words of its kind, by a loan, by a linked word, or by a word built on one (`links`, tools/wide-words.js)
// Everything is drawn from the run's seed and the word, so a word always turns out the same, whoever asks and when. The words don't act back on
// the run: they don't count toward homophones or sound frequencies.
// Wide.adopt puts words into the run (snapshots and entries), after which they are like any other.
const _wr = typeof require !== 'undefined', E = _wr ? require('./engine.js') : window.Panini, D = _wr ? require('./data.js') : window.PaniniData, K = E._kit, { Ph } = K;
const Wide = {};
const M = () => D.WIDE && D.WIDE.M;

// roots: { lineage id: 'dan' (a real language) | '~towns' (an invented one, at that era) }. Without an entry a family has no wide words.
// words: { dan: { w, K, P, F } } as in data/wide/<id>.js
const unpack = new WeakMap();
const listOf = W => { if (!unpack.has(W)) { const pat = new Map(); for (let i = 0; i < W.F.length; i += 3) pat.set(W.F[i], [W.F[i + 1], W.F[i + 2]]); unpack.set(W, { w: W.w.split('|'), pat }); } return unpack.get(W); };
Wide.has = (src, words, g) => { const i = D.WIDE && D.WIDE.at.get(g); if (i == null || !src) return false; return src[0] === '~' ? src === '~modern' || M().modern[i] === '0' : !!(words[src] && listOf(words[src]).w[i]); };
Wide.names = (src, words) => M() && src ? M().names.filter(g => Wide.has(src, words, g)) : [];
Wide.setup = (R, roots, words) => { Object.defineProperty(R, '_wide', { value: { roots, words, memo: new Map(), langs: new Map(), depth: 0 }, enumerable: false, configurable: true, writable: true }); };

const rootOf = (R, l) => { while (l.parent != null) l = R.lineages[l.parent]; return l; };
const draw = (R, ...k) => K.makeRng([R.cfg.seed, 'wide', ...k].join('|'));
const parse = ipa => Ph.parse(ipa).segs;
// a language at a century, as the engine's word-making functions want it
function langAt(R, l, gen) {
  const id = l.id + '|' + gen, S = R._wide.langs; if (S.has(id)) return S.get(id); const sn = l.snaps[gen - l.born], entries = new Map();
  for (const [g, w] of Object.entries(sn.words)) if (!D.WIDE.at.has(g)) entries.set(g, { gloss: g, form: parse(w[0]), ends: [] });
  const L = { name: l.name, short: l.name, stressRule: sn.stressRule, grammar: sn.grammar, entries };
  L._S = K.summarize(L); L.entries = new Map([...entries].filter((_, i) => i % 9 === 0)); S.set(id, L); return L; // its sounds counted once, and a few words as models for a new one
}
const plainL = (l, gen) => { const sn = l.snaps[gen - l.born]; return { stressRule: sn.stressRule }; }; // enough for putting words together
// the form of any word, wide or not, in a language at a century
function wordAt(R, l, g, gen) { if (typeof g === 'number') { const s = state(R, l, g, gen); return s && s.segs; } const w = l.snaps[gen - l.born].words[g]; return w ? parse(w[0]) : null; }
const nameOf = g => typeof g === 'number' ? M().names[g] : g;
const choose = (rng, l, n = 2) => { const o = []; for (let i = 0; i < l.length; i += n) o.push({ g: l[i], w: l[i + 1] }); return o.length ? K.weighted(rng, o) : null; };

// a word-making suffix the language has for this kind of word
function suffixed(R, l, gen, i, base, rng) {
  const sn = l.snaps[gen - l.born].words, kind = { N: ['~N1', '~N2', '~N3', '~DIM'], V: ['~V1', '~V2'], A: ['~A1', '~A2'] }[M().pos[i]] || ['~N1', '~N2'], have = kind.filter(k => sn[k] && !K.endsIn(base, parse(sn[k][0])));
  let s = have.length ? parse(sn[K.pick(rng, have)][0]) : null; if (!s) { if (!R._wide.made) R._wide.made = new Map(); const key = rootOf(R, l).id + M().pos[i], m = R._wide.made; if (!m.has(key)) m.set(key, K.makeSuffix(langAt(R, l, gen), draw(R, 'suffix', key)).segs); s = m.get(key); } // none yet: one for the whole family
  return [K.withSuffix(plainL(l, gen), base, s), K.keyOf(s)];
}
// a home-made word out of linked ones: { segs, origin, label, note }, or null
function build(R, l, gen, i, rng, own) {
  const [S, B] = M().links[i] || [[], []], at = Math.max(l.born, gen), from = (l0) => { const r = choose(rng, l0); if (!r || R._wide.depth > 3) return null; R._wide.depth++; try { const f = wordAt(R, l, r.g, at); return f && !(own && K.keyOf(f) === K.keyOf(own)) ? [nameOf(r.g), f] : null; } finally { R._wide.depth--; } };
  const way = S.length && B.length ? (rng() < 0.5 ? 'shift' : 'part') : S.length ? 'shift' : B.length ? 'part' : null;
  if (way === 'shift') { const x = from(S); if (x) return { segs: x[1], origin: { type: 'shift', gen, from: x[0] }, label: `from ‘${x[0]}’`, note: `the word for ‘${x[0]}’ took over this meaning` }; }
  if (B.length) { const x = from(B); if (x) { const y = B.length > 2 && rng() < 0.4 && from(B); if (y && y[0] !== x[0]) return { segs: K.joined(plainL(l, at), x[1], y[1]), origin: { type: 'compound', gen, parts: [x[0], y[0]] }, label: `‘${x[0]}’ + ‘${y[0]}’`, note: `new compound of ‘${x[0]}’ + ‘${y[0]}’` };
    const [segs, si] = suffixed(R, l, at, i, x[1], rng); return { segs, origin: { type: 'derived', gen, from: x[0], suffix: si }, label: `‘${x[0]}’ + -${si}`, note: `a word built on ‘${x[0]}’ with -${si}` }; } }
  return null;
}
function start(R, l, i) {
  const src = R._wide.roots[l.id], words = R._wide.words; if (!Wide.has(src, words, M().names[i])) return null; let segs, origin = { type: 'inherited', gen: l.born };
  if (src[0] !== '~') segs = parse(listOf(words[src]).w[i]);
  else { const rng = draw(R, 'start', l.id, i), b = rng() < 0.6 && build(R, l, l.born, i, rng); segs = b ? b.segs : K.coinWord(langAt(R, l, l.born), rng); } // invented: 60% from linked words (chosen)
  if (!segs || !segs.length) return null; const rule = l.snaps[0].stressRule; segs = Ph.applyStress(segs.map(Ph.clone), rule);
  return { segs, ipa: Ph.render(segs), origin, label: '', rule, last: -9, long: false, notes: [{ gen: l.born, ipa: Ph.render(segs), note: 'starting form', origin }] };
}
// the word in language l at the end of a century; worked out once, from the century before
function state(R, l, i, gen) {
  if (gen < l.born || gen > l.end && l.endType !== 'alive') return null; gen = Math.min(gen, l.end); const key = l.id + '|' + i, memo = R._wide.memo; let a = memo.get(key); if (!a) memo.set(key, a = []);
  for (let g = l.born + a.length; g <= gen; g++) a.push(g === l.born ? l.parent == null ? start(R, l, i) : Object.assign({}, state(R, R.lineages[l.parent], i, l.born), { notes: [] }) : next(R, l, i, g, a[g - 1 - l.born]));
  const s = a[gen - l.born]; return s && s.segs ? s : null;
}
function next(R, l, i, gen, was) {
  if (!was || !was.segs) return was; let segs = was.segs, rule = was.rule; const notes = []; if (!l._byGen) Object.defineProperty(l, '_byGen', { value: null, writable: true, enumerable: false, configurable: true });
  const laws = l.laws || l.L && l.L.laws || []; if (!l._byGen || l._byGen.n !== laws.length) { const m = new Map(); for (const x of laws) (m.get(x.gen) || m.set(x.gen, []).get(x.gen)).push(x); l._byGen = { n: laws.length, m }; }
  for (const x of l._byGen.m.get(gen) || []) { if (x.stress) rule = x.stress; const out = x.f(segs); if (out === segs || !out.some(Ph.isNuc)) continue; const before = Ph.render(segs); segs = Ph.restress(out, rule || x.rule); const now = Ph.render(segs); if (now !== before) notes.push({ gen, ipa: now, note: x.name || 'sound change', origin: was.origin, sound: true }); }
  let s = { segs, rule, origin: was.origin, label: was.label, last: was.last, long: was.long, notes };
  // replacement, at the rate of its kind
  const sn = l.snaps[gen - l.born], field = D.wideOf(M().names[i])[0], rate = (K.FIELD_RATE[field] || 300) / 1e4 * R.cfg.lexRate * (sn.rates ? sn.rates.lex : 1);
  const rng = draw(R, l.id, i, gen); if (gen - was.last >= 3 && rng() < rate) {
    let n = null; const lend = R.lineages.filter(d => { if (d === l || d.born >= gen || d.end < gen - 1) return false; const x = state(R, d, i, gen - 1); return !!x && K.unlike(x.segs, segs); }), B = K.lending(R.cfg, R._wide.rootsOf || (R._wide.rootsOf = K.rootIndex(R.lineages)), gen);
    if (rng() < Math.min(0.95, D.FIELDS[field].borrow * (lend.length ? B.mean(l.id, lend.map(d => d.id)) : 0))) { // from a language spoken at the same time
      const d = B.choose(rng, l.id, lend), x = d && state(R, d, i, gen - 1); if (x) { const f = K.adaptLoan(x.segs, langAt(R, l, gen), rng, 0.1).form; n = { segs: f, origin: { type: 'loan', gen, source: d.name, sourceForm: x.ipa }, label: `from ${d.name}`, note: `borrowed from ${d.name} ${x.ipa}` }; } }
    n = n || build(R, l, gen, i, rng, segs); if (!n && !s.long) { const [f, si] = suffixed(R, l, gen, i, segs, rng); n = { segs: f, origin: { type: 'derived', gen, base: Ph.render(segs), suffix: si }, label: `+ -${si}`, note: `a longer form ${Ph.render(segs)} + -${si} replaced the plain word`, long: true }; }
    if (n && K.keyOf(n.segs) !== K.keyOf(segs)) { const old = Ph.render(segs); s = Object.assign(s, { segs: Ph.applyStress(n.segs.map(Ph.clone), rule === 'free' && n.segs.some(x => x.stress) ? 'free' : rule), origin: n.origin, label: n.label, last: gen, long: !!n.long }); notes.push({ gen, ipa: Ph.render(s.segs), note: n.note, origin: n.origin, replaced: old }); }
  }
  s.ipa = segs === was.segs && s.segs === was.segs ? was.ipa : Ph.render(s.segs); return s;
}

// What the run needs to have these words: { word: { lineage id: [records, origin, history] } }, records being [form, kind of origin, label] for each century
// only: these languages and nothing for the rest
Wide.grow = function grow(R, names, only) {
  const out = {}, ls = only ? R.lineages.filter(l => only.includes(l.id)) : R.lineages; for (const g of names) {
    const i = D.WIDE && D.WIDE.at.get(g); if (i == null || !R._wide) continue; const o = out[g] = {};
    for (const l of ls) {
      const recs = []; let rec = null, last = null, n = 0; for (let gen = l.born; gen <= l.end; gen++) { const s = state(R, l, i, gen); if (!s) { recs.push(null); continue; } if (!rec || rec[0] !== s.ipa || rec[2] !== s.label) rec = [s.ipa, s.origin.type, s.label]; recs.push(rec); last = s; n++; }
      if (!n) continue; const history = []; const up = []; for (let x = l; x; x = x.parent == null ? null : R.lineages[x.parent]) up.unshift(x);
      for (const x of up) for (const s of R._wide.memo.get(x.id + '|' + i) || []) if (s) for (const h of s.notes || []) history.push(Object.assign({ lin: x.id }, h)); o[l.id] = [recs, last.origin, history];
    }
  }
  return out;
};
// put grown words into a run, here or on the page
Wide.adopt = function adopt(R, grown) {
  if (!R.adopted) Object.defineProperty(R, 'adopted', { value: new Set(), enumerable: false, configurable: true });
  for (const [g, by] of Object.entries(grown)) { if (R.adopted.has(g)) continue; R.adopted.add(g); const field = (D.wideOf(g) || ['abstract'])[0];
    for (const [id, [recs, origin, history]] of Object.entries(by)) { const l = R.lineages[id]; recs.forEach((r, k) => { if (r && l.snaps[k]) l.snaps[k].words[g] = r; }); if (l.entries) l.entries.push({ gloss: g, field, origin, history }); if (l._inf) l._inf.clear(); } }
};
// take them out again, before the run goes on
Wide.drop = function drop(R) { for (const g of R.adopted || []) for (const l of R.lineages) { for (const s of l.snaps) delete s.words[g]; if (l.entries) l.entries = l.entries.filter(e => e.gloss !== g); } if (R.adopted) R.adopted.clear(); for (const l of R.lineages) if (l._inf) l._inf.clear(); if (R._wide) Wide.setup(R, R._wide.roots, R._wide.words); };
// the recorded forms of a real starting language's wide words, for src/inflect.js
Wide.forms = (R, root) => { const W = R._wide, src = W && W.roots[root.id], o = src && src[0] !== '~' && W.words[src]; if (!o) return null; const { pat } = listOf(o); return { K: o.K, P: o.P, at: g => { const i = D.WIDE.at.get(g); return i == null ? null : pat.get(i); } }; };
E.setWide(Wide);

if (typeof module !== 'undefined') module.exports = Wide; else window.PaniniWideWordsEngine = Wide;
