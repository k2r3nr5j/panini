// Word order of the starting languages from published sources, for tools/import-wals.js (docs/MEASURED.md section 25). Nothing is drawn by chance.
// In this order: WALS; counts in Universal Dependencies treebanks (tools/clause-order.py; those whose licence forbids commercial use are left out, but for Bulgarian and Estonian);
// DiACL (Carling & Cathcart 2021, CC BY 4.0), which also corrects the hand-made sketches of old languages; what the closest relatives do.
//   order, adj, gen, num, adp   as in Gr.make
//   cl.h  'SXOV': a helping verb second and the main verb last (German "will ... essen")        cl.s  the order inside another clause
//   cl.np / cl.ns  "not" before or after a plain verb, in a main clause / inside another        cl.nh  1: "not" after the helping verb
//   cl.od  1: a definite object goes before "not" (German "esse den Fisch nicht")               cl.q  1: yes/no questions put the verb first (WALS 116A, else counted)
//   cl.do  1: "not" and questions need "do" (English)
// guess: the settings taken from relatives
const fs = require('fs'), path = require('path'), RAW = (...p) => path.join(__dirname, '../raw', ...p);
//   cl.rel relative clauses after or before their noun (WALS 90A)
//   cl.sb  "when", "because" stand first or last in their clause (WALS 94A)
//   cl.pp  "my" before or after its noun     cl.op  the word for "of" before or after the owner (Mandarin "I of dog")
const LANGS = require('../src/data.js').LANGUAGES, UD = JSON.parse(fs.readFileSync(RAW('udneg', 'clauses.json')));
const DI = { sqi: 'Albanian_Tosk', ave: 'Avestan', ben: 'Bengali', bre: 'Breton', bul: 'Bulgarian', cat: 'Catalan', grc: 'Classical_Greek', cnx: 'Cornish', 'cnx-m': 'Cornish', hrv: 'Croatian', ces: 'Czech', dan: 'Danish',
  nld: 'Dutch', eng: 'English', fra: 'French', deu: 'German', got: 'Gothic', hin: 'Hindi', hit: 'Hittite', isl: 'Icelandic', gle: 'Irish', ita: 'Italian', kmr: 'Kurdish_Kurmanji', lat: 'Latin', lav: 'Latvian', lit: 'Lithuanian',
  xbm: 'Middle_Breton', dum: 'Middle_Dutch', koine: 'Middle_Greek', gmh: 'Middle_High_German', pal: 'Middle_Persian', wlm: 'Middle_Welsh', hye: 'Modern_Armenian', ell: 'Modern_Greek', nor: 'Norwegian_Bokmål', chu: 'Old_Church_Slavonic',
  ang: 'Old_English', ofs: 'Old_Frisian', goh: 'Old_High_German', sga: 'Old_Irish', non: 'Old_Norse', 'orv-n': 'Old_Russian', osx: 'Old_Saxon', osp: 'Old_Spanish', 'gmh-sv': 'Old_Swedish', oss: 'Ossetian_Iron', pli: 'Pali', pbu: 'Pashto',
  pes: 'Persian', pol: 'Polish', por: 'Portuguese', ron: 'Romanian', rus: 'Russian', vsn: 'Sanskrit', slv: 'Slovene', sog: 'Sogdian', spa: 'Spanish', swe: 'Swedish', xto: 'Tocharian_A', txb: 'Tocharian_B', ukr: 'Ukrainian', cym: 'Welsh' };
delete DI.koine; // Medieval Greek is too late to stand for it
// where "not" stands in old languages no treebank here may be used for: before the verb in all of them (the grammars named in import-wals.js)
const NOT_FIRST = ['pie', 'lat', 'grc', 'koine', 'hit', 'ave', 'pli', 'vsn', 'xcl', 'got', 'ang', 'goh', 'osx', 'chu', 'sga'];
const NOT_LAST = ['non', 'gmh', 'dum', 'ofs', 'gmh-sv']; // and after it here: Old Norse eigi, Middle High German niht, Middle Dutch niet, Old Frisian nawet

const [head, ...rows] = fs.readFileSync(RAW('diacl-ie', 'diacl_qualitative_wide.tsv'), 'utf8').trim().split('\n').map(x => x.split('\t'));
const di = new Map(rows.map(r => [r[0], k => (r[head.findIndex(h => h.startsWith('Word order|' + k))] || '').replace(/^[^:]*: /, '')]));
const top = (d, min, share) => { const e = Object.entries(d || {}).sort((a, b) => b[1] - a[1]), n = e.reduce((s, x) => s + x[1], 0); return n >= min && e[0][1] >= share * n ? e[0][0] : null; };
const side = (a, x, y, min = 10) => !a || a[0] + a[1] < min ? null : a[0] >= 0.6 * (a[0] + a[1]) ? x : a[1] >= 0.6 * (a[0] + a[1]) ? y : null; // chosen: ten cases, three in five
const has = (a, b) => Object.fromEntries(Object.entries(b).filter(([k, v]) => v != null && a[k] == null));
// before or after the verb, from patterns like "SVNO"
const notAt = (d, min) => { const n = [0, 0]; for (const [p, k] of Object.entries(d || {})) n[+(p.indexOf('N') > p.indexOf('V'))] += k; return side(n, 'pre', 'post', min); };

