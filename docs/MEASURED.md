# The measured change model

*How to read this.* The sections are in the order the work was done, and each test describes the engine of its time. Where a later section changed something, the earlier one says so. [MODELS.md](MODELS.md) describes Panini as it is now.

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

**Saturation** (no correction yet). The hazard −ln(share unchanged)/t is right for "changed at least once", even if a sound changed several times. What long edges get wrong is different: a sound that changed and changed back (A > B > A) counts as unchanged, so the hazard is too low; a chain (A > B > C) is recorded as one direct change, so the outcomes are wrong; the 3% floor caps the fastest cells; and a sound's context can itself change over the span. The accurate treatment is a continuous-time Markov chain fitted on all edges at once, as in phylogenetic substitution models. The pace fit (section 6) absorbs part of the bias on average, not cell by cell.

## 5. Drawing changes in the simulator (`src/tablechange.js`, `soundChangeStep` in `engine.js`)

**Which table.** "Sound changes like" picks a family table. Auto uses the closest measured family of the starting language (`autoTable` in `src/ui.html`: Romance and Italic use Latin; North Germanic, Old Norse; Indo-Aryan, Sanskrit; Slavic by subgroup, and so on). A language with no measured family, or an invented one, gets an **invented family pattern** (section 12), drawn around the Indo-European table for an Indo-European language and around all families otherwise. The averaged tables ("Indo-European (average)", "All measured families (average)") stay available. "Hand-written changes only" turns the table off and gives the old catalog back. The engine's default without the page is an invented pattern around all families (`synthetic`).

**Each century, in each living language:**
1. **Opportunities.** Every (sound, context) the lexicon has. A two-sound input (a diphthong: vowel + vowel or glide) counts only if the table has it as an input.
2. **Firing.** Each cell fires with probability `1 − e^(−h · s)`, where h is its hazard and `s = tableScale × e^(x_sound) × (1 + burst)`: the fitted pace (below), the lineage's sound clock (MODELS.md section 7), and the extra changes of a burst after a split. With bursts on, `tableScale` is also slowed to ×0.86 (section 29). A sound fires at most once per century; its first cell in lexicon order that fires seeds the rule.
3. **Outcome.** Drawn from the cell's outcome shares.
4. **Reach.** The rule also covers each of the sound's other contexts with probability `min(1, p′ / p)`, where p and p′ are the chance of that same outcome in the seed context and the other one (`share × (1 − e^(−h))`). So k > t͡ʃ spreads to every context before a front vowel, where it is as likely, and almost never to contexts before back vowels. *Chosen*: real rules cover a natural set of contexts; this lets the data say which.
5. **Voicing partner.** For an obstruent, its voicing partner (k ~ g) joins the rule, in the same contexts, with the outcome's voicing flipped (t͡ʃ ~ d͡ʒ), if the partner's own cell gives that outcome at least 0.25 times as often as the seed's (*chosen*). Real changes usually hit a natural class; this extends a rule only where the table shows the partner doing the same.
6. **Applying.** Left to right through each word, all matches at once; a vowel's stress passes to the first vowel of its outcome; then stress is reassigned by the language's stress rule, as for every change. Irregularity (3% of words escape, MODELS.md section 3.2) applies; a word never loses its last vowel.
7. **The pull toward real languages** (section 10) then accepts the change or has another drawn. Table rules skip the homophone brake and the PHOIBLE pull of MODELS.md sections 3.4 and 3.6 (*chosen*): the measured outcomes already include whatever real languages do about mergers and rare sounds, and filtering again would count it twice. The leftover hand-written changes do pass both.

**Back-off** for a sound or context the family's table lacks: the all-families cell; else the nearest measured sound in the same context within feature distance 2.5, with its outcomes carried over by their feature difference (k > t͡ʃ becomes g > d͡ʒ) and its hazard × 0.7 (*chosen*: borrowed evidence counts for less); outcomes that don't make a plain IPA symbol are dropped. Invented languages lean on this most.

