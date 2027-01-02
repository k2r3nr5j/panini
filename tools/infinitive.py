# How "want" and "try" take a second verb: with a word like English "to" or without one, counted in Universal Dependencies treebanks
# (raw/udclause, else raw/udneg). docs/MEASURED.md section 30.
# Treebanks whose licence forbids commercial use are left out, as in tools/clause-order.py. Bulgarian (BTB) and Estonian (EDT) are CC BY-NC-SA too, and kept on purpose: docs/ATTRIBUTION.md section 2.5c.
# Usage: python3 -I tools/infinitive.py > raw/udneg/infinitive.json
#  { language: { mark: the commonest such word, n: [second verbs with a marker, all second verbs], kinds: [first verbs that mostly take it, all], verbs: { first verb: [with, all] }, rel: { relative word: n } } }
import glob, json, os
NC = {'arb', 'ell', 'eus', 'heb', 'hun', 'ita', 'tam', 'tur', 'ukr', 'xcl', 'got', 'grc', 'chu', 'lat', 'hin'}
files = {os.path.basename(f)[:-7]: f for d in ('udneg', 'udclause') for f in glob.glob('raw/%s/*.conllu' % d)}
out = {}
for lang, f in sorted(files.items()):
    if lang in NC: continue
    marks, verbs, n, rel = {}, {}, [0, 0], {}
    for s in open(f, encoding='utf8').read().split('\n\n'):
        r = [l.split('\t') for l in s.split('\n') if l and l[0] != '#']; r = [x for x in r if x[0].isdigit()]; by = {x[0]: x for x in r}
        for x in r:
            h = by.get(x[6])
            if 'Rel' in (x[5].split('PronType=')[1].split('|')[0] if 'PronType=' in x[5] else '') or x[7] in ('mark', 'nsubj', 'obj') and h and h[7] == 'acl:relcl' and x[3] == 'SCONJ': rel[x[2].lower()] = rel.get(x[2].lower(), 0) + 1
            # a first verb that the treebank calls a helper ("vil spise"): no marker
            if x[3] == 'AUX' and h and h[3] == 'VERB' and 'VerbForm=Inf' in h[5] and not any(y[6] == h[0] and y[3] == 'PART' and y[7].split(':')[0] == 'mark' for y in r): v = verbs.setdefault(x[2].lower(), [0, 0]); v[1] += 1
            if x[3] != 'VERB' or x[7].split(':')[0] not in ('xcomp', 'ccomp', 'obj') or 'VerbForm=Inf' not in x[5] or not h or h[3] != 'VERB': continue
            if any(y[6] == x[0] and y[7].split(':')[0] == 'nsubj' for y in r): continue
            k = [y[2].lower() for y in r if y[6] == x[0] and y[7].split(':')[0] in ('mark', 'case') and y[3] in ('PART', 'SCONJ', 'ADP') and int(y[0]) < int(x[0])]
            v = verbs.setdefault(h[2].lower(), [0, 0]); v[1] += 1; n[1] += 1
            if k: v[0] += 1; n[0] += 1; marks[k[-1]] = marks.get(k[-1], 0) + 1
    own = [v for v in verbs.values() if v[0] or v[1]]; kinds = sum(1 for v in own if v[0] >= 0.5 * v[1]) # first verbs that mostly take it, as against all
    out[lang] = {'rel': {k: v for k, v in rel.items() if v > 2}}
    if n[1] >= 10: out[lang].update({'mark': max(marks, key=marks.get) if marks else None, 'n': n, 'kinds': [kinds, len(own)], 'verbs': {k: v for k, v in verbs.items() if v[1] >= 2}})
print(json.dumps(out, ensure_ascii=False))
