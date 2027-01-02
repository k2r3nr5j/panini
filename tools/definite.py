# "the old man": where the article is an ending (Danish "manden"), what happens to it beside an adjective ("den gamle mand")? Counted in Universal
# Dependencies treebanks (raw/udclause, else raw/udneg). docs/MEASURED.md section 30.
# Usage: python3 -I tools/definite.py > raw/udneg/definite.json
#  { language: { with: { ending, word, both: definite nouns with an adjective before them }, without: the same without one, forms: { "SG C": the word … } } }
import glob, json, os
NC = {'arb', 'ell', 'eus', 'heb', 'hun', 'ita', 'tam', 'tur', 'ukr', 'xcl', 'got', 'grc', 'chu', 'lat', 'hin'}
files = {os.path.basename(f)[:-7]: f for d in ('udneg', 'udclause') for f in glob.glob('raw/%s/*.conllu' % d)}
out = {}
for lang, f in sorted(files.items()):
    if lang in NC: continue
    n, forms = {True: {}, False: {}}, {}
    for s in open(f, encoding='utf8').read().split('\n\n'):
        r = [l.split('\t') for l in s.split('\n') if l and l[0] != '#']; r = [x for x in r if x[0].isdigit()]
        for x in r:
            if x[3] != 'NOUN': continue
            k = [y for y in r if y[6] == x[0]]
            if any('Poss=Yes' in y[5] or 'poss' in y[7] for y in k): continue
            at = lambda y, a: (y[5].split(a + '=')[1].split('|')[0] if a + '=' in y[5] else '')
            det = [y for y in k if y[3] == 'DET' and y[7] == 'det' and int(y[0]) < int(x[0]) and (at(y, 'Definite') == 'Def' or y[1].lower() in ('den', 'det', 'de') and at(y, 'Definite') != 'Ind')]
            end = at(x, 'Definite') == 'Def'
            if not det and not end: continue
            a = any(y[7] == 'amod' and int(y[0]) < int(x[0]) for y in k); c = 'both' if det and end else 'word' if det else 'ending'
            n[a][c] = n[a].get(c, 0) + 1
            if a and det:
                u, g = at(det[0], 'Number') or at(x, 'Number'), at(det[0], 'Gender') or at(x, 'Gender')
                key = 'PL' if u == 'Plur' else 'SG N' if g == 'Neut' else 'SG C'; w = det[0][1].lower(); forms.setdefault(key, {}); forms[key][w] = forms[key].get(w, 0) + 1
    if sum(n[True].values()) >= 20 and n[False].get('ending', 0) > n[False].get('word', 0): out[lang] = {'with': n[True], 'without': n[False], 'forms': {k: max(v, key=v.get) for k, v in forms.items() if max(v.values()) > 1}}
print(json.dumps(out, ensure_ascii=False))
