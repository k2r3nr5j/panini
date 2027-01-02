#!/usr/bin/env python3
"""Grammar change, a first look: can grammar be measured like sound change?

Usage: python3 -I tools/grammar-pilot.py steps|agree|old|order|cases|gata   (each part runs on its own)
  steps  changes per step between recorded stages, from the DiACL table of Carling & Cathcart 2021
  agree  how often that table agrees with WALS and Grambank on living languages (coding noise)
  old    the same check on Latin, Old English and Ancient Greek, and what Grambank adds there
  order  word order, articles and modifiers counted in treebanks, for the pilot's stages
  cases  which case forms are still distinct, from Wiktionary's inflection tables
  gata   changes between two grammars of one language, 25-165 years apart (outside Europe)

Sources in raw/ (gitignored): diacl-ie (Zenodo 4275010, CC BY 4.0), grambank (CC BY 4.0), wals, gata/repo (CC BY 4.0),
ud (Universal Dependencies and ISWOC; Latin, Old and Middle French and Old English are CC BY-NC-SA: read, never shipped).
"""
import csv, glob, json, math, os, re, sys
from collections import Counter, defaultdict
RAW = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'raw')
R = lambda *p: os.path.join(RAW, *p)
pc = lambda a, b: f'{100 * a / b:4.0f}% of {b}' if b else '   -'

def diacl():
    rows = list(csv.reader(open(R('diacl-ie', 'diacl_qualitative_wide.tsv')), delimiter='\t'))
    return rows[0][1:], {r[0]: r[1:] for r in rows[1:]}

# stage -> stage, branch, centuries (chosen: the dates of tools/edges.js where it has them, else handbook midpoints).
# "direct" marks steps whose two ends are documented stages in a line; Romance daughters share their early history.
STEPS = [
    ('Old_English', 'Middle_English', 'Germanic', 5), ('Middle_English', 'English', 'Germanic', 6),
    ('Old_High_German', 'Middle_High_German', 'Germanic', 3.5), ('Middle_High_German', 'German', 'Germanic', 8),
    ('Old_Norse', 'Icelandic', 'Germanic', 8), ('Old_Norse', 'Faroese', 'Germanic', 8), ('Old_Norse', 'Danish', 'Germanic', 8),
    ('Old_Swedish', 'Swedish', 'Germanic', 7), ('Middle_Dutch', 'Dutch', 'Germanic', 7),
    ('Latin', 'Old_French', 'Romance', 11), ('Old_French', 'French', 'Romance', 8), ('Latin', 'Old_Spanish', 'Romance', 11),
    ('Old_Spanish', 'Spanish', 'Romance', 8), ('Latin', 'Old_Italian', 'Romance', 12), ('Old_Italian', 'Italian', 'Romance', 7),
    ('Latin', 'Old_Portuguese', 'Romance', 11.5), ('Old_Portuguese', 'Portuguese', 'Romance', 7.5), ('Latin', 'Romanian', 'Romance', 19),
    ('Old_Irish', 'Middle_Irish', 'Celtic', 3), ('Middle_Irish', 'Irish', 'Celtic', 9), ('Middle_Welsh', 'Welsh', 'Celtic', 7), ('Middle_Breton', 'Breton', 'Celtic', 5),
    ('Sanskrit', 'Prakrit', 'Indo-Aryan', 8), ('Prakrit', 'Hindi', 'Indo-Aryan', 17), ('Classical_Greek', 'Middle_Greek', 'Greek', 14), ('Middle_Greek', 'Modern_Greek', 'Greek', 10),
    ('Old_Russian', 'Russian', 'Slavic', 9), ('Old_Persian', 'Middle_Persian', 'Iranian', 8), ('Middle_Persian', 'Persian', 'Iranian', 17), ('Old_Georgian', 'Georgian', 'Kartvelian', 15),
]
known = lambda v: v not in ('', 'NA', '?')
short = lambda h: h.split(';')[0].split('|', 1)[1]

