const P=require('path').join(__dirname,'..','..')+'/';
const fs=require('fs');
function csv(file){const text=fs.readFileSync(file,'utf8'),rows=[];let row=[],f='',q=false;for(let i=0;i<text.length;i++){const c=text[i];if(q){if(c==='"'){if(text[i+1]==='"'){f+='"';i++;}else q=false;}else f+=c;}else if(c==='"')q=true;else if(c===','){row.push(f);f='';}else if(c==='\n'||c==='\r'){if(c==='\r'&&text[i+1]==='\n')i++;row.push(f);f='';if(row.length>1||row[0])rows.push(row);row=[];}else f+=c;}if(f||row.length){row.push(f);rows.push(row);}const [h,...rest]=rows;return rest.map(r=>Object.fromEntries(h.map((k,i)=>[k,r[i]||''])));}
const forms=csv(P+'raw/iecor/forms.csv'),cog=csv(P+'raw/iecor/cognates.csv'),loans=new Map(csv(P+'raw/iecor/loans.csv').map(l=>[l.Cognateset_ID,l]));
const CS=new Map(csv(P+'raw/iecor/cognatesets.csv').map(c=>[c.ID,c]));
const params=new Map(csv(P+'raw/iecor/parameters.csv').map(p=>[p.ID,p.Name]));
const ety=s=>{const c=CS.get(s);if(!c)return 'set'+s;return c.supersetid?'super'+c.supersetid:c.Root_Form?(c.Root_Language+'|'+c.Root_Form.toLowerCase().normalize('NFD').replace(/[̀-ͯ*\-\s]/g,'')):'set'+s;};
const setsOf=new Map();for(const c of cog){if(!setsOf.has(c.Form_ID))setsOf.set(c.Form_ID,new Set());setsOf.get(c.Form_ID).add(c.Cognateset_ID);}
const lex=new Map();for(const f of forms){const k=f.Language_ID+'|'+f.Parameter_ID;if(!lex.has(k))lex.set(k,{sets:new Set(),loan:f.Loan==='true',forms:[]});const x=lex.get(k);x.forms.push(f.Value);for(const s of setsOf.get(f.ID)||[]){x.sets.add(s);if(loans.has(s))x.loan=true;}}
const pids=[...params.keys()];
const PAIRS=[[112,[39,68,25,56,59,17]],[105,[35,10]],[110,[32]],[298,[22]],[100,[15,60]],[178,[54]],[127,[38]]];
const RULES=[['derivation',/diminut|derivat|derived|suffix|prefix|deverbal|denominal|participle|-?form(ed|ation) (from|of|with)|extended|enlarg|-(ul|ell|ett|it|ic)(us|um|a|o)\b/i],['compound',/compound|composed of|univerbat|phrase|literally|lit\.|\+/i],['meaning shift (outside the list)',/originally|original(ly)? meaning|meaning|semantic|sense|'[^']+' > |“|mean(s|t)|shift|metaph|from the meaning/i],['expressive or unknown',/onomat|expressive|imitative|sound.symbol|nursery|baby|unknown|obscure|uncertain|unclear|no (clear )?etymolog/i]];
const tally=new Map(),examples=new Map();let total=0;
for(const [aid,ds] of PAIRS){
  const ancEty=new Map();for(const p of pids){const a=lex.get(aid+'|'+p);if(a)for(const s of a.sets)ancEty.set(ety(s),p);}
  for(const did of ds)for(const p of pids){
    const a=lex.get(aid+'|'+p),b=lex.get(did+'|'+p);if(!a||!b||!a.sets.size||!b.sets.size)continue;
    if([...a.sets].some(s=>b.sets.has(s))||b.loan)continue; // kept, or borrowed
    total++;
    let kind=null,why='';
    for(const s of b.sets){const e=ety(s);if(ancEty.has(e)&&ancEty.get(e)!==p){kind='meaning shift (within the list)';why=`from ‘${params.get(ancEty.get(e))}’`;break;}}
    if(!kind){
      const ANC={112:/^Latin/,105:/Sanskrit|Vedic|Indo-Aryan/,110:/Greek/,298:/Old English|English/,100:/Slavonic|Slavic/,178:/Persian|Pahlavi/,127:/Irish/}[aid];
      const cs=[...b.sets].map(x=>CS.get(x)||{});
      const text=cs.map(c=>[c.Justification,c.Comment].join(' ')).join(' ').replace(/\s+/g,' ');
      const mn=params.get(p).toLowerCase().replace(/^to /,'');
      const root=cs.find(c=>c.Root_Language&&ANC.test(c.Root_Language));
      if(/diminut/i.test(text)){kind='diminutive';}
      else if(/compound|noun phrase|light verb|univerbat|phrase/i.test(text)){kind='compound or phrase';}
      else if(/derivat|derived|suffix|prefix|participle|deverbal|denominal/i.test(text)&&!root){kind='derivation';}
      else if(root){const m=text.match(new RegExp(root.Root_Form.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+"[^']{0,40}'([^']+)'"));const g=m?m[1].toLowerCase():'';
        kind=!g?'existing ancestor word, gloss not found':g.includes(mn)||mn.split(/[ ,]/).some(w=>w.length>3&&g.includes(w))?'synonym that won out':'meaning shift (outside the list)';why=`${root.Root_Language} ${root.Root_Form} '${g}'`;}
      else if(/onomat|expressive|imitative|nursery|sound.symbol/i.test(text)){kind='expressive';}
      else kind='unclassified';
      if(!why)why=text.slice(0,100);}
    tally.set(kind,(tally.get(kind)||0)+1);
    if(!examples.has(kind))examples.set(kind,[]);if(examples.get(kind).length<4)examples.get(kind).push(`${params.get(p)}: ${b.forms[0]} (${why})`);
  }
}
console.log(`internal replacements in the 14 pairs: ${total}`);
for(const [k,n] of [...tally].sort((a,b)=>b[1]-a[1]))console.log(`  ${k.padEnd(34)} ${String(n).padStart(4)}  ${(100*n/total).toFixed(0)}%`);
for(const [k,ex] of examples){console.log('\n'+k+':');for(const e of ex)console.log('   '+e);}
