# How real sentences are put together, per language, counted in Universal Dependencies treebanks (raw/udclause, else raw/udneg). docs/MEASURED.md section 25.
# Treebanks whose licence forbids commercial use are counted too, but marked "nc": tools/clause-data.js uses them for checking only. Bulgarian (BTB) and Estonian (EDT) are CC BY-NC-SA too, and kept on purpose: docs/ATTRIBUTION.md section 2.5c.
# Plain verbs and verbs with a helper ("eats", "will eat") are counted apart: Danish puts "not" after the first and before the second.
# Usage: python3 -I tools/clause-order.py > raw/udneg/clauses.json
#  { language: { plain/helped: { order of S, V, O (and X, the helper): n }, sub: the same inside relative clauses,
#    neg: { plain/helped: { order of V, N (and X, O): n } }, negword: { word: n }, support: { helper used only with "not": [with not, without] },
#    adj, num, gen, adp: [before the noun, after]; cop: "to be"; poss: "my" [before the noun, after]; ofside: the word that joins a noun to its owner [before the owner, after]; ask: [verb before subject in yes/no questions, after]; aux: helping verbs; defobj, pronobj: [before "not", after];
#    words: { grammatical word: n } } }
import glob, json, os
NEG = {'swe': ('inte',), 'dan': ('ikke',), 'nor': ('ikke',), 'isl': ('ekki',), 'nld': ('niet',), 'fra': ('pas',), 'deu': ('nicht',), 'eng': ('not', "n't")}
NC = {'arb', 'ell', 'eus', 'heb', 'hun', 'ita', 'tam', 'tur', 'ukr', 'xcl', 'got', 'grc', 'chu', 'lat', 'hin'}
files = {os.path.basename(f)[:-7]: f for d in ('udneg', 'udclause') for f in glob.glob('raw/%s/*.conllu' % d)}
out = {}
def inc(d, k, n=1): d[k] = d.get(k, 0) + n
for f in sorted(files.values()):
    lang = os.path.basename(f)[:-7]; R = {'plain': {}, 'helped': {}, 'sub': {}, 'neg': {'plain': {}, 'helped': {}, 'sub': {}}, 'defobj': [0, 0], 'pronobj': [0, 0], 'words': {}, 'aux': {}, 'ask': [0, 0], 'cop': {}, 'poss': [0, 0], 'ofside': [0, 0], 'negword': {}, 'support': {}, 'adj': [0, 0], 'num': [0, 0], 'gen': [0, 0], 'adp': [0, 0]}
    for s in open(f, encoding='utf8').read().split('\n\n'):
        r = [l.split('\t') for l in s.split('\n') if l and l[0] != '#']; r = [x for x in r if x[0].isdigit()]; by = {x[0]: x for x in r}
        # yes/no questions: [the verb or its helper before the subject, after it]
        if r and any(x[1] == '?' for x in r[-2:]) and not any('PronType=Int' in x[5] for x in r):
            for x in r:
                if x[7] == 'root' and x[3] in ('VERB', 'AUX', 'ADJ', 'NOUN'):
                    sj = [y for y in r if y[6] == x[0] and y[7] == 'nsubj']; vb = [int(y[0]) for y in r if y[6] == x[0] and y[7].split(':')[0] in ('aux', 'cop')] + ([int(x[0])] if x[3] in ('VERB', 'AUX') else [])
                    if sj and vb: R['ask'][int(min(vb) > int(sj[0][0]))] += 1
        if any(x[1] in ('?', ';', '؟', '՞') for x in r[-2:]): continue
        kids = {}
        for x in r: kids.setdefault(x[6], []).append(x)
        for x in r:
            if x[3] in ('PART', 'ADV', 'AUX', 'ADP', 'DET', 'PRON', 'SCONJ', 'CCONJ', 'VERB'):
                for w in {x[1].lower(), x[2].lower()}: inc(R['words'], w)
            if x[3] == 'AUX' or x[7].startswith('aux'):
                for w in {x[1].lower(), x[2].lower()}: inc(R['aux'], w)
            rel, h = x[7].split(':')[0], by.get(x[6])
            if rel == 'cop': inc(R['cop'], x[2].lower())
            if h and h[3] == 'NOUN' and ('Poss=Yes' in x[5] or lang == 'rus' and x[2].lower() in ('мой', 'твой', 'наш', 'ваш', 'свой') or x[3] == 'PRON' and 'PronType=Prs' in x[5] and 'Case=Gen' in x[5] and rel in ('nmod', 'det')): R['poss'][int(int(x[0]) > int(h[0]))] += 1
            if rel == 'case' and h and h[3] in ('NOUN', 'PROPN') and h[7].split(':')[0] == 'nmod': R['ofside'][int(int(x[0]) > int(h[0]))] += 1
            if h and h[3] == 'NOUN':
                k = {'amod': 'adj', 'nummod': 'num'}.get(rel) or ('adp' if rel == 'case' and x[3] == 'ADP' else None) or ('gen' if rel == 'nmod' and x[3] in ('NOUN', 'PROPN') and ('Case=Gen' in x[5] or x[7] == 'nmod:poss' or any(c[3] == 'ADP' and c[2] in ('de', 'di', 'of', 'van', 'von', 'av', 'af') for c in kids.get(x[0], []))) else None)
                if k and not (k == 'adj' and x[3] != 'ADJ'): R[k][int(int(x[0]) > int(h[0]))] += 1
            if x[3] != 'VERB' or 'VerbForm=Part' in x[5] and not any(c[7].split(':')[0] == 'aux' for c in kids.get(x[0], [])): continue
            c = kids.get(x[0], []); dep = lambda *n: [y for y in c if y[7].split(':')[0] in n]
            aux = [y for y in dep('aux') if 'pass' not in y[7]]; sj = [y for y in dep('nsubj') if 'pass' not in y[7] and 'PronType=Rel' not in y[5]]; ob = [y for y in dep('obj') if y[3] in ('NOUN', 'PROPN')]
            neg = [y for y in dep('advmod', 'aux') if ('Polarity=Neg' in y[5] or y[2].lower() in NEG.get(lang, ()) or y[1].lower() in NEG.get(lang, ())) and y[3] in ('PART', 'ADV', 'AUX') and (lang not in NEG or y[2].lower() in NEG[lang] or y[1].lower() in NEG[lang])]
            mood = 'Mood=Imp' in x[5]; main = rel == 'root' and not mood; pos = lambda y: int(y[0]); aux = [y for y in aux if y not in neg]
            order = lambda *p: ''.join(l for _, l in sorted(p))
            if len(aux) > 1 or mood: continue
            if sj and ob:
                p = [(pos(sj[0]), 'S'), (pos(x), 'V'), (pos(ob[0]), 'O')] + [(pos(y), 'X') for y in aux]
                first = not any(pos(y) < min(pos(sj[0]), pos(x), *(pos(a) for a in aux)) and y[3] != 'PUNCT' and y[7].split(':')[0] not in ('cc', 'mark', 'discourse') for y in c) # nothing else stands first: "yesterday ate I" doesn't count
                if main and first: inc(R['helped' if aux else 'plain'], order(*p))
                elif rel in ('ccomp', 'advcl', 'acl') and not aux: inc(R['sub'], order(*p))
            # where a definite object, or one that is a pronoun, stands beside "not": [before it, after it]
            if len(neg) == 1:
                for y in [y for y in dep('obj') if 'PronType=Rel' not in y[5] and 'PronType=Int' not in y[5] and not (rel == 'root' and pos(y) < min([pos(z) for z in sj + aux + [x]]))][:1]:
                    K = kids.get(y[0], []); definite = 'Definite=Def' in y[5] or y[3] == 'PROPN' or any('Definite=Def' in z[5] or 'Poss=Yes' in z[5] or 'PronType=Dem' in z[5] for z in K)
                    if (y[3] == 'PRON' and 'PronType=Prs' in y[5]) or (definite and y[3] != 'PRON'): R['pronobj' if y[3] == 'PRON' else 'defobj'][int(pos(y) > pos(neg[0]))] += 1
            fin = not aux and 'VerbForm=Inf' not in x[5]
            if len(neg) == 1 and rel == 'root' and (aux or fin):
                p = [(pos(x), 'V'), (pos(neg[0]), 'N')] + [(pos(y), 'X') for y in aux] + [(pos(y), 'O') for y in ob[:1]]
                inc(R['neg']['helped' if aux else 'plain'], order(*p)); inc(R['negword'], neg[0][1].lower())
            if len(neg) == 1 and rel in ('ccomp', 'advcl', 'acl') and fin: inc(R['neg']['sub'], order((pos(x), 'V'), (pos(neg[0]), 'N')))
            if rel == 'root' and aux:
                q = R['support'].setdefault(aux[0][2].lower(), [0, 0]); q[0 if neg else 1] += 1
    top = lambda d, n=6: dict(sorted(d.items(), key=lambda z: -z[1])[:n])
    for k in ('plain', 'helped', 'sub', 'negword'): R[k] = top(R[k])
    R['neg'] = {k: top(v) for k, v in R['neg'].items()}; R['support'] = {k: v for k, v in R['support'].items() if v[0] >= 5}
    R['cop'] = max(R['cop'], key=R['cop'].get) if sum(R['cop'].values()) >= 10 else None
    R['words'] = {k: v for k, v in R['words'].items() if v >= 3}
    if lang in NC and 'udneg' in f: R['nc'] = 1
    out[lang] = R
print(json.dumps(out, ensure_ascii=False))
