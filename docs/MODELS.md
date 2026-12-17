# How Panini works

This document describes every model Panini uses, the equations behind them, their default values, and how well supported each one is. File and function names point to where each piece lives in `src/`.

Panini is a **forward simulator**: it generates plausible language families from a starting vocabulary. It is not an inference tool. Sound change is measured from real ancestor–descendant word pairs, and its pace and the pull toward human languages are fitted ([MEASURED.md](MEASURED.md)); most of the rest is not fitted to data. Numbers marked *heuristic* were chosen so the output behaves plausibly. They are not measurements.

---

## 1. Time and the overall loop

Time runs in steps of **one century**. A run has `C` centuries (default 10, so 1,000 years).

1. The **family tree** is generated first, with no language attached (section 6).
2. Each century, every lineage alive in that century goes through these steps in order:
   1. its rate clocks and change tendencies take one random step (section 7)
   2. it undergoes **regular sound changes**, drawn from the measured table plus a share of hand-written ones, each checked against the profile of real languages (section 3; MEASURED.md sections 5 and 10)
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
- **Not represented:** tone, airstream mechanisms (ejectives, implosives, clicks), phonation types (breathy, creaky voice), pharyngealization and velarization. This is a simplification of the feature system, not a claim that they don't matter: starting languages lose them on import (section 9), the measured pairs are read without them, and changes involving them, such as tonogenesis, can't happen. Adding them is on the roadmap.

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

**Since 2026-11-30 most sound changes are drawn from a table measured from real ancestor–descendant word pairs; [MEASURED.md](MEASURED.md) describes it completely.** A language with no measured family gets an invented family pattern drawn around the table (MEASURED.md section 12). The catalog below now supplies only the 19 types the table can't express (MEASURED.md section 5), or everything when "Hand-written changes only" is chosen.

With the table on (the default), three things below work differently:
- **How many hand-written changes** (section 3.3): their number per century is Poisson with mean `expected table firings × 0.072 / 0.928`, keeping their 7.2% share of Index Diachronica's classified changes, instead of `soundRate`.
- **Which ones** (section 3.4): only the 19 leftover types are in the pool. They still pass the homophone, size and PHOIBLE checks below, and then the pull toward real languages (MEASURED.md section 10), which table changes also pass.
- **Tendencies** (section 7.3) weight only these hand-written changes. Table changes share a family's leanings through its table or invented pattern.

### 3.1 The catalog

The catalog has about 70 **change types** drawn from changes that recur across recorded language histories, grouped into families:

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
| merger | a rarer consonant merges with its nearest neighbour (l/r, Proto-Austronesian \*C/\*t, Dravidian ḻ) |
| vowel (added from the data) | general raising of mid vowels, e o > ɛ ɔ lowering, a > ɑ backing |
| lenition, fortition, erosion (added from the data) | loss of consonants between vowels, initial voiced fricatives > stops, devoicing before voiceless consonants |
| metathesis | consonant clusters swap (sk > ks); a liquid or retroflex moves into the first onset, CVL- > CLV- (Telugu–Kui) |
| shift | one sound moves one feature step, usually everywhere (Hungarian s > ʃ, French u > y, Latin w > v) |

Added 2026-11-30, for patterns common outside Indo-European:
- in existing families: a final vowel added to consonant-final words (Telugu, Kannada -u; Malagasy -a), height harmony (i u > e o before a), initial p > f > h (Kannada, Japanese), Polynesian k > ʔ and then t > k, retroflexion of r + coronal (Indo-Aryan, Swedish), prenasalized stops ᵐb ⁿd ᵑg (Oceanic, Bantu)
- prenasalization is a new consonant feature, rendered with a superscript nasal and spoken as a nasal + stop

Added later on 2026-11-30, so whole sounds can be replaced and not only reshaped in some contexts:
- **sound shift.** A sound already in the language (picked with weight √count, so common sounds are eligible) moves one feature step: voicing, stop ↔ affricate ↔ fricative, trill ↔ tap ↔ approximant, a neighbouring place (alveolar ↔ postalveolar ↔ retroflex, velar ↔ uvular …), loss of aspiration, palatalization or labialization; for vowels, one step of height or backness, rounding, or loss of nasality or length. A result the language lacks is four times as likely as one it has (a merger). The shift applies everywhere 60% of the time, otherwise at the start or end of a word, between vowels or before a consonant. This is the largest group of Index Diachronica rules the catalog had lacked (section 3.4).
- **marginal merger**: see section 3.5.
Each entry **builds a concrete rule from the language's current state**, or declines if nothing fits. The rule's output can also be drawn at random: "velar palatalization" picks ʧ or ʦ as its result, and "syllabic resonants" picks which vowel develops and on which side. Each built rule gets notation in sound-change-applier style (`p t k > b d g / V_V`).

### 3.2 Regularity

