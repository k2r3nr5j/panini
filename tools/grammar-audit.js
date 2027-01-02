// Does every transition in the grammar table take effect? Each one is forced on its own in languages that are in its starting state, and
// the same sentences (tools/clauses.js) are built with and without it. "Takes effect" means: some sentence comes out different, or the
// language gains or loses a way to say one. A line on the Grammar tab doesn't count. What follows from the change (Gf.settle) happens as
// in a run; nothing else changes the grammar in that century (the control run checks this).
// Usage: node tools/grammar-audit.js [--langs 80] [--tries 8] [--jobs 4] [--json file] [--only GB074c,GB075c] [--real]
//   --tries: how many starting languages to force each transition in; the share of them that change is printed
//   --real: start from Panini's 151 real languages instead of invented ones
//   --examples: write src/examplemap.js, the sentences that show each feature best, for the page
//   --main: count only the first, usual version of each sentence
const path = require('path'), fs = require('fs'), os = require('os'), { spawn } = require('child_process'), src = f => require(path.join(__dirname, '../src', f));
const arg = (k, d) => { const i = process.argv.indexOf(k); return i < 0 ? d : process.argv[i + 1]; }, REAL = process.argv.includes('--real'), MAIN = process.argv.includes('--main');
const LANGS = +arg('--langs', 80), TRIES = +arg('--tries', 8), JOBS = Math.min(+arg('--jobs', 4), os.cpus().length), PART = arg('--part'), ONLY = arg('--only');

function audit(part) {
  const Gf = src('grammardraw.js'), E = src('engine.js'), Gr = src('grammar.js'), D = src('data.js'), { CLAUSES } = require('./clauses.js');
  const starts = REAL ? D.LANGUAGES.map(l => { let spec; D.loadLanguage(l.id, (e, s) => { spec = s; }); return spec; }) : Array.from({ length: LANGS }, () => ({ random: true }));
  // the languages at century 0: only the grammar step runs on them, so a difference can't come from a sound change
  const runs = starts.map((start, s) => E.simulate({ seed: 'audit' + s, start, table: 'synthetic', centuries: 0, nMode: 'exactly', nLanguages: 1, lambda: 0, mu: 0 })), forms = runs.map(R => E.inflector(R, 0, 0).I);
  const set = (i, to) => x => { const out = x.split(''); out[i] = String(to); return out.join(''); };
  const run = (s, f) => {
    const { snap } = E.tryGrammar(runs[s], f && set(f.i, f.to), 'force' + s);
    return { f0: runs[s].lineages[0].snaps[0].grammar.f || '', said: said(snap, s) };
  };
  const one = x => x.ipa + '|' + x.parts.map(p => p.gloss).join(' '), said = (snap, s) => CLAUSES.map(c => { const r = Gr.realize(c, snap.words, snap.grammar, forms[s]); return [one(r), ...(MAIN ? [] : r.also.map(one).sort())].join('\n'); });
  // no language starts in this state: put some there first, and go back from it
  const back = (s, j) => { const R = runs[s], first = E.tryGrammar(R, set(j.i, j.from), 'there' + s); if (first.snap.grammar.f[j.i] !== String(j.from) || !Gf.applies(first.snap.grammar.f, j.i)) return null; const L = first.L, R2 = { cfg: R.cfg, lineages: [{ L, table: R.lineages[0].table }] }, two = E.tryGrammar(R2, set(j.i, j.to), 'back' + s), say = x => said(x.snap, s); return [say(first), say(two)]; };
  const base = starts.map((_, s) => run(s, null)), I = Gf.index(), model = Gf.data().gbi.families.all.cells, jobs = [], out = [];
  const control = part ? 0 : base.slice(0, 10).filter((b, s) => run(s, null).said.join('\n') !== b.said.join('\n')).length;
  I.ids.forEach((id, i) => { if (!ONLY || ONLY.split(',').includes(id)) I.states[i].forEach((st, from) => { for (const [t] of model[id + '|' + st].o) jobs.push({ id, i, st, from, t, to: I.states[i].indexOf(t) }); }); });
  for (const [k, j] of jobs.entries()) {
    if (k % JOBS !== part) continue;
    const fit = base.map((b, s) => [b, s]).filter(([b]) => b.f0[j.i] === String(j.from) && Gf.applies(b.f0, j.i)).slice(0, TRIES), shows = {}, dull = []; let hit = 0;
    for (const [b, s] of fit) { const now = run(s, j).said, d = now.map((x, c) => x !== b.said[c] ? c : -1).filter(c => c >= 0); if (d.length) hit++; else dull.push(s); for (const c of d) shows[c] = (shows[c] || 0) + 1; }
    let tried = fit.length;
    if (!tried) for (let s = 0; s < base.length && tried < TRIES; s++) { const p = base[s].f0[j.i] !== '.' && Gf.applies(base[s].f0, j.i) && back(s, j); if (!p) continue; tried++; const d = p[0].map((x, c) => x !== p[1][c] ? c : -1).filter(c => c >= 0); if (d.length) hit++; else dull.push(s); for (const c of d) shows[c] = (shows[c] || 0) + 1; }
    out.push({ id: j.id, from: j.st, to: j.t, tried, put: !fit.length, changed: hit, shows, dull, q: Gf.question(j.id) });
  }
  return { control, out };
}

