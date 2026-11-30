# How Panini works

This document describes every model Panini uses, the equations behind them, their default values, and how well supported each one is. File and function names point to where each piece lives in `src/`.

Panini is a **forward simulator**: it generates plausible language families from a starting vocabulary. It is not an inference tool and has not been fitted to real data. Numbers marked *heuristic* were chosen so the output behaves plausibly. They are not measurements.

---

## 1. Time and the overall loop

Time runs in steps of **one century**. A run has `C` centuries (default 30, so 3,000 years).

1. The **family tree** is generated first, with no language attached (section 6).
2. Each century, every lineage alive in that century goes through these steps in order:
   1. its rate clocks and change tendencies take one random step (section 7)
   2. it undergoes a random number of **regular sound changes** (section 3)
   3. some of its words are **replaced** (section 4)
   4. if a contact period is active, the **contact language** acts on it (section 5)
3. At the end of a century in which a lineage splits, each daughter starts as an exact copy of the parent's language.

`simulateSteps()` in `engine.js` is a generator that yields after each century, so the page can show progress without freezing.

---

## 2. Representing sounds (`phonology.js`)

Every word is a sequence of **segments**, and each segment is a bundle of features.

- **Consonants:** place (11 values, bilabial to glottal), manner (stop, affricate, fricative, lateral fricative, nasal, trill, tap, lateral, approximant), voicing, and secondary features: aspiration, labialization ʷ, palatalization ʲ, and syllabicity (r̩ l̩ m̩ n̩).
- **Vowels:** height (4 levels), backness (front, central, back), rounding, length, nasality.
- **Stress:** a flag on one syllable nucleus.

**Rendering.** After any change, segments are written back out as IPA from their features. If no single IPA letter matches a feature combination, the renderer adds diacritics, or falls back to the nearest place of articulation.

**Input.** The parser reads IPA plus some conventions:
- PIE laryngeals h₁ h₂ h₃, read as h, χ and ʁʷ. These are phonetic guesses, not settled facts.
- ḱ ǵ for palatovelars.
- An acute accent for stress, a macron for length, and a ring below for syllabic resonants.
- Affricates written with a tie bar.

**Stress rules.** A language's stress is one of: *free* (stress stays where it is marked in each word), *initial*, *penultimate* or *final*. A stress-shift change can switch the rule. With a fixed rule, stress is reassigned after every change.

**Inventory.** A language's sound inventory is not stored. It is read off the current lexicon, so a sound exists only while some word contains it.

---

## 3. Regular sound change (`changes.js`, `soundChangeStep` in `engine.js`)

### 3.1 The catalog

The catalog has about 50 **change types** drawn from changes that recur across recorded language histories, grouped into families:

| Family | Examples |
|---|---|
| lenition | intervocalic voicing, spirantization, deaspiration, s > h, h-loss, rhotacism, degemination, deaffrication |
| erosion | loss of final consonants or vowels, final devoicing, vowel reduction, syncope, cluster reduction |
| laryngeal | coloring by uvular and pharyngeal consonants, guttural loss with compensatory lengthening, vocalization between consonants |
| palatalization | velars before front vowels, the satem/centum split, coronals before i and j |
| labiovelar | kʷ > k or kʷ > p |
| fortition | w > v/b/gʷ, initial j > d͡ʒ |
| place | θ > f/t/s, r > ʁ/ɾ/ɹ, uvulars > velars |
| assimilation | nasal place assimilation, stop clusters becoming geminates |
| epenthesis | prothesis before sC, splitting final clusters |
| vocalization | syllabic resonants developing a full vowel |
| vowel | monophthongization, mergers, length loss, umlaut, u-fronting, unrounding, nasalization, breaking, open-syllable lengthening, lowering, final raising, hiatus resolution |
| chain shift | a long-vowel chain shift, modeled on the English Great Vowel Shift |
| prosody | stress shift |

Each entry **builds a concrete rule from the language's current state**, or declines if nothing fits. The rule's output can also be drawn at random: "velar palatalization" picks ʧ or ʦ as its result, and "syllabic resonants" picks which vowel develops and on which side. Each built rule gets notation in sound-change-applier style (`p t k > b d g / V_V`).

### 3.2 Regularity

A chosen rule is applied to **every word in the language at once**, as the Neogrammarians held. Two exceptions:

