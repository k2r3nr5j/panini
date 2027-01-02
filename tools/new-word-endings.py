"""Of the basic words that replaced an ancestor's word and were not borrowed, how many carry an ending? (docs/MEASURED.md section 28)

IE-CoR (raw/iecor) says which words are new, MorphyNet (raw/morphynet) which have an ending. Run from the project folder:
python3 -I tools/new-word-endings.py
"""
import csv,collections,unicodedata,random
csv.field_size_limit(10**9);nf=lambda x:unicodedata.normalize('NFC',x).lower().strip()
rd=lambda f:list(csv.DictReader(open('raw/iecor/'+f,encoding='utf8')))
L={r['ID']:r for r in rd('languages.csv')};forms=rd('forms.csv')
cog=collections.defaultdict(set)
for r in rd('cognates.csv'):
    cog[r['Form_ID']].add(r['Cognateset_ID'])
loan={r['Cognateset_ID'] for r in rd('loans.csv')}
want={'eng':('Old English','English'),'deu':('Old High German','German'),'swe':('Old Swedish','Swedish'),'cat':('Latin','Catalan'),'fra':('Latin','French'),'ita':('Latin','Italian'),'por':('Latin','Portuguese'),'spa':('Latin','Spanish'),'ces':('Old Church Slavonic','Czech'),'pol':('Old Church Slavonic','Polish'),'rus':('Old Church Slavonic','Russian'),'hbs':('Old Church Slavonic','Serbo-Croat')}
names=[r['Name'] for r in L.values()];print([n for n in names if any(k in n for k in('Engl','German','Swed','Norse','Latin','Slavon','Catal','French','Ital','Portu','Span','Czech','Polish','Russ','Serb'))])
def pick(n):
    c=[i for i,r in L.items() if r['Name']==n] or [i for i,r in L.items() if r['Name'].startswith(n)] or [i for i,r in L.items() if n in r['Name']];return c[0] if c else None
by=collections.defaultdict(lambda:collections.defaultdict(list))
for f in forms: by[f['Language_ID']][f['Parameter_ID']].append(f)
res={}
for l,(a,d) in want.items():
    A,B=pick(a),pick(d);suf=collections.defaultdict(set);pre=set();known=set()
    for line in open(f'raw/morphynet/{l}.tsv',encoding='utf8'):
        p=line.rstrip('\n').split('\t');b,w=nf(p[0]),nf(p[1]);known|={b,w}
        if p[5]=='suffix' and b!=w:suf[w].add((b,p[4]))
    c=collections.Counter();ex=[]
    for m,fs in by[B].items():
        if m not in by[A]:continue
        ac=set().union(*(cog[x['ID']] for x in by[A][m]))
        if not ac:continue
        for f in fs[:1]:
            cs=cog[f['ID']]
            if not cs:continue
            w=nf(f['native_script'] if l in('rus',) and f['native_script'] else f['Value'] or f['Form'])
            k='kept' if cs&ac else 'loan' if cs&loan else 'new';c[k]+=1
            if suf.get(w):
                c[k+'+']+=1
                if k=='new':ex.append(w+'<'+'/'.join(b+'+'+s for b,s in list(suf[w])[:1]))
            if w in known:c[k+'known']+=1
    res[l]=c;print(l,L[A]['Name'],'>',L[B]['Name'],{k:f"{c[k+'+']}/{c[k]}" for k in('kept','new','loan')},'known new',c['newknown'],ex[:9])
def sh(k,ls):
    v=[res[l][k+'+']/res[l][k] for l in ls if res[l][k]];return sum(v)/len(v)
random.seed(1);ls=list(res)
for k in('kept','new'):
    b=sorted(sh(k,random.choices(ls,k=len(ls))) for _ in range(1000));print(k,'with an ending %.0f%% (%.0f-%.0f)'%(100*sh(k,ls),100*b[25],100*b[974]))
