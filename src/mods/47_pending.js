/* Known, not placed yet (owner, 28 Nov): a style the project knows about but has not researched is shown, not hidden. It is
   listed in the List as pending, with the stage it has reached and what comes next; the tree and the map say how many are
   waiting. The stages a genre goes through, in order:
     known        a name and one line; nearest genres named                      (data/groups.json, kind 'near')
     research     queued or under way with a helper: record, parent, where and when, definition with sources
     placed       it has a record: it sits on the tree (its parents) and on the map (where it began)
     songs        its first playlist of checked songs
   Everything already in the tree is at 'placed' or beyond; those without a definition say so on their own cards. */
const P=(DATA.groups||[]).filter(g=>g.kind==='near'), nrm=s=>String(s).normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase();
const STAGES=['Known','Research','On the tree and map','Songs'];
const planOf=g=>/^A/.test(g.plan||'')?{k:'a',label:'Research queued',line:`Next to be researched (batch ${g.plan.slice(1)} of 5)`}:g.plan==='B'?{k:'b',label:'Planned',line:'Planned, after the first forty'}:{k:'c',label:'Known',line:'Known; not scheduled yet. It moves up when people look for it'};
const ladder=at=>`<span class="pladder">${STAGES.map((s,i)=>`<span class="${i<at?'done':i===at?'now':''}">${s}</span>`).join('<i>›</i>')}</span>`;
function item(g){ const pl=planOf(g), near=(g.genres||[]).filter(id=>byId[id]);
  return `<details class="pitem" data-hay="${esc(nrm(g.name+' '+(g.record||'')))}" data-name="${esc(g.name)}"><summary><b class="gname">${esc(g.name)}</b><span class="pchip ${pl.k}">${pl.label}</span></summary>
    <div class="pbody">${g.what?`<p>${esc(g.what)}</p>`:''}
    <p class="fine">${pl.line}${g.record&&nrm(g.record)!==nrm(g.name)?`, as part of a new genre, <b>${esc(g.record)}</b>`:''}.</p>
    ${ladder(pl.k==='a'?1:0)}
    ${near.length?`<p class="fine">Nearest in the tree today: ${near.map(id=>`<a href="#list" data-pgo="${id}">${esc(byId[id].name)}</a>`).join(', ')}.</p>`:'<p class="fine">Nothing in the tree is close to it yet.</p>'}</div></details>`; }
function build(){ const body=document.getElementById('listbody'); if(!body||!P.length||body.querySelector('.pgroup')) return;
  const sec=(k,title)=>{ const R=P.filter(g=>planOf(g).k===k).sort((a,b)=>(a.plan||'').localeCompare(b.plan||'')||(a.record||a.name).localeCompare(b.record||b.name)||a.name.localeCompare(b.name)); return R.length?`<div class="ltrad psec" data-psec="${k}"><h4>${title} <span class="tspan">${R.length}</span></h4>${R.map(item).join('')}</div>`:''; };
  const d=document.createElement('details'); d.className='lgroup pgroup'; d.id='lg-pending';
  d.innerHTML=`<summary><h3>Known, not placed yet <span class="cnt">${P.length}</span></h3></summary>
    <p class="fine pintro">Styles the project knows of but has not researched. Each shows how far it has come: known, researched, placed on the tree and the map, then given its songs. Nothing here is on the tree or the map yet.</p>
    ${sec('a','Next to be researched')}${sec('b','Planned')}${sec('c','Known')}`;
  body.appendChild(d);
  d.querySelectorAll('a[data-pgo]').forEach(a=>a.onclick=e=>{ e.preventDefault(); const id=a.dataset.pgo; const f=document.getElementById('lfilter'); if(f&&f.value){ f.value=''; } select(id); filterList(); goTo(id); }); }
/* the List's own filter then decides which pending styles show: the text box matches their names; a genre scope or the
   place, time and genre filters hide them all, because an unplaced style has no place, time or family yet */
function pendFilter(){
  try{ build(); const g=document.getElementById('lg-pending'); if(!g) return;
    const q=nrm(document.getElementById('lfilter').value.trim()), narrowed=(typeof listScope!=='undefined'&&listScope!=='all'&&selected)||(typeof fActive==='function'&&fActive());
    let c=0; g.querySelectorAll('.pitem').forEach(it=>{ const ok=!narrowed&&(!q||it.dataset.hay.includes(q)); it.hidden=!ok; if(ok) c++; });
    g.querySelectorAll('.psec').forEach(s=>{ s.hidden=![...s.querySelectorAll('.pitem')].some(i=>!i.hidden); });
    g.hidden=!c; g.querySelector('.cnt').textContent=c; if(q&&c){ g.open=true; if(c===1){ const one=g.querySelector('.pitem:not([hidden])'); if(one) one.open=true; } }
    const lc=document.getElementById('lcount'); if(lc&&c){ lc.textContent+=q||narrowed?` · ${c} not placed yet`:` ${P.length} more styles are known and not placed yet.`; }
  }catch(e){ console.error('pending',e); } }
const filterList0=filterList;
filterList=function(){ const r=filterList0.apply(this,arguments); pendFilter(); return r; };
/* the text box was wired to the first filterList before this module loaded, so it needs its own listener (it runs after that one) */
{ const f=document.getElementById('lfilter'); if(f) f.addEventListener('input',pendFilter); }
/* the tree and the map say how many are waiting, and lead to the list of them */
function chips(){ if(!P.length) return; ['view-tree','view-map'].forEach(id=>{ const v=document.getElementById(id); if(!v||v.querySelector('.pendchip')) return;
    const b=document.createElement('button'); b.type='button'; b.className='pendchip'; b.innerHTML=`<b>${P.length}</b> styles known, not placed yet`; v.appendChild(b);
    b.onclick=()=>{ try{ window.TRACK&&window.TRACK('pending',{from:id}); }catch(e){} location.hash='list'; setTimeout(()=>{ const f=document.getElementById('lfilter'); if(f) f.value=''; if(typeof setPlace==='function'&&0) setPlace(null); filterList(); const g=document.getElementById('lg-pending'); if(g){ g.hidden=false; g.open=true; g.scrollIntoView({block:'start'}); } },350); }; }); }
build(); chips(); try{ filterList(); }catch(e){}
window.PENDING={count:P.length};
