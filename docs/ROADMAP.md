# Roadmap

What's planned for Panini, in the order we intend to build it. Steps 1–4 are agreed; the order after that is decided once they are done. Nothing here is implemented yet. Each step lists what it depends on.

---

## 1. Starting language picker and bigger vocabulary

**Done (2026-11-30):** see CHANGELOG. "Keep evolving after the run" was also done that day. Ancient languages added the same day (IE-CoR, Sagart et al., ACD). Still open: living languages outside Eurasia (no Austronesian or African ones yet), ancient Semitic languages (the only dataset, kitchensemitic, is non-commercial), Egyptian, Sumerian, and Middle Chinese.

- **A dropdown of starting languages** to replace "PIE / Latin / random", with fuzzy search. Modern languages are included, so you can ask how English or Japanese might sound 2,000 years from now.
  - Each modern language shows a flag. A language isn't a country, so we need a rule for which flag to show (usually the country with the most speakers), plus care with politically sensitive cases.
  - Extinct and reconstructed languages get original emblems.
  - "Random language" stays as an option.
- **More vocabulary.** Grow from about 150 meanings to roughly 500–1,000, enough to build everyday sentences.
- **Candidate sources:**
  - NorthEuraLex: 107 Eurasian languages, about 1,000 concepts, phonetic transcriptions, CC-BY.
  - Lexibank/CLDF datasets for other regions, for example ABVD for Austronesian.
  - Concepticon, to line glosses up across sources.
  - eSpeak spelling-to-IPA, to fill gaps.
  - Check each license before importing.
- **Scope for now:** the expanded vocabulary and grammar go to random languages and the built-in starting languages (PIE, Latin and those added later). Pasted and word-by-word input keeps today's flow.


## 2. Grammar and sentences

**Layer 1 done (2026-11-30):** settings, markers, change over time, the sentence box and the Grammar tab (see CHANGELOG and MODELS.md section 10). Open:
- **Real marker forms.** No dataset gives them in IPA. Candidates: plural and past endings derived from UniMorph inflection tables (orthographic, CC-BY-SA, about 170 languages) and converted with eSpeak; articles, particles and adpositions from Wiktionary data (kaikki.org, CC-BY-SA).
- Layer 2 below: affixes that fuse with their words, paradigms and analogy.

**Goal:** a box where you type a sentence and see it in every language on the tree.

**Three layers, in increasing difficulty:**

1. **Sentence input and word order** (moderate).
   - Parse simple English sentences into meanings plus features: tense, number, person, negation, questions.
   - Each language carries grammar settings: word order, adjective position, prepositions or postpositions, how plural, past and negation are marked.
   - These settings are inherited at splits and change rarely, with frequencies and transition rates from WALS-based studies such as Dunn et al. 2011 and Maurits & Griffiths 2014.
   - Random languages draw their starting grammar from typological frequencies. PIE and Latin need a hand-written grammar sketch.
2. **Morphology that evolves** (hard: the core work).
   - Affixes are stored forms that go through sound change *attached to their stems*. This needs morpheme boundaries tracked through every rule. Then, for example, final-vowel loss can wipe out case endings.
   - Grammaticalization creates new grammar from words, with pathways from Kuteva et al., *World Lexicon of Grammaticalization*:
     - "go" → future
     - "one" → indefinite article
     - demonstrative → definite article
     - a free word → clitic → affix
   - Analogy evens out irregular paradigms.
   - The emergent payoff: as endings erode, word order stiffens.
3. **Coverage of arbitrary English** (open-ended). Supported: simple clauses with pronouns, adjectives, tense, plural, negation and questions. Anything else is flagged or glossed word-for-word.

*Depends on:* step 1 (vocabulary).


## 3. Wider sound change catalog

**Done (2026-11-30):** all eight are in the catalog (see CHANGELOG).

General change types common outside Indo-European, so Austronesian- and Dravidian-like histories become possible. Each fires in any language that has the right sounds:
- consonant merger with the nearest sound (l/r, Proto-Austronesian \*C/\*t, Dravidian ḻ > ɭ/j/ɾ)
- metathesis, including Telugu–Kui consonant fronting (CVṭ- > ṭV-)
- an added final vowel (Telugu and Kannada -u, Malagasy -a)
- vowel height harmony: i and u lower to e and o before a following a
- word-initial p > f > h (Kannada p- > h-)
- k > ʔ and t > k everywhere (Polynesian)
- retroflexion of coronals next to r or retroflex sounds
- prenasalized stops (ᵐb ⁿd, Oceanic); this one needs a new feature in `phonology.js`


