# How native each WOLD meaning is in forager languages, for the "paleo" word list (tools/import-eras.js).
# Meanings any forager society would have a word for. Evidence: (a) native (not borrowed) words in the forager languages of WOLD, (b) the Hunter-Gatherer
# Database lists inside CLICS 4, (c) Swadesh and Leipzig-Jakarta lists, (d) WOLD borrowing and age scores.
import csv,collections,json,sys
F=['Gurindji','Ket','Oroqen','Wichi','Hup','CeqWong']
W=list(csv.DictReader(open('raw/wold/parameters.csv')))
L={r['ID']:r for r in csv.DictReader(open('raw/wold/languages.csv'))}
fl=[i for i in L if any(i.lower().replace(' ','').startswith(f.lower()) or L[i]['Name'].lower().replace(' ','').replace('í','i').startswith(f.lower()) for f in F)]
if len(sys.argv)>1: print('forager languages',[L[i]['Name'] for i in fl])
best=collections.defaultdict(dict)
for r in csv.DictReader(open('raw/wold/forms.csv')):
  if r['Language_ID'] in fl:
    s=float(r['Borrowed_score'] or 1) if r['Form'] else 1
    best[r['Parameter_ID']][r['Language_ID']]=min(s,best[r['Parameter_ID']].get(r['Language_ID'],9))
CL={l['ID']:l for l in csv.DictReader(open('raw/clics/languages.csv'))}
CP={p['ID']:p['Concepticon_ID'] for p in csv.DictReader(open('raw/clics/parameters.csv'))}
hg=collections.defaultdict(set);al=collections.defaultdict(set)
for r in csv.DictReader(open('raw/clics/forms.csv')):
  c=CP.get(r['Parameter_ID']);l=CL[r['Language_ID']];al[c].add(l['Glottocode'])
  if l['Contribution_ID']=='huntergatherer':hg[c].add(l['Glottocode'])
basic=set()
for f in['Tadmor-2009-100','Swadesh-1955-100','Swadesh-1952-200']:
  basic|={r['CONCEPTICON_ID'] for r in csv.DictReader(open(f'raw/conceptlists/{f}.tsv'),delimiter='\t')}
out=[]
for p in W:
  c=p['Concepticon_ID'];b=best[p['ID']];nat=sum(v<=.25 for v in b.values())
  out.append(dict(c=c,name=p['Concepticon_Gloss'] or p['Name'],field=p['Semantic_field'],cat=p['Semantic_category'],bor=float(p['Borrowed_score'] or 1),age=float(p['Age_score'] or 0),nat=nat,hg=len(hg[c]) if c else 0,al=len(al[c]) if c else 0,basic=c in basic and c!=''))
json.dump(out,open('raw/wold/paleo-scores.json','w'))
if len(sys.argv)>1:
  n=len(fl);print(len(out),collections.Counter(o['nat'] for o in out))
  for t in range(n,-1,-1):
    print(t,'native in',t,'of',n,':','; '.join(o['name'].lower() for o in out if o['nat']==t and (t<2 or 1))[:2500] if t>=n-1 else '')
  by=collections.defaultdict(list)
  for o in out:by[o['field']].append(o)
  for f,v in sorted(by.items(),key=lambda t:-sum(o['nat'] for o in t[1])/len(t[1])):print(f'{f:34} {len(v):3} native share {sum(o["nat"] for o in v)/len(v)/n:.0%}  borrowed {sum(o["bor"] for o in v)/len(v):.2f}')
