# Changelog

All notable changes to Panini, newest first. Dates are when the change was pushed.

## 2026-11-30

### Sound changes measured from real histories
- **Invented and unmeasured languages get a family pattern of their own.** Instead of an average of all measured families, each run draws its own way of changing sounds, varying around Indo-European or all families as much as real families do. Every language in the run shares it. Long runs end up with far fewer homophones.
- **Languages stay human-like over long runs.** Each sound change is checked against a profile of what real languages look like (word length, homophones, how sounds are used, vowel inventory …) and rejected more often the further it would push the language outside it. After 14,000 years, runs like *jjj* and the collapse into one-syllable words are gone.
- **Many more families measured:** 35 in all, among them Sanskrit and Prakrit, Ancient Greek, Celtic, Slavic, Germanic, Sami, Samoyedic, Permic, Japonic and Ryukyuan, Middle Korean, Old Georgian, Old Tupi and Old Javanese; "Sound changes like" picks the closest one automatically.
- **Sound changes come from a measured table.** About 55,000 inherited word pairs from Wiktionary (Latin > six Romance languages, Old Norse > four Scandinavian languages, Old > Middle > Modern English, Proto-Finnic, Proto-Turkic, Proto-Malayo-Polynesian) were aligned sound by sound, giving for each sound in each context how fast it changes and what it becomes. Each century, every sound a language has can change by those numbers.
- **"Sound changes like" picks a family's table**: Auto uses the starting language's family where one is measured, else all families. "Hand-written changes only" keeps the old catalog.
- **The overall pace is fitted** so that simulating Latin and Old Norse for their real spans reproduces how much their daughters changed.
- The whole model, every constant, and how it was tested are in docs/MEASURED.md.

### Sound inventories drift like real ones
- **Whole sounds shift.** A new change type moves one sound a step, usually in every word: s > ʃ, u > y, w > v, a > æ. It's the largest group of Index Diachronica rules the catalog had lacked (1,028 rules), so it's now the commonest type in the data-driven profiles.
- **Leftover sounds merge away.** A sound that survives in only a handful of words (under 0.5% of all sounds) merges into its nearest common neighbour, with a 10% chance per century. Before, these leftovers piled up and inventories kept growing.
- **A pull away from rare sounds.** Sound changes that bring in a sound few of the world's languages have (under 3% in PHOIBLE, CC BY 4.0) are less likely to take hold. Over 5,000 years this keeps inventories from drifting into rare systems, such as a row of nasal vowels.
- **Checked against real histories.** `tools/inventory-drift.js` compares eight real ancestor–descendant pairs (Latin > Romance, Old English > English …) with simulations over the same spans. The share of the ancestor's sounds kept went from 0.76 to 0.65 (real: 0.65), and the average inventory from 43.6 to 37.3 sounds (real: 38.5).

### Starting languages
- **Pick any of 151 starting languages** from a searchable list with fuzzy matching (Fuse.js), so you can ask how English, Japanese or Tamil might sound 2,000 years from now.
  - "An invented language" makes one up.
  - "Surprise me" picks one of the real languages at random.
  - Living languages show the flag of the country most associated with them. Stateless languages show a monogram.
  - Proto-Indo-European has a chariot-wheel emblem and Latin a laurel wreath.
- **43 ancient and reconstructed languages:**
  - 36 historical Indo-European languages from IE-CoR, among them Hittite, Vedic Sanskrit, Ancient Greek, Gothic, Old English, Old Norse, Old Irish, Old Church Slavonic, Avestan, Tocharian and Pali
  - Old Chinese, Old Tibetan, Old Burmese and Tangut from Sagart et al. (2019)
  - Proto-Austronesian, Proto-Malayo-Polynesian and Proto-Oceanic from the Austronesian Comparative Dictionary
- **107 languages from NorthEuraLex** (CC-BY 4.0), about 1,000 words each. Latin combines NorthEuraLex's list with the hand-made one, with Classical stress by rule. The contact language can now be any of them too.
- **About 1,030 meanings** instead of about 150. New fields: thought and speech, shapes and amounts, time, and function words. Word-by-word input still walks through the core list of about 100.
- **A filter above the word table** on the explore screen.
- **Play a word's whole history.** On the explore screen, a play button next to "How ‘…’ got there" speaks every stage in turn and becomes a pause button while it plays.