- **Irregularity (lexical diffusion).** Each word that would change escapes the rule with probability `irregularity × e^(x_irr)`, capped at 0.3 (default base 0.03). The words that escaped are logged.
- **A word never loses its last vowel.** A change that would leave a word with no vowel or syllabic consonant isn't applied to that word.

### 3.3 How many changes per century

The number of changes a lineage undergoes in a century is drawn from a Poisson distribution with mean `soundRate × e^(x_sound)`, where `x_sound` is the lineage's sound clock (section 7). The default `soundRate` is 1.5 per century. *Heuristic:* Latin to Spanish involved very roughly 50–100 notable changes over about 1,500 years, depending on how changes are counted.

### 3.4 Which change: prior draw, then acceptance

For each change to draw:

1. Every catalog entry gets a **prior weight**:

   `w = base weight × e^(tendency of its family) × length factor × recency factor`

   - **Base weight:** a rough guess at how common the change type is across languages (*heuristic*).
   - **Tendency:** the lineage's inherited lean toward that family of changes (section 7.3).
   - **Length factor:** short words resist further loss.
     - erosion changes: `clamp((avgLen − 2.6) / 2.4, 0.04, 1.6)`
     - epenthesis changes: `clamp(4.5 / avgLen, 0.3, 3)`
     - here `avgLen` is the average number of segments per word.
   - **Recency factor:** ×0.1 if the same change type fired in the previous century, ×0.35 if within the last 5.
   - A stress shift is skipped half the time when stress is free.
2. One candidate is drawn by weight. Its rule is built and **previewed** on the whole lexicon. That gives `affected`, the number of words it would change, and `newHomophones`, the number of new merged pairs.
3. The candidate is **accepted** with probability

   `exp(−8 · newHomophones / N) × min(1, 0.25 + affected / (0.15 N))`

   where N is the number of words. The first factor makes mergers that would wreck many distinctions unlikely. The idea is functional load: Wedel et al. (2013) found that mergers are less likely when the contrast distinguishes many words. The second factor makes changes that would barely touch anything less likely to be noticed.
4. A rejected or empty candidate is removed and another is drawn, up to 25 tries.

This is rejection sampling. It costs a few previews per change instead of one preview per catalog entry, which is what keeps large trees fast.

---

## 4. Word replacement (`lexicalStep` in `engine.js`, `data.js`)

### 4.1 Meanings, stability and borrowability

About 150 meanings are grouped into fields. Each has a **stability** `s` between 0 and 1 and a **borrowability** `b`. These are rough approximations of the stability ordering in Swadesh-list studies (Pagel et al. 2007) and of World Loanword Database borrowability by field (Haspelmath & Tadmor 2009). They are *approximations*, not the published numbers.

| Field | Stability | Borrowability |
|---|---|---|
| pronouns, function words | 0.95 | 0.04 |
| numbers | 0.90 | 0.10 |
| body | 0.80 | 0.08 |
| people, kin | 0.75 | 0.12 |
| nature | 0.75 | 0.10 |
| animals | 0.70 | 0.18 |
| actions | 0.72 | 0.08 |
| qualities | 0.65 | 0.12 |
| farming, household | 0.50 | 0.35 |
| society, belief | 0.45 | 0.40 |
| trade, technology, institutions | 0.30 | 0.75 |

Some individual meanings override their field's value.

### 4.2 Replacement probability

Per word, per century:

`p = lexRate × e^(x_lex) × (1.7 − 1.6 s)`

- `lexRate` defaults to 0.01.
- `p` is ×2.5 if the word has become identical to another word. The boost value comes from `conlang`. The idea is that homophony creates pressure to replace one of the words.
- During contact, `I × b × 0.22` is added (×0.35 during language shift), where `I` is the contact intensity.
- A word replaced in the last 3 centuries is not replaced again.

### 4.3 Where the new word comes from

One source is chosen by weight:

| Source | Weight | What happens |
|---|---|---|
| Borrowing | `I × b × 8` (×0.35 during language shift) | the contact language's word, adapted (section 5) |
| Meaning shift | 1.2, if a pathway exists | another word extends to this meaning, along about 40 attested pathways (see → know, head → king, sleep → die …) |
| Compound | 0.7, if a recipe exists | two existing words joined (eye + water → tear, big + man → king …) |
| Derivation | 1.1, for nouns and qualities | the old word plus the language's diminutive suffix, like Latin *auris* → *auricula*, which became French *oreille* |
| New coinage | 0.2 | a new word fitting the language's word shapes |