A chosen rule is applied to **every word in the language at once**, as the Neogrammarians held. Two exceptions:

- **Irregularity (lexical diffusion).** Each word that would change escapes the rule with probability `irregularity × e^(x_irr)`, capped at 0.3 (default base 0.03). The words that escaped are logged.
- **A word never loses its last vowel.** A change that would leave a word with no vowel or syllabic consonant isn't applied to that word.

### 3.3 How many changes per century

With the table off, the number of changes a lineage undergoes in a century is drawn from a Poisson distribution with mean `soundRate × e^(x_sound)`, where `x_sound` is the lineage's sound clock (section 7). The default `soundRate` is 1.5 per century. *Heuristic:* Latin to Spanish involved very roughly 50–100 notable changes over about 1,500 years, depending on how changes are counted.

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

**Sound change profiles** (`drawProfile` in `engine.js`, `src/changedata.js`). The base weight above can come from data instead of Panini's guesses.
- **The data.** `tools/import-diachronica.js` reads *Index Diachronica* (v10.2: about 8,750 attested sound changes in 402 language histories) and sorts each change into Panini's change types automatically. It decodes the input and output sounds, reads their features, and compares them, using the environment to tell close types apart. 85% of rules get a type, and 87% of those are types the catalog has. Rules that move one sound one feature step and fit no narrower type (the classifier's "other consonant change", voicing, fronting, depalatalization, affrication; 1,028 rules) count as *sound shift*, the largest type. This is coarse: for example, any change in vowel height counts as raising or lowering.
- **A profile** is the share of each change type, either across all families or within one family (31 families with at least 50 classified changes). Counts are smoothed toward the all-family shares, and those toward Panini's own weights (pseudo-counts 40 and 30), so a type a family never shows keeps a small chance.
- **Each run** draws its own shares from a Dirichlet distribution centred on the profile. Its concentration is "How closely runs follow the sound profile" (default 300). High keeps every run near the profile; low lets runs differ a lot.
- **"Auto"** uses, in order: the starting language's own history in Index Diachronica (matched by name), the histories of its branch (a hand-made list: Germanic → Common Germanic, West Germanic, Proto-Norse, Gothic …), and its family. A language needs at least 20 classified changes to get its own profile. It is smoothed toward its family's shares (pseudo-count 25). Then Auto falls back to the family (Tamil → Elamo-Dravidian, Turkish → Altaic as Index Diachronica groups it), and "All languages" otherwise. "Panini's original weights" is the old behaviour.
- **What tends to follow what.** From the same histories, Panini counts how often type B comes within three rules after type A, relative to B's overall share. With a data profile, a change that fired in the last three centuries multiplies the weight of each follower by the square root of that ratio, capped between 0.6 and 2.

This is rejection sampling. It costs a few previews per change instead of one preview per catalog entry, which is what keeps large trees fast.

### 3.5 Leftovers merge away (`regularize` in `engine.js`)

Irregular exceptions (section 3.2), conditioned changes and loans leave sounds that survive in only a handful of words. Without a clean-up they pile up: simulated Latin descendants had about 23 sounds under 0.5% of all segments after 2,000 years, where real Spanish has 5, and their inventories grew from 37 to about 50 sounds.

- A sound is **marginal** when it makes up less than 0.5% of all segments in the lexicon.
- Each century, each marginal sound merges with probability `regularize` (default 0.1) into its nearest common neighbour (feature distance, among sounds at least four times as common). This is a *structural* change: it isn't part of the profiles, isn't drawn from the budget of section 3.3, and has no exceptions.
- The rate was set against real ancestor–descendant pairs (below).

**Measured against real pairs** (`tools/inventory-drift.js`). For eight documented pairs (Latin > five Romance languages, Old English > English, Old Norse > four Scandinavian languages, Old High German > German, Ancient > Modern Greek, Old Church Slavonic > Russian and Bulgarian, Old Irish > Irish, Vedic Sanskrit > Hindi and Bengali), the tool compares ancestor and descendant on the meanings both lists have, then simulates from the same ancestor for the same span, averaged over the pairs:

| | ancestor's sounds kept | descendant's sounds that are new | inventory size | sound-frequency overlap |
|---|---|---|---|---|
| real | 0.65 | 0.34 | 38.5 | 0.58 |
| before (no sound shift, no clean-up) | 0.76 | 0.29 | 43.6 | 0.56 |
| now, Panini's weights | 0.65 | 0.30 | 37.3 | 0.55 |
| now, all-languages profile | 0.66 | 0.26 | 36.1 | 0.55 |

Measured with the PHOIBLE pull of section 3.6 at its default; the pull changes these numbers little (with it off: kept 0.65, size 36.9).

