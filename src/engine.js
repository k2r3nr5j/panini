// Panini — simulation engine.
// One step is one century. Each century:
//   1. a random number of regular sound changes is drawn from the catalog, weighted by
//      the language's current state, and each is applied to the whole lexicon;
//   2. some words are replaced (by borrowing, a meaning shift, a compound or a new coinage);
//   3. if a contact language is active, it lends words (borrowing) or reshapes the sound
//      system (language shift / substrate).

const _req = typeof require !== 'undefined';
const Ph = _req ? require('./phonology.js') : window.PaniniPhon;
const { CATALOG } = _req ? require('./changes.js') : window.PaniniChanges;
const D = _req ? require('./data.js') : window.PaniniData;
const { isV, isC, isNuc, isObs, clone } = Ph;

// ---------- randomness ----------
function hashStr(s) { let h = 1779033703 ^ s.length; for (let i = 0; i < s.length; i++) { h = Math.imul(h ^ s.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); } return () => { h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return (h ^= h >>> 16) >>> 0; }; }
function makeRng(seed) {
  let a = hashStr(String(seed))();
  return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function poisson(rng, lambda) { const L = Math.exp(-lambda); let k = 0, p = 1; do { k++; p *= rng(); } while (p > L); return k - 1; }
function weighted(rng, items) { const tot = items.reduce((s, x) => s + x.w, 0); if (tot <= 0) return null; let r = rng() * tot; for (const x of items) { r -= x.w; if (r <= 0) return x; } return items[items.length - 1]; }
const pick = (rng, arr) => arr[Math.floor(rng() * arr.length)];
function shuffle(rng, arr) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

// ---------- lexicon parsing ----------
let CUSTOM_FIELDS = {}; // meanings the user invented, with the field they chose
function meaningInfo(gloss) {
  const m = D.MEANINGS[gloss];
  const field = m ? m[0] : (D.FIELDS[CUSTOM_FIELDS[gloss]] ? CUSTOM_FIELDS[gloss] : 'material');
  const F = D.FIELDS[field];
  return { field, stab: m && m[1] != null ? m[1] : F.stab, borrow: F.borrow };
}

function parseLexicon(text) {
  const words = []; const problems = [];
  const seen = new Set();
  (text || '').split(/\r?\n/).forEach((raw, n) => {
    const line = raw.replace(/#.*$/, '').trim();
    if (!line) return;
    const m = line.match(/^(.+?)\s*(?:=|:|\t)\s*(.+)$/);
    if (!m) { problems.push(`Line ${n + 1}: write it as "meaning = form"`); return; }
    const gloss = m[1].trim(); const form = m[2].trim().split(/[,;~]/)[0].trim();
    if (seen.has(gloss)) { problems.push(`Line ${n + 1}: "${gloss}" appears twice; the first one is used`); return; }
    const { segs, unknown } = Ph.parse(form);
    if (unknown.length) problems.push(`Line ${n + 1}: skipped unknown symbol${unknown.length > 1 ? 's' : ''} ${[...new Set(unknown)].join(' ')}`);
    if (!segs.length) { problems.push(`Line ${n + 1}: no sounds found in "${form}"`); return; }
    seen.add(gloss);
    words.push({ gloss, input: form, segs });
  });
  return { words, problems };
}

// ---------- language objects ----------
function ipa(segs) { return Ph.render(segs); }
function key(segs) { return Ph.render(segs, { noStress: true }); }

function makeLanguage({ name, short, text, stress }, rng) {
  const { words, problems } = parseLexicon(text);
  const marked = words.some(w => w.segs.some(s => s.stress));
  const stressRule = stress || (marked ? 'free' : pick(rng, ['initial', 'penult', 'penult', 'final']));
  const L = { name, short: short || name, stressRule, entries: new Map(), problems };
  for (const w of words) {
    const form = Ph.applyStress(w.segs, stressRule);
    L.entries.set(w.gloss, newEntry(w.gloss, form, { type: 'inherited', gen: 0 }, 0, 'starting form'));
  }
  return L;
}

function newEntry(gloss, form, origin, gen, note) {
  const mi = meaningInfo(gloss);
  return { gloss, ...mi, form, origin, history: [{ gen, ipa: ipa(form), note, origin }] };
}

// ---------- random language generator ----------
const RC = ['p', 't', 'k', 'm', 'n', 's', 'l', 'j', 'w', 'b', 'd', 'g', 'r', 'h', 'ŋ', 'f', 'ʃ', 't͡ʃ', 'z', 'x', 'ʔ', 'ɲ', 't͡s', 'v', 'q', 'kʷ', 'ɾ', 'd͡ʒ', 'pʰ', 'tʰ', 'kʰ', 'ɬ', 'χ', 'β', 'ð', 'θ'];
const RC_W = [10, 10, 10, 10, 10, 9, 8, 8, 8, 7, 7, 7, 6, 6, 5, 5, 5, 4, 3, 3, 3, 3, 3, 3, 2, 2, 2, 2, 2, 2, 2, 1, 1, 1, 1, 1];
function randomLanguage(rng, name) {
  const nC = 10 + Math.floor(rng() * 11);
  const pool = RC.map((s, i) => ({ s, w: RC_W[i] }));
  const cons = [];
  while (cons.length < nC && pool.length) { const x = weighted(rng, pool); cons.push(x.s); pool.splice(pool.indexOf(x), 1); }
  let vowels = ['a', 'i', 'u'];
  if (rng() < 0.75) vowels.push('e', 'o');
  if (rng() < 0.2) vowels.push('ɛ', 'ɔ');
  if (rng() < 0.2) vowels.push('ə');
  if (rng() < 0.12) vowels.push('y');
  if (rng() < 0.25) vowels = vowels.concat(vowels.slice(0, 3).map(v => v + 'ː'));
  const liquids = cons.filter(c => ['r', 'l', 'w', 'j', 'ɾ'].includes(c));
  const clusterP = liquids.length ? rng() * 0.35 : 0;
  const codaP = rng() < 0.3 ? 0 : 0.15 + rng() * 0.4;
  const codas = cons.filter(c => ['m', 'n', 'ŋ', 's', 'r', 'l', 'k', 't', 'p', 'ɾ', 'x', 'ʃ', 'h'].includes(c));
  const syl = () => {
    let s = '';
    if (rng() < 0.85) { s += pick(rng, cons); if (rng() < clusterP) s += pick(rng, liquids); }
    s += pick(rng, vowels);
    if (codas.length && rng() < codaP) s += pick(rng, codas);
    return s;
  };
  const word = () => { const n = weighted(rng, [{ n: 1, w: 3 }, { n: 2, w: 5 }, { n: 3, w: 2 }]).n; let w = ''; for (let i = 0; i < n; i++) w += syl(); return w; };
  const used = new Set();
  const lines = [];
  for (const g of Object.keys(D.MEANINGS)) {
    if (D.MEANINGS[g][0] === 'culture' && rng() < 0.6) continue;
    let w = word(), tries = 0; while (used.has(w) && tries++ < 5) w = word();
    used.add(w); lines.push(`${g} = ${w}`);
  }
  const nm = name || ('Random ' + romanize(word()).replace(/^./, c => c.toUpperCase()) + 'ic');
  return { name: nm, short: nm.replace(/^Random /, ''), text: lines.join('\n'), stress: pick(rng, ['initial', 'penult', 'penult', 'final']) };
}
function romanize(s) { return s.normalize('NFD').replace(/t͡ʃ/g, 'ch').replace(/d͡ʒ/g, 'j').replace(/t͡s/g, 'ts').replace(/[ːʰʷʲ̀-ͯ]/g, '').replace(/ŋ/g, 'ng').replace(/ʃ/g, 'sh').replace(/[ɲ]/g, 'ny').replace(/[ʔ]/g, '').replace(/[θ]/g, 'th').replace(/[ðɾ]/g, 'r').replace(/[χx]/g, 'kh').replace(/[ɛə]/g, 'e').replace(/ɔ/g, 'o').replace(/[^a-z]/g, ''); }

// ---------- state summary used by the catalog ----------
function summarize(L) {
  const invMap = new Map();
  const finals = []; let gem = false, nasStop = false, stopStop = false, maxCl = 0, initCl = false, initSC = false, finCl = false;
  let diph = false, unstFull = false, finV = false, longW = false, back = false, vnc = false, hiatus = false;
  const vowelCount = new Map();
  for (const e of L.entries.values()) {
    const w = e.form;
    for (let i = 0; i < w.length; i++) {
      const s = w[i]; const k = Ph.phonemeKey(s);
      if (!invMap.has(k)) invMap.set(k, { seg: s, n: 0 });
      invMap.get(k).n++;
      const n = w[i + 1];
      if (isV(s)) {
        vowelCount.set(k, (vowelCount.get(k) || 0) + 1);
        if (!s.stress && !(s.h === 1 && s.b === 'c') && w.filter(isNuc).length > 1) unstFull = true;
        if (s.b === 'b') back = true;
        if (Ph.isGlide(n) && !isV(w[i + 2])) diph = true;
        if (isV(n)) hiatus = true;
        if (isC(n) && n.manner === 'nasal' && !n.syl && (i + 2 >= w.length || (isC(w[i + 2]) && !w[i + 2].syl))) vnc = true;
      }
      if (isC(s) && isC(n)) {
        if (Ph.phonemeKey(s) === Ph.phonemeKey(n)) gem = true;
        if (s.manner === 'nasal' && !s.syl && isObs(n) && n.place !== s.place) nasStop = true;
        if (s.manner === 'stop' && (n.manner === 'stop' || n.manner === 'affr') && Ph.phonemeKey(s) !== Ph.phonemeKey(n)) stopStop = true;
      }
    }
    let run = 0; for (const s of w) { if (isC(s) && !s.syl) { run++; maxCl = Math.max(maxCl, run); } else run = 0; }
    if (isObs(w[0]) && isObs(w[1]) && w.length > 2) initCl = true;
    if (isC(w[0]) && w[0].place === 'alv' && w[0].manner === 'fric' && isC(w[1]) && !w[1].syl) initSC = true;
    const n = w.length;
    if (n > 2 && isC(w[n - 1]) && isC(w[n - 2]) && !w[n - 1].syl && !w[n - 2].syl) finCl = true;
    finals.push(w[n - 1]);
    if (isV(w[n - 1]) && !w[n - 1].stress && !w[n - 1].long && w.filter(isNuc).length > 1) finV = true;
    if (w.filter(isNuc).length >= 3) longW = true;
  }
  let common = null, cm = -1;
  for (const [k, n] of vowelCount) { const s = invMap.get(k).seg; if (!s.long && !s.nas && n > cm) { cm = n; common = s; } }
  common = common ? Object.assign(clone(common), { stress: false }) : { t: 'V', h: 3, b: 'c', r: false };
  return {
    inv: [...invMap.values()].map(x => Object.assign(clone(x.seg), { stress: false, _n: x.n })),
    invMap, finals, hasGeminates: gem, clusterNasalStop: nasStop, clusterStopStop: stopStop, maxCluster: maxCl,
    initialClusters: initCl, initialSC: initSC, finalClusters: finCl, commonVowel: common, diphthongs: diph,
    unstressedFull: unstFull, finalVowels: finV, longWords: longW, hasBackVowels: back, vowelNasalCoda: vnc, hiatus,
    stressRule: L.stressRule,
    finalCRatio: finals.filter(s => isC(s)).length / Math.max(1, finals.length),
  };
}

function ruleNotation(rule, S) {
  if (rule.notation) return rule.notation;
  const src = [], dst = [];
  for (const s of S.inv) {
    if (!rule.target(s)) continue;
    const r = rule.change(clone(s), [s], 0);
    src.push(Ph.phonemeKey(s));
    dst.push(r === null ? '∅' : Array.isArray(r) ? r.map(Ph.phonemeKey).join('') : Ph.phonemeKey(r));
  }
  return `${src.join(' ')} > ${dst.join(' ')}${rule.envText ? ' / ' + rule.envText : ''}`;
}

// ---------- applying one regular sound change ----------
function previewRule(L, rule) {
  let affected = 0; const before = new Map(); const after = new Map();
  for (const e of L.entries.values()) {
    const k0 = key(e.form); before.set(k0, (before.get(k0) || 0) + 1);
    const out = rule.applyWord(e.form);
    const k1 = key(out);
    if (k1 !== k0) affected++;
    after.set(k1, (after.get(k1) || 0) + 1);
  }
  const homBefore = [...before.values()].reduce((s, n) => s + n - 1, 0);
  const homAfter = [...after.values()].reduce((s, n) => s + n - 1, 0);
  return { affected, newHomophones: Math.max(0, homAfter - homBefore) };
}

function applyRule(L, rule, gen, rng, irregularity) {
  const examples = [], exceptions = [];
  let affected = 0;
  for (const e of L.entries.values()) {
    let out = rule.applyWord(e.form);
    if (out === e.form) continue;
    out = out.map(clone);
    if (!out.some(isNuc)) continue; // never leave a word with no vowel
    Ph.applyStress(out, rule.newStressRule || L.stressRule);
    const before = ipa(e.form), after = ipa(out);
    if (before === after) { e.form = out; continue; }
    if (irregularity > 0 && rng() < irregularity) { exceptions.push(e.gloss); continue; }
    e.form = out; affected++;
    e.history.push({ gen, ipa: after, note: rule.name, origin: e.origin, sound: true });
    if (examples.length < 4) examples.push({ gloss: e.gloss, from: before, to: after });
  }
  if (rule.newStressRule) L.stressRule = rule.newStressRule;
  return { affected, examples, exceptions };
}

// Draw and apply `n` sound changes. Candidates are drawn from prior weights (catalog weight x the
// lineage's inherited tendency for that family x length pressure x recency), then accepted or
// rejected after one preview pass: changes that hit almost nothing, or that would merge many
// words into homophones, are usually rejected. This needs a few previews per change instead of
// one per catalog entry, which is what makes trees of many lineages affordable.
function soundChangeStep(L, gen, rng, opts, recent, tend, n) {
  const events = [];
  if (n == null) n = poisson(rng, opts.rate);
  for (let k = 0; k < n; k++) {
    const S = summarize(L);
    const N = L.entries.size || 1;
    let segTotal = 0; for (const e of L.entries.values()) segTotal += e.form.length;
    const avgLen = segTotal / N;
    // words that are already short resist further loss; long words invite it
    const erosionF = Math.max(0.04, Math.min(1.6, (avgLen - 2.6) / 2.4));
    const epenF = Math.max(0.3, Math.min(3, 4.5 / avgLen));
    let pool = [];
    for (const c of CATALOG) {
      if (c.id === 'stress-shift' && L.stressRule === 'free' && rng() < 0.5) continue;
      let w = c.weight * Math.exp((tend && tend[c.family]) || 0);
      if (c.family === 'erosion') w *= erosionF;
      if (c.family === 'epenthesis') w *= epenF;
      const ago = recent.get(c.id);
      if (ago != null) w *= ago < 1 ? 0.1 : ago < 5 ? 0.35 : 1; // the same change rarely recurs soon
      pool.push({ w, c });
    }
    let chosen = null;
    for (let tries = 0; tries < 25 && pool.length && !chosen; tries++) {
      const cand = weighted(rng, pool);
      pool = pool.filter(x => x !== cand);
      const rule = cand.c.build(S, rng);
      if (!rule) continue;
      const pv = previewRule(L, rule);
      if (!pv.affected) continue;
      const accept = Math.exp(-8 * pv.newHomophones / N) * Math.min(1, 0.25 + pv.affected / (N * 0.15));
      if (rng() > accept) continue;
      chosen = { rule, family: cand.c.family };
    }
    if (!chosen) break;
    const notation = ruleNotation(chosen.rule, S);
    const res = applyRule(L, chosen.rule, gen, rng, opts.irregularity);
    if (!res.affected) continue;
    recent.set(chosen.rule.id, 0);
    events.push({ gen, lin: L.id, kind: 'sound', id: chosen.rule.id, family: chosen.family, name: chosen.rule.name, desc: chosen.rule.desc, notation, ...res });
  }
  for (const [k, v] of recent) recent.set(k, v + 1);
  return events;
}

// ---------- coining and borrowing words ----------
function coinWord(L, rng) {
  const S = summarize(L);
  const entries = [...L.entries.values()];
  const tmpl = pick(rng, entries).form;
  const C = S.inv.filter(s => isC(s) && !s.syl), Vw = S.inv.filter(isV);
  const wC = C.map(s => ({ s, w: s._n })), wV = Vw.map(s => ({ s, w: s._n }));
  const out = tmpl.map(s => {
    const src = isV(s) ? wV : wC;
    if (!src.length) return clone(s);
    const x = clone(weighted(rng, src).s); delete x._n; x.stress = false; return x;
  });
  return Ph.applyStress(out, L.stressRule === 'free' ? 'free' : L.stressRule);
}

function makeSuffix(L, rng) {
  const S = summarize(L);
  const pref = ['k', 'l', 'n', 't', 't͡s', 'r', 's', 'ɾ'];
  const cs = S.inv.filter(x => isC(x) && !x.syl && pref.includes(Ph.phonemeKey(x)));
  const c = cs.length ? clone(pick(rng, cs)) : clone(S.inv.find(x => isC(x) && !x.syl) || { t: 'C', place: 'alv', manner: 'lat', voice: true });
  delete c._n; c.stress = false;
  const v = clone(S.commonVowel);
  const vs = S.inv.filter(x => isV(x) && !x.long && !x.nas);
  const v2 = vs.length ? Object.assign(clone(pick(rng, vs)), { stress: false }) : clone(v); delete v2._n;
  const segs = S.finalCRatio > 0.4 ? [v2, c] : [v2, c, v];
  return { segs, ipa: Ph.render(segs, { noStress: true }) };
}

function adaptLoan(donorForm, L, rng, keepForeign) {
  const S = summarize(L);
  const tgt = S.inv;
  let out = [];
  const foreign = [];
  for (const s of donorForm) {
    const k = Ph.phonemeKey(s);
    if (S.invMap.has(k)) { out.push(clone(s)); continue; }
    if (rng() < keepForeign) { out.push(clone(s)); foreign.push(k); continue; }
    let best = null, bd = 1e9;
    for (const t of tgt) { const d = Ph.distance(s, t); if (d < bd) { bd = d; best = t; } }
    if (best && bd < 50) { const b = clone(best); delete b._n; b.stress = s.stress; out.push(b); }
    else if (isNuc(s)) out.push(clone(S.commonVowel));
  }
  // phonotactic repair
  const v = () => clone(S.commonVowel);
  if (S.finalCRatio < 0.05 && isC(out[out.length - 1])) out.push(v());
  if (S.maxCluster <= 1) {
    const o = []; for (let i = 0; i < out.length; i++) { o.push(out[i]); if (isC(out[i]) && !out[i].syl && isC(out[i + 1]) && !out[i + 1].syl) o.push(v()); } out = o;
  }
  if (!out.some(isNuc)) out.push(v());
  if (L.stressRule === 'free' && !out.some(s => s.stress)) Ph.applyStress(out, 'penult');
  Ph.applyStress(out, L.stressRule);
  return { form: out, foreign };
}

function lexicalStep(L, gen, rng, opts, contact) {
  const events = [];
  const homo = new Map();
  for (const e of L.entries.values()) { const k = key(e.form); if (!homo.has(k)) homo.set(k, []); homo.get(k).push(e.gloss); }
  const I = contact ? contact.intensity : 0;
  const donor = contact ? contact.donor : null;
  const loanScale = contact && contact.kind === 'shift' ? 0.35 : 1;

  const replace = (e, homophoneWith) => {
    const opts2 = [];
    const de = donor && donor.entries.get(e.gloss);
    if (de) opts2.push({ w: I * e.borrow * 8 * loanScale, type: 'loan' });
    const paths = D.PATHWAYS.filter(([src, tgt]) => tgt === e.gloss && L.entries.has(src));
    if (paths.length) opts2.push({ w: 1.2, type: 'shift', path: pick(rng, paths) });
    const comp = D.COMPOUNDS[e.gloss];
    if (comp && comp.every(p => L.entries.has(p))) opts2.push({ w: 0.7, type: 'compound', parts: comp });
    if (['body', 'animal', 'nature', 'kin', 'material', 'quality'].includes(e.field)) opts2.push({ w: 1.1, type: 'derived' });
    opts2.push({ w: 0.2, type: 'coined' });
    const ch = weighted(rng, opts2);
    const old = ipa(e.form);
    if (ch.type === 'shift' && ipa(L.entries.get(ch.path[0]).form) === old) return;
    if (ch.type === 'loan' && e.origin.type === 'loan' && e.origin.source === donor.short && gen - e.origin.gen < 6) return;
    const why = homophoneWith ? ` (its old word ${old} had become identical to the word for ‘${homophoneWith}’)` : '';
    let note, origin, form;
    if (ch.type === 'loan') {
      const a = adaptLoan(de.form, L, rng, contact.keepForeign);
      form = a.form; origin = { type: 'loan', gen, source: donor.short, sourceForm: ipa(de.form) };
      note = `borrowed from ${donor.short} ${ipa(de.form)}`;
      events.push({ gen, kind: 'loan', gloss: e.gloss, from: old, to: ipa(form), source: donor.short, sourceForm: ipa(de.form), foreign: a.foreign, replaced: true, why });
    } else if (ch.type === 'shift') {
      const [src, , kind] = ch.path;
      form = L.entries.get(src).form.map(clone); origin = { type: 'shift', gen, from: src, kind };
      note = `the word for ‘${src}’ took over this meaning (${kind})`;
      events.push({ gen, kind: 'shift', gloss: e.gloss, from: old, to: ipa(form), src, pathway: kind, why });
    } else if (ch.type === 'compound') {
      form = [...L.entries.get(ch.parts[0]).form, ...L.entries.get(ch.parts[1]).form].map(clone).map(s => Object.assign(s, { stress: false }));
      Ph.applyStress(form, L.stressRule === 'free' ? 'free' : L.stressRule);
      origin = { type: 'compound', gen, parts: ch.parts };
      note = `new compound of ‘${ch.parts[0]}’ + ‘${ch.parts[1]}’`;
      events.push({ gen, kind: 'compound', gloss: e.gloss, from: old, to: ipa(form), parts: ch.parts, why });
    } else if (ch.type === 'derived') {
      if (!L.suffix) L.suffix = makeSuffix(L, rng);
      form = [...e.form.map(clone), ...L.suffix.segs.map(clone)].map(s => Object.assign(s, { stress: false }));
      if (L.stressRule === 'free') { const nuc = Ph.nucleusIdx(e.form); const st = e.form.findIndex(s => s.stress); if (st >= 0) form[st].stress = true; }
      Ph.applyStress(form, L.stressRule);
      origin = { type: 'derived', gen, base: old, suffix: L.suffix.ipa };
      note = `the diminutive ${old} + -${L.suffix.ipa} replaced the plain word`;
      events.push({ gen, kind: 'derived', gloss: e.gloss, from: old, to: ipa(form), suffix: L.suffix.ipa, why });
    } else {
      form = coinWord(L, rng); origin = { type: 'coined', gen };
      note = 'replaced by a new word of unknown origin';
      events.push({ gen, kind: 'coined', gloss: e.gloss, from: old, to: ipa(form), why });
    }
    e.form = form; e.origin = origin;
    e.history.push({ gen, ipa: ipa(form), note, origin, replaced: old });
  };

  for (const e of shuffle(rng, [...L.entries.values()])) {
    let r = opts.lexRate * (1.7 - 1.6 * e.stab);
    const k = key(e.form);
    const others = (homo.get(k) || []).filter(g => g !== e.gloss);
    if (others.length) r *= 2.5;
    if (donor && donor.entries.has(e.gloss)) r += I * e.borrow * 0.22 * loanScale;
    const last = e.history[e.history.length - 1];
    if (last.replaced && gen - last.gen < 3) continue; // a fresh word is not replaced again right away
    if (rng() < r) replace(e, others[0]);
  }

  // new concepts arriving with contact (or, rarely, invented at home)
  const allGlosses = new Set([...(donor ? donor.entries.keys() : []), ...Object.keys(D.MEANINGS)]);
  for (const g of allGlosses) {
    if (L.entries.has(g)) continue;
    const mi = meaningInfo(g);
    const de = donor && donor.entries.get(g);
    if (de && rng() < I * mi.borrow * 0.6 * (contact.kind === 'shift' ? 0.6 : 1)) {
      const a = adaptLoan(de.form, L, rng, contact.keepForeign);
      L.entries.set(g, newEntry(g, a.form, { type: 'loan', gen, source: donor.short, sourceForm: ipa(de.form), newConcept: true }, gen, `borrowed from ${donor.short} ${ipa(de.form)} along with the thing itself`));
      events.push({ gen, kind: 'loan', gloss: g, to: ipa(a.form), source: donor.short, sourceForm: ipa(de.form), foreign: a.foreign, newConcept: true });
    } else if (D.MEANINGS[g] && rng() < 0.006) {
      const comp = D.COMPOUNDS[g];
      if (comp && comp.every(p => L.entries.has(p))) {
        const form = [...L.entries.get(comp[0]).form, ...L.entries.get(comp[1]).form].map(clone).map(s => Object.assign(s, { stress: false }));
        Ph.applyStress(form, L.stressRule === 'free' ? 'free' : L.stressRule);
        L.entries.set(g, newEntry(g, form, { type: 'compound', gen, parts: comp, newConcept: true }, gen, `new word for a new thing: ‘${comp[0]}’ + ‘${comp[1]}’`));
        events.push({ gen, kind: 'compound', gloss: g, to: ipa(form), parts: comp, newConcept: true });
      }
    }
  }
  return events;
}

// ---------- substrate / language-shift effects on sound ----------
function substrateStep(L, gen, rng, contact) {
  const events = [];
  if (rng() > contact.intensity * 0.55) return events;
  const S = summarize(L), DS = summarize(contact.donor);
  const opts = [];
  if (contact.donor.stressRule !== 'free' && contact.donor.stressRule !== L.stressRule) opts.push({ w: 1, type: 'stress' });
  const missing = S.inv.filter(s => !DS.invMap.has(Ph.phonemeKey(s)) && s._n >= 2);
  if (missing.length) opts.push({ w: 3, type: 'merge' });
  if (S.inv.some(s => isV(s) && s.long) && !DS.inv.some(s => isV(s) && s.long)) opts.push({ w: 1, type: 'length' });
  const ch = weighted(rng, opts);
  if (!ch) return events;
  let rule;
  if (ch.type === 'stress') {
    const r = contact.donor.stressRule;
    rule = { id: 'contact-stress', name: `Stress pattern copied from ${contact.donor.short}`, desc: `Speakers shifting from ${contact.donor.short} carry over its stress on the ${{ initial: 'first', penult: 'second-to-last', final: 'last' }[r]} syllable.`, notation: `stress > ${r}`, newStressRule: r, applyWord: w => Ph.applyStress(w.map(clone), r) };
  } else if (ch.type === 'length') {
    rule = { id: 'contact-length', name: `Vowel length lost under ${contact.donor.short} influence`, desc: `${contact.donor.short} has no long vowels, and the shifting speakers do not keep the distinction.`, notation: 'Vː > V', applyWord: w => w.some(s => isV(s) && s.long) ? w.map(s => isV(s) && s.long ? Object.assign(clone(s), { long: false }) : s) : w };
  } else {
    const m = pick(rng, missing);
    const mk = Ph.phonemeKey(m);
    let best = null, bd = 1e9; for (const t of DS.inv) { const d = Ph.distance(m, t); if (d < bd) { bd = d; best = t; } }
    if (!best || bd > 6) return events;
    const bk = Ph.phonemeKey(best);
    rule = { id: 'contact-merger', name: `${mk} replaced by ${bk}`, desc: `${contact.donor.short} has no ${mk}. Shifting speakers substitute their own ${bk}, and the substitution spreads to the whole community.`, notation: `${mk} > ${bk}`, applyWord: w => w.some(s => Ph.phonemeKey(s) === mk) ? w.map(s => Ph.phonemeKey(s) === mk ? Object.assign(clone(best), { stress: s.stress, _n: undefined }) : s) : w };
  }
  const res = applyRule(L, rule, gen, rng, 0);
  if (res.affected) events.push({ gen, kind: 'sound', contact: true, id: rule.id, family: 'contact', name: rule.name, desc: rule.desc, notation: rule.notation, ...res });
  return events;
}

// ---------- snapshots ----------
function snapshot(L, gen, rates) {
  const words = {};
  const comp = { inherited: 0, derived: 0, shift: 0, compound: 0, loan: 0, coined: 0 };
  for (const e of L.entries.values()) { words[e.gloss] = [ipa(e.form), e.origin.type]; comp[e.origin.type]++; }
  return { gen, words, comp, stressRule: L.stressRule, rates };
}

// Sound inventory of a snapshot (computed on demand by the page)
function inventoryOf(words) {
  const inv = new Map();
  for (const [form] of Object.values(words)) {
    for (const s of Ph.parse(form).segs) { const k = Ph.phonemeKey(s); if (!inv.has(k)) inv.set(k, { key: k, seg: Object.assign(s, { stress: false }), n: 0 }); inv.get(k).n++; }
  }
  return [...inv.values()];
}

// ---------- relaxed clocks ----------
// Every lineage carries log-rate multipliers that follow an Ornstein-Uhlenbeck process (Brownian
// motion with a weak pull back to the mean): x' = x + theta*(0 - x) + sigma*Z per century. Daughters
// inherit their parent's current values, so sisters start alike and drift apart, distant branches
// can differ a lot, and a single branch speeds up and slows down over time. theta = 0 gives pure
// Brownian motion. Each change family gets its own inherited "tendency" process too, so related
// languages share leanings (Sapir's drift).
const FAMILIES = [...new Set(CATALOG.map(c => c.family))];
const CLOCKS = ['sound', 'lex', 'irr', 'borrow'];
const DEFAULTS = {
  centuries: 30,
  lambda: 0.11, mu: 0.03,                           // birth-death: splits and extinctions per lineage per century
  nLanguages: 10, nMode: 'about',                   // languages alive at the end: 'about' N (expected value), 'exactly' N (conditioned) or 'atmost' N (cap)
  spread: 1,                                        // 'about' mode: 1 = the natural birth-death spread; smaller = tighter around N
  rho: 0,                                           // how much a daughter's rates inherit from its parent (0 = uncorrelated)
  splitSpread: 0.5,                                 // spread of fresh rate draws when theta = 0 (pure Brownian motion)
  soundRate: 1.5, lexRate: 0.01, irregularity: 0.03, // rates for a lineage whose clock sits at the mean
  sigma: 0.1, theta: 0.02,                          // clock diffusion and pull, in log units per century
  tendSigma: 0.15,                                   // diffusion of per-family tendencies
  burstProb: 0.03, burstChanges: 3, burstLex: 4,    // rare bursts of change right after a split
  fixedRates: false,
};
function gauss(rng) { let u = 0, v = 0; while (!u) u = rng(); while (!v) v = rng(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
const ouStep = (x, rng, sigma, theta) => x + theta * (0 - x) + sigma * gauss(rng);
const stationarySD = (sigma, theta) => theta > 0 ? sigma / Math.sqrt(2 * theta) : 0;

function copyLanguage(L) {
  const C = { name: L.name, short: L.short, stressRule: L.stressRule, suffix: L.suffix, entries: new Map(), problems: [] };
  for (const [g, e] of L.entries) C.entries.set(g, Object.assign({}, e, { form: e.form.map(clone), history: e.history.slice() }));
  return C;
}

const NAME_ENDS = ['ic', 'ish', 'an', 'ese', 'ian', 'i', 'ar', 'ene'];
function nameFrom(L, rng, taken) {
  const es = [...L.entries.values()];
  for (let t = 0; t < 30; t++) {
    let r = romanize(ipa(pick(rng, es).form));
    if (r.length < 2) continue;
    r = r.slice(0, 3 + Math.floor(rng() * 3)).replace(/[aeiou]+$/, '');
    if (r.length < 2) continue;
    const nm = r[0].toUpperCase() + r.slice(1) + pick(rng, NAME_ENDS);
    if (!taken.has(nm)) { taken.add(nm); return nm; }
  }
  const nm = 'Lineage ' + (taken.size + 1); taken.add(nm); return nm;
}

// ---------- the tree ----------
// The tree is generated first, without any language, because that makes conditioning cheap.
// Every mode conditions on survival: a family that dies out entirely is redrawn.
//   'about'   N: lambda is calibrated so the expected number of surviving languages is N. With
//              spread = 1 the count then varies as a birth-death process naturally does (roughly
//              geometric). With spread < 1 a target count is drawn from a tighter distribution
//              with mean N and the tree is conditioned on that target.
//   'exactly' N: redrawn until exactly N languages are alive at the end.
//   'atmost'  N: splits that would push the number alive above N are suppressed
//              (a diversity-dependent birth-death process).
function growOnce(rng, cfg, lambda, cap, abortAbove) {
  const pDie = 1 - Math.exp(-cfg.mu);
  const T = [{ id: 0, parent: null, born: 0, end: null, endType: null, children: [] }];
  let living = 1;
  for (let gen = 1; gen < cfg.centuries && living > 0; gen++) {
    for (const lin of T.filter(l => l.end == null)) {
      if (rng() < pDie) { lin.end = gen; lin.endType = 'extinct'; living--; continue; }
      let k = poisson(rng, lambda);
      if (cap != null) k = Math.min(k, cap - living);
      if (k > 0) {
        lin.end = gen; lin.endType = 'split'; living += k;
        for (let j = 0; j <= k; j++) {
          const c = { id: T.length, parent: lin.id, born: gen, end: null, endType: null, children: [], burst: rng() < cfg.burstProb };
          T.push(c); lin.children.push(c.id);
        }
      }
    }
    if (abortAbove != null && living > abortAbove) return { T, alive: living, aborted: true };
  }
  for (const l of T) if (l.end == null) { l.end = cfg.centuries; l.endType = 'alive'; }
  return { T, alive: T.filter(l => l.endType === 'alive').length, aborted: false };
}

// Expected number of surviving languages for a splitting rate, estimated by simulating many
// trees with fixed seeds (the closed-form birth-death mean does not match whole-century steps).
const CAL_CACHE = new Map();
function meanSurvivors(lambda, cfg, M) {
  let sum = 0, n = 0;
  for (let i = 0; i < M; i++) {
    const r = growOnce(makeRng('calibrate|' + i), Object.assign({}, cfg, { burstProb: 0 }), lambda, null, 400);
    if (r.alive === 0) continue;
    sum += r.aborted ? 400 : r.alive; n++;
  }
  return n ? sum / n : 0;
}
function calibrateLambda(E, cfg) {
  const key = [E, cfg.mu, cfg.centuries].join('|');
  if (CAL_CACHE.has(key)) return CAL_CACHE.get(key);
  let lo = 0.001, hi = 1.2;
  for (let it = 0; it < 22; it++) {
    const mid = (lo + hi) / 2;
    if (meanSurvivors(mid, cfg, 1000) < E) lo = mid; else hi = mid;
  }
  const lam = (lo + hi) / 2;
  CAL_CACHE.set(key, lam);
  return lam;
}
function gammaSample(rng, k, theta) { // Marsaglia & Tsang, k >= 1
  const d = k - 1 / 3, c = 1 / Math.sqrt(9 * d);
  for (;;) {
    let x, v; do { x = gauss(rng); v = 1 + c * x; } while (v <= 0);
    v = v * v * v; const u = rng();
    if (u < 1 - 0.0331 * x ** 4 || Math.log(u) < 0.5 * x * x + d * (1 - v + Math.log(v))) return d * v * theta;
  }
}

function generateTree(cfg, seed) {
  const N = Math.max(1, cfg.nLanguages | 0);
  let lambda = cfg.lambda, target = N, mode = cfg.nMode;
  const info = { target: N, mode, lambdaUsed: lambda };
  if (mode === 'about') {
    lambda = N === 1 ? Math.min(cfg.lambda, cfg.mu) : calibrateLambda(N, cfg);
    info.lambdaUsed = lambda;
    if ((cfg.spread ?? 1) >= 0.999 || N === 1) {
      for (let attempt = 1; attempt <= 5000; attempt++) {
        const r = growOnce(makeRng(seed + '|tree|' + attempt), cfg, lambda, null, 400);
        if (r.aborted || r.alive === 0) continue;
        return Object.assign(info, { tree: r.T, attempts: attempt, alive: r.alive, hit: true });
      }
    } else {
      // tighter than natural: target count = 1 + negative binomial with mean N - 1 (a gamma-Poisson
      // mixture with shape k = 1 / spread^2; k = 1 would be the natural geometric spread)
      const trng = makeRng(seed + '|target');
      const k = 1 / (cfg.spread * cfg.spread);
      target = 1 + poisson(trng, gammaSample(trng, k, (N - 1) / k));
      info.target = target; info.drawnTarget = true;
      mode = 'exactly';
    }
  }
  const exact = mode === 'exactly';
  let best = null;
  const maxAttempts = exact ? 20000 : 2000;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const r = growOnce(makeRng(seed + '|tree|' + attempt), cfg, lambda, exact ? null : N, exact ? 4 * target + 8 : null);
    if (r.aborted || r.alive === 0) continue;
    if (!exact || r.alive === target) return Object.assign(info, { tree: r.T, attempts: attempt, alive: r.alive, hit: true });
    if (!best || Math.abs(r.alive - target) < Math.abs(best.alive - target)) best = { tree: r.T, alive: r.alive };
  }
  if (best) return Object.assign(info, { tree: best.tree, attempts: maxAttempts, alive: best.alive, hit: false });
  return Object.assign(info, { tree: [{ id: 0, parent: null, born: 0, end: cfg.centuries, endType: 'alive', children: [] }], attempts: maxAttempts, alive: 1, hit: false, neverSurvived: true });
}

// ---------- main entry ----------
// A generator so the page can run it a century at a time without freezing.
function* simulateSteps(userCfg) {
  const cfg = Object.assign({}, DEFAULTS, userCfg);
  const seed = cfg.seed || 'panini';
  CUSTOM_FIELDS = cfg.customFields || {};
  const startSpec = cfg.start.random ? randomLanguage(makeRng(seed + '|gen-root'), cfg.start.name) : cfg.start;
  const treeInfo = generateTree(cfg, seed);
  const T = treeInfo.tree;
  const clockRng = makeRng(seed + '|clocks');
  const L0 = makeLanguage(startSpec, makeRng(seed + '|L0'));
  const taken = new Set();
  const sd = cfg.theta > 0 ? stationarySD(cfg.sigma, cfg.theta) : cfg.splitSpread;
  const fresh = () => cfg.fixedRates ? 0 : sd * gauss(clockRng);
  const lineages = T.map(t => Object.assign({}, t, { name: null, snaps: [], events: [], recent: new Map(), rng: makeRng(seed + '|L' + t.id), burstPending: !!t.burst }));
  const root = lineages[0];
  root.L = L0; L0.id = 0; root.name = startSpec.name; taken.add(root.name);
  root.clocks = Object.fromEntries(CLOCKS.map(k => [k, fresh()]));
  root.tend = Object.fromEntries(FAMILIES.map(f => [f, 0]));
  const ratesOf = lin => ({ sound: Math.exp(lin.clocks.sound), lex: Math.exp(lin.clocks.lex), irr: Math.exp(lin.clocks.irr), borrow: Math.exp(lin.clocks.borrow) });
  root.snaps.push(snapshot(L0, 0, ratesOf(root)));

  let Dn = null; const donorOut = { events: [], snaps: [] };
  const drng = makeRng(seed + '|donor');
  if (cfg.contact && cfg.contact.enabled) {
    const ds = cfg.contact.donor.random ? randomLanguage(makeRng(seed + '|gen-donor'), cfg.contact.donor.name) : cfg.contact.donor;
    Dn = makeLanguage(ds, drng); Dn.id = 'donor';
    donorOut.name = Dn.name; donorOut.short = Dn.short; donorOut.problems = Dn.problems;
    donorOut.snaps.push(snapshot(Dn, 0, null));
  }
  const drecent = new Map();
  const rho = Math.max(0, Math.min(1, cfg.rho));

  for (let gen = 1; gen <= cfg.centuries; gen++) {
    let window = null;
    if (Dn) {
      const active = cfg.contact.windows.filter(w => gen >= w.from && gen <= w.to);
      if (active.length) window = active.reduce((a, b) => (b.intensity > a.intensity ? b : a));
    }
    const alive = lineages.filter(l => l.born < gen && l.end >= gen || (l.id === 0 && l.end >= gen));
    for (const lin of alive) {
      const rng = lin.rng;
      if (!cfg.fixedRates) for (const k of CLOCKS) lin.clocks[k] = ouStep(lin.clocks[k], rng, cfg.sigma, cfg.theta);
      for (const f of FAMILIES) lin.tend[f] = ouStep(lin.tend[f], rng, cfg.tendSigma, cfg.theta);
      const r = ratesOf(lin);
      const opts = { rate: cfg.soundRate * r.sound, lexRate: cfg.lexRate * r.lex, irregularity: Math.min(0.3, cfg.irregularity * r.irr) };
      let extra = 0;
      if (lin.burstPending) { extra = poisson(rng, cfg.burstChanges); opts.lexRate *= cfg.burstLex; lin.burstPending = false; }
      let contact = null;
      if (window) {
        const I = Math.min(1, window.intensity * r.borrow);
        contact = { donor: Dn, intensity: I, kind: window.kind, keepForeign: window.kind === 'borrowing' ? I * I * 0.6 : 0.05 };
      }
      const ev = soundChangeStep(lin.L, gen, rng, opts, lin.recent, lin.tend, poisson(rng, opts.rate) + extra);
      if (extra) ev.forEach(e => { e.burst = true; });
      ev.push(...lexicalStep(lin.L, gen, rng, opts, contact));
      if (contact && contact.kind === 'shift') ev.push(...substrateStep(lin.L, gen, rng, contact));
      ev.forEach(e => { e.lin = lin.id; });
      for (const e of lin.L.entries.values()) for (let h = e.history.length - 1; h >= 0 && e.history[h].lin == null; h--) e.history[h].lin = lin.id;
      lin.events.push(...ev);
      lin.snaps.push(snapshot(lin.L, gen, r));
    }
    if (Dn) {
      const dev = soundChangeStep(Dn, gen, drng, { rate: cfg.soundRate, irregularity: cfg.irregularity, lexRate: cfg.lexRate }, drecent, null);
      dev.push(...lexicalStep(Dn, gen, drng, { lexRate: cfg.lexRate }, null));
      donorOut.events.push(...dev);
      donorOut.snaps.push(snapshot(Dn, gen, null));
    }
    // splits recorded in the tree for this century: daughters start as copies of the parent
    for (const lin of alive) {
      if (lin.end !== gen || lin.endType !== 'split') continue;
      for (const cid of lin.children) {
        const child = lineages[cid];
        child.L = copyLanguage(lin.L); child.L.id = cid;
        // rate inheritance: x_child = rho * x_parent + sqrt(1 - rho^2) * fresh draw (keeps the spread stable)
        child.clocks = Object.fromEntries(CLOCKS.map(k => [k, cfg.fixedRates ? 0 : rho * lin.clocks[k] + Math.sqrt(1 - rho * rho) * fresh()]));
        child.tend = Object.assign({}, lin.tend);
        child.name = nameFrom(child.L, child.rng, taken); child.L.name = child.name;
        child.snaps.push(Object.assign({}, lin.snaps[lin.snaps.length - 1], { rates: ratesOf(child) }));
      }
    }
    yield { gen, total: cfg.centuries, living: alive.filter(l => !(l.end === gen && l.endType !== 'alive')).length + alive.filter(l => l.end === gen && l.endType === 'split').reduce((s, l) => s + l.children.length, 0) };
  }
  for (const lin of lineages) {
    lin.entries = [...lin.L.entries.values()].map(e => ({ gloss: e.gloss, field: e.field, origin: e.origin, history: e.history }));
    delete lin.L; delete lin.rng; delete lin.recent; delete lin.clocks; delete lin.tend;
  }
  if (Dn) donorOut.entries = [...Dn.entries.values()].map(e => ({ gloss: e.gloss, field: e.field, origin: e.origin, history: e.history }));
  return { cfg, centuries: cfg.centuries, lineages, tree: { attempts: treeInfo.attempts, alive: treeInfo.alive, target: treeInfo.target, hit: treeInfo.hit, neverSurvived: !!treeInfo.neverSurvived, mode: treeInfo.mode, lambdaUsed: treeInfo.lambdaUsed, drawnTarget: !!treeInfo.drawnTarget },
    donor: Dn ? donorOut : null, windows: Dn ? cfg.contact.windows : [], problems: L0.problems, startText: startSpec.text };
}

function simulate(cfg) {
  const it = simulateSteps(cfg);
  let r = it.next();
  while (!r.done) r = it.next();
  return r.value;
}

function nameFromWords(words, rng, taken) {
  const forms = Object.values(words).map(w => w[0]);
  for (let t = 0; t < 40; t++) {
    let r = romanize(pick(rng, forms));
    if (r.length < 2) continue;
    r = r.slice(0, 3 + Math.floor(rng() * 3)).replace(/[aeiou]+$/, '');
    if (r.length < 2) continue;
    const nm = r[0].toUpperCase() + r.slice(1) + pick(rng, NAME_ENDS);
    if (!taken.has(nm)) { taken.add(nm); return nm; }
  }
  return null;
}

const API = { simulate, simulateSteps, generateTree, nameFromWords, DEFAULTS, parseLexicon, randomLanguage, makeRng, summarize, makeLanguage, inventoryOf };
if (typeof module !== 'undefined') module.exports = API; else window.Panini = API;