## 4. Data-driven templates (replaces "change profiles")

**First part done (2026-11-30):** profiles from Index Diachronica counts, Dirichlet draws with a strictness setting, and follow-on boosts (see CHANGELOG). Open: semantic pathway frequencies (CLICS³, DatSemShift); profiles weighted by where in a word a change applies; finer vowel classification.

A template is a family's statistical profile of change: Indo-European, Austronesian, Dravidian … or **Random**, which works like today's catalog.

- **Base rates:** how often each change type happens at all.
- **Conditional rates:** how much more or less likely change Y is after change X. Some of this already emerges, because rules are built from the sounds a language currently has (palatalization creates t͡ʃ, which makes deaffrication possible). The table would add the rest.
- **Semantic pathways with real frequencies:**
  - CLICS³ (meanings that share a word across languages), CC-BY
  - DatSemShift, a database of attested meaning shifts
- **Run-to-run variation:** each run draws its own proportions around the template from a Dirichlet distribution. That is what you get by drawing each pathway's weight from a gamma (chi-square) distribution and normalizing.
  - "Strictness" in advanced settings is the Dirichlet concentration: high keeps runs close to the template, low lets them wander.
  - The draw seeds the root's inherited tendencies, so daughters start with the lean and drift from it.
- **Data reality:**
  - Base rates can be compiled: Kümmel 2007, *Konsonantenwandel*; Brown, Holman & Wichmann 2013, "Sound correspondences in the world's languages"; family handbooks such as Ringe for Germanic, Blust 2009 and Krishnamurti 2003; *Index Diachronica* for examples (license to check).
  - Conditional rates aren't published as such. We would estimate them by coding the ordered changes of documented branches and counting what follows what. The samples are small, so estimates get smoothed toward the base rates.
  - Indo-European is by far the best documented.
- *Depends on:* step 3 for non-Indo-European templates.


---

## After that (order to be decided)

### Richer sound system: tone, stress, emphatics, ejectives

Needed before Kra-Dai and Proto-Semitic templates, and so imported languages stop losing these on the way in (see `docs/MODELS.md` section 9).
- **Tone** as a feature of syllables, with change types for tonogenesis (tones from lost final consonants or initial voicing) and tone splits and mergers.
- **Real lexical stress** instead of one fixed rule per language, so Russian or English stress can sit where it really does.
- **Emphatic consonants:** pharyngealized and velarized sounds, with emphasis spreading to vowels.
- **Ejectives**, with typical changes (ejective > glottalized > plain).
- Then re-import NorthEuraLex keeping all of these.

### Merging languages

- **Contact between branches:** convergence and the wave model, using the existing borrowing and language-shift machinery between living lineages instead of only from an outside language.
- **Mixed languages:** a node with two parents, which turns the tree into a network.
  - With grammar in place, a mixed language can take vocabulary from one parent and grammar from the other, as Michif and Media Lengua do.
  - Without grammar, mixing is limited to vocabulary and sounds.
- *Depends on:* grammar and sentences (step 2) for the full version.


### Conversations

- On the explore screen (after the tree), a speaker icon plays a short dialogue in the selected language.
- **Stock scenes:** a warrior and a king, a spaceship and mission control. You can also write your own.
- Two distinguishable voices per scene.
- *Depends on:* grammar and sentences (step 2) and voice output.

### Voice output and input (works today; this is polish)

- **Voice audition.** Compare natural-sounding Piper voices (male and female pairs in English, German, French and Hindi) against eSpeak by ear, then switch to the winner. Reference: `dukky/ipa-speaker`, which feeds IPA to Piper in the browser.
- **Microphone input.** Record a word and get a rough IPA draft to correct.
- *Depends on:* nothing. Conversations need at least two distinguishable voices.


---

## Later

- **Map simulator:** geography drives splits, extinction and contact instead of constant rates (see `docs/MODELS.md`, section 9).
