// Panini — links that reopen a family. A link holds the recipe, not the family: the starting language (an id, or
// the seed of an invented one, or the words if they are the person's own), the settings, the seed, every "keep evolving" step and the names given.
// Opening it runs the same simulation again. `check` is a hash of the words the family ended with, so a page whose
// model has changed since can say so. The recipe sits after the #, which browsers don't send to the server.
(function () {
'use strict';
const b64 = bytes => { let s = ''; for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 8192)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unb64 = t => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const MAX = 2e6; // characters a link may unpack to
async function pack(recipe) { // → '#f1.…' (deflated) or '#f0.…' (plain, for browsers that can't compress)
  const raw = new TextEncoder().encode(JSON.stringify(recipe));
  if (typeof CompressionStream === 'undefined') return '#f0.' + b64(raw);
  const out = new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate')));
  return '#f1.' + b64(new Uint8Array(await out.arrayBuffer()));
}
async function unpack(hash) {
  const m = /^#f([01])\.([\w-]+)$/.exec(hash); if (!m) throw new Error('not a family link');
  let bytes = unb64(m[2]);
  if (m[1] === '1') {
    const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate')).getReader(), parts = []; let n = 0;
    for (;;) { const { done, value } = await reader.read(); if (done) break; n += value.length; if (n > MAX) { reader.cancel(); throw new Error('link too large'); } parts.push(value); }
    bytes = new Uint8Array(n); n = 0; for (const p of parts) { bytes.set(p, n); n += p.length; }
  }
  return JSON.parse(new TextDecoder().decode(bytes));
}

// ---------- a link can come from anyone: keep only known settings, in range, and text that can't be markup ----------
const text = (x, max) => String(x == null ? '' : x).slice(0, max).replace(/[<>"`]/g, '');
const num = (x, lo, hi) => { const v = Number(x); return x == null || !Number.isFinite(v) ? undefined : Math.min(hi, Math.max(lo, v)); };
const oneOf = (x, list, other) => list.includes(x) ? x : other;
const scrub = (x, d = 0) => typeof x === 'string' ? text(x, 400) : x === null || typeof x === 'number' || typeof x === 'boolean' ? x
  : d > 8 || typeof x !== 'object' ? null : Array.isArray(x) ? x.slice(0, 500).map(y => scrub(y, d + 1)) : Object.fromEntries(Object.entries(x).slice(0, 500).map(([k, v]) => [text(k, 100), scrub(v, d + 1)]));
const RANGE = { centuries: [2, 80], lambda: [0, 1], mu: [0, 1], nLanguages: [1, 40], spread: [0.15, 1], burstProb: [0, 1], sigma: [0, 1], strictness: [1, 10000], soundRate: [0, 8], lexRate: [0, 5], irregularity: [0, 0.3] };
const STRESS = ['initial', 'penult', 'final', 'free'];
// known: { tables, profiles, languages, eras, fields } — the names this page knows
function clean(r, known) {
  if (!r || r.v !== 1 || !r.cfg || typeof r.cfg !== 'object') throw new Error('not a family link');
  const c = r.cfg, cfg = { seed: String(c.seed).slice(0, 200) };
  for (const [k, [lo, hi]] of Object.entries(RANGE)) { const v = num(c[k], lo, hi); if (v !== undefined) cfg[k] = v; }
  cfg.centuries = Math.round(cfg.centuries || 10); cfg.nLanguages = Math.round(cfg.nLanguages || 10);
  cfg.nMode = oneOf(c.nMode, ['exactly', 'about', 'atmost', 'random'], 'random'); cfg.fixedRates = !!c.fixedRates;
  cfg.table = String(c.table).slice(0, 300); if (!known.tables.includes(cfg.table.split('#')[0])) throw new Error('unknown sound pattern');
  cfg.profile = oneOf(c.profile, known.profiles, 'all');
  cfg.customFields = Object.fromEntries(Object.entries(c.customFields || {}).slice(0, 2000).filter(([, f]) => known.fields.includes(f)).map(([g, f]) => [text(g, 100), f]));
  const s = c.start || {};
  cfg.start = { name: text(s.name, 60), short: text(s.name, 60), text: text(s.text, 3e5), stress: oneOf(s.stress, STRESS, undefined), grammar: s.grammar ? scrub(s.grammar) : undefined };
  if (c.prehistory) cfg.prehistory = { era: oneOf(c.prehistory.era, ['paleo', ...known.eras], 'farming'), centuries: Math.round(num(c.prehistory.centuries, 12, 60) || 25), node: num(c.prehistory.node, 0, 1e5), seed: c.prehistory.seed == null ? undefined : String(c.prehistory.seed).slice(0, 200) };
  const w = c.contact && c.contact.windows && c.contact.windows[0] || {};
  cfg.contact = { enabled: !!(c.contact && c.contact.enabled), donor: { random: true }, windows: [{ from: num(w.from, 0, 1e4) || 0, to: num(w.to, 0, 1e4) || 0, intensity: num(w.intensity, 0, 1) || 0, kind: oneOf(w.kind, ['borrowing', 'shift'], 'borrowing') }] };
  const lang = x => known.languages.includes(x) ? x : null;
  const more = (Array.isArray(r.more) ? r.more : []).slice(0, 40).map(m => ({ centuries: Math.round(num(m.centuries, 1, 50) || 10), only: Array.isArray(m.only) ? m.only.map(Number).filter(Number.isInteger) : null, seed: String(m.seed).slice(0, 100) }));
  const names = Object.fromEntries(Object.entries(r.names || {}).filter(([k]) => /^\d+$/.test(k)).map(([k, n]) => [k, text(n, 60)]).filter(x => x[1]));
  return { v: 1, cfg, lang: lang(r.lang), born: r.born == null ? null : String(r.born).slice(0, 40), donor: lang(r.donor), more, names, check: String(r.check || '').slice(0, 20) };
}

// a hash of the words every branch ended with
function check(R) {
  let h = 0x811c9dc5;
  for (const l of R.lineages) { const t = l.end + JSON.stringify(l.snaps[l.snaps.length - 1].words); for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 0x01000193); }
  return (h >>> 0).toString(36);
}

// rows → a spreadsheet file's text; a cell that a spreadsheet would read as a formula gets a ' in front
const csv = rows => '﻿' + rows.map(r => r.map(x => { let t = String(x == null ? '' : x); if (/^[=+\-@]/.test(t)) t = "'" + t; return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; }).join(',')).join('\r\n') + '\r\n';

const EXPORTS = { pack, unpack, clean, check, csv };
if (typeof module !== 'undefined') module.exports = EXPORTS; else window.PaniniShare = EXPORTS;
})();
