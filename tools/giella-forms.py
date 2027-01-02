#!/usr/bin/env python3
"""Inflected forms for languages the English Wiktionary barely covers, from the GiellaLT
rule-based morphological models (published; run unchanged through UralicNLP).

    pip install uralicNLP
    node tools/build-paradigms.js --lemmas ID... | python3 tools/giella-forms.py

Reads {id: [[pos, spelling], ...]} and writes raw/giella/<id> in UniMorph's format
(lemma, form, features). Only the rule-based generator is used, never the neural one: that one
guesses. A word the model does not know gets nothing, and a cell in which two words
of one spelling differ is left out.
"""
import collections, contextlib, io, json, os, re, sys, unicodedata
from uralicNLP import uralicApi as U

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'raw', 'giella')
CYRILLIC = re.compile('[\u0400-\u04ff]')
CASE = {'Nom': 'NOM', 'Abs': 'NOM', 'Acc': 'ACC', 'Gen': 'GEN', 'Rel': 'GEN', 'Dat': 'DAT', 'All': 'AT+ALL', 'Ill': 'IN+ALL', 'Ine': 'IN+ESS', 'Loc': 'LOC',
        'Com': 'COM', 'Ins': 'INS', 'Ela': 'IN+ABL', 'Abl': 'ABL'}
NUM = {'Sg': ['SG'], 'Pl': ['PL'], 'SP': ['SG', 'PL']}
DEFN = {'': '', '+Indef': ';INDF', '+Def': ';DEF'}
TENSE = {'Prs': 'PRS', 'Prt': 'PST', 'Prt1': 'PST', 'Pst': 'PST', 'Fut': 'FUT'}

def nouns():
    for n, ns in NUM.items():
        for c, cu in CASE.items():
            for d, du in DEFN.items():
                for tail in (f'+{n}+{c}{d}', f'+{c}+{n}{d}'):
                    yield tail, [f'N;{cu};{x}{du}' for x in ns]

def verbs():
    for t, tu in TENSE.items():
        for n in ('Sg', 'Pl'):
            for p in '123':
                for voice in ('+Ind', '+Act+Ind'):
                    for sc in ('', 'Sc'):
                        yield f'{voice}+{t}+{sc}{n}{p}', [f'V;IND;{tu};{p};{n.upper()}']

TAILS = {'N': list(nouns()), 'V': list(verbs())}

def bases(lang, w, pos):
    """The model's own names for the word: 'пон+v1+N', 'oaidnit+V+TV'."""
    out, w = [], unicodedata.normalize('NFC', unicodedata.normalize('NFD', w).replace('\u0301', '')) if CYRILLIC.search(w) else w  # dictionaries mark stress, the models don't
    for a, _ in U.analyze(w, lang):
        p = a.split('+')
        if pos not in p or any(x.startswith(('Err', 'Der', 'Orth', 'Cmp')) for x in p): continue
        k = p.index(pos)
        if p[0].lower() != w.lower(): continue
        if pos == 'V' and k + 1 < len(p) and p[k + 1] in ('TV', 'IV'): k += 1
        b = '+'.join(p[:k + 1])
        if b not in out: out.append(b)
    return out

def main():
    os.makedirs(OUT, exist_ok=True)
    for lang, words in json.load(sys.stdin).items():
        with contextlib.redirect_stdout(io.StringIO()): U.is_language_installed(lang) or U.download(lang, show_progress=False)
        # which endings the model's tags have at all: tried on the first words it knows
        known = {p: [(w, b) for w in dict.fromkeys(w for q, w in words if q == p) for b in [bases(lang, w, p)] if b] for p in TAILS}
        lines, n = [], collections.Counter()
        for pos, ws in known.items():
            live = [t for t in TAILS[pos] if any(U.generate(b + t[0], lang) for _, bs in ws[:25] for b in bs)]
            for w, bs in ws:
                hit = False
                for tail, feats in live:
                    got = [[f for f, _ in U.generate(b + tail, lang)] for b in bs]
                    got = [g for g in got if g]
                    if not got or len({g[0] for g in got}) > 1: continue
                    hit = True
                    lines += [f'{w}\t{got[0][0]}\t{f}' for f in feats]
                n[pos] += hit
        with open(os.path.join(OUT, lang), 'w') as fh: fh.write('\n'.join(dict.fromkeys(lines)) + '\n')
        print(f"{lang}: forms for {n['N']} of {len({w for p, w in words if p == 'N'})} nouns, {n['V']} of {len({w for p, w in words if p == 'V'})} verbs", flush=True)

main()