The diminutive suffix is made once per language, from common consonants and vowels in its inventory. A shift or a re-borrowing that would leave the word unchanged is skipped.

### 4.4 Your own meanings

A meaning that isn't on Panini's list (one you invent, added under "Add a word of your own" or in a pasted list) takes the stability and borrowability of the field you pick for it. A pasted list doesn't ask, so unknown meanings default to "farming and household" (stability 0.5, borrowability 0.35). Panini has no meaning-shift pathways or compound recipes for invented meanings, so they are replaced only by derivation or a new coinage.

### 4.5 New meanings

Meanings missing from a language, mostly cultural vocabulary, can arrive:

- **with contact:** probability `I × b × 0.6` per century (×0.6 during language shift)
- **at home:** probability 0.006 per century, and only as a compound

---

## 5. Contact (`adaptLoan`, `lexicalStep`, `substrateStep` in `engine.js`)

A single outside **contact language** can be active during user-defined periods. While a period is active, it acts on every living lineage, with effective intensity `I = min(1, intensity × e^(x_borrow))`. By default the contact language changes on its own, at the average rates.

**Borrowing, from a prestige language.**
- **Adapting loans:** each sound the borrowing language lacks is replaced by its nearest sound by feature distance, unless it's kept as a foreign sound. That happens with probability `I² × 0.6`, so intense contact brings in new sounds, as French ʒ entered English.
- **Fitting the word shape:**
  - a vowel is added after a final consonant if fewer than 5% of the language's words end in one
  - a vowel is inserted into clusters if the language has none
  - the borrowing language's stress rule is applied

**Language shift, or substrate.** Each century, with probability `I × 0.55`, one structural effect fires:

| Effect | Weight |
|---|---|
| Merger: a sound the contact language lacks (and used at least twice) becomes its nearest sound in the contact language, if that sound is close enough | 3 |
| The contact language's fixed stress rule is adopted | 1 |
| Vowel length is lost, if the contact language has none | 1 |

Loans are rarer during shift.

*Honest note:* the distinction between borrowing and shift follows Thomason & Kaufman (1988), but the probabilities are heuristic.

---

## 6. The family tree (`generateTree` in `engine.js`)

### 6.1 Birth–death process

Each century except the last, every living lineage:

1. **goes extinct** with probability `1 − e^(−μ)`, otherwise
2. **splits** into `k + 1` daughters, where `k ~ Poisson(λ)`. Usually k = 1, a two-way split; k ≥ 2 gives rare multi-way splits.

The defaults are λ = 0.11 and μ = 0.03 per lineage per century, a net diversification of about 0.08. *Calibration:* Indo-European has about 400 languages after roughly 6,000 years, and ln(400)/60 ≈ 0.10. Real diversification is much less even than a constant rate implies (section 9).

### 6.2 Conditioning and the number of languages

The tree is generated before any language, so redrawing it is cheap. Every mode conditions on **survival**: a tree in which every lineage died out is always rejected and redrawn with a seed derived from the original. Results are therefore samples of families *that survived*, the standard conditioning in phylogenetic birth–death models. The number of languages at the end has three modes:

- **About N (default N = 10).** You choose the *expected* number of surviving languages, and Panini sets λ to produce it.
  - **The theory.** For a constant-rate birth–death process starting from one lineage and conditioned on survival, the count at time T is geometric with mean `e^{(λ−μ)T} / P(survive)`, where `P(survive) = (λ−μ) / (λ − μ e^{−(λ−μ)T})` (Kendall 1948).
  - **Calibrated by simulation.** Panini works in whole centuries (deaths are checked before splits, and nothing happens in the last century), so the formula overestimates its mean: 14.8 against 11.9 simulated at λ = 0.11, μ = 0.03, T = 30. Panini therefore **calibrates λ by bisection on simulated trees** (1,000 fixed-seed trees per step, cached for each combination of N, μ and T). Checks with 2,000 trees gave means of 4.8, 9.5 and 18.9 for N = 5, 10 and 20.
  - **Spread, natural (default).** The count varies as the birth–death process naturally makes it vary, which is roughly geometric. The spread is wide: for N = 10 the median is about 7, the 10th percentile 1 or 2, and the 90th percentile about 20. The λ setting is ignored in this mode.
  - **Spread, tighter.** A slider (0.15–1) sets how tightly the count clusters. Panini draws a target `1 + NegativeBinomial(mean N − 1, shape k = 1/spread²)` (a gamma–Poisson mixture: k = 1 is the geometric, natural case, and larger k is tighter), then redraws trees with the calibrated λ until exactly that many languages survive. With spread 0.3 and N = 10, 80% of runs end with between 6 and 16 languages.
