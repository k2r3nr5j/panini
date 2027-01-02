# Attribution and inspiration

This document lists everything Panini took from someone else: code, data, numbers, ideas, design conventions. For each, it says exactly what was taken, how it was used, and where Panini departs from the source. It also flags where Panini's own choices *look* sourced but aren't. The goal is that nobody credits Panini, or its sources, for something it didn't do.

Licenses of bundled third-party material are in [`licenses/`](../licenses).

---

## 1. How Panini was made

Panini's code, data files and documentation were written by an AI model (Claude, by Anthropic) working in conversation with the project's owner, who directed the design: the tree model, relaxed-clock rates, the black-and-white word-by-word interface, and the requests for honesty about sources. Commits carry a `Co-Authored-By: Claude` line.

This matters for attribution in two ways:

- **Much of the linguistic content comes from the model's general knowledge,** not from a source consulted line by line while writing: the change catalog, the reconstructed and Latin word lists. The sections below say where that's the case. Treat those parts as plausible, unverified compilations, not citations.
- **The literature references** in [MODELS.md](MODELS.md) and below are real works. Panini follows their *ideas*; it does not reproduce their data, except where stated.

---

## 2. Code and data taken from other projects

### 2.1 CLICS 4 and Glottolog (CC BY 4.0)
Tjuka, A., Forkel, R., Rzymski, C., & List, J.-M. (2026). *CLICS⁴: An Improved Database of Cross-Linguistic Colexifications* [Dataset, Version 1.0]. Passau: MCL Chair at the University of Passau. https://doi.org/10.5281/zenodo.16900179. The table of word links between meanings, `src/linkdata.js` (CC BY 4.0 too), is counted from its word lists by `tools/clics-links.js` and `tools/import-clics.js`: Panini's own counts, not CLICS's network or communities. The engine uses the part made into `src/routedata.js`, for replaced words and for later things. The "word inside a word" links follow List, J.-M. (2023), Inference of partial colexifications from multilingual wordlists, *Frontiers in Psychology* 14.

Families and branches come from Glottolog 5.1 (Hammarström, Forkel, Haspelmath & Bank), in its CLDF edition: https://github.com/glottolog/glottolog-cldf.

The word lists in `data/langs/` also take words from CLICS 4 (`tools/import-more.js`), and `tools/split-rate.js` counts living languages from Glottolog.

