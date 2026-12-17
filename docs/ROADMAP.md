# Roadmap

What's done, and what's left, in rough order. Details of everything done are in [CHANGELOG.md](../CHANGELOG.md) and [MODELS.md](MODELS.md).

---

## Done (2026-11-30)

1. **Starting languages and vocabulary.** A searchable picker with 151 languages: 106 living (NorthEuraLex) and 45 ancient or reconstructed (IE-CoR, Sagart et al., the ACD, hand-made PIE and Latin), plus an invented language and "Surprise me". About 1,030 meanings.
2. **Grammar and sentences, layer 1.** Word order and 13 grammatical markers per language (from WALS, or hand sketches), changing over time. A sentence box that renders English in every language, with each sentence's history, and a Grammar tab.
3. **Wider sound change catalog.** Fourteen new change types: the eight planned ones (mergers, metathesis, added final vowels, height harmony, p > f > h, Polynesian k > ʔ, retroflexion, prenasalized stops) and six the data showed were missing.
4. **Data-driven templates, first part.** Sound change profiles counted from Index Diachronica, for all languages, 31 families and 105 starting languages. Each run draws its own mix around the profile, with a strictness setting and follow-on boosts.

Also done: PIE grown to 346 words from Wiktionary, keep evolving a finished family (whole or one branch), Exactly N by default with Randomize, pure Brownian motion by default, word origins, evolving diminutives, one audio player with pause.

---

## Remaining

### Follow-ups to the steps above

- **Why languages still sound like their ancestor.** Measured against eight real ancestor–descendant pairs (`tools/inventory-drift.js`), how alike the languages sound already matched, but the inventory kept the ancestor's sounds as rare leftovers and grew.
  - *Done (2026-11-30):* whole-sound shifts, leftovers merging away, and a PHOIBLE pull away from rare sounds; kept sounds, inventory size and typicality now match the real pairs (MODELS.md sections 3.5–3.6).
  - *Left:* simulated languages gain somewhat fewer new sounds than real ones (0.28 against 0.34). Recheck this against the measured change model below, whose pairs are transcribed consistently.
- **Finer vowel classification** in the Index Diachronica counts. Raising and lowering are both common and coarse, so a vowel can drift up and back down.
- **Real grammatical marker forms.** No dataset gives them in IPA. Candidates:
  - plural and past endings from UniMorph inflection tables (orthographic, CC-BY-SA), converted with eSpeak
  - articles, particles and adpositions from Wiktionary data (kaikki.org, CC-BY-SA)
- **Grammar, layer 2:** affixes that fuse with their words through sound change (morpheme boundaries tracked through every rule), paradigms and agreement, pronoun case forms, analogy.
- **Grammar, layer 3:** more English, such as relative clauses, several clauses in one sentence, and copulas that some languages keep.
- **Grammar change rates from data** instead of heuristics: word order from Dunn et al. 2011 and Maurits & Griffiths 2014, marker cycles from the *World Lexicon of Grammaticalization*.
- ~~**Meaning-shift pathways with real frequencies**~~ (done 2026-12-01: DatSemShift).
- **More languages:**
  - living languages outside Eurasia (ABVD for Austronesian, Lexibank datasets for Africa and the Americas)
  - ancient Semitic (the only dataset, kitchensemitic, is non-commercial), Egyptian, Sumerian, Middle Chinese
  - sound profiles for languages Index Diachronica lacks (Korean, Arabic, Proto-Austronesian fall back to their family or to all languages)

### A change model measured from ancestor–descendant pairs

**Goal:** measure each family's sound-change profile from real word pairs, one documented step at a time, and fit Panini's rates and strictness from the data instead of guessing them.

**The core idea:** compare each language with its *most recent documented ancestor*, never with the deep proto-language. A long branch, like PIE straight to English, packs several ordered changes into one net correspondence. Later changes overwrite earlier ones and different paths end at the same result. That is the multiple-hits (saturation) problem behind long-branch attraction in phylogenetics. Short, dated steps such as Old English → Middle English → English avoid it.

1. **Edges (ancestor → descendant pairs).** Wiktionary etymologies mark inheritance step by step: English *fish* ← Middle English *fisch* ← Old English *fisc* ← Proto-West Germanic \*fisk ← Proto-Germanic \*fiskaz.
   - Extract every inherited word pair per edge from kaikki.org's per-language data (CC BY-SA), streaming the large files.
   - Give each language a date range, so each edge has a time span.
   - Start with Indo-European: Latin → Romance, Old to Modern Germanic, Sanskrit → Pali → Hindi, Old Church Slavonic and Old Russian → Russian, Ancient → Modern Greek.
   - Then Uralic, Turkic, Dravidian, Old and Middle Chinese → Mandarin, and Austronesian (ACD proto-forms with ABVD daughters, both CC-BY).
