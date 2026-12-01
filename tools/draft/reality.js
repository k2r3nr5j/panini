const P=require('path').join(__dirname,'..','..')+'/';
const E=require(P+'src/engine.js'),D=require(P+'src/data.js'),Ph=require(P+'src/phonology.js');
const load=id=>{let r=null;D.loadLanguage(id,(e,s)=>{r=e?null:s});return r;};
const words=spec=>{const w={};for(const line of spec.text.split('\n')){const m=line.match(/^(.+?)\s*=\s*(.+)$/);if(m)w[m[1].trim()]=m[2].split(/[,;~]/)[0].trim();}return w;};
const seg=(f,keep)=>Ph.parse(f).segs.filter(keep).map(s=>Ph.phonemeKey(Object.assign({},s,{stress:false})));
const lev=(a,b)=>{const m=a.length,n=b.length,d=Array.from({length:m+1},(_,i)=>[i,...Array(n).fill(0)]);for(let j=1;j<=n;j++)d[0][j]=j;for(let i=1;i<=m;i++)for(let j=1;j<=n;j++)d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+(a[i-1]===b[j-1]?0:1));return d[m][n];};
const ALL=()=>true,C=s=>s.t!=='V',V=s=>s.t==='V';
function dist(A,B,keep,glosses){let t=0,n=0;for(const g of glosses){if(!A[g]||!B[g])continue;const a=seg(A[g],keep),b=seg(B[g],keep);if(!a.length&&!b.length)continue;t+=lev(a,b)/Math.max(a.length,b.length,1);n++;}return n?t/n:NaN;}
const CASES=[
 ['pie','synthetic:Indo-European',[['hit',31],['vsn',33],['grc',40],['lat',45],['got',49],['xcl',50],['sga',53],['ang',54],['chu',55],['eng',65],['rus',65],['hin',65],['pes',65]]],
 ['vsn','Sanskrit',[['hin',32],['ben',32]]],
 ['och','synthetic',[['cmn',26]]],
 ['lat','Latin',[['ita',20],['spa',20],['fra',20],['por',20],['ron',20],['cat',20]]],
 ['pal','Proto-Iranian',[['pes',15]]],
 ['sga','Old Irish',[['gle',12]]],
 ['chu','Proto-Slavic',[['bul',11]]],
];
const RUNS=+(process.env.RUNS||4);
for(const [anc,table,desc] of CASES){
  const A0=load(anc); const A=words(A0);
  const maxC=Math.max(...desc.map(d=>d[1]));
  const sims=[]; for(let s=0;s<RUNS;s++){ const R=E.simulate({seed:'real'+anc+s,start:A0,centuries:maxC,nMode:'exactly',nLanguages:1,lambda:0,mu:0,table}); sims.push(R.lineages[0]); }
  console.log(`\n${A0.name} (table ${table}), ${RUNS} runs; distance from the ancestor on shared meanings: all sounds / consonants / vowels`);
  for(const [id,c] of desc){
    const Bspec=load(id); if(!Bspec){console.log('  missing',id);continue;} const B=words(Bspec);
    const gl=Object.keys(A).filter(g=>B[g]&&!g.startsWith('~'));
    const real=[ALL,C,V].map(k=>dist(A,B,k,gl));
    const sim=[ALL,C,V].map(k=>{const v=sims.map(l=>{const sn=l.snaps.filter(x=>x.gen<=c).at(-1);const S=Object.fromEntries(Object.entries(sn.words).map(([g,v])=>[g,v[0]]));return dist(A,S,k,gl);});return v.reduce((a,b)=>a+b,0)/v.length;});
    console.log(`  → ${Bspec.name.padEnd(28)} ${String(c).padStart(2)} centuries, ${String(gl.length).padStart(3)} meanings   real ${real.map(x=>x.toFixed(2)).join(' / ')}   simulated ${sim.map(x=>x.toFixed(2)).join(' / ')}   sim÷real ${(sim[0]/real[0]).toFixed(2)}`);
  }
}
