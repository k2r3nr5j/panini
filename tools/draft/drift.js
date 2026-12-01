const P=require('path').join(__dirname,'..','..')+'/';
const E=require(P+'src/engine.js'),D=require(P+'src/data.js'),Ph=require(P+'src/phonology.js');
const load=id=>{let r=null;D.loadLanguage(id,(e,s)=>{r=e?null:s});return r;};
const eng=load('eng');
const lev=(a,b)=>{const m=a.length,n=b.length,d=Array.from({length:m+1},(_,i)=>[i,...Array(n).fill(0)]);for(let j=1;j<=n;j++)d[0][j]=j;for(let i=1;i<=m;i++)for(let j=1;j<=n;j++)d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+(a[i-1]===b[j-1]?0:1));return d[m][n];};
const segs=f=>Ph.parse(f).segs.map(s=>Ph.phonemeKey(Object.assign({},s,{stress:false})));
const cases=JSON.parse(process.env.CASES);
for (const [name,cfg] of cases) {
  const out=[];
  for (let s=0;s<3;s++){
    const R=E.simulate(Object.assign({seed:'d'+s,start:eng,centuries:80,nMode:'exactly',nLanguages:1,lambda:0,mu:0,fixedRates:true},cfg));
    const l=R.lineages[0];
    const root=Object.fromEntries(Object.entries(R.lineages[0].snaps[0].words).map(([g,v])=>[g,v[0]]));
    const row=[];
    for (const sn of l.snaps.filter(x=>[10,20,40,80].includes(x.gen))) {
      let tot=0,n=0; for (const [g,v] of Object.entries(sn.words)) { if (v[1]!=='inherited'||!root[g]||g.startsWith('~')) continue; const a=segs(root[g]),b=segs(v[0]); tot+=lev(a,b)/Math.max(a.length,b.length); n++; }
      row.push((tot/n).toFixed(2));
    }
    const ev=l.events.filter(e=>e.kind==='sound'); const early=ev.filter(e=>e.gen<=20).length/20, late=ev.filter(e=>e.gen>60).length/20;
    out.push(row.join('/')+`  changes/century early ${early.toFixed(1)} late ${late.toFixed(1)}`);
  }
  console.log(name.padEnd(34), out.join(' | '));
}
