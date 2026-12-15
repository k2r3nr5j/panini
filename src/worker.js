// Panini — runs the simulation in the background, so the page stays responsive.
// The page builds a worker from the simulation's own inline scripts plus this file (see runWorker in ui.html).
// Finished runs stay here, because a run's working state (random streams, living languages) can't be
// sent to the page; the page gets a plain copy and refers to a run by its id.
if (typeof document === 'undefined' && typeof module === 'undefined') {
  const runs = new Map();
  self.onmessage = ev => {
    const m = ev.data;
    if (m.table) { self.PaniniChangeTable = m.table; return; }
    const progress = p => self.postMessage({ job: m.job, progress: p });
    try {
      let steps;
      if (m.cmd === 'run') {
        const cfg = m.cfg;
        if (m.preOf != null) { const old = runs.get(m.preOf); if (!old) throw new Error('That prehistory is gone; grow a new family'); cfg.prehistory.run = old.pre.run; }
        steps = self.Panini.simulateSteps(cfg);
      } else {
        const R = runs.get(m.id); if (!R) throw new Error('This run cannot be continued');
        m.names.forEach((n, i) => { R.lineages[i].name = n; }); // names edited on the page
        steps = self.Panini.continueSteps(R, m.opts);
      }
      let r = steps.next(); while (!r.done) { progress(r.value); r = steps.next(); }
      const id = m.cmd === 'run' ? m.job : m.id;
      runs.set(id, r.value); for (const k of runs.keys()) if (k !== id && k !== m.keep) runs.delete(k);
      self.postMessage({ job: m.job, id, result: r.value });
    } catch (err) { self.postMessage({ job: m.job, error: err.message }); }
  };
}