2. **Into IPA.**
   - **Modern words:** Wiktionary's own IPA, else eSpeak.
   - **Old languages:** per-language spelling-to-sound tables (Latin, Old English, Gothic …).
   - **Proto-forms:** their phonemic notation mapped directly, as already done for PIE.
3. **Alignment.** Align each pair sound by sound with LingPy (SCA alignment, open source), keeping each sound's environment (start or end of word, between vowels, next to a front vowel …).
4. **From correspondences to changes.** Per edge, group alignments by ancestor sound and environment.
   - A correspondence that holds in most of its words and is backed by several of them is one *regular change event*.
   - Each event is sorted into Panini's change types with the existing classifier. Irregular leftovers are counted separately, which also measures irregularity.
   - **The unit is the event per edge, never the word:** a change that hits 200 words is still one event.
5. **Rates.** Events per type per millennium on each edge. Edges longer than about 1,500 years are down-weighted or dropped, to limit saturation.
   - This also calibrates Panini's overall pace, today a guessed 1.5 changes per century.
6. **Aggregation with a phylogenetic block bootstrap.**
   - Resample whole branches (Germanic, Italic, Indo-Iranian …), not languages, so twelve Romance languages count as one witness.
   - Weight languages by the independent history they add.
   - Report each type's share with a confidence interval for each family.
7. **Is there a family model? (the consistency test)**
   - Compare branches. A small spread means a real family profile; a large one means branches go their own way.
   - Fit the between-branch spread as the Dirichlet concentration, so each family gets its *measured* strictness.
   - Result: a hierarchy of family mean → branch profile → language, replacing or blending with the Index Diachronica counts.
8. **Validation on held-out branches.** Simulate from a documented ancestor (Latin, Old English) for the real time span with the profile fitted *without* that branch. Compare with the real descendant (Spanish, English) on:
   - the share of words changed
   - edit distance
   - sound inventory

   This also tests the "still sounds like its ancestor" problem directly.

**Pilot (2026-11-30): Old English > Middle English > English.** `tools/extract-pairs.js`, `tools/pairs-ipa.mjs` and `tools/measure-changes.js`, with Panini's own feature-distance aligner instead of LingPy. 2,526 and 6,402 pairs with IPA on both sides.
- It recovers the known history unaided: unstressed vowels reducing to ə, x > h, voicing of f s θ between vowels, the Great Vowel Shift, the FOOT–STRUT split, loss of r before consonants.
- **Rate:** 26 and 32 rules (grouped the way Panini cuts its rules) over 5 and 6 centuries. Run on Panini's own output, where the true rules are known, the method counts about 1.4 rules per true one, so the corrected rate is roughly 3.5–4 rules per century, against Panini's default of 1.5. English in this period was fast, and real transcription noise inflates the count further, so this is an upper bound until other families are measured.
- **Words changed per step:** 95% and 97% in the real pairs, against 71% and 83% in Panini over the same spans. That fits the observation that Panini's descendants stay recognizable too long.
- **Irregularity:** 21–26% of sounds don't follow their environment's main outcome. On Panini's output the method reports 8–11% where the truth is 3%, so most of the real figure is noise from transcription and alignment, not irregularity.

