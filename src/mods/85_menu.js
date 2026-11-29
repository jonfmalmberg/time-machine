/* Top-bar actions: full-screen search, random action sheet, about sheet. */
const ic=UI.ic, res=document.getElementById('msres'), sq=document.getElementById('msq'), rp=document.getElementById('mrand'), ov=document.getElementById('searchov');
const key=document.querySelector('.keyline'), hk=document.getElementById('helpkey'); if(key&&hk){ key.classList.add('inhelp'); hk.appendChild(key); }
const norm=s=>String(s).normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase();
const row=(attr,media,title,sub)=>`<button type="button" class="rowb" ${attr}><span class="rmedia">${media}</span><span class="rmain"><b>${title}</b>${sub?`<small>${sub}</small>`:''}</span></button>`;
const dot=c=>`<i class="mdot" style="background:${c}"></i>`;
/* about */
function aboutHtml(v){ let cd=0, cc=0; try{ for(const iso in YEARL){ const d=new Set(Object.keys(YEARL[iso]).map(y=>Math.floor(+y/10))); cd+=d.size; } }catch(e){} try{ cc=Object.keys(ERA).length; }catch(e){}
  const note=document.querySelector(v==='map'?'.mapnote':v==='tunnel'?'.tunnote':'#nothing');
  const views=[['tree','Tree','Every movement on a timeline, grouped by sound and joined to what it grew from. Pinch or scroll to zoom.'],['globe','Map','Where each sound was born. Tap a country or city to go there.'],['tunnel','Tunnel','The same history as a flight through time: stars are movements, galaxies are traditions.'],['list','List','Each movement explained, with its songs and its playlist.'],['route','Journey','Ordered walks: follow a life from place to place, take a music-history course, or travel the world region by region.'],['table','Data','Look up the songs, sources, movements, places and artists behind everything.'],['person','Me','Where you have been, and what you thought of it.']];
  return `<p class="ablead">Explore the world's music by place and time, and find sounds you would never have heard.</p>
  <h3>How it works</h3>
  <ol class="absteps"><li><b>Choose where and when.</b> The chips at the top set the place, the years and, if you like, a genre.</li><li><b>Tap ${ic('note')} for the playlist.</b> You see the songs people there were listening to. ${ic('play')} opens a song on Spotify, YouTube or Apple Music.</li><li><b>Take the whole playlist.</b> Under Listen: a prompt for Spotify's AI playlist, an exact Spotify playlist, a search, or the plain song list.</li><li><b>Follow a sound.</b> Sounds shows what was alive there. Tap one to see where it came from and what it led to.</li></ol>
  <p class="fine">In a hurry? ${ic('shuffle')} picks a random genre or teleports you somewhere.</p>
  <p><button type="button" class="lbtn" id="abwelcome">Show me where to start</button></p>
  <h3>Coming</h3>
  <div class="rows abrows">${[['Ready-made playlists','A finished playlist that opens in your music app, for every place, time and genre.'],['Play here','Hear songs without leaving the app.'],['More of the world','Charts for more countries and years, and release years checked song by song.']].map(([l,d])=>`<div class="rowb abrow"><span class="rmain"><b>${l}</b><small>${d}</small></span><span class="stsoon">In development</span></div>`).join('')}</div>
  <h3>The views</h3>
  <div class="rows abrows">${views.map(([i,l,d])=>`<div class="rowb abrow"><span class="rmedia">${ic(i)}</span><span class="rmain"><b>${l}</b><small>${d}</small></span></div>`).join('')}</div>
  <h3>Where the songs come from</h3>
  <p>The tree holds ${N.length} movements in ${Object.keys(TRADM).length} traditions. The songs come from three places, best first: published year-end charts (${cd} country-decades so far), researched decade lists (${cc} countries), and hand-picked example tracks for each genre.</p>
  <p>Each playlist says which of these it used, and whether its sources have been checked. Where a place and time has no song list yet, the playlist falls back on the genres alive there and says so; you can ask for research under Research in the playlist sheet.</p>
  <h3>Your travels</h3>
  <p>Testers sign in with Google from the round button at the top right. Every playlist a tester takes is logged under Account: mark each trip as stayed, loved, left early or never boarded, and random picks and journeys then skip what you have heard and lean toward what you liked. A tester's account keeps a handle, that log with its ratings and notes, and which parts of the app they use.</p><p>Without an account nothing is kept about you. To help decide what to build next, the site records what visitors do in it (views opened, places and years chosen, searches, prompts copied) with no name, address or device identifier: only what was used, never who used it. Nothing is stored on your device for this.</p>
  ${note?`<h3>This view</h3><p>${note.innerHTML}</p>`:''}${v==='tree'?'<h3>Reading the tree</h3>':''}`; }
