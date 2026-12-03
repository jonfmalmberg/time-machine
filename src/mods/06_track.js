/* Usage log: which views are opened, which place, time and genre are chosen, what is copied.
   Active testers: rows go to the table events under their account (see 10_people.js).
   Everyone else: rows go to the bounded table anon_events with no identifier beyond a random id for
   this visit. It records what was used in the site and nothing about who used it, so it is sent for every visitor,
   including browsers that ask not to be tracked (owner's decision, DECISIONS.md D15). Batched, capped per visit,
   and never allowed to slow or break the page. */
const C=window.WMCFG;
const SES=Math.random().toString(36).slice(2,12), MAX=150;
let Q=[], n=0;
const tester=()=>{ const a=window.ACCOUNT; return !!(a&&a.isActive&&a.isActive()&&a.client()); };
function track(action,ref){ if(!C||!C.on||n>=MAX) return; n++; Q.push({session:SES,action:String(action).slice(0,24),ref:ref||null}); }
async function flush(){ if(!Q.length) return; const batch=Q; Q=[];
  try{ if(tester()){ await window.ACCOUNT.client().from('events').insert(batch); return; }
    await fetch(C.url+'/rest/v1/anon_events',{method:'POST',keepalive:true,headers:{'apikey':C.key,'Authorization':'Bearer '+C.key,'Content-Type':'application/json','Prefer':'return=minimal'},body:JSON.stringify(batch)});
  }catch(e){} }
setInterval(flush,20000);
/* how long the page was on screen: counted while visible, reported each time it is hidden (the last report of a visit is its length) */
let vis0=document.visibilityState==='visible'?Date.now():0, visMs=0;
const hid=()=>{ if(vis0){ visMs+=Date.now()-vis0; vis0=0; if(C&&C.on) Q.push({session:SES,action:'time',ref:{s:Math.round(visMs/1000)}}); } flush(); };
document.addEventListener('visibilitychange',()=>{ if(document.visibilityState==='hidden') hid(); else vis0=Date.now(); });
addEventListener('pagehide',hid);   /* some phones close a page without ever calling it hidden */
window.TRACK=track; window.TRACKFLUSH=flush;

/* what gets recorded */
const pk=p=>{ if(!p) return null; if(p.k==='cty') return 'cty:'+p.iso; if(p.k==='reg') return 'reg:'+p.reg; if(p.k==='city'){ const c=CITIES[p.i]; return c?'city:'+c.iso2+':'+c.name:null; } if(p.k==='multi') return 'multi:'+(p.items||[]).map(pk).join('+').slice(0,200); return null; };
const gk=g=>!g?null:g.k==='multi'?'multi:'+(g.items||[]).map(x=>x.k+':'+x.id).join('+').slice(0,200):g.k+':'+g.id;
window.PLKEY=pk; window.GKEY=gk;
/* a device the owner has signed in on says so, so that his own signed-out visits can be left out of the usage figures (08_account.js sets the mark) */
const OWN=(()=>{ try{ return localStorage.getItem('wmft-own')==='1'; }catch(e){ return false; } })();
track('session',{...(OWN?{own:'1'}:{}),w:innerWidth,h:innerHeight,dark:matchMedia('(prefers-color-scheme: dark)').matches,lang:navigator.language,ref:(document.referrer?new URL(document.referrer).hostname:'')||null,v:curView()});
const showView0=showView; showView=function(v){ const r=showView0.apply(this,arguments); try{ track('view',{v}); }catch(e){} return r; };
/* filters: one row once the choice has settled, not one per drag step */
let ft=null, last='';
FHOOKS.push(()=>{ clearTimeout(ft); ft=setTimeout(()=>{ try{ const [a,b]=stRange(), ref={pl:pk(STP),y0:Math.round(a),y1:Math.round(b),g:gk(FG)}, s=JSON.stringify(ref); if(s!==last&&(ref.pl||ref.g||last)){ last=s; track('filter',ref); } }catch(e){} },2500); });
