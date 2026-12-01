# Panini

A language family simulator, named after Panini, the Sanskrit grammarian who described language as a system of ordered rules.

Give it a starting vocabulary: any of 151 real languages. That means 106 living ones from English to Japanese to Tamil (from [NorthEuraLex](https://northeuralex.org), about 1,000 words each) and 45 ancient or reconstructed ones, from Latin, Hittite, Vedic Sanskrit and Gothic to Old Chinese and Proto-Austronesian. You can also start from an invented language or your own words. Panini then simulates a whole language family century by century:

- **Regular sound change.** Each century, every living branch draws changes from a table measured from real ancestor–descendant word pairs (Latin > Romance, Old Norse > Scandinavian, Old > Modern English, and Finnic, Turkic and Malayo-Polynesian), for the sounds it has, in their contexts, and applies each to **every word at once**. A small hand-written catalog covers what the table can't express (docs/MEASURED.md).
- **Splitting and extinction.** Branches split and die out as a birth–death process (λ splits and μ extinctions per lineage per century, defaults 0.11 and 0.03). A cap limits how many branches are alive at once.
- **Relaxed-clock rates.** Each branch's rates (sound changes, word replacement, irregularity, receptiveness to borrowing) are log-normal and follow an Ornstein–Uhlenbeck process: Brownian motion with a weak pull to the mean. Daughters inherit their parent's current rates, so sisters start alike and drift apart, and distant branches can differ a lot. Set θ = 0 for pure Brownian motion, or switch to fixed rates.
- **Inherited tendencies.** Each family of changes (lenition, palatalization, vowel shifts …) also has a drifting, inherited weight, so related languages lean the same way (Sapir's "drift").
- **Rare bursts.** A daughter may get a burst of extra change right after splitting (punctuational change, after Atkinson et al. 2008). By default this is rare (3% of splits).
- **Word replacement.** Words are replaced through meaning shifts along attested pathways (*see → know*), diminutives (Latin *auris → auricula*, which became French *oreille*), compounds, or new coinages. Homophones are replaced more often.
- **Grammar.** Each language has a word order and grammatical markers (plural, articles, tense, negation, cases …). Real starting languages take theirs from WALS. Markers fuse, erode, get lost and are renewed from ordinary words over time. Type an English sentence and see it in every language of the family.
- **Optional contact.** An outside language can lend words to every living branch (borrowing), or reshape their sound systems (language shift).
- **Pronunciation.** Every form has a ▶ button. It uses [eSpeak NG](https://github.com/espeak-ng/espeak-ng) with its French voice, chosen after probing which voice accepts the most phoneme codes. Panini forms are converted to eSpeak's codes, and the few sounds eSpeak lacks map to their nearest neighbors. When the engine cannot load (for example when `index.html` is opened straight from disk), a rough built-in synthesizer is used instead.

## Using it

Use it at **https://k2r3nr5j.github.io/panini/** (GitHub Pages, built from `main`).

To run it locally, serve the folder (for example `python3 -m http.server`, then http://localhost:8000/). Opening `index.html` straight from disk also works, but pronunciation then falls back to the rough built-in synthesizer, because browsers won't load the speech engine from a local file.

## Developing

```
src/phonology.js   feature-based segments, IPA parser and renderer
src/changes.js     the sound change catalog
src/data.js        meanings, stability and borrowability, semantic pathways, PIE and Latin word lists, language loader
src/lexdata.js     generated: NorthEuraLex meanings and the starting-language catalog
data/langs/        generated: one word list per starting language, loaded on demand
src/lexdata-ancient.js  generated: catalog of ancient and reconstructed languages
tools/             import-*.js build the generated parts from raw/; inventory-drift.js checks simulated sound inventories against real ancestor–descendant pairs
src/engine.js      the simulation loop, word replacement, contact and loanword adaptation, keep evolving
src/grammar.js     word order, grammatical markers, their change over time, and rendering a clause
src/sentence.js    reading an English sentence (tagged by compromise) into a clause
src/grammardata.js generated: starting grammars from WALS and hand sketches
src/synth.js       fallback formant synthesizer
src/speech.js      IPA to eSpeak conversion and playback
vendor/espeak-ng/  eSpeak NG compiled to WebAssembly (GPL-3.0); the .wasm is split in two parts
src/ui.html        the page template (build.py inlines the scripts into index.html)
```

To regenerate the language data, download the NorthEuraLex CLDF files (`forms.csv`, `languages.csv`, `parameters.csv` from https://github.com/lexibank/northeuralex/tree/master/cldf) into `raw/northeuralex/` (gitignored), then run `node tools/import-northeuralex.js`. For the ancient languages, put the same three files from lexibank's `iecor`, `sagartst` and `acd` repositories into `raw/iecor/`, `raw/sagartst/` and `raw/acd/`, then run `node tools/import-ancient.js`. For sound frequencies, put PHOIBLE's `data/phoible.csv` (https://github.com/phoible/dev) into `raw/phoible/` and run `node tools/import-phoible.js`.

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

This is a toy model. Its grammar is shallow: word order and grammatical markers change, but there are no paradigms, agreement or analogy, and the forms of grammatical markers are invented. Its probabilities are rough, chosen for plausible behaviour, not fitted to data. The PIE list is simplified (stems and citation forms, laryngeals rendered as h, χ, ʁʷ). Real-language word lists lose tone, ejectives and some other distinctions when converted, and stress is approximated by a fixed rule per language. Change frequencies lean toward well-documented families such as Indo-European.

## License

GPL-3.0-or-later (see `LICENSE`), because Panini bundles eSpeak NG. The exceptions: `src/changedata.js` (counts derived from Index Diachronica) is CC BY-NC-SA 3.0 (non-commercial), and `data/langs/pie.js` (part Wiktionary) is CC BY-SA 4.0. Parts adapted from conlang are MIT-licensed, which is compatible.

## Credits

What Panini takes from other projects and from the literature, and exactly how, is in [docs/ATTRIBUTION.md](docs/ATTRIBUTION.md). In short:
- the fallback synthesizer's formant tables and 6 semantic pathways come from [conlang](https://pypi.org/project/conlang/) (MIT; notice in `licenses/`)
- word lists come from NorthEuraLex (Dellert et al. 2020), IE-CoR (Heggarty et al. 2023), Sagart et al. (2019) and the Austronesian Comparative Dictionary, all CC-BY 4.0, converted to Panini's IPA
- sound change frequencies by family are counted from Index Diachronica (CC BY-NC-SA 3.0)
- starting grammars come from WALS (Dryer & Haspelmath 2013, CC-BY 4.0)
- fuzzy search is Fuse.js (Apache-2.0), English parsing is compromise (MIT), and country flags are flag-icons (MIT)
- speech and spelling-to-IPA come from [eSpeak NG](https://github.com/espeak-ng/espeak-ng) (GPL-3.0, vendored unmodified)
- stability and borrowability values loosely follow Pagel et al. (2007) and the World Loanword Database
- the code was written by Claude (Anthropic) in collaboration with the project owner