### Sound change profiles (step 4, first part)
- **Sound changes can follow real frequencies.** About 8,750 attested changes from *Index Diachronica* were sorted into Panini's change types and counted, overall and for 31 families.
- **"Sound changes like"** on the settings screen. Auto uses the starting language's own history when Index Diachronica has one (Tamil, Polish, Gothic, Hittite …), else its branch's (English → Germanic, Hindi → Indo-Aryan), else its family's, else all languages. 105 starting languages get their own or a branch profile. You can also pick any family, or Panini's original weights.
- **"How closely runs follow the sound profile"** in More settings: each run draws its own mix around the profile, tight or loose.
- **Changes that tend to follow each other** in real histories become more likely after one another.
- **Six common changes** the counts showed missing: vowel raising, lowering, a > ɑ, loss of consonants between vowels, fortition, devoicing next to voiceless sounds.
- `src/changedata.js` (the counts) is CC BY-NC-SA 3.0, like its source.

### Wider sound change catalog (step 3)
- **Eight new change types** common outside Indo-European:
  - consonant mergers (l/r and the like)
  - metathesis
  - a final vowel added to consonant-final words
  - vowel height harmony
  - initial p > f > h
  - Polynesian k > ʔ, then t > k
  - retroflexion of r + t/d/n/l/s
  - prenasalized stops (ᵐb ⁿd ᵑg), a new kind of consonant
- They fire in any language that has the right sounds.

### Proto-Indo-European
- **About 220 more PIE words** from English Wiktionary's reconstructions (CC BY-SA 4.0), for 346 in all. The hand-made forms still take precedence.

### Explore screen
- **No naming step after the animation:** the tree goes straight to the explore screen. Names are edited only through the pen icon at the end of the "Keep evolving" row.
- **New order:** the language's name and facts, then the sentence box, then its words, then one word across the family and its history. The Grammar tab comes last.

### Diminutives evolve
- The diminutive suffix is now part of the language's lexicon. It goes through the same sound changes as everything else, and is now and then replaced by a new one, as Latin -ulus gave way to -ittus. It shows in the Grammar tab.

### Words
- **Word tables say where a new word came from:** "from ‘see’", "‘eye’ + ‘water’", "from Latin", "diminutive -ka" or "novel". A novel word's history names the word whose shape it copied.
- **The sentence box translates only when you press its play button.** A preset just fills the box. The language you're looking at comes first.
- **Expand a sentence** with the arrow at the end of its row to see how it changed in that language, century by century, back to the ancestor. The expanded view has its own button to hear every stage in turn. The row's own button plays only the current form.
- Picking another language clears the translation until you press play again.
- **One sound at a time.** Every play button turns into a pause button while it plays. Pressing it stops; pressing another play button switches to that.
- The "add a word" button just says "Add".

### Grammar and sentences (step 2, first layer)
- **Every language has a grammar:**
  - word order, where adjectives, possessors and numbers go, prepositions or postpositions, and question words
  - 13 grammatical markers: plural, articles, past, future, negation, a question particle and six cases
- **Real starting grammars from WALS** for 105 starting languages, and hand sketches for PIE, Latin, Ancient Greek, Sanskrit, Gothic, Old English, Old Chinese, Proto-Austronesian and other ancient languages. Invented languages draw theirs from WALS frequencies.
- **Grammar changes over time:**
  - word order shifts
  - adjective and possessor order flips
  - marker words fuse into affixes, and worn-down affixes are lost
  - lost markers are renewed from ordinary words (go → future, that → "the", one → "a" …)
  - Marker forms go through the same sound changes as every other word.
- **A sentence box** on the explore screen: type English, or pick one of eight presets, and see it in every language of the family at the chosen century, with a word-by-word gloss and a play button. Sentences are spoken word by word, with a short pause between words.
- **A Grammar tab** for each language: its settings, its markers with their forms, and every grammar change on the way from the ancestor.

### Fixes
- The paste-a-list screen goes on with a play button at the end of the row.
- With Randomize on, a pen icon brings the count back.
- **"Settings" from the family screen** now offers "back to your family", so a finished run isn't lost by checking a setting.

### Rates
- **Pure Brownian motion is now the default** for rate clocks (θ = 0). The pull back to the average is still in More settings. A check with English as the start found the change makes little difference to how far languages drift (see MODELS.md 7.1).

### Keep evolving
- **Grow a finished family further.** On the explore screen, "Keep evolving" grows the branch you picked for the number of centuries you choose. It starts on the whole family (named after its root, e.g. "English"). Click an ancestor or a tip to grow just that branch's living languages; click it again to go back to the whole tree while staying on that language's page. The new growth animates, starting close on the branches that grow and widening to the whole tree. Branches left out stay as they were and still appear in word comparisons.

### Number of languages
- **"Exactly N" is the default**, so asking for 10 gives 10.
- **Randomize** lets the family grow to whatever size the birth–death process gives. The count controls are replaced by "Any number" and a **Decide** button that brings them back.
- The note about how many languages you got appears only once the animation ends.

### Word by word
- The IPA keyboard opens with the IPA tab and closes with the spelling tab. There's no separate link anymore.
- **Your own words join the main flow.** "Add a word of your own" now asks only for the meaning and kind of word, then makes it the next card, where you say how it sounds like any other word. Its card has a "remove" link.

