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
- *Next:* more edges (Latin > Romance, Old Norse > Scandinavian), Middle English spelling rules for entries without IPA, then fitting rates and profiles.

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
