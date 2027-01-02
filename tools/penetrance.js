// How far does a sound change reach? Step 1: every ancestor sound of every word pair, with whether it changed and a much finer description
// of its surroundings than the engine's contexts have. tools/penetrance.R then asks how much of who-changes is left unexplained.
// The same table is written for simulated change whose penetrance is known, from the same ancestor words over the same span and with the same
// share of sounds changed. That is the yardstick: what can't be told apart from complete rules in the simulation can't be in real words either.
// It also marks the words a change would have made homophones (for the second question: are those the ones that escape?).
// Usage: node tools/penetrance.js --out DIR [--part 0 --parts 4] [--pi real,1,0.97,0.9,0.75,0.5] [--proto]
//   --proto  reconstructed ancestors instead of recorded ones (they were reconstructed by assuming regular change, so they can't settle this)
const fs = require('fs'), path = require('path');
const Ph = require('../src/phonology.js'), T = require('../src/tablechange.js'), M = require('./measure-changes.js');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i < 0 ? d : process.argv[i + 1]; };
const OUT = arg('--out'), PART = +arg('--part', 0), PARTS = +arg('--parts', 1), PROTO = process.argv.includes('--proto');
const num = p => String(p).includes('/') ? p : +p, PIS = arg('--pi', 'real,1,0.97,0.9,0.75,0.5').split(',');
const key = s => Ph.phonemeKey(Object.assign({}, s, { stress: false })), text = segs => segs.map(key).join('');

// Latin is read twice; the pairs with both sides read by eSpeak are used, as in the change table
const twice = new Set(M.EDGES.filter(e => e.variant === 'espeak').map(e => e.family));
const EDGES = M.EDGES.filter(e => !!e.attested !== PROTO && (!twice.has(e.family) || e.variant === 'espeak'));

function load(edge) {
  const file = edge.file && path.join(__dirname, '../raw/pairs', edge.file), rows = edge.rows || JSON.parse(fs.readFileSync(file, 'utf8')), out = [];
  for (const r of rows) {
    if (!r[edge.a] || !r[edge.b]) continue;
    const A = Ph.parse(r[edge.a]), B = Ph.parse(r[edge.b]);
    if (A.unknown.length || B.unknown.length || !A.segs.length || !B.segs.length) continue;
    out.push({ anc: r.anc, desc: r.desc, pos: r.pos || '?', a: A.segs, b: B.segs });
  }
  return out;
}

// the surroundings of sound i (len sounds long) of word w
const NONE = { p: '#', m: '#', v: '#' };
const what = s => !s ? NONE : s.t === 'V' ? { p: 'V' + s.b, m: 'V' + s.h, v: s.long ? 'Vlong' : 'V' } : { p: s.place || '?', m: s.manner || '?', v: s.voice ? 'voiced' : 'voiceless' };
function around(w, i, len) {
  const nuc = w.map((s, j) => Ph.isNuc(s) ? j : -1).filter(j => j >= 0), before = nuc.filter(j => j < i), after = nuc.filter(j => j >= i + len);
  const p = what(w[i - 1]), n = what(w[i + len]), p2 = what(w[i - 2]), n2 = what(w[i + len + 1]);
  const pv = what(w[before[before.length - 1]]), nv = what(w[after[0]]), stress = w.findIndex(s => s.stress && s.t === 'V');
  let run = 0; for (let j = i + len; j < w.length && w[j].t !== 'V'; j++) run++;
  return {
    ctx: T.ctxOf(w, i, len), pp: p.p, pm: p.m, pv: p.v, np: n.p, nm: n.m, nv: n.v, p2p: p2.p, p2m: p2.m, n2p: n2.p, n2m: n2.m,
    lvb: pv.p, lvh: pv.m, rvb: nv.p, rvh: nv.m, // the vowels to the left and right, for changes conditioned at a distance
    left: before.length, right: after.length, syll: nuc.length, cons: run, len: w.length, dstress: stress < 0 ? 0 : i - stress, end: text(w.slice(-2)),
  };
}