def steps():
    H, D = diacl(); keep = [i for i, h in enumerate(H) if not h.startswith('ALIGNMENT')]
    byb, tr = defaultdict(list), defaultdict(lambda: defaultdict(lambda: [0, 0.0, Counter(), set()]))
    print('changes per step (alignment features left out)')
    for a, b, br, t in STEPS:
        z = [(i, D[a][i], D[b][i]) for i in keep if known(D[a][i]) and known(D[b][i])]
        c = [x for x in z if x[1] != x[2]]; h = -math.log(1 - len(c) / len(z)) / t; byb[br].append(h)
        print(f'  {a + " > " + b:36} {t:4} cent {pc(len(c), len(z)):>12}   per century {100 * h:.1f}%')
        for i, x, y in z:
            q = tr[i][x]; q[0] += 1; q[1] += t
            if x != y: q[2][y] += 1; q[3].add(br)
    print('mean per century by branch: ' + ', '.join(f'{k} {100 * sum(v) / len(v):.1f}%' for k, v in byb.items()))
    print('\ntransitions seen in 3+ branches or 5+ steps: state, times at risk, centuries at risk, outcomes')
    for i in keep:
        for s, (n, t, o, brs) in tr[i].items():
            if len(brs) >= 3 or sum(o.values()) >= 5: print(f'  {s[:46]:46} {n:3} {t:5.0f}  {100 * sum(o.values()) / t:4.1f}%/cent  {len(brs)} branches  -> ' + ', '.join(f'{k[:40]} {v}' for k, v in o.most_common(3)))
    ever = sum(any(tr[i][s][2] for s in tr[i]) for i in keep); print(f'\n{len(keep)} features, {ever} change at least once')
    for a in ('Old_English', 'Latin'):
        chain = {'Old_English': ['Old_English', 'Middle_English', 'English'], 'Latin': ['Latin', 'Old_French', 'French']}[a]
        print('\npilot chain ' + ' > '.join(chain))
        for i in keep:
            v = [D[l][i] for l in chain]
            if len(set(x for x in v if known(x))) > 1: print('  ' + short(H[i])[:44].ljust(46) + ' | '.join(x[:48] for x in v))

ISO = dict(English='eng', French='fra', German='deu', Dutch='nld', Danish='dan', Swedish='swe', Icelandic='isl', Faroese='fao', Spanish='spa', Italian='ita', Portuguese='por', Catalan='cat', Romanian='ron',
           Sardinian='src', Irish='gle', Scottish_Gaelic='gla', Welsh='cym', Breton='bre', Russian='rus', Polish='pol', Czech='ces', Bulgarian='bul', Ukrainian='ukr', Slovene='slv', Lithuanian='lit', Latvian='lav',
           Modern_Greek='ell', Hindi='hin', Bengali='ben', Marathi='mar', Punjabi='pan', Nepali='npi', Kashmiri='kas', Persian='pes', Pashto='pbu', Tajik='tgk', Turkish='tur', Georgian='kat', Finnish='fin', Hungarian='hun', Estonian='ekk', Albanian_Tosk='als')
