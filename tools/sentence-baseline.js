// What every starting language says at century 0, so that a change to the sentence builder can be compared with what was there before.
// Usage: node tools/sentence-baseline.js --save file.json      write the sentences of all starting languages
//        node tools/sentence-baseline.js --against file.json   compare; prints each sentence that differs and exits 1 if any does
//        --only id,id   just these languages; --jobs 4   how many processes to share the work between
const path = require('path'), fs = require('fs'), os = require('os'), { spawn } = require('child_process'), src = f => require(path.join(__dirname, '../src', f));
const arg = (k, d) => { const i = process.argv.indexOf(k); return i < 0 ? d : process.argv[i + 1]; }, JOBS = Math.min(+arg('--jobs', 4), os.cpus().length), PART = arg('--part');
const D = src('data.js'), only = arg('--only'), ids = D.LANGUAGES.map(l => l.id).filter(id => !only || only.split(',').includes(id));

function sentences(id) {
  const E = src("engine.js"), { SIMPLE: CLAUSES } = require("./clauses.js"); let out = null;
  D.loadLanguage(id, (err, spec) => {
    if (err) throw err;
    const R = E.simulate({ seed: 'baseline', start: spec, table: 'synthetic', centuries: 1, nMode: 'exactly', nLanguages: 1, lambda: 0, mu: 0 });
    out = CLAUSES.map(c => { const [r] = E.sayClause(R, c, [{ id: 0, gen: 0 }]); return { ipa: r.ipa, gloss: r.parts.map(p => p.gloss).join(' '), gaps: r.gaps }; });
  });
  return out;
}

if (PART != null) { // a worker: its share of the languages, as JSON lines
  ids.filter((_, i) => i % JOBS === +PART).forEach(id => { fs.writeSync(1, JSON.stringify([id, sentences(id)]) + '\n'); });
} else {
  const run = p => new Promise((ok, no) => { let s = ''; const c = spawn(process.execPath, [__filename, ...process.argv.slice(2), '--part', p, '--jobs', JOBS], { stdio: ['ignore', 'pipe', 'inherit'] }); c.stdout.on('data', x => { s += x; }); c.on('close', code => code ? no(new Error('part ' + p + ' failed')) : ok(s)); });
  Promise.all(Array.from({ length: JOBS }, (_, p) => run(p))).then(all => {
    const got = Object.fromEntries(all.join('').trim().split('\n').map(l => JSON.parse(l)));
    if (arg('--save')) { fs.writeFileSync(arg('--save'), JSON.stringify(got)); console.log(Object.keys(got).length, 'languages saved'); return; }
    const was = JSON.parse(fs.readFileSync(arg('--against'))); let n = 0, langs = 0;
    for (const id of Object.keys(got)) { const d = (was[id] || []).map((a, i) => [a, got[id][i]]).filter(([a, b]) => a.ipa !== b.ipa || a.gloss !== b.gloss); if (d.length) langs++; for (const [a, b] of d) { n++; console.log(`${id}  ${a.ipa}  [${a.gloss}]\n  -> ${b.ipa}  [${b.gloss}]`); } }
    console.log(`${n} sentences differ, in ${langs} of ${Object.keys(got).length} languages`); process.exitCode = n ? 1 : 0;
  }).catch(e => { console.error(e.message); process.exitCode = 1; });
}
