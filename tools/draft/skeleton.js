const P=require('path').join(__dirname,'..','..')+'/';
const E=require(P+'src/engine.js'),D=require(P+'src/data.js'),Ph=require(P+'src/phonology.js'),TC=require(P+'src/tablechange.js');
const load=id=>{let r=null;D.loadLanguage(id,(e,s)=>{r=e?null:s});return r;};
const words=spec=>{const w={};for(const line of spec.text.split('\n')){const m=line.match(/^(.+?)\s*=\s*(.+)$/);if(m)w[m[1].trim()]=m[2].split(/[,;~]/)[0].trim();}return w;};
const seg=(f,keep)=>Ph.parse(f).segs.filter(keep).map(s=>Ph.phonemeKey(Object.assign({},s,{stress:false})));
const lev=(a,b)=>{const m=a.length,n=b.length,d=Array.from({length:m+1},(_,i)=>[i,...Array(n).fill(0)]);for(let j=1;j<=n;j++)d[0][j]=j;for(let i=1;i<=m;i++)for(let j=1;j<=n;j++)d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+(a[i-1]===b[j-1]?0:1));return d[m][n];};
const isC=s=>s.t!=='V';
const dist=(A,B,keep)=>{let t=0,n=0;for(const g in A){if(!B[g]||g.startsWith('~'))continue;const a=seg(A[g],keep),b=seg(B[g],keep);if(!a.length&&!b.length)continue;t+=lev(a,b)/Math.max(a.length,b.length,1);n++;}return t/n;};
const eng=load('eng'),E0=words(eng);
for (const id of ['jpn','fin','deu']) { const w=words(load(id)); console.log(`English vs ${id}: consonants ${dist(E0,w,isC).toFixed(2)}, vowels ${dist(E0,w,s=>!isC(s)).toFixed(2)}`); }
const kinds={};let cev=0,vev=0,rev=0,tot=0;
const out={c:[],v:[]};
for(let s=0;s<5;s++){
  const R=E.simulate({seed:'tr'+s,start:eng,centuries:80,nMode:'exactly',nLanguages:1,lambda:0,mu:0,fixedRates:true,lexRate:0,table:'English'});
  const l=R.lineages[0];
  for(const g of [20,40,80]){const sn=l.snaps.filter(x=>x.gen<=g).at(-1);const w=Object.fromEntries(Object.entries(sn.words).map(([k,v])=>[k,v[0]]));(out.c[g]=out.c[g]||[]).push(dist(E0,w,isC));(out.v[g]=out.v[g]||[]).push(dist(E0,w,s=>!isC(s)));}
  // reversals: a table rule a > b after an earlier rule b > a in the same lineage
  const seen=new Set();
  for(const e of l.events.filter(e=>e.kind==='sound'&&e.notation)){const m=e.notation.match(/^(\S+) > (\S+)/);if(!m)continue;tot++;const [,a,b]=m;if(seen.has(b+'>'+a))rev++;seen.add(a+'>'+b);
    const sa=Ph.parse(a).segs[0]; if(sa&&sa.t==='V')vev++;else cev++;}
}
const m=a=>(a.reduce((x,y)=>x+y,0)/a.length).toFixed(2);
console.log('simulated from English (English table, pull on): consonant / vowel distance at 20, 40, 80 centuries:', [20,40,80].map(g=>`${m(out.c[g])} / ${m(out.v[g])}`).join('   '));
console.log(`sound rules: ${tot}; on vowels ${(100*vev/tot).toFixed(0)}%, consonants ${(100*cev/tot).toFixed(0)}%; reversals of an earlier rule (b > a after a > b): ${(100*rev/tot).toFixed(0)}%`);
