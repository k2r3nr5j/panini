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

### 2.1 `conlang` (Python package, v0.1.0, by lordcheetah, MIT license)
Source: https://pypi.org/project/conlang/. The full license is in [`licenses/conlang-MIT.txt`](../licenses/conlang-MIT.txt), included as MIT requires for substantial portions.

Panini read conlang's source. **No code was copied:** Panini is JavaScript and was written independently. What was taken:

| What | Where in Panini | Taken how |
|---|---|---|
| **Formant synthesizer values:** vowel F1 by height and F2 by backness, the rounding adjustment, the F2 "locus" of each place of articulation, stop burst frequencies, aspiration (VOT) length by place, the multi-peak noise spectra for fricatives | `src/synth.js` (only the fallback voice) | **Copied nearly verbatim** from `conlang/speech/phones.py`, translated to Panini's feature names. Identical: the place loci, burst frequencies, aspiration lengths and fricative spectra. Changed: F1 by height (Panini uses 300/420/600/760 Hz on its 4-level scale), F2 of central vowels (1500 instead of 1550 Hz) and the rounding shift. This is the most substantial borrowing in the project. |
| **"Velar pinch"** (a velar's locus moves toward the neighboring vowel, factor 0.6) and **vowel-colored h** | `src/synth.js` | Idea and factor copied; reimplemented. |
| **Semantic shift pathways** | `src/data.js`, `PATHWAYS` | conlang lists 9. Panini uses **4 verbatim** (see → know, hear → know, hand → five, mouth → door), **1 adapted** (head → chief became head → king, because Panini has no "chief"), and **1 reversed** (conlang's die → sleep became sleep → die: in Panini, when the word for "die" is replaced, the word for "sleep" can take over, the euphemism direction). conlang's child → fruit, spirit → god and eye → seed were *not* used. **The other ~33 pathways are Panini's own** (section 4). |
| **Homophony boost of 2.5** | `src/engine.js`, word replacement | The number is copied. **The use differs:** conlang multiplies the chance of a *meaning shift* by it when a sound change has made a word homophonous; Panini multiplies the chance of *replacing* a word by it whenever it is homophonous. |
| **Core versus borrowable vocabulary** | `src/data.js`, fields | conlang's comments mark its society and artifact fields as the most readily borrowed. Panini took that idea; its own fields and borrowability numbers are its own approximations (section 3). |
| **Sound-change rule notation** `A > B / env` | `src/changes.js`, logs | Standard notation in sound-change appliers, conlang included. Not specific to conlang (see 5.1). |

### 2.2 eSpeak NG (GPL-3.0-or-later), via the npm package `espeak-ng` 1.0.2
Sources: https://github.com/espeak-ng/espeak-ng and https://www.npmjs.com/package/espeak-ng (an Emscripten build by Ian Armour). License: [`licenses/espeak-ng-GPL-3.0.txt`](../licenses/espeak-ng-GPL-3.0.txt). **Because Panini bundles it, Panini as a whole is GPL-3.0.**

- **Taken:** the compiled engine (`vendor/espeak-ng/espeak-ng.js` and the `.wasm`), **unmodified**. The `.wasm` is only split into two files to fit hosting limits, and rejoins byte for byte (SHA-256 checked).
- **Used for:** speaking words, and converting typed spelling into IPA (its `--ipa` output).
- **Panini's own work on top:** the conversion from Panini's sounds to eSpeak's phoneme codes (`src/speech.js`), the choice of the French voice, the cleanup of eSpeak's IPA output, and the detection of silent switches to English. The mappings were found by **probing eSpeak**: feeding it each code and reading back the IPA it reports. They come from no external table.
- **Bundled data:** eSpeak contains pronunciation dictionaries and phoneme tables written by its many contributors. Panini's spelling feature depends entirely on them.

### 2.3 Fonts (SIL Open Font License, via Google Fonts)
- **Gentium Book Plus** (SIL International) for all IPA. Requested as a subset that contains only the characters Panini uses.
- **Archivo** (Omnibus-Type) for the interface.

Neither is bundled; Google Fonts serves both.

---

## 3. Numbers taken from, or modeled on, the literature

These are **approximations**, not reproductions. None of the values below were copied from a published table.

| Panini value | Modeled on | Honest status |
|---|---|---|
| Stability of each meaning (pronouns 0.95 … cultural words 0.30) | The ordering of meanings by rate of replacement in Swadesh-list studies, especially Pagel, Atkinson & Meade (2007), *Nature* 449 | Only the *ordering idea* follows the paper. The numbers and field groupings are Panini's guesses. |
| Borrowability by field (pronouns 0.04 … cultural 0.75) | The World Loanword Database: Haspelmath & Tadmor (2009), *Loanwords in the World's Languages* | Qualitative pattern only (basic vocabulary rarely borrowed, cultural vocabulary often). The numbers are not WOLD's. |
| λ = 0.11, μ = 0.03 | Back-of-envelope from Indo-European's size (about 400 languages in about 6,000 years) | A rough calibration, not an estimate. |
| Relaxed-clock σ = 0.1, θ = 0.02 | Shaped so that rates spread a few-fold, as retention rates do | Heuristic. |
| Burst probability 0.03 | Atkinson et al. (2008), *Science* 319: about 10–33% of lexical change at splits | Panini makes bursts rare on purpose because the finding is disputed. The probability and size are not from the paper. |
| Homophone-merger penalty `exp(−8·newHomophones/N)` | Wedel, Kaplan & Jackson (2013), *Cognition* 128: mergers are less likely when a contrast distinguishes many words | The direction follows the paper. The formula and the 8 are Panini's. |

---

## 4. Panini's own compilations that may look sourced

- **The sound change catalog** (`src/changes.js`, about 50 types). The change *types* are textbook historical linguistics: lenition, palatalization, umlaut, laryngeal coloring, rhotacism, Grimm-style spirantization, the satem/centum split and so on, as in standard introductions such as Campbell's *Historical Linguistics*. The examples in the descriptions are well-known textbook cases (Latin *octo* → Italian *otto*, *petra* → Spanish *piedra*). **The catalog was compiled from general knowledge.** It was not drawn from a database such as *Index Diachronica*, and the **base weights** (how common each type is) are guesses, not counts.
- **About 33 of the semantic pathways** (sun → day, cattle/wealth → money, white → silver, path → law …) are Panini's. Several are well attested: Latin *pecus* → *pecunia*, and English *fee* from a word for cattle. Others are only plausible. None were checked against the catalog of semantic shifts (DatSemShift; Zalizniak et al.); **they should be**.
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
- **Sound-change appliers:** Mark Rosenfelder's *SCA²* (zompist.com) and **Lexurgy** (Graham Hill). Inspired applying ordered rules to a whole word list, and the rule notation. Panini differs by *drawing* rules at random instead of having the user write them.
- **alteruphono** (Tiago Tresoldi). The idea of drawing a random sound change from a catalog to simulate language evolution.
- **Index Diachronica.** Considered as a source for a frequency-weighted catalog and named in early planning, but **not used**.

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

  Panini's OU-on-log-rates process and the ρ inheritance rule are its own combination of these ideas, not a published model.
- **Rate correlates in languages:** Bromham et al. (2015), *PNAS* 112 (population size); Greenhill et al. (2017), *PNAS* 114 (lexical and structural rates independent). These motivated the default of independent clocks.

### 5.3 Projects consulted for speech input and output (not used in code)
- **dukky/ipa-speaker** (Apache-2.0): feeding IPA to Piper neural voices in the browser. Informed the planned voice audition.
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
- the OU clocks with ρ inheritance and inherited tendencies
- the simulation loop, the interface, the IPA keyboard, the spelling flow, and the eSpeak phoneme mapping

All of it is original code in this repository, under GPL-3.0. Where it implements a published *idea*, the idea is credited above.

If you find something used without credit, or credited wrongly, please open an issue.