def agree():
    H, D = diacl(); ix = {h.split('|')[-1]: i for i, h in enumerate(H)}
    col = lambda l, key: D[l][next(i for i, h in enumerate(H) if key in h)]
    f = {'adjective': lambda l: {'Adjective - Noun': 'AN', 'Noun - Adjective': 'NA'}.get(col(l, 'Noun-adjective|')),
         'possessor': lambda l: {'Possessor - Noun': 'GN', 'Noun - Possessor': 'NG'}.get(col(l, 'Noun-Possessor|')),
         # a separate article or a suffix on the noun, which DiACL keeps apart and the others don't
         'definite article': lambda l: 'yes' if col(l, 'DEF.ART') == 'Definite article' or col(l, '|N-DEF') == 'Definite suffix on noun' else 'no' if col(l, 'DEF.ART') == 'No definite article' else None,
         'case on nouns': lambda l: {'Case on noun': 'yes', 'No case on noun': 'no'}.get(col(l, 'CASE-N')),
         'prepositions': lambda l: {'Prepositions': 'yes', 'No Prepositions': 'no'}.get(col(l, 'Adpositions|Prep')),
         'verb before object': lambda l: {'SVO': 'yes', 'VSO': 'yes', 'SOV': 'no'}.get(col(l, 'Main clauses|').split(': ')[-1])}
    # WALS
    wl = {}
    for r in csv.DictReader(open(R('wals', 'languages.csv'))):
        for i in (r.get('ISO_codes') or r.get('ISO639P3code') or '').split(): wl.setdefault(i, []).append(r['ID'])
    W = defaultdict(dict)
    for r in csv.DictReader(open(R('wals', 'values.csv'))): W[r['Language_ID']][r['Parameter_ID']] = r['Value']
    def wals(l, k):
        c = max(wl.get(ISO[l], []), key=lambda x: len(W[x]), default=None); v = W.get(c, {})
        m = {'adjective': ('87A', {'1': 'AN', '2': 'NA'}), 'possessor': ('86A', {'1': 'GN', '2': 'NG'}), 'definite article': ('37A', {'1': 'yes', '2': 'yes', '3': 'yes', '4': 'no', '5': 'no'}),
             'case on nouns': ('49A', {**{str(i): 'yes' for i in range(2, 9)}, '1': 'no'}), 'prepositions': ('85A', {'2': 'yes', '1': 'no'}), 'verb before object': ('83A', {'2': 'yes', '1': 'no'})}[k]
        return m[1].get(v.get(m[0]))
    gl = {r['ISO639P3code']: r['ID'] for r in csv.DictReader(open(R('grambank', 'languages.csv'))) if r['ISO639P3code']}
    byname = {r['Name']: r['ID'] for r in csv.DictReader(open(R('grambank', 'languages.csv')))}
    ids = {l: gl.get(i) or byname.get(l.replace('_', ' ')) for l, i in ISO.items()}; G = defaultdict(dict); want = set(ids.values())
    for r in csv.DictReader(open(R('grambank', 'values.csv'))):
        if r['Language_ID'] in want: G[r['Language_ID']][r['Parameter_ID']] = r['Value']
    def gb(l, k):
        v = G.get(ids[l], {}); g = v.get
        if k == 'adjective': return {'1': 'AN', '2': 'NA'}.get(g('GB193'))
        if k == 'possessor': return {'1': 'GN', '2': 'NG'}.get(g('GB065'))
        if k == 'definite article': return {'1': 'yes', '0': 'no'}.get(g('GB020'))
        if k == 'case on nouns': return 'yes' if '1' in (g('GB070'), g('GB072')) else 'no' if g('GB070') == g('GB072') == '0' else None
        if k == 'prepositions': return {'1': 'yes', '0': 'no'}.get(g('GB074'))
        a, m, z = g('GB131'), g('GB132'), g('GB133')
        return 'yes' if '1' in (a, m) and z == '0' else 'no' if z == '1' and a == m == '0' else None
    print(f'Grambank has {sum(bool(G.get(i)) for i in ids.values())} of {len(ISO)} living languages compared; WALS', sum(i in wl for i in ISO.values()))
    tot = defaultdict(lambda: [0, 0])
    for k in f:
        out = []
        for name, x, y in (('DiACL-WALS', f[k], lambda l: wals(l, k)), ('DiACL-Grambank', f[k], lambda l: gb(l, k)), ('WALS-Grambank', lambda l: wals(l, k), lambda l: gb(l, k))):
            z = [(l, x(l), y(l)) for l in ISO]; z = [q for q in z if q[1] and q[2]]; ok = sum(q[1] == q[2] for q in z); tot[name][0] += ok; tot[name][1] += len(z)
            out.append(f'{name} {pc(ok, len(z)):>11}' + (' (' + ', '.join(f'{q[0]} {q[1]}/{q[2]}' for q in z if q[1] != q[2])[:110] + ')' if ok < len(z) else ''))
        print(f'{k}\n    ' + '\n    '.join(out))
    print('all: ' + '; '.join(f'{k} {pc(*v)}' for k, v in tot.items()))

def sents(files):
    for f in files:
        s = []
        for l in open(f, encoding='utf-8'):
            l = l.rstrip('\n')
            if not l:
                if s: yield s
                s = []
            elif l[0] != '#':
                c = l.split('\t')
                if c[0].isdigit(): s.append(c)
        if s: yield s