### 2.1b English Wiktionary (CC BY-SA 4.0), via kaikki.org
Ylonen, T. (2022). *Wiktextract: Wiktionary as Machine-Readable Structured Data*. LREC 2022. https://kaikki.org; https://en.wiktionary.org.
- **Taken:** translations and dictionary entries, added to the word lists in `data/langs/` (each file's header says how many), and the wide word list of 12,337 more words in `data/wide/` (with forms from UniMorph). Those files are CC BY-SA 4.0 as a result.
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
- **Panini's own additions:** each concept's field (and so its borrowability), the stress rule for each language, and which flag or emblem it shows.
- **Also used as a reference:** the core vocabularies of the real starting languages (NorthEuraLex's among them) define the profile of what a human language looks like, which sound change is pulled toward (`src/stateprofiledata.js`, [MEASURED.md](MEASURED.md) section 9).
- The generated files (`src/lexdata.js`, `data/langs/*.js`) carry the source and license in their headers. The page credits NorthEuraLex under the language search.

### 2.4 Ancient and reconstructed word lists (CLDF, CC-BY 4.0)
Converted by `tools/import-ancient.js`, with the same simplifications as NorthEuraLex plus those in section 9 of [MODELS.md](MODELS.md).
- **IE-CoR:** Heggarty, P., et al. (2023). Language trees with sampled ancestors support a hybrid model for the origin of Indo-European languages. *Science* 381, eabg0818. Data: https://github.com/lexibank/iecor. Taken: forms and segments for 36 historical languages. Its cognate judgements and etymologies are also used to measure how often words are replaced (`src/ratedata.js`), by what, and how many new words carry an ending ([MEASURED.md](MEASURED.md) sections 14, 17 and 28).
- **Sagart et al. (2019):** Sagart, L., Jacques, G., Lai, Y., et al. Dated language phylogenies shed light on the ancestry of Sino-Tibetan. *PNAS* 116, 10317–10322. Data: https://github.com/lexibank/sagartst. Taken: Old Chinese, Old Tibetan, Old Burmese and Tangut forms.
- **Austronesian Comparative Dictionary:** Blust, R., Trussel, S., & Smith, A. D. (2023). CLDF dataset derived from Blust's ACD. Data: https://github.com/lexibank/acd. Taken: Proto-Austronesian, Proto-Malayo-Polynesian and Proto-Oceanic reconstructions.
- **Panini's own work:** the phonetic reading of Blust's notation and of Hittite transliteration, gloss matching, and eras.

### 2.4b Index Diachronica (CC BY-NC-SA 3.0)
*Index Diachronica* v10.2, compiled by Pogostick Man and contributors, https://chridd.nfshost.com/diachronica/.
- **Taken:** counts only. `tools/import-diachronica.js` sorts its rules into Panini's change types and counts them per family, and counts which types follow which. No rule text is copied into Panini.
- **License:** the derived counts in `src/changedata.js` are shared under the same CC BY-NC-SA 3.0 license, so that file is **non-commercial**. So is the part of the Bulgarian and Estonian grammar data counted in treebanks (section 2.5c). Panini's own code stays GPL-3.0-or-later.
- **Panini's own work:** the classification, and how counts become profiles and follow-on boosts. Index Diachronica itself says its lists, mostly gathered from published sources and Wikipedia, are not guaranteed complete or correct.

### 2.4e Wiktionary descendant trees (CC BY-SA 4.0)
English Wiktionary via kaikki.org (https://kaikki.org/dictionary/): the entries of 35 ancestor languages, 22 recorded (Old English, Latin, Sanskrit, Old Norse, Old Japanese …) and 13 reconstructed (Proto-Germanic, Proto-Slavic, Proto-Sami …), with their pronunciations and their descendants. The full list is in [MEASURED.md](MEASURED.md) section 1.
- **Taken:** counts of how sounds changed between inherited ancestor and descendant words, as the measured change table `src/changetable.js` (CC BY-SA 4.0 as a result). No entries or word lists are copied into Panini.
- **Panini's own work:** the pair extraction, IPA conversion, alignment, the table's rates and pooling, the invented family patterns drawn around it, and how the simulator draws from it ([MEASURED.md](MEASURED.md)).

### 2.4d PHOIBLE (CC BY 4.0)
Moran, S., & McCloy, D. (eds.) (2019). *PHOIBLE 2.0*. https://phoible.org. Data: https://github.com/phoible/dev (`data/phoible.csv`).
- **Taken:** for each sound Panini can represent, the share of the world's languages whose inventory has it, and the whole inventories of 198 languages, one of which each invented language copies (`tools/import-phoible.js` → `src/typology.js`, CC BY 4.0).
- **Panini's own work:** reading PHOIBLE's symbols into Panini's sounds, and how the shares steer sound change (section 3.6 of [MODELS.md](MODELS.md)).

### 2.4c Wiktionary (CC BY-SA 4.0)
Proto-Indo-European reconstructions from English Wiktionary, in kaikki.org's machine-readable extract (https://kaikki.org/dictionary/Proto-Indo-European/).
- **Taken:** about 220 reconstructed words, for meanings the hand-made PIE list lacks (`data/langs/pie.js`, which is CC BY-SA 4.0 as a result).

### 2.5 WALS (CC-BY 4.0)
Dryer, M. S., & Haspelmath, M. (eds.) (2013). *The World Atlas of Language Structures Online*. Data: https://github.com/cldf-datasets/wals.
- **Taken:** feature values from about 25 chapters, giving the starting grammar of 105 starting languages (`tools/import-wals.js` → `src/grammardata.js`), and the word-order frequencies used for invented languages.
- **Panini's own work:** how feature values map to its settings and markers, which cases become affixes, the corrections, and the hand sketches for languages WALS lacks.

### 2.5b Grammar change rates (CC BY 4.0)
- **DiACL table and trees:** Carling, G., & Cathcart, C. (2021). Reconstructing the evolution of Indo-European grammar. *Language* 97(3), 561–598. Data: https://zenodo.org/records/4275010.
- **Curated Grambank features (GBI):** Graff, A., et al. (2025). Curating global datasets of structural linguistic features for independence. *Scientific Data* 12, 106. Data: https://github.com/annagraff/crossling-curated. Used unchanged.
- **Grambank:** Skirgård, H., et al. (2023). Grambank reveals the importance of genealogical constraints on linguistic diversity and highlights the impact of language loss. *Science Advances* 9, eadg6175. Data: https://github.com/grambank/grambank.
- **Dated trees** in phlorest's versions (https://github.com/phlorest; CC BY 4.0, Greenhill et al. CC BY 2.0): Gray et al. 2009, Grollemund et al. 2015, Bouckaert et al. 2018, Zhang et al. 2019, Greenhill et al. 2023, Kolipakam et al. 2018, Hruschka et al. 2015, Honkola et al. 2013, Kitchen et al. 2009, Lee & Hasegawa 2011, Birchall et al. 2016, Sagart et al. 2019, Bouckaert et al. 2012, Chang et al. 2015.
- **Taken:** fitted rates and the features' names, in `src/grammartable.js` (nearly all from GBI; the DiACL table supplies two changes GBI doesn't record: where adjectives stand, and an article becoming a suffix); GBI's codings of the starting languages and of one of its balanced samples (120 languages), in `src/grammarstart.js`. No trees are copied into Panini.
- **MAGRAM grammaticalization database** (CC BY 4.0): Bisang, W., & Malchukov, A. (eds.). Data: https://github.com/cldf-datasets/magram. Taken: how often each word is the source of each marker (the basic ones and 45 more), in `src/grammartable.js`.
- **Combinations of features:** which states of features that depend on each other occur together, counted from the curated Grambank features above, in `src/grammargroups.js`.
- **WALS** (section 2.5): chapters 81B (languages with two word orders) and 102A (verbs that agree with the subject only) in `src/grammardata.js`; shares from chapters 24, 98 and 105 in `src/grammartable.js`; chapters 91 and 120 for "very" and "is"; chapters 90, 94, 116 and 143 for the order inside clauses; chapter 122A for the finding that no clause before its noun has a word like "who"; chapter 14A for where invented languages put stress.
- **Panini's own work:** the model and its tests ([MEASURED.md](MEASURED.md) section 23).

### 2.5c Real grammatical forms (CC BY-SA)
In `data/forms/`, which is therefore shared under CC BY-SA 4.0:
- **English Wiktionary** (CC BY-SA 4.0), through https://kaikki.org: inflection tables, genders, grammatical words.
- **UniMorph** (CC BY-SA): Batsuren, K., et al. (2022). UniMorph 4.0. *LREC 2022*. Data: https://github.com/unimorph.
- **MorphyNet** (CC BY-SA 3.0): Batsuren, K., Bella, G., & Giunchiglia, F. (2021). MorphyNet: a Large Multilingual Database of Derivational and Inflectional Morphology. *SIGMORPHON 2021*. Data: https://github.com/kbatsuren/MorphyNet. Two numbers on how endings stack are measured from it (MEASURED.md section 27); its tables are not included.
- **GiellaLT** morphological models (https://github.com/giellalt; licences per language, mostly GPL), run unchanged through UralicNLP: Hämäläinen, M. (2019). UralicNLP: An NLP library for Uralic languages. *Journal of Open Source Software* 4(37), 1345. Taken: generated word forms. The models themselves aren't in Panini.
- **Universal Dependencies** treebanks (https://universaldependencies.org): which case an adposition takes, how the doer of a passive is marked, what links a clause to the noun after it, nouns after numbers, some English plurals, the forms of English "be", word order and the place of "not", and which grammatical words real texts use. Only counts are kept. Most have open licences, mostly CC BY-SA (French Sequoia is LGPL-LR, Polish LFG is GPL; each treebank names its own). **Two do not:** the counts for Bulgarian (BTB) and Estonian (EDT) come from treebanks under CC BY-NC-SA, which forbids commercial use.
- **For checking only:** the treebanks of Arabic, Basque, Ancient and Modern Greek, Gothic, Hebrew, Hindi, Hungarian, Italian, Latin, Old Church Slavonic, Tamil, Turkish, Ukrainian and Classical Armenian forbid commercial use. Nothing in Panini is taken from them.
- **DiACL** (section 2.5b, CC BY 4.0) also supplies word order in `src/grammardata.js`.
- **Lieberman, E., et al. (2007).** Quantifying the evolutionary dynamics of language. *Nature* 449, 713–716: the rate at which irregular forms become regular.

### 2.6 compromise 14 (MIT)
https://github.com/spencermountain/compromise, by Spencer Kelly. Vendored unmodified in `vendor/compromise/`. It tags the English sentences typed into the sentence box, and loads only when a sentence is asked for. Irregular verb forms it doesn't know come from UniMorph and the English Web Treebank (both CC BY-SA), in `src/verbforms.js`. License: [`licenses/compromise-MIT.txt`](../licenses/compromise-MIT.txt).

### WordNet 3.0 (Princeton University)
https://wordnet.princeton.edu. Used when the wide word list is made (`tools/wide-words.js`), to tell what kind of thing a word names. WordNet 3.0 Copyright 2006 by Princeton University. All rights reserved. License: [`licenses/WordNet-3.0.txt`](../licenses/WordNet-3.0.txt).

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
| Borrowability by field (pronouns 0.04 … trade and technology 0.51) | The World Loanword Database: Haspelmath & Tadmor (2009), *Loanwords in the World's Languages* | Measured: the mean borrowed share of each field's meanings. |
| μ = 0.03 | Back-of-envelope from Indo-European's size | A rough calibration, not an estimate. The split rate λ = 0.17 is fitted to real families ([MEASURED.md](MEASURED.md) section 19). |
| Clock drift of irregularity and borrowing (σ as for sound) | The sound clock's fitted drift, by analogy | Heuristic for these two; word replacement follows the sound clock at 0.6 of its strength ([MEASURED.md](MEASURED.md) section 22); the sound clock's σ and inheritance are fitted ([MEASURED.md](MEASURED.md) section 13). |
| Bursts after a split (19% of new branches, three centuries' worth) | Douglas et al. (2025), *Proc. R. Soc. B* 292; the test follows Atkinson et al. (2008), *Science* 319 | The average extra change is measured on published trees ([MEASURED.md](MEASURED.md) section 29). How it is split between chance and size is Panini's. |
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
- **The diminutive replacement mechanism** (Latin *auris* → *auricula* → French *oreille*) is a real, textbook pattern. Its weight as a route (1 in 100) follows IE-CoR's etymologies ([MEASURED.md](MEASURED.md) section 17).
- **The loanword adaptation rules** (nearest sound by feature distance, inserting vowels to fit word shapes) are a simplified version of standard ideas about loanword phonology. The distance function and thresholds are Panini's.

---

## 5. Ideas and inspiration (no code or data taken)

### 5.1 Tools
- **conlang** (Python package by lordcheetah, MIT; https://pypi.org/project/conlang/). Its comments suggested the split between core and readily borrowed vocabulary behind Panini's fields. None of its code or numbers are used.
- **Sound-change appliers:** Mark Rosenfelder's *SCA²* (zompist.com) and **Lexurgy** (Graham Hill). Inspired applying ordered rules to a whole word list, and the rule notation. Panini differs by *drawing* rules at random instead of having the user write them.
- **alteruphono** (Tiago Tresoldi). The idea of drawing a random sound change from a catalog to simulate language evolution.
- **Index Diachronica.** Its rules are not copied, but their counts are used (section 2.4b).

### 5.2 Models and concepts from linguistics and phylogenetics
- **Regular sound change:** the Neogrammarian hypothesis (Osthoff & Brugmann, 1878). **Lexical diffusion** as the source of exceptions: Wang (1969), *Language* 45.
- **Drift:** parallel change in related languages, Sapir (1921), *Language*. Modeled here as inherited tendencies.
- **Contact typology:** borrowing versus shift-induced interference, Thomason & Kaufman (1988).
- **The family tree as a model,** August Schleicher (1853).
- **Birth–death processes for phylogenies:** Kendall (1948); Nee, May & Harvey (1994). The "about N languages" mode uses Kendall's result that the surviving count is geometric, with its closed-form mean, but calibrates λ by simulation because Panini's whole-century steps don't match the continuous-time formula. Tightening the spread with a negative binomial (gamma–Poisson) target is Panini's own device, not a published model. Conditioning on survival and on the number of surviving lineages is standard practice in this literature. Panini implements it by simple rejection sampling.
- **Relaxed molecular clocks:**
  - autocorrelated lognormal: Thorne, Kishino & Painter (1998)
  - uncorrelated lognormal: Drummond et al. (2006)
  - model comparisons, including the CIR process: Lepage et al. (2007)
  - their use for languages: Bouckaert et al. (2012), *Science* 337

  Panini's clocks are an Ornstein–Uhlenbeck process on log rates, drawn afresh for each branch, plus a family-level pace for invented families; the drift, the pull and the spread are fitted to the paces of real languages ([MEASURED.md](MEASURED.md) section 13). The data favoured rates inherited at splits; Panini draws them afresh, which is a design choice.
- **Metropolis-style acceptance:** the pull toward human languages accepts a change with the ratio of two densities, after Metropolis et al. (1953). Changes aren't reversible, so it is only Metropolis-*style* ([MEASURED.md](MEASURED.md) section 10).
- **Rate correlates in languages:** Bromham et al. (2015), *PNAS* 112 (population size); Greenhill et al. (2017), *PNAS* 114 (lexical and structural rates independent). Panini departs from the second: sound change and word replacement share one branch rate, which is a design choice ([MEASURED.md](MEASURED.md) section 22). Grammar follows that rate too.

### 5.3 Interface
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
- the way the rate clocks, a family's pace and inherited tendencies fit together
- the measured change pipeline (pair extraction, alignment, the change table, invented family patterns) and its tests
- the profile of real languages and the pull toward it
- the simulation loop, the interface, the IPA keyboard, the spelling flow, and the eSpeak phoneme mapping

All of it is original code in this repository, under GPL-3.0. Where it implements a published *idea*, the idea is credited above.

If you find something used without credit, or credited wrongly, please open an issue.
