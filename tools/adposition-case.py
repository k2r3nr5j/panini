# From Universal Dependencies (raw/udneg): the case each adposition's noun stands in; whether a noun after a numeral is plural. docs/MEASURED.md section 23.
# Usage: python3 -I tools/adposition-case.py > raw/udneg/cases.json   { language: { adp: { word: { case: n } }, num: [plural, singular], with: { case: [nouns with an adposition, nouns without] } } }
import glob, json, os
C = {'Nom': 'NOM', 'Acc': 'ACC', 'Gen': 'GEN', 'Dat': 'DAT', 'Loc': 'LOC', 'Ins': 'COM', 'Abl': 'ABL', 'Com': 'COM', 'Obl': 'OBL', 'Ine': 'LOC', 'Abs': 'NOM'}
out = {}
NC = {'arb', 'ell', 'eus', 'heb', 'hun', 'ita', 'tam', 'tur', 'ukr', 'xcl', 'got', 'grc', 'chu', 'lat', 'hin'} # non-commercial licences: for checking only. Bulgarian (BTB) and Estonian (EDT) are CC BY-NC-SA too, and kept on purpose: docs/ATTRIBUTION.md section 2.5c
for f in sorted(glob.glob('raw/udneg/*.conllu')):
    if os.path.basename(f)[:-7] in NC: continue
    A, N, B = {}, [0, 0], {}
    for s in open(f, encoding='utf8').read().split('\n\n'):
        r = {x[0]: x for x in (l.split('\t') for l in s.split('\n') if l and l[0] != '#') if x[0].isdigit()}
        has = {x[6] for x in r.values() if x[3] == 'ADP'}
        for x in r.values():
            if x[3] == 'NOUN':
                k = C.get(dict(p.split('=') for p in x[5].split('|') if '=' in p).get('Case'))
                if k in ('LOC', 'COM'): B.setdefault(k, [0, 0])[0 if x[0] in has else 1] += 1
            h = r.get(x[6]); 
            if not h or h[3] not in ('NOUN', 'PROPN'): continue
            F = dict(p.split('=') for p in h[5].split('|') if '=' in p)
            if x[3] == 'ADP' and (F.get('Case') in C or 'Case' not in F): # 'none': a noun without case (Danish marks only its genitive)
                k = C.get(F.get('Case'), 'none')
                for w in {x[2].lower(), x[1].lower()}: d = A.setdefault(w, {}); d[k] = d.get(k, 0) + 1
            if x[7].startswith('nummod') and h[3] == 'NOUN' and x[2].lower() not in ('1', 'one') and 'NumForm=Digit' not in x[5]: 
                if F.get('Number') in ('Plur', 'Sing'): N[0 if F['Number'] == 'Plur' else 1] += 1
    out[os.path.basename(f)[:-7]] = {'adp': {w: d for w, d in A.items() if sum(d.values()) >= 2}, 'num': N, 'with': B}
print(json.dumps(out, ensure_ascii=False))
