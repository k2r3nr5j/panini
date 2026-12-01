const P=require('path').join(__dirname,'..','..')+'/';
const fs=require('fs');
const E=require(P+'src/engine.js'),D=require(P+'src/data.js'),Ph=require(P+'src/phonology.js');
const load=id=>{let r=null;D.loadLanguage(id,(e,s)=>{r=e?null:s});return r;};
const words=spec=>{const w={};for(const line of spec.text.split('\n')){const m=line.match(/^(.+?)\s*=\s*(.+)$/);if(m)w[m[1].trim()]=m[2].split(/[,;~]/)[0].trim();}return w;};
function csv(file){const text=fs.readFileSync(file,'utf8'),rows=[];let row=[],f='',q=false;for(let i=0;i<text.length;i++){const c=text[i];if(q){if(c==='"'){if(text[i+1]==='"'){f+='"';i++;}else q=false;}else f+=c;}else if(c==='"')q=true;else if(c===','){row.push(f);f='';}else if(c==='\n'||c==='\r'){if(c==='\r'&&text[i+1]==='\n')i++;row.push(f);f='';if(row.length>1||row[0])rows.push(row);row=[];}else f+=c;}if(f||row.length){row.push(f);rows.push(row);}const [h,...rest]=rows;return rest.map(r=>Object.fromEntries(h.map((k,i)=>[k,r[i]||''])));}
const keys=JSON.parse(fs.readFileSync(P+'tools/concept-keys.json','utf8'));
const params=csv(P+'raw/iecor/parameters.csv'), forms=csv(P+'raw/iecor/forms.csv'), cog=csv(P+'raw/iecor/cognates.csv');
const gloss=new Map(params.map(p=>[p.ID,keys[p.Concepticon_ID]]).filter(x=>x[1]));
const setsOf=new Map();for(const c of cog){if(!setsOf.has(c.Form_ID))setsOf.set(c.Form_ID,new Set());setsOf.get(c.Form_ID).add(c.Cognateset_ID);}
const lex=new Map();for(const f of forms){const g=gloss.get(f.Parameter_ID);if(!g)continue;const k=f.Language_ID+'|'+g;if(!lex.has(k))lex.set(k,new Set());for(const s of setsOf.get(f.ID)||[])lex.get(k).add(s);}
const seg=f=>Ph.parse(f).segs.map(s=>Ph.phonemeKey(Object.assign({},s,{stress:false})));
const lev=(a,b)=>{const m=a.length,n=b.length,d=Array.from({length:m+1},(_,i)=>[i,...Array(n).fill(0)]);for(let j=1;j<=n;j++)d[0][j]=j;for(let i=1;i<=m;i++)for(let j=1;j<=n;j++)d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+(a[i-1]===b[j-1]?0:1));return d[m][n];};
const nd=(x,y)=>{const a=seg(x),b=seg(y);return lev(a,b)/Math.max(a.length,b.length,1);};
// [panini ancestor, IE-CoR ancestor id, table, [[panini descendant, IE-CoR id, centuries]]]
const CASES=[
 ['lat',112,'Latin',[['ita',39,20],['spa',68,20],['fra',25,20],['por',56,20],['ron',59,20],['cat',17,20]]],
 ['vsn',105,'Sanskrit',[['hin',35,32],['ben',10,32]]],
 ['sga',127,'Old Irish',[['gle',38,12]]],
 ['chu',100,'Proto-Slavic',[['bul',15,11],['rus',60,11]]],
 ['pal',178,'Proto-Iranian',[['pes',54,15]]],
 ['ang',298,'English',[['eng',22,11]]],
 ['grc',110,'synthetic:Indo-European',[['ell',32,24]]],
];
const RUNS=4;
console.log('retention = share of meanings still continuing the ancestor\'s word; sound = distance on those (cognates only)');
for(const [anc,aid,table,desc] of CASES){
  const A0=load(anc); if(!A0){console.log('no',anc);continue;} const A=words(A0);
  const maxC=Math.max(...desc.map(d=>d[2]));
  const sims=[];for(let s=0;s<RUNS;s++){const R=E.simulate({seed:'dec'+anc+s,start:A0,centuries:maxC,nMode:'exactly',nLanguages:1,lambda:0,mu:0,table});sims.push(R.lineages[0]);}
  for(const [did,dlid,c] of desc){
    const B0=load(did); if(!B0){console.log('  no',did);continue;} const B=words(B0);
    // real: meanings both IE-CoR lists cover; kept = a shared cognate set
    let kept=0,tot=0,sd=0,sn=0;
    const gl=[];
    for(const g of new Set(gloss.values())){const a=lex.get(aid+'|'+g),b=lex.get(dlid+'|'+g);if(!a||!b||!a.size||!b.size||!A[g])continue;gl.push(g);tot++;const k=[...a].some(s=>b.has(s));if(k){kept++;if(B[g]){sd+=nd(A[g],B[g]);sn++;}}}
    // simulated, on the same meanings: inherited share, and sound distance on inherited words
    let sk=0,st=0,ss=0,sc=0;
    for(const l of sims){const sn2=l.snaps.filter(x=>x.gen<=c).at(-1);for(const g of gl){const v=sn2.words[g];if(!v)continue;st++;if(v[1]==='inherited'){sk++;ss+=nd(A[g],v[0]);sc++;}}}
    console.log(`${A0.name.padEnd(26)} → ${B0.name.padEnd(18)} ${String(c).padStart(2)}c, ${String(tot).padStart(3)} meanings   retention real ${(100*kept/tot).toFixed(0)}% sim ${(100*sk/st).toFixed(0)}%   sound on cognates real ${(sd/sn).toFixed(2)} sim ${(ss/sc).toFixed(2)}`);
  }
}
