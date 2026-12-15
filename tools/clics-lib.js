// Shared readers for the CLICS 4 data (Tjuka, Forkel, Rzymski & List 2026, CC BY 4.0,
// https://github.com/clics/clics4) and Glottolog's classification (glottolog-cldf v5.1, CC BY 4.0).
// Files: raw/clics/{languages,forms,parameters}.csv, raw/glottolog/{languages,classification}.csv.
const fs = require('fs');
const path = require('path');
const D = require('../src/data.js');
const ROOT = path.join(__dirname, '..');
const raw = (...p) => path.join(ROOT, 'raw', ...p);

function csv(file) {
  const t = fs.readFileSync(file, 'utf8'), n = t.length, rows = []; let row = [], i = 0;
  while (i < n) {
    let f;
    if (t[i] === '"') { let j = i + 1; f = ''; for (;;) { const k = t.indexOf('"', j); if (t[k + 1] === '"') { f += t.slice(j, k + 1); j = k + 2; } else { f += t.slice(j, k); i = k + 1; break; } } }
    else { let j = i; while (j < n && t[j] !== ',' && t[j] !== '\n' && t[j] !== '\r') j++; f = t.slice(i, j); i = j; }
    row.push(f);
    if (t[i] === ',') { i++; if (i >= n || t[i] === '\n' || t[i] === '\r') row.push(''); else continue; }
    if (t[i] === '\r') i++; i++;
    rows.push(row); row = [];
  }
  const [h, ...rest] = rows; return rest.map(r => Object.fromEntries(h.map((k, i) => [k, r[i] || ''])));
}

// ---------- Glottolog ----------
function glottolog() {
  const path_ = new Map(csv(raw('glottolog', 'classification.csv')).map(r => [r.Glottocode, r.Path.split('/')]));
  const name = new Map(csv(raw('glottolog', 'languages.csv')).map(r => [r.Glottocode, r.Name]));
  const full = g => [...(path_.get(g) || []), g]; // family … language, then the code itself
  return { full, name: g => name.get(g) || g, known: g => name.has(g) };
}

// ---------- concepts ----------
// CLICS concept → Panini meaning: by Concepticon ID, then the undivided concept (BROTHER for OLDER
// BROTHER), then the name (verbs only to verbs), then this short hand list.
const HAND = { 'TO LIVE': 'live', 'BE ALIVE': 'live', 'PLOUGH': 'plow', 'CULTIVATED FIELD': 'field', 'ALL': 'all', 'WRITE': 'write', 'WISH': 'wish', 'WALL (OF HOUSE)': 'wall', 'PEOPLE': 'people', 'PUT': 'put', 'FIGHT': 'fight', 'TURN': 'turn', 'GRASP': 'grasp', 'LEAVE': 'leave', 'RAISE': 'raise', 'MAIZE': 'corn', 'BEGIN': 'begin', 'GET': 'get', 'CEASE': 'cease' };
const SKIP = new Set(['LAST (ENDURE)', 'LAND (DESCEND)']); // homographs of another meaning
const ALSO = { everything: 'all', living: 'live' }; // pairs Panini lists twice
const isVerb = g => D.POS[g] ? D.POS[g] === 'V' : (D.MEANINGS[g] || [])[0] === 'action';
function concepts() {
  const keys = JSON.parse(fs.readFileSync(path.join(__dirname, 'concept-keys.json'), 'utf8'));
  for (const [g, [, , id]] of Object.entries(D.ERA ? D.ERA.NEW : {})) if (!keys[id]) keys[id] = g; // meanings added for the paleo list and the later eras
  const list = csv(raw('clics', 'parameters.csv'));
  const ids = new Map(list.map(c => [c.Concepticon_Gloss, c.Concepticon_ID]));
  const base = csvIds();
  const out = new Map();
  for (const c of list) {
    let g = keys[c.Concepticon_ID];
    if (!g && c.Original_Concept) g = keys[ids.get(c.Original_Concept)] || keys[base.get(c.Original_Concept)];
    const nm = c.Concepticon_Gloss.toLowerCase().replace(/ \(.*/, '');
    if (!g && D.MEANINGS[nm] && !isVerb(nm)) g = nm;
    if (!g) g = HAND[c.Concepticon_Gloss];
    if (!g && c.Original_Concept) { const o = c.Original_Concept.toLowerCase(); if (D.MEANINGS[o] && !isVerb(o)) g = o; }
    const gs = g && D.MEANINGS[g] && !SKIP.has(c.Concepticon_Gloss) ? [g, ...(ALSO[g] ? [ALSO[g]] : [])] : [];
    out.set(c.ID, { id: c.ID, gloss: c.Concepticon_Gloss, gs });
  }
  return out;
}
function csvIds() { // all Concepticon glosses CLICS used, with their IDs
  const t = fs.readFileSync(raw('clics', 'concepts.tsv'), 'utf8').trim().split('\n').slice(1);
  return new Map(t.map(l => { const [id, g] = l.split('\t'); return [g, id]; }));
}

// ---------- word lists ----------
// One entry per CLICS variety: { id, name, glottocode, path, family, words: Map(concept → [segments]) }
function varieties(G) {
  const V = new Map(csv(raw('clics', 'languages.csv')).map(l => {
    const p = G.full(l.Glottocode);
    return [l.ID, { id: l.ID, name: l.Name, src: l.Contribution_ID, glottocode: l.Glottocode, path: p, family: p[0], words: new Map() }];
  }));
  for (const r of csv(raw('clics', 'forms.csv'))) {
    const v = V.get(r.Language_ID); if (!v || !r.Segments) continue;
    const w = r.Segments.replace(/[+_#]/g, ' ').replace(/[ˈˌ]/g, '').split(/\s+/).filter(Boolean).map(s => s.split('/').pop());
    if (!v.words.has(r.Parameter_ID)) v.words.set(r.Parameter_ID, []);
    v.words.get(r.Parameter_ID).push(w);
  }
  return [...V.values()].filter(v => v.words.size && v.family !== 'book1242' && /* Glottolog's bin for dubious entries */ (!process.env.SRC || v.src === process.env.SRC)); // SRC=northeuralex: one source only
}
module.exports = { csv, raw, glottolog, concepts, varieties, isVerb, ROOT };
