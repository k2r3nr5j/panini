# Changelog

All notable changes to Panini, newest first. Dates are when the change was pushed.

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
- **Voice audition:** compare natural-sounding Piper voices (male and female pairs in English, German, French and Hindi) against eSpeak by ear, then switch to the winner.
- Optional microphone input, as a rough draft to correct.
