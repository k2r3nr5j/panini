# Keeps the entries of Panini's starting languages from the full English Wiktionary extract (kaikki.org), with genders and inflection tables.
# Reads raw/wikt-infl/raw.jsonl.gz, writes raw/wikt-infl/<wiktionary code>.jsonl: {w,p,t:[head tags],g:[glosses],s:[sense tags],f:[[form,roman,tags]],o:[[base,tags]],i:ipa}
# Usage: python3 -I tools/filter-wiktionary.py [codes]
import json, re, subprocess, sys
from multiprocessing import Pool
src = open('tools/import-more.js', encoding='utf8').read()
codes = set(x for v in re.findall(r"[\w'-]+: '([^']+)'", re.search(r'const CODE = \{(.*?)\};', src, re.S).group(1)) for x in v.split())
ids = subprocess.run(['node', '-e', "console.log(require('./src/data.js').LANGUAGES.map(l => l.id).join(' '))"], capture_output=True, text=True).stdout.split()
codes = (codes | set(ids)) - {'en', 'eng'}  # an id that is itself a Wiktionary code: got, sga
if len(sys.argv) > 1: codes &= set(sys.argv[1:])
PAT = re.compile(rb'"lang_code": "(' + '|'.join(map(re.escape, sorted(codes))).encode() + rb')"')
SKIP = {'table-tags', 'inflection-template'}
def one(lines):
    out = []
    for l in lines:
        d = json.loads(l)
        c = d.get('lang_code')
        if c not in codes or 'word' not in d: continue
        S = d.get('senses', []); real = [s for s in S if s.get('glosses') and not s.get('form_of') and not s.get('alt_of')]
        o = [[x.get('word'), s.get('tags', [])] for s in S for x in s.get('form_of', [])[:1]]
        f = [[x.get('form'), x.get('roman', ''), x.get('tags', [])] for x in d.get('forms', []) if not SKIP & set(x.get('tags', []))]
        r = {'w': d['word'], 'p': d.get('pos'), 't': sorted({t for h in d.get('head_templates', []) for t in [h.get('expansion', '')[:200]]}), 'g': [s['glosses'][-1][:160] for s in real[:4]], 's': [s.get('tags', []) for s in real[:4]], 'f': f, 'i': next((x['ipa'] for x in d.get('sounds', []) if x.get('ipa')), '')}
        if o: r['o'] = o
        out.append((c, json.dumps(r, ensure_ascii=False)))
    return out
def chunks(f, n=1500):
    b = []
    for l in f:
        if PAT.search(l):
            b.append(l)
            if len(b) == n: yield b; b = []
    if b: yield b
if __name__ == '__main__':
    p = subprocess.Popen(['gzip', '-dc', 'raw/wikt-infl/raw.jsonl.gz'], stdout=subprocess.PIPE, bufsize=1 << 22)
    H, N = {}, {}
    with Pool(4) as P:
        for res in P.imap(one, chunks(p.stdout), 1):
            for c, s in res:
                if c not in H: H[c] = open(f'raw/wikt-infl/{c}.jsonl', 'w', encoding='utf8')
                H[c].write(s + '\n'); N[c] = N.get(c, 0) + 1
    print(len(N), 'languages', json.dumps(N)); print('none:', ' '.join(sorted(codes - set(N))))