function rngOf(s) { return T.rngFrom(s); }
// change drawn from the family's own table, each rule reaching each word with chance pi. pi is a number, or 'q/e': a share q of the rules is
// partial, reaching any share of the words from 0 to 1 with equal chance, the rest are complete; and each sound has a chance e of a change of its
// own at the end, by no rule (one of the table's outcomes for it), as wrong pairs, analogy and misread words give
function simulate(words, edge, how, scale, seed) {
  const [q, e0] = String(how).includes('/') ? how.split('/').map(Number) : [null, 0];
  const rng = rngOf(seed), L = { entries: new Map(words.map((w, i) => [i, { form: w.a }])) }, cents = Math.round((edge.to - edge.from) / 100);
  for (let c = 0; c < cents; c++) {
    const rules = T.drawRules(L, edge.family, rng, scale);
    for (const r of rules) { const pi = q == null ? how : rng() < q ? rng() : 1; for (const e of L.entries.values()) {
      const f = r.applyWord(e.form); if (f === e.form || !f.some(s => s.t === 'V') || rng() >= pi) continue;
      e.form = f;
    } }
    L._opp = null; L._ctx = null;
  }
  const stray = w => w.flatMap((s, i) => {
    if (rng() >= e0) return [s]; const c = T.cell(edge.family, key(s), T.ctxOf(w, i, 1)); if (!c || !c.o.length) return [s];
    let u = rng() * c.o.reduce((a, x) => a + x[1], 0); const o = (c.o.find(x => (u -= x[1]) <= 0) || c.o[0])[0], segs = o === '∅' ? [] : Ph.parse(o).segs;
    return segs.map((x, j) => Object.assign({}, x, { stress: j === 0 && x.t === 'V' ? s.stress : false }));
  });
  return words.map((w, i) => { const f = L.entries.get(i).form, g = e0 ? stray(f) : f; return Object.assign({}, w, { b: g.some(x => x.t === 'V') ? g : f, desc: 's' + i }); });
}
function tokensOf(words) {
  const toks = [];
  words.forEach((w, wi) => {
    const { steps } = M.align(w.a, w.b); let ai = 0;
    for (const [as, bs] of steps) {
      if (!as.length) continue;
      toks.push({ wi, i: ai, len: as.length, a: text(as), ctx: T.ctxOf(w.a, ai, as.length), out: bs.length ? text(bs) : '∅', bs }); ai += as.length;
    }
  });
  return toks;
}
const changedShare = toks => toks.filter(t => t.out !== t.a).length / toks.length;
// the pace at which the simulation changes as many sounds as really changed
function matched(words, edge, pi, target) {
  const some = words.filter((_, i) => i % Math.ceil(words.length / 600) === 0);
  let lo = -3, hi = 3; for (let k = 0; k < 7; k++) {
    const mid = (lo + hi) / 2, s = [1, 2, 3].map(q => changedShare(tokensOf(simulate(some, edge, pi, Math.exp(mid), 'pace' + q + edge.name)))).reduce((a, b) => a + b) / 3;
    if (s < target) lo = mid; else hi = mid;
  }
  return Math.exp((lo + hi) / 2);
}