OE = ['æls', 'apt', 'chrona', 'or', 'wscp']
BANKS = [('Latin', 'ud', 'UD_Latin-PROIEL'), ('Old French', 'ud', 'UD_Old_French-PROFITEROLE'), ('Middle French', 'ud', 'UD_Middle_French-PROFITEROLE'), ('French', 'ud', 'UD_French-GSD'), ('Old English', 'iswoc', OE), ('English', 'ud', 'UD_English-EWT')]
def order():
    for name, kind, src in BANKS:
        files = [R('ud', 'iswoc-treebank', x + '.conll') for x in src] if kind == 'iswoc' else sorted(glob.glob(R('ud', src, '*.conllu')))
        n = Counter(); so = {'main': Counter(), 'sub': Counter()}
        for s in sents(files):
            T = {c[0]: c for c in s}
            if kind == 'ud': N = lambda c: c[3] in ('NOUN', 'PROPN'); verb = lambda c: c[3] == 'VERB'; rel = lambda c: c[7].split(':')[0]; S, O = 'nsubj', 'obj'
            else: N = lambda c: c[4] in ('Nb', 'Ne'); verb = lambda c: c[4] == 'V-'; rel = lambda c: c[7]; S, O = 'sub', 'obj'
            arg = defaultdict(dict)
            for c in s:
                h = T.get(c[6]); i = int(c[0])
                if N(c):
                    n['noun'] += 1
                if not h: continue
                j = int(h[0]); r = rel(c)
                if verb(h) and N(c) and r in (S, O): arg[h[0]][r] = i; n[('VO', r)] += 1; n[('VO', r, 'after')] += i > j
                if N(h):
                    adj = r == 'amod' and c[3] == 'ADJ' if kind == 'ud' else r == 'atr' and c[4] == 'A-'
                    gen = N(c) and (r == 'nmod' and ('Case=Gen' in c[5] or c[7] in ('nmod:poss',) or name in ('French', 'Middle French', 'Old French')) if kind == 'ud' else r == 'atr' and 'CASEg' in c[5])
                    num = r == 'nummod' if kind == 'ud' else r == 'atr' and c[4] == 'Ma'
                    for k, v in (('adj', adj), ('gen', gen), ('num', num)):
                        if v: n[k] += 1; n[k, 'before'] += i < j
                    if kind == 'ud' and r == 'det' and 'PronType=Art' in c[5]: n['def' if 'Definite=Def' in c[5] else 'ind'] += 1
                    if kind == 'iswoc' and c[4] in ('Pd', 'S-'): n['dem'] += 1
            for v, a in arg.items():
                if S in a and O in a:
                    c = T[v]
                    if kind == 'iswoc':  # coordinated main clauses hang from their conjunction
                        while c[7] == 'pred' and c[6] in T and T[c[6]][4] == 'C-': c = T[c[6]]
                    main = rel(c) == 'root' if kind == 'ud' else c[6] == '0'
                    so['main' if main else 'sub'][''.join(x for _, x in sorted([(a[S], 'S'), (a[O], 'O'), (int(v), 'V')]))] += 1
        print(f"{name}: object after verb {pc(n[('VO', O, 'after')], n[('VO', O)])}; subject after verb {pc(n[('VO', S, 'after')], n[('VO', S)])}")
        for k, t in so.items(): z = sum(t.values()); print(f'    {k:4} clauses, both nouns ({z}): ' + ', '.join(f'{a} {100 * b / z:.0f}%' for a, b in t.most_common(6)))
        print(f"    before the noun: adjective {pc(n['adj', 'before'], n['adj'])}; possessor {pc(n['gen', 'before'], n['gen'])}; number {pc(n['num', 'before'], n['num'])}")
        print('    per 100 nouns: ' + (f"demonstrative/article se {100 * n['dem'] / n['noun']:.0f}" if kind == 'iswoc' else f"definite article {100 * n['def'] / n['noun']:.0f}, indefinite {100 * n['ind'] / n['noun']:.0f}"))

def cases():
    C = ['nominative', 'accusative', 'genitive', 'dative', 'ablative', 'locative', 'instrumental', 'oblique']
    for name, f in (('Latin', 'lat'), ('Old French', 'old-french'), ('Old English', 'ang'), ('Middle English', 'enm'), ('Old Norse', 'non'), ('Old High German', 'old-high-german'), ('Middle High German', 'middle-high-german'), ('Sanskrit', 'sanskrit'), ('Prakrit', 'prakrit'), ('Old East Slavic', 'old-east-slavic')):
        used = 0; same = {n: Counter() for n in ('singular', 'plural')}; seen = {n: Counter() for n in same}; dist = Counter(); num = [0, 0]
        for l in open(R('wiktionary', f + '.jsonl'), encoding='utf-8'):
            if '"pos": "noun"' not in l or '"forms"' not in l: continue
            e = json.loads(l)
            if e.get('pos') != 'noun': continue
            cell = defaultdict(set)
            for x in e.get('forms', []):
                t = set(x.get('tags', []))
                if t & {'romanization', 'table-tags', 'inflection-template', 'canonical', 'class', 'vocative', 'dual', 'definite'} or not x['form'] or x['form'] in '-—–': continue
                k = [c for c in C if c in t]
                for n in same:
                    if n in t and len(k) >= 1:
                        for c in k: cell[c, n].add(x['form'])
            if name == 'Old French' and cell and ('oblique', 'singular') not in cell: cell['oblique', 'singular'].add(e['word'])  # the headword, left out of its table
            if len(cell) < 4: continue
            used += 1
            for n in same:
                cs = [c for c in C if (c, n) in cell]
                if n == 'singular': dist[len({frozenset(cell[c, n]) for c in cs})] += 1
                for i, a in enumerate(cs):
                    for b in cs[i + 1:]: seen[n][a, b] += 1; same[n][a, b] += bool(cell[a, n] & cell[b, n])
            if ('nominative', 'singular') in cell and ('nominative', 'plural') in cell: num[1] += 1; num[0] += not cell['nominative', 'singular'] & cell['nominative', 'plural']
        if not used: print(f'{name}: no usable case tables'); continue
        z = sum(dist.values()); print(f'{name}: {used} nouns; distinct singular case forms, mean {sum(k * v for k, v in dist.items()) / max(z, 1):.1f}; singular and plural differ (nominative) {pc(*num)}')
        for n in same: print(f'    same form, {n}: ' + ', '.join(f'{a[:3]}={b[:3]} {100 * same[n][a, b] / v:.0f}%' for (a, b), v in seen[n].most_common(10)))

