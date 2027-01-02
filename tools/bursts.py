# Do splits bring bursts of word replacement? Step 1 of 2: the trees (step 2: tools/bursts.R; docs/MEASURED.md section 29).
# Takes trees from the published posterior samples in raw/phlorest that give a rate for every branch, and writes each one twice in
# raw/bursts/<family>.nwk: with branches in centuries, and with branches in amounts of change (rate x time).
# Usage: python3 tools/bursts.py [trees per family, default 60]
import gzip, os, re, sys
N = int(sys.argv[1]) if len(sys.argv) > 1 else 60
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'raw')
# family: file, centuries per unit of time
FILES = {
    'Indo-European (Bouckaert)': ('bouckaert_et_al2012/raw/IE2011_RelaxedCovarion_AllSingletonsGeo_Combined.trees.gz', .01),
    'Indo-European (Chang)': ('chang_et_al2015/raw/ieo.trees.gz', .01),
    'Pama-Nyungan': ('bouckaert_et_al2018/raw/pny10.fixed.cov.ucln.bdsky.ba-sp.trees.gz', .01),
    'Uto-Aztecan': ('greenhill_et_al2023/raw/ua-covarion-relaxed.trees.gz', .01),
    'Sino-Tibetan (Zhang)': ('zhang_et_al2019/raw/Sino-Tibetan Posterior tree distribution.trees.gz', .01),
    'Sino-Tibetan (Sagart)': ('sagart_et_al2019/raw/sinotibetan-march-beast-covarion-relaxed-fbd.trees.gz', 10),
    'Dravidian': ('kolipakam_et_al2018/raw/drav_cov_est_ucln_yule_no_burnin.trees.gz', .01),
    'Semitic': ('kitchen_et_al2009/raw/Semitic.Greenhill.trees.gz', .01),
    'Uralic': ('honkola_et_al2013/raw/Ura100_beast_full.trees.gz', 1),
    'Japonic': ('lee_and_hasegawa2011/raw/Japonic_COV_UCLD.trees.gz', .01),
    'Chapacuran': ('birchall_et_al2016/raw/relaxed-binary-simple.time.trees.gz', .01),
}
NUM = r'([0-9.]+(?:[eE][-+]?[0-9]+)?)'
BRANCH = re.compile(r'\[&([^\]]*)\]:' + NUM + r'|:\[&([^\]]*)\]' + NUM)
def both(line, unit):
    nwk = line[line.index('('):line.rindex(';') + 1]
    def part(m, change):
        note, t = (m[1], m[2]) if m[2] else (m[3], m[4]); r = re.search(r'(?:^|,)rate=' + NUM, note)
        return ':%.8g' % (float(t) * (float(r[1]) / 1 if change else unit))
    out = [re.sub(r'\[[^\]]*\]', '', BRANCH.sub(lambda m: part(m, c), nwk)) for c in (False, True)]
    return out
for name, (file, unit) in FILES.items():
    path = os.path.join(ROOT, 'phlorest', file); trees = []
    with gzip.open(path, 'rt', errors='replace') as h: n = sum(l.lstrip()[:5].lower() == 'tree ' for l in h)
    want = {n // 2 + i * (n - n // 2) // N for i in range(N)} # the second half, past any burn-in, evenly spaced
    with gzip.open(path, 'rt', errors='replace') as h:
        i = 0
        for l in h:
            if l.lstrip()[:5].lower() != 'tree ': continue
            if i in want: trees.append(both(l, unit))
            i += 1
    with open(os.path.join(ROOT, 'bursts', name + '.nwk'), 'w') as o: o.write('\n'.join(x for t in trees for x in t) + '\n')
    print(f'{name}: {len(trees)} of {n} trees')
