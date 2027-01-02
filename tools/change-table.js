// The measured change table: for each family, each ancestor sound and each environment, the
// probability of every outcome, P(outcome | sound, environment, family). Built from the full
// correspondence counts that tools/measure-changes.js writes (raw/pairs/correspondences.json).
//
// - Each daughter is one witness. A family's distribution is the mean of its daughters'
//   distributions, so a daughter with more pairs doesn't outvote the others.
// - A cell is a sound in a context: the class of the sound before and after it (# word edge,
//   C consonant, F front vowel or j, V other vowel), with ' marking a stressed vowel (C_F: after a
//   consonant, before a front vowel).
// - Every cell keeps its opportunities (how many times the sound occurred in that environment),
//   so a rate is per chance to change, not a raw count.
// - Where both are available, the version with both sides in one transcription system (eSpeak) is used.
// Usage: node tools/change-table.js [family] [sound]   prints coverage, or one family's cells for a sound
const fs = require('fs');
const path = require('path');

const DIR = path.join(__dirname, '..', 'raw', 'pairs');
const edges = JSON.parse(fs.readFileSync(path.join(DIR, 'correspondences.json'), 'utf8'));

// one variant per daughter: eSpeak-both-sides where it exists
const chosen = new Map();
for (const e of edges) {
  const daughter = e.edge.replace(' (eSpeak)', '');
  if (!chosen.has(daughter) || e.variant === 'espeak') chosen.set(daughter, e);
}
const families = new Map();
for (const e of chosen.values()) { if (!families.has(e.family)) families.set(e.family, []); families.get(e.family).push(e); }

function familyTable(es) {
  const cells = new Map();
  for (const e of es) for (const c of e.cells) {
    const k = c.a + '|' + c.env;
    if (!cells.has(k)) cells.set(k, { a: c.a, env: c.env, opp: 0, witnesses: [] });
    const t = cells.get(k);
    t.opp += c.opp;
    const p = {}; for (const [o, n] of Object.entries(c.outs)) p[o] = n / c.opp;
    t.witnesses.push({ edge: e.edge, opp: c.opp, p, centuries: (e.to - e.from) / 100 });
  }
  for (const t of cells.values()) {
    const p = {}; for (const w of t.witnesses) for (const [o, x] of Object.entries(w.p)) p[o] = (p[o] || 0) + x / t.witnesses.length;
    t.p = p;
    t.keep = p[t.a] || 0; // share that stays unchanged
  }
  return cells;
}

const T = new Map([...families].map(([f, es]) => [f, familyTable(es)]));
fs.writeFileSync(path.join(DIR, 'change-table.json'), JSON.stringify(Object.fromEntries([...T].map(([f, cells]) => [f, [...cells.values()]]))));

const [fam, snd] = process.argv.slice(2);
if (fam && snd) {
  const cells = [...(T.get(fam) || new Map()).values()].filter(c => c.a === snd).sort((x, y) => y.opp - x.opp);
  for (const c of cells) {
    console.log(`${c.a} ${c.env.padEnd(6)} ${String(c.opp).padStart(5)} chances, ${c.witnesses.length} daughters: ` +
      Object.entries(c.p).sort((x, y) => y[1] - x[1]).slice(0, 6).map(([o, x]) => `${o} ${(100 * x).toFixed(0)}%`).join(', '));
    for (const w of c.witnesses) console.log(`      ${w.edge.padEnd(40)} ${String(w.opp).padStart(4)}  ` + Object.entries(w.p).sort((x, y) => y[1] - x[1]).slice(0, 4).map(([o, x]) => `${o} ${(100 * x).toFixed(0)}%`).join(', '));
  }
} else {
  console.log('family                      daughters  sounds  cells  cells with >=10 / >=50 chances  outcomes seen  mean share unchanged');
  for (const [f, cells] of T) {
    const cs = [...cells.values()];
    const sounds = new Set(cs.map(c => c.a)).size;
    const outs = cs.reduce((n, c) => n + Object.keys(c.p).length, 0);
    const keep = cs.reduce((s, c) => s + c.keep * c.opp, 0) / cs.reduce((s, c) => s + c.opp, 0);
    console.log(`${f.padEnd(28)} ${String(families.get(f).length).padStart(9)} ${String(sounds).padStart(7)} ${String(cs.length).padStart(6)} ${String(cs.filter(c => c.opp >= 10).length).padStart(16)} / ${String(cs.filter(c => c.opp >= 50).length).padEnd(14)} ${String(outs).padStart(13)}  ${(100 * keep).toFixed(0)}%`);
  }
}
