// Test 2 for every attested family: how well each model reproduces, cell by cell, how that family's
// real daughters changed. For each family F:
//   ceiling   one real daughter against the mean of the others (families with 3+ daughters)
//   in sample the full table, F's own cells
//   held out  a table built without F (tools/build-change-table.js --without F), its "all" cells
//   synthetic the same table, an invented family pattern drawn around it (around Indo-European for an
//             Indo-European family; one pattern per seed, docs/MEASURED.md section 12)
//   catalog   the hand-written catalog only (table off)
// at the engine's default pace. Columns: overall error (test 1's score), the gap in share unchanged,
// and the outcome overlap (tools/fit-table.js explains both).
// Usage: node tools/heldout.js [--seeds 3] [--scale 0.09]
const { execFileSync } = require('child_process');
const path = require('path');
const os = require('os');
const fs = require('fs');

const args = process.argv.slice(2);
const arg = (k, d) => args.includes(k) ? args[args.indexOf(k) + 1] : d;
const SEEDS = arg('--seeds', '3'), SCALE = arg('--scale', '0.09');
const T = p => path.join(__dirname, p);
const run = (extra, env) => {
  const out = execFileSync('node', [T('fit-table.js'), '--scales', SCALE, '--seeds', SEEDS, '--json', ...extra], { env: Object.assign({}, process.env, env || {}), maxBuffer: 1 << 26 }).toString();
  return JSON.parse(out.split('\n').find(l => l.startsWith('JSON')).slice(4));
};
const own = run([]), catalog = run(['--table', 'off']);
// held out by branch: a table without the family's whole branch (Latin is tested without Old Spanish
// too), so a close relative can't stand in for the family
const branches = [...new Set(own.map(r => r.branch))];
const held = [], synth = [];
const IE = new Set(['Romance', 'Germanic', 'Indo-Aryan', 'Iranian', 'Celtic', 'Slavic', 'Greek', 'Armenian']);
for (const br of branches) {
  const file = path.join(os.tmpdir(), `panini-table-without-${br.replace(/\W/g, '')}.js`);
  execFileSync('node', [T('build-change-table.js'), '--without', br, '--out', file]);
  for (const fam of [...new Set(own.filter(r => r.branch === br).map(r => r.family))]) {
    held.push(...run(['--family', fam, '--table', 'all'], { PANINI_CHANGE_TABLE: file }));
    synth.push(...run(['--family', fam, '--table', IE.has(br) ? 'synthetic:Indo-European' : 'synthetic'], { PANINI_CHANGE_TABLE: file }));
  }
  fs.unlinkSync(file);
}
const f = (x, d = 2) => x == null ? '   —' : x.toFixed(d).padStart(5);
const pc = x => x == null ? '  —' : ((100 * x).toFixed(0) + '%').padStart(4);
console.log('group                         model      overall  gap   overlap');
const rows = { ceil: [], own: [], held: [], syn: [], cat: [] };
for (const r of own) {
  const h = held.find(x => x.group === r.group), y = synth.find(x => x.group === r.group), c = catalog.find(x => x.group === r.group);
  console.log(r.group);
  if (r.ceiling) { console.log(`${''.padEnd(30)}ceiling       —   ${f(r.ceiling.keepErr)}  ${pc(r.ceiling.overlap)}`); rows.ceil.push(r.ceiling); }
  console.log(`${''.padEnd(30)}in sample  ${f(r.err, 3)}  ${f(r.keepErr)}  ${pc(r.overlap)}`);
  console.log(`${''.padEnd(30)}held out   ${f(h.err, 3)}  ${f(h.keepErr)}  ${pc(h.overlap)}`);
  console.log(`${''.padEnd(30)}synthetic  ${f(y.err, 3)}  ${f(y.keepErr)}  ${pc(y.overlap)}`);
  console.log(`${''.padEnd(30)}catalog    ${f(c.err, 3)}  ${f(c.keepErr)}  ${pc(c.overlap)}`);
  rows.own.push(r); rows.held.push(h); rows.syn.push(y); rows.cat.push(c);
}
// per-group results for tools/bootstrap-tests.js
fs.writeFileSync(path.join(__dirname, '..', 'raw', 'pairs', 'heldout.json'), JSON.stringify({ scale: +SCALE, seeds: +SEEDS, groups: own.map(r => ({ group: r.group, family: r.family, branch: r.branch, ceiling: r.ceiling, own: pick(r), held: pick(held.find(x => x.group === r.group)), synthetic: pick(synth.find(x => x.group === r.group)), catalog: pick(catalog.find(x => x.group === r.group)) })) }, null, 1));
function pick(r) { return { err: r.err, keepErr: r.keepErr, overlap: r.overlap }; }
const m = (xs, k) => xs.reduce((s, x) => s + x[k], 0) / xs.length;
console.log(`\nmean over ${own.length} groups:`);
if (rows.ceil.length) console.log(`  ceiling (${rows.ceil.length} groups)        gap ${f(m(rows.ceil, 'keepErr'))}  overlap ${pc(m(rows.ceil, 'overlap'))}`);
for (const [k, label] of [['own', 'in sample'], ['held', 'held out '], ['syn', 'synthetic'], ['cat', 'catalog  ']]) console.log(`  ${label}  overall ${f(m(rows[k], 'err'), 3)}  gap ${f(m(rows[k], 'keepErr'))}  overlap ${pc(m(rows[k], 'overlap'))}`);
