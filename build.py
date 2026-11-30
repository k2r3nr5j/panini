#!/usr/bin/env python3
"""Build panini.html: inline the engine modules into the page so it is one self-contained file."""
from pathlib import Path

ROOT = Path(__file__).parent
MODULES = ["phonology.js", "changes.js", "data.js", "engine.js", "synth.js"]

def main():
    page = (ROOT / "src" / "ui.html").read_text(encoding="utf-8")
    scripts = []
    for name in MODULES:
        code = (ROOT / "src" / name).read_text(encoding="utf-8")
        # each module runs in its own scope; modules talk through window.Panini* globals
        scripts.append(f"<script>/* {name} */\n(function () {{\n{code}\n}})();\n</script>")
    out = page.replace("<!--SCRIPTS-->", "\n".join(scripts))
    (ROOT / "panini.html").write_text(out, encoding="utf-8")
    print(f"wrote panini.html ({len(out) // 1024} KB)")

if __name__ == "__main__":
    main()