- **Exactly N.** Trees are redrawn until exactly N lineages are alive at the end, up to 20,000 attempts. A tree that clearly overshoots (more than 4N + 8 alive) is abandoned early. If no attempt hits N, the closest one is used and the page says so.
- **At most N.** Splits that would push the number alive above N are suppressed. That turns the process into a **diversity-dependent** one, roughly languages competing for speakers and territory. It is a modeling choice, not neutral conditioning.

### 6.3 Bursts after a split

Each daughter gets a **burst** with probability `burstProb` (default 0.03). In its first century it undergoes `Poisson(3)` extra sound changes, and its word-replacement rate is ×4. This follows the punctuational-change hypothesis (Atkinson et al. 2008). That result has been questioned as possibly an artifact of how trees are reconstructed, so bursts are rare by default.

---

## 7. Rate clocks and tendencies

### 7.1 Clocks along a branch: Ornstein–Uhlenbeck in log space

Each lineage has four log-rate multipliers:

| Clock | What it scales |
|---|---|
| `x_sound` | sound changes per century |
| `x_lex` | word replacement |
| `x_irr` | irregularity |
| `x_borrow` | receptiveness to contact |

The effective rate is `base × e^x`, so rates are **log-normal**.

Each century, each clock takes one step:

`x(t+1) = x(t) + θ (0 − x(t)) + σ Z`, where `Z ~ N(0, 1)`

This is a discretized **Ornstein–Uhlenbeck** process: Brownian motion with a pull of strength θ back toward the long-term average (x = 0, a multiplier of 1).

- Defaults: σ = 0.1 and θ = 0.02 per century.
- With θ > 0 the clock settles into a stationary normal distribution with standard deviation `σ / √(2θ)`. With the defaults that's 0.5, so 95% of lineages run between about ×0.37 and ×2.7 of the average.
- With **θ = 0** this is pure Brownian motion, and the spread keeps growing without limit (variance `σ² t`).
- **Fixed rates** turn all clocks off (x = 0 everywhere).

**Why a pull at all?** Rates of language change have no known hard bounds, but observed rates fall in a fairly narrow range. Lexical retention rates in Indo-European vary by a few-fold, not by orders of magnitude, after millennia. Pure Brownian motion would predict a spread that keeps growing. A weak pull keeps the spread bounded without picking arbitrary hard limits; reflecting barriers would need them (section 9). The pull is a **regularizer, not an established fact**.

### 7.2 Clocks at a split: the inheritance parameter ρ

At a split, each daughter's clock starts at

`x_daughter = ρ · x_parent + √(1 − ρ²) · ε`, where `ε ~ N(0, s)`

`s` is the stationary standard deviation `σ/√(2θ)`, or `splitSpread` (default 0.5) when θ = 0. The root's clocks are also drawn from `N(0, s)`.

- **ρ = 0 (default): an uncorrelated clock.** Each daughter draws fresh rates, independent of its parent's. This matches the uncorrelated relaxed clocks used in most Bayesian language phylogenies (Drummond et al. 2006).
- **ρ = 1: an autocorrelated clock.** Daughters start at their parent's current rates, so close relatives have similar rates (Thorne et al. 1998).
- **Values in between** give a parent–daughter correlation of exactly ρ. The √(1 − ρ²) factor keeps the spread of rates the same across generations. A simulation check measured correlations of 0.01, 0.53 and 1.00 for ρ = 0, 0.5 and 1, with a spread of about 0.5 throughout.

Either way, rates **keep drifting along each branch** (7.1). This differs from the standard uncorrelated model, which holds one rate per branch. That would be unrealistic here, because a branch can last 2,000 years.

### 7.3 Change tendencies