if (PART != null) fs.writeSync(1, JSON.stringify(audit(+PART)));
else {
  const run = p => new Promise((ok, no) => { let s = ''; const c = spawn(process.execPath, [__filename, ...process.argv.slice(2), '--jobs', JOBS, '--part', p], { stdio: ['ignore', 'pipe', 'inherit'] }); c.stdout.on('data', x => { s += x; }); c.on('close', code => code ? no(new Error('part ' + p + ' failed')) : ok(JSON.parse(s))); });
  Promise.all(Array.from({ length: JOBS }, (_, p) => run(p))).then(all => {
    const out = all.flatMap(a => a.out).sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : a.from < b.from ? -1 : 1), control = all.reduce((s, a) => s + a.control, 0);
    if (arg('--json')) fs.writeFileSync(arg('--json'), JSON.stringify(out));
    if (process.argv.includes('--examples')) {
      // for each feature the four sentences that change most often with it; of two that change as often, the one fewer other features change
      const hits = {}, busy = {}; for (const o of out) for (const [c, k] of Object.entries(o.shows)) { (hits[o.id] = hits[o.id] || {})[c] = (hits[o.id][c] || 0) + k; busy[c] = (busy[c] || 0) + 1; }
      const map = Object.fromEntries(Object.entries(hits).map(([id, h]) => [id, Object.keys(h).sort((a, b) => h[b] - h[a] || busy[a] - busy[b]).slice(0, 4).map(Number)]));
      fs.writeFileSync(path.join(__dirname, '../src/examplemap.js'), `// Panini: which sentences of src/examples.js show a grammar feature best, as positions. Generated by tools/grammar-audit.js --examples.\nconst MAP = ${JSON.stringify(map)};\nif (typeof module !== 'undefined') module.exports = MAP; else window.PaniniExampleMap = MAP;\n`);
    }
    const show = process.argv.includes('--all') ? out : out.filter(o => o.changed < o.tried || !o.tried); if (show.length < out.length) console.log('Only transitions that don’t always take effect (--all for every one):');
    for (const o of show) console.log(`${!o.tried ? '?  ' : !o.changed ? 'NO ' : o.changed < o.tried ? '~  ' : 'yes'} ${o.id.padEnd(11)} ${o.from}>${o.to}`.padEnd(34), `${o.changed}/${o.tried}`.padEnd(6), o.q.slice(0, 150));
    const n = f => out.filter(f).length;
    console.log(`control (should be 0): ${control}; transitions ${out.length}: always take effect ${n(o => o.tried && o.changed === o.tried)}, sometimes ${n(o => o.changed && o.changed < o.tried)}, never ${n(o => o.tried && !o.changed)}, no language to start from ${n(o => !o.tried)}`);
    process.exitCode = control || n(o => o.tried && !o.changed) ? 1 : 0;
  }).catch(e => { console.error(e.message); process.exitCode = 1; });
}
