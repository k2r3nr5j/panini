# Attribution and inspiration

This document lists everything Panini took from someone else: code, data, numbers, ideas, design conventions. For each, it says exactly what was taken, how it was used, and where Panini departs from the source. It also flags where Panini's own choices *look* sourced but aren't. The goal is that nobody credits Panini, or its sources, for something it didn't do.

Licenses of bundled third-party material are in [`licenses/`](../licenses).

---

## 1. How Panini was made

Panini's code, data files and documentation were written by an AI model (Claude, by Anthropic) working in conversation with the project's owner, who directed the design: the tree model, relaxed-clock rates, the black-and-white word-by-word interface, and the requests for honesty about sources. Commits carry a `Co-Authored-By: Claude` line.

This matters for attribution in two ways:

- **Much of the linguistic content comes from the model's general knowledge,** not from a source consulted line by line while writing: the change catalog, the reconstructed and Latin word lists, most semantic pathways, the weights. The sections below say where that's the case. Treat those parts as plausible, unverified compilations, not citations.
- **The literature references** in [MODELS.md](MODELS.md) and below are real works. Panini follows their *ideas*; it does not reproduce their data, except where stated.

---

## 2. Code and data taken from other projects

### 2.1 Database of Semantic Shifts (CC BY 4.0)
Zalizniak, A. A., et al. (2024). *Database of Semantic Shifts*. Moscow: Institute of Linguistics, Russian Academy of Sciences. https://datsemshift.ru. Used in its CLDF edition by J.-M. List: https://github.com/lexibank/datsemshift.
- **Taken:** directed polysemies (a word for X also meaning Y) with the number of language families that show them, for concepts that match Panini's meanings (`tools/import-datsemshift.js` → `src/semshiftdata.js`, CC BY 4.0 as a result).
- **Panini's own work:** matching concepts to Panini's meanings (by Concepticon ID, else by name, verbs only to verbs), keeping pathways seen in at least two families, and using them as the meaning-shift route of word replacement, picked in proportion to their families.
- **Replaced:** the earlier list of 39 pathways, 6 of them from the `conlang` package and 33 Panini's own, unsourced (until 2026-12-01).

### 2.1b CLICS 4 and Glottolog (CC BY 4.0)
Tjuka, A., Forkel, R., Rzymski, C., & List, J.-M. (2026). *CLICS⁴: An Improved Database of Cross-Linguistic Colexifications* [Dataset, Version 1.0]. Passau: MCL Chair at the University of Passau. https://doi.org/10.5281/zenodo.16900179. The table of word links between meanings, `src/linkdata.js` (CC BY 4.0 too), is counted from its word lists by `tools/clics-links.js` and `tools/import-clics.js`: Panini's own counts, not CLICS's network or communities. The engine uses the part that ends in later things (`src/routedata.js`). The "word inside a word" links follow List, J.-M. (2023), Inference of partial colexifications from multilingual wordlists, *Frontiers in Psychology* 14.

Families and branches come from Glottolog 5.1 (Hammarström, Forkel, Haspelmath & Bank), in its CLDF edition: https://github.com/glottolog/glottolog-cldf.

The word lists in `data/langs/` also take words from CLICS 4 (`tools/import-more.js`), and `tools/split-rate.js` counts living languages from Glottolog.