### Under the hood
- `tools/import-northeuralex.js` converts NorthEuraLex transcriptions to Panini's IPA. It drops tone, ejectives and pharyngealization, and splits diphthongs into vowel + glide.
- Word lists load on demand from `data/langs/`, so the page itself only grew by about 60 KB.
- Simulation is about 40% faster on large word lists, with identical output: the language summary and word keys are now cached.
- Fixed: the IPA parser read ç as c.
- The smoke test now loads every starting language and simulates five of them.
- `tools/import-ancient.js` imports IE-CoR, Sagart et al. and the ACD. `tools/import-wals.js` builds the starting grammars.

## 2026-11-29

### Growing tree
- **Live names.** Each language is labelled at its growing tip as soon as it appears. When it splits, its name settles onto the middle of its branch as an ancestor (in italics).
- **Following camera.** The animation starts zoomed in on the first branch and follows its tip. It zooms out gradually as the family branches, ending on the whole tree before the naming and explore options appear.
- The tree now fits the window instead of growing taller than the screen.
- Fixed: on some frames the browser's timestamp preceded the animation's start, which made the camera position invalid and hid every branch.

### Number of languages
- **"About N" (new default).** You choose the *expected* number of surviving languages. Panini calibrates the splitting rate λ by simulating trees, because whole-century steps don't match the textbook birth–death formula.
- **Spread.** "Natural" (default) lets the count vary as a real birth–death process does: for N = 10, the median is about 7 and the 90th percentile about 20. A slider tightens it: Panini draws a target count from a negative binomial with mean N and conditions the tree on it.
- "Exactly N" and "At most N" are still available.

### Words
- **Add a word of your own.** In word-by-word mode you can invent meanings that aren't on the list and pick what kind of word each is. That sets how stable it is and how easily it gets borrowed.

### Look
- **White by default.** There's a moon/sun icon on the home screen and an Appearance setting on the settings screen. The choice is remembered in your browser.
- **Logo.** A rehal (the X-shaped manuscript stand) holding a palm-leaf manuscript, drawn as a black-and-white stamp from a reference painting. It sits on the home screen, in the top bar and in the browser tab icon. The lattice on the manuscript is now bold enough to see.
- **Redesign.** Black and white and type-led, in steps: home → word by word or paste a list → settings → the growing tree → naming → explore. Blue-to-red on the tree shows each branch's rate of change.
- Mobile: added the viewport tag that was missing (phones had drawn the page at desktop width). Load errors now show as a red bar instead of failing silently.

### Hosting and docs
- Moved from a claude.ai artifact to **GitHub Pages**: https://k2r3nr5j.github.io/panini/
- `docs/MODELS.md`: every model, equation and default, with references.
- `docs/ATTRIBUTION.md`: what was taken from other projects and the literature, exactly how, and what only looks sourced.
- `licenses/`: the conlang MIT notice and the eSpeak NG GPL text.

### Input
- **Spell a word instead of typing IPA.** eSpeak converts spelling in 15 languages to IPA, warns when it silently read your word as English, and plays it back.
- **IPA keyboard** that plays each sound.
- **Paste a list** of spelled or IPA words, with a check step.

### Simulation model
- **Tree first.** The family tree is generated before any language evolves, so runs can be conditioned on survival (families that die out are redrawn).
- **Birth–death** splitting and extinction (λ, μ).
- **Relaxed-clock rates.** Each branch's rates (sound change, word replacement, irregularity, borrowing) follow an Ornstein–Uhlenbeck process on log rates: Brownian motion with a weak pull to the average.
- **Rate inheritance ρ at splits.** Default 0, an uncorrelated clock; 1 is fully autocorrelated. The mix preserves the spread of rates.
- **Inherited tendencies** for families of sound change, so related languages lean the same way.
- **Rare bursts** of change after a split (3% of splits by default).
- Faster change selection: a draw from prior weights, then accept or reject after a single preview pass.

### Pronunciation
- Replaced the home-made formant synthesizer, which sounded garbled, with **eSpeak NG** using its French voice. The German voice was rejected because it devoices word endings and drops the rest of a word at any sound code it doesn't know. All 12,219 distinct simulated words tested convert without losing a sound. The old synthesizer remains only as a fallback.
- Fixed IPA characters that rendered as boxes: Gentium is now requested with exactly the characters Panini uses.

### First version
- Regular sound change drawn from a catalog of about 50 change types and applied to the whole lexicon.
- Word replacement through meaning shifts, diminutives, compounds and coinage.
- Language contact through borrowing and through language shift (substrate).
- Proto-Indo-European, Latin and random starting languages.

## Planned
See [docs/ROADMAP.md](docs/ROADMAP.md).
