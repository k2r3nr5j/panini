#!/usr/bin/env python3
"""Build panini.html: inline the engine modules into the page so it is one self-contained file."""
import unicodedata
import urllib.parse
from pathlib import Path

ROOT = Path(__file__).parent
MODULES = ["phonology.js", "changes.js", "data.js", "engine.js", "synth.js", "speech.js"]

MARKS = "\u0301\u0300\u0303\u0304\u0306\u0325\u0329\u032A\u032C\u030A\u0320\u031F\u0361\u035C\u032F"


def ipa_font_link(sources):
    """Request Gentium with exactly the characters Panini can show.

    Google Fonts splits a family into script subsets, and IPA combining marks, tie bars and
    subscript digits fall outside all of them. Without this they come from other fonts and can
    render as empty boxes or detached marks. The `text=` parameter returns one font file that
    holds every listed character the typeface has.
    """
    chars = set(chr(c) for c in range(0x20, 0x7F))
    for src in sources:
        chars.update(ch for ch in src if ord(ch) > 0x7F and not ch.isspace())
    chars.update(MARKS)
    bases = [c for c in chars if unicodedata.category(c).startswith("L")]
    for b in bases:  # precomposed forms that NFC rendering produces (é, ḗ, ẽ ...)
        for m in MARKS:
            chars.update(unicodedata.normalize("NFC", b + m))
            for m2 in "\u0301\u0304":
                chars.update(unicodedata.normalize("NFC", b + m + m2))
    text = "".join(sorted(chars))
    href = ("https://fonts.googleapis.com/css2?family=Gentium+Book+Plus:ital,wght@0,400;0,700;1,400"
            "&text=" + urllib.parse.quote(text, safe="") + "&display=swap")
    return f'<link rel="stylesheet" href="{href}">', len(chars)


def main():
    page = (ROOT / "src" / "ui.html").read_text(encoding="utf-8")
    scripts = []
    for name in MODULES:
        code = (ROOT / "src" / name).read_text(encoding="utf-8")
        # each module runs in its own scope; modules talk through window.Panini* globals
        scripts.append(f"<script>/* {name} */\n(function () {{\n{code}\n}})();\n</script>")
    sources = [page] + [(ROOT / "src" / n).read_text(encoding="utf-8") for n in MODULES]
    link, nchars = ipa_font_link(sources)
    out = page.replace("<!--SCRIPTS-->", "\n".join(scripts)).replace("<!--IPAFONT-->", link)
    (ROOT / "panini.html").write_text(out, encoding="utf-8")
    print(f"wrote panini.html ({len(out) // 1024} KB, IPA font subset of {nchars} characters)")

if __name__ == "__main__":
    main()
