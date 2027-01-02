# The cached dictionary extracts (raw/wikt-infl/kept-*.txt, written by tools/build-paradigms.js) were made before "must" and "help" were looked for:
# adds those verbs' entries, so that their forms are known ("skulle", "skal"). Safe to run again. Usage: python3 -I tools/dictionary-verbs.py
import json, mmap, os, re, unicodedata
from concurrent.futures import ProcessPoolExecutor
W = 'raw/wikt-infl/'
def wanted():
    want = {}
    for l in open('raw/wiktionary-en/translations.jsonl', encoding='utf8'):
        for w, rx in (('must', r'be required to'), ('have to', r'^obligation$'), ('help', r'^transitive: provide assistance')):
            if l.startswith('{"w":"%s"' % w):
                for t in json.loads(l)['t']:
                    if re.search(rx, t[1]) and ' ' not in t[2]: want.setdefault(t[0], set()).add(t[2])
    return want
bare = lambda x: unicodedata.normalize('NFC', ''.join(c for c in unicodedata.normalize('NFD', x) if not '\u0300' <= c <= '\u0304'))
def add(job):
    f, code, words = job; found = []
    with open(W + code + '.jsonl', 'rb') as h, mmap.mmap(h.fileno(), 0, access=mmap.ACCESS_READ) as m:
        for w in {x for y in words for x in (y, bare(y))}:
            p = ('"w": "%s"' % w).encode() if b'"w": "' in m[:4000] else ('"w":"%s"' % w).encode(); i = m.find(p)
            while i >= 0:
                a = m.rfind(b'\n', 0, i) + 1; b = m.find(b'\n', i); b = len(m) if b < 0 else b; x = m[a:b].decode('utf8')
                if json.loads(x).get('p') == 'verb': found.append(x)
                i = m.find(p, b)
    have = open(W + f, encoding='utf8').read(); new = [x for x in dict.fromkeys(found) if x not in have]
    if new: open(W + f, 'a', encoding='utf8').write(('' if have.endswith('\n') else '\n') + ''.join(x + '\n' for x in new))
    return f, len(new)
if __name__ == '__main__':
    want, jobs = wanted(), []
    for f in sorted(os.listdir(W)):
        if not f.startswith('kept-') or not f.endswith('.txt'): continue
        n = f[5:-4]; c = next((n[i + 1:] for i in range(len(n)) if n[i] == '-' and os.path.exists(W + n[i + 1:] + '.jsonl')), None)
        if c in want: jobs.append((f, c, want[c]))
    with ProcessPoolExecutor(4) as P: r = [x for x in P.map(add, jobs) if x[1]]
    print(len(jobs), 'extracts looked at;', ', '.join('%s %d' % x for x in r))