Each lineage also has a log weight for each **family of changes** (lenition, palatalization …). These follow the same OU step with σ = 0.15 and θ, start at 0 at the root, and are **inherited unchanged** at splits. Related languages therefore lean toward the same kinds of change, which models Sapir's "drift", the parallel developments of related languages after they separate.

---

## 8. Pronunciation and spelling input (`speech.js`, `synth.js`)

**Speaking.** Words are spoken by **eSpeak NG** (GPL-3.0), compiled to WebAssembly.
- eSpeak can't read IPA, so `toEspeak()` converts Panini's sounds into eSpeak's codes for its **French voice**.
- Every code was probed. French accepts all of them except ɜ ɑ ʊ, which are sent as ə a u. It keeps final consonants voiced, and it trills r anywhere in a word.
- The German voice was rejected. It devoices final consonants, and it silently drops the rest of a word at the first code it doesn't know.
- Labialization, palatalization and aspiration are sent as a following w, j and h.
- A readback check of 12,219 distinct simulated words found no lost sounds.
- If eSpeak can't load (for example when the page is opened from disk), a small formant synthesizer in `synth.js` is used instead. It sounds rough.

**Spelling to IPA.** eSpeak reads ordinary spelling in about 15 languages and prints what it would say as IPA, which Panini cleans up:
- separators and language-switch markers are dropped
- affricates are marked with a tie bar
- r-colored vowels become vowel + ɹ

When eSpeak silently switches to English because the text isn't in the selected language's script, the page warns you.

---

## 9. Limits and open questions

- **Constant λ and μ.** Real diversification comes in pulses tied to geography and expansions, as in Bantu and Austronesian. Languages die out through speakers switching to another language, not at random. A planned map simulator could drive splits and contact instead.
- **Instant splits.** Real languages separate gradually through dialect continua and keep influencing each other afterwards (the wave model). Panini's families are perfectly tree-like, which real families never are.
- **Discrete sound changes.** Real sound change spreads gradually through communities. Panini treats it as discrete, instant, mostly regular events, and the count of "changes per century" depends on how changes are individuated.
- **No grammar.** Panini models citation forms only: no paradigms, no morphology, no analogy.
- **Bias toward Indo-European.** Change types and weights lean toward the well-documented Indo-European family.
- **Uncalibrated numbers.** Parameters are heuristic. Use Panini for intuition and generating examples, not for inferring anything about real languages.

---

## References

- Atkinson, Q. D., Meade, A., Venditti, C., Greenhill, S. J., & Pagel, M. (2008). Languages evolve in punctuational bursts. *Science* 319, 588.
- Bouckaert, R., et al. (2012). Mapping the origins and expansion of the Indo-European language family. *Science* 337, 957–960.
- Bromham, L., Hua, X., Fitzpatrick, T. G., & Greenhill, S. J. (2015). Rate of language evolution is affected by population size. *PNAS* 112, 2097–2102.
- Drummond, A. J., Ho, S. Y. W., Phillips, M. J., & Rambaut, A. (2006). Relaxed phylogenetics and dating with confidence. *PLoS Biology* 4, e88.
- Greenhill, S. J., et al. (2017). Evolutionary dynamics of language systems. *PNAS* 114, E8822–E8829.
- Haspelmath, M., & Tadmor, U. (eds.) (2009). *Loanwords in the World's Languages*. De Gruyter.
- Lepage, T., Bryant, D., Philippe, H., & Lartillot, N. (2007). A general comparison of relaxed molecular clock models. *Molecular Biology and Evolution* 24, 2669–2680.
- Pagel, M., Atkinson, Q. D., & Meade, A. (2007). Frequency of word-use predicts rates of lexical evolution throughout Indo-European history. *Nature* 449, 717–720.
- Thomason, S. G., & Kaufman, T. (1988). *Language Contact, Creolization, and Genetic Linguistics*. University of California Press.
- Thorne, J. L., Kishino, H., & Painter, I. S. (1998). Estimating the rate of evolution of the rate of molecular evolution. *Molecular Biology and Evolution* 15, 1647–1657.
- Wedel, A., Kaplan, A., & Jackson, S. (2013). High functional load inhibits phonological contrast loss. *Cognition* 128, 179–186.
- `conlang` (MIT), https://pypi.org/project/conlang/: semantic pathways, the homophony boost, and the synthesizer's formant values.
