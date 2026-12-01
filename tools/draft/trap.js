const P=require('path').join(__dirname,'..','..')+'/';
const E=require(P+'src/engine.js'),D=require(P+'src/data.js'),Ph=require(P+'src/phonology.js'),TC=require(P+'src/tablechange.js');
const load=id=>{let r=null;D.loadLanguage(id,(e,s)=>{r=e?null:s});return r;};
const words=spec=>{const w={};for(const line of spec.text.split('\n')){const m=line.match(/^(.+?)\s*=\s*(.+)$/);if(m)w[m[1].trim()]=m[2].split(/[,;~]/)[0].trim();}return w;};
const key=f=>Ph.parse(f).segs.map(s=>Ph.phonemeKey(Object.assign({},s,{stress:false})));
const lev=(a,b)=>{const m=a.length,n=b.length,d=Array.from({length:m+1},(_,i)=>[i,...Array(n).fill(0)]);for(let j=1;j<=n;j++)d[0][j]=j;for(let i=1;i<=m;i++)for(let j=1;j<=n;j++)d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+(a[i-1]===b[j-1]?0:1));return d[m][n];};
const dist=(A,B)=>{let t=0,n=0;for(const g in A){if(!B[g]||g.startsWith('~'))continue;const a=key(A[g]),b=key(B[g]);if(!a.length||!b.length)continue;t+=lev(a,b)/Math.max(a.length,b.length);n++;}return t/n;};
const eng=load('eng'), E0=words(eng);
if (process.env.PART==='ceiling') {
  const out=[];for(const id of ['jpn','fin','tur','kat','eus','ben','rus','fra','deu','hin','kor','arb'].filter(i=>D.LANGUAGES.find(l=>l.id===i))){const s=load(id);if(s)out.push(id+' '+dist(E0,words(s)).toFixed(2));}
  console.log('English vs other languages, same meanings:',out.join(', '));
  process.exit(0);
}
// mean hazard per sound occurrence of a lexicon under a family table
function meanHazard(ws,fam){const L={entries:new Map(Object.entries(ws).filter(([g])=>!g.startsWith('~')).map(([g,f])=>[g,{form:Ph.parse(f).segs}]))};const opp=TC.opportunities(L);let s=0,n=0;for(const [k,c] of opp){const [a,ctx]=k.split('|');const cell=TC.cell(fam,a,ctx);if(!cell)continue;s+=c*cell.h;n+=c;}return s/n;}
const fam=process.env.T||'English', pull=+(process.env.PULL??4);
const rows=[];
for(let s=0;s<5;s++){
  const R=E.simulate({seed:'tr'+s,start:eng,centuries:80,nMode:'exactly',nLanguages:1,lambda:0,mu:0,fixedRates:true,lexRate:0,table:fam,statePull:pull});
  const l=R.lineages[0], snaps=l.snaps;
  const byGen=new Map(snaps.map(x=>[x.gen,Object.fromEntries(Object.entries(x.words).map(([g,v])=>[g,v[0]]))]));
  const r=[];
  for(const g of [0,10,20,30,40,50,60,70,80]){const w=byGen.get(g)||byGen.get(Math.max(...[...byGen.keys()].filter(k=>k<=g)));const prev=byGen.get(Math.max(0,g-10))||w;
    let ch=0,n=0;for(const k in w){if(k.startsWith('~')||!prev[k])continue;n++;if(w[k]!==prev[k])ch++;}
    r.push({g,haz:meanHazard(w,fam),changed:g?ch/n:null,dist:dist(E0,w)});}
  rows.push(r);
}
const avg=(i,k)=>rows.reduce((a,r)=>a+(r[i][k]||0),0)/rows.length;
console.log(`table ${fam}, pull β=${pull}, fixed clock, no word replacement, 5 runs`);
console.log('century  mean hazard per sound  words changed in the decade  distance from English');
for(let i=0;i<rows[0].length;i++)console.log(`  ${String(rows[0][i].g).padStart(3)}        ${avg(i,'haz').toFixed(3)}                ${i?(100*avg(i,'changed')).toFixed(0)+'%':'  —'}                       ${avg(i,'dist').toFixed(2)}`);
