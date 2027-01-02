// Panini — runs the simulation in the background, so the page stays responsive.
// The page builds a worker from the simulation's own inline scripts plus this file (see runWorker in ui.html).
// Finished runs stay here, because a run's working state (random streams, living languages) can't be
// sent to the page; the page gets a plain copy and refers to a run by its id.
if (typeof document === 'undefined' && typeof module === 'undefined') {
  const runs = new Map(); let wide = null; // wide: the wide word list and the words of the languages at hand (src/wide.js)
  const ready = (R, roots) => { if (!R._wide) self.PaniniWideWordsEngine.setup(R, roots, wide.words); return R; };
  self.onmessage = ev => {
    const m = ev.data;
    if (m.table) { self.PaniniChangeTable = m.table; self.PaniniGrammarTable = m.grammar; return; }
    if (m.cmd === 'wide') { wide = { words: Object.assign({}, wide && wide.words, m.words) }; self.PaniniData.setWide(m.M); for (const R of runs.values()) if (R._wide) R._wide.words = wide.words; return; }
    if (m.cmd === 'grow') { const R = runs.get(m.id); let g = null; if (R && wide) { ready(R, m.roots); g = self.PaniniWideWordsEngine.grow(R, m.names, m.only); if (!m.only) self.PaniniWideWordsEngine.adopt(R, g); } self.postMessage({ said: m.n, result: g }); return; }
    if (m.cmd === 'say') { const R = runs.get(m.id); self.postMessage({ said: m.n, result: R ? self.Panini.sayClause(m.pre ? R.pre.run : R, m.clause, m.cols, m.only) : null }); return; }
    if (m.cmd === 'example') { const R = runs.get(m.id); self.postMessage({ said: m.n, result: R ? self.Panini.example(m.pre ? R.pre.run : R, ...m.of) : null }); return; }
    const progress = p => self.postMessage({ job: m.job, progress: p });
    try {
      let steps;
      if (m.cmd === 'run') {
        const cfg = m.cfg;
        if (m.preOf != null) { const old = runs.get(m.preOf); if (old) cfg.prehistory.run = old.pre.run; /* else it is grown again from its seed */ }
        steps = self.Panini.simulateSteps(cfg);
      } else {
        const R = runs.get(m.id); if (!R) throw new Error('This run cannot be continued');
        self.PaniniWideWordsEngine.drop(R); m.names.forEach((n, i) => { R.lineages[i].name = n; }); // names edited on the page
        steps = self.Panini.continueSteps(R, m.opts);
      }
      let r = steps.next(); while (!r.done) { progress(r.value); r = steps.next(); }
      const id = m.cmd === 'run' ? m.job : m.id;
      runs.set(id, r.value); for (const k of runs.keys()) if (k !== id && k !== m.keep) runs.delete(k);
      self.postMessage({ job: m.job, id, result: r.value });
    } catch (err) { self.postMessage({ job: m.job, error: err.message }); }
  };
}
