// Are homophones replaced faster? Measures the factor the engine applies to the replacement rate of a
// word that sounds like another (MODELS.md section 4.2; was 2.5, taken from conlang).
//
// Data: IE-CoR (Heggarty et al. 2023, CC BY 4.0; raw/iecor/ forms.csv, cognates.csv, languages.csv),
// 170 meanings with expert cognate judgements. Pairs: an attested ancestor and its modern descendants
// (PAIRS below). For each pair and meaning: the ancestor's word is *retained* if the descendant has a
// word for that meaning in one of its cognate sets, else *replaced*.
// A meaning is an accidental **homophone** in the ancestor if one of its forms is identical (ignoring
// stress, length, tone marks and separators) to a form of another meaning with no cognate set in
// common. Same form and the same etymon (cognate superset, else root form and language) is polysemy
// (one word, two senses): those rows are left out.
// Model: P(retained) = exp(−s_m · k_p · β^H), with s_m each meaning's own rate, k_p each pair's own
// rate (span and pace together), H = 1 for a homophone, and β the factor wanted: β > 1 means
// homophones are replaced faster. All fitted by maximum likelihood (alternating one-dimensional
// searches). 95% interval by a bootstrap over branches (Romance, Germanic …), so related pairs come
// in and out together.
// Caveats: homophony is only seen at the ancestor's date, and it may have been resolved by sound
// change soon after, which pulls β toward 1; the engine applies its factor only while two words are
// identical. Word lists of about 170 meanings have few homophones.
// Usage: node tools/homophone-replacement.js [--b 300]
const fs = require('fs');
const path = require('path');

