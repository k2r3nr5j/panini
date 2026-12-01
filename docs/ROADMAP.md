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
- **Meaning-shift pathways with real frequencies** (CLICS³, DatSemShift), replacing the hand-made list of about 40.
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
- **Long runs degenerate.** After 14,000 years from English, a family showed runs like *jjj*, most words converging on one shape (C + jjje for *beard*, *chin*, *neck*, *head*), function words collapsing into near-homophones (*jji*, *sji*, *bji*), and vowels reduced to i/e/ə. Nothing in Panini keeps a language well-formed over the long run: balanced syllables, a spread of vowels, distinct function words. Candidate checks for the validation step: runs of identical sounds, homophony among common words, vowel-space spread.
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

## Where things stand (2026-11-30, end of session) — start here

Branch `measured-changes` (not pushed, not merged). The full model, every constant and every test result: **docs/MEASURED.md** (sections 1–11).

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
2. **Penetrance**: measure how far changes spread through the vocabulary (separating transcription noise and coarse contexts), make changes partial and let penetrance grow or stall over time; check whether test 2's gap (0.27 vs a ceiling of 0.16) shrinks.
3. **Word renewal** (the remaining homophony: 28% of core words after 14,000 years against 0–12% in real languages).
4. **Profile breadth**: lexicons from outside Eurasia (Lexibank) for the state profile; implicational patterns beyond correlations.
5. Long forecasts: OU drift of the profile's target, saturation correction for long edges, softening rejection into partial penetrance.
6. Grammar change from data (Universal Dependencies treebanks; World Lexicon of Grammaticalization).

**Known data caveats**: Old Javanese (6% of sounds changing in 1,100 years, likely literary spelling); Old Galician-Portuguese's sisters read by two transcription systems; Ancient Greek > Greek keeps learned words; single-daughter families can't be bootstrapped inside.
