"""How often a word that already has an ending takes another (docs/MEASURED.md section 27).

MorphyNet (raw/morphynet/<lang>.tsv, its derivational tables) gives base, derived word and ending for 15 languages; NorthEuraLex
gives each language's words for about a thousand everyday meanings. Only those words are compared, within language and part of
speech (Mantel-Haenszel), so that rare long words are not set against common short ones.
Run: python3 -I tools/ending-stacking.py raw/morphynet raw/northeuralex/forms.csv
"""
import collections
import csv
import random
import sys
import unicodedata

NEL = {'hbs': 'hrv', 'mon': 'khk'}
LANGS = 'cat ces deu eng fin fra hbs hun ita mon pol por rus spa swe'.split()


def norm(x):
    return unicodedata.normalize('NFC', x).lower()


def table(path):
    parents, kids, pos, seen = collections.defaultdict(list), collections.defaultdict(set), {}, set()
    for line in open(path, encoding='utf8'):
        p = line.rstrip('\n').split('\t')
        if len(p) < 6 or p[0] == p[1]:
            continue
        base, word, ending, kind = norm(p[0]), norm(p[1]), p[4], p[5]
        if (base, word, ending, kind) in seen:
            continue
        seen.add((base, word, ending, kind))
        parents[word].append((base, ending, kind))
        pos.setdefault(base, p[2])
        pos[word] = p[3]
        if kind == 'suffix':
            kids[base].add((word, ending))
    return parents, kids, pos


def ratio(col, depth, strata):
    a = b = 0
    for st in strata:
        for p in {q for q, _ in st if q != '?'}:
            x, z = st.get((p, depth), [0] * 3), st.get((p, 0), [0] * 3)
            if x[0] and z[0]:
                a += x[col] * z[0] / (x[0] + z[0])
                b += z[col] * x[0] / (x[0] + z[0])
    return a / b if b else float('nan')


def main(folder, forms):
    words = collections.defaultdict(set)
    for r in csv.DictReader(open(forms, encoding='utf8')):
        words[r['Language_ID']].add(norm(r['Value']))
    strata, twice, second = [], 0, 0
    for l in LANGS:
        parents, kids, pos = table(f'{folder}/{l}.tsv')
        basic, memo = words[NEL.get(l, l)], {}

        def endings(w, path=()):
            if w in path:
                return 0
            if w not in memo:
                memo[w] = min((endings(b, path + (w,)) + (k == 'suffix') for b, _, k in parents.get(w, [])), default=0)
            return memo[w]

        n = collections.Counter(min(3, endings(w)) for w in basic)
        st = collections.defaultdict(lambda: [0, 0, 0])
        for w in basic:
            s, made = st[(pos.get(w, '?'), min(1, endings(w)))], {d for d, _ in kids[w]}
            s[0] += 1
            s[1] += len(made)
            s[2] += len(made & basic)
        strata.append(st)
        t = c = 0
        for w in list(kids):
            own = {e for _, e, k in parents.get(w, []) if k == 'suffix'}
            if own:
                c += len(kids[w])
                t += sum(e in own for _, e in kids[w])
        twice += t
        second += c
        print(l, 'everyday words with 0/1/2/3+ endings', '/'.join(f'{100 * n[k] / len(basic):.0f}' for k in range(4)),
              f'| second ending the same as the first {t} of {c}')
    random.seed(1)
    for col, name in ((2, 'base of another everyday word'), (1, 'base of any word')):
        boot = sorted(ratio(col, 1, random.choices(strata, k=len(strata))) for _ in range(400))
        print(f'{name}, with an ending against without: x{ratio(col, 1, strata):.2f} ({boot[10]:.2f}-{boot[389]:.2f})')
    print(f'second ending the same as the first: {twice} of {second} = {100 * twice / second:.2f}%')


main(*sys.argv[1:3])