How alike the languages *sound* (the overlap of their sound frequencies) already matched before; what didn't was the inventory, which kept the ancestor's sounds as rare leftovers and grew. The real rows mix transcription sources (IE-CoR for the old languages, NorthEuraLex for the modern ones), so part of their drift is notation, and they are a rough target. Simulated descendants still gain somewhat fewer new sounds than real ones.

### 3.6 A pull away from rare sounds (`previewRule` in `engine.js`, `src/typology.js`)

Over long runs inventories drift toward systems the world's languages rarely have. After 5,000 years from five starting languages, the mean PHOIBLE share of an inventory's sounds fell to 0.39, and nasal vowels such as ə̃ and ɑ̃ were the commonest rare sounds.

- **The data.** `tools/import-phoible.js` reads PHOIBLE 2.0 (2,176 languages, one inventory each) and records, for each sound Panini can represent, the share of languages that have it: i 99%, m 96%, k 93%, t͡ʃ 39%, ə̃ 2.6%. Tones, ejectives, implosives, clicks and diphthongs are skipped, since Panini has no features for them (section 2).
- **The pull.** When a rule is previewed, Panini works out which sounds it brings into the inventory and which it removes completely. Each sound's *rarity* is `min(0, ln(share / 0.03))`: zero for a sound at least 3% of languages have, negative below. The rule's score is the rarity of what it adds minus the rarity of what it removes, and its acceptance (section 3.4) is multiplied by `min(1, e^(0.5 · score))`. So a change that brings in a sound 1% of languages have is accepted about 58% as often; one that removes such a sound is unaffected.
- `sound-shift` also weights its possible results by their share, and `marginal-merger` prefers common targets.
- **Why a reference point.** Scoring by plain log-odds penalized every sound under 50%, which is most sounds. Inventories shrank to about 29 sounds and almost stopped gaining new ones. With the reference point only genuinely rare sounds pay.
- **Setting the strength.** On the real pairs of section 3.5, the pull at 0.5 is about neutral (typicality 0.43, real 0.44). The real descendants actually have *more* rare sounds (5.4 per language) than the simulated ones (3.8; 4.4 with the pull off), partly from transcription. Over 5,000 years it keeps typicality at 0.41 instead of 0.39, and halves rare nasal vowels. A stronger pull (0.7) would cut rare sounds further than the real pairs support. This is a *regularizer*, not a measured force.

---

## 4. Word replacement (`lexicalStep` in `engine.js`, `data.js`)

### 4.1 Meanings, stability and borrowability

There are about 1,030 meanings:
- **The hand-made core list** of about 150. Word-by-word input walks through these.
- **About 885 more** from the NorthEuraLex concept list (section 9).

Every meaning belongs to a **field**, and each field has a **stability** `s` between 0 and 1 and a **borrowability** `b`. These are rough approximations of the stability ordering in Swadesh-list studies (Pagel et al. 2007) and of World Loanword Database borrowability by field (Haspelmath & Tadmor 2009). They are *approximations*, not the published numbers.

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

The table shows the original eleven fields; section 9 adds four more (mind, abstract, time, function). Some individual meanings override their field's stability (never its borrowability).

### 4.2 Replacement probability

Per word, per century:

`p = lexRate × e^(x_lex) × s_m / 1.075`

- `s_m` is the meaning's own measured rate (`src/ratedata.js`): fitted on IE-CoR for 167 meanings, predicted for the others from CLICS sister languages, the field and WOLD (MEASURED.md section 17). Median 2.9% per century. `lexRate` is a multiplier, 1 by default. The stabilities above no longer set the rate.
- `p` is ×1.75 if the word is identical to another word, by accident or because one was stretched. Measured: ×1.75 for accidental homophones (95% 0.48–5.63; MEASURED.md section 14), ×1.55 for stretched ones (0.90–2.75). The division by 1.075 offsets this for the average word.
- During contact, `I × b × 0.22` is added (×0.35 during language shift), where `I` is the contact intensity.
- A word replaced in the last 3 centuries is not replaced again.

### 4.3 Where the new word comes from

First, a loan: from the contact language with weight `I × b × 8` (×0.35 during language shift) against 2, or from a language spoken at the same time, with the meaning's borrowed share in WOLD, if that language's word is clearly different. Otherwise one of these, by weight:

| Source | Weight | What happens |
|---|---|---|
| Stretched | 33 on average; varies by family | the word for a linked meaning takes over (CLICS 4, 3+ families and more than chance would give). With probability 0.4 the old meaning gets a new word at once. |
| Built | 28 on average; varies by family | a linked word plus a word-making suffix |
| Related word | 32 | an existing word outside Panini's list takes over. It is made as a word built on one with a linked meaning, so it has a history. |
| Compound | 4 | two linked words joined, the head on the side where the language puts a possessed noun (*tree skin* or *skin tree* "bark") |
| New | 2 | an invented word, the only kind not made from other words |
| Diminutive | 1 | the old word plus the diminutive, like Latin *auris* → *auricula* (body, animal, nature, kin and material words) |