**The hand-written catalog, for what the table can't express.** The table sees one sound at a time in a one-sound context, so it can't express two sounds fusing (vowel + nasal > nasal vowel, r + t > ʈ, nasal + stop > ᵐb), changes conditioned two sounds away (umlaut, height harmony), stress, metathesis, chain shifts, insertions, or the PIE-specific laryngeal changes. These 19 catalog types stay: degemination (restored in the third round, section 10), stress shift, metathesis, umlaut, the long-vowel chain shift, height harmony, prothesis, an added final vowel, final epenthesis, cluster assimilation, nasal assimilation, compensatory lengthening, syllabic resonants, guttural coloring, guttural vocalization, retroflexion, prenasalization, vowel nasalization, satem. They make up 7.2% of the classified Index Diachronica rules (558 of 7,758), so each century their number is Poisson with mean `expected table firings × 0.072 / 0.928`, keeping that share. Among themselves they are weighted as before (the starting language's Index Diachronica profile, with the strictness setting). The leftover-sound clean-up (MODELS.md section 3.5) still runs.

## 6. Fitting the pace (`tools/fit-table.js`)

*Since refitted with the pull toward real languages: 0.14 (section 10).*

**The one fitted number: `tableScale` = 0.10** (third round, 25 attested groups; 0.11 after the second round, 0.09 after the first). The hazards say how fast each cell changes relative to the others. But one real rule touches many cells at once (k before e, before i, after a vowel …), and the data credits each of them with the rule's rate; a firing cell then recruits the others (reach, voicing partner). So the scale is roughly 1 / (cells per rule), and has to be fitted.
- **Data.** Every group of attested edges: one ancestor over one span (Old English > Middle English and Middle English > English are two groups; Sanskrit > Pali, > Prakrit and > modern languages are three): 21 groups since the second round. Proto-languages are excluded (section 2, circularity).
- **Simulation.** From the ancestor's own words (the first 1,500 that have a daughter), for the real span: one lineage, no splits, no word replacement (the real pairs are inherited words only), no contact, the family's own table.
- **Score.** Measured exactly as the real pairs (section 3): distance per ancestor consonant, per ancestor vowel, and share of sounds unchanged, against the mean of the real daughters; the sum of squared absolute errors, every group weighted equally. *Chosen*: the first round used relative errors, but with families whose real change is tiny (Old Spanish vowels 0.10 per sound) a small miss becomes a huge relative one and those few groups decided the fit.
- **Third round** (25 groups): total error 0.08: 4.64, 0.10: 4.01, 0.11: 4.11, 0.12: 4.94, 0.14: 5.60; set to 0.10. The new attested groups: Old Galician-Portuguese best 0.10, Old Anatolian Turkish 0.10, Old Tupi 0.12, Old Javanese 0.12. *Caveat:* Old Javanese > Javanese keeps 94% of sounds unchanged over 1,100 years, implausibly few changes; Wiktionary probably lists modern words in conservative literary spelling. It stays in, flagged.
- **Search** (second round). A grid, 3 seeds per value. Total error: 0.06: 5.6, 0.08: 3.9, 0.09: 3.7, 0.10: 3.7, 0.11: 3.1, 0.12: 3.6, 0.13: 3.8, 0.15: 5.6; seed noise about ±0.5. The minimum lies between 0.10 and 0.12. First round (Latin and Old Norse only, relative errors): 0.09.
- **Families differ.** The best scale per group ranges from 0.06 (Old Armenian, Old Spanish, Old Japanese) to 0.15 (Middle Korean, Old Czech, Sanskrit > modern, Prakrit). One global pace is a compromise; a family's own table carries its relative speed but not all of it.

## 7. Validation

**A correction first.** An earlier comparison ("words changed", and consonants against vowels) let simulated languages replace words, while the real pairs contain only inherited ones. Replaced words count as wholly changed, which inflated Panini's distances, especially for vowels. With word replacement off, the old hand-written catalog matches Latin > Romance well on the overall measures, and the claim that Panini changed vowels twice as much as real languages does not hold.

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
- **For a branch the table hasn't seen, the pooled table is only a little better than the catalog** (gap 0.39 against 0.44, overlap 23% against 21%). Fifteen more ancestors didn't change that: averaging other families' exact outcomes cell by cell is a weak guess for a new family. What carries over between families is more likely general tendencies (voiceless stops voicing between vowels, k palatalizing before front vowels) and their rates than the exact outcomes; section 12 models that.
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

With 35 families the pooled table is no longer distinguishable from the hand-written catalog for an unseen branch, on any measure. More data does not make an *averaged* table generalize; a family's own table remains clearly better. This is the case for drawing synthetic templates from the distribution of family templates (section 12) rather than averaging them.

**Long runs** (`tools/degeneracy.js`): the living languages after 14,000 years from English (26 languages, 3 seeds), on the core list of about 150 meanings, against the real languages Panini ships (115 with at least 80 core meanings):

| | real: mean (5–95% range) | catalog | table |
|---|---|---|---|
| words sounding exactly like another core word | 3.3% (0–11.6%) | 54% | 37.5% |
| mean word length (sounds) | 4.6 (3.6–6.0) | 3.4 | 2.9 |
| share of the commonest sound | 14% (9–22%) | 30% | 19% |
| vowel qualities over 2% of vowels | 6.7 (4–10) | 4.5 | 10.8 |
| words with a run of three identical sounds | 0% | 0.7% | 1.0% |

Both models erode words into homophones far beyond any real language. The cause is not in the sound changes: real languages renew words that have become too short or ambiguous, and Panini's word replacement was then blind to both. That is a separate, lexical matter (sections 14 and 17).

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
- This is the scatter *around* a family's pattern. Whether the family's pattern itself differs from other families' (its "flavour") is a separate question, the consistency test of section 11. A family can have a distinct flavour and loose sisters at once.
- *Caveats:* the between-families figure mixes spans (5 to 45 centuries) and includes reconstructed ancestors; longer spans scatter more. Families with two sisters have wide intervals.

## 9. What a human language looks like (`tools/state-profile.js`)

The target for the Metropolis-style step (section 10): a profile of real languages as *states*, and a test that it tells real languages from the degenerate long runs Panini produced before that step existed.

**Features**, on the core vocabulary (about 150 meanings), computed the same way for real and simulated languages: word length (mean, log) and its spread; share of words sounding exactly like another; share of words with three identical sounds in a row; share of the commonest sound; evenness of sound use (normalized entropy); share of vowels among sounds; vowel qualities over 2% of vowels; consonants over 1% of consonants; share of vowel-final words; mean consonant-cluster length; PHOIBLE typicality of the sounds used. Shares on a logit scale, counts and lengths on a log scale.

**Profile.** A multivariate normal fitted to 139 real languages (every attested starting language with 80 or more core meanings; reconstructed ones left out; the tests fail if the engine's copy falls behind the word lists), its covariance shrunk 30% toward the diagonal (*chosen*) and every feature's spread floored at 0.5 on its scale (*chosen*: with about 110 languages of 150 words the data can't resolve rates below about one word in a few thousand; without the floor, the triple-run feature, where nearly every real language sits at zero, made a single such word count as five standard deviations). A language's distance from the human range is its Mahalanobis distance.

**Evidence test.** Thresholds from leave-one-out: each real language against a profile fitted without it. Median 1.7, 95th percentile 3.4, 99th 4.0. The most atypical real languages are Old Church Slavonic 4.8, Telugu 4.0 and Kannada 3.9 (almost every word ends in a vowel) and Abkhaz 4.0 (one very common sound).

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

**Long runs with the defaults** (`tools/degeneracy.js 140 3`, 26 languages from English): homophones among core words 27.9% (no pull 37.5%, catalog 54%, real 0–11.6%); word length 3.8 (2.9 without; real 3.6–6.0); commonest sound 18% (real 9–22%); vowel qualities 8.0 (real 4–10); triple runs 0.1% (1.0% without). Everything but homophony is inside the real range; homophony needs word renewal (section 17).

**A rejected change is redrawn** (`REDRAWS` = 8). The table's rates count changes that happened, but the pull simply cancelled some of them, so languages changed too little, invented ones most: over 20 centuries they changed 0.43 of their sounds with the pull and 0.59 without. Now the pull chooses *which* change happens: a rejected one is replaced by another, drawn by the cells' rates, up to 8 times. The pace was refitted on the 25 attested groups with even clocks (`--cfg '{"fixedRates":true}'`, 3 seeds; before this the random clocks added noise to the fit):

| pace | total error | sounds unchanged (real 59%) |
|---|---|---|
| 0.10 | 6.49 | 66% |
| 0.12 | 3.98 | 63% |
| 0.13 | 3.63 | 61% |
| **0.14** | **4.69** | **59%** |
| 0.15 | 5.12 | 60% |
| 0.16 | 3.50 | 59% |

The error is flat and noisy from 0.12 to 0.16, so the share unchanged decides. Rerun on the current engine: 0.12 gives 3.45 and 62%, 0.14 gives 4.78 and 59%, 0.16 gives 4.63 and 59%.

**Set: 0.14**, the slowest pace whose share unchanged matches the real pairs.

**Choices** (*chosen*): only sound changes are gated, not word replacement or grammar; irregular exceptions are ignored in the preview; the hand-written catalog's own acceptance (homophone brake, PHOIBLE pull) applies to hand-written changes only, the leftover types included.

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
| families around all families | −0.05 (calibrated in the engine, below; −0.60 before that) | 1.20 | 0.57 | 1.25 | 0.17 |
| Indo-European families around Indo-European | 0 (calibrated in the engine; fitted −0.61) | 1.20 | 0.57 | 1.05 | 0.20 |

- **μ, σ, τ (fitted, maximum likelihood).** Pace and flavour are separated here: τ is the spread of a family's overall pace once each cell's own scatter (σ) is allowed for, so it doesn't suffer from the flavour leak of section 13. The family pace is integrated out (Gauss–Hermite over p, outside the per-cell integral), and μ, σ and τ are fitted jointly by marginal likelihood. Estimating each family's pace first and taking their variance gave τ = 0.91 (0.73 for Indo-European), which is too large because those estimates are noisy; the marginal likelihood gives 0.57 at both levels.
- **μ for all families is calibrated, not fitted.** With the pace in, the jointly fitted μ (−1.37) leaves synthetic daughters keeping 15.5% (9–20%) more sounds unchanged than real ones in the plausibility test below. μ = −0.98, which keeps the average log-hazard of the fit without a pace term, still leaves 9%. So μ is set to −0.60, where the shares match (+1%, −6 to +6). The likeliest cause is weighting: the fit counts each family once, but the plausibility test counts daughters, and families with many daughters (Sanskrit, Proto-Japonic, Proto-Slavic) are among the faster ones. For Indo-European the fitted μ (−0.61) already passes (+6%, −2 to +9). Not yet resolved.
- **μ calibrated in the engine.** The values above were matched in the statistical model, which leaves out how the engine draws rules. Run in the engine on the 25 attested groups (`node tools/fit-table.js --table synthetic --mu … --scales 0.14 --cfg '{"branchSpread":0}'`), they left invented patterns too slow: 70% of sounds unchanged against a real 59%. Trying −0.6, −0.4, −0.2 and 0 gave 70, 65, 63 and 58%, so μ is −0.05. The Indo-European base, on the 19 Indo-European groups (real 56%), gave 67, 65, 59 and 56%, so it is 0.
- *Before the pace term:* one z per family and cell, The family's pooled count of unchanged words is binomial with P = e^(−h·t) at the family's mean span, and the likelihood is integrated over z (24-node Gauss–Hermite quadrature, checked: E[z²] = 1, E[z⁴] = 3, E[e^z] = e^0.5). μ and σ came from a grid search (5,515 cells; 3,862 for Indo-European): μ −0.82, σ 1.20 (Indo-European −0.44, 1.22). The cell scatter σ is unchanged with the pace term. The base is a mean of hazards, pulled up by the fast families. *First tried and rejected:* a Gamma(κ) multiplier with mean 1, κ by moments (0.24). The moments are dominated by cells where a slow base meets a fast family, so κ came out tiny: most synthetic cells almost never changed, and synthetic daughters kept 19% (Indo-European 36%) more sounds unchanged than real ones.
- **α (fitted, method of moments).** The scatter of a family's outcome shares among changes around the base's, after subtracting the multinomial sampling variance (as in section 8). It is loose: a family usually favours one or two outcomes per cell, and which ones varies.
- **ν (measured).** The share of a family's changes going to outcomes the base never shows in that cell. 61% of these are outcomes the same sound takes in its other contexts (hence the pool), 34% appear elsewhere in the base, and the rest nowhere. They carry 26% of real daughters' log-likelihood under the base, so leaving them out made synthetic families far too close to the base.

**Plausibility test** (likelihood). Is a synthetic family as different from the base as a real family, and no more? Each real daughter (140 in 15 branches) is scored by the base: mean log-likelihood per opportunity, as in section 11. Then daughters with the same cells, opportunities and span are generated (a family drawn around the base, a daughter drawn around its family with Dirichlet α_sis = 1.21, the pooled spread of sisters around their family, then multinomial counts) and scored the same way, 20 draws each. Means with 95% intervals by a bootstrap over branches:

With the family pace (all families at μ = −0.60, Indo-European at the fitted values):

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

Without the pace term, synthetic − real was +0.22 (−0.01 to 0.41) for all families and +0.16 (−0.23 to 0.43) for Indo-European, with synthetic daughters keeping 6% and 3% more sounds unchanged than real ones.

- The **calibration** row checks the daughter layer: with a daughter's real sisters as its family, generated daughters sit as far from the base as the real one (slightly further). So the synthetic − real row tests the family layer alone.
- Without a family layer, generated languages are much too close to the base. Synthetic families close about two thirds of that gap, and what is left is not distinguishable from zero at 95%. They are still a little too close, mostly in which outcomes they take (+0.22 per change). The likeliest cause is the 34% of novel outcomes from outside the same sound's other contexts, which a synthetic family draws from the wrong pool, so they are less spread out than real ones.
- *Caveat:* μ, σ and τ are fitted to the same families' unchanged counts that the plausibility test scores, and the all-families μ is calibrated on this very test. The unchanged-count rows are therefore a fit check, not an independent test. The changed-count rows are not fitted.

**In the simulator** (before the pace term; rerun below). Long runs (`tools/degeneracy.js`, 140 centuries from English, 26 languages) are more human-like with a synthetic pattern than with the averaged table: homophony 16% against 28% (real languages 0–12%), the commonest sound's share 15% against 18% (real 14%), mean word length 4.0 against 3.8 (real 4.6), vowel qualities 9.4 against 8.0 (real 4–10). Hand-written catalog: 54%, 30%, 3.4, 4.5.

**Long runs with the family pace and the fitted clocks** (same test): invented pattern homophony 11.6%, commonest sound 13%, word length 4.3, vowel qualities 9.3, triple runs 0%: all inside the real range. Averaged table 27.4%, 17%, 3.8, 7.1; hand-written catalog 33.0%, 35%, 5.0, 3.8 (runs of three identical sounds 3.4%).

**Held out** (before the pace term and the clock change; `tools/heldout.js --scale 0.13 --seeds 3`, then `tools/bootstrap-tests.js`; 25 groups in 13 branches, branch bootstrap). This was the engine of the time (pace 0.13, the pull of section 10 on), so all four models were rerun. The synthetic pattern is drawn around a table built without the group's branch, one pattern per seed:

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
- **No clear growth with depth.** A line var = a + b·T gives b = −0.0045 per century (95% −0.011 to 0.003). Brownian drift from a shared starting rate predicts var = σ²·T/3 per language. Fitting that through the origin (weights sisters − 1) gives **σ = 0.098 per century (95% 0.068–0.120)**; the engine uses 0.094 (part 3). A larger σ would show as growth that isn't there; a smaller one would leave the spread at short spans unexplained.

**2. Is pace inherited?** (`clock-relatedness.js`). Every daughter (123) on one common scale: k against a base built from all families outside its branch. Pairs of daughters are compared by how they're related; pairs sharing a daughter language (Latin > Spanish and Old Spanish > Spanish) are left out. 95% intervals by a bootstrap over branches:

| how related | sd of log pace per language | pairs |
|---|---|---|
| sisters | 0.12 (0.00–0.22) | 304 |
| same branch, different ancestor | 0.38 (0.26–0.50) | 552 |
| Indo-European cousins | 0.45 (0.25–0.69) | 2,012 |
| unrelated | 0.67 (0.45–1.24) | 4,592 |

Sisters ÷ unrelated: 0.17 (0–0.37). **Pace is inherited**: an uncorrelated clock (fresh rates at every split) would make sisters differ as much as unrelated languages.

**3. The clock fitted** (`clock-fit.js`). An Ornstein–Uhlenbeck process on the log rate, inherited at splits: the correlation between two lineages decays as e^(−θ·t) along each side from their split, and the spread levels off at a long-run variance v. Each of 83 daughters (one edge per language, from its oldest ancestor) contributes its mean log pace over its span. The covariance of two daughters follows from their split date: the ancestor's for sisters; the branch's proto-language for the same branch (Proto-Germanic −500, Proto-Celtic −800, Proto-Uralic about −2500, Proto-Malayo-Polynesian −2500 …, rough midpoints); about −3500 for Indo-European cousins; none for unrelated families. Each daughter also has its sampling noise and a residual η. μ comes from generalized least squares; θ, v and η from a grid search on the likelihood.

- **θ = 0.0055 per century**, a correlation half-life of about 126 centuries (profile 95%: θ about 0.003–0.014). **Long-run sd √v = 0.89**, probably inflated: the residual η came out at 0, so flavour leaking into pace is absorbed by v. **σ = √(2θv) = 0.094 per century**, agreeing with the sister-only fit of 0.098.
- **Inheritance is strongly supported:** against "all lineages independent", the likelihood ratio is 63.8 (p = 0.001 is 10.8).
- **Within a few thousand years it is close to Brownian drift.** Over 80 centuries the spread of one lineage is about 0.68, against 0.84 for pure Brownian drift.

**What the engine does** (a design choice): an **uncorrelated clock**. Every branch, the first one included, draws its log rate afresh around its family's pace, N(pace, 0.55²). Along the branch it drifts as fitted above (σ = 0.094, θ = 0.0055), around the family's pace. The spread 0.55 (95% 0.38–0.70) is fitted to the 14 sister sets with `tools/clock-uncorrelated.js`: sisters differ less than 0.55 because each one's pace averages the branches on its way. This keeps the measured closeness of sisters and the wide gap between families, and gives neighbouring branches visibly different paces. It gives up part 2's middle levels: two branches of one family are no closer than any two. The engine doesn't use the inherited clock described above.

**4. Bursts and lulls** (`tools/clock-episodes.js`; *not used*: the fresh draw per branch gives the short-term variety, and having both would count it twice; for the bursts at splits added later, see section 29). Every pace above is an average over 8–28 centuries, so it can't show anything faster. With σ alone, a rate typically moves by only ×1.2 in 10 centuries. But among sisters the spread is *larger* over short spans than long ones, which slow drift can't produce and short episodes can, since they average out (variance 2s²m/T for episodes of spread s lasting about m centuries). Fitted to the 14 sister sets:

| episodes last (m) | s, σ also fitted | 2Δl against drift only | s with σ = 0.094 | 2Δl against no episodes |
|---|---|---|---|---|
| 1 century | 0.76 (0.00–0.92) | 22.9 | 0.50 | 16.7 |
| 2 | 0.56 (0.18–0.70) | 22.7 | 0.36 | 16.3 |
| 3 | 0.46 (0.24–0.58) | 22.4 | 0.32 | 15.8 |
| 5 | 0.40 (0.12–0.48) | 21.8 | 0.26 | 15.1 |

- Episodes are well supported. How long they last is not: only s²·m is determined.
- Sisters alone would put σ at 0, but the levels above sisters (part 2) need the slow inherited drift, so σ stays at its part 3 value.
- The fit allows an error of 0.08 in each set's spread (chosen). With 0.04 or 0.12, s doesn't move and 2Δl (σ kept) is 20.9 or 11.3.
- It leans on a few short-span sets (Old Norse, Proto-Slavic against Old East Slavic), so more sets with short spans would test it best.

**Caveats.**
- On a common base, a family's flavour leaks into its pace: a family whose changes fall in cells the base rates as slow looks fast. That inflates the levels above sisters, "unrelated" most. τ (section 12) is fitted with flavour modelled separately, so it doesn't have this problem.
- Data problems sit at the slow end: Proto-Malayo-Polynesian (45 centuries, saturation), Ancient Greek (learned words), Old Georgian.
- Sisters share history after their ancestor (Spanish and Portuguese through Ibero-Romance), so they look more alike than independent lineages, more so at greater depth. That would hide some growth with depth.
- Only the sound clock is measured here. Word replacement follows it (section 22); irregularity and borrowing use the same scheme by analogy.

## 14. Are homophones replaced faster? (`tools/homophone-replacement.js`)

**Question.** When sound change makes a word identical to another, the engine raises its chance of being replaced (MODELS.md section 4.2). The factor was 2.5, copied from the `conlang` package. What do real histories say?

**Data.** IE-CoR (Heggarty et al. 2023, CC BY 4.0): 170 meanings with expert cognate judgements. 23 attested ancestors are paired with their modern descendants: Latin, Old Spanish, Old French and Old Catalan with Romance; Ancient Greek with the Greek varieties; Old English, Old Icelandic, Old Swedish, Old and Middle High German, Middle Dutch and Old Frisian with Germanic; Vedic with core Indo-Aryan (Nuristani left out); Old Irish, Old and Middle Welsh, and Old and Middle Breton with Celtic; Classical Armenian with Armenian; Old Polish, Old Czech and Old Church Slavonic with Slavic; Middle Persian with Persian. That gives 11,037 ancestor–descendant rows. A row is *kept* if the descendant's word for the meaning is in one of the ancestor word's cognate sets, else *replaced*.

**Homophones.** A meaning is an accidental homophone in the ancestor if one of its forms is identical, ignoring stress, length and separators, to a form of another meaning with a *different etymon*. Same form and same etymon (a cognate superset, else root form and language) is polysemy, one word with two senses, and those rows are left out. IE-CoR's cognate sets are per meaning, so without the etymon test polysemy counts as homophony. A first run without it gave 1.59 (1.02–2.84) on 386 rows. With the test, 72 polysemies are left out and **20 accidental homophones** remain (78 rows).

**Model.** P(kept) = e^(−s_m · k_p · β^H): s_m is each meaning's own rate, k_p each pair's own (span and pace together), H = 1 for a homophone. Fitted by maximum likelihood (alternating one-dimensional searches); 95% interval by a bootstrap over branches (300).

**Result.** Homophones kept: 35 of 78, against 42.6 expected if homophony made no difference. **β = 1.75 (95% 0.33–4.52).** The best estimate is that a homophone is replaced 1.75 times as fast, but the interval is consistent with no effect and with the old 2.5 alike. The engine uses 1.75 (`HOMOPHONE_FACTOR`).

**Caveats.** Homophony is seen only at the ancestor's date. It may have been resolved by sound change soon after, which pulls β toward 1, while the engine applies its factor only while two words are identical. Lists of 170 meanings have few homophones, and most of these are Romance (34 rows) and Indo-Aryan (22). More data, such as larger lexicons with dated cognates, would narrow it.

## 15. Word links from CLICS 4 (`tools/clics-*.js`, `tools/import-clics.js`, `src/linkdata.js`)

*In use since section 17, with the links tested in section 20. Before that the engine drew meaning shifts from another database, DatSemShift.*

**Question.** When a meaning needs a new word, where does it come from, and does that depend on the family?

**Data.** The word lists behind CLICS 4 (Tjuka, Forkel, Rzymski & List 2026, CC BY 4.0): 2,158 languages, 247 families, 1,730 concepts. Every pair of meanings is counted directly from the forms; CLICS's communities are not used (188 concepts are alone in theirs). Glottolog's placeholder family "Bookkeeping" is left out.

**Family map** (`tools/clics-families.json`). All 151 site languages have a Glottocode, and all 22 site families are in CLICS. 120 of the languages are there themselves; the other 31 (mostly ancient) are tied to their closest relatives in Glottolog's tree. Eight site families (Basque, Kartvelian, Ainu, Yeniseian and Nivkh with one CLICS language each, Abkhaz-Adyge, Chukotko-Kamchatkan and Yukaghir with two) have too few languages for a pattern of their own.

**Links** *(counts before the chance test of section 20)*. *Same*: one word has both meanings (undirected; 8,536 pairs in 2+ families). *Part*: Y's word is X's word plus more (directed; 13,107 in 3+ families). *Compound*: the rest is itself a word (2,999 in 2+). p is the mean of the families' rates, shrunk as if five more families showed nothing. Of the 147 core meanings, 143 have a word they can take over and 145 have some route (DatSemShift, as used before: 30); of all 1,032, 757 and 794.

**Do families differ in their links?** (`tools/clics-family-test.js`) Each branch is predicted from its family's other branches, shrunk toward the other families with weight κ. Best: κ = 8 counting all links, **κ = 16** counting only links whose word isn't recognisably inherited from a sister. A family's own data helps (typically ×1.0–1.6 likelihood per link; Indo-European ×1.36), but a table from the family alone (κ → 1) does worse than the global one. It holds inside a single source too (NorthEuraLex only: Uralic ×1.38, Indo-European ×1.28), so it isn't only dictionaries differing. So: one global table, with each site family's lean on top (κ = 16).

**Shifted or built?** (`tools/clics-mechanism.js`) For pairs of sister languages, each replaced meaning is checked: is the new word the sister's word for a linked meaning (shifted), or the language's own word for one plus more (built)? Corrected for chance, for meanings missing from the lists and for sources the sister has lost. Over 48 families about 26% of replacements are traceably shifted and 11% traceably built. The rest are loans, inventions and sources the lists don't show, which word lists can't tell apart. Of the traceable ones **72% are shifts, 28% built**, with a real spread between families of about ±18 points (figures after the links were rebuilt, section 20):

| Family | Shifts | Family | Shifts |
|---|---|---|---|
| Austronesian | 89% | Uralic | 72% |
| Tungusic | 87% | Japonic | 69% |
| Mongolic-Khitan | 78% | Sino-Tibetan | 60% |
| Indo-European | 80% (76–85) | Nakh-Daghestanian | 45% (35–60) |
| Koreanic | 76% | Hmong-Mien | 44% |
| Turkic | 74% (55–85) | Tai-Kadai | 40% (29–46) |

IE-CoR's etymologies, read independently, give about 72% for Indo-European (60–70% existing words against 25% derived). So the split between shifting and building is worth keeping by family, shrunk toward the mean. The engine still uses the first survey's mean of 73% and spread of 12 points. The mean holds; the spread is narrower than now measured.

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
2. Otherwise an existing word is stretched, or a longer one is built, in the run's own proportion: drawn around the mean of section 15 (73% stretched, sd 12 points, kept within 40–90%). The route is drawn in proportion to its CLICS probability (3+ families; for built words 0.5% or more, since short words turn up inside others by chance). A word already covering two things isn't stretched to a third.
3. With no route of that kind, the other kind is tried, then a new word is invented.

**What comes out** (20 runs to the metal age, 10,240 arrivals): 29% borrowed, 29% stretched, 34% built, 7% invented. WOLD's mean borrowed share for these meanings is 42%; runs fall short because someone has to have the word first. Of the home-made words that had both routes 57% were stretched, below the intended 73%, because the language often lacks a free source. 130 of the 197 later meanings can be stretched into and 163 built; 26 have no route (train, hospital, holy …).

**Known problem.** At the end of a 25-century prehistory 24% of words share their form with another. About half of that is there without any arrivals (12–13% in a forager-only run); the rest is partly the stretching itself, which is what colexification is.

*Since section 17: the table is `src/routedata.js` and serves ordinary replacement too; the prehistory starts from four unrelated languages. Arrivals over 20 runs are now 35% borrowed (29% before), and 15% are the first in their world (32% before).*

## 17. How often words are replaced, and by what (`tools/meaning-turnover.js`, `tools/replacement-rates.js`, `tools/shift-sources.js`, `tools/short-words.js` → `src/ratedata.js`)

**Why.** Replacement was about ×4.8 too slow, and nearly half of home-made replacements were the old word plus the diminutive suffix, stacked again each time.

**Rates.**
1. *IE-CoR*: 169 meanings, 69 ancestor–descendant pairs with the dataset's own dates, 11,278 rows. P(kept) = exp(−s·pace·T). The eight branches count equally, and their average pace is 1. Paces: Indo-Aryan 1.82, Greek 1.18, Germanic 1.08, Romance 1.07, Celtic 0.92, Iranian 0.89, Slavic 0.71, Armenian 0.70.
2. *Other meanings* are predicted by ridge regression from how often sister languages in CLICS 4 differ (247 families, 3,580 pairs, 1,122 meanings), the field, and WOLD's borrowed share. Held out, the prediction correlates at r 0.50 with the IE-CoR rates, with an error of 0.79 log units (a factor of about 2.2). The old formula managed 0.39.
3. Median per century: 2.2% for IE-CoR meanings, 2.9% for all (old formula 0.6%). Slowest: numerals, *name, ear, tongue, hand, I, louse, tooth*. Fastest: *throw, dirty, fork, push, think*.

**The total stays at the measured rate.** The rates count every replacement of a word, whatever caused it. The engine added two things on top: homophones replaced ×1.75 as fast (offset only for a language with 10% homophones), and the new word an old meaning gets when its word moves away (below). Together they made replacement 12–20% too fast. Now each century's rates are scaled so that homophones change *which* words are replaced, not how many, and a word replaced because its old one moved uses up part of the following centuries' share. Words never replaced after 20 centuries, one lineage, clocks fixed, 8 runs:

| | the rates ask for | before | now |
|---|---|---|---|
| Latin | 55.8% | 50.4% | 55.7% |
| Ancient Greek | 55.9% | 49.9% | 55.7% |
| Finnish | 55.8% | 50.6% | 55.7% |
| Mandarin | 55.9% | 48.3% | 55.2% |

A bootstrap of the rates has not been done.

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

**Branches differ less in replacement than in sound change.** The eight branches' paces above have a spread of 0.32 on the log scale, over 10–30 centuries. Drift supplies about 0.24 of that, so a branch's fresh draw for the replacement clock had spread 0.2 (`lexSpread`), not the 0.55 of the sound clock. *Since replaced by one rate for sounds and words, section 22.* With 0.55, single lineages kept anywhere from 19% to 63% of their words after 20 centuries.

**The mix differs by family.** The shifted share of home-made replacements is drawn once per family, N(0.73, 0.12²) clipped to 0.4–0.9, and inherited. Section 15 now measures a wider spread, 0.18. The total weight of shifting and building stays the same.

**After the faster pace and larger list.** Basic words kept after 20 centuries: Latin 56–65% (real 60–66). Home-made and other replacements: 23% stretched, 26% built, 1% compound, 50% "another word" or invented (Latin and English, one lineage each, no neighbours to borrow from). **Homophony got worse**: 23% on the same meanings after a prehistory, against 11% in real languages (16% before the pace fix). More sound change merges more words, and those that merge average 2.8 sounds. Words of 3 sounds or fewer go from 24% at the start to 34% at the end (real 14%). Open.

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
- Families with more than 100 living languages are redrawn, because every language keeps all its words for every century. Up to 20 centuries that changes nothing (12 to 13 languages on average); longer runs are still smaller than the rates imply:

| centuries | limit 40 | limit 100 | no limit |
|---|---|---|---|
| 30 | 18 | 37 | about 45 |
| 40 | 21 | 46 | about 175 |

  A family near the limit after 40 centuries takes about 20 seconds to grow. Rates so fast that nearly every tree outgrows the limit fill it instead.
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

**Question.** In an early version, simulated languages moved about 0.78 as far from their ancestors as real ones, and word replacement was ×4.8 too slow. Both have been rebuilt since (sections 12, 13, 17). This repeats the comparison at the current defaults, with more runs (the old scripts used 4, too few: Greek retention came out anywhere from 41% to 61%).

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
- **Words: enough.** *Updated:* 1.07 (95% 0.92–1.28, 24 runs), after replacement was brought back to its measured rate (section 17); the row above and the figures here are from before. Latin keeps 54% (10–90%: 43–67) against a real 60–66%; Old Irish 69% against 84%. Vedic is the other way, 36% against 29%.
- **Grammar: about a quarter of the real amount.** *Since rebuilt: about half to three quarters (section 23).* After 11 to 26 centuries from a recorded ancestor, real languages differ in about 15–40% of settings and simulated ones in 3–9% (strict; Russian 0% and Hindi 8% are the exceptions). What real ones did and runs rarely do: case endings giving way to separate words, new articles, SOV to SVO. From Proto-Indo-European the ratio is 0.54.
- **Deep time can't be judged from total distance.** Likeness to Proto-Indo-European above chance is 0.01–0.13 for real languages and 0.03–0.11 for simulated ones: both are nearly saturated. The old raw ratios (0.9 and up) say little there.

**Caveats.** Learned words in Wiktionary's pairs understate real sound change, and mismatched transcriptions overstate it, most at short spans (Old Tupi shows 0.38 after 4 centuries). The sound and word rates were fitted to much of this same data, so for them this tests the engine more than the rates; only the held-out row is independent. The grammar comparison is small, all Indo-European but one, and European languages share changes through contact. Its old languages are hand sketches. The gap is far larger than these doubts, but its exact size isn't settled.

## 22. One branch rate for sounds and words (`tools/sister-gap.js`, `tools/clock-words.js`)

**Why.** Icelanders can still read Old Norse; Danes can't. In 8 centuries Icelandic replaced 12% of its basic words and changed 25% of its consonants (broad classes, inherited words), Danish 28% and 44%. Panini drew the two rates separately, so they were unrelated, and word replacement varied little between branches. So one branch rate now drives both, by choice.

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
- Grammar had no branch rate at this point. It has followed the same one since section 23.

## 23. Grammar: the change table (`tools/grammar-table.js`, `tools/build-grammar-table.js` → `src/grammartable.js`; draws in `src/grammardraw.js`)

**Rule.** Grammar follows the sound model (sections 4, 11 and 12) and reuses its code. Every difference is listed here with its reason. The engine draws all grammar change from it ("In the engine" below).

| | Sounds | Grammar | Why different |
|---|---|---|---|
| Cell | a sound in a context | a feature in a state; linked features are its context | |
| Cell holds | hazard h, outcomes o | the same | |
| Table | `families` → `cells` | the same layout | |
| Data | word pairs | published feature tables on dated trees | almost no recorded grammar pairs exist |
| Hazard | −ln(share unchanged) / centuries | a Markov chain along the tree | with a tree, shared history counts once and repeated change is allowed for |
| Families held near the base | weight 10 | by the fitted spread σ | the likelihood gives it directly |
| Invented family: speed | h · e^(p + σz) | **same code** | |
| Invented family: outcomes | Dirichlet(α · base) | **same code** | |
| Novel outcomes ν | 0.17 | none | a feature's states are a closed list |

**Data, as published; nothing merged or recoded here.**
- **`gbi`** (the main table): Grambank with its overlapping features already resolved by Graff et al. 2025, 195 features. Sixteen families and branches, on phlorest's dated trees and, for Indo-European, Carling & Cathcart's. Left out: the one feature with four states, which the fit's grid can't hold.
- **`diacl`**: 44 columns of Carling & Cathcart 2021, Indo-European only but with recorded older stages. Left out: columns with more than three states. The two sources overlap, so use one per feature.
- *Earlier version, dropped:* 19 features merged by rules written for Panini. Some rules were wrong (Bulgarian and Albanian "no article"). Its links between features went with it.

**Spreads** (fitted by marginal likelihood, as in section 12):

| | σ (cell) | τ (pace) | α (outcomes) |
|---|---|---|---|
| sounds, all families | 1.20 | 0.57 | 1.25 |
| **grammar, all families** | **1.0** | **0.6** | 1.25, taken from sounds |
| **grammar, around Indo-European** | **0.63** | **0.6** | 1.25, taken from sounds |
| grammar, DiACL columns | 1.0 | 1.1 | 1.25, taken from sounds |

- **α is borrowed**, not measured: nearly every feature here has two states, so there is only one outcome and nothing to share out. Family differences in grammar are therefore almost all in the speeds.
- Coding noise is 4% (best of 0, 1, 2, 4 and 7%). Weak prior on rates: log-normal around 1% per century, spread 1.5 (*chosen*).
- *Corrected:* τ was first reported as 1.1–1.3, because larger values were given more rounds of fitting. All are now judged alike.
- The Indo-European base is the plain mean of its seven branches' estimates, as for sounds. Its σ is smaller because its branches share about 60% of their flavour.

**Do families have a flavour?** Yes, as sounds do.
- σ = 1.0 beats pace only by at least 509 in log-likelihood (pace only fitted directly: −31,295.7). Data simulated without a flavour gained 0 (3 runs, before the τ correction).
- Languages hidden from the fit are predicted better with their family's flavour than with its pace alone: 0.022 per value (95% 0.017–0.027).
- Indo-European has a shared flavour too (+26 at a share of 60%).

**Plausibility test** (section 12's: is a drawn family as far from the base as a real one?). Log-likelihood per value under the base, 10 draws for each of 16 families:

| | minus real |
|---|---|
| no family layer | +0.036 (0.013 to 0.062) |
| **drawn family** | **+0.018 (−0.006 to 0.043)** |

Drawing a family closes half the gap, and what is left isn't distinguishable from zero. Each family is one sixteenth of the base it is compared with, so this is a fit check, not a held-out test.

**Does it change as much as real languages?** (`amount`, `recapture`) Mostly yes.
- *All sixteen families* (GBI, own family left out, coding noise included, 30 runs each). Share of values that differ between two languages, simulated ÷ real: closest relatives **0.90** (95% 0.82–1.00), any two in the family **0.98** (0.89–1.09). 11 and 9 of 16 families fall in their simulated 10–90% range (about 13 would be right), so real families differ in speed somewhat more than the model allows. Austronesian changed most beyond it (32% against 22%), Turkic least (11% against 19%).
- *From recorded ancestors, own branch left out:* **1.01** (0.62–1.67) on 30 DiACL steps in 8 branches; **0.71** (0.62–0.82) on GBI's ten, from Latin, Old English and Ancient Greek to living languages (3 branches). These two leave out coding noise, which alone makes about 4% of values differ; with it they would be about 1.3 and 0.9.

**Does it make the changes that really happened?** (`recapture`; the counterpart of section 7's outcome overlap.) 400 runs from the ancestor's real grammar. *Recaptured*: the share of real changes a run also makes. *Likeliest N*: of the N changes the model finds likeliest, N being the real number, the share that happened.

| | DiACL: recaptured | likeliest N | GBI: recaptured | likeliest N |
|---|---|---|---|---|
| chance: as much change, anywhere | 12% (9–14) | 14% | 16% (12–17) | 22% |
| **table, own branch left out** | **20% (16–24)** | **25%** (9–41) | **26% (21–28)** | **47%** (39–51) |
| … with links | 20% (16–24) | 28% | 26% (21–29) | 49% |
| in sample: the branch's own rates | 24% (12–36) | 47% | 30% (20–39) | 69% |
| a real sister as the forecast | 32% (0–64) | 49% | 71% (Latin only) | 70% |

- **Better than chance, far from certain**, and about the level sounds reach: outcome overlap held out 22%, a real sister 53% (section 7; a similar measure, not the same one).
- Sisters look better than they should: Romance languages share changes made before they split.
- Only 3 branches stand behind the GBI columns, so its intervals are too narrow.

**Links between features** (`tools/grammar-context.js`; the counterpart of a sound's context). Does one feature's state change how fast another changes? Pagel's test: a four-state chain with and without the dependence, judged on families left out; kept if it gains over 2 and does so in three quarters of the folds.
- *Which pairs:* for GBI, the 73 that Graff et al. logged as linked in the world's languages; for DiACL, all 780.
- **28 of 73 and 37 of 780 hold.** Most are what one would expect: prepositions are lost ×11 faster where there are postpositions, a language with a gender system gains gender in "he/she" ×13 faster, Indo-European languages with many cases lose case endings ×0.1 as fast. Large factors rest on few changes; trust the direction more than the size.
- Many GBI links are two ways of doing the same job (an article before or after the noun) replacing each other.
- **They hardly help the forecast:** recaptured +0.2 points on both tables; likeliest N +2.6 on GBI, not clear on DiACL. Their use is keeping a simulated grammar coherent. They are in the table as `links`, centred on how common the other state is, so the average rate stays put.
- *Withdrawn:* "verb-last languages keep case". It came from the merged features. Graff et al. tested verb-last order against case and didn't log a link.

**The fitter was checked** against an R package (`diversitree`): on 24 GBI features the rates differ by 0.3% at most.

**In the engine** (`src/grammardraw.js`, `Gr.follow`; test: `tools/grammar-engine.js`)
- **All 195 GBI features change state, and every change alters sentences** (see "What a change does to sentences" below). *Corrected:* before that, 343 of the 398 transitions altered none of 12 test sentences. The amount and recapture tests below measure the features, not what they do. Each century a feature leaves its state with chance 1 − e^(−h · rate · links). *rate* is the lineage's sound clock, so sounds, words and grammar now share one branch rate; an invented family's pace is in that clock and isn't drawn again. `grammarRate` is 1: the fitted rates as they are.
- **Family:** the grammar family that goes with the sound table (Latin → Romance). Greek and Armenian use the Indo-European average. Families GBI doesn't cover get an invented pattern.
- **Start:** 84 starting languages have their own codings; 62 take what at least three quarters of their coded relatives share (*chosen*); 5 have neither. Unknown features never change and aren't shown. An invented language starts from one real language of GBI's balanced sample, gaps filled from others.
- **The sentence settings follow the matching features**; hand sketches and WALS win where the two disagree. Adjective order and an article becoming a suffix aren't in GBI, so they use the DiACL table.
- **Chosen here, not measured:** that a new article is a word, not an ending; that a feature which starts to apply (articles appear) is drawn from how common each state is.
- **On the page:** the sentence settings are always listed. The other features are listed only when they change, and only while their published condition holds.
- "Hand-written changes only" keeps the old hand-set rates.

**Where markers come from, and what follows a lost ending** (`tools/grammar-markers.js`; no longer chosen by hand)
- *Which word a marker grows from:* MAGRAM (Bisang & Malchukov; CC BY 4.0), 992 recorded paths. 205 concern Panini's markers; 160 of those have a source Panini has a word for. Every family counts once. An invented family leans its own way, Dirichlet(α · shares), α from sounds.
- Markers can now grow from other markers: "of" from "from", the object marker from "to".
- *Tested on families left out* (81 marker × family). MAGRAM alone is too thin for some markers: it gives the real source a chance of 0.24, against 0.29 for equal odds on the earlier list (after the World Lexicon of Grammaticalization). The two combined, the list counting as two families, forecast best by log score: +1.16 over the list alone (95% 0.72 to 1.62). The list alone rules out many sources that did occur. The weight was picked on this same test.
- Not enough data for negation and question particles (5 and 3 paths): those keep the list with equal odds. MAGRAM asked its authors about 30 set source words, so those are over-represented.
- *A lost case ending:* read off WALS languages without case (chapters 24, 98, 105; every family once), given what the language already does:

| | a word takes over | nothing does |
|---|---|---|
| "to", where the recipient can be marked like the object (GB105) | 23% | 77% |
| "to", otherwise | 75% | 25% |
| "of", possession marked on the possessed noun (GB591) | 22% | 78% |
| "of", otherwise | 54% | 46% |
| the object | 7% | 93% |

- "In", "with" and "from" always become a word: WALS has no matching chapter. These are shares of languages without case, not of recorded losses, which are too few and nearly all European. One ending taking over another's job isn't modelled.
- The amount of change stays as in the tests below.

**Real forms at the start** (`tools/build-paradigms.js` → `data/forms/`, `src/inflect.js`)
- **Nothing is invented for a real language.** Since the first grammar version a real language had started with made-up markers: English "the" was *kæ*. Now each of the 151 starting languages has its own inflected forms, genders and grammatical words, as far as the sources give them. What no source gives is left out: the plain word stands in, and the page names the missing category.
- **Sources:** inflection tables and "form of" entries of English Wiktionary; UniMorph; the GiellaLT morphological models for Uralic languages, Greenlandic and Bashkir (`tools/giella-forms.py`; only the rule-based generators, as the neural ones guess); Universal Dependencies for the case an adposition takes, nouns after numbers, and where "not" stands.
- **Spelling to sound:** the converters of section 18, learned from each language's own list and scored on held-out words. Tables in which many cells hold three or more forms were misread (Wiktionary's Turkish verbs are shifted by a row) and aren't used where UniMorph covers the language.
- **Sound change reaches every form.** The engine keeps each language's sound laws, with dates and exceptions; `src/inflect.js` runs them over the forms a sentence needs. Check (`tools/form-check.js`): running the uninflected words the same way gives the engine's own result for all 144,684 inherited words of the 151 languages after 12 centuries.
- **Words that join later** (loans, compounds) take the pattern of the words most like them. On hidden known forms this is right 70% (118 languages, 31,034 forms) of the time, so a language's own words never get a predicted form.
- **Uncommon patterns level out** at the rate English verbs did (98 of 177 left after about 12 centuries; Lieberman et al. 2007). One English rate for every language: *chosen*.
- **Coverage:** 73 of the 151 have forms for at least half their nouns and 30% of their verbs; 38 have some; 40 have almost none in any source used here: Abkhaz, Aleut, Avestan, Burushaski, Buryat, Central Siberian Yupik, Chukchi, Dargwa, Evenki, Forest Enets, Hokkaido Ainu, Itelmen, Japanese, Khotanese, Khwarazmian, Lak, Lezgian, Mandarin Chinese, Middle Breton, Middle Persian (Pahlavi), Nanai, Nivkh, Northern Khanty, Northern Selkup, Northern Yukaghir, Old Burmese, Old Catalan, Old Chinese, Old Novgorod, Old Tibetan, Parthian, Proto-Austronesian, Proto-Malayo-Polynesian, Proto-Oceanic, Sakha, Sogdian, Tangut, Tocharian A, Tocharian B, Tsez. Some of these hardly inflect (Mandarin, Old Chinese, Tangut), so little is missing there; for the others the page shows plain words and names the gaps.
- English is read by eSpeak in context ("the man", not "the").
- **Found on the way:** 241 of the Latin words added in section 18 were wrong ("hour" was *hɛrɛra*): the converter had met *ō* only in verbs cited as *scindō* but listed as *scindere*. The converter now learns from whichever spelling reads held-out words better, and Latin's error fell from 12% to 6%. `tools/import-more.js --check` looks for the same fault; samples from the seven most exposed old languages were sound.

**Gender and agreement**
- Articles, adjectives and possessives agree in gender, number, case and definiteness; verbs agree in person and number; adpositions govern a case. Real languages use their own tables.
- **Invented languages** do what their features say (GBI: gender GB551; agreement inside the noun phrase GB560–569; person marking GB620–625). Person endings grow from the subject pronouns (Givón 1976; Siewierska 2004). *Replaced:* the number of genders was drawn at even odds and a noun's gender came from the letters of its English name; both now follow the features.
- **Over time** agreement goes when its feature goes. A language that gains the feature grows endings from its pronouns, or from its plural marker. Losing gender ends gender agreement. The endings wear down under the sound laws and can merge.
- **A new gender system** now reaches nouns and sentences; see "What a change does to sentences".
- **Not modelled for real languages:** ergative case (Hindi *ne*); one definite ending per phrase (Bulgarian marks both words here); a word moved to the front of the clause with the verb after it (German *gestern sah ich*).

**What a change does to sentences** (`src/constructions.js`, `src/realize.js`, `src/examples.js`; test: `tools/grammar-audit.js`)

*Rule.* A change counts only if a sentence comes out different, or if the language gains or loses a way to say one. The audit forces each transition on its own and compares 92 clauses with and without it. With nothing forced, nothing differs.

| Of 398 transitions | before (12 clauses) | invented languages | real languages |
|---|---|---|---|
| always change a sentence | 38 | 380 | 170 |
| sometimes | 11 | 17 | 202 |
| **never** | **343** | **0** | **25** |
| no language to start from | 6 | 1 | 1 |

- 80 invented languages, 8 starting languages per transition; 151 real ones, 6 per transition. The one never tested is the loss of a trial number.
- In invented languages 66 transitions leave the usual sentence as it is and only add or remove a second way to say it. These are GBI's "can" features ("Can the subject be left out?"). 261 always change the usual sentence.
- **The 25 in real languages** nearly all concern a word or ending no source records, such as the "that" of "I know that …". The page names it as missing. Where the number system stops being an unusual one, the recorded numerals simply stay.
- `tests/smoke.js` runs a smaller audit (40 languages, 4 tries) and fails if any transition does nothing.

*How it works.*
- **More kinds of sentence:** passive, causative, comparison, "has", "there is", relative clauses, "that"-clauses, chained clauses, commands, "self" and "each other", "for" and "with" on the verb, evidence, classifiers, dual to paucal, and more. The parser reads English for nearly all of them.
- **81 markers** beside the basic 13. A marker appears when its feature comes on, wears down under the sound laws like any word, and goes when the feature goes. For 45 the source word is drawn from MAGRAM, mixed with a list of likely sources as described below. MAGRAM has no path for the other 36, which keep a list at even odds: *chosen*.
- **Features that depend on each other** (`tools/grammar-groups.js`): a passive must be marked somehow; prepositions can't go without anything in their place. No rule says what happens. In 22 groups of features, a combination no real language shows gives way to the nearest ones that do, drawn by how many families have them. Which features form a group is *chosen*. Drawn independently, 217 of 300 invented languages started with an unseen combination; now none do.
- **Which genders there are** follows the features: sex gives masculine and feminine, animacy a neuter, plants and long things their own. Losing a basis merges genders. Nouns are assigned by meaning, by their last sound (GB192) or by custom (GB321).
- **Real languages** keep their recorded forms and usual order. A feature starts to decide only once it has changed during the run.
- **On the page** each change on the Grammar tab opens one example, before and after, with the same words on both sides. Of 849 events in six invented families, 17 have no example. In nine real families, of 969 events, 102 have none and another 120 name a missing form.

*Check: number of genders.* 160 invented languages against WALS 30A (257 languages):

| genders | none | 2 | 3 | 4 | 5 or more |
|---|---|---|---|---|---|
| WALS 30A | 56% | 19% | 10% | 5% | 9% |
| at the start | 71% | 17% | 8% | 4% | 0% |
| after 20 centuries | 69% | 15% | 15% | 1% | 1% |

Large systems are missing: GBI records only five bases for gender, so Bantu-style noun classes can't arise. "None" includes a few languages whose features name a single gender.

*Chosen here, not measured:* the example clauses; the meaning lists behind gender, classifiers and posture (what counts as long, as a plant, as a mass); which verbs and nouns get a second stem where the feature names none; that half the nouns left over go by custom under GB321; the second word order, from WALS 81B or another order Grambank allows; the source lists of the 36 markers.

*Side effects.* Amount and recapture hardly move: simulated ÷ real is 0.62, 0.63 and 0.71 in the three rows of Test 1, against 0.56, 0.59 and 0.60 for the version before, run the same way (8 runs each). Speed is the same.

*Found on the way, and corrected in real languages.* 35 of the 1,812 test sentences at century 0 changed, in 15 languages:
- Adpositions stood on the wrong side in Hindi, Korean, Telugu, Manchu, Bengali and Abkhaz. The dictionary's word class had overruled the language's own coding.
- Adjectives that don't agree took forms from tables meant for other uses: Turkish "old king" was *eskiyim kral*, literally "I am old king". This touched Turkish, Persian, Komi, Hungarian, Basque, Georgian, South Sami and Karelian.
- The question word stands second in Veps and Komi.

*Known limits:*
- A real language's link between a noun and its relative clause ("who", or a verb ending) comes from translation tables (section 30), or is named as missing.
- Hungarian adjectives after "is" should take the plural (*erősek*) and now don't. Basque adjectives should carry the article and don't.
- In a real language a newly gained way to say something whose old form is unrecorded stays silent.

*Test 1: features against real descendants.* 30 runs each from Latin (4 daughters), Old English and Ancient Greek (1 each), averaged over the three:

| pattern used | amount, simulated ÷ real | recaptured (chance) | likeliest N (22% by chance) |
|---|---|---|---|
| own family (**not held out**: fitted to these daughters too) | 0.58 | 30% (13%) | 61% |
| invented, around Indo-European | 0.60 | 27% (13%) | 56% |
| invented, around all families | 0.68 | 27% (15%) | 49% |

- **Too little change:** 13–15% of features against 22% in reality. Coding errors make about 4% of real values differ, so the true ratio is nearer 0.75. English is furthest off (0.40), then Latin (0.63) and Greek (0.71).
- This is the table, not the wiring: the table alone gives nearly the same shares (14%, 8% and 15%).
- The two invented rows still use bases that include these languages, so they aren't fully held out.

*Test 2: section 21's settings test, strict, invented pattern, 40 runs.* From recorded ancestors **0.49** (95% 0.27–0.78, 7 branches), up from 0.25 with the hand-set rates; from Proto-Indo-European 0.77, up from 0.54. With real starting forms, compared with the simulation's own start: 0.52 (0.25–0.86; 24 runs) and 0.85.

- **So grammar still changes too little from recorded ancestors**, though twice as much as before. All but one of these branches are European, where neighbours share changes; contact isn't modelled. `grammarRate` was not raised to fit.

**Weak spots**
- GBI has only a few older stages (Latin, Old English and Ancient Greek with living descendants).
- Contact between neighbours, tree errors and uneven coding can all look like flavour.
- The links were fitted pair by pair; a feature with several links may be pushed too hard.
- Nearly all recorded old stages are Indo-European.

## 24. How many of its words does a sound change reach? (`tools/penetrance.js`, `tools/penetrance.R`)

**Question.** Panini applies a change to every word that fits, with 3% irregular exceptions. Do real changes reach fewer, and do the words that escape do so to avoid becoming homophones?

**Method.** 56 pairs of a recorded ancestor and a daughter. For each change that is the rule in its surroundings, the share of fitting words that took it. The same measurement on simulated pairs with a known reach shows what the method itself misses (alignment, contexts coarser than the real ones).

| | words that took the change |
|---|---|
| real languages | 93.7% |
| simulated, reach 100% | 94.8% |
| 97% | 93.4% |
| 90% | 90.1% |
| 75% | 84.7% |
| 50% | 78.2% |

- **A change reaches about 97–98% of its words.** Panini's 3% exceptions are already right, so partial changes were not built.
- **Would-be homophones escape no more often:** ×0.99 (95% 0.87–1.12) as likely to change as other words; ×0.97 (0.82–1.15) for words of the same part of speech.
- **One variant is unexplained.** Counting a word as at risk when it would clash with a word the daughter really has gives ×1.21 (1.02–1.44): at-risk words changed *more* often. Simulations without any such effect give about ×0.75 there.
- **Finer surroundings matter.** Splitting by finer contexts lowers the unexplained variation from 0.295 to 0.236 in real languages (0.190 to 0.171 in simulated ones), so some real conditions are finer than Panini's contexts.
- **Outside check:** Marr and Mortensen's hand-written Latin to French rules get 84.9% of words fully right (figure from the abstract only).

*Limits:* mostly Indo-European; spans of 2–8 centuries agree less closely (94.8% real, against 95.7% simulated at full reach and 94.1% at 97%). A model fitting complete and partial changes together was started and not finished.

## 25. Word order inside the clause, from real sentences (`tools/clause-order.py`, `tools/clause-data.js`, `tools/clause-check.js`)

**What was wrong.** Panini kept one order and one place for "not" per language. Danish came out as *jeg ej spiser fisken*; it is *jeg spiser ikke fisken*. Three causes:
- "not" stood before the verb in every verb–object language. In Danish, Swedish, Norwegian, Icelandic, German and Dutch it follows the plain verb.
- The word was the dictionary's first (*ej*), even if texts hardly use it.
- Where no source spoke, the setting was drawn by chance, even for real languages. In 30 of the 151, the order or the side of "not" changed with the seed.

**Now**
- **Each language has its own clause patterns:** the helping verb second and the main verb last (German *werde den Fisch nicht essen*), the order inside clauses, "not" before or after a plain verb and after a helping verb, a definite object before "not", the verb first in yes/no questions, "do" in English, the side of "my" and "of", and a "not" that takes the person endings (Finnish *en syö*).
- **Sources, in this order:** WALS; counts in Universal Dependencies treebanks; DiACL (Carling & Cathcart 2021), which also corrects the hand sketches of old languages; the closest relatives.
- **Articles** stand on the side Grambank gives (GB022, GB023). This changed Hungarian only.
- **Words:** a grammatical word the treebank never uses gives way to one it does. "To be" is the treebank's own copula, in the person and tense the sentence needs. English *am, are, was, were* are counted in the English Web Treebank.
- **No dice for real languages.** No setting depends on the seed any more.
- **A change of basic order** drops the special patterns of the old order.

**Check** (`tools/clause-check.js`): the order Panini gives at century 0 against the commonest order in the treebank.

| | before | now |
|---|---|---|
| subject, verb, object | 46 of 51 | 50 of 51 |
| "not" and the verb | 23 of 32 | 34 of 34 |
| adjective | 58 of 58 | 58 of 58 |
| *held out:* subject, verb, object | 8 of 8 | 8 of 8 |
| *held out:* "not" and the verb | 7 of 8 | 8 of 8 |
| *held out:* adjective | 9 of 12 | 9 of 12 |

- The upper rows check that the counts arrive in the sentence; they are **not a test of the sources**, since most settings come from these treebanks. The held-out rows are: those treebanks forbid commercial use, so nothing is taken from them.
- *Misses:* Georgian (WALS says verb-final, the treebank has 69% verb-medial; WALS kept), and adjectives in Latin, Ancient Greek and Classical Armenian, where the treebank majority is 62–64%.
- **The check covers order only.** Whether each word form is right depends on the sources of section 23. 70 of the 151 languages have no treebank here, and 49 take at least one setting from relatives.

*Chosen here, not measured:* a pattern counts from 10 cases and three in five; from 5 cases for "not", 4 for definite objects, and 5 at 70% for questions. The side of "not" in 20 old languages is written in by hand from grammars (`NOT_FIRST`, `NOT_LAST`).

*Corrected on the way:* the tables of section 23 for the case an adposition takes and the side of "not" had also counted treebanks whose licences forbid commercial use. Those are now left out and 12 languages' forms rebuilt. Two are kept and credited as non-commercial: Bulgarian (BTB) and Estonian (EDT).

*Known limits:*
- Named as missing on the page where no source gives a form: the word linking a relative clause (Danish *som*), comparatives and "than", passives, and some futures and pasts.
- Hungarian "our dogs" needs an ending on the noun, which isn't built. Finnish objects stay in the accusative after "not"; they take the partitive.
- Inflected forms read from their spelling can be misread: about 4% error on Latin, 21% on English, where eSpeak reads most forms instead.

## 26. Which changes the tree shows

While the tree grows, the inside of the dot at the head of a branch flashes white for every grammar change and every sound change that touches at least one word in twenty. One in twenty is *chosen*. A change picked in the Sound laws or Grammar list gets a dot on the tree, whatever its size. The flashes are never thinned out, so a branch that changes faster flashes more. Over nine families (Danish, Latin, Japanese; three runs each), the slowest fifth of branch-centuries (0.39 times their family's average speed) had 2.8 a century and the fastest fifth (2.68 times) had 12.2.

**The word shown first.** The Words list is shuffled for every family, and its top word is shown below it. The top word is drawn from 13 basic words that change and get replaced often: at least 2.75 forms and 20% replaced on the way to a descendant (*chosen*). The 147 basic meanings were run for 10 centuries from all 151 languages, four runs each for 17 of the most spoken, and both groups had to pass. "Know" scores 3.4 forms and 46% in the 17, 3.1 and 42% in all; "eye", the old default, 2.1 and 11%, 2.3 and 10%.

## 27. Endings on top of endings

**Why.** Over long runs, words piled up endings (*-ukukuk*): a word built on another took one of two or three endings, whatever the word already ended in.

**Measured** (`tools/ending-stacking.py`): MorphyNet's tables of base, derived word and ending in 15 languages. Only words for NorthEuraLex's everyday meanings are compared, within language and part of speech, because long words are rarer and rare words are built on less.

| | value | range |
|---|---|---|
| a word with an ending is the base of another everyday word, against one without | ×0.36 | 0.25–0.51 (languages resampled) |
| the same, for any derived word in the dictionary | ×0.62 | 0.55–0.66 |
| a second ending is the same as the first | 0.69% (776 of 112,800) | 0–2.7% by language (Russian highest) |

The engine uses the first and the third. The first is the closest match: there too, a listed meaning is named from another listed meaning.

**Chosen.** An ending counts for as long as it can still be heard: its consonants still match the ending as it is now. After that the word counts as plain again, so an old worn diminutive can be renewed. The factor is the same after one ending and after two (the data for two are too thin: ×0.37, 0.14–0.77). Diminutives follow the same two numbers; the tables don't mark them separately.

**Result**, 50 centuries, English, Spanish, Turkish and Japanese, two runs each. All endings ever added: 19–32% of words had two or more before, 14–19% after. Words with an echoing end (*-ukuk*) fell from 4.0–4.6% to 0.2–1.9%. Endings that can still be heard, by number, against the 15 languages:

| | none | one | two | three or more |
|---|---|---|---|---|
| simulated | 53–63% | 33–40% | 3.4–6.3% | 0.2–0.7% |
| real | 73–97% | 3–21% | 0–5% | 0–1% |

**Known gap.** Words with one ending are still too common: section 28.

## 28. New words without an ending

**Question.** Section 20 made every "existing word from outside the list" as a linked word plus an ending. Is that what such words look like?

**Measured** (`tools/new-word-endings.py`). In 12 Indo-European languages, IE-CoR says which basic words replaced the ancestor's and were not borrowed; MorphyNet says which of them have an ending. **13%** do (9–18%, languages resampled), against 6% (4–9%) of the words that were kept. So the assumption was wrong. MorphyNet only counts endings that are still clear, and misses some. IE-CoR's etymologies, which also count worn ones, give derivation for 26% of all replacements, or 44% of those with a listed source. The true share ever built with an ending is probably between those two.

**Change.** A word that loses its meaning is no longer thrown away. It stays outside the list, goes through the same sound changes, and can take over a meaning one or two links away, as *hound* outlived its place as the word for "dog". It is lost at the measured rate at which words of its meaning are replaced. An outside word is one of these in 87% of cases (100 − 13) when the language has a suitable one; otherwise it is still built with an ending. A two-link meaning weighs a tenth of the product of its links (*chosen*).

| new home-made words, English | before | now | real |
|---|---|---|---|
| ever built with an ending, 15 centuries | 71% | 55% | 26–44% |
| ending and base still clear, 15 centuries | 43% | 36% | 13% |

**Still open.** About a fifth of all new words are outside words for which no displaced word fits, and these still get an ending.

## 29. Do splits bring bursts of change? (`tools/bursts.py`, `tools/bursts.R`)

**Why.** Panini gave 3% of new branches a burst, worth about three extra centuries of change. The 3% was *chosen*, not measured. It came to 0.09 centuries of extra change per new branch.

**Published first.** Douglas et al. (2025) fitted a model with a burst at every split, hidden splits included, to the cognates of 161 Indo-European languages (Heggarty et al. 2023). Bursts were clearly preferred. Each adds 0.0012 changes per cognate (95% 0.00047–0.0023), against 0.0095 per thousand years of ordinary change: **about 1.3 centuries' worth** (roughly 0.5–2.4). In all, 24% of change falls at splits. Greenhill et al. (2017) give 29% for basic words and 15% for grammar in 81 Austronesian languages.

**My own test.** The published node test (Webster, Payne & Pagel 2003; Atkinson et al. 2008): if splits bring change, languages with more splits behind them have changed more in total. 60 trees from each of eleven published posterior samples (Phlorest) that give a rate for every branch; phylogenetic regression with `phylolm`.

*Check of the test.* On change made up along the same trees, it finds about 0 centuries where there are no bursts and about 1.3 where there are bursts of 1.3. This checks the regression only: it does not redo the dating of the trees, which assumed no bursts and may hide some.

| | languages | one burst, in centuries of ordinary change | error |
|---|---|---|---|
| Pama-Nyungan | 306 | 0.62 | 0.36 |
| Sino-Tibetan (Zhang) | 109 | 0.26 | 0.58 |
| Indo-European (Bouckaert 2012) | 103 | −0.01 | 0.60 |
| Japonic | 59 | 0.46 | 0.40 |
| Indo-European (Chang 2015) | 52 | 0.25 | 0.49 |
| Sino-Tibetan (Sagart) | 50 | 1.61 | 1.77 |
| Uto-Aztecan | 36 | −0.22 | 1.80 |
| Semitic | 25 | 1.47 | 3.05 |
| Dravidian | 20 | −1.05 | 4.25 |
| Uralic | 17 | 0.31 | 3.10 |
| Chapacuran | 10 | 2.34 | 2.69 |

**Indo-European: the two disagree.** The test finds 0.14 centuries (error 0.49; both studies together), Douglas et al. about 1.3. With errors this wide that could still be chance. They also differ in data (older word lists here, IE-CoR there), in method (trees dated without bursts here, bursts fitted along with the tree there) and in hidden splits (counted only there). Which matters most is not known.

**All families together** (each family once):

| Indo-European taken from | one burst, in centuries | 95% |
|---|---|---|
| this test | 0.45 | 0.03–0.87 |
| the average of the two | **0.56** | 0.14–0.97 |
| Douglas et al. | 0.66 | 0.24–1.08 |
| (left out) | 0.52 | 0.06–0.98 |

- **Bursts are probably stronger than Panini's were, by about five to seven times, but this is not settled.** On this test alone, the old 0.09 is still within the range.
- At Panini's splitting rate, 0.56 centuries per new branch would be about 14% of all change; the old 0.09 was 2.5%.
- No sign of the artefact this test is known for (more splits being found where there is more change): delta stays below 1 on average in every family.
- Families don't differ measurably in the size of their bursts, but the errors are too wide to show much.

**Limits.**
- *It leans on a few large families.* On this test, leaving out Pama-Nyungan or Japonic makes the range include zero.
- *Only basic words.* Nothing here measures bursts in sounds. Panini's bursts speed up sounds and words, not grammar.
- *Size, not shape.* Neither source can tell a small burst at every split from a large one at a few.

**In the engine** (MODELS.md section 6.4): 19% of new branches get a burst of three extra centuries, 0.57 per branch, and change in between is slowed to ×0.86.

*Totals.* 70 families over 16 centuries, the same trees with and without bursts: with bursts there are 0.97 times as many sound changes (95% 0.94–0.99) and 1.03 times as many replaced words (1.00–1.05). Sounds come out slightly low because a sound can change only once per century, even in a burst. The first century of a burst branch holds 12% of all sound changes and 20% of all replaced words. `tests/smoke.js` checks that the slowdown still balances the bursts.

*Where the slowdown is not exact.* It balances over all branches of a family. On the way to one living language there are fewer new branches per century (about 0.2, not 0.28), so such a language changes about 4% less than measured.

*The spread between branches was left alone.* `branchSpread` 0.55 was fitted without bursts, which bring some variety of their own. Refitted to the same sister languages with bursts it would be about 0.45, but 0.55 fits nearly as well (2Δl = 2.3), so the two overlap a little.

## 30. Joining words and richer sentences (`tools/build-paradigms.js`, `tools/infinitive.py`, `tools/definite.py`, `tools/doer-and-link.py`, `tools/language-check.js`)

**Joining words.** *Who, that, but, must, than, about, without* and some thirty more are taken for real languages from English Wiktionary's translation tables, one sense each, and read into the language's own sounds as in section 23. They are lexicon entries (`~J:who`), so sound laws wear them down. Where the dictionary lists several, one that real text uses wins; the relative word is the one most used as such in the treebank (Russian *kotoryj*, not *čto*). Endings (Finnish *-sta* for "about") are not used as words. Nothing recorded: the page shows ⟨who⟩.

**Invented languages** get joining words in their own sounds at the start. *Chosen*: that they always have a relative word. Many languages have none.

**Counted in treebanks:**

| What | Result |
|---|---|
| A word like "to" before a second verb | English, Danish, Norwegian, Icelandic, German, Dutch, French and Catalan, and which verbs go without (*chosen* limits: a fifth of the second verbs, two in five first verbs) |
| The article beside an adjective, where it is otherwise an ending | Danish: a word alone in 104 of 108. Swedish and Norwegian: word and ending. Icelandic: the ending alone |

**Who did it, beside a passive.** A language's own word for this "by" (Danish *af*, German *von*, Turkish *tarafından*) comes from Wiktionary's sense for it, and the treebank's commonest one wins. Russian and Belarusian say it with the instrumental alone and Lithuanian with the genitive, as counted in their treebanks (*chosen*: 3 or more cases, and three in five without a word). 41 languages have one of these, 11 have no passive at all, and for the other 99 the page shows ⟨by⟩. It used to be the word for "from". Invented languages still use "from", or the ergative where they have one.

**A clause before its noun** ("the snake saw man") has no word like "who": none of the 20 such languages in WALS has one (chapters 90A and 122A). Panini used to put a question word there, from the translation tables (Korean "who?", Japanese *no*). Now:
- *A word that links the two* only where the treebank has it in half the cases or more: Mandarin *de*.
- *Nothing* where the verb looks as it does at the end of a sentence in a third or more (*chosen*): Japanese and Tangut.
- *Otherwise* ⟨who⟩ is shown as missing. Korean, Turkish and others need a form of the verb that isn't recorded here.

**The case beside a word.** German *mit mir*, not *mit mich*.
- *Pronouns* have case forms of their own in the dictionaries, and take the case the word beside them asks for. The form in "he saw me" stands in only where a language's pronouns have no separate one (Danish *med mig*). Where a dictionary names the form used after a preposition, that one is said: French *moi*, Spanish *mí*, Italian *te*. Otherwise a missing form is named as a gap. German *sie* is both "she" and "they"; *ihnen* goes with "they", as the translations of "them" do. "We" and "they" never take a singular form from a table they share with "I" or "he".
- *"Behind", "under", "next to", "in front of", "between", "inside"* take the case counted beside them in the treebank. The accusative is left out of that count, because it marks movement (German *hinter mir*, Russian *za mnoj*).
- *"In" and "with"* keep their word where the case alone doesn't say it: Russian *v dome*, Czech *se psem*. For "in" that is where the word is recorded with the locative. For "with", at least one noun in ten in that case must have a word beside it (*chosen*), since the bare case is the one for a tool.
- *The case alone* says "in" where at least nine nouns in ten in that case have no word beside them (*chosen*): Latvian *mājā*.

**Where clauses stand.** Relative clauses follow WALS 90A, and words like *because* WALS 94A. Without a value, Grambank decides, and *because* stands first.

**English.** Irregular verbs come from UniMorph and the English Web Treebank (`tools/english-verbs.js`).

**Nothing lost.** Each piece of a clause remembers the English words it came from. Words that end up nowhere are taken out of the text, which is read again until all of it is used. `Sent.lost` then compares the clause with what was said, and the page shows the rest as ⟨word⟩. `tools/sentence-check.js` runs this on a fixed set and, with `--treebank 250`, on real sentences of the English Web Treebank.

**Every starting language** is checked by `tools/language-check.js`, with 20 sentences each:

- All 151 can say all of them without losing a word. 86% of the words are said and the rest shown as missing, most often *nobody, must, everyone, that, help*.
- 2,553 joining words are recorded. The language's own dictionary entry and its treebank both bear out 480, one of the two 1,469, neither 604.
- 29 languages have no such second source, mostly small or ancient ones (the tool lists them). Their joining words rest on the translation tables alone.
- Relative clauses stand on the side WALS gives in all 57 languages it covers. Before WALS was used, ten were wrong.
- In 118 languages some past form, often *was*, is recorded nowhere: the present is used and the page names the gap.
- "Must" keeps its dictionary form in 13 languages whose verbs show the person.

"No" is used only where a second source bears it out: the tables often give the word for *no!* or *nothing* (Hungarian *semmi*).

**Limits.**
- *The list of meanings.* Many common English words aren't on it, and come out as ⟨word⟩.
- *Tense and aspect.* "Have seen" becomes "saw", and "is eating" becomes "eats" where the language has no recorded form.
- *Passives* typed for a real language are turned into active sentences until it has a passive of its own. In the examples of the Grammar tab they stay passive, with the helping word named as missing.
- *Adverbs* stand after the object, wherever the language would put them.
- *Slavic pronouns after a preposition* often start with *n-* (Russian *bez nego*). The dictionaries list both forms without saying which goes where, so the plain one may appear (*bez ego*).
- *A tool* gets the same word as company: "with a knife" is said like "with a dog", where Czech would use the bare case.
- *Ukrainian "with"* has no word yet, as its treebank may only be used for checking.
- *A few pronouns* are still mixed up in the sources: Albanian "to them" has the form for "to him", and Pali "us" the one for "me".

## 31. The wide word list (`tools/wide-words.js`, `src/wide.js`, `data/wide/`)

**Which words.** Every English noun, verb, adjective or adverb that WordNet has, and that English Wiktionary's translation tables give for 20 or more of Panini's languages (*chosen*) in some one sense. The sense with most languages is taken. Words of the main list are left out, and so are slurs. That gives 12,337.

**What kind of thing each is** comes from WordNet's own division (animal, food, feeling …), mapped onto Panini's fields. A word is *modern* if no old language (Ancient Greek, Old English, Gothic …) has one for it: 5,727 are. Invented languages of earlier eras lack those.

**Words and forms.** Read into each language's sounds as in section 18, with its forms from UniMorph. Where UniMorph has none the word stays as it is, and the page names the missing form.

**How many.** 103 of the 151 starting languages have some, 402,351 words in all, 98,067 with recorded forms. 38 languages have more than 5,000 and 58 more than 1,000. The other 48 have none: mostly old languages, and small ones that the tables hardly cover. `tools/wide-check.js` reads every word and checks that it uses only sounds the language has.

**How they change.** They are not simulated: that would make runs several times slower. A word is worked out when someone asks for it, century by century:
- *Sounds:* the language's logged sound laws, in order. On words of the main list this gives exactly what the simulation has (`tests/smoke.js`), except the 3% that escape a law by chance, which isn't copied.
- *Replacement:* at the average measured rate of its field (section 17), in step with the branch's own rate. Bursts are left out.
- *Loans:* the field's average share, from a language spoken at the time.
- *Home-made words:* from links counted in the same translation tables. Two meanings are linked if one word covers both in three or more families, and one is built on the other if it starts or ends with its word in three or more (*dictionary* on *word*, *freedom* on *free*, *library* on *book*). 5,064 words have a link of the first kind and 2,138 of the second. Without one, the old word gets a longer form.

**Check.** After 12 centuries from Danish, 68% of wide words were still inherited, against 62% of the main list.

**What they don't do.** They don't count toward homophones, sound frequencies or the share of inherited words, and don't change the run.

**Coverage.** Of the words in the English Web Treebank, Panini now has 85% of nouns (37% before), 95% of verbs (68%), 81% of adjectives (37%) and 85% of adverbs (52%).

## 32. How much languages borrow

*Borrowed words* multiplies the measured share of loans (section 17). Below ×1, home-made words fill in. Above it, the extra loans come on top of the other replacements. In eight Danish and Japanese families over 12 centuries, ×0 gave no loans, ×0.5 gave 0.48 times as many as ×1, and ×3 gave 2.7 times: a word just replaced isn't replaced again for three centuries. With several starting languages, each has its own rate for the words it takes in, and each pair and direction can have one on top of it; their daughters inherit both.

The rates can change at given centuries: from each on, its own overall rate and pairs hold until the next. They change at once, without drift.

A starting language can begin in a later century than 0. Until then it isn't there: nothing is borrowed from it, and its words don't change. It begins with the words of its list, whatever the century, and grows its family in the time that is left. The earliest always begins in century 0.

