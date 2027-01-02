# Two things counted in Universal Dependencies treebanks (raw/udclause, else raw/udneg). docs/MEASURED.md section 30.
#  - who did it, beside a passive: with which word ("by", German "von") or in which case (Russian instrumental)
#  - a clause that stands before its noun: which word stands between the two (Mandarin "de"), and whether its verb looks like one that ends a sentence
#    (Japanese) or has a form of its own (Korean, Kazakh)
# Treebanks whose licence forbids commercial use are left out, as in tools/clause-order.py. Bulgarian (BTB) and Estonian (EDT) are CC BY-NC-SA too, and kept on purpose: docs/ATTRIBUTION.md section 2.5c.
# Usage: python3 -I tools/doer-and-link.py > raw/udneg/doer-link.json
#  { language: { passives: n, doer: { word, or "" for none: { case: n } }, before: clauses before their noun, link: { word between them: n }, plain: n } }
import collections, glob, json, os
NC = {'arb', 'ell', 'eus', 'heb', 'hun', 'ita', 'tam', 'tur', 'ukr', 'xcl', 'got', 'grc', 'chu', 'lat', 'hin'}
files = {os.path.basename(f)[:-7]: f for d in ('udneg', 'udclause') for f in glob.glob('raw/%s/*.conllu' % d)}
out = {}
for lang, f in sorted(files.items()):
    if lang in NC: continue
    passives, doer, last, before, link = 0, {}, collections.Counter(), [], collections.Counter()
    for s in open(f, encoding='utf8').read().split('\n\n'):
        r = [l.split('\t') for l in s.split('\n') if l and l[0] != '#']; r = [x for x in r if x[0].isdigit()]; by = {x[0]: x for x in r}
        words = [x for x in r if x[3] != 'PUNCT']
        if words: last[words[-1][1].lower()] += 1
        for x in r:
            h, kids = by.get(x[6]), [y for y in r if y[6] == x[0]]
            if x[7] == 'nsubj:pass': passives += 1
            if x[7] == 'obl:agent':
                w = ' '.join(y[2].lower() for y in kids if y[7].split(':')[0] == 'case'); c = x[5].split('Case=')[1].split('|')[0].split(',')[0] if 'Case=' in x[5] else '-'
                d = doer.setdefault(w, {}); d[c] = d.get(c, 0) + 1
            if x[7].split(':')[0] == 'acl' and h and h[3] == 'NOUN' and int(x[0]) < int(h[0]) and x[3] in ('VERB', 'AUX', 'ADJ'):
                end = [y for y in kids if int(x[0]) < int(y[0]) < int(h[0]) and y[3] != 'PUNCT']
                before.append(max(end + [x], key=lambda y: int(y[0]))[1].lower())
                for y in end:
                    if y[7].split(':')[0] in ('mark', 'case'): link[y[2].lower()] += 1
    out[lang] = {'passives': passives, 'doer': doer, 'before': len(before), 'link': {k: v for k, v in link.items() if v > 2}, 'plain': sum(1 for w in before if last[w] >= 2)}
print(json.dumps(out, ensure_ascii=False))