Suffixes are made the first time a language needs one and kept in the lexicon ("~DIM", "~N1", "~V1" …), so sound change wears them down. With probability 0.003 per century a new diminutive replaces the old, as Latin -ulus gave way to -ittus (*heuristic*). A word already covering two meanings is not stretched to a third. A way with no source in the language falls back on a word built on a linked one, then on a related word (two links away, or chosen by hand where CLICS has nothing: `tools/near-words.txt`, *heuristic*), then on the old word with a suffix. Sources and evidence: MEASURED.md sections 17 and 20.

### 4.4 Your own meanings

A meaning that isn't on Panini's list (one you invent, added under "Add a word of your own" or in a pasted list) takes the stability and borrowability of the field you pick for it. A pasted list doesn't ask, so unknown meanings default to "farming and household" (stability 0.5, borrowability 0.35). Its replacement rate is the average of that field. Panini has no links for invented meanings, so they are replaced by the old word with a suffix, or by a new one.

### 4.5 New meanings

Meanings missing from a language, mostly cultural vocabulary, can arrive:

- **with contact:** probability `I × b × 0.6` per century (×0.6 during language shift)
- **at home:** probability 0.006 per century, and only as a compound (never for a thing of a later era)

### 4.6 Eras and prehistory (`arrivalStep`, `prehistorySteps`)

An **invented** language doesn't start with words for iron. Panini first grows four unrelated forager languages (about 700 words each), side by side, into families over 25 centuries, aiming for about 10 languages in all. The eras up to the one you choose arrive on the way, evenly spaced, and bring their words: borrowed from a neighbour, stretched from an old word, or built (MEASURED.md section 16). One language alive at the end, picked at random, starts the main tree with its words, grammar and rates.

- The **…** at the root opens the prehistory. Any language and century in it can be viewed like the rest; **Regenerate** starts a new family from the one on view.
- Real languages, and words you type yourself, are taken as they are and have no prehistory.
- The spacing is for the story, not a chronology: real farming came thousands of years before metal.

---

## 5. Contact (`adaptLoan`, `lexicalStep`, `substrateStep` in `engine.js`)

A single outside **contact language** can be active during user-defined periods. While a period is active, it acts on every living lineage, with effective intensity `I = min(1, intensity × e^(x_borrow))`. By default the contact language changes on its own, at the average rates, with the hand-written catalog only (not the measured table).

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

The defaults are λ = 0.17 and μ = 0.03 per lineage per century, the same for every family. λ is fitted to 10 groups descended from one language, from Romance to Goidelic (MEASURED.md section 19); μ is *chosen*. Real diversification is much less even than a constant rate implies (section 11).

