const P=require('path').join(__dirname,'..','..')+'/';
const E=require(P+'src/engine.js'),D=require(P+'src/data.js'),Ph=require(P+'src/phonology.js');
const load=id=>{let r=null;D.loadLanguage(id,(e,s)=>{r=e?null:s});return r;};
const ave=load('ave');
const start=Object.assign({},ave,{text:ave.text+'\nAhura Mazda = ahuramazdaː'});
const key=f=>Ph.parse(f).segs.map(s=>Ph.phonemeKey(Object.assign({},s,{stress:false})));
const lev=(a,b)=>{const m=a.length,n=b.length,d=Array.from({length:m+1},(_,i)=>[i,...Array(n).fill(0)]);for(let j=1;j<=n;j++)d[0][j]=j;for(let i=1;i<=m;i++)for(let j=1;j<=n;j++)d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+(a[i-1]===b[j-1]?0:1));return d[m][n];};
const MP=key('ohrmazd'), NP=key('hormoz');
const N=+(process.env.N||400), table=process.env.T||'Proto-Iranian';
const res={mpExact:0,npExact:0,mpD:[],npD:[],mid:new Map(),end:new Map(),feat:{finalVowelLost:0,initialO:0,hFirst:0,finalDLost:0,lenMid:0}};
for(let s=0;s<N;s++){
  const R=E.simulate({seed:'mz'+s,start,centuries:25,nMode:'exactly',nLanguages:1,lambda:0,mu:0,lexRate:0,table});
  const l=R.lineages[0];
  const at=g=>{const sn=l.snaps.filter(x=>x.gen<=g).at(-1);return sn.words['Ahura Mazda'][0];};
  const m=at(8), e=at(25), km=key(m), ke=key(e);
  if(lev(km,MP)===0)res.mpExact++; if(lev(ke,NP)===0)res.npExact++;
  res.mpD.push(lev(km,MP)/Math.max(km.length,MP.length)); res.npD.push(lev(ke,NP)/Math.max(ke.length,NP.length));
  res.mid.set(m,(res.mid.get(m)||0)+1); res.end.set(e,(res.end.get(e)||0)+1);
  if(!/aː?$/.test(Ph.render(Ph.parse(m).segs,{noStress:true})))res.feat.finalVowelLost++;
  if(/^o/.test(Ph.render(Ph.parse(m).segs,{noStress:true})))res.feat.initialO++;
  if(/^h/.test(Ph.render(Ph.parse(e).segs,{noStress:true})))res.feat.hFirst++;
}
const med=a=>a.slice().sort((x,y)=>x-y)[Math.floor(a.length/2)];
console.log(`${N} runs, table ${table}. Middle Persian (8 centuries): exact ohrmazd ${res.mpExact}; median distance ${med(res.mpD).toFixed(2)}; final vowel lost ${(100*res.feat.finalVowelLost/N).toFixed(0)}%, starts with o ${(100*res.feat.initialO/N).toFixed(0)}%`);
console.log(`Modern Persian (25 centuries): exact hormoz ${res.npExact}; median distance ${med(res.npD).toFixed(2)}; starts with h ${(100*res.feat.hFirst/N).toFixed(0)}%`);
console.log('commonest at 8 centuries:', [...res.mid].sort((a,b)=>b[1]-a[1]).slice(0,8).map(([w,n])=>`${w} ${n}`).join(', '));
console.log('commonest at 25 centuries:', [...res.end].sort((a,b)=>b[1]-a[1]).slice(0,8).map(([w,n])=>`${w} ${n}`).join(', '));
const closest=[...res.end.keys()].map(w=>[w,lev(key(w),NP)]).sort((a,b)=>a[1]-b[1]).slice(0,5);
console.log('closest to hormoz:', closest.map(([w,d])=>`${w} (${d} edits)`).join(', '));