document.getElementById('helpbtn').addEventListener('click',()=>{ const v=curView(); document.getElementById('helpnote').innerHTML=aboutHtml(v); document.getElementById('helpkey').hidden=v!=='tree';
  ['sub','method'].forEach(id=>{ const e=document.getElementById(id); if(e) e.hidden=true; }); const t=document.querySelector('#sheet-help .sheet-head b'); if(t) t.textContent='World Music Time Machine'; UI.sheet.open('help'); });
/* random */
rp.innerHTML=[['rollany','shuffle','Random genre','Within the current filters'],['rollnew','note','A genre I have not heard','Skips what you already heard'],['rolltp','bolt','Teleport','A random place and moment'],['rolltpnew','pin','Somewhere new','A place and time you have not been']].map(([id,i,l,d])=>row(`data-go="${id}"`,ic(i),l,d)).join('');
document.getElementById('mrandb').addEventListener('click',()=>UI.sheet.open('rand'));
document.addEventListener('click',e=>{ if(e.target.closest('#abwelcome')){ UI.sheet.close('help'); setTimeout(()=>window.WELCOME&&window.WELCOME.show(),320); } });
/* A pick is one tap from the menu; another of the same kind is one tap on "Shuffle again", which stays for half a minute after each pick.
   Each pick is logged with its place in the run of shuffles, so the log shows how many it takes before someone settles (roadmap 1.1, 1.2). */
const RK={rollany:'Random genre',rollnew:'Not heard yet',rolltp:'Teleport',rolltpnew:'Somewhere new'};
let rlast=null, rseq=0, rat=0, rhide=0;
const rs=document.createElement('div'); rs.className='reshuf'; rs.hidden=true;
rs.innerHTML=`<button type="button" class="lbtn primary" id="reshuf">${ic('shuffle')}<span>Shuffle again</span></button><button type="button" class="sheet-x" id="reshufx" aria-label="Dismiss">${ic('x')}</button>`;
document.body.appendChild(rs);
function rplace(){ const c=document.getElementById('content'); if(c) rs.style.top=Math.round(c.getBoundingClientRect().top+8)+'px'; }
function rshow(){ rplace(); rs.hidden=false; clearTimeout(rhide); rhide=setTimeout(()=>{ rs.hidden=true; },30000); }
function rpick(id){ const trav=['tree','map','tunnel'].includes(curView()), now=Date.now(); rseq=(rlast===id&&now-rat<90000)?rseq+1:1; rlast=id; rat=now;
  const done=()=>{ if(typeof rolling!=='undefined'&&rolling){ setTimeout(done,100); return; }      // the genre pick lands after its short dice roll
    try{ const tp=id==='rolltp'||id==='rolltpnew';
      if(window.TRACK) window.TRACK('random',{kind:id,n:rseq,to:tp?((window.PLKEY&&STP?window.PLKEY(STP):null)):(selected||null),y:tp?STY:undefined}); }catch(e){} rshow(); };
  const go=()=>{ document.getElementById(id).click(); setTimeout(done,120); };
  if((id==='rolltp'||id==='rolltpnew')&&!trav){ location.hash='map'; setTimeout(go,350); } else go(); }
