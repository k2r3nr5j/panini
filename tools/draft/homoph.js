const P=require('path').join(__dirname,'..','..')+'/';
const E=require(P+'src/engine.js'),D=require(P+'src/data.js'),Ph=require(P+'src/phonology.js');
const load=id=>{let r=null;D.loadLanguage(id,(e,s)=>{r=e?null:s});return r;};
const CORE=new Set(Object.keys(D.BASE_MEANINGS));
const key=f=>Ph.render(Ph.parse(f).segs,{noStress:true});
function hom(words,onlyCore){ const ws=Object.entries(words).filter(([g])=>!g.startsWith('~')&&(!onlyCore||CORE.has(g))); const c=new Map(); for(const [,f] of ws){const k=key(f);c.set(k,(c.get(k)||0)+1);} return ws.filter(([,f])=>c.get(key(f))>1).length/ws.length; }
const pct=x=>(100*x).toFixed(1)+'%';
// real languages: their own word lists
const real=[];for(const L of D.LANGUAGES){ if(L.extinct) continue; try{ const spec=load(L.id); if(!spec) continue; const w={}; for(const line of spec.text.split('\n')){const m=line.match(/^(.+?)\s*=\s*(.+)$/); if(m) w[m[1].trim()]=m[2].split(/[,;~]/)[0].trim();} real.push([hom(w,true),hom(w,false)]);}catch(e){} }
const med=a=>{a=a.slice().sort((x,y)=>x-y);return a[Math.floor(a.length/2)]}, q=(a,p)=>{a=a.slice().sort((x,y)=>x-y);return a[Math.floor(p*(a.length-1))]};
console.log(`real languages (${real.length}): core median ${pct(med(real.map(r=>r[0])))} (95th pct ${pct(q(real.map(r=>r[0]),0.95))}), full list median ${pct(med(real.map(r=>r[1])))} (95th ${pct(q(real.map(r=>r[1]),0.95))})`);
for (const [name,id,table] of (process.env.CASES?JSON.parse(process.env.CASES):[])) {
  const start = id==='rnd'?{random:true}:load(id);
  const rs=[]; for(let s=0;s<3;s++){ const R=E.simulate({seed:'h'+s,start,table,centuries:+(process.env.C||30),nLanguages:+(process.env.N||5)}); for(const l of R.lineages.filter(l=>l.endType==='alive')){ const w=Object.fromEntries(Object.entries(l.snaps.at(-1).words).map(([g,v])=>[g,v[0]])); rs.push([hom(w,true),hom(w,false)]);} }
  console.log(`${name}, ${process.env.C||30} centuries (${rs.length} languages): core ${pct(med(rs.map(r=>r[0])))}, full list ${pct(med(rs.map(r=>r[1])))}`);
}
