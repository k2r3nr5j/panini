# Panini

A language family simulator, named after Panini, the Sanskrit grammarian who described language as a system of ordered rules.

*This is a beta.* If something looks wrong, above all in a language you know, please open an issue.

Give it a starting vocabulary: any of 151 real languages. That means 106 living ones from English to Japanese to Tamil (from [NorthEuraLex](https://northeuralex.org), about 1,000 words each) and 45 ancient or reconstructed ones, from Latin, Hittite, Vedic Sanskrit and Gothic to Old Chinese and Proto-Austronesian. You can also start from an invented language or your own words. Panini then simulates a whole language family century by century:

- **Regular sound change.** Each century, every living branch draws changes from a table measured from about 170,000 real ancestor–descendant word pairs in 35 families (Latin > Romance, Sanskrit > Indo-Aryan, Proto-Germanic, Proto-Sami, Old Japanese > Japanese …), for the sounds it has, in their contexts, and applies each to **every word at once**. A language with no measured family (an invented one, or Basque, or Swahili) gets an invented family pattern of its own, varying around the measured families as much as real families do. A small hand-written catalog covers what the table can't express. See docs/MEASURED.md.
- **Splitting and extinction.** Branches split and die out as a birth–death process (λ splits and μ extinctions per lineage per century, defaults 0.17 and 0.03). A cap limits how many branches are alive at once.
- **A pull toward human languages.** Each sound change is checked against a profile of what real languages look like (word length, homophones, vowel inventory …) and is less likely to take hold the further it would push the language outside it, so long runs stay human-like.
- **Relaxed-clock rates, measured.** Each branch has one rate that drives both its sound changes and its word replacement, so some languages are conservative and others fast in both; irregularity and receptiveness to borrowing have their own. Rates are log-normal, drawn afresh for each branch, and drift along it with a weak pull back to the average. The drift and the pull are fitted to the paces of 83 real languages. An invented family also draws its own overall pace. Rates can be fixed in More settings.
- **Shared leanings.** Related languages lean the same way (Sapir's "drift"): all languages of a family draw from the same measured table or invented pattern. The hand-written changes also carry an inherited weight per kind of change (lenition, palatalization …).
- **Bursts.** About one new branch in five gets a burst of extra change right after splitting (punctuational change, after Atkinson et al. 2008), about as much as measured in real families. In between, change is slower, so the total stays the same.
- **Word replacement.** Words are replaced through meaning shifts attested across language families (*see → know*, from CLICS), words built on related ones, older words that had lost their meaning, diminutives (Latin *auris → auricula*, which became French *oreille*), compounds or, rarely, new coinages. Each meaning has its own measured rate, and homophones are replaced more often.
- **Grammar.** Each language has a word order, grammatical markers (plural, articles, tense, negation, cases …) and up to 195 grammar features, which change at rates measured in 16 families. Real starting languages take theirs from WALS, Grambank and counts in real sentences, and use their own recorded inflected forms. Markers erode, get lost and grow from ordinary words over time. Type an English sentence and see it in every language of the family.
- **Several starting languages.** Put up to six in one run, your own or from the list, each growing its own family.
- **Optional contact.** An outside language can lend words to every living branch (borrowing), or reshape their sound systems (language shift).
- **Saving and sharing.** *Copy link* makes a link that regrows the same family, with your words, settings, later centuries and names inside it (nothing is uploaded). Links are exact until the model itself changes; the page says so when a family no longer matches. *Download* saves the words, sound table, sound laws or grammar rules of the language on view as spreadsheet files, or everything for it or the whole family in one zip.
- **Pronunciation.** Every form has a ▶ button. It uses [eSpeak NG](https://github.com/espeak-ng/espeak-ng) with its French voice, chosen after probing which voice accepts the most phoneme codes. Panini forms are converted to eSpeak's codes, and the few sounds eSpeak lacks map to their nearest neighbors. When the engine cannot load (for example when `index.html` is opened straight from disk), there is no sound, and the page says so.
- **Changes as they happen.** While the tree grows, the dot at the head of a branch flashes at every grammar change and larger sound change. Click a change in the Sound laws or Grammar list to see where it happened.

## Using it

Use it at **https://k2r3nr5j.github.io/panini/** (GitHub Pages, built from `main`).

To run it locally, serve the folder (for example `python3 -m http.server`, then http://localhost:8000/). Opening `index.html` straight from disk also works, but without sound: browsers won't load the speech engine from a local file.

## Developing

```
src/phonology.js   feature-based segments, IPA parser and renderer
src/changes.js     the hand-written sound change catalog
src/tablechange.js sound change drawn from the measured table, and invented family patterns
src/changetable.js generated: the measured change table (CC BY-SA 4.0), loaded on demand
src/stateprofile.js the pull toward real languages; stateprofiledata.js is its generated profile
src/typology.js    generated: how common each sound is in the world's languages, and the inventories invented languages copy (PHOIBLE)
src/changedata.js  generated: change counts from Index Diachronica (CC BY-NC-SA 3.0)
src/data.js        meanings and borrowability, PIE and Latin word lists, language loader
src/linkdata.js    generated: links between meanings from CLICS 4 (CC BY 4.0); src/routedata.js, made from it, says which words a new word can come from
src/ratedata.js    generated: how often each meaning's word is replaced, and how often it is borrowed
src/erasdata.js    generated: the forager word list, and the words that arrive with farming, towns and modern times
src/lexdata.js     generated: NorthEuraLex meanings and the starting-language catalog
data/langs/        generated: one word list per starting language, loaded on demand
src/lexdata-ancient.js  generated: catalog of ancient and reconstructed languages; lexdata-more.js and lexdata-pie.js hold word counts
tools/             import-*.js build the generated parts from raw/; extract-pairs.js, measure-changes.js and build-change-table.js build the measured table; the other tools fit and test it (docs/MEASURED.md)
src/engine.js      the simulation loop, family tree, word replacement, contact and loanword adaptation, keep evolving
src/grammar.js     word order, grammatical markers, their change over time, and rendering a clause
src/sentence.js    reading an English sentence (tagged by compromise) into a clause
src/grammardata.js generated: starting grammars from WALS and hand sketches
src/grammartable.js generated: measured rates of grammar change (docs/MEASURED.md section 23)
src/grammarstart.js generated: the starting languages' grammar features (Graff et al. 2025, from Grambank)
data/forms/        generated: the starting languages' real inflected forms, genders and grammatical words, loaded on demand (CC BY-SA)
src/inflect.js     looks those forms up and carries them through the sound changes
src/grammardraw.js draws grammar change from the table
src/grammargroups.js generated: which grammar features occur together in real languages
src/constructions.js the markers behind each grammar feature, genders and classes of nouns
src/wide.js        12,300 more words, worked out when asked for (data/wide)
src/verbforms.js   irregular forms of English verbs (generated)
src/realize.js     builds a sentence, with the other ways the language allows to say it
src/examples.js    the example sentences; src/examplemap.js (generated) says which show which feature
src/worker.js      runs the simulation in the background
src/share.js       links that reopen a family, and the word list file
src/speech.js      IPA to eSpeak conversion and playback
vendor/espeak-ng/  eSpeak NG compiled to WebAssembly (GPL-3.0); the .wasm is split in two parts
src/ui.html        the page template (build.py inlines the scripts into index.html)
```

The source data the tools read (`raw/`, about 17 GB) is not in this repository; each tool names what it needs at its top. To regenerate the language data, download the NorthEuraLex CLDF files (`forms.csv`, `languages.csv`, `parameters.csv` from https://github.com/lexibank/northeuralex/tree/master/cldf) into `raw/northeuralex/` (gitignored), then run `node tools/import-northeuralex.js`. For the ancient languages, put the same three files from lexibank's `iecor`, `sagartst` and `acd` repositories into `raw/iecor/`, `raw/sagartst/` and `raw/acd/`, then run `node tools/import-ancient.js`. For sound frequencies, put PHOIBLE's `data/phoible.csv` (https://github.com/phoible/dev) into `raw/phoible/` and run `node tools/import-phoible.js`.

After editing, rebuild and run the smoke test:

```
python3 build.py
node tests/smoke.js
```

The engine modules also run in Node (`require('./src/engine.js').simulate({...})`).

## Changes

See [CHANGELOG.md](CHANGELOG.md).

## How it works

Every model, equation and default is documented in [docs/MODELS.md](docs/MODELS.md); the measured sound change model, with every constant and test, in [docs/MEASURED.md](docs/MEASURED.md); everything borrowed from elsewhere is in [docs/ATTRIBUTION.md](docs/ATTRIBUTION.md).

## Limits

This is a toy model. Its grammar still changes less than in recorded histories, analogy is simple, and large noun-class systems never arise. A starting language's forms are its own, never invented; small languages have gaps where no source gives a form. Sound change, word replacement, grammar change and splitting are measured or fitted; extinction, contact and many smaller choices are rough, chosen for plausible behaviour. The PIE list is simplified (stems and citation forms, laryngeals rendered as h, χ, ʁʷ). Real-language word lists lose tone, ejectives and some other distinctions when converted, and stress is approximated by a fixed rule per language. Measured families lean toward well-documented ones: 21 of the 35 are Indo-European, and most of the rest are from northern Eurasia.

## License

GPL-3.0-or-later (see `LICENSE`), because Panini bundles eSpeak NG. The exceptions: `src/changedata.js` (counts derived from Index Diachronica) is CC BY-NC-SA 3.0 (non-commercial); the Bulgarian and Estonian grammar data (`data/forms/bul.js`, `data/forms/ekk.js` and their entries in `src/grammardata.js`) partly rests on counts from CC BY-NC-SA treebanks (non-commercial); `src/changetable.js` (measured from Wiktionary) and the word lists in `data/langs/` (part Wiktionary) are CC BY-SA 4.0; `data/forms/` (inflected forms), `data/wide/` (the wide word list), `src/verbforms.js` and `tools/senses.json` (from Wiktionary, UniMorph and the English Web Treebank) are CC BY-SA; `src/typology.js` (from PHOIBLE), `src/linkdata.js` and `src/routedata.js` (from CLICS 4), and `src/grammartable.js`, `src/grammarstart.js` and `src/grammargroups.js` (from Grambank, DiACL and MAGRAM) are CC BY 4.0. Details are in docs/ATTRIBUTION.md.

## Credits

What Panini takes from other projects and from the literature, and exactly how, is in [docs/ATTRIBUTION.md](docs/ATTRIBUTION.md). In short:
- how much faster homophones are replaced is measured on IE-CoR's cognate judgements
- word lists come from NorthEuraLex (Dellert et al. 2020), IE-CoR (Heggarty et al. 2023), Sagart et al. (2019) and the Austronesian Comparative Dictionary, all CC-BY 4.0, converted to Panini's IPA
- the measured change table comes from ancestor–descendant word pairs in English Wiktionary (via kaikki.org, CC BY-SA 4.0)
- sound change frequencies by family are counted from Index Diachronica (CC BY-NC-SA 3.0)
- how common each sound is comes from PHOIBLE 2.0 (CC BY 4.0)
- links between meanings, which decide where new words come from, are from CLICS 4 (CC BY 4.0)
- starting grammars come from WALS (Dryer & Haspelmath 2013, CC-BY 4.0), Grambank (as curated by Graff et al. 2025), Universal Dependencies treebanks and DiACL
- inflected forms come from English Wiktionary, UniMorph and GiellaLT, and the paths markers grow along from MAGRAM
- how endings stack is measured from MorphyNet (CC BY-SA 3.0)
- fuzzy search is Fuse.js (Apache-2.0), English parsing is compromise (MIT), and country flags are flag-icons (MIT)
- speech and spelling-to-IPA come from [eSpeak NG](https://github.com/espeak-ng/espeak-ng) (GPL-3.0, vendored unmodified)
- how often each meaning's word is replaced is fitted on IE-CoR; borrowed shares come from the World Loanword Database
- the code was written by Claude (Anthropic) in collaboration with the project owner