def gata():
    d = defaultdict(dict)
    for r in csv.DictReader(open(R('gata', 'repo', 'cldf', 'values.csv'), encoding='utf-8')):
        if r['Value'] not in ('', '?', 'NA', 'N/A') and (r['Year'] or '').strip()[:4].isdigit(): d[r['Language_ID'], r['Parameter_ID']][int(r['Year'][:4])] = (r['Value'], r['Certainty'])
    by = defaultdict(lambda: [0, 0, 0, 0, 0.0])
    for (l, p), v in d.items():
        if len(v) != 2: continue
        a, b = sorted(v); q = by[p]; ch = v[a][0] != v[b][0]; q[0] += ch; q[1] += 1; q[4] += (b - a) / 100
        if v[a][1] == v[b][1] == '2': q[2] += ch; q[3] += 1
    print('feature        changed, all codings     both codings certain     per century')
    for p, (c, n, cc, cn, t) in sorted(by.items(), key=lambda x: -x[1][0] / x[1][1]): print(f'  {p:16} {pc(c, n):>12}        {pc(cc, cn):>12}       {100 * c / t:5.0f}%')

def old():
    """DiACL against Grambank on the recorded old languages both have, and what Grambank adds."""
    H, D = diacl(); L = list(csv.DictReader(open(R('grambank', 'languages.csv')))); at = lambda l, k: D[l][next(i for i, h in enumerate(H) if k in h)]
    ids = {'Latin': 'Latin', 'Old_English': 'Old English', 'Classical_Greek': 'Ancient Greek'}; ids = {k: next(r['ID'] for r in L if r['Name'].startswith(v)) for k, v in ids.items()}
    G = defaultdict(dict)
    for r in csv.DictReader(open(R('grambank', 'values.csv'))):
        if r['Language_ID'] in ids.values(): G[r['Language_ID']][r['Parameter_ID']] = r['Value']
    for l, i in ids.items():
        g = G[i]; print(f"{l}: {sum(v in '0123' for v in g.values())} of 195 Grambank features known")
        for k, d, c in (('definite article', 'DEF.ART', 'GB020'), ('core case on nouns', 'CASE-N', 'GB070'), ('adjective (1 before, 2 after, 3 both)', 'Noun-adjective|', 'GB193'), ('possessor (1 before, 2 after, 3 both)', 'Noun-Possessor|', 'GB065'),
                        ('prepositions', 'Adpositions|Prep', 'GB074'), ('postpositions', 'Adpositions|Post', 'GB075'), ('main clause', 'Main clauses|', None)):
            print(f'    {k:40} DiACL {at(l, d):28} Grambank ' + (g.get(c, '-') if c else 'verb first/middle/last ' + '/'.join(g.get(x, '-') for x in ('GB131', 'GB132', 'GB133'))))
        print('    added: ' + ', '.join(f'{n} {g.get(c, "-")}' for n, c in (('indefinite article', 'GB021'), ('number order', 'GB024'), ('plural on nouns', 'GB044'), ('past on verb', 'GB083'), ('copula', 'GB117'), ('negation by affix', 'GB107'), ('question particle', 'GB262'))))

if __name__ == '__main__':
    {'steps': steps, 'agree': agree, 'order': order, 'cases': cases, 'gata': gata, 'old': old}[sys.argv[1]]()
