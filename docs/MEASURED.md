# The measured change model

How Panini measures sound change from real ancestor–descendant word pairs, builds a table of change probabilities from them, and draws its sound changes from that table. Every step, constant and choice is listed here, with the reason for it. Constants marked *chosen* were set by judgment, not fitted; *fitted* ones were estimated from data, and the section says how.

The pipeline, in order:

| Step | Tool | Output (all in `raw/`, gitignored, except the last) |
|---|---|---|
| 1. Word pairs | `tools/extract-pairs.js` | `raw/pairs/<edge>.json` |
| 2. IPA | `tools/pairs-ipa.mjs`, `tools/espeak-node.mjs` | the same files, with IPA |
| 3. Alignment, correspondences, events | `tools/measure-changes.js` | `raw/pairs/correspondences.json`, `events.json` |
| 4. The change table | `tools/build-change-table.js` | `src/changetable.js` (CC BY-SA 4.0) |
| 5. Drawing changes in the simulator | `src/tablechange.js`, `engine.js` | — |

`tools/change-table.js` prints the table for inspection (`node tools/change-table.js Latin k`).

---

## 1. Word pairs (`tools/extract-pairs.js`)

**Source.** English Wiktionary, in kaikki.org's machine-readable extracts (CC BY-SA 4.0), one file per ancestor language, in `raw/wiktionary/`: Old English, Middle English, Latin, Old Norse, Proto-Finnic, Proto-Turkic, Proto-Malayo-Polynesian; and since the second round, Sanskrit, Prakrit, Ancient Greek, Old Irish, Middle Irish, Middle Welsh, Old East Slavic, Old Polish, Old Czech, Old Armenian, Old Spanish, Middle High German, Middle Korean, Old Georgian and Old Japanese.