// Would the change have made the word sound like another? Each word is given the usual outcome of each of its sounds (shown by at least half the
// words in that context). A word is at risk if that form is another word's, and wouldn't be with this one sound left as it was.
function risk(words, toks) {
  const cells = new Map(); for (const t of toks) { const k = t.a + '|' + t.ctx; if (!cells.has(k)) cells.set(k, { n: 0, o: {} }); const c = cells.get(k); c.n++; c.o[t.out] = (c.o[t.out] || 0) + 1; }
  for (const c of cells.values()) { const [o, n] = Object.entries(c.o).sort((x, y) => y[1] - x[1])[0]; c.main = n >= c.n / 2 && c.n >= 5 ? o : null; c.share = n / c.n; }
  const by = words.map(() => []); toks.forEach(t => by[t.wi].push(t));
  const usual = t => { const m = cells.get(t.a + '|' + t.ctx).main; return m == null ? t.a : m === '∅' ? '' : m; };
  const regular = by.map(ts => ts.map(usual)), index = new Map(), real = new Map();
  const add = (m, f, wi) => { if (!m.has(f)) m.set(f, []); m.get(f).push(wi); };
  regular.forEach((r, wi) => add(index, r.join(''), wi)); words.forEach((w, wi) => add(real, text(w.b), wi));
  by.forEach((ts, wi) => ts.forEach((t, j) => {
    const m = cells.get(t.a + '|' + t.ctx).main; t.main = m; if (m == null || m === t.a) return;
    const f1 = regular[wi].join(''), kept = regular[wi].slice(); kept[j] = t.a; const f0 = kept.join('');
    const twins = (map, f, same) => (map.get(f) || []).filter(x => x !== wi && words[x].desc !== words[wi].desc && words[x].anc !== words[wi].anc && (!same || words[x].pos === words[wi].pos)).length;
    t.risk = +(twins(index, f1) > 0 && !twins(index, f0)); t.riskPos = +(twins(index, f1, true) > 0 && !twins(index, f0, true));
    t.back = +(twins(index, f0) > 0 && !twins(index, f1)); // the reverse: staying as it was would make it a homophone
    t.riskReal = +(twins(real, f1) > 0 && !twins(real, f0));
  }));
}

const COLS = ['ctx', 'pp', 'pm', 'pv', 'np', 'nm', 'nv', 'p2p', 'p2m', 'n2p', 'n2m', 'lvb', 'lvh', 'rvb', 'rvh', 'left', 'right', 'syll', 'cons', 'len', 'dstress', 'end'];
function write(stream, set, edge, words) {
  const toks = tokensOf(words); risk(words, toks); const n = {}; for (const t of toks) n[t.a] = (n[t.a] || 0) + 1;
  for (const t of toks) {
    if (n[t.a] < 60) continue; const w = words[t.wi], f = around(w.a, t.i, t.len);
    stream.push([set, edge.name, edge.branch, t.wi, w.anc.replace(/\s/g, ' '), w.pos, t.a, t.out, t.main == null ? '' : t.main, +(t.out !== t.a), t.risk ?? '', t.riskPos ?? '', t.back ?? '', t.riskReal ?? '', ...COLS.map(c => f[c])].join('\t'));
  }
  return changedShare(toks);
}
const HEAD = ['set', 'edge', 'branch', 'word', 'anc', 'pos', 'a', 'out', 'main', 'y', 'risk', 'riskPos', 'back', 'riskReal', ...COLS].join('\t');
if (require.main === module) {
  // the biggest edges first, dealt out in turn, so that the parts take about as long
  const jobs = EDGES.map(e => [e, load(e)]).filter(([, w]) => w.length >= 150).sort((x, y) => y[1].length - x[1].length).filter((_, i) => i % PARTS === PART);
  const rows = [HEAD];
  for (const [edge, words] of jobs) {
    const t0 = Date.now(), target = changedShare(tokensOf(words)), done = [];
    for (const pi of PIS) {
      if (pi === 'real') { write(rows, 'real', edge, words); continue; }
      const scale = matched(words, edge, num(pi), target); done.push(`${pi}: ×${scale.toFixed(2)} ${write(rows, pi, edge, simulate(words, edge, num(pi), scale, 'run' + pi + edge.name)).toFixed(2)}`);
    }
    console.log(`${edge.name}: ${words.length} words, ${(100 * target).toFixed(0)}% of sounds changed; simulated ${done.join(', ')} (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
  }
  fs.writeFileSync(path.join(OUT, `tokens${PROTO ? '-proto' : ''}-${PART}.tsv`), rows.join('\n') + '\n');
}
