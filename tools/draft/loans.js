const P=require('path').join(__dirname,'..','..')+'/';
const fs=require('fs');
function csv(file){const text=fs.readFileSync(file,'utf8'),rows=[];let row=[],f='',q=false;for(let i=0;i<text.length;i++){const c=text[i];if(q){if(c==='"'){if(text[i+1]==='"'){f+='"';i++;}else q=false;}else f+=c;}else if(c==='"')q=true;else if(c===','){row.push(f);f='';}else if(c==='\n'||c==='\r'){if(c==='\r'&&text[i+1]==='\n')i++;row.push(f);f='';if(row.length>1||row[0])rows.push(row);row=[];}else f+=c;}if(f||row.length){row.push(f);rows.push(row);}const [h,...rest]=rows;return rest.map(r=>Object.fromEntries(h.map((k,i)=>[k,r[i]||''])));}
const forms=csv(P+'raw/iecor/forms.csv'),cog=csv(P+'raw/iecor/cognates.csv'),loans=new Map(csv(P+'raw/iecor/loans.csv').map(l=>[l.Cognateset_ID,l.Source_languoid]));
const setsOf=new Map();for(const c of cog){if(!setsOf.has(c.Form_ID))setsOf.set(c.Form_ID,new Set());setsOf.get(c.Form_ID).add(c.Cognateset_ID);}
const lex=new Map();for(const f of forms){const k=f.Language_ID+'|'+f.Parameter_ID;if(!lex.has(k))lex.set(k,{sets:new Set(),loan:false});const x=lex.get(k);for(const s of setsOf.get(f.ID)||[]){x.sets.add(s);if(loans.has(s))x.loan=true;} if(f.Loan==='true')x.loan=true;}
const params=[...new Set(forms.map(f=>f.Parameter_ID))];
const PAIRS=[['Latin',112,[[39,'Italian'],[68,'Spanish'],[25,'French'],[56,'Portuguese'],[59,'Romanian'],[17,'Catalan']]],['Vedic',105,[[35,'Hindi'],[10,'Bengali']]],['Ancient Greek',110,[[32,'Greek']]],['Old English',298,[[22,'English']]],['Old Church Slavonic',100,[[15,'Bulgarian'],[60,'Russian']]],['Middle Persian',178,[[54,'Persian']]],['Old Irish',127,[[38,'Irish']]]];
const src=new Map();
for(const [an,aid,ds] of PAIRS)for(const [did,dn] of ds){let tot=0,repl=0,loan=0;for(const p of params){const a=lex.get(aid+'|'+p),b=lex.get(did+'|'+p);if(!a||!b||!a.sets.size||!b.sets.size)continue;tot++;if([...a.sets].some(s=>b.sets.has(s)))continue;repl++;if(b.loan){loan++;for(const s of b.sets)if(loans.has(s)){const k=loans.get(s);src.set(k,(src.get(k)||0)+1);}}}
  console.log(`${(an+' → '+dn).padEnd(34)} replaced ${String(repl).padStart(3)} of ${tot} (${(100*repl/tot).toFixed(0)}%), of which borrowed ${loan} (${(100*loan/Math.max(1,repl)).toFixed(0)}% of replacements)`);}
console.log('loan sources:',[...src].sort((a,b)=>b[1]-a[1]).slice(0,10).map(([k,n])=>`${k} ${n}`).join(', '));