function treebank(id) {
  const u = UD[id]; if (!u || u.nc) return null; const free = s => s && s.replace('X', ''), plain = top(u.plain, 10, 0.6), h = top(u.helped, 10, 0.6), s = top(u.sub, 10, 0.6);
  const helped = u.neg.helped, x = [0, 0]; for (const [p, k] of Object.entries(helped)) x[+(p.indexOf('N') > p.indexOf('X'))] += k;
  const np = notAt(u.neg.plain, 5), ns = notAt(u.neg.sub, 5), dos = Object.entries(u.support).find(([, [a, b]]) => a > b && a >= 20);
  return { set: { order: plain && free(plain), adj: side(u.adj, 'AN', 'NA'), gen: side(u.gen, 'GN', 'NG'), num: side(u.num, 'NumN', 'NNum'), adp: side(u.adp, 'pre', 'post') },
    cl: { h: h === 'SXOV' && plain === 'SVO' ? h : null, s: s && s !== plain ? s : null, np, ns: ns && ns !== np ? ns : null, nh: side(x, null, 1, 5), od: np === 'post' ? side(u.defobj, 1, null, 4) : null, pp: side(u.poss, 'pre', 'post'), op: side(u.ofside, 'pre', 'post'), do: dos && dos[0] === 'do' ? 1 : null, q: u.ask[0] + u.ask[1] >= 5 && u.ask[0] >= 0.7 * (u.ask[0] + u.ask[1]) ? 1 : null } };
}
function diacl(id) {
  const g = di.get(DI[id]); if (!g) return null; const main = { V2: 'SVO', SVO: 'SVO', SOV: 'SOV', VSO: 'VSO' }[g('Main clauses')], sub = { SVO: 'SVO', SOV: 'SOV', VSO: 'VSO' }[g('Subordinate clause')], v2 = g('Main clauses') === 'V2';
  return { set: { order: main, adj: { 'Adjective - Noun': 'AN', 'Noun - Adjective': 'NA' }[g('Noun-adjective')], gen: { 'Possessor - Noun': 'GN', 'Noun - Possessor': 'NG' }[g('Noun-Possessor')], adp: { Prepositions: 'pre', 'No Prepositions': 'post' }[g('Adpositions|Prep')] },
    cl: { h: v2 && g('Infinitive') === 'OV' ? 'SXOV' : null, s: sub && main && sub !== main ? sub : null } };
}

module.exports = function clauseData(out, HAND, wals, own) {
  const log = [], KEYS = ['order', 'adj', 'gen', 'num', 'adp'], by = {};
  for (const { id } of LANGS) {
    const g = out[id] = out[id] || { m: {}, src: 'treebank' }, hand = !!HAND[id], u = treebank(id), d = diacl(id), w = wals(id) || {}, cl = {}, got = by[id] = {};
    for (const k of KEYS) { const x = hand && d && d.set[k]; if (x && x !== g[k]) { if (g[k]) log.push(`${id} ${k}: sketch ${g[k]}, DiACL ${x}`); g[k] = x; } }
    if (g.order2 && !g.order && u && u.set.order) g.order = u.set.order;
    if (u) Object.assign(g, has(g, u.set)); if (d) Object.assign(g, has(g, d.set));
    if (u) Object.assign(cl, has(cl, u.cl)); if (d) Object.assign(cl, has(cl, d.cl));
    if (w['90A'] === 1 || w['90A'] === 2) cl.rel = w['90A'] === 1 ? 'post' : 'pre'; // "who saw the snake" after or before its noun
    if (w['94A'] === 1 || w['94A'] === 2) cl.sb = w['94A'] === 1 ? 'pre' : 'post'; // "when", "because" first or last in their clause
    if (w['116A']) { if (w['116A'] === 4) cl.q = 1; else delete cl.q; }
    if (!cl.np) cl.np = NOT_FIRST.includes(id) ? 'pre' : NOT_LAST.includes(id) ? 'post' : { 1: 'pre', 2: 'post' }[w['143A']]; if (cl.np === undefined) delete cl.np;
    if (cl.s === g.order) delete cl.s; if (g.order !== 'SVO') delete cl.h;
    for (const k of KEYS) got[k] = g[k] || own(id, k); got.np = cl.np; g.cl = cl;
  }
  // what is still open follows the closest relatives in the list: most of the same branch, else most of the family
  for (const l of LANGS) { const g = out[l.id], guess = [];
    for (const k of [...KEYS, 'np']) { if (by[l.id][k]) continue;
      for (const near of [x => x.sub === l.sub, x => x.family === l.family]) { const n = {}; for (const x of LANGS) if (x.id !== l.id && near(x) && by[x.id][k]) n[by[x.id][k]] = (n[by[x.id][k]] || 0) + 1;
        const t = Object.entries(n).sort((a, b) => b[1] - a[1]); if (!t.length || t[1] && t[1][1] === t[0][1]) continue; if (k === 'np') g.cl.np = t[0][0]; else g[k] = t[0][0]; guess.push(k); break; } }
    if (guess.length) g.guess = guess; if (!Object.keys(g.cl).length) delete g.cl; }
  return log;
};