const DIR = path.join(__dirname, '..', 'raw', 'iecor');
const args = process.argv.slice(2);
const B = +(args.includes('--b') ? args[args.indexOf('--b') + 1] : 300);
function csv(file) {
  const text = fs.readFileSync(file, 'utf8'), rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true; else if (c === ',') { row.push(f); f = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(f); f = ''; if (row.length > 1 || row[0]) rows.push(row); row = []; }
    else f += c;
  }
  if (f || row.length) { row.push(f); rows.push(row); }
  const [h, ...rest] = rows; return rest.map(r => Object.fromEntries(h.map((k, i) => [k, r[i] || ''])));
}
// ancestor id -> [branch, descendant ids] (IE-CoR language ids)
const PAIRS = {
  112: ['Romance', [17, 25, 39, 42, 56, 59, 62, 63, 68, 76, 122, 189, 220, 281, 305, 311]], // Latin
  204: ['Romance', [68]], 209: ['Romance', [25]], 289: ['Romance', [17]],                    // Old Spanish, Old French, Old Catalan
  110: ['Greek', [32, 195, 201, 210, 211]],                                                   // Ancient Greek
  298: ['Germanic', [22]], 302: ['Germanic', [36, 23, 58, 304, 20, 69, 145]], 157: ['Germanic', [69, 145]], // Old English, Old Icelandic, Old Swedish
  295: ['Germanic', [27, 120, 263]], 299: ['Germanic', [27, 120, 263]], 300: ['Germanic', [21, 24]], 301: ['Germanic', [26]], // OHG, MHG, Middle Dutch, Old Frisian
  105: ['Indo-Aryan', [10, 35, 50, 51, 65, 111, 119, 144, 222, 266, 272]],                   // Vedic (core Indo-Aryan; Nuristani left out)
  127: ['Celtic', [38, 115]], 239: ['Celtic', [236]], 150: ['Celtic', [236]], 172: ['Celtic', [229, 234]], 148: ['Celtic', [229, 234]], // Old Irish, Welsh, Breton
  129: ['Armenian', [7, 8]],                                                                  // Classical Armenian
  238: ['Slavic', [55]], 243: ['Slavic', [18]], 100: ['Slavic', [15, 92]],                   // Old Polish, Old Czech, Old Church Slavonic
  178: ['Iranian', [54]],                                                                     // Middle Persian
};
const forms = csv(path.join(DIR, 'forms.csv')), cog = csv(path.join(DIR, 'cognates.csv'));
// IE-CoR's cognate sets are per meaning, so one word with two senses has two sets. The etymon (a
// superset, else the root form and language) tells polysemy (same etymon) from accidental homophony.
const etymon = new Map(csv(path.join(DIR, 'cognatesets.csv')).map(c => [c.ID, c.supersetid ? 'super' + c.supersetid : c.Root_Form ? (c.Root_Language + '|' + c.Root_Form.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f*\-\s]/g, '')) : 'set' + c.ID]));
const setsOf = new Map(), etyOf = new Map();
for (const c of cog) { if (!setsOf.has(c.Form_ID)) { setsOf.set(c.Form_ID, new Set()); etyOf.set(c.Form_ID, new Set()); } setsOf.get(c.Form_ID).add(c.Cognateset_ID); etyOf.get(c.Form_ID).add(etymon.get(c.Cognateset_ID) || 'set' + c.Cognateset_ID); }
const norm = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯˈˌːˑ\-\s.()/]/g, '');
// per language and meaning: { sets: Set, forms: Set }
const lex = new Map();
for (const f of forms) {
  const k = f.Language_ID + '|' + f.Parameter_ID;
  if (!lex.has(k)) lex.set(k, { sets: new Set(), ety: new Set(), forms: new Set() });
  const x = lex.get(k); for (const s of setsOf.get(f.ID) || []) x.sets.add(s); for (const e of etyOf.get(f.ID) || []) x.ety.add(e);
  const n = norm(f.Phonemic || f.Form || f.Value); if (n) x.forms.add(n);
}
const meanings = [...new Set(forms.map(f => f.Parameter_ID))];
const rows = []; let homophones = 0, polysemy = 0;
for (const [a, [branch, ds]] of Object.entries(PAIRS)) {
  const A = meanings.map(m => [m, lex.get(a + '|' + m)]).filter(([, x]) => x && x.sets.size && x.forms.size);
  const H = new Map();
  for (const [m, x] of A) {
    let hom = false, poly = false;
    for (const [m2, y] of A) {
      if (m2 === m || ![...x.forms].some(f => y.forms.has(f))) continue;
      if ([...x.ety].some(e => y.ety.has(e))) poly = true; else hom = true;
    }
    H.set(m, poly ? null : hom ? 1 : 0);
    if (poly) polysemy++; else if (hom) homophones++;
  }
  for (const d of ds) for (const [m, x] of A) {
    const h = H.get(m), y = lex.get(d + '|' + m);
    if (h === null || !y || !y.sets.size) continue;
    rows.push({ pair: a + '>' + d, anc: a, branch, m, h, kept: [...x.sets].some(s => y.sets.has(s)) ? 1 : 0 });
  }
}
// maximum likelihood: P(kept) = exp(−s_m · k_p · β^h)
const logLik = (r, s, k, beta) => { const lam = s * k * (r.h ? beta : 1); const p = Math.exp(-lam); return r.kept ? -lam : Math.log(Math.max(1e-12, 1 - p)); };
function argmax1(f, lo, hi) { let best = lo, bl = -Infinity; for (let x = lo; x <= hi + 1e-9; x += (hi - lo) / 80) { const l = f(x); if (l > bl) { bl = l; best = x; } } const st = (hi - lo) / 80; for (let x = best - st; x <= best + st; x += st / 20) { const l = f(x); if (l > bl) { bl = l; best = x; } } return best; }
function fit(rs) {
  const byM = new Map(), byP = new Map();
  for (const r of rs) { (byM.get(r.m) || byM.set(r.m, []).get(r.m)).push(r); (byP.get(r.pair) || byP.set(r.pair, []).get(r.pair)).push(r); }
  const s = new Map([...byM.keys()].map(m => [m, 0.5])), k = new Map([...byP.keys()].map(p => [p, 1]));
  let beta = 1;
  for (let it = 0; it < 8; it++) {
    for (const [m, xs] of byM) s.set(m, Math.exp(argmax1(ls => xs.reduce((a, r) => a + logLik(r, Math.exp(ls), k.get(r.pair), beta), 0), -7, 3)));
    for (const [p, xs] of byP) k.set(p, Math.exp(argmax1(lk => xs.reduce((a, r) => a + logLik(r, s.get(r.m), Math.exp(lk), beta), 0), -4, 4)));
    const mk = Math.exp([...k.values()].reduce((a, v) => a + Math.log(v), 0) / k.size); for (const p of k.keys()) k.set(p, k.get(p) / mk); for (const m of s.keys()) s.set(m, s.get(m) * mk);
    const hs = rs.filter(r => r.h);
    beta = Math.exp(argmax1(lb => hs.reduce((a, r) => a + logLik(r, s.get(r.m), k.get(r.pair), Math.exp(lb)), 0), -3, 3));
  }
  return { beta, s, k };
}
const full = fit(rows);
const hr = rows.filter(r => r.h);
const expKept = hr.reduce((a, r) => a + Math.exp(-full.s.get(r.m) * full.k.get(r.pair)), 0);
console.log(`${Object.keys(PAIRS).length} ancestors, ${rows.length} ancestor–descendant rows; ancestors' accidental homophones ${homophones} (polysemy left out: ${polysemy}), ${hr.length} homophone rows`);
console.log(`homophones kept: ${hr.reduce((a, r) => a + r.kept, 0)} of ${hr.length}; expected if homophony made no difference: ${expKept.toFixed(1)}`);
let seed = 17; const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
const branches = [...new Set(rows.map(r => r.branch))], reps = [];
for (let b = 0; b < B; b++) {
  const rs = []; branches.forEach((_, i) => { const br = branches[Math.floor(rnd() * branches.length)]; for (const r of rows) if (r.branch === br) rs.push(Object.assign({}, r, { pair: r.pair + '#' + i })); });
  if (rs.some(r => r.h)) reps.push(fit(rs).beta);
}
reps.sort((a, b) => a - b);
console.log(`β (replacement rate of a homophone ÷ of another word) = ${full.beta.toFixed(2)}  (95% ${reps[Math.floor(0.025 * reps.length)].toFixed(2)}–${reps[Math.floor(0.975 * reps.length)].toFixed(2)}, ${reps.length} branch bootstraps)`);
console.log('homophone rows by branch:', branches.map(br => `${br} ${rows.filter(r => r.branch === br && r.h).length}`).join(', '));
fs.writeFileSync(path.join(__dirname, '..', 'raw', 'pairs', 'homophone-replacement.json'), JSON.stringify({ beta: full.beta, interval: [reps[Math.floor(0.025 * reps.length)], reps[Math.floor(0.975 * reps.length)]], rows: rows.length, homophoneRows: hr.length, homophones }, null, 1));
