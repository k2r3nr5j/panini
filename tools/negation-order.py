# Where "not" stands beside an auxiliary, per language, from Universal Dependencies test sets in raw/udneg (docs/MEASURED.md section 23).
# Usage: python3 -I tools/negation-order.py > raw/udneg/order.json   { language: [after, before (an auxiliary), { word: [after, before] its verb }] }
import glob, json, os
NEG = {'swe': ('inte', 'icke', 'ej'), 'dan': ('ikke',), 'nor': ('ikke',), 'isl': ('ekki',), 'nld': ('niet',), 'fra': ('pas',)}  # treebanks that don't mark negation as such
out = {}
NC = {'arb', 'ell', 'eus', 'heb', 'hun', 'ita', 'tam', 'tur', 'ukr', 'xcl', 'got', 'grc', 'chu', 'lat', 'hin'} # non-commercial licences: for checking only. Bulgarian (BTB) and Estonian (EDT) are CC BY-NC-SA too, and kept on purpose: docs/ATTRIBUTION.md section 2.5c
for f in sorted(glob.glob('raw/udneg/*.conllu')):
    if os.path.basename(f)[:-7] in NC: continue
    a = b = 0; w = {}
    for s in open(f, encoding='utf8').read().split('\n\n'):
        r = [l.split('\t') for l in s.split('\n') if l and l[0] != '#']; r = [x for x in r if x[0].isdigit()]
        for x in r:
            if x[7].split(':')[0] != 'advmod' or x[3] not in ('PART', 'ADV'): continue
            if 'Polarity=Neg' not in x[5] and x[2] not in NEG.get(os.path.basename(f)[:-7], ()) : continue
            h = next((y for y in r if y[0] == x[6]), None)
            v = w.setdefault(x[1].lower(), [0, 0])
            if h and h[3] == 'VERB': v[0 if int(x[0]) > int(h[0]) else 1] += 1
            au = [y for y in r if y[6] == x[6] and y[7].split(':')[0] == 'aux' and 'VerbForm=Inf' not in y[5]]
            if au: a, b = (a + 1, b) if int(x[0]) > int(au[0][0]) else (a, b + 1)
    out[os.path.basename(f)[:-7]] = [a, b, {k: v for k, v in w.items() if sum(v) >= 3}]
print(json.dumps(out))