### 2.1b2 English Wiktionary (CC BY-SA 4.0), via kaikki.org
Ylonen, T. (2022). *Wiktextract: Wiktionary as Machine-Readable Structured Data*. LREC 2022. https://kaikki.org; https://en.wiktionary.org.
- **Taken:** translations and dictionary entries, added to the word lists in `data/langs/` (each file's header says how many). Those files are CC BY-SA 4.0 as a result.
- **Panini's own work:** choosing the sense for each meaning and converting each word to the list's notation.

### 2.1c World Loanword Database (CC BY 3.0 DE) and concept lists
Haspelmath, M., & Tadmor, U. (Eds.) (2009). *World Loanword Database*. Leipzig: Max Planck Institute for Evolutionary Anthropology. https://wold.clld.org. `src/erasdata.js` uses its Borrowed scores, averaged by meaning, as the share of a later thing's words that are borrowed, and its six languages of foraging peoples for the forager word list. The core of that list also uses the Swadesh lists (1952, 1955) and the Leipzig–Jakarta list (Tadmor 2009), read through Concepticon (List et al., https://concepticon.clld.org), and the Hunter-Gatherer Language Database lists in CLICS 4.

### 2.2 eSpeak NG (GPL-3.0-or-later), via the npm package `espeak-ng` 1.0.2
Sources: https://github.com/espeak-ng/espeak-ng and https://www.npmjs.com/package/espeak-ng (an Emscripten build by Ian Armour). License: [`licenses/espeak-ng-GPL-3.0.txt`](../licenses/espeak-ng-GPL-3.0.txt). **Because Panini bundles it, Panini as a whole is GPL-3.0.**

- **Taken:** the compiled engine (`vendor/espeak-ng/espeak-ng.js` and the `.wasm`), **unmodified**. The `.wasm` is only split into two files to fit hosting limits, and rejoins byte for byte (SHA-256 checked).
- **Used for:** speaking words, and converting typed spelling into IPA (its `--ipa` output).
- **Panini's own work on top:** the conversion from Panini's sounds to eSpeak's phoneme codes (`src/speech.js`), the choice of the French voice, the cleanup of eSpeak's IPA output, and the detection of silent switches to English. The mappings were found by **probing eSpeak**: feeding it each code and reading back the IPA it reports. They come from no external table.
- **Bundled data:** eSpeak contains pronunciation dictionaries and phoneme tables written by its many contributors. Panini's spelling feature depends entirely on them.

### 2.3 NorthEuraLex 0.9 (CC-BY 4.0)
Dellert, J., Daneyko, T., Münch, A., et al. (2020). NorthEuraLex: a wide-coverage lexical database of Northern Eurasia. *Language Resources and Evaluation* 54, 273–301. Data from the CLDF edition at https://github.com/lexibank/northeuralex.

- **Taken:** the word lists of all 107 languages (about 1,000 concepts each, phonetic transcriptions), the concept list, and each language's name, family and subfamily.
- **Changed:**
  - `tools/import-northeuralex.js` converts the transcriptions to the IPA Panini models. Tone, ejection, pharyngealization, velarization, half-length and some vowel distinctions are dropped; diphthongs become vowel + glide (section 9 of [MODELS.md](MODELS.md)).
  - Only the first form listed for each concept is kept.
  - Latin forms get Classical stress by rule.
  - Some concepts that share a name (two senses of *nail*, *end*, *give* …) get new keys, such as "nail (metal)".
- **Panini's own additions:** each concept's field (and so its stability and borrowability), the stress rule for each language, and which flag or emblem it shows.
- **Also used as a reference:** the core vocabularies of the real starting languages (NorthEuraLex's among them) define the profile of what a human language looks like, which sound change is pulled toward (`src/stateprofiledata.js`, [MEASURED.md](MEASURED.md) section 9).
- The generated files (`src/lexdata.js`, `data/langs/*.js`) carry the source and license in their headers. The page credits NorthEuraLex under the language search.

### 2.4 Ancient and reconstructed word lists (CLDF, CC-BY 4.0)
Converted by `tools/import-ancient.js`, with the same simplifications as NorthEuraLex plus those in section 9 of [MODELS.md](MODELS.md).
- **IE-CoR:** Heggarty, P., et al. (2023). Language trees with sampled ancestors support a hybrid model for the origin of Indo-European languages. *Science* 381, eabg0818. Data: https://github.com/lexibank/iecor. Taken: forms and segments for 36 historical languages.
- **Sagart et al. (2019):** Sagart, L., Jacques, G., Lai, Y., et al. Dated language phylogenies shed light on the ancestry of Sino-Tibetan. *PNAS* 116, 10317–10322. Data: https://github.com/lexibank/sagartst. Taken: Old Chinese, Old Tibetan, Old Burmese and Tangut forms.
- **Austronesian Comparative Dictionary:** Blust, R., Trussel, S., & Smith, A. D. (2023). CLDF dataset derived from Blust's ACD. Data: https://github.com/lexibank/acd. Taken: Proto-Austronesian, Proto-Malayo-Polynesian and Proto-Oceanic reconstructions.
- **Panini's own work:** the phonetic reading of Blust's notation and of Hittite transliteration, gloss matching, and eras.

### 2.4b Index Diachronica (CC BY-NC-SA 3.0)
*Index Diachronica* v10.2, compiled by Pogostick Man and contributors, https://chridd.nfshost.com/diachronica/.
- **Taken:** counts only. `tools/import-diachronica.js` sorts its rules into Panini's change types and counts them per family, and counts which types follow which. No rule text is copied into Panini.
- **License:** the derived counts in `src/changedata.js` are shared under the same CC BY-NC-SA 3.0 license, so that file is **non-commercial**. The rest of Panini stays GPL-3.0-or-later.
- **Panini's own work:** the classification, and how counts become profiles and follow-on boosts. Index Diachronica itself says its lists, mostly gathered from published sources and Wikipedia, are not guaranteed complete or correct.

### 2.4e Wiktionary descendant trees (CC BY-SA 4.0)
English Wiktionary via kaikki.org (https://kaikki.org/dictionary/): the entries of 35 ancestor languages, 22 recorded (Old English, Latin, Sanskrit, Old Norse, Old Japanese …) and 13 reconstructed (Proto-Germanic, Proto-Slavic, Proto-Sami …), with their pronunciations and their descendants. The full list is in [MEASURED.md](MEASURED.md) section 1.
- **Taken:** counts of how sounds changed between inherited ancestor and descendant words, as the measured change table `src/changetable.js` (CC BY-SA 4.0 as a result). No entries or word lists are copied into Panini.
- **Panini's own work:** the pair extraction, IPA conversion, alignment, the table's rates and pooling, the invented family patterns drawn around it, and how the simulator draws from it ([MEASURED.md](MEASURED.md)).

### 2.4d PHOIBLE (CC BY 4.0)
Moran, S., & McCloy, D. (eds.) (2019). *PHOIBLE 2.0*. https://phoible.org. Data: https://github.com/phoible/dev (`data/phoible.csv`).
- **Taken:** for each sound Panini can represent, the share of the world's languages whose inventory has it (`tools/import-phoible.js` → `src/typology.js`, CC BY 4.0).
- **Panini's own work:** reading PHOIBLE's symbols into Panini's sounds, and how the shares steer sound change (section 3.6 of [MODELS.md](MODELS.md)).

### 2.4c Wiktionary (CC BY-SA 4.0)
Proto-Indo-European reconstructions from English Wiktionary, in kaikki.org's machine-readable extract (https://kaikki.org/dictionary/Proto-Indo-European/).
- **Taken:** about 220 reconstructed words, for meanings the hand-made PIE list lacks (`data/langs/pie.js`, which is CC BY-SA 4.0 as a result).

### 2.5 WALS (CC-BY 4.0)
Dryer, M. S., & Haspelmath, M. (eds.) (2013). *The World Atlas of Language Structures Online*. Data: https://github.com/cldf-datasets/wals.
- **Taken:** 16 feature values per language, giving the starting grammar of 105 starting languages (`tools/import-wals.js` → `src/grammardata.js`), and the word-order frequencies used for invented languages.
- **Panini's own work:** how feature values map to its settings and markers, which cases become affixes, the corrections, and the hand sketches for languages WALS lacks.

### 2.6 compromise 14 (MIT)
https://github.com/spencermountain/compromise, by Spencer Kelly. Vendored unmodified in `vendor/compromise/`. It tags the English sentences typed into the sentence box, and loads only when a sentence is asked for. License: [`licenses/compromise-MIT.txt`](../licenses/compromise-MIT.txt).

### 2.7 Fuse.js 7.0.0 (Apache-2.0)
https://fusejs.io, by Kiro Risk. Vendored unmodified in `vendor/fuse/` and inlined into the page by `build.py`. It powers the fuzzy search in the starting-language picker. License: [`licenses/fuse.js-Apache-2.0.txt`](../licenses/fuse.js-Apache-2.0.txt).

### 2.8 flag-icons 7.2.3 (MIT)
https://github.com/lipis/flag-icons, by Panayiotis Lipiridis. The 48 country flags the picker uses are vendored unmodified in `vendor/flags/`. License: [`licenses/flag-icons-MIT.txt`](../licenses/flag-icons-MIT.txt).
- **Panini's own choice:** which country's flag stands for each language (usually the country with the most speakers).
- **Panini's own drawings:**
  - the monograms for stateless languages
  - double-framed italic monograms for ancient languages
  - the emblems: a sparkle for an invented language, a spoked wheel for Proto-Indo-European (after *kʷékʷlos*, "wheel"), a laurel wreath on vexillum red for Latin, and a die for a random language

### 2.9 Fonts (SIL Open Font License, via Google Fonts)
- **Gentium Book Plus** (SIL International) for all IPA. Requested as a subset that contains only the characters Panini uses.
- **Archivo** (Omnibus-Type) for the interface.

Neither is bundled; Google Fonts serves both.

---

## 3. Numbers taken from, or modeled on, the literature

These are **approximations**, not reproductions. None of the values below were copied from a published table. The sound change rates are a different matter: they are measured from data (section 2.4e) and their pace fitted, as [MEASURED.md](MEASURED.md) documents.

| Panini value | Modeled on | Honest status |
|---|---|---|
| Stability of each meaning (pronouns 0.95 … cultural words 0.30) | The ordering of meanings by rate of replacement in Swadesh-list studies, especially Pagel, Atkinson & Meade (2007), *Nature* 449 | Only the *ordering idea* follows the paper. The numbers and field groupings are Panini's guesses. |
| Borrowability by field (pronouns 0.04 … cultural 0.75) | The World Loanword Database: Haspelmath & Tadmor (2009), *Loanwords in the World's Languages* | Qualitative pattern only (basic vocabulary rarely borrowed, cultural vocabulary often). The numbers are not WOLD's. |
| λ = 0.11, μ = 0.03 | Back-of-envelope from Indo-European's size (about 400 languages in about 6,000 years) | A rough calibration, not an estimate. |
| Clock drift of irregularity and borrowing (σ as for sound) | The sound clock's fitted drift, by analogy | Heuristic for these two; word replacement follows the sound clock at 0.6 of its strength ([MEASURED.md](MEASURED.md) section 22); the sound clock's σ and inheritance are fitted ([MEASURED.md](MEASURED.md) section 13). |
| Burst probability 0.03 | Atkinson et al. (2008), *Science* 319: about 10–33% of lexical change at splits | Panini makes bursts rare on purpose because the finding is disputed. The probability and size are not from the paper. |
| Homophone-merger penalty `exp(−8·newHomophones/N)` | Wedel, Kaplan & Jackson (2013), *Cognition* 128: mergers are less likely when a contrast distinguishes many words | The direction follows the paper. The formula and the 8 are Panini's. |

---

## 4. Panini's own compilations that may look sourced

- **The hand-written sound change catalog** (`src/changes.js`, about 70 types). With the measured table on (the default), it only supplies the 19 types the table can't express, about 7% of changes. The change *types* are textbook historical linguistics: lenition, palatalization, umlaut, laryngeal coloring, rhotacism, Grimm-style spirantization, the satem/centum split and so on, as in standard introductions such as Campbell's *Historical Linguistics*. The examples in the descriptions are well-known textbook cases (Latin *octo* → Italian *otto*, *petra* → Spanish *piedra*). **The catalog was compiled from general knowledge**, not drawn from a database; a few types were added later because Index Diachronica's counts showed them to be common (MODELS.md section 3.1). Its **base weights** ("Panini's original weights") are guesses, not counts; the Index Diachronica profiles (section 2.4b) can replace them.
- **The compound recipes** (eye + water → tear, big + man → king …) are Panini's. Some echo real patterns: Sumerian *lugal*, "king", is literally "big man", and "eye-water" for tear is widespread. They aren't sourced.
- **The Proto-Indo-European word list** (`src/data.js`) is written in the conventions of standard handbooks (Fortson, Ringe, Beekes, Mallory & Adams). **It was written from general knowledge and not checked entry by entry.**
  - Some entries are disputed or uncertain reconstructions: *head* ḱŕ̥h₂sn̥, *person* dʰǵʰémō, *white* h₂r̥ǵrós, and *wine* wójh₁nom, which may itself be a loanword.
  - Laryngeals are rendered as h, χ, ʁʷ, a common but speculative phonetic guess.
  - Verbs are bare roots, not inflected words.
- **The Latin list** is standard Classical Latin in broad IPA, verbs as 3rd-person singular present. Some meaning choices are judgment calls: *door* = *ianua*, *person* = *homo*, *know* = *scit*.
- **The diminutive replacement mechanism** (Latin *auris* → *auricula* → French *oreille*) is a real, textbook pattern. Making it a general replacement route with weight 1.1 is Panini's choice.
- **The loanword adaptation rules** (nearest sound by feature distance, inserting vowels to fit word shapes) are a simplified version of standard ideas about loanword phonology. The distance function and thresholds are Panini's.

---

## 5. Ideas and inspiration (no code or data taken)

### 5.1 Tools
- **conlang** (Python package by lordcheetah, MIT; https://pypi.org/project/conlang/). Its comments suggested the split between core and readily borrowed vocabulary behind Panini's fields; Panini's numbers are its own. Until 2026-12-01 Panini also took the fallback voice's formant values, 6 meaning-shift pathways and the ×2.5 homophone factor from it; all three have since been removed or replaced by data (section 2.1, MEASURED.md section 14), so no part of conlang is reproduced and its license notice was removed.
- **Sound-change appliers:** Mark Rosenfelder's *SCA²* (zompist.com) and **Lexurgy** (Graham Hill). Inspired applying ordered rules to a whole word list, and the rule notation. Panini differs by *drawing* rules at random instead of having the user write them.
- **alteruphono** (Tiago Tresoldi). The idea of drawing a random sound change from a catalog to simulate language evolution.
- **Index Diachronica.** Its rules are not copied, but their counts are used (section 2.4b).

### 5.2 Models and concepts from linguistics and phylogenetics
- **Regular sound change:** the Neogrammarian hypothesis (Osthoff & Brugmann, 1878). **Lexical diffusion** as the source of exceptions: Wang (1969), *Language* 45.
- **Drift:** parallel change in related languages, Sapir (1921), *Language*. Modeled here as inherited tendencies.
- **Contact typology:** borrowing versus shift-induced interference, Thomason & Kaufman (1988).
- **The family tree as a model,** August Schleicher (1853). **The wave model** (Schmidt 1872) is named in the limits as what Panini doesn't do.
- **Birth–death processes for phylogenies:** Kendall (1948); Nee, May & Harvey (1994). The "about N languages" mode uses Kendall's result that the surviving count is geometric, with its closed-form mean, but calibrates λ by simulation because Panini's whole-century steps don't match the continuous-time formula. Tightening the spread with a negative binomial (gamma–Poisson) target is Panini's own device, not a published model. Conditioning on survival and on the number of surviving lineages is standard practice in this literature. Panini implements it by simple rejection sampling.
- **Relaxed molecular clocks:**
  - autocorrelated lognormal: Thorne, Kishino & Painter (1998)
  - uncorrelated lognormal: Drummond et al. (2006)
  - model comparisons, including the CIR process: Lepage et al. (2007)
  - their use for languages: Bouckaert et al. (2012), *Science* 337

  Panini's clocks are an Ornstein–Uhlenbeck process on log rates, inherited at splits (autocorrelated, with the correlation decaying over time), plus a family-level pace for invented families; the drift, the pull and the inheritance are fitted to the paces of real languages ([MEASURED.md](MEASURED.md) section 13). Until 2026-12-01 daughters drew fresh rates at each split, which the data rejected.
- **Metropolis-style acceptance:** the pull toward human languages accepts a change with the ratio of two densities, after Metropolis et al. (1953). Changes aren't reversible, so it is only Metropolis-*style* ([MEASURED.md](MEASURED.md) section 10).
- **Rate correlates in languages:** Bromham et al. (2015), *PNAS* 112 (population size); Greenhill et al. (2017), *PNAS* 114 (lexical and structural rates independent). These motivated keeping all clocks independent until 2026-12-17. Sound change and word replacement now share one branch rate (the owner's decision; [MEASURED.md](MEASURED.md) section 22).

### 5.3 Projects consulted for speech input and output (not used in code)
- **dukky/ipa-speaker** (Apache-2.0): feeding IPA to Piper neural voices in the browser. Informed a voice audition, in which Piper voices were tried and not adopted.
- **GMWester/IPAReader** (AGPL-3.0): a formant synthesizer for raw IPA with male and female voices. Considered as a voice.
- **met4citizen/HeadTTS** (MIT): Kokoro neural voices in the browser. Considered as a voice.
- **allan-valin/speech-to-ipa:** five phone recognizers voting in the browser. Its published accuracy (about 47% phone error) shaped the decision to make spelling, not the microphone, the main input.

### 5.4 Interface
- The black-and-white, type-led design and the word-by-word flow were specified by the project owner.
- **The logo** is a rehal, the X-shaped folding stand for manuscripts, holding a palm-leaf manuscript with a lattice cover. It is an original, simplified drawing based on a detail of a traditional Indian painting the project owner supplied as a reference. The painting's title and artist are unknown, and no part of it is reproduced. Panini himself probably composed orally; the palm leaf and rehal stand for the Indian manuscript tradition through which his grammar was later copied.
- The **blue–grey–red rate scale** follows the general convention of diverging scales (two hues around a neutral midpoint). The specific colors are Panini's.

---

## 6. What Panini claims as its own

Everything not listed above:
- the feature-based sound representation and IPA parser
- building rules from the current inventory, and the prior-then-reject change selection
- length pressure and recency damping
- the word replacement engine
- contact and substrate effects
- tree-first conditioning
- the autocorrelated clocks with a family pace, and inherited tendencies
- the measured change pipeline (pair extraction, alignment, the change table, invented family patterns) and its tests
- the profile of real languages and the pull toward it
- the simulation loop, the interface, the IPA keyboard, the spelling flow, and the eSpeak phoneme mapping

All of it is original code in this repository, under GPL-3.0. Where it implements a published *idea*, the idea is credited above.

If you find something used without credit, or credited wrongly, please open an issue.