**More edges (2026-11-30).** Latin > six Romance languages, Old Norse > four Scandinavian languages, Proto-Finnic > Finnish and Estonian, Proto-Turkic > seven Turkic languages, Proto-Malayo-Polynesian > Malay, Indonesian and Tagalog (`tools/edges.js`; daughters' IPA from eSpeak, or from a spelling table for Tagalog). What the pilot's numbers were worth, once there were more of them:
- **Three confounds.** Short edges carry a constant transcription offset (the two sides come from different IPA conventions), so real change looks larger than it is. Proto-language edges are circular: the proto-forms were reconstructed from these same daughters (Proto-Finnic > Finnish: only 61% of words changed in 2,000 years). On long edges, both the distance measure and the event count saturate. On Panini's own 25-century output the method finds fewer rules than were applied, and its irregularity reading becomes meaningless.
- **The cleanest test is Latin > Romance** (an attested ancestor, 19 centuries). There Panini's overall distance per sound (1.17–1.41) already matches or exceeds the real one (0.87–1.44). So "Panini is too slow overall" does not hold.
- **What does hold: Panini changes vowels about twice as much as real languages, and consonants as much or less.** Distance per ancestor sound, real against Panini: Latin > Spanish, consonants 0.88 / 0.69, vowels 0.87 / 1.59; Latin > Italian 0.59 / 0.62, 0.79 / 1.71; Old Norse > Danish 0.96 / 0.34, 1.52 / 1.25. This fits two things seen in long runs: the consonant skeleton survives for 8,000 years, and vowels collapse.
- **Long runs degenerate** (as of the first round; fixed since by the pull toward human languages, MEASURED.md section 10: long runs now stay inside the real range on everything but homophony). After 14,000 years from English, a family showed runs like *jjj*, most words converging on one shape (C + jjje for *beard*, *chin*, *neck*, *head*), function words collapsing into near-homophones (*jji*, *sji*, *bji*), and vowels reduced to i/e/ə. Nothing in Panini keeps a language well-formed over the long run: balanced syllables, a spread of vowels, distinct function words. Candidate checks for the validation step: runs of identical sounds, homophony among common words, vowel-space spread.
- *Next:* fit the type profile (vowel against consonant changes first) on the Latin and Old Norse edges, which are attested on both sides; reduce the transcription offset by taking both sides from eSpeak where it reads the ancestor too (Latin); Middle English spelling rules; the held-out test.

**The table in the engine (2026-11-30).** The simulator now draws its sound changes from the measured table (docs/MEASURED.md, which supersedes the figures above). The pilot's consonant and vowel comparison let simulated languages replace words while the real pairs don't; corrected, the old catalog matches Latin > Romance on overall distance (MEASURED.md section 7). Held out, the pooled table of five families is barely better than the catalog cell by cell; in sample, the family table is clearly better.
- *Next:* more families (so the pooled table is a better prior for an unmeasured one); between-daughter spread as each family's measured strictness; a saturation correction for long edges; Middle English spelling rules.
- **Renewal of eroded words** (from the long-run check): after 14,000 years, 37–54% of core words are homophones, against 0–12% in real languages, and words are too short. Real languages replace or extend words that become too short or ambiguous; Panini's word replacement should respond to homophony and length.

*Licenses:* Wiktionary-derived pairs and counts are CC BY-SA 4.0, and ACD/ABVD are CC-BY. Keep them in separate data files, as with `changedata.js`.
*Tools:* LingPy and LingRex (MIT) for alignment and correspondence patterns, run offline in `tools/`.
*Effort:* large. Steps 1–2 (extraction and IPA) are most of the work; steps 3–7 are a pipeline of a few hundred lines; step 8 reuses the simulator.

### Richer sound system: tone, stress, emphatics, ejectives

Needed before Kra-Dai and Proto-Semitic templates, and so imported languages stop losing these on the way in (MODELS.md section 9).
- **Tone** as a feature of syllables, with tonogenesis (tones from lost final consonants or initial voicing), tone splits and mergers.
- **Real lexical stress** instead of one fixed rule per language.
- **Emphatic consonants:** pharyngealized and velarized sounds, with emphasis spreading to vowels.
- **Ejectives**, with typical changes (ejective > glottalized > plain).
- Then re-import NorthEuraLex and Sagart et al. keeping all of these.

### Merging languages

- **Contact between branches:** convergence and the wave model, reusing the borrowing and language-shift machinery between living lineages.
- **Mixed languages:** a node with two parents, taking vocabulary from one and grammar from the other (Michif, Media Lengua).

### Conversations

- A speaker icon on the explore screen plays a short dialogue in the selected language.
- Stock scenes (a warrior and a king, a spaceship and mission control) and your own.
- Two distinguishable voices per scene. *Depends on:* voice output.

### Voice output and input (works today; this is polish)

- **Voice audition:** compare natural Piper voices against eSpeak by ear, then switch to the winner (reference: `dukky/ipa-speaker`).
- **Microphone input:** record a word and get a rough IPA draft to correct.

---

## Later

- **Map simulator:** geography drives splits, extinction and contact instead of constant rates (MODELS.md section 11).

**Done (2026-11-30): more attested families** (results in MEASURED.md section 7; the note below is kept for the record). Downloaded to `raw/wiktionary/` (gitignored): Old Japanese, Middle Korean, Old Turkic, Old Georgian, Ge'ez, Classical Nahuatl, Old Uyghur, Sanskrit, Prakrit, Pali, Ancient Greek, Old Irish, Middle Irish, Middle Welsh, Old East Slavic, Old Armenian, Old French, Old Spanish, Old Occitan, Old/Middle High German, Middle Dutch, Old Saxon, Old Frisian, Old Swedish, Old Polish, Old Czech. Surveyed with `tools/survey-wiktionary.py`.
- *Usable:* Middle Korean > Korean (564, IPA), Old Georgian > Georgian (461, romanization), Old Japanese > Japanese (258, romanization); Sanskrit > ten modern Indo-Aryan languages (400–850 each, IPA; accept only paths through Pali/Prakrit/Apabhramsa, since direct listings include learned tatsamas), Sanskrit > Pali, Prakrit; Prakrit > modern Indo-Aryan; Ancient Greek > Greek (3,784, IPA; learned words likely, check); Old Irish > Irish, Scottish Gaelic; Middle Irish > same; Middle Welsh > Welsh; Old East Slavic > Russian, Ukrainian, Belarusian; Old Armenian > Armenian (romanization); Old Spanish > Spanish; Old French > French (few IPA: spelling table); Old/Middle High German > German; Middle Dutch > Dutch; Old Swedish > Swedish; Old Polish > Polish; Old Czech > Czech (both full IPA).
- *Too few pairs:* Old Turkic, Ge'ez, Old Uyghur, Classical Nahuatl (per variety). No eSpeak voice: Manx, Frisian, Low German, Occitan.
- *Next:* add these to `tools/edges.js` (with `attested: true`, dates, romanization tables), extract, IPA, measure, rebuild the table, refit the pace (`tools/fit-table.js`), and compare with the baseline below (`tools/heldout.js`).
- *Baseline before the new data* (mean over 4 attested groups): ceiling gap 0.19 / overlap 53%; in sample overall 0.127, gap 0.30, overlap 41%; held out 0.584, 0.39, 27%; catalog 0.626, 0.41, 26%.
- *Result:* 21 attested groups from 18 ancestors; pace refitted to 0.11. A family's own table nearly reaches the real ceiling on where changes go; for an unseen branch the pooled table is only slightly better than the catalog. *Next:* generalize across families by feature-level tendencies rather than averaging exact outcomes; weight the pool by similarity to the starting language; spelling-to-sound tables for Old French, Old High German, Middle Dutch, Old Swedish; trim `src/changetable.js` (592 KB; the page is now about 1 MB).

### Long forecasts and extrapolation (one group)

Problems that only show beyond the spans the data covers (about 3,000 years): saturation of long edges, unbounded drift, degenerate long runs.
- **Metropolis–Hastings acceptance toward realistic languages** (proposed 2026-11-30). Changes are proposed from the measured table and accepted with probability min(1, π(after) / π(before)), where π scores how much a language looks like real ones on measured statistics: inventory typicality, word length, homophony among core words, vowel spread, runs of identical sounds (the `tools/degeneracy.js` measures, taken from the real lexicons). The process then settles in the region real languages occupy, while short-term dynamics stay data-driven. The target is general realism, not the language's own current state (which would make it conservative). The pace is refitted with acceptance on, tests 1 and 2 must not get worse, and the strength of the pull is fitted on long-run realism. A second step: soften rejection into partial penetrance or later reversion (lexical diffusion). The target's parameters may drift slowly (OU). Mild on homophony: it doesn't replace word renewal.
- **OU drift of template parameters** along branches, so spread between languages levels off instead of growing forever.
- **Saturation correction** for long edges, fitted by simulation (the correction needs the simulator itself).

---

## Where things stand (2026-12-17) — start here

Plan step 1 below (word replacement) now has **CLICS 4 as its base**; DatSemShift on top (direction, derivations) was planned but isn't in the engine. In a rough test on 591 real meaning changes from Wiktionary, CLICS links in 3+ families include 17% of them, all of DatSemShift 3%.

**Done** (MEASURED.md section 15): the family map, the link table `src/linkdata.js`, the family test (global table plus a family lean, κ = 16), and the shifted-or-built survey (73% shifts on average, kept by family).

**Also done (2026-12-14, later; pushed):** the forager list and eras, words arriving from the CLICS table, prehistory with a pick of starting language (MEASURED.md section 16, MODELS.md 4.6), and bursts and lulls in the clocks (MEASURED.md section 13 part 4). Rule from the owner: **the page never shows numbers from the underlying models**; they belong in the docs.

**Also done (2026-12-14, last; pushed):** word replacement rebuilt on measured rates and sources, several unrelated starting languages in the prehistory, real word lengths for invented languages (MEASURED.md section 17). This settles items 1.1 and 1.3–1.6 of the plan below, with CLICS in place of DatSemShift. Latent words for missing sources (1.2) are stood in for by "another word". Indo-Aryan's fast pace isn't reproduced.

**Also done (2026-12-14, after that; pushed):** an uncorrelated clock, a replacement mix that varies by family, the larger word list (MEASURED.md section 18), changes redirected rather than cancelled by the pull (section 10), and a split rate fitted to real families (section 19). On the page: sources in a word's history can be opened, and example sentences fit the words a language has.

**Speed (2026-12-14).** Facts about finished words and unchanged languages are remembered (phonology.js `keysOf`, engine.js `factsOf` and `touch`), which roughly halves run time with identical results. The page simulates in a background worker (`src/worker.js`).

**Order set by the owner (2026-12-14):** 1. penetrance, 2. grammar, 3. language contact, 4. audio input and output.

**Done 2026-12-17 (b0f0125; pushed)**
- **Word links tested against chance** (MEASURED.md section 20). A link needs a real leftover and more language families than chance would give. "Built on" links went from 13,107 to 2,619, about 3% of them probably false. Against Urban (2012), 92% of those Panini uses are confirmed (70% before); coverage of his associations fell from 20% to 11%.
- **No more random replacement words.** Replacements build on existing words; invented ones went from 36% to 2%. About 420 meanings without good CLICS links use related words chosen by hand (`tools/near-words.txt`).
- **Compounds** follow the language's possessor order.
- **On the page:** the root language comes first under "Say a sentence"; a word's history no longer repeats the old word; "Surprise me" picks a region first, then a language.

**Next: penetrance** (not started). Begin with the two measurements in step 2 of the 2026-11-30 list below: the share of eligible words that take a change, and whether the words that escape would have become homophones.

**Enough change? (2026-12-17, MEASURED.md section 21, `tools/change-check.js`)** Sound change and word replacement now match real languages or run slightly fast. Grammar changes about four times too little; its rates were never measured. That belongs to step 2 (grammar).

**One branch rate (2026-12-17, MEASURED.md section 22)** Sound change and word replacement share one rate per branch. Grammar should join it, but only once grammar is completely rebuilt (the owner). Open: whether daughters should inherit part of the rate at a split, so conservative branches stay conservative.

**Follow-ups from the word links**
- DatSemShift's table is still loaded but the engine no longer reads it. Use its direction (which meaning came first; shifts now go either way) and its derivations, or stop loading it.
- EtymDB (CC BY-SA 4.0) as a possible second source of derivations, with descent links removed and European languages capped.
- Starting languages from the Americas, sub-Saharan Africa and Australia: almost none yet.

**Open before or alongside**
1. ~~A much larger starting word list~~ (done).
2. **Homophony is still too high** in invented languages (23% against a real 11%; worse since sound change was brought up to the real pace): mostly short words merging. They start and end with too many words of 3 sounds or fewer.
3. Then the rest of the plan below.

## Where things stand (2026-12-01, end of session) (previous handoff)

The previous session's handoff (2026-11-30) follows this section; its "Next, in order" and "Also noted" lists are folded into the plan below.

**Branches.** This session's model work has since been pushed (2026-12-14); it was local on `main` when this was written, with `origin/main` at aac9d7d (defaults: a family grows to any number of languages, over 10 centuries).

### Done this session (all since pushed)

- **Clocks fitted** (MEASURED.md section 13; `tools/clock-spread.js`, `clock-relatedness.js`, `clock-fit.js`).
  - Rates are inherited at splits. Spread of log pace: sisters 0.12, the same branch 0.38, Indo-European cousins 0.45, unrelated families 0.67. Inheritance beats "all independent" by a likelihood ratio of 63.8.
  - The clock is Ornstein–Uhlenbeck on log rates: θ = 0.0055 per century (half-life about 126 centuries), σ = 0.094, which matches the sister-only fit of 0.098.
  - The θ setting and the fresh rate draw at splits are gone.
- **Family pace for invented patterns:** τ = 0.57, drawn as the root's sound clock (MEASURED.md section 12). The all-families μ (−0.6) is *calibrated* on the plausibility test, not fitted. The fitted −1.37 left 15% too many unchanged sounds, probably a family-versus-daughter weighting issue; unresolved.
- **Meaning shifts from DatSemShift** (CC BY 4.0): 289 directed polysemies seen in two or more families, picked in proportion to their families. These replace the hand-made and conlang lists.
- **The homophone factor is measured** on IE-CoR: 1.75 (95% 0.48–5.63; 20 accidental homophones, with polysemy separated by etymon; MEASURED.md section 14). It was 2.5, copied from conlang.
- **conlang removed entirely**, and the fallback voice dropped. Without eSpeak there is no sound, and the page says how to get it.
- **Docs made accurate:** clocks, heuristics, saturation, missing sound features, degenerate runs, section 4 (word replacement). "Sound changes per century" shows only with the hand-written catalog. (Pushed before the clock work.)
- **Pushed:** the defaults (random number of languages, 10 centuries).

### Issues found this session

1. **Languages change too little over long spans.** This is the main finding. Simulated from Panini's old languages and compared with their real descendants at the real time depth, on the same meanings, simulated languages move 0.61–0.89 as far from the ancestor as real ones (median about 0.78), at every depth from 11 to 65 centuries. It is the same with the ancestor's own measured table. Split with IE-CoR's cognate judgements:
   - **Word replacement is 2–7× too slow (median about ×4.8).** Over 20 centuries Latin → Romance kept 60–66% of basic words; the model keeps 90%. Vedic → Hindi kept 29%; the model 81%. `lexRate` (0.01) and the stability formula `1.7 − 1.6s` (only about a sevenfold spread, against about a hundredfold in Pagel et al.) are unmeasured.
   - **The replacement mechanisms are wrong.** Real internal replacement, from IE-CoR's etymologies (705 cases, rough text classification): an existing word of the language taking over the meaning about 60–70% (near-synonyms and shifted meanings: *testa* "pot" → "head", *sapere* "taste" → "know"); derivation about 25%; compounds and phrases about 3%; expressive about 1%; genuinely new words under 1%. Panini, in a sample Latin run: coinage 32%, diminutives 42%, compounds 14%, meaning shifts 12%. Causes: coinage is always available; only 193 of 1,032 meanings (30 of 147 core) have any shift pathway; there's no stock of near-synonyms; derivation is only a diminutive of the same word.
   - **There's no borrowing by default.** In real languages loans are 1–20% of all meanings, typically a fifth of replacements and half for English. Contact is off unless switched on.
   - **Sound change on kept words is about ×0.75 of real**, partly transcription noise (ancestors from IE-CoR, descendants from NorthEuraLex). Same-source pairs match: Latin → Italian 0.61 against 0.58, Greek equal. Within the data's spans the pace fit is balanced (consonants ×0.90, vowels ×1.13 of real over 25 groups).
   - **Beyond the data's spans (8,000 years):**
     - Consonant change decelerates: consonant distance from English is 0.33, 0.41 and 0.49 at 20, 40 and 80 centuries, against about 0.9 between unrelated languages.
     - Vowels churn: 67% of rules hit vowels, 20% undo an earlier rule.
     - The average changeability of the sound system falls by about 40% (a partial slow trap).
     - The pull toward human languages costs about 0.1 of distance.
     - The clocks are not the cause.
2. **Homophony is high in long runs.** Core-list homophony after 3,000 years is 7–11% (real median 1.8%, 95th percentile 10.7%). After 8,000 years with an invented pattern it is 19.5%. Changing the factor 2.5 → 1.75 made no measurable difference.
3. **Undersampling.** The table only knows outcomes some measured family shows, and that survive pruning (5% or more of a cell's changes, at most 6). Changes conditioned two sounds away are invisible. Ahura Mazdā → Ohrmazd → Hormoz: the Proto-Iranian table (Kurdish daughters only) never has a > o. Over 400 runs the closest result is one sound off *hormoz*, and none is exact. For unmeasured families, 17% of real changes go to outcomes the base lacks.

### Plan, in order

1. **Word replacement, rebuilt around DatSemShift** (mostly done 2026-12-14, with CLICS 4 as the base: items 1.1 and 1.3–1.6; see the top section. 1.2, the latent lexicon, is not built: "another word" stands in for it.)
   1. **Use far more of DatSemShift.** Derivation shifts as well as polysemy (2,207 derivations); single-family shifts weighted down, not dropped (4,397 of 6,176); better concept matching (senses and glosses, verbs only to verbs). Goal: most meanings have several weighted incoming routes.
   2. **A latent lexicon for sources outside the word list.** When a pathway's source meaning isn't in the language, take its root form (the real word if the starting list has it, else one generated from the run's seed in the root language's sound shapes) and **replay the lineage's rule history on it**. Every rule applies word by word, so the replay is exact. Exceptions (and later penetrance) are drawn from a seed tied to the word and the rule, so sisters stay consistent, and sisters making the same shift get cognate words. The word then joins the lexicon. Each lineage stores its own accepted rules and points to its parent.
   3. **Derivation from related words**, not only diminutives: a DatSemShift derivation X → Y builds the new word from the word for X plus a derivational affix that lives in the lexicon (and wears down) like the diminutive.
   4. **Route weights fitted to the measured mix:** existing words about 60–70%, derivation about 25%, compounds about 3%, expressive or new about 1%. Coinage is a last resort.
   5. **Replacement rates per meaning fitted on IE-CoR** (each meaning's own rate, as in `tools/homophone-replacement.js`), in place of `lexRate`, the field values and `1.7 − 1.6s`. Meanings outside IE-CoR's 170 are predicted from their field (or word frequency).
   6. **Background borrowing by default**, at the measured share, from neighbouring and prestige languages.
   7. **Validate** with the reality comparison (distance and retention against real descendants) and the mechanism mix. The scripts are in `tools/draft/` (reality, decompose, mech, loans and others).
2. **Sound under-change at long spans, diagnosed further.**
   - Track consonant hazards and inventory in long runs: which sounds the slow trap collects in.
   - A **coverage audit**: in sample (what pruning costs), held out by branch, and a random spot list of real word pairs, each change sorted as pruned, never seen, or conditioned beyond one neighbour.
   - **Out-of-sample families from Wiktionary** not yet extracted: Middle Persian → Persian first (also gives the Iranian table its Persian changes, a > o among them), then Old French → French and Old High German → German.
   - A two-pace (consonant and vowel) fit is *not* needed within the data's spans.
3. **Penetrance with the soft pull** (agreed design, unchanged; see the 2026-11-30 notes below). It also bears on homophony and on vowel churn.
4. **Clock follow-ups:** shrink families toward the pooled spread; separate flavour from pace in the long-run spread (v = 0.89 is probably inflated); real split dates from Glottolog.
5. **Also noted, unchanged:**
   - a catalog of heuristics (`docs/HEURISTICS.md`);
   - saturation as a continuous-time Markov chain (first check: Old English → English directly, against the two steps composed);
   - tone, ejectives, implosives and clicks (eSpeak plays the nearest plain sound);
   - pasted lists with an optional field;
   - Glottolog for the Index Diachronica branch list;
   - grammar measured like sound (once sound and words are done, as a template);
   - synthetic μ weighting.

## Where things stand (2026-11-30, end of session) (previous handoff)

Branch `measured-changes` (since merged into `main` and pushed). The full model, every constant and every test result: **docs/MEASURED.md** (sections 1–11).

**Done in this stretch**
- Measured change table from about 170,000 inherited word pairs, 35 families (22 with a recorded ancestor), `src/changetable.js`, loaded lazily by the page.
- Tests: amount of change (test 1), cell by cell against the real ceiling (test 2), held out by branch, branch bootstrap error bars, per-cell reliability, family spread (α), long-run degeneracy, the state profile of real languages, the consistency test.
- **Pull toward human languages** (Metropolis-style gate on a 12-feature profile of 111 real languages): on by default, β = 4, pace 0.13. Long runs now stay human-like except for homophony.
- **Families have a flavour** (likelihood test): sisters predict a language about 1.75× better per sound than other families (recorded ancestors); Indo-European branches predict each other about 1.2× better than unrelated families.

**Established, with error bars**
- A family's own table reproduces real change well (overlap 43% against a real ceiling of 53%); for an unmeasured branch, an *averaged* pooled table is no better than the old hand-written rules, however many families are added.
- In about half the cells the most likely outcome depends on which daughters are sampled: outcomes should be drawn as probabilities.

**Done since (2026-11-30, later): synthetic templates** (MEASURED.md section 12). Invented and unmeasured languages get a family pattern of their own, drawn around Indo-European or all families with the spread fitted between real families (hazard by maximum likelihood, outcomes by moments, plus novel outcomes from the sound's other contexts). By likelihood, synthetic families sit about as far from the base as real ones (+0.22, interval −0.01 to 0.41, against +0.58 with no family layer). Long runs are more human-like (homophony 16% against 28% with the averaged table). On held-out branches it matches the averaged table on the amount of change but trails it by 4 points on outcome overlap (a random flavour versus an average: the price of variety). Merged to `main` and pushed before this step; this step is on `main`.
- *Open on templates:* a nested sister layer (each branch drawing its own sub-pattern around the family's at a split, with α_sis = 1.21) is not built; sisters differ only through the simulator's randomness. Novel outcomes from outside the same sound's contexts (34%) aren't modelled.

**Next, in order**
1. ~~Synthetic templates~~ (done, above).
2. **Penetrance, with the pull made soft** (agreed design, 2026-12-01; not started). The Metropolis-style pull (MEASURED.md section 10) stops being all-or-nothing and instead sets how far a rule spreads:
   - **Measure first.** (a) Penetrance from the word pairs: in each cell, the share of eligible words that took the change, separating transcription noise and coarse contexts; expected mostly near 1 with a tail of partial changes. This is the prior. (b) Whether the words that escape a change are disproportionately ones that would have become homophones. That decides whether the word choice below is worth building.
   - **Soft pull.** Preview a rule at a few penetrances (¼, ½, ¾, all) on the core vocabulary, weight each by prior × e^(−β/2·Δd²(π)), draw one. Very bad moves are still rejected: if every option falls below a floor (say 0.05), the rule never takes hold. This avoids a simple mapping like "penetrance = acceptance", which ignores that Δd² itself depends on penetrance.
   - **Which words escape isn't random.** Prefer to leave out words whose change would merge them with another word (anti-homophony blocking; check the evidence first). The same mechanism may then cover much of step 3 (homophony) and step 5's "softening rejection".
   - **Partial rules live on.** Track active partial rules per lineage: the unchanged words get later chances (lexical diffusion's S-curve), or the rule stalls and leaves residue for the leftover clean-up.
   - **Knock-on changes.** Fold the 3% irregularity into penetrance (no double counting); refit `tableScale` (0.13) and β, since rules reach fewer words.
   - **Test.** Test 2's gap in share unchanged (0.26 for a family's own table at the current settings, against a ceiling of 0.16) should shrink; long-run homophony should fall toward 0–12%.
3. **Word renewal** (the remaining homophony: 28% of core words after 14,000 years against 0–12% in real languages). Revisit after step 2, which may cover part of it.
4. **Profile breadth**: lexicons from outside Eurasia (Lexibank) for the state profile; implicational patterns beyond correlations.
5. Long forecasts: OU drift of the profile's target, saturation correction for long edges (softening rejection is now part of step 2).
6. **Templates, nested sister layer**: at a split, each branch draws a sub-pattern around its family's (α_sis = 1.21); and novel outcomes from other sounds (34% of novel outcomes, MEASURED.md section 12).
7. Grammar change from data (Universal Dependencies treebanks; World Lexicon of Grammaticalization).

**Also noted (2026-12-01; none started)**
- **A catalog of what's still heuristic** (`docs/HEURISTICS.md`): every chosen or guessed number, with what data could replace it.
- **Clocks from data** (agreed plan, 2026-12-01; not started). Two draft tools have run: `tools/clock-spread.js` (sisters differ by sd ≈ 0.25 in log rate against their own family's template, with no clear growth from 8 to 28 centuries) and `tools/clock-relatedness.js` (on a common base, the spread grows with distance: sisters 0.12, same branch 0.38, Indo-European cousins 0.45, unrelated 0.67; rates are inherited). The plan:
  - **ρ = 1 by default**: daughters inherit their parent's rate at a split (an autocorrelated clock).
  - **Drift σ fitted** to the sister spread (about 0.05–0.1 per century; σ√(T/3) per language over a span T), pooled across families, with each family shrunk toward the pool as the table is.
  - **A family pace drawn at the root**, part of the invented family pattern next to its flavour: spread about 0.4–0.6, to be fitted once flavour is separated from pace (fit each family's pace against its *own* flavour, e.g. the synthetic plausibility setup, not a shared base). For a measured family, its table already carries its pace.
  - **Remove θ and the fresh draw at splits** (splitSpread) from the engine and the page; update MODELS.md section 7 and ATTRIBUTION.
  - **Check**: simulate trees with the new clocks and recover the measured sister / same-branch / unrelated spreads with the same tools.
  - **Caveats to handle**: flavour leaking into pace on a shared base; saturation on long spans (Proto-Malayo-Polynesian ×0.06) and data problems (Greek learned words, Kartvelian) inflating the unrelated level; shared history among sisters.
  - Word replacement, irregularity and borrowing clocks: no data yet; keep them tied to the same scheme or measure separately (retention data, see "Word replacement measured").
- **Saturation, properly.** Treat each sound-in-context as a continuous-time Markov chain whose rates are the table's (Q_ab = h_a · o_ab), and fit it by maximum likelihood on all edges at once, the predicted endpoint being exp(Q·t), as phylogenetic substitution models do. Short edges then pin down direct rates and long edges multi-step paths. Direct check first: Old English > English against Old English > Middle English > English composed.
- **Tone, ejectives, implosives, clicks, phonation.** Add them as features (phonology, renderer, eSpeak mapping), stop dropping them on import, and measure them where pairs exist (Old Georgian ejectives; tonogenesis from Middle Chinese > Mandarin and Cantonese, or Vietnamese).
- **Pasted lists: an optional third field**, the meaning's field (`meaning = form = field`), so pasted words of your own get the right stability and borrowability instead of defaulting to "farming and household".
- **Index Diachronica branch list.** The hand-made list matching a language to its branch's Index Diachronica histories (for the Auto change profile) could come from Glottolog instead. It only weights the hand-written leftovers now.
- **Grammar measured like sound** (expands step 7): transition rates of word-order and marking features fitted on family trees (Grambank, WALS on Glottolog trees, as continuous-time Markov chains), families' flavours, a typological profile with the pull toward it, and grammaticalization paths with rates (World Lexicon of Grammaticalization, Universal Dependencies).
- ~~**conlang's remaining contributions**~~ (done 2026-12-01: the fallback voice was removed, meaning shifts come from DatSemShift, and the homophone factor is measured on IE-CoR, 1.75 with a wide interval, MEASURED.md section 14; conlang's license notice is removed).
- **Word replacement measured**: retention rates by meaning from cognate data (IE-CoR, Lexibank) in place of the field values, `lexRate` and the `1.7 − 1.6 s` mapping.

**Known data caveats**: Old Javanese (6% of sounds changing in 1,100 years, likely literary spelling); Old Galician-Portuguese's sisters read by two transcription systems; Ancient Greek > Greek keeps learned words; single-daughter families can't be bootstrapped inside.
