# Draft analyses (2026-12-01)

One-off scripts from the session that found long runs change too little (docs/ROADMAP.md, "Where things stand (2026-12-01)"). They work but aren't polished; move what becomes a regular test into `tools/`.

| script | what it measures |
|---|---|
| `reality.js` | simulate from Panini's old languages; distance from the ancestor against real descendants at the real time depth |
| `decompose.js` | the same, split into word retention (IE-CoR cognates) and sound change on kept words |
| `loans.js` | how much real replacement is borrowing (IE-CoR loan marks) |
| `mech.js` | how real internal replacement happened (IE-CoR etymologies, rough text classification) |
| `drift.js`, `trap.js`, `skeleton.js` | long runs from English: distance over time, the sound system's mean hazard, consonants against vowels, rule reversals |
| `homoph.js` | homophony in simulated against real languages (core list and full list); env `C`, `N`, `CASES` |
| `mazda.js` | Ahura Mazdā → Ohrmazd → Hormoz over 400 runs |

Usage: `node tools/draft/<script>.js` (some need IE-CoR's `cognates.csv`, `cognatesets.csv`, `loans.csv` in `raw/iecor/`).
