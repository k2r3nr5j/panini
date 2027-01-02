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
const whole = x => { const v = num(x, 0, 1e4); return v ? Math.round(v) : undefined; };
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
  cfg.borrowRate = num(c.borrowRate, 0, 10) ?? 1; const grid = M => Array.isArray(M) ? M.slice(0, 6).map(r => (Array.isArray(r) ? r : []).slice(0, 6).map(x => num(x, 0, 20) ?? 1)) : undefined; cfg.borrowMatrix = grid(c.borrowMatrix);
  if (Array.isArray(c.borrowLater)) cfg.borrowLater = c.borrowLater.slice(0, 20).filter(p => p && num(p.from, 1, 1e4) !== undefined).map(p => ({ from: Math.round(num(p.from, 1, 1e4)), rate: num(p.rate, 0, 20) ?? 1, rates: Array.isArray(p.rates) ? p.rates.slice(0, 6).map(x => num(x, 0, 20) ?? 1) : undefined, matrix: grid(p.matrix) }));
  // the other starting languages of the same run; one from the catalog is named by its id
  const others = (Array.isArray(c.others) ? c.others : []).slice(0, 5).map(o => ({ id: known.languages.includes(o && o.id) ? o.id : null, name: text(o && o.name, 60), short: text(o && o.name, 60), text: text(o && o.text, 3e5), stress: oneOf(o && o.stress, STRESS, undefined), table: known.tables.includes(o && o.table) ? o.table : 'synthetic', made: oneOf(o && o.made, ['paleo', ...known.eras], undefined), from: whole(o && o.from), borrow: num(o && o.borrow, 0, 20) })).filter(o => o.id || o.text);
  if (others.length) cfg.others = others;
  cfg.start.from = whole(s.from); cfg.start.made = oneOf(s.made, ['paleo', ...known.eras], undefined);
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

// files: [[path, text]] → the bytes of a zip archive, stored without compression
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = t[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }; })();
function zip(files) {
  const enc = new TextEncoder(), out = [], dir = []; let at = 0; const d = new Date(), day = (d.getFullYear() - 1980) << 9 | (d.getMonth() + 1) << 5 | d.getDate(), time = d.getHours() << 11 | d.getMinutes() << 5 | d.getSeconds() >> 1;
  const head = (sig, more, size) => { const b = new DataView(new ArrayBuffer(size)); b.setUint32(0, sig, true); more(b); return new Uint8Array(b.buffer); };
  for (const [path, text] of files) {
    const name = enc.encode(path), data = enc.encode(text), crc = CRC(data), from = at, same = (b, o) => { b.setUint16(o, 20, true); b.setUint16(o + 2, 0x800, true); b.setUint16(o + 4, 0, true); b.setUint16(o + 6, time, true); b.setUint16(o + 8, day, true); b.setUint32(o + 10, crc, true); b.setUint32(o + 14, data.length, true); b.setUint32(o + 18, data.length, true); b.setUint16(o + 22, name.length, true); };
    const h = head(0x04034b50, b => same(b, 4), 30); out.push(h, name, data); at += h.length + name.length + data.length;
    dir.push(head(0x02014b50, b => { b.setUint16(4, 20, true); same(b, 6); b.setUint32(42, from, true); }, 46), name);
  }
  const size = dir.reduce((s, x) => s + x.length, 0); out.push(...dir, head(0x06054b50, b => { b.setUint16(8, files.length, true); b.setUint16(10, files.length, true); b.setUint32(12, size, true); b.setUint32(16, at, true); }, 22));
  const all = new Uint8Array(out.reduce((s, x) => s + x.length, 0)); let p = 0; for (const x of out) { all.set(x, p); p += x.length; } return all;
}

const EXPORTS = { zip, pack, unpack, clean, check, csv, RANGE };
if (typeof module !== 'undefined') module.exports = EXPORTS; else window.PaniniShare = EXPORTS;
})();
