# Panini

A language family simulator, named after Panini, the Sanskrit grammarian who described language as a system of ordered rules.

Give it a starting vocabulary (a simplified Proto-Indo-European list, Classical Latin, a randomly generated language, or your own words in IPA). Panini then simulates a whole language family century by century:

- **Regular sound change.** Each century, every living branch draws changes from a catalog of about 50 change types that are common in recorded language histories. Each change is built from the branch's *current* sounds and applied to **every word at once**.
- **Splitting and extinction.** Branches split and die out as a birth–death process (λ splits and μ extinctions per lineage per century, defaults 0.11 and 0.03). A cap limits how many branches are alive at once.
- **Relaxed-clock rates.** Each branch's rates (sound changes, word replacement, irregularity, receptiveness to borrowing) are log-normal and follow an Ornstein–Uhlenbeck process: Brownian motion with a weak pull to the mean. Daughters inherit their parent's current rates, so sisters start alike and drift apart, and distant branches can differ a lot. Set θ = 0 for pure Brownian motion, or switch to fixed rates.
- **Inherited tendencies.** Each family of changes (lenition, palatalization, vowel shifts …) also has a drifting, inherited weight, so related languages lean the same way (Sapir's "drift").
- **Rare bursts.** A daughter may get a burst of extra change right after splitting (punctuational change, after Atkinson et al. 2008). By default this is rare (3% of splits).
- **Word replacement.** Words are replaced through meaning shifts along attested pathways (*see → know*), diminutives (Latin *auris → auricula*, which became French *oreille*), compounds, or new coinages. Homophones are replaced more often.
- **Optional contact.** An outside language can lend words to every living branch (borrowing), or reshape their sound systems (language shift).
- **Pronunciation.** Every form has a ▶ button. It uses [eSpeak NG](https://github.com/espeak-ng/espeak-ng) with its French voice, chosen after probing which voice accepts the most phoneme codes. Panini forms are converted to eSpeak's codes, and the few sounds eSpeak lacks map to their nearest neighbors. When the engine cannot load (for example when `index.html` is opened straight from disk), a rough built-in synthesizer is used instead.

## Using it

Use it at **https://k2r3nr5j.github.io/panini/** (GitHub Pages, built from `main`).

To run it locally, serve the folder (for example `python3 -m http.server`, then http://localhost:8000/). Opening `index.html` straight from disk also works, but pronunciation then falls back to the rough built-in synthesizer, because browsers won't load the speech engine from a local file.

## Developing

```
src/phonology.js   feature-based segments, IPA parser and renderer
src/changes.js     the sound change catalog
src/data.js        meanings, stability and borrowability, semantic pathways, PIE and Latin word lists
src/engine.js      the simulation loop, word replacement, contact and loanword adaptation
src/synth.js       fallback formant synthesizer
src/speech.js      IPA to eSpeak conversion and playback
vendor/espeak-ng/  eSpeak NG compiled to WebAssembly (GPL-3.0); the .wasm is split in two parts
src/ui.html        the page template (build.py inlines the scripts into index.html)
```

After editing, rebuild and run the smoke test:

```
python3 build.py
node tests/smoke.js
```

The engine modules also run in Node (`require('./src/engine.js').simulate({...})`).

## Changes

See [CHANGELOG.md](CHANGELOG.md).

## How it works

Every model, equation and default is documented in [docs/MODELS.md](docs/MODELS.md); everything borrowed from elsewhere is in [docs/ATTRIBUTION.md](docs/ATTRIBUTION.md).

## Limits

This is a toy model. It evolves citation forms only, with no paradigms, morphology or analogy yet. Its probabilities are rough, chosen for plausible behaviour, not fitted to data. The PIE list is simplified (stems and citation forms, laryngeals rendered as h, χ, ʁʷ). Change frequencies lean toward well-documented families such as Indo-European.

## License

GPL-3.0-or-later (see `LICENSE`), because Panini bundles eSpeak NG. Parts adapted from conlang are MIT-licensed, which is compatible.

## Credits

What Panini takes from other projects and from the literature, and exactly how, is in [docs/ATTRIBUTION.md](docs/ATTRIBUTION.md). In short:
- the fallback synthesizer's formant tables and 6 semantic pathways come from [conlang](https://pypi.org/project/conlang/) (MIT; notice in `licenses/`)
- speech and spelling-to-IPA come from [eSpeak NG](https://github.com/espeak-ng/espeak-ng) (GPL-3.0, vendored unmodified)
- stability and borrowability values loosely follow Pagel et al. (2007) and the World Loanword Database
- the code was written by Claude (Anthropic) in collaboration with the project owner
