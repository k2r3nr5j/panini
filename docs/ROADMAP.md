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

- **Why languages still sound like their ancestor.** Words change a lot (under 1% unchanged after 5,000 years), but the *sound inventory* carries forward, because every change is built from sounds the language already has. Candidates:
  - more changes that create or remove whole sounds
  - a slow pull of inventories toward typical systems, using PHOIBLE (CC-BY) frequencies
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