rp.addEventListener('click',e=>{ const b=e.target.closest('[data-go]'); if(!b) return; UI.sheet.close('rand'); rpick(b.dataset.go); });
document.getElementById('reshuf').addEventListener('click',()=>{ if(rlast) rpick(rlast); });
document.getElementById('reshufx').addEventListener('click',()=>{ rs.hidden=true; clearTimeout(rhide); });
addEventListener('resize',()=>{ if(!rs.hidden) rplace(); });
/* search */
let ART=null;
function artists(){ if(ART) return ART; const m=new Map(), add=a=>{ const k=norm(a); if(!k) return; let o=m.get(k); if(!o){ o={name:a,n:0}; m.set(k,o); } o.n++; };
  try{ for(const iso in YEARL) for(const y in YEARL[iso]) (YEARL[iso][y].songs||[]).forEach(s=>add(s[0])); }catch(e){}
  try{ N.forEach(n=>{ const p=PL[n.id]; if(!p) return; [...(p.intro||[]),...(p.peak||[])].forEach(s=>add(s[0])); }); }catch(e){}
  ART=[...m.values()]; return ART; }
function paintRes(){ const s=norm(sq.value.trim()); if(s.length<2){ res.innerHTML=''; res.hidden=true; return; }
  const out=[], st=(a,b)=>(norm(a).startsWith(s)?0:1)-(norm(b).startsWith(s)?0:1), k=x=>`data-k="${x}"`;
  /* a genre is found by its name, by another name for it (alias), or by a narrower style folded into it; the row says which */
  const SUB=DATA.sub||{}, AKA=DATA.aka||{}, subHit=n=>(SUB[n.id]||[]).find(x=>norm(x).includes(s)), akaHit=n=>(AKA[n.id]||[]).find(x=>norm(x).includes(s));
  const how=n=>norm(n.name).includes(s)?[0,'',n.name]:akaHit(n)?[1,'Another name for '+esc(n.name)+' · ',akaHit(n)]:[2,'Part of '+esc(n.name)+' · ',subHit(n)];
  N.filter(n=>norm(n.name).includes(s)||akaHit(n)||subHit(n)).map(n=>({n,h:how(n)})).sort((a,b)=>st(a.h[2],b.h[2])||a.h[0]-b.h[0]||a.n.name.localeCompare(b.n.name)).slice(0,8).forEach(({n,h})=>out.push(row(k('g:'+n.id),dot(regColor(n.reg)),esc(h[2]),(h[1]||'Genre · ')+esc(n.place)+', '+fmtY(n.year))));
  /* an umbrella term covers several genres; choosing it lists them */
  (DATA.groups||[]).map((g,i)=>({g,i})).filter(o=>norm(o.g.name).includes(s)).sort((a,b)=>st(a.g.name,b.g.name)).slice(0,4).forEach(o=>{ const m=o.g.genres.filter(id=>byId[id]); if(m.length) out[norm(o.g.name)===s?'unshift':'push'](row(k('u:'+o.i),ic('list'),esc(o.g.name),o.g.kind==='near'?'Not in the tree yet · nearest: '+esc(m.map(id=>byId[id].name).join(', ')):'Covers '+m.length+' genres · '+esc(m.slice(0,3).map(id=>byId[id].name).join(', '))+(m.length>3?'…':''))); });
  Object.keys(TRADM).filter(t=>TRADM[t].length>1&&norm(TRADN[t]||'').includes(s)).slice(0,3).forEach(t=>out.push(row(k('t:'+t),ic('note'),esc(TRADN[t]),'Tradition · sets the genre filter')));
  REG.forEach(([r,n])=>{ if(norm(n).includes(s)) out.push(row(k('r:'+r),dot(regColor(r)),esc(n),'Continent · sets the place filter')); });
  Object.keys(ISO).filter(i=>norm(isoName(i)).includes(s)).sort((a,b)=>st(isoName(a),isoName(b))).slice(0,5).forEach(i=>out.push(row(k('c:'+i),ic('pin'),esc(isoName(i)),'Country · sets the place filter')));
  CITIES.map((c,i)=>({c,i})).filter(o=>norm(o.c.name).includes(s)).sort((a,b)=>st(a.c.name,b.c.name)||b.c.size-a.c.size).slice(0,5).forEach(o=>out.push(row(k('y:'+o.i),ic('pin'),esc(o.c.name),(o.c.kind==='area'?'Area':'City')+' · '+esc(isoName(o.c.iso2)))));
  artists().filter(a=>norm(a.name).includes(s)).sort((a,b)=>st(a.name,b.name)||b.n-a.n).slice(0,5).forEach(a=>out.push(row(k('a:'+esc(a.name)),ic('person'),esc(a.name),'Artist · '+a.n+' song'+(a.n>1?'s':''))));
  res.hidden=false; res.innerHTML=out.length?out.join(''):'<p class="fine rempty">Nothing found.</p>'; }