**One constant rate** (the owner's choice, 2026-12-14). λ is the same for every family, branch and century. Real families split in bursts, but language counts can't separate a changing rate from lost branches, so Panini doesn't assume one. Two cases set λ from something else, also constant within a run: *Exactly* and *About* choose it to reach the number of languages asked for, and the prehistory chooses it to reach about 10 languages from 4.

### 6.2 Conditioning and the number of languages

The tree is generated before any language, so redrawing it is cheap. Every mode conditions on **survival**: a tree in which every lineage died out is always rejected and redrawn with a seed derived from the original. Results are therefore samples of families *that survived*, the standard conditioning in phylogenetic birth–death models. The number of languages at the end has four modes:

- **About N.** You choose the *expected* number of surviving languages, and Panini sets λ to produce it.
  - **The theory.** For a constant-rate birth–death process starting from one lineage and conditioned on survival, the count at time T is geometric with mean `e^{(λ−μ)T} / P(survive)`, where `P(survive) = (λ−μ) / (λ − μ e^{−(λ−μ)T})` (Kendall 1948).
  - **Calibrated by simulation.** Panini works in whole centuries (deaths are checked before splits, and nothing happens in the last century), so the formula overestimates its mean: 14.8 against 11.9 simulated at λ = 0.11, μ = 0.03, T = 30. Panini therefore **calibrates λ by bisection on simulated trees** (1,000 fixed-seed trees per step, cached for each combination of N, μ and T). Checks with 2,000 trees gave means of 4.8, 9.5 and 18.9 for N = 5, 10 and 20.
  - **Spread, natural (default).** The count varies as the birth–death process naturally makes it vary, which is roughly geometric. The spread is wide: for N = 10 the median is about 7, the 10th percentile 1 or 2, and the 90th percentile about 20. The λ setting is ignored in this mode.
  - **Spread, tighter.** A slider (0.15–1) sets how tightly the count clusters. Panini draws a target `1 + NegativeBinomial(mean N − 1, shape k = 1/spread²)` (a gamma–Poisson mixture: k = 1 is the geometric, natural case, and larger k is tighter), then redraws trees with the calibrated λ until exactly that many languages survive. With spread 0.3 and N = 10, 80% of runs end with between 6 and 16 languages.
- **Exactly N (N = 10 when chosen).** Trees are redrawn until exactly N lineages are alive at the end, up to 20,000 attempts. A tree that clearly overshoots (more than 4N + 8 alive) is abandoned early. If no attempt hits N, the closest one is used and the page says so.
- **At most N.** Splits that would push the number alive above N are suppressed. That turns the process into a **diversity-dependent** one, roughly languages competing for speakers and territory. It is a modeling choice, not neutral conditioning.
- **Any number (the default).** Plain birth–death with the λ and μ set in More settings. The first tree that survives is used, whatever its size. Only a tree with more than 40 living languages is redrawn, to keep runs fast.

### 6.3 Keep evolving (`continueSteps` in `engine.js`)

A finished run can be extended, either for every living language or for one living tip.
- **The extension tree** is a plain birth–death process with the run's λ (the calibrated one, in About mode) and μ. It is redrawn until at least one growing lineage survives and no more than 40 are alive.
- **Each lineage continues from exactly where it stopped:** its language, rate clocks, change tendencies and random stream.
- **Branches left out** keep their last state.
- **The contact language** keeps changing only when the whole tree continues.

### 6.4 Bursts after a split

Each daughter gets a **burst** with probability `burstProb` (default 0.03). In its first century it undergoes `Poisson(3)` extra sound changes, and its word-replacement rate is ×4. This follows the punctuational-change hypothesis (Atkinson et al. 2008). That result has been questioned as possibly an artifact of how trees are reconstructed, so bursts are rare by default.

---

## 7. Rate clocks and tendencies

### 7.1 Clocks along a branch: Ornstein–Uhlenbeck in log space, fitted

Each lineage has four log-rate multipliers. The first two are one clock: a branch has a single rate that drives both sound change and word replacement (7.2).

| Clock | What it scales |
|---|---|
| `x_sound` | the pace of sound change (with the table, it scales every cell's hazard) |
| `x_lex` = 0.6 × (`x_sound` − the family's pace) | word replacement |
| `x_irr` | irregularity |
| `x_borrow` | receptiveness to contact |

The effective rate is `base × e^x`, so rates are **log-normal**. Each century, each clock takes one step:

`x(t+1) = x(t) − θ x(t) + σ Z`, where `Z ~ N(0, 1)`

an Ornstein–Uhlenbeck process: drift with a weak pull back to the average.
- **σ = 0.094 and θ = 0.0055 per century, both fitted** by maximum likelihood to the paces of 83 real languages (MEASURED.md section 13). The correlation between two lineages fades with a half-life of about 126 centuries (95% about 50–230), and the long-run spread levels off at an sd of about 0.9 (probably less, since part of it is flavour leaking into pace). Within a few thousand years this is close to plain Brownian drift; it matters only for very long runs.
- σ also agrees with a separate fit to sister languages alone, 0.098 (0.068–0.120): sisters differ in pace by σ√(T/3) over their span T.
- **Fixed rates** turn the drift off (x stays where it starts). σ is in More settings; θ is not, since it is fitted.
- *History:* until 2026-11-30, θ was a setting with default 0, and daughters drew fresh rates at each split. On 2026-12-01 the fresh draw was removed (rates are inherited, 7.2), then θ came back with its fitted value.

On the page, colors compare a language with its own family's average pace, not the world's.

### 7.2 Clocks at a split, and a family's pace

**Each branch draws its own pace** (an uncorrelated clock): its log rate starts at N(family's pace, 0.55²) and then drifts as in 7.1, around the family's pace. 0.55 is fitted to how much sister languages differ (MEASURED.md section 13). **Sound change and word replacement share that draw and its drift** (since 2026-12-17, the owner's decision), so a branch that is conservative in one is conservative in both, like Icelandic. Words respond 0.6 times as strongly as sounds (`lexTie`), the most that real sister languages allow (MEASURED.md section 22). Irregularity and borrowing are drawn separately. Grammar has no branch rate yet; it waits for the grammar rebuild. With *fixed rates* every branch keeps its family's pace.

**A family's pace.** Families differ in overall pace much more than sisters do. A measured family's table already carries its own pace, so its root starts at x = 0. An **invented family pattern** draws one pace for the run, `x_sound(root) ~ N(0, τ)`, which every language in the family inherits. τ is fitted by marginal likelihood together with the pattern's other spreads (MEASURED.md section 12). It doesn't reach word replacement, which follows only the branch's own rate. The other clocks start at 0: there are no data for them yet.

**Other clocks.** Irregularity and borrowing use the same scheme, by analogy; they haven't been measured.

### 7.3 Change tendencies

Each lineage also has a log weight for each **family of changes** (lenition, palatalization …). These drift the same way with σ = 0.15 (*heuristic*), start at 0 at the root, and are **inherited unchanged** at splits. Related languages therefore lean toward the same kinds of change, which models Sapir's "drift", the parallel developments of related languages after they separate. They weight only the hand-written catalog. With the measured table on (the default), most of a family's shared leanings come from all its languages drawing from the same table or invented pattern (MEASURED.md section 12).

---

## 8. Pronunciation and spelling input (`speech.js`)

**Speaking.** Words are spoken by **eSpeak NG** (GPL-3.0), compiled to WebAssembly.
- eSpeak can't read IPA, so `toEspeak()` converts Panini's sounds into eSpeak's codes for its **French voice**.
- Every code was probed. French accepts all of them except ɜ ɑ ʊ, which are sent as ə a u. It keeps final consonants voiced, and it trills r anywhere in a word.
- The German voice was rejected. It devoices final consonants, and it silently drops the rest of a word at the first code it doesn't know.
- Labialization, palatalization and aspiration are sent as a following w, j and h.
- A readback check of 12,219 distinct simulated words found no lost sounds.
- If eSpeak can't load (for example when the page is opened from disk), there is no sound, and the page says how to get it. A rough formant synthesizer used to stand in; it was removed on 2026-12-01.

**Spelling to IPA.** eSpeak reads ordinary spelling in about 15 languages and prints what it would say as IPA, which Panini cleans up:
- separators and language-switch markers are dropped
- affricates are marked with a tie bar
- r-colored vowels become vowel + ɹ

When eSpeak silently switches to English because the text isn't in the selected language's script, the page warns you.

---

## 9. Starting languages (`data.js`, `data/langs/`, `tools/import-northeuralex.js`)

- **The picker.** It lists 151 starting languages, plus an invented one and "Surprise me", which picks one of the real ones at random:
  - **107 from NorthEuraLex** (Dellert et al. 2020): every language in the database, from English and Japanese to Ket and Ainu. Each has about 1,000 concepts.
  - **Proto-Indo-European:** Panini's hand-made list (about 125 reconstructions) plus about 220 more from English Wiktionary (via kaikki.org, CC BY-SA 4.0), matched by the first senses of their English gloss (`tools/import-wiktionary-pie.js`). Bare roots and suffixes are skipped, and the hand-made form wins where both exist.
  - **Latin** is NorthEuraLex's Latin, with the hand-made Latin list taking precedence where both have a word.
- **43 ancient, medieval and reconstructed languages** from three CLDF datasets (all CC-BY 4.0):
  - **IE-CoR** (Heggarty et al. 2023): 36 historical Indo-European languages with about 100–170 meanings each, including Hittite, Vedic Sanskrit, Ancient and Koine Greek, Gothic, Old English, Old Norse, Old High German, Old Irish, Old Church Slavonic, Avestan, Tocharian A and B, Classical Armenian, Pali, Sogdian and Old Spanish. Varieties with fewer than 60 usable words are left out (Mycenaean, Old Persian, Old Welsh, Bactrian). Meanings are matched through Concepticon IDs.
    - Where IE-CoR has phonetic segments, they are used. Otherwise the phonemic ones are.
    - Vedic accents are carried over from the phonemic segments. Greek accents become stress.
    - **Hittite** has transliterations only, read conventionally: ḫ as χ, š as s, z as t͡s, macrons as length.
  - **Sagart et al. (2019)**: Old Chinese (the Baxter–Sagart reconstruction), Old Tibetan, Old Burmese and Tangut, about 200–250 meanings each. Old Chinese pharyngealization (type A syllables) and Tangut tone are dropped for now.
  - **The Austronesian Comparative Dictionary** (Blust, Trussel & Smith): Proto-Austronesian, Proto-Malayo-Polynesian and Proto-Oceanic, about 250–330 meanings each.
    - Meanings are matched by the first sense of the English gloss. "to …" glosses match only verbs, and affixes are skipped.
    - Blust's letters are read phonetically: \*C t͡s, \*S s, \*N ʎ, \*R ʁ, \*D ɖ, \*Z ɟ, \*j gʲ, \*q q, \*e ə. Proto-Oceanic \*j is read as d͡ʒ and \*R as r. Several of these values are debated, like PIE's laryngeals.
- **Invented languages** get the forager list and a prehistory (section 4.6). A random *contact* language has the words of the same era, or all eras if the main language is a real one.
- **Meanings.** NorthEuraLex concepts that Panini's core list already had keep their old key (with *human* → person, *thou* → you, *town* → city). The rest get the NorthEuraLex name. A name used for two senses gets a distinguishing key, such as "nail (metal)" or "you (plural)".
- **Fields.** NorthEuraLex orders its concepts by topic, so nouns get the field of the topic block they sit in. Verbs are actions, adjectives qualities, and pronouns and question words grammar. Adverbs, prepositions and conjunctions get a new **function** field (stability 0.6, borrowability 0.12). Three other fields are new: **mind** (thought, feeling, speech: 0.55, 0.15), **abstract** (shapes, places, amounts: 0.5, 0.15) and **time** (0.6, 0.2). Month and weekday names count as culture, because they are often borrowed. All of these values are *heuristic*.
- **Converting transcriptions.** NorthEuraLex is richer than Panini's feature system, so the importer simplifies:
  - **dropped:** tone (Mandarin, Swedish and Norwegian pitch accents), ejection (Georgian, Caucasian languages), pharyngealization and velarization (Arabic emphatics, Irish broad consonants), half-length, Korean tense consonants, unreleased stops
  - **merged:** ɕ ʑ with ç ʝ, and lax vowels ɪ ʊ ʏ with i u y
  - **split:** a diphthong becomes a vowel plus a glide (English *aɪ* → *aj*)
  - **simplified affricates:** some become plain stops (cç → c, qχ → q)
  - **devoiced:** voiceless sonorants lose the voiceless mark, and voiceless-marked obstruents become voiceless
  - Every converted form parses without unknown symbols.
- **Stress.** NorthEuraLex doesn't mark stress, so each language gets the closest fixed rule Panini has: initial (Finnish, Czech, English as an approximation), penultimate (Polish, Spanish) or final (French, Turkish). Latin gets its real rule: stress the penult if it is heavy, otherwise the antepenult. Free-stress languages like Russian are approximated.
- **Added words.** Every list was extended towards Panini's 1,819 meanings from Wiktionary and CLICS, converted to each list's own notation (MEASURED.md section 18). Reconstructed and poorly attested languages still have short lists.
- **One form per concept.** Only the first form listed is kept, which isn't always the most common word (Hindi "water" comes out as *d͡ʒəl*, not *paːniː*).

---

## 10. Grammar and sentences (`grammar.js`, `sentence.js`, `grammardata.js`)

**What a grammar is.** Each language has:
- **Six settings:**
  - basic word order (SOV, SVO, VSO, VOS, OVS, OSV)
  - adjective before or after the noun
  - possessor before or after the noun
  - number before or after the noun
  - prepositions or postpositions
  - question words moved to the front or left in place
- **Thirteen grammatical markers:** plural, definite, indefinite, past, future, negation, yes/no question, and six cases (object, possessor, recipient or direction, place, company, source).
  - Each marker is a separate word before or after its host, a prefix, a suffix, or unmarked.
  - Its form is a lexicon entry ("~PL", "~PAST" …), so it goes through every sound change the language does. Markers are never replaced the way ordinary words are.

**Starting grammars.**
- **105 real starting languages:** from **WALS** (Dryer & Haspelmath 2013), matched by Glottocode or ISO code, using features 81A, 87A, 86A, 89A, 85A, 93A, 33A, 37A, 38A, 69A, 112A, 143A, 116A, 49A, 51A and 26A.
  - Where WALS lists a number of cases, the commonest cases get affixes first: object from 2 cases, possessor from 3, recipient from 4, place and source from 6, company from 8. The others become adpositions.
  - A few known misreadings of WALS's coarse codes are corrected by hand (English future "will" is a word; the Arabic and Hebrew article is a prefix).
- **19 languages WALS lacks** (PIE, Latin, Ancient Greek, Sanskrit, Gothic, Old English, Old Chinese, Proto-Austronesian …): hand sketches after standard grammars, named in the Grammar tab.
- **Invented languages, and settings WALS leaves blank:** drawn from WALS frequencies (word order from 81A counts), following the usual correlations (Greenberg 1963; Dryer 1992). OV languages lean toward postpositions, possessor before noun, and suffixes.
- **Marker forms:**
  - "not" for negation, and, where WALS says so, "that" for the definite article and "one" for the indefinite.
  - Otherwise *invented* from the language's commonest sounds, at least two segments long, with no two markers alike. No open dataset gives these forms in IPA across languages; see the roadmap.

**Change over time** (per lineage per century, all *heuristic*):

| Event | Probability |
|---|---|
| Basic word order changes | 0.004, ×6 when there is no object marking and the object comes before the subject. Destinations follow rough transition tendencies (SOV mostly → SVO; SVO → VSO or SOV …), after Maurits & Griffiths (2014) |
| Adpositions follow a change between OV and VO | 0.35 at that moment |
| Adjective order flips | 0.003 |
| Possessor order flips | 0.003 |
| Number order flips | 0.002 |
| Question-word strategy flips | 0.0015 |
| A separate marker word fuses into an affix | 0.006 |
| An affix is lost | 0.001, or 0.008 once sound change has worn it down to one sound or less (negation is never lost) |
| A lost marker is renewed from an ordinary word | 0.004, along pathways in the *World Lexicon of Grammaticalization* (Kuteva et al. 2019): go/want/come → future, finish/already → past, that → definite, one → indefinite, give → recipient, companion → "with" … |

The emergent result: as endings erode and fall away, languages lean on word order and on new marker words, which in turn fuse into new endings.

**Sentences.**
- **Parsing:** English is tagged by compromise (parts of speech, tense, plurals, lemmas). `sentence.js` groups the words into subject, verb, object and prepositional phrases, then maps each word to a Panini meaning.
  - It covers statements, negation, past, present and future, yes/no and wh-questions, adjectives, numbers, possessors ("my mother", "the king of the city") and prepositional phrases.
  - Words Panini lacks stay in English, in angle brackets.
- **Rendering:** `grammar.js` places each part by the language's settings at the chosen century and attaches the markers.
  - Copulas are left out ("the woman strong").
  - Pronouns don't change form, and nothing agrees with anything.
  - Affixes are simply joined to the word. They don't yet change *together* with it (no sandhi or fusion across the boundary), so paradigms stay perfectly regular.

---

## 11. Limits and open questions

- **Constant λ and μ.** Real diversification comes in pulses tied to geography and expansions, as in Bantu and Austronesian. Languages die out through speakers switching to another language, not at random. A planned map simulator could drive splits and contact instead.
- **Instant splits.** Real languages separate gradually through dialect continua and keep influencing each other afterwards (the wave model). Panini's families are perfectly tree-like, which real families never are.
- **Discrete sound changes.** Real sound change spreads gradually through communities. Panini treats it as discrete, instant, mostly regular events. With the table, how often each sound changes is measured, but how cells group into one rule (reach, voicing partner) is chosen, and partial spread through the vocabulary (penetrance) isn't modelled yet.
- **Shallow grammar.** Word order and markers change, but there are no paradigms, agreement or analogy, and affixes don't fuse with the words they attach to (section 10).
- **Bias toward Indo-European.** Of the 35 measured families, 21 are Indo-European and most of the rest are from northern Eurasia; the hand-written change types and Index Diachronica's counts lean the same way.
- **Partly calibrated numbers.** Sound change is measured and fitted (MEASURED.md), and the leftover-merger rate (section 3.5) was set against real pairs. Splitting, word replacement, contact and grammar change are still heuristic. Use Panini for intuition and generating examples, not for inferring anything about real languages.

---

## References

- Atkinson, Q. D., Meade, A., Venditti, C., Greenhill, S. J., & Pagel, M. (2008). Languages evolve in punctuational bursts. *Science* 319, 588.
- Bouckaert, R., et al. (2012). Mapping the origins and expansion of the Indo-European language family. *Science* 337, 957–960.
- Bromham, L., Hua, X., Fitzpatrick, T. G., & Greenhill, S. J. (2015). Rate of language evolution is affected by population size. *PNAS* 112, 2097–2102.
- Drummond, A. J., Ho, S. Y. W., Phillips, M. J., & Rambaut, A. (2006). Relaxed phylogenetics and dating with confidence. *PLoS Biology* 4, e88.
- Greenhill, S. J., et al. (2017). Evolutionary dynamics of language systems. *PNAS* 114, E8822–E8829.
- Moran, S., & McCloy, D. (eds.) (2019). *PHOIBLE 2.0*. Jena: Max Planck Institute for the Science of Human History. https://phoible.org
- Haspelmath, M., & Tadmor, U. (eds.) (2009). *Loanwords in the World's Languages*. De Gruyter.
- Lepage, T., Bryant, D., Philippe, H., & Lartillot, N. (2007). A general comparison of relaxed molecular clock models. *Molecular Biology and Evolution* 24, 2669–2680.
- Pagel, M., Atkinson, Q. D., & Meade, A. (2007). Frequency of word-use predicts rates of lexical evolution throughout Indo-European history. *Nature* 449, 717–720.
- Thomason, S. G., & Kaufman, T. (1988). *Language Contact, Creolization, and Genetic Linguistics*. University of California Press.
- Thorne, J. L., Kishino, H., & Painter, I. S. (1998). Estimating the rate of evolution of the rate of molecular evolution. *Molecular Biology and Evolution* 15, 1647–1657.
- Metropolis, N., Rosenbluth, A. W., Rosenbluth, M. N., Teller, A. H., & Teller, E. (1953). Equation of state calculations by fast computing machines. *Journal of Chemical Physics* 21, 1087–1092.
- Wedel, A., Kaplan, A., & Jackson, S. (2013). High functional load inhibits phonological contrast loss. *Cognition* 128, 179–186.
- Zalizniak, A. A., et al. (2024). *Database of Semantic Shifts*. Moscow: Institute of Linguistics, Russian Academy of Sciences. https://datsemshift.ru. CLDF edition: https://github.com/lexibank/datsemshift (CC BY 4.0).
