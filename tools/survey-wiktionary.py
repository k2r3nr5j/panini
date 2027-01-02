"""Survey a kaikki.org Wiktionary extract as a candidate ancestor for the measured change model:
how many lemmas, how many have IPA or a romanization, how many list descendants, and which
descendant languages appear (anywhere in the tree, inherited paths only).
Usage: python3 tools/survey-wiktionary.py raw/wiktionary/<file>.jsonl [...]"""
import json, re, sys, collections

BAD = re.compile(r'borrow|learned|calque|reshaped|uncertain|influenced|remodel|rebuilt|analog|possibly|misspelling|hapax|superseded', re.I)
POS = {'noun', 'verb', 'adj', 'adv', 'num', 'pron', 'prep', 'conj', 'det', 'particle', 'postp', 'intj'}

for fn in sys.argv[1:]:
    lem = ipa = roman = desc = 0
    langs = collections.Counter()
    examples = []
    with open(fn) as f:
        for line in f:
            d = json.loads(line)
            if d.get('pos') not in POS or not any(not s.get('form_of') for s in d.get('senses', [])):
                continue
            lem += 1
            ips = [s['ipa'] for s in d.get('sounds', []) if 'ipa' in s]
            if ips: ipa += 1
            rom = [x['form'] for x in d.get('forms', []) if 'romanization' in x.get('tags', [])]
            if rom: roman += 1
            if d.get('descendants'):
                desc += 1
                seen = set()
                def walk(ds):
                    for x in ds:
                        if BAD.search(' '.join(x.get('tags', []) + x.get('raw_tags', []))): continue
                        if x.get('word') and x.get('lang') not in seen: seen.add(x['lang']); langs[x['lang']] += 1
                        walk(x.get('descendants', []))
                walk(d['descendants'])
                if len(examples) < 3:
                    examples.append((d['word'], ips[:1], rom[:1], [(x.get('lang'), x.get('word'), x.get('roman')) for x in d['descendants'][:3]]))
    print(f"{fn.split('/')[-1]}: {lem} lemmas, {ipa} with IPA, {roman} with romanization, {desc} with descendants")
    print('   descendants:', ', '.join(f'{k} {v}' for k, v in langs.most_common(14)))
    for e in examples: print('   e.g.', e)