function openSearch(){ ov.hidden=false; void ov.offsetHeight; ov.classList.add('in'); sq.value=''; paintRes(); sq.focus(); }
function closeSearch(){ ov.classList.remove('in'); sq.blur(); setTimeout(()=>{ if(!ov.classList.contains('in')) ov.hidden=true; },220); }
document.getElementById('msearchb').addEventListener('click',openSearch);
document.getElementById('mscancel').addEventListener('click',closeSearch);
sq.addEventListener('input',paintRes);
sq.addEventListener('keydown',e=>{ if(e.key==='Enter'){ const b=res.querySelector('[data-k]'); if(b) b.click(); } else if(e.key==='Escape') closeSearch(); });
/* what people look for: the row chosen (and whether it was a genre's own name, another name, a part, an umbrella or a style
   not in the tree), and words that found nothing. This is how the styles to add next are chosen (roadmap 3.9, 3.10). */
let missT=0;
sq.addEventListener('input',()=>{ clearTimeout(missT); missT=setTimeout(()=>{ const q=sq.value.trim(); if(q.length>2&&res.querySelector('.rempty')){ try{ window.TRACK&&window.TRACK('searchmiss',{q:q.slice(0,40)}); }catch(e){} } },1800); });
res.addEventListener('click',e=>{ const b=e.target.closest('[data-k]'); if(!b) return; const k=b.dataset.k, t=k[0], id=k.slice(2), v=curView();
  try{ const title=(b.querySelector('b')||{}).textContent||'', g=t==='u'?(DATA.groups||[])[+id]:null; window.TRACK&&window.TRACK('search',{k:t==='u'?(g&&g.kind==='near'?'near':'umbrella'):t,id:t==='y'?null:id.slice(0,40),as:title.slice(0,40)}); }catch(e2){}
  closeSearch();
  if(t==='g'){ select(id); if(['journey','data','me','home'].includes(v)){ location.hash='list'; setTimeout(()=>goTo(id),300); } else if(v==='list') goTo(id); }
  else if(t==='u'){ const g=(DATA.groups||[])[+id]; if(g){ location.hash='list'; setTimeout(()=>{ const f=document.getElementById('lfilter'); f.value=g.name; filterList(); },300); } }
  else if(t==='t'){ FG={k:'trad',id}; stApply(); try{ applyHighlight(); }catch(e){} if(['journey','me','home'].includes(v)) location.hash='tree'; }
  else if(t==='r'||t==='c'||t==='y'){ setPlace(t==='r'?{k:'reg',reg:id}:t==='c'?{k:'cty',iso:id}:{k:'city',i:+id,iso:CITIES[+id].iso2}); if(['journey','me','home'].includes(v)) location.hash='map'; }
  else if(t==='a'){ location.hash='data'; setTimeout(()=>{ try{ DATATAB.showArtist(id); }catch(e){} },300); } });
window.MENU={openSearch,closeSearch};
/* each view starts with the filter chips scrolled to the start */
const showView3=showView; showView=function(v){ const r=showView3.apply(this,arguments); try{ const f=document.querySelector('.fpills'); if(f) f.scrollLeft=0; if(v==='list'&&selected) setTimeout(()=>{ try{ goTo(selected); }catch(e){} },60); }catch(e){} return r; };