**Third round** (the language list is read from kaikki.org's index, every proto-language and old stage with at least 400 senses): recorded ancestors Old Galician-Portuguese, Old Anatolian Turkish, Old Tupi, Old Javanese; reconstructed ancestors Proto-Germanic, Proto-West Germanic, Proto-Slavic, Proto-Celtic, Proto-Iranian, Proto-Sami, Proto-Samoyedic, Proto-Permic, Proto-Japonic, Proto-Ryukyuan. About 81,000 more pairs. Dropped in this round: Proto-Bantu (descendant lists mostly unlabelled, under 20 per language), Proto-Sino-Tibetan (only Tibetan, Burmese and Chinese above 150, each needing its own reading system), Old Khmer (Wiktionary's Khmer romanization is a letter-by-letter transliteration, not pronunciation, and eSpeak has no Khmer), Old Persian (too few), Proto-Italic (its Latin descendants lack vowel length marks, which would look like change), Proto-Uralic, Proto-Balto-Slavic and Proto-Indo-Iranian (very deep, with old or reconstructed daughters), Proto-Brythonic (mostly duplicates Proto-Celtic's Welsh), Old Dutch and Middle French (need spelling tables).

**Candidates tried and dropped** (`tools/survey-wiktionary.py` reports each file's lemmas, IPA, romanizations and descendant languages): Old Turkic (14 entries with descendants), Ge'ez (27), Old Uyghur (95 Western Yugur), Classical Nahuatl (descendants spread over a dozen varieties, at most 43 each), Pali as an ancestor (its descendants are loans into Thai, Khmer, Burmese). Kept for later, as they need spelling-to-sound tables: Old French, Old High German, Middle Dutch, Old Swedish, Old Saxon, Old Frisian, Old Occitan (Wiktionary IPA on 3–15% of entries). No eSpeak voice: Manx, Tigrinya, Frisian, Low German, Occitan, Faroese, Galician. kaikki.org has no Old Portuguese file.

**Only sounds.** The table measures how the sounds of inherited words changed. Grammar (word order, case and tense marking) isn't in it; endings that differ between ancestor and descendant (Latin *montem* > Spanish *monte*) count as sound change, a known source of noise.

**Why ancestor entries.** Each ancestor entry lists its descendants in a tree (Latin *centum* → Old French *cent* → French *cent*). Reading the ancestor files gives the pairs without the far larger daughter files (English alone is 3.4 GB).

**Which entries.** Lemmas only: parts of speech noun, verb, adjective, adverb, numeral, pronoun, preposition, conjunction, determiner, particle, postposition, interjection, with at least one sense that isn't a form of another word (*chosen*: inflected forms would repeat the same change many times).

**Which descendants.** A descendant is skipped, with everything below it, when its tags match *borrowed, learned, calque, reshaped (by analogy), uncertain, influenced, remodelled, rebuilt, analogy, possibly, misspelling, hapax, superseded* (*chosen*: only regular inheritance measures sound change). Wiktionary doesn't mark every learned word, so some slip through; they barely change and make a branch look slightly conservative.

**Edges.**
- Old English → Middle English → English: one Middle English descendant per Old English word, the one that has its own Middle English entry (the headword, which usually has IPA), else the first listed. Wiktionary lists spelling variants (*word, vord, weord …*) as separate descendants. Middle English → English: the first English descendant of each Middle English entry.
- Other edges (`tools/edges.js`): every daughter word found anywhere below the ancestor, through subgroup labels (Oghuz, Proto-Philippine) and intermediate stages (Old French), the first per ancestor word and daughter language.
- **Sanskrit: only through a Middle Indo-Aryan stage.** Wiktionary lists learned Sanskrit borrowings (*tatsamas*, Hindi *viśva*) directly under the Sanskrit word, untagged, beside the inherited words. A modern Indo-Aryan word counts only if its path passes through Pali, a Prakrit or Apabhramsa (`via` in `tools/edges.js`); Pali and Prakrit themselves are daughters too. This cut Sanskrit > Hindi from 851 pairs to 539.
- **Ancient Greek > Greek** has no middle stage to filter on, and Modern Greek keeps many learned words; its daughters' words look less changed than the inherited vocabulary is.
- **Branches.** Related ancestors form one branch: Romance (Latin, Old Spanish, Old Galician-Portuguese), Germanic (English, Old Norse, Middle High German, Proto-Germanic, Proto-West Germanic), Indo-Aryan (Sanskrit, Prakrit), Celtic (Old Irish, Middle Irish, Middle Welsh, Proto-Celtic), Slavic (Old East Slavic, Old Polish, Old Czech, Proto-Slavic), Uralic (Proto-Finnic, Proto-Sami, Proto-Samoyedic, Proto-Permic), Turkic (Proto-Turkic, Old Anatolian Turkish), Japonic (Old Japanese, Proto-Japonic, Proto-Ryukyuan), Malayo-Polynesian (Proto-Malayo-Polynesian, Old Javanese); each other ancestor is its own. The held-out test (section 7) leaves out a whole branch, so a close relative can't stand in for the family tested.
- **Attested or reconstructed.** Edges from a recorded ancestor are marked `attested`; only they are used to fit and test (section 2, circularity). Reconstructed ancestors still contribute cells to the table.
- An edge needs at least 150 pairs to be measured (*chosen*). Hawaiian (14) is left out. Wiktionary's "Norwegian" and "Norwegian Bokmål" are merged.

**Dates** (*chosen*, rough midpoints of scholarly estimates; rates inherit their uncertainty). Third round: Old Galician-Portuguese 1250, Old Anatolian Turkish 1300, Old Tupi 1600, Old Javanese 900, Proto-Germanic 500 BCE, Proto-West Germanic 400, Proto-Slavic 600, Proto-Celtic 800 BCE, Proto-Iranian 1500 BCE, Proto-Sami 0, Proto-Samoyedic 500 BCE, Proto-Permic 800, Proto-Japonic 500 BCE, Proto-Ryukyuan 1000. Earlier rounds: Old English 900, Middle English 1400, Latin 100, Old Norse 1200, Proto-Finnic 0, Proto-Turkic 500 BCE, Proto-Malayo-Polynesian 2500 BCE; Sanskrit 500 BCE (Classical), Pali 300 BCE, Prakrit 300, Ancient Greek 400 BCE (Attic), Old Irish 800, Middle Irish 1100, Middle Welsh 1300, Old East Slavic 1100, Old Polish 1400, Old Czech 1300, Old Armenian 450, Old Spanish 1200, Middle High German 1200, Middle Korean 1450, Old Georgian 500, Old Japanese 750; modern languages 2000.

## 2. IPA

- **Old and Middle English, Latin:** Wiktionary's own transcription. The first one given, preferring a phonemic /…/ one; for Latin, the Classical one (listed first). Optional sounds in parentheses are kept (Chaucerian final -e).
- **Latin, a second time, with eSpeak NG** (voice `la`, Classical rules), reading the headword with its macrons (*vīnum*), so that both sides of a Latin pair can come from one transcription system. Where both exist, this version is used (sections 3–4).
- **Proto-languages and Old Norse:** converted from their notation by letter tables in `tools/edges.js` (Old Norse normalized spelling; Proto-Finnic, where doubled vowels are long; Proto-Turkic; Proto-Malayo-Polynesian with the Austronesian Comparative Dictionary table that `tools/import-ancient.js` already used).
- **Wiktionary's own IPA** for Sanskrit, Ancient Greek (the first, Attic, transcription), Old and Middle Irish, Middle Welsh, Old East Slavic, Old Polish, Old Czech, Old Spanish, Middle High German and Middle Korean. Entries without IPA are dropped (37% of Old Irish, 40% of Middle Korean).
- **Romanization tables** (`tools/edges.js`), from the romanization Wiktionary gives with each entry: Old Armenian (Hübschmann–Meillet; ʻ is aspiration), Old Georgian (national system; ejectives written plain, as Panini has none and eSpeak's Georgian drops them too), Old Japanese (type-B vowels ï ë ö as ɨ ə ɵ), Prakrit and Pali (IAST).
- **IAST in Wiktionary's Sanskrit conventions.** A first IAST table wrote short *a* as a, *ā* as aː, *c* as t͡ʃ and dentals as t̪, where Wiktionary's Sanskrit IPA writes ɐ, ɑː, t͡ɕ and plain t. Every Sanskrit > Pali or Prakrit pair then differed by notation alone (consonants 0.78, vowels 0.29 per sound); matched, 0.65 and 0.21, the rest being real Middle Indo-Aryan change (*dharma* > *dhamma*). *Chosen*: write a table in the conventions of the other side's source.
- **Third-round tables** (`tools/edges.js`): one shared table for scholarly transcriptions (č š ž ǯ ŋ ń ś ć ä ö ü å, macrons as length, ë as ə; *y* is j where the convention is Latin-based, ɨ in Russian-based transliterations of Samoyedic, Permic and Kildin Sami words), with stress and tone accents removed; on top of it Proto-Slavic (yers ь ъ as short ɪ ʊ, ě as æː, ę ǫ nasal, a i u y long), Proto-West Germanic (þ ƀ ǥ, hw, nasal vowels), Proto-Celtic (φ as ɸ), Proto-Iranian (the laryngeal H dropped, ć ȷ́ as t͡s d͡z), Proto-Sami (ë as ə). Spelling tables for daughters eSpeak can't read: Sami (á is a letter; doubled vowels long; Skolt's ʹ after a vowel, a palatalized syllable, is lost since Panini can't attach it to a syllable), Javanese and Balinese romanization (plain e is ə), Nheengatu (y is ɨ, x ʃ), Galician (x ʃ, z and c before e i θ), Ryukyuan languages through the Japanese romanization table, Pashto and Central Kurdish from Wiktionary's romanization. Old Anatolian Turkish from its Turkish-style romanization. Stress marks on Slavic words (ру́да, vȁda) are removed before eSpeak reads them.
- **Daughters by spelling table**: Japanese from Wiktionary's Hepburn romanization (eSpeak can't read kanji); Tagalog; Pali and Prakrit by IAST. Where a daughter has a romanization, the table reads it.
- **Modern languages:** eSpeak NG (the build vendored in `vendor/espeak-ng`, run under Node; text to IPA only, no audio). British English voice for English. Tagalog, which eSpeak lacks, by a spelling table. A word eSpeak reads in another language's rules is dropped.
- Pairs whose IPA Panini's parser can't read completely are dropped (under 10% on every edge).

**Transcription noise.** Two systems describing the same word differ a little. For Latin, Wiktionary's IPA and eSpeak's, aligned as in section 3, differ by 0.12 per sound (consonants 0.05, vowels 0.10), against about 1.0 of real change to Romance: about 90% of the Latin signal is real. For the English edges the two sides come from different systems and the offset is larger; it isn't measured yet.

**Circularity.** Proto-forms were reconstructed from these same daughters, so they sit closer to them than a real ancestor would (Proto-Finnic → Finnish: only 61% of words changed in about 2,000 years). The proto-language edges are kept in the table but are not used to fit or test anything.

## 3. Alignment and correspondences (`tools/measure-changes.js`)

**Alignment.** Needleman–Wunsch on Panini's own segments, cost:
- substitution: Panini's feature distance (`Ph.distance`, also used for loanword adaptation); a vowel against a glide (i ~ j, u ~ w) 1.2; a vowel against another consonant is not allowed (99);
- insertion or deletion: 2.2 (*chosen*: above most single-feature changes, below two);
- one vowel to two segments (diphthongization) or the reverse (monophthongization): the closer of the two distances + 0.6 (*chosen*), so ME *tiːm* > *taɪm* reads as one change.

LingPy's SCA alignment was the plan; Panini's own feature distance was used instead, so alignment and simulation judge sounds the same way.

**Context of a sound** (`ctxOf` in `src/tablechange.js`, shared with the simulator): the class of the segment before and after it, each one of # (word edge), C (consonant), F (front vowel or j), V (other vowel), written `before_after`; a stressed vowel is marked `'`. So `C_F` is "after a consonant, before a front vowel". *Chosen*: the classes that condition the commonest changes (palatalization before front vowels, lenition between vowels, loss at word edges, reduction in unstressed syllables). A first version used only position (initial, final, between vowels …) and blended Latin k before a/o/u, which stays, with k before e/i, which palatalizes.

**Correspondences.** For every ancestor sound in every context: how many times it occurs (its *opportunities*) and how often it becomes each outcome (another sound, a diphthong, or ∅). These are the raw counts the table is built from.

**Regular change events** (used for the rule counts and the method checks, not for the table): per ancestor sound and coarse environment, an outcome other than the sound itself shown by at least half its words and by at least 5 words is one event; unconditioned only if it holds in every environment with at least 5 words. Events of the same Panini change type in the same environment count as one rule, as Panini cuts its rules (f > v, s > z, θ > ð between vowels is one intervocalic voicing). Each event is classified with the classifier Index Diachronica uses (`tools/classify-change.js`), except that a vowel becoming ə where unstressed is reduction.

**Method check.** The same measurement run on Panini's own output, where the true rules are known: it over-counts rules by about 1.4× on short spans and under-counts on long ones (saturation), and reports 5–17% irregularity where the truth is 3%.

## 4. The change table (`tools/build-change-table.js` → `src/changetable.js`)

A **family** here is the ancestor of a set of edges: 35 of them, from Latin (6 Romance daughters), Sanskrit (12) and Proto-Japonic (12) to single-daughter ones such as Old Armenian (section 1). **all** pools them.

For each family and each cell (sound, context):
- **Hazard h**, the chance per century that the sound changes in that context. Each daughter gives `−ln(share unchanged) / centuries`, a constant hazard; the share unchanged is floored at 0.03 (*chosen*) so a cell where everything changed doesn't give an infinite rate. The family's hazard is the plain mean over its daughters: each daughter is one witness, so Italian's 6,700 pairs don't outvote Romanian's 3,000.
- **Outcomes o**, what the sound becomes when it changes: each daughter's shares among its changed words, averaged with weight √(changed words) (*chosen*: between one-vote-per-daughter and one-vote-per-word).
- **Pooling.** Both are shrunk toward the all-families value of the same cell, with the cell's opportunities against a prior weight of 10 (*chosen*): a cell with 10 opportunities is half its own data, half the pool. "all" is the plain mean over the families that have the cell, shrunk toward the mean hazard of its kind of sound (consonant or vowel).
- **Macro-families.** Indo-European, the one macro-family with several measured branches, gets a table of its own: the plain mean over its 21 families, shrunk toward all families like a family. It is the base for invented Indo-European patterns (section 12).
- **Pruning.** Cells with fewer than 5 opportunities are dropped, outcomes under 5% of a cell's changes, and all but a cell's 6 likeliest outcomes (*chosen*, to keep the file small and drop alignment noise).

**Saturation** (no correction yet). The hazard −ln(share unchanged)/t is right for "changed at least once", even if a sound changed several times. What long edges get wrong is different: a sound that changed and changed back (A > B > A) counts as unchanged, so the hazard is too low; a chain (A > B > C) is recorded as one direct change, so the outcomes are wrong; the 3% floor caps the fastest cells; and a sound's context can itself change over the span. The accurate treatment is a continuous-time Markov chain fitted on all edges at once, as in phylogenetic substitution models (ROADMAP, "Also noted"). The pace fit (section 6) absorbs part of the bias on average, not cell by cell.

## 5. Drawing changes in the simulator (`src/tablechange.js`, `soundChangeStep` in `engine.js`)

**Which table.** "Sound changes like" picks a family table. Auto uses the closest measured family of the starting language (`autoTable` in `src/ui.html`: Romance and Italic use Latin; North Germanic, Old Norse; Indo-Aryan, Sanskrit; Slavic by subgroup, and so on). A language with no measured family, or an invented one, gets an **invented family pattern** (section 12), drawn around the Indo-European table for an Indo-European language and around all families otherwise. The averaged tables ("Indo-European (average)", "All measured families (average)") stay available. "Hand-written changes only" turns the table off and gives the old catalog back. The engine's default without the page is an invented pattern around all families (`synthetic`).

**Each century, in each living language:**
1. **Opportunities.** Every (sound, context) the lexicon has. A two-sound input (a diphthong: vowel + vowel or glide) counts only if the table has it as an input.
2. **Firing.** Each cell fires with probability `1 − e^(−h · s)`, where h is its hazard and `s = tableScale × e^(x_sound) × (1 + burst)`: the fitted pace (below), the lineage's sound clock (MODELS.md section 7), and the extra changes of a burst after a split. A sound fires at most once per century; its first cell in lexicon order that fires seeds the rule.
3. **Outcome.** Drawn from the cell's outcome shares.
4. **Reach.** The rule also covers each of the sound's other contexts with probability `min(1, p′ / p)`, where p and p′ are the chance of that same outcome in the seed context and the other one (`share × (1 − e^(−h))`). So k > t͡ʃ spreads to every context before a front vowel, where it is as likely, and almost never to contexts before back vowels. *Chosen*: real rules cover a natural set of contexts; this lets the data say which.
5. **Voicing partner.** For an obstruent, its voicing partner (k ~ g) joins the rule, in the same contexts, with the outcome's voicing flipped (t͡ʃ ~ d͡ʒ), if the partner's own cell gives that outcome at least 0.25 times as often as the seed's (*chosen*). Real changes usually hit a natural class; this extends a rule only where the table shows the partner doing the same.
6. **Applying.** Left to right through each word, all matches at once; a vowel's stress passes to the first vowel of its outcome; then stress is reassigned by the language's stress rule, as for every change. Irregularity (3% of words escape, MODELS.md section 3.2) applies; a word never loses its last vowel.
7. **No acceptance filter.** Table rules skip the homophone brake and the PHOIBLE pull of MODELS.md sections 3.4 and 3.6 (*chosen*): the measured outcomes already include whatever real languages do about mergers and rare sounds, and filtering again would count it twice.

**Back-off** for a sound or context the family's table lacks: the all-families cell; else the nearest measured sound in the same context within feature distance 2.5, with its outcomes carried over by their feature difference (k > t͡ʃ becomes g > d͡ʒ) and its hazard × 0.7 (*chosen*: borrowed evidence counts for less); outcomes that don't make a plain IPA symbol are dropped. Invented languages lean on this most.

**The hand-written catalog, for what the table can't express.** The table sees one sound at a time in a one-sound context, so it can't express two sounds fusing (vowel + nasal > nasal vowel, r + t > ʈ, nasal + stop > ᵐb), changes conditioned two sounds away (umlaut, height harmony), stress, metathesis, chain shifts, insertions, or the PIE-specific laryngeal changes. These 19 catalog types stay: degemination (restored in the third round, section 10), stress shift, metathesis, umlaut, the long-vowel chain shift, height harmony, prothesis, an added final vowel, final epenthesis, cluster assimilation, nasal assimilation, compensatory lengthening, syllabic resonants, guttural coloring, guttural vocalization, retroflexion, prenasalization, vowel nasalization, satem. They make up 7.2% of the classified Index Diachronica rules (558 of 7,758), so each century their number is Poisson with mean `expected table firings × 0.072 / 0.928`, keeping that share. Among themselves they are weighted as before (the starting language's Index Diachronica profile, with the strictness setting). The leftover-sound clean-up (MODELS.md section 3.5) still runs.

## 6. Fitting the pace (`tools/fit-table.js`)

**The one fitted number: `tableScale` = 0.10** (third round, 25 attested groups; 0.11 after the second round, 0.09 after the first). The hazards say how fast each cell changes relative to the others. But one real rule touches many cells at once (k before e, before i, after a vowel …), and the data credits each of them with the rule's rate; a firing cell then recruits the others (reach, voicing partner). So the scale is roughly 1 / (cells per rule), and has to be fitted.
- **Data.** Every group of attested edges: one ancestor over one span (Old English > Middle English and Middle English > English are two groups; Sanskrit > Pali, > Prakrit and > modern languages are three): 21 groups since the second round. Proto-languages are excluded (section 2, circularity).
- **Simulation.** From the ancestor's own words (the first 1,500 that have a daughter), for the real span: one lineage, no splits, no word replacement (the real pairs are inherited words only), no contact, the family's own table.
- **Score.** Measured exactly as the real pairs (section 3): distance per ancestor consonant, per ancestor vowel, and share of sounds unchanged, against the mean of the real daughters; the sum of squared absolute errors, every group weighted equally. *Chosen*: the first round used relative errors, but with families whose real change is tiny (Old Spanish vowels 0.10 per sound) a small miss becomes a huge relative one and those few groups decided the fit.
- **Third round** (25 groups): total error 0.08: 4.64, 0.10: 4.01, 0.11: 4.11, 0.12: 4.94, 0.14: 5.60; set to 0.10. The new attested groups: Old Galician-Portuguese best 0.10, Old Anatolian Turkish 0.10, Old Tupi 0.12, Old Javanese 0.12. *Caveat:* Old Javanese > Javanese keeps 94% of sounds unchanged over 1,100 years, implausibly few changes; Wiktionary probably lists modern words in conservative literary spelling. It stays in, flagged.
- **Search** (second round). A grid, 3 seeds per value. Total error: 0.06: 5.6, 0.08: 3.9, 0.09: 3.7, 0.10: 3.7, 0.11: 3.1, 0.12: 3.6, 0.13: 3.8, 0.15: 5.6; seed noise about ±0.5. The minimum lies between 0.10 and 0.12. First round (Latin and Old Norse only, relative errors): 0.09.
- **Families differ.** The best scale per group ranges from 0.06 (Old Armenian, Old Spanish, Old Japanese) to 0.15 (Middle Korean, Old Czech, Sanskrit > modern, Prakrit). One global pace is a compromise; a family's own table carries its relative speed but not all of it.

## 7. Validation

**A correction first.** An earlier comparison (the "words changed" and consonant/vowel figures in the roadmap's pilot notes) let simulated languages replace words, while the real pairs contain only inherited ones. Replaced words count as wholly changed, which inflated Panini's distances, especially for vowels. With word replacement off, the old hand-written catalog matches Latin > Romance well on the overall measures, and the claim that Panini changed vowels twice as much as real languages does not hold.

**Latin > Romance, 19 centuries** (`tools/fit-table.js --family Latin`, 4 seeds, scale 0.09). Overall error is the fit score above. The cell measures compare, for each Latin sound in each context with at least 20 opportunities per daughter, the share unchanged (mean absolute gap) and, where it changes, how much of the simulated outcome goes where the real daughters' outcomes went (overlap):

| model | overall error | cell gap in share unchanged | outcome overlap |
|---|---|---|---|
| ceiling: one real daughter against the other five | — | 0.15 | 53% |
| table, Latin included (in sample) | 0.063 | 0.29 | 41% |
| table without Latin (held out: `build-change-table.js --without Latin`) | 0.110 | 0.35 | 32% |
| hand-written catalog | 0.020 | 0.39 | 31% |

- In sample, the family table gets clearly closer to how real Romance changed, sound by sound.
- Held out, the pooled table of the other five families is barely better than the catalog cell by cell and worse overall (too little consonant change, too much vowel change). Five families are not yet a good prior for a sixth.
- Every model is far from the ceiling; that gap is what the model still misses.

**All attested families, second round** (`tools/heldout.js --scale 0.11 --seeds 3`; 21 groups). *Held out* now leaves out the family's whole branch (section 1), which is stricter than the first round, where Old Norse was tested with English still in the table. The ceiling exists only for groups with three or more daughters.

| mean over groups | overall error | gap in share unchanged | outcome overlap |
|---|---|---|---|
| ceiling (5 groups: Latin, Old Norse, Sanskrit > modern, Prakrit, Old East Slavic) | — | 0.15 | 52% |
| in sample: the family's own table | 0.146 | 0.27 | 45% |
| held out: the pooled table without the family's branch | 0.441 | 0.39 | 23% |
| hand-written catalog | 0.589 | 0.44 | 21% |

- **A family's own measured table comes close to the ceiling** on where changes go (overlap 45% against 52%), less so on how often sounds stay unchanged (0.27 against 0.15).
- **For a branch the table hasn't seen, the pooled table is only a little better than the catalog** (gap 0.39 against 0.44, overlap 23% against 21%). Fifteen more ancestors didn't change that: averaging other families' exact outcomes cell by cell is a weak guess for a new family. What carries over between families is more likely general tendencies (voiceless stops voicing between vowels, k palatalizing before front vowels) and their rates than the exact outcomes; that is the next thing to model.
- Groups where held out does worst: Old Georgian, Old Armenian, Old Spanish, Old Norse, English (overall error 0.7–1.6), mostly families that changed much less (Georgian, Armenian, Spanish since 1200) or much more than the pool.
- The full per-group table is printed by the tool.

**Third round** (`tools/heldout.js --scale 0.10`; 25 groups in 13 branches; branch bootstrap, `tools/bootstrap-tests.js`, 5,000 replicates):

| | overall error | gap in share unchanged | outcome overlap |
|---|---|---|---|
| ceiling (5 groups) | — | 0.16 (0.13–0.23) | 53% (52–54) |
| in sample | 0.142 (0.105–0.186) | 0.27 (0.23–0.29) | 43% (37–50) |
| held out | 0.521 (0.314–0.829) | 0.43 (0.40–0.46) | 22% (17–26) |
| catalog | 0.584 (0.330–0.923) | 0.45 (0.41–0.49) | 22% (16–27) |
| held out − catalog | −0.063 (−0.172 to 0.065) | −0.02 (−0.06 to 0.02) | 0% (−4 to +4) |
| in sample − held out | **−0.379 (−0.666 to −0.186)** | **−0.16 (−0.21 to −0.12)** | **+21% (16 to 29)** |
| in sample − ceiling | — | **+0.14 (0.10 to 0.24)** | **−9% (−12 to −3)** |

With 35 families the pooled table is no longer distinguishable from the hand-written catalog for an unseen branch, on any measure. More data does not make an *averaged* table generalize; a family's own table remains clearly better. This is the case for drawing synthetic templates from the distribution of family templates (ROADMAP) rather than averaging them.

**Long runs** (`tools/degeneracy.js`): the living languages after 14,000 years from English (26 languages, 3 seeds), on the core list of about 150 meanings, against the real languages Panini ships (115 with at least 80 core meanings):

| | real: mean (5–95% range) | catalog | table |
|---|---|---|---|
| words sounding exactly like another core word | 3.3% (0–11.6%) | 54% | 37.5% |
| mean word length (sounds) | 4.6 (3.6–6.0) | 3.4 | 2.9 |
| share of the commonest sound | 14% (9–22%) | 30% | 19% |
| vowel qualities over 2% of vowels | 6.7 (4–10) | 4.5 | 10.8 |
| words with a run of three identical sounds | 0% | 0.7% | 1.0% |

Both models erode words into homophones far beyond any real language. The cause is not in the sound changes: real languages renew words that have become too short or ambiguous, and Panini's word replacement is blind to both. That is a separate, lexical fix (docs/ROADMAP.md).

## 8. Uncertainty (bootstrap)

**Error bars on the tests** (`tools/bootstrap-tests.js`, from `tools/heldout.js`'s per-group results). A *branch* bootstrap: whole branches are drawn with replacement, 5,000 times, so the groups of one branch (three Slavic, three Celtic, four Indo-Aryan) don't count as independent witnesses. Differences between models are paired, group by group. Means over the 21 groups, with 95% intervals:

| | overall error | gap in share unchanged | outcome overlap |
|---|---|---|---|
| ceiling (5 groups) | — | 0.15 (0.13–0.18) | 52% (52–53) |
| in sample | 0.146 (0.067–0.234) | 0.27 (0.24–0.30) | 45% (39–53) |
| held out | 0.441 (0.234–0.709) | 0.39 (0.35–0.44) | 23% (16–29) |
| catalog | 0.589 (0.313–0.987) | 0.44 (0.40–0.50) | 21% (15–27) |
| held out − catalog | −0.148 (−0.358 to 0.005) | **−0.05 (−0.08 to −0.02)** | +2% (−7 to +10) |
| in sample − held out | **−0.295 (−0.556 to −0.111)** | **−0.11 (−0.19 to −0.06)** | **+22% (12 to 33)** |
| in sample − ceiling | — | **+0.14 (0.13 to 0.15)** | **−11% (−14 to −5)** |

Bold: the interval excludes zero. So:
- a family's own table is really better than the pooled one, on every measure;
- for an unseen branch, the pooled table beats the hand-written catalog only on whether sounds change at all, not on where changes go; on the overall amount of change the difference is borderline;
- even a family's own table is really short of the ceiling.

**Reliability of each cell** (`tools/bootstrap-table.js`, 100 replicates; per-cell figures in `raw/pairs/table-bootstrap.json`). Each family's daughter edges are resampled with replacement and the table rebuilt with the same code (`buildTable` in `tools/build-change-table.js`); for the pooled level, whole branches are resampled.
- **Hazards are stable:** the median standard deviation of a cell's log hazard is 0.08 (Latin) to 0.29 (Sanskrit), 0.28 for the pooled table; a factor of about 1.1–1.3.
- **Main outcomes are not:** a cell's most likely outcome is the same in at least 80% of replicates in only 42% (Old East Slavic) to 73% (English) of cells, and 47% of pooled cells. Which outcome a sound takes depends a lot on which daughters are included. This supports drawing outcomes as probabilities rather than fixing one.
- Families with a single daughter (Ancient Greek, Middle Welsh, Old Polish, Old Czech, Old Armenian, Old Spanish, Middle Korean, Old Georgian, Old Japanese) can't be resampled inside, so their cells have no reliability figure, which does not mean they are reliable.

**Spread: how strictly sisters follow their family** (same tool; `raw/pairs/spread.json`). For sister daughters (same family, same span) in cells where at least two have 10 or more opportunities, the scatter of their outcome shares (including staying unchanged) around the family mean, as the concentration α of a Dirichlet distribution, by the method of moments after subtracting each daughter's binomial sampling variance; 95% intervals by resampling cells.

| | sisters | cells | α (95%) |
|---|---|---|---|
| Sanskrit (> modern) | 10 | 86 | 3.0 (2.2–4.2) |
| Prakrit | 10 | 70 | 2.3 (1.7–3.4) |
| Latin | 6 | 264 | 1.6 (1.3–1.9) |
| Proto-Turkic | 7 | 86 | 1.4 (1.2–1.8) |
| Middle High German | 2 | 32 | 1.1 (0.7–1.9) |
| Old Norse | 4 | 188 | 1.0 (0.9–1.3) |
| Proto-Malayo-Polynesian | 3 | 43 | 0.9 (0.3–2.5) |
| Proto-Finnic | 2 | 172 | 0.6 (0.3–0.8) |
| Old Irish | 2 | 102 | 0.5 (0.3–0.9) |
| Old East Slavic | 3 | 54 | 0.4 (0.2–0.7) |
| *families around all families* | 21 families | 398 | 1.1 (1.1–1.3) |

Third round, the new families: Proto-Ryukyuan 4.0 (2.9–6.0, 11 sisters), Proto-Japonic 3.2 (2.1–5.4, 12), Proto-Celtic 2.0 (1.5–2.6), Proto-Permic 1.8 (0.8–4.8), Proto-Germanic 1.5 (1.3–1.7, 9), Old Anatolian Turkish 1.4 (0.4–4.9), Proto-Samoyedic 1.3 (0.8–1.8), Proto-Sami 1.1 (0.8–1.4, 8), Proto-West Germanic 1.1 (0.9–1.3), Proto-Slavic 1.0 (0.8–1.1, 10); families around all families (35) 1.4 (1.3–1.5). Old Galician-Portuguese gives −0.2: its two sisters disagree more than chance allows, an artifact of reading them with two systems (Portuguese by eSpeak, Galician by a spelling table).

- α near 1 is loose: each language, in a given cell, mostly takes one outcome, and sisters often take different ones. Within one cell, sisters scatter around their family almost as much as families scatter around all families.
- This is the scatter *around* a family's pattern. Whether the family's pattern itself differs from other families' (its "flavour") is a separate question, the consistency test, still to come. A family can have a distinct flavour and loose sisters at once.
- *Caveats:* the between-families figure mixes spans (5 to 45 centuries) and includes reconstructed ancestors; longer spans scatter more. Families with two sisters have wide intervals.

## 9. What a human language looks like (`tools/state-profile.js`)

The target for the Metropolis-style step (section 10): a profile of real languages as *states*, and a test that it tells real languages from the degenerate long runs Panini produced before that step existed.

**Features**, on the core vocabulary (about 150 meanings), computed the same way for real and simulated languages: word length (mean, log) and its spread; share of words sounding exactly like another; share of words with three identical sounds in a row; share of the commonest sound; evenness of sound use (normalized entropy); share of vowels among sounds; vowel qualities over 2% of vowels; consonants over 1% of consonants; share of vowel-final words; mean consonant-cluster length; PHOIBLE typicality of the sounds used. Shares on a logit scale, counts and lengths on a log scale.

**Profile.** A multivariate normal fitted to 111 real languages (every attested starting language with 80 or more core meanings; reconstructed ones left out), its covariance shrunk 30% toward the diagonal (*chosen*) and every feature's spread floored at 0.5 on its scale (*chosen*: with about 110 languages of 150 words the data can't resolve rates below about one word in a few thousand; without the floor, the triple-run feature, where nearly every real language sits at zero, made a single such word count as five standard deviations). A language's distance from the human range is its Mahalanobis distance.

**Evidence test.** Thresholds from leave-one-out: each real language against a profile fitted without it. Median 1.7, 95th percentile 3.3, 99th 4.0. The most atypical real languages are Telugu 4.9 and Kannada 4.3 (almost every word ends in a vowel), Abkhaz 4.0 (one very common sound), Tangut 3.6.

| | languages | median distance | beyond the real 95th percentile | beyond the 99th |
|---|---|---|---|---|
| 10 centuries from Spanish, German, Russian, Hindi, Finnish, Turkish (table) | 36 | 2.6 | 31% | 14% |
| 20 centuries, same | 36 | 4.1 | 67% | 56% |
| 140 centuries from English, catalog | 4 | 5.0 | 100% | 75% |
| 140 centuries from English, table | 4 | 5.7 | 100% | 100% |
| 140 centuries from Japanese and Finnish, table | 29 | 6.7 | 100% | 100% |

- The profile separates the degenerate long runs of the time (before the pull) from real languages: every one is outside the real 95th percentile. With the pull, long runs stay inside the real range except for homophony (section 10).
- But simulated languages leave the human range already within 10–20 centuries, mostly through homophones and the share of vowel-final words. In table mode, table rules skip the homophone brake (section 5), so measured mergers pile up homophones.
- This is the profile's evidence, not proof: 12 features, separately transformed and treated as jointly normal, and real languages that are mostly Eurasian (NorthEuraLex). Combinations typology knows (implicational universals) are captured only as correlations.
- In the same round, degemination returned to the hand-written leftovers (section 5): the table's contexts are classes, so it can't see the same sound twice in a row, and runs like *ttt* appeared within a few centuries. The leftover share becomes 7.2% (558 of 7,758 Index Diachronica rules). After this, 10-century runs beyond the 99th percentile fell from 28% to 14%.

## 10. The pull toward human languages (`statePass` in `engine.js`, `src/stateprofile.js`)

**Why.** Long runs leave the range of real languages (section 9) because nothing in the sound changes keeps the whole system in shape: in real languages, articulation, perception and memory bound what a language can look like at any time. That bound is the same in every era, so a pull back toward it (mean reversion) is justified here, unlike for change rates.

**How.** In table mode, every proposed sound change, from the table and from the hand-written leftovers, is first applied to the core vocabulary as a preview. The language's distance d from the profile of real languages (section 9; `src/stateprofiledata.js`, written by `tools/state-profile.js --write`) is computed before and after, with the same features the profile was measured with (one implementation, `src/stateprofile.js`). The change is accepted with probability

`min(1, exp(−β/2 · (d²after − d²before)))`

the ratio of the profile's normal densities after and before. A change toward the human range is always accepted; one away from it, less often the further it goes. If a language has fewer than 40 core meanings (an invented one), its first 300 words stand in.

**Not a sampler.** In Metropolis–Hastings proper, the acceptance also corrects for how likely the reverse move would be to be proposed, and the process then provably settles in the target distribution. Sound changes are mostly irreversible (a merger can't be unmerged), so there's no such correction here: this is Metropolis-style selection, and whether long runs stay in the human range is shown by test, not guaranteed.

**Fitting β and the pace together** (`tools/fit-pull.js`). Rejections slow change, so the pace was refitted with the pull. Grid (2 seeds) of β ∈ {0, 2, 4, 8} × pace ∈ {0.10, 0.13}: any β ≥ 2 brings 10- and 20-century runs fully inside the real 99th percentile (from 14% and 56% outside); β ≥ 4 keeps most 140-century runs inside (0–14%, from 100%). Confirmed with 4 seeds on tests 1 and 2 (in sample, 25 groups):

| β | pace | test 1 total error | gap | overlap |
|---|---|---|---|---|
| 0 | 0.10 | 3.60 | 0.27 | 43% |
| 0 | 0.13 | 4.10 | 0.27 | 39% |
| 2 | 0.13 | 4.00 | 0.27 | 40% |
| 2 | 0.16 | 4.25 | 0.27 | 40% |
| 4 | 0.10 | 5.75 | 0.28 | 39% |
| **4** | **0.13** | **4.19** | **0.27** | **41%** |
| 4 | 0.16 | 4.30 | 0.26 | 39% |

**Set: β = 4, pace 0.13.** A deliberate trade-off: about 16% more test 1 error and 2 points less overlap than no pull, in exchange for languages that stay human-like (the gap is unaffected). β = 2 is cheaper on test 1 but leaves about 20% of long runs outside. With the pull, a pace of 0.10 is too slow (5.75).

**Long runs with the defaults** (`tools/degeneracy.js 140 3`, 26 languages from English): homophones among core words 27.9% (no pull 37.5%, catalog 54%, real 0–11.6%); word length 3.8 (2.9 without; real 3.6–6.0); commonest sound 18% (real 9–22%); vowel qualities 8.0 (real 4–10); triple runs 0.1% (1.0% without). Everything but homophony is inside the real range; homophony needs word renewal (ROADMAP).

**A rejected change is redrawn** (2026-12-14, `REDRAWS` = 8). The table's rates count changes that happened, but the pull simply cancelled some of them, so languages changed too little, invented ones most: over 20 centuries they changed 0.43 of their sounds with the pull and 0.59 without. Now the pull chooses *which* change happens: a rejected one is replaced by another, drawn by the cells' rates, up to 8 times. The pace was refitted on the 25 attested groups with even clocks (`--cfg '{"fixedRates":true}'`, 3 seeds; before this the random clocks added noise to the fit):

| pace | total error | sounds unchanged (real 59%) |
|---|---|---|
| 0.10 | 6.49 | 66% |
| 0.12 | 3.98 | 63% |
| 0.13 | 3.63 | 61% |
| **0.14** | **4.69** | **59%** |
| 0.15 | 5.12 | 60% |
| 0.16 | 3.50 | 59% |

The error is flat and noisy from 0.12 to 0.16, so the share unchanged decides.

**Set: 0.14**, the slowest pace whose share unchanged matches the real pairs.

**Choices** (*chosen*): only sound changes are gated, not word replacement or grammar; irregular exceptions are ignored in the preview; the hand-written catalog's own acceptance (homophone brake, PHOIBLE pull) still applies only with "Hand-written changes only".

## 11. Do families have a flavour? The consistency test (`tools/consistency.js`)

**Question.** Is there such a thing as a family's (or Indo-European's) characteristic way of changing sounds: not average agreement, but which outcomes are likely and which almost never happen?

**Score: likelihood.** Each daughter with sisters is scored by the log-likelihood a template gives to what it actually did, cell by cell (cells with 10 or more opportunities), staying unchanged included: P(unchanged) = e^(−h·t), P(outcome b) = (1 − e^(−h·t))·o_b, for the daughter's own span t. A template that calls something "almost never" when it happened is penalized heavily; this is what captures a flavour's small hints. Each probability is mixed 98/2 with a uniform over the outcomes seen in the cell (*chosen*), so one never-seen outcome doesn't cost infinitely. Templates are raw means (each family one witness), not shrunk, so pooling can't blur what is compared; a cell a template lacks falls back to "everything". Only cells every template can score are compared. Intervals: 500 bootstrap draws of cells.

Four templates, none containing the scored daughter: **own** (its sisters), **relatives** (other branches of its macro-family; Indo-European branches are Romance, Germanic, Indo-Aryan, Iranian, Celtic, Slavic, Greek, Armenian), **unrelated** (families outside its macro-family), **everything** (all families except its own branch).

**Results** (mean log-likelihood per opportunity; differences with 95% intervals):

| | all families (122 daughters) | recorded ancestors only (40 daughters) |
|---|---|---|
| own − everything (a family flavour) | **+0.92 (0.87 to 0.95)** | **+0.56 (0.51 to 0.62)** |
| Indo-European: relatives − unrelated (an Indo-European flavour) | **+0.20 (0.15 to 0.25)**, 67 daughters | **+0.19 (0.13 to 0.25)**, 38 daughters |
| Indo-European: own − relatives | +0.74 (0.69 to 0.78) | |

- **Families have a flavour.** A daughter's sisters predict it far better than other families do: on recorded ancestors, the likelihood is e^0.56 ≈ 1.75 times higher per sound occurrence. Reconstructed ancestors inflate it (+0.92 overall), as expected: a reconstruction is made from its daughters.
- **Indo-European has a flavour too**, about a third the size of a family's: Indo-European branches predict each other better than non-Indo-European families do, by e^0.19 ≈ 1.2 per occurrence.
- **Exceptions:** Old Galician-Portuguese's sisters predict each other worse than "everything" (the two-transcription-systems artifact of section 8); for Old Irish own ≈ relatives.
- *Caveat:* sisters partly share history after their ancestor (Spanish and Portuguese passed through Ibero-Romance), so "own" includes shared changes, not only shared tendencies; this pushes own up somewhat.

**What it means for templates.** The nested model (global → macro-family → family → language) is supported: each level adds information, family most, macro-family less. A synthetic template for an unmeasured family should be drawn around its macro-family's template where known, else the global one, with each level's measured spread.

## 12. Synthetic family templates (`tools/synthetic.js`, `synthCell` in `src/tablechange.js`)

**Why.** A language with no measured family (an invented one, or Albanian, Basque, Swahili …) used the averaged "all families" table. But section 11 showed that families have a flavour, and section 8 that an averaged table is no better than the hand-written rules on an unmeasured branch. An average is not a family: it gives every sound every family's outcomes at once. A synthetic template gives such a language a family pattern of its own, drawn around a base with the spread real families show around it. The base is the Indo-European table (section 4) for an Indo-European language, else all families.

**The model.** In each cell (sound, context), a synthetic family has
- **hazard** h = h_base · e^(μ + p + σz), z standard normal, one per cell, and p the family's **pace**, one per family, p ~ N(0, τ²). The engine draws p once per run as the root's sound clock, which every language of the family inherits (section 13);
- **outcomes** drawn from a Dirichlet distribution with concentration α around a mean that is the base's outcome shares × (1 − ν), plus **novel outcomes** × ν: what the same sound becomes in its *other* contexts in the base, shared by their mean share. Outcomes drawn below 1% are dropped (*chosen*).

A cell is drawn from the run's seed and the cell's key, so it is the same wherever and whenever it is asked for: every language in a run shares one pattern (the family flavour), and a continued run keeps it. Sisters then differ through the simulator's own randomness: which cells fire, when, and how far they reach.

**Fitting the spreads** (`node tools/synthetic.js`). Each measured family (an ancestor's table) is compared with a base built from every family outside its *branch*, which is exactly the position of a family nobody measured.

| | μ | σ | τ | α | ν |
|---|---|---|---|---|---|
| families around all families | −0.05 (calibrated in the engine, below; −0.60 until 2026-12-14) | 1.20 | 0.57 | 1.25 | 0.17 |
| Indo-European families around Indo-European | 0 (calibrated in the engine; fitted −0.61) | 1.20 | 0.57 | 1.05 | 0.20 |

- **μ, σ, τ (fitted, maximum likelihood), with the family pace added on 2026-12-01.** Pace and flavour are separated here: τ is the spread of a family's overall pace once each cell's own scatter (σ) is allowed for, so it doesn't suffer from the flavour leak of section 13. The family pace is integrated out (Gauss–Hermite over p, outside the per-cell integral), and μ, σ and τ are fitted jointly by marginal likelihood. Estimating each family's pace first and taking their variance gave τ = 0.91 (0.73 for Indo-European), which is too large because those estimates are noisy; the marginal likelihood gives 0.57 at both levels.
- **μ for all families is calibrated, not fitted.** With the pace in, the jointly fitted μ (−1.37) leaves synthetic daughters keeping 15.5% (9–20%) more sounds unchanged than real ones in the plausibility test below. μ = −0.98, which keeps the average log-hazard of the fit without a pace term, still leaves 9%. So μ is set to −0.60, where the shares match (+1%, −6 to +6). The likeliest cause is weighting: the fit counts each family once, but the plausibility test counts daughters, and families with many daughters (Sanskrit, Proto-Japonic, Proto-Slavic) are among the faster ones. For Indo-European the fitted μ (−0.61) already passes (+6%, −2 to +9). Not yet resolved.
- **μ calibrated in the engine (2026-12-14).** The values above were matched in the statistical model, which leaves out how the engine draws rules. Run in the engine on the 25 attested groups (`node tools/fit-table.js --table synthetic --mu … --scales 0.14 --cfg '{"branchSpread":0}'`), they left invented patterns too slow: 70% of sounds unchanged against a real 59%. Trying −0.6, −0.4, −0.2 and 0 gave 70, 65, 63 and 58%, so μ is −0.05. The Indo-European base, on the 19 Indo-European groups (real 56%), gave 67, 65, 59 and 56%, so it is 0.
- *Before the pace term:* one z per family and cell, The family's pooled count of unchanged words is binomial with P = e^(−h·t) at the family's mean span, and the likelihood is integrated over z (24-node Gauss–Hermite quadrature, checked: E[z²] = 1, E[z⁴] = 3, E[e^z] = e^0.5). μ and σ came from a grid search (5,515 cells; 3,862 for Indo-European): μ −0.82, σ 1.20 (Indo-European −0.44, 1.22). The cell scatter σ is unchanged with the pace term. The base is a mean of hazards, pulled up by the fast families. *First tried and rejected:* a Gamma(κ) multiplier with mean 1, κ by moments (0.24). The moments are dominated by cells where a slow base meets a fast family, so κ came out tiny: most synthetic cells almost never changed, and synthetic daughters kept 19% (Indo-European 36%) more sounds unchanged than real ones.
- **α (fitted, method of moments).** The scatter of a family's outcome shares among changes around the base's, after subtracting the multinomial sampling variance (as in section 8). It is loose: a family usually favours one or two outcomes per cell, and which ones varies.
- **ν (measured).** The share of a family's changes going to outcomes the base never shows in that cell. 61% of these are outcomes the same sound takes in its other contexts (hence the pool), 34% appear elsewhere in the base, and the rest nowhere. They carry 26% of real daughters' log-likelihood under the base, so leaving them out made synthetic families far too close to the base.

**Plausibility test** (likelihood). Is a synthetic family as different from the base as a real family, and no more? Each real daughter (140 in 15 branches) is scored by the base: mean log-likelihood per opportunity, as in section 11. Then daughters with the same cells, opportunities and span are generated (a family drawn around the base, a daughter drawn around its family with Dirichlet α_sis = 1.21, the pooled spread of sisters around their family, then multinomial counts) and scored the same way, 20 draws each. Means with 95% intervals by a bootstrap over branches:

With the family pace (2026-12-01; all families at μ = −0.60, Indo-European at the fitted values):

| | all families | Indo-European |
|---|---|---|
| real daughters | −2.39 (−2.50 to −2.20) | −2.37 (−2.52 to −2.10) |
| no family layer (daughters straight around the base) − real | +0.58 (0.37 to 0.76) | +0.76 (0.37 to 0.99) |
| **synthetic − real** | **+0.14 (−0.08 to 0.33)** | **+0.22 (−0.17 to 0.48)** |
| … from unchanged counts | −0.03 (−0.12 to 0.12) | −0.12 (−0.17 to 0.02) |
| … from changed counts, per change | +0.20 (−0.08 to 0.46) | +0.26 (−0.21 to 0.61) |
| share unchanged, synthetic − real | +0.01 (−0.06 to 0.06) | +0.06 (−0.02 to 0.09) |
| novel share of changes, synthetic − real | +0.00 (−0.03 to 0.03) | +0.00 (−0.04 to 0.06) |
| calibration: real sisters' template as the family − real | −0.08 (−0.11 to −0.05) | −0.09 (−0.12 to −0.05) |

Before the pace term (2026-11-30), synthetic − real was +0.22 (−0.01 to 0.41) for all families and +0.16 (−0.23 to 0.43) for Indo-European, with synthetic daughters keeping 6% and 3% more sounds unchanged than real ones.

- The **calibration** row checks the daughter layer: with a daughter's real sisters as its family, generated daughters sit as far from the base as the real one (slightly further). So the synthetic − real row tests the family layer alone.
- Without a family layer, generated languages are much too close to the base. Synthetic families close about two thirds of that gap, and what is left is not distinguishable from zero at 95%. They are still a little too close, mostly in which outcomes they take (+0.22 per change). The likeliest cause is the 34% of novel outcomes from outside the same sound's other contexts, which a synthetic family draws from the wrong pool, so they are less spread out than real ones.
- *Caveat:* μ, σ and τ are fitted to the same families' unchanged counts that the plausibility test scores, and the all-families μ is calibrated on this very test. The unchanged-count rows are therefore a fit check, not an independent test. The changed-count rows are not fitted.

**In the simulator** (before the pace term; rerun below). Long runs (`tools/degeneracy.js`, 140 centuries from English, 26 languages) are more human-like with a synthetic pattern than with the averaged table: homophony 16% against 28% (real languages 0–12%), the commonest sound's share 15% against 18% (real 14%), mean word length 4.0 against 3.8 (real 4.6), vowel qualities 9.4 against 8.0 (real 4–10). Hand-written catalog: 54%, 30%, 3.4, 4.5.

**Long runs with the family pace and the new clocks** (2026-12-01, same test): invented pattern homophony 11.6%, commonest sound 13%, word length 4.3, vowel qualities 9.3, triple runs 0%: all inside the real range. Averaged table 27.4%, 17%, 3.8, 7.1; hand-written catalog 33.0%, 35%, 5.0, 3.8 (runs of three identical sounds 3.4%).

**Held out** (before the pace term and the clock change; `tools/heldout.js --scale 0.13 --seeds 3`, then `tools/bootstrap-tests.js`; 25 groups in 13 branches, branch bootstrap). This is the current engine (pace 0.13, the pull of section 10 on), so all four models were rerun. The synthetic pattern is drawn around a table built without the group's branch, one pattern per seed:

| | overall error | gap in share unchanged | outcome overlap |
|---|---|---|---|
| in sample | 0.187 (0.095–0.302) | 0.26 (0.22–0.29) | 41% (36–47) |
| held out (averaged table) | 0.398 (0.260–0.582) | 0.40 (0.37–0.43) | 22% (18–25) |
| **synthetic** | **0.386 (0.230–0.546)** | **0.36 (0.32–0.40)** | **18% (14–20)** |
| catalog | 0.584 (0.334–0.921) | 0.45 (0.41–0.49) | 22% (16–27) |
| synthetic − held out | −0.013 (−0.251 to 0.155) | −0.03 (−0.09 to 0.00) | **−4% (−9 to −1)** |
| synthetic − catalog | −0.198 (−0.569 to 0.039) | **−0.08 (−0.16 to −0.03)** | −4% (−10 to 1) |

- On the **amount** of change, a synthetic pattern is as good as the averaged table (overall error) and slightly better on which sounds change at all (borderline).
- On **where** changes go, it is worse than the average by 4 points of overlap. This is expected: a random family flavour almost never matches the real branch's, while an average is never far from anything. The average is the better *forecast* of an unknown branch. A synthetic pattern is the better *model of a language*: it looks like a real family (the plausibility test), and long runs stay more human. Panini simulates languages rather than forecasting a particular one, so the pattern is the default. The averaged tables stay in the menu.
- The averaged table now beats the catalog on overall error (−0.185, −0.372 to −0.036), which was borderline in section 8 at pace 0.10 without the pull.

## 13. Rate clocks from sister languages (`tools/clock-spread.js`, `tools/clock-relatedness.js`)

**Question.** The engine gives each lineage a rate multiplier for sound change (its clock, MODELS.md section 7). How much do real languages differ in pace, and is pace inherited?

**A daughter's pace.** For each daughter edge, the multiplier k that maximizes the likelihood of its unchanged counts, P(unchanged) = e^(−k·h·T), over its cells with 10 or more opportunities, where h is a template's hazard and T the span. log k is what the engine's sound clock sets. Its sampling noise comes from a bootstrap over the daughter's cells (100 draws) and is subtracted from every spread below.

**1. Sisters against their own family** (`clock-spread.js`). 14 sets of 3 or more sisters (same ancestor, same span, 8 to 28 centuries), each daughter against its sisters' template (itself left out). The spread of log k among sisters, per language:

| | span | sisters | sd | | span | sisters | sd |
|---|---|---|---|---|---|---|---|
| Old Norse | 8 | 4 | 0.49 | Proto-Sami | 20 | 8 | 0.15 |
| Old East Slavic | 9 | 3 | 0.00 | Proto-Turkic | 25 | 6 | 0.44 |
| Proto-Ryukyuan | 10 | 9 | 0.28 | Sanskrit | 25 | 10 | 0.18 |
| Proto-Slavic | 14 | 9 | 0.43 | Proto-Germanic | 25 | 9 | 0.12 |
| Proto-West Germanic | 16 | 5 | 0.20 | Proto-Samoyedic | 25 | 6 | 0.14 |
| Prakrit | 17 | 8 | 0.00 | Proto-Japonic | 25 | 8 | 0.11 |
| Latin | 19 | 6 | 0.27 | Proto-Celtic | 28 | 3 | 0.16 |

- Weighted mean: sd 0.25 (95% 0.16–0.32, bootstrap over sets).
- **No clear growth with depth.** A line var = a + b·T gives b = −0.0045 per century (95% −0.011 to 0.003). Brownian drift from a shared starting rate predicts var = σ²·T/3 per language. Fitting that through the origin (weights sisters − 1) gives **σ = 0.098 per century (95% 0.068–0.120)**; the engine uses 0.1. A larger σ would show as growth that isn't there; a smaller one would leave the spread at short spans unexplained.

**2. Is pace inherited?** (`clock-relatedness.js`). Every daughter (123) on one common scale: k against a base built from all families outside its branch. Pairs of daughters are compared by how they're related; pairs sharing a daughter language (Latin > Spanish and Old Spanish > Spanish) are left out. 95% intervals by a bootstrap over branches:

| how related | sd of log pace per language | pairs |
|---|---|---|
| sisters | 0.12 (0.00–0.22) | 304 |
| same branch, different ancestor | 0.38 (0.26–0.50) | 552 |
| Indo-European cousins | 0.45 (0.25–0.69) | 2,012 |
| unrelated | 0.67 (0.45–1.24) | 4,592 |

Sisters ÷ unrelated: 0.17 (0–0.37). **Pace is inherited**: an uncorrelated clock (fresh rates at every split, the engine's old default) would make sisters differ as much as unrelated languages.

**3. The clock fitted** (`clock-fit.js`). An Ornstein–Uhlenbeck process on the log rate, inherited at splits: the correlation between two lineages decays as e^(−θ·t) along each side from their split, and the spread levels off at a long-run variance v. Each of 83 daughters (one edge per language, from its oldest ancestor) contributes its mean log pace over its span. The covariance of two daughters follows from their split date: the ancestor's for sisters; the branch's proto-language for the same branch (Proto-Germanic −500, Proto-Celtic −800, Proto-Uralic about −2500, Proto-Malayo-Polynesian −2500 …, rough midpoints); about −3500 for Indo-European cousins; none for unrelated families. Each daughter also has its sampling noise and a residual η. μ comes from generalized least squares; θ, v and η from a grid search on the likelihood.

- **θ = 0.0055 per century**, a correlation half-life of about 126 centuries (profile 95%: θ about 0.003–0.014). **Long-run sd √v = 0.89**, probably inflated: the residual η came out at 0, so flavour leaking into pace is absorbed by v. **σ = √(2θv) = 0.094 per century**, agreeing with the sister-only fit of 0.098.
- **Inheritance is strongly supported:** against "all lineages independent", the likelihood ratio is 63.8 (p = 0.001 is 10.8).
- **Within a few thousand years it is close to Brownian drift.** Over 80 centuries the spread of one lineage is about 0.68, against 0.84 for pure Brownian drift.

**What the engine does now** (2026-12-14, the owner's choice): an **uncorrelated clock**. Every branch, the first one included, draws its log rate afresh around its family's pace, N(pace, 0.55²). Along the branch it drifts as fitted above (σ = 0.094, θ = 0.0055), around the family's pace. The spread 0.55 (95% 0.38–0.70) is fitted to the 14 sister sets with `tools/clock-uncorrelated.js`: sisters differ less than 0.55 because each one's pace averages the branches on its way. This keeps the measured closeness of sisters and the wide gap between families, and gives neighbouring branches visibly different paces. It gives up part 2's middle levels: two branches of one family are no closer than any two. The inherited clock described above was used from 2026-12-01 to 2026-12-14.

**4. Bursts and lulls** (`tools/clock-episodes.js`, 2026-12-14; *not used*: the fresh draw per branch now gives the short-term variety, and having both would count it twice). Every pace above is an average over 8–28 centuries, so it can't show anything faster. With σ alone, a rate typically moves by only ×1.2 in 10 centuries. But among sisters the spread is *larger* over short spans than long ones, which slow drift can't produce and short episodes can, since they average out (variance 2s²m/T for episodes of spread s lasting about m centuries). Fitted to the 14 sister sets:

| episodes last (m) | s, σ also fitted | 2Δl against drift only | s with σ = 0.094 | 2Δl against no episodes |
|---|---|---|---|---|
| 1 century | 0.76 (0.00–0.92) | 22.9 | 0.50 | 16.7 |
| 2 | 0.56 (0.18–0.70) | 22.7 | 0.36 | 16.3 |
| 3 | 0.46 (0.24–0.58) | 22.4 | 0.32 | 15.8 |
| 5 | 0.40 (0.12–0.48) | 21.8 | 0.26 | 15.1 |

- Episodes are well supported. How long they last is not: only s²·m is determined. The engine used m = 2 (chosen) and s = 0.36 for a short time on 2026-12-14.
- Sisters alone would put σ at 0, but the levels above sisters (part 2) need the slow inherited drift, so σ stays at its part 3 value.
- The fit allows an error of 0.08 in each set's spread (chosen). With 0.04 or 0.12, s doesn't move and 2Δl (σ kept) is 20.9 or 11.3.
- It leans on a few short-span sets (Old Norse, Proto-Slavic against Old East Slavic), so more sets with short spans would test it best.

**Caveats.**
- On a common base, a family's flavour leaks into its pace: a family whose changes fall in cells the base rates as slow looks fast. That inflates the levels above sisters, "unrelated" most. τ (section 12) is fitted with flavour modelled separately, so it doesn't have this problem.
- Data problems sit at the slow end: Proto-Malayo-Polynesian (45 centuries, saturation), Ancient Greek (learned words), Old Georgian.
- Sisters share history after their ancestor (Spanish and Portuguese through Ibero-Romance), so they look more alike than independent lineages, more so at greater depth. That would hide some growth with depth.
- Only the sound clock is measured. Word replacement, irregularity and borrowing use the same scheme by analogy.

## 14. Are homophones replaced faster? (`tools/homophone-replacement.js`)

**Question.** When sound change makes a word identical to another, the engine raises its chance of being replaced (MODELS.md section 4.2). The factor was 2.5, copied from the `conlang` package. What do real histories say?

**Data.** IE-CoR (Heggarty et al. 2023, CC BY 4.0): 170 meanings with expert cognate judgements. 23 attested ancestors are paired with their modern descendants: Latin, Old Spanish, Old French and Old Catalan with Romance; Ancient Greek with the Greek varieties; Old English, Old Icelandic, Old Swedish, Old and Middle High German, Middle Dutch and Old Frisian with Germanic; Vedic with core Indo-Aryan (Nuristani left out); Old Irish, Old and Middle Welsh, and Old and Middle Breton with Celtic; Classical Armenian with Armenian; Old Polish, Old Czech and Old Church Slavonic with Slavic; Middle Persian with Persian. That gives 11,037 ancestor–descendant rows. A row is *kept* if the descendant's word for the meaning is in one of the ancestor word's cognate sets, else *replaced*.

**Homophones.** A meaning is an accidental homophone in the ancestor if one of its forms is identical, ignoring stress, length and separators, to a form of another meaning with a *different etymon*. Same form and same etymon (a cognate superset, else root form and language) is polysemy, one word with two senses, and those rows are left out. IE-CoR's cognate sets are per meaning, so without the etymon test polysemy counts as homophony. A first run without it gave 1.59 (1.02–2.84) on 386 rows. With the test, 72 polysemies are left out and **20 accidental homophones** remain (78 rows).

**Model.** P(kept) = e^(−s_m · k_p · β^H): s_m is each meaning's own rate, k_p each pair's own (span and pace together), H = 1 for a homophone. Fitted by maximum likelihood (alternating one-dimensional searches); 95% interval by a bootstrap over branches (200).

**Result.** Homophones kept: 35 of 78, against 42.6 expected if homophony made no difference. **β = 1.75 (95% 0.48–5.63).** The best estimate is that a homophone is replaced 1.75 times as fast, but the interval is consistent with no effect and with the old 2.5 alike. The engine uses 1.75 (`HOMOPHONE_FACTOR`).

**Caveats.** Homophony is seen only at the ancestor's date. It may have been resolved by sound change soon after, which pulls β toward 1, while the engine applies its factor only while two words are identical. Lists of 170 meanings have few homophones, and most of these are Romance (34 rows) and Indo-Aryan (22). More data, such as larger lexicons with dated cognates, would narrow it.

## 15. Word links from CLICS 4 (`tools/clics-*.js`, `tools/import-clics.js`, `src/linkdata.js`)

*Built and tested, not yet used by the engine, which still draws meaning shifts from DatSemShift.*

**Question.** When a meaning needs a new word, where does it come from, and does that depend on the family?

**Data.** The word lists behind CLICS 4 (Tjuka, Forkel, Rzymski & List 2026, CC BY 4.0): 2,158 languages, 247 families, 1,730 concepts. Every pair of meanings is counted directly from the forms; CLICS's communities are not used (188 concepts are alone in theirs). Glottolog's placeholder family "Bookkeeping" is left out.

**Family map** (`tools/clics-families.json`). All 151 site languages have a Glottocode, and all 22 site families are in CLICS. 120 of the languages are there themselves; the other 31 (mostly ancient) are tied to their closest relatives in Glottolog's tree. Eight site families (Basque, Kartvelian, Ainu, Yeniseian and Nivkh with one CLICS language each, Abkhaz-Adyge, Chukotko-Kamchatkan and Yukaghir with two) have too few languages for a pattern of their own.

**Links** *(counts before the chance test of section 20)*. *Same*: one word has both meanings (undirected; 8,536 pairs in 2+ families). *Part*: Y's word is X's word plus more (directed; 13,107 in 3+ families). *Compound*: the rest is itself a word (2,999 in 2+). p is the mean of the families' rates, shrunk as if five more families showed nothing. Of the 147 core meanings, 143 have a word they can take over and 145 have some route (DatSemShift as used now: 30); of all 1,032, 757 and 794.

**Do families differ in their links?** (`tools/clics-family-test.js`) Each branch is predicted from its family's other branches, shrunk toward the other families with weight κ. Best: κ = 8 counting all links, **κ = 16** counting only links whose word isn't recognisably inherited from a sister. A family's own data helps (typically ×1.0–1.6 likelihood per link; Indo-European ×1.36), but a table from the family alone (κ → 1) does worse than the global one. It holds inside a single source too (NorthEuraLex only: Uralic ×1.38, Indo-European ×1.28), so it isn't only dictionaries differing. So: one global table, with each site family's lean on top (κ = 16).

**Shifted or built?** (`tools/clics-mechanism.js`) For pairs of sister languages, each replaced meaning is checked: is the new word the sister's word for a linked meaning (shifted), or the language's own word for one plus more (built)? Corrected for chance, for meanings missing from the lists and for sources the sister has lost. Over 48 families about 26% of replacements are traceably shifted and 10% traceably built. The rest are loans, inventions and sources the lists don't show, which word lists can't tell apart. Of the traceable ones **73% are shifts, 27% built**, with a real spread between families of about ±12 points:

| Family | Shifts | Family | Shifts |
|---|---|---|---|
| Austronesian | 90% | Uralic | 71% |
| Tungusic | 90% | Japonic | 66% |
| Mongolic-Khitan | 80% | Sino-Tibetan | 58% |
| Indo-European | 79% (75–83) | Hmong-Mien | 43% |
| Koreanic | 78% | Nakh-Daghestanian | 42% (32–56) |
| Turkic | 75% (53–86) | Tai-Kadai | 40% (29–46) |

IE-CoR's etymologies, read independently, give about 72% for Indo-European (60–70% existing words against 25% derived). So the split between shifting and building is worth keeping by family, shrunk toward 73%.

**Caveats.** "Recognisably the same word" is the first two consonant classes, crude for short words. A list gives each meaning one or two words, so near-synonyms are undercounted. These are shares of replacements, not rates per century: CLICS has no dates. Compounds are found only when both parts stand unchanged.

## 16. A forager word list, and words for later things (`tools/paleo-scores.py`, `tools/import-eras.js`, `tools/import-routes.js`)

**The paleo list.** The words an invented language begins with: what any forager society would have a word for.
- *Evidence:* the World Loanword Database (WOLD, 41 languages). A meaning qualifies if at least 4 of its 6 languages of foraging peoples (Ket, Oroqen, Ceq Wong, Gurindji, Hup, Wichí) have a native word for it (Borrowed score ≤ .25) and it is borrowed in no more than 45% of WOLD's languages on average.
- *Core* (258): those that are also on a Swadesh or Leipzig–Jakarta list, or in 120 or more of the Hunter-Gatherer Language Database lists inside CLICS 4. These are also what "Word by word" asks for, most basic first.
- *Wide* (447 more): the rest, for generated languages.
- *By hand:* about 45 words removed that pass only because native words can be recent (iron, read, pillow), near-duplicates merged, and about 50 added that fail for other reasons (brother and sister split by age; snow and sea are regional).

**Later eras** (which word belongs to which era is chosen by hand; borrowing shares are WOLD's): farming and herding 89 words, metal and towns 84, modern 24. Things tied to one region (horse, rice, coffee) exist in a run with probability 0.5 (chosen).

**How a word arrives.** Each thing reaches each language at a century of its own, spread evenly over 3 centuries (chosen). Then:
1. If another living language, or the contact language, has a word for it, it is borrowed with WOLD's share for that meaning (chicken .37, king .53, school .69), adapted to the language's sounds.
2. Otherwise an existing word is stretched, or a longer one is built, in the run's own proportion: drawn from the spread between families in section 15 (mean 73% stretched, sd 12 points, kept within 40–90%). The route is drawn in proportion to its CLICS probability (3+ families; for built words 0.5% or more, since short words turn up inside others by chance). A word already covering two things isn't stretched to a third.
3. With no route of that kind, the other kind is tried, then a new word is invented.

**What comes out** (20 runs to the metal age, 10,240 arrivals): 29% borrowed, 29% stretched, 34% built, 7% invented. WOLD's mean borrowed share for these meanings is 42%; runs fall short because someone has to have the word first. Of the home-made words that had both routes 57% were stretched, below the intended 73%, because the language often lacks a free source. 130 of the 197 later meanings can be stretched into and 163 built; 26 have no route (train, hospital, holy …).

**Known problem.** At the end of a 25-century prehistory 24% of words share their form with another. About half of that is there without any arrivals (12–13% in a forager-only run); the rest is partly the stretching itself, which is what colexification is.

*Since section 17: the table is `src/routedata.js` and serves ordinary replacement too; the prehistory starts from four unrelated languages. Arrivals over 20 runs are now 35% borrowed (29% before), and 15% are the first in their world (32% before).*

## 17. How often words are replaced, and by what (`tools/meaning-turnover.js`, `tools/replacement-rates.js`, `tools/shift-sources.js`, `tools/short-words.js` → `src/ratedata.js`)

**Why.** Replacement was about ×4.8 too slow, and nearly half of home-made replacements were the old word plus the diminutive suffix, stacked again each time.

**Rates.**
1. *IE-CoR*: 167 meanings, 69 ancestor–descendant pairs with the dataset's own dates, 11,148 rows. P(kept) = exp(−s·pace·T). The eight branches count equally, and their average pace is 1. Paces: Indo-Aryan 1.88, Greek 1.17, Germanic 1.07, Romance 1.06, Celtic 0.93, Iranian 0.88, Slavic 0.71, Armenian 0.68.
2. *Other meanings* are predicted by ridge regression from how often sister languages in CLICS 4 differ (247 families, 3,580 pairs, 1,122 meanings), the field, and WOLD's borrowed share. Held out, the prediction correlates at r 0.52 with the IE-CoR rates, with an error of 0.78 log units (a factor of about 2.2). The old formula managed 0.39.
3. Median per century: 2.2% for IE-CoR meanings, 2.9% for all (old formula 0.6%). Slowest: numerals, *name, ear, tongue, hand, I, louse, tooth*. Fastest: *throw, dirty, fork, push, think*.

The rates are averages over real words, of which about 10% share a form with another, so the engine divides by 1.075 before applying the homophone factor. A bootstrap of the rates has not been done.

**Check** (the same data as the fit, so it tests the engine, not the prediction). Share of the ancestor's basic words kept, real / simulated, 4 runs each:

| | centuries | real | simulated | old model |
|---|---|---|---|---|
| Latin → Romance (6) | 20 | 60–66% | 63% | 90% |
| Ancient Greek → Greek | 24 | 59% | 61% | |
| Old English → English | 11 | 69% | 75% | |
| Middle Persian → Persian | 15 | 73% | 70% | |
| OCS → Bulgarian, Russian | 11 | 80%, 77% | 73% | |
| Old Irish → Irish | 12 | 84% | 74% | |
| Vedic → Hindi, Bengali | 32 | 29%, 28% | 43% | 81% |

English after 50 centuries keeps about 17% of its whole list (6 runs, up to 5 languages).

**Where the new word comes from** *(the "outside the list" part changed in section 20)*. A neighbour's word first, with the meaning's borrowed share in WOLD. Home-made ones use these weights: stretched 33, built on another word with a suffix 28, another existing word outside the list 32, compound 4, invented 2, diminutive 1. They blend IE-CoR's etymologies (705 internal replacements: derivation 26%, shifts 18%, synonyms 10%, compounds 3%, expressive 1%, diminutives 1%, the rest unclassified or without a listed source) with CLICS sister pairs (48 families: 28% shifted, 11% built). The exact split is a judgement. When a drawn way has no source in the language, another existing word is used, so in practice about 45% of all replacements end up there. Word-making suffixes other than the diminutive (three for nouns, two for verbs, two for qualities) live in the lexicon and wear down; their number and shares are *heuristic*.

**Does the old meaning keep a word that moved?** In 58 families of CLICS, a still has the very same word for the old meaning in 27% of detected shifts (95% 21–34). A pair can't show which language shifted, and shifts in the other language never count as kept, so the true share is about 2 × 0.27 / 1.27 = 43%, assuming both directions are equally common. The engine gives the old meaning a new word at once with probability 0.4, which reproduces 43%.

**Not used.**
- *Short words.* Words half the average length are replaced ×0.82 as fast (exponent −0.28, 95% −0.64 to 0.03). Short words are not replaced sooner, so there is no such rule.
- *Stretched words.* Words sharing a form through a stretched meaning are replaced ×1.55 as fast (95% 0.90–2.75), close to the ×1.75 for accidental homophones, so one factor serves both.

**Starting words of invented languages.** Each copies the syllable-count shares of one of 21 real languages (every fifth of 107 ordered by their share of one-syllable words). Mean length 5.1 sounds (real 5.3, before 4.6).

**Homophony** on the same 540 or so meanings after a 25-century prehistory: 16% (19% before; real median 9.5%, 90th percentile 15.3%). Still too high. About 42% of it is accidental mergers of words averaging 3.2 sounds; invented languages start with 25% of words at 3 sounds or fewer and end with 27%, against 17% in real ones.

**Branches differ less in replacement than in sound change** (2026-12-14). The eight branches' paces above have a spread of 0.32 on the log scale, over 10–30 centuries. Drift supplies about 0.24 of that, so a branch's fresh draw for the replacement clock had spread 0.2 (`lexSpread`), not the 0.55 of the sound clock. *Replaced on 2026-12-17 by one rate for sounds and words, section 22.* With 0.55, single lineages kept anywhere from 19% to 63% of their words after 20 centuries.

**The mix differs by family** (2026-12-14). The shifted share of home-made replacements is drawn once per family, N(0.73, 0.12²) clipped to 0.4–0.9, the spread measured in section 15, and inherited. The total weight of shifting and building stays the same.

**After the faster pace and larger list (2026-12-14, last).** Basic words kept after 20 centuries: Latin 56–65% (real 60–66). Home-made and other replacements: 23% stretched, 26% built, 1% compound, 50% "another word" or invented (Latin and English, one lineage each, no neighbours to borrow from). **Homophony got worse**: 23% on the same meanings after a prehistory, against 11% in real languages (16% before the pace fix). More sound change merges more words, and those that merge average 2.8 sounds. Words of 3 sounds or fewer go from 24% at the start to 34% at the end (real 14%). Open.

**Pace check** (`tools/pace-check.js`, 20 centuries, share of sounds changed): invented languages 0.59 (0.43 before), Latin 0.59, Old English 0.62, Old Norse 0.53, Ancient Greek 0.46.

## 18. A larger word list (`tools/extra-meanings.js`, `tools/pick-senses.js`, `tools/import-more.js`, `tools/transcribe.js`)

**Meanings.** 446 CLICS meanings were added by hand-picking from those Panini lacked, each with a field, part of speech and era; Panini now has 1,819. Words that no language on the list had a word for used to come out as "another word" with no history; a longer list makes that rarer without keeping hidden words.

**Words.** Each starting language's missing meanings are filled from three places:
1. **English Wiktionary's translation tables.** These are sorted by sense, so "temple (of head)" doesn't get the building. `pick-senses.js` picks the table whose wording and languages agree best with the meaning; 1,789 of 1,819 have one. All picks were read through, and about 60 were corrected in `tools/senses-hand.js`.
2. **Wiktionary dictionaries of old languages**, matched by the first glosses.
3. **CLICS 4 word lists** of the same variety.

**One notation.** The sources write words in spelling, romanization or their own IPA. For each language and source, a converter is learned from words the list already has (`transcribe.js`: alignment by EM, then each symbol's sound voted by its neighbours) and scored on held-out words. Sources with over 30% wrong sounds are not used, and the best one comes first. A converted word may only use sounds the language's list already has. Multi-word translations are skipped.

| | languages | median words before | median words now |
|---|---|---|---|
| modern | 102 | 1,015 | 1,593 |
| ancient and reconstructed | 44 | 162 | 555 |

**Known limits.** Hittite, Avestan's Middle Iranian relatives, Proto-Austronesian and Proto-Oceanic gained little or nothing: no usable dictionary. Some senses are approximate in smaller languages, stress is by rule, and later loans count as ordinary words.

## 19. How often languages split (`tools/split-rate.js`)

**Before:** 0.11 splits and 0.03 extinctions per language per century, set by hand, the same for every family.

**Data.** Living languages per family in Glottolog 5.1, against published ages: 13 independent families (Indo-European, Austronesian, Turkic …), and 10 groups that descend from one attested or well-dated language, small ones included (Romance 70 after 20 centuries, Slavic 17 after 15, Greek 8 after 24, Goidelic 2 after 12, Armenic 2 after 25 …). **Model:** a birth–death process (Kendall 1948), conditioned on both first branches surviving (families) or on survival (one starting language).

| extinction 0.03 | splits per century | 95% |
|---|---|---|
| old families | 0.119 | 0.098–0.135 |
| **from one starting language** | **0.176** | **0.138–0.203** |
| both | 0.129 | 0.110–0.144 |

**Set: 0.17.** A run is one starting language over 10–40 centuries, which is the second row. The old families grow more slowly because their dead branches are gone from the count.
- *Extinction can't be fitted this way.* With both rates free, the fit runs to the edge of the grid (high splitting almost cancelled by high extinction), a known weakness of counts of survivors. It stays at 0.03 (*chosen*).
- *One rate for every family.* A single count per family says almost nothing about that family's own rate, so picking a family doesn't change it.
- *Ages are debated*, dated families are mostly large ones, and Glottolog's Romance and Germanic counts include creoles.
- Runs with more than 40 living languages are redrawn for speed, which lowers the counts in long runs.
- Median languages alive after 20 centuries: 9 (before 3); after 30: 17 (before 8).

## 20. Which links between words are real (`tools/clics-links.js`, `tools/import-clics.js`, `tools/import-routes.js`)

**Why.** "Mouth" could be built on "and". The evidence was German *Mund* (which ends in *und*), Ghari *manana* / *mana* and Yokuts *sama* / *ama*: three families, so it passed. Short words sit inside longer ones by luck, and the only guards were cutoffs chosen by judgement. Separately, about half of home-made replacements were "another word, not on Panini's list", which was a random new word.

**Tests for a link.**
1. *What is left over must be something.* X's word inside Y's counts only if the rest is a word of that list (2 or more sounds) or an ending or beginning the list uses again and again: for 3 or more words, and at least twice as often as other leftovers of its length. *M-* in *Mund* is neither. List (2025, https://doi.org/10.15475/calcip.2025.1.5) finds compounds by asking that both halves be words.
2. *More families than chance.* In each list, the chance that two meanings with words of these lengths are linked by accident is the share of such pairs that are linked. Summed over languages and families it gives an expected number of families; the Poisson chance of reaching the number seen must be below 0.001. Languages of a family are treated as independent, which overstates chance a little.
3. *One credit per word.* If X's word also means X2, the credit is shared in proportion to how often each link is seen elsewhere (8 rounds of EM), so *tear* is eye + water, not eye + beverage.

**Dealing the meanings out again** among words of the same length inside each list gives links that are all false, so it shows how many get through:

| | real, before | shuffled, before | real, now | shuffled, now |
|---|---|---|---|---|
| built on (3+ families) | 13,107 | 12,527 | 2,619 | 84–93 |
| compound (2+) | 2,999 | 8–14 | 1,506 | 6–10 |
| same word (2+) | 8,536 | 26,598 | 2,806 | 257 |
| same word (3+) | 4,023 | 7,629 | 2,710 | 132 |

The old "built on" list was hardly larger than a list of pure accidents. Shuffled counts run high for "same word" because shuffling spreads each list's shared forms over all pairs, so they overstate the false ones. About 3% of the new "built on" links are expected to be false.

**Against Urban (2012)**, *Analyzability and semantic associations in referring expressions* (Leiden, https://hdl.handle.net/1887/19940), Appendix E: hand-checked associations for 160 noun meanings in a worldwide sample, used only for checking. Of the sources Panini uses for the 121 meanings on both lists, the share his entry for that meaning mentions: 70% before (780 links), **92% now** (239). For the same sources against other meanings' entries: 17%. Compounds, both halves mentioned: 81% before (109), 73% now (163; links in 2 families are now let in). The price is coverage: built-on and compound links now include 11% of his recurrent meanings, against 20%. Text matching is crude, and his entries also cover shared words.

**Which half is the head.** Languages put the head of a compound last (*tree skin*) or first (*skin tree*). Each language's habit and each compound's head are solved together, from the order seen in each language, starting from six clear compounds (bark, tear, eyelid, nostril, skull, lip). It agrees with WALS 86A (order of possessor and noun) in 162 of 187 possessor-first languages and 53 of 83 possessor-last ones, 80% overall. So a language joins compounds in its possessor order. Before, the halves were in alphabetical order.

**Replacement without random words.** The weight for an existing word outside the list (32) is kept, but that word is now built on one with a linked meaning. Where CLICS has no link, the source is a meaning two links away, one linked in two families, or one to three related words chosen by hand for about 420 meanings (`tools/near-words.txt`, *heuristic*). Over 12 runs of 20 centuries (Latin, Proto-Indo-European, invented), share of replacements:

| | before | now |
|---|---|---|
| built on another word | 28% | 63% |
| stretched | 17% | 17% |
| borrowed | 18% | 17% |
| compound | 1% | 2% |
| invented | 36% | 2% |

Words sharing a form (15 runs): 16.4% before, 14.9% now. Raising the stretched share instead, to fill the gap, pushed it to 25%. The shifted-or-built survey of section 15 gives 72% (73% before).

## 21. Do simulated languages change enough? (`tools/change-check.js`)

**Question.** On 2026-12-01 simulated languages moved about 0.78 as far from their ancestors as real ones, and word replacement was ×4.8 too slow. Both have been rebuilt since (sections 12, 13, 17). This repeats the comparison at the current defaults, with more runs (the old scripts used 4, too few: Greek retention came out anywhere from 41% to 61%).

**Method.** One simulated lineage per run, from the real ancestor's words, over the real span, against the real descendants. Branches count equally; intervals resample branches.
- *Sound*: inherited words, the 25 groups of section 6, 24 runs. Once with the family's own table, which was built from these daughters, and once *held out*: an invented pattern from a table built without the family's branch.
- *Words*: IE-CoR's basic meanings, 14 pairs, 40 runs. The rates are fitted to IE-CoR.
- *Grammar*: settings that differ from the ancestor's, 13 pairs from recorded ancestors, 40 runs. *Strict* counts case once (WALS gives one number of cases, which Panini spreads over six markers) and drops the question particle.

**Result** (simulated change ÷ real change; 1 is right):

| | ratio | 95% | branches |
|---|---|---|---|
| sounds different, own table | 1.08 | 0.92–1.31 | 13 |
| sounds different, held out | 1.17 | 0.91–1.57 | 13 |
| broad consonant classes, own table | 1.19 | 0.95–1.49 | 13 |
| broad consonant classes, held out | 1.37 | 0.97–1.90 | 13 |
| outcomes other than the sound's commonest, own table | 1.28 | 1.04–1.71 | 13 |
| the same, held out | 1.71 | 1.27–2.43 | 13 |
| basic words replaced | 1.15 | 1.01–1.39 | 7 |
| **grammar settings changed** | **0.25** | **0.15–0.43** | 7 |
| **the same, strict** | **0.27** | **0.19–0.40** | 7 |

- **Sound: enough.** With the family's own table 79% of real daughters fall inside the simulated 10–90% range (right: 80%). Held out it is 65%. The last two measures hardly depend on notation, and they lean toward too *much* change. Held out, the most conservative languages are the ones missed: Greek, Armenian, Georgian, Old Spanish and Old Javanese (probably literary spelling) changed less than 90% of runs. They also carry the excess: without Greek, Armenian, Georgian and Old Javanese the first ratio is 0.93 (own table) and 0.88 (held out).
- **Words: enough, slightly fast.** Latin keeps 54% (10–90%: 43–67) against a real 60–66%; Old Irish 69% against 84%. Vedic is the other way, 36% against 29%.
- **Grammar: about a quarter of the real amount.** After 11 to 26 centuries from a recorded ancestor, real languages differ in about 15–40% of settings and simulated ones in 3–9% (strict; Russian 0% and Hindi 8% are the exceptions). What real ones did and runs rarely do: case endings giving way to separate words, new articles, SOV to SVO. From Proto-Indo-European the ratio is 0.54.
- **Deep time can't be judged from total distance.** Likeness to Proto-Indo-European above chance is 0.01–0.13 for real languages and 0.03–0.11 for simulated ones: both are nearly saturated. The old raw ratios (0.9 and up) say little there.

**Caveats.** Learned words in Wiktionary's pairs understate real sound change, and mismatched transcriptions overstate it, most at short spans (Old Tupi shows 0.38 after 4 centuries). The sound and word rates were fitted to much of this same data, so for them this tests the engine more than the rates; only the held-out row is independent. The grammar comparison is small, all Indo-European but one, and European languages share changes through contact. Its old languages are hand sketches. The gap is far larger than these doubts, but its exact size isn't settled.

## 22. One branch rate for sounds and words (`tools/sister-gap.js`, `tools/clock-words.js`)

**Why.** Icelanders can still read Old Norse; Danes can't. In 8 centuries Icelandic replaced 12% of its basic words and changed 25% of its consonants (broad classes, inherited words), Danish 28% and 44%. Panini drew the two rates separately, so they were unrelated, and word replacement varied little between branches. The owner's decision (2026-12-17): one branch rate drives both.

**Model.** Sound change runs at e^x, word replacement at e^(w·(x − family pace)); x is the branch's rate of section 13, with its spread and drift.

**How strong is the tie (w)?** Fitted on 39 daughters of four recorded ancestors in IE-CoR: the spread of their replacement pace, less sampling noise, against the spread x should give them.

| | centuries | sisters | spread left | x alone gives | best w |
|---|---|---|---|---|---|
| Old Norse | 8 | 7 | 0.32 | 0.28 | 1.14 |
| Ancient Greek | 24 | 5 | 0.07 | 0.23 | 0.29 |
| Latin | 21 | 16 | 0.00 | 0.24 | 0 |
| Vedic | 37 | 11 | 0.00 | 0.18 | 0 |

- Together **w = 0.27 (95% 0–0.59)**. w = 1 (words and sounds equally) fits clearly worse (2Δl 16.7).
- **Set to 0.6** (*chosen*): the top of the range. Below it, languages as different as Icelandic and Danish stay rare; above it, Latin's daughters would keep 29–70% of basic words (w = 1) where the real ones keep 60–66%.
- *The link itself is thinly supported.* Within families, word and sound change correlate at 0.83 with Scandinavian included and 0.16 without (18 languages). The Romance and Indo-Aryan sisters differ too little to say much.

**Result.** How often four simulated daughters of Old Norse differ at least as much as Icelandic and Danish (Old Norse table):

| | split at once, before | now | branching families, before | now |
|---|---|---|---|---|
| basic words replaced (17 points apart) | 23% | 41% | 3% | 7% |
| consonants changed (19) | 59% | 53% | 13% | 19% |
| words still recognisable (29) | 44% | 53% | 5% | 15% |
| correlation of word and sound change | 0.10 | 0.63 | 0.09 | 0.47 |

300 runs for the first pair, 150 families for the second. *Recognisable*: at most a third of the consonant classes differ from the Old Norse word.

- Total change (section 21) barely moves: words replaced ÷ real 1.16 (95% 1.00–1.43), sounds 1.08 (own table), 1.16 (held out).
- **Branching families still differ much less** than lineages that split at once. Some of their languages split late, and a new rate at every split averages out: a conservative branch doesn't stay conservative. Inheriting part of the rate at a split would address the second.
- Grammar has no branch rate and hardly changes (section 21); it waits for the rebuild.
