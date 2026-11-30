# Panini

A sound change simulator, named after Pāṇini, the Sanskrit grammarian who described language as a system of ordered rules.

Give it a starting vocabulary (a simplified Proto-Indo-European list, Classical Latin, a randomly generated language, or your own words in IPA). Panini then evolves it century by century:

- **Regular sound change.** Each century it draws a few changes from a catalog of about 50 change types that are common in recorded language histories: lenition, palatalization, laryngeal coloring, umlaut, apocope, chain shifts, stress shifts and more. Every change is built from the language's *current* sounds and applied to **every word at once**. Words don't evolve one by one.
- **Changes that depend on the language's state.** A change can only fire if the sounds it targets exist. A language tends to keep changing in the same direction. Mergers that would create many homophones are less likely. Short words resist further loss.
- **Exceptions.** A slider lets some words escape a change (lexical diffusion).
- **Word replacement.** Each meaning has a stability value. Words get replaced by meaning shifts along attested pathways (*see → know*, *head → king*), by diminutives (Latin *auris → auricula*, which became French *oreille*), by compounds, or by new coinages. Words that become homophones are more likely to be replaced.
- **Language contact.** Add a second language and contact periods:
  - **Borrowing.** A prestige language lends words, mostly cultural vocabulary. Loans are adapted to the borrowing language's sounds and phonotactics. At high intensity, foreign sounds come in with the loans.
  - **Language shift (substrate).** Speakers of the other language switch over and carry their sound system with them: mergers of sounds their language lacks, its stress pattern, loss of vowel length.
- **Pronunciation.** Every form has a ▶ button. A small formant synthesizer pronounces it from its sound features, so it can say any sound the simulation produces, including ones no text-to-speech voice supports. It sounds robotic.

## Using it

Open `panini.html` in a browser. It's a single self-contained file.

## Developing

```
src/phonology.js   feature-based segments, IPA parser and renderer
src/changes.js     the sound change catalog
src/data.js        meanings, stability and borrowability, semantic pathways, PIE and Latin word lists
src/engine.js      the simulation loop, word replacement, contact and loanword adaptation
src/synth.js       the formant synthesizer
src/ui.html        the page (scripts are inlined by build.py)
```

After editing, rebuild and run the smoke test:

```
python3 build.py
node tests/smoke.js
```

The engine modules also run in Node (`require('./src/engine.js').simulate({...})`).

## Limits

This is a toy model. It evolves citation forms only, with no paradigms, morphology or analogy yet. Its probabilities are rough, chosen for plausible behaviour, not fitted to data. The PIE list is simplified (stems and citation forms, laryngeals rendered as h, χ, ʁʷ). Change frequencies lean toward well-documented families such as Indo-European.

## Credits

The semantic shift pathways, the idea that homophony drives word replacement, the split between core and borrowable vocabulary, and the synthesizer's formant, burst and fricative values are adapted from [conlang](https://pypi.org/project/conlang/) (MIT license). Stability and borrowability values are rough approximations based on Swadesh-list stability studies (Pagel et al. 2007) and the World Loanword Database (Haspelmath & Tadmor 2009).
