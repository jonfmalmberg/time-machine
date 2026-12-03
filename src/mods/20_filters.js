/* Filter bar: place at any depth, time (stay, until, custom range), genre (band / tradition / movement), made or heard, resets. */
const bar=document.createElement('div'); bar.className='fbar'; bar.id='fbar';
const ic=UI.ic;
bar.innerHTML=`<div class="fpills" role="group" aria-label="Filters" data-keepsheet>
  <button type="button" class="fset" data-fp="set" aria-expanded="false" aria-label="Filter settings" title="Filter settings">${ic('sliders')}</button>
  <span class="fgrp"><button type="button" class="fchip fbtn" data-fp="place" aria-expanded="false"></button><button type="button" class="fchipx fx" data-fr="place" aria-label="Reset place">${ic('x')}</button></span>
  <span class="fgrp"><button type="button" class="fchip fbtn" data-fp="time" aria-expanded="false"></button><button type="button" class="fchipx fx" data-fr="time" aria-label="Reset time">${ic('x')}</button></span>
  <span class="fgrp"><button type="button" class="fchip fbtn" data-fp="genre" aria-expanded="false"></button><button type="button" class="fchipx fx" data-fr="genre" aria-label="Reset genre">${ic('x')}</button></span>
  <button type="button" class="fchip freset" id="fresetall" title="Now, everywhere, everything">Reset</button></div>
  <div id="ftimehost" hidden></div>`;
const fsb=document.getElementById('fsheetb'); fsb.innerHTML='<div class="fpanel" id="fpanel"></div>';
const anchor=document.querySelector('.stbar'); anchor.parentNode.insertBefore(bar,anchor);
// the old time bar lives inside the time filter now: its transport (back, slider, forward, speed) moves into the panel when it opens
const stctl=document.getElementById('stctl'), thost=bar.querySelector('#ftimehost'), moment=document.getElementById('stmoment');
if(moment){ moment.className='fmoment'; moment.innerHTML=ic('note'); moment.title='Playlist for this moment'; moment.setAttribute('aria-label','Playlist for this moment'); moment.setAttribute('data-keepsheet',''); bar.appendChild(moment); }
['stwhere','stexit'].forEach(id=>{ const e=document.getElementById(id); if(e) e.hidden=true; });
if(stctl){ stctl.querySelectorAll('.sp').forEach(e=>e.remove()); thost.appendChild(stctl); const ob=document.querySelector('.stbar'); if(ob) ob.hidden=true; }
const panel=document.getElementById('fpanel'); let open=null, drill={place:null,genre:null}, q={place:'',genre:''};
const $b=k=>bar.querySelector(`[data-fp="${k}"]`);
const norm=s=>String(s).normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase();

function timeLabel(){ if(STFROM===T0) return STY>=T1?'All of history':'Everything up to '+fmtY(STY); if(STFROM!=null) return fmtY(STFROM)+' to '+fmtY(STY); return STSPAN?`${fmtY(STY)} ± ${STSPAN} yrs`:fmtY(STY); }
function paint(){
  const on=[!!STP,!(timeIsDefault()&&FTM!=='made'),!!FG];
  $b('place').innerHTML=`${ic('pin')}<span>${!STP?'Everywhere':STP2?`${esc(placeName(slotOf('made')))} <small>heard in</small> ${esc(placeName(slotOf('heard')))}`:esc(placeName())+(FPL==='made'?' <small>made here</small>':' <small>heard here</small>')}</span>`;
  $b('time').innerHTML=`${ic('clock')}<span>${esc(timeLabel())}${FTM==='made'?' <small>born then</small>':''}</span>`;
  { const gs=FG?gState(FG).st:2; $b('genre').innerHTML=`${ic('note')}<span>${FG?esc(fgName()):'Everything'}</span>${FG&&gs<2?`<small>${gs?'no songs':'not expected'}</small>`:''}`; const gp=$b('genre').parentNode; gp.classList.toggle('gs1',gs===1); gp.classList.toggle('gs0',gs===0); }
  ['place','time','genre'].forEach((k,n)=>$b(k).parentNode.classList.toggle('on',on[n]));
  bar.querySelector('[data-fr="place"]').hidden=!STP; bar.querySelector('[data-fr="time"]').hidden=timeIsDefault()&&FTM!=='made'; bar.querySelector('[data-fr="genre"]').hidden=!FG;
  document.getElementById('fresetall').hidden=!fActive();
  let n=0; if(STV) STV.forEach(v=>{ if(!v.anc) n++; });
  document.getElementById('fcount').textContent=fActive()?`${n} of ${N.length} movements`:'';
  ['place','time','genre','set'].forEach(k=>$b(k).setAttribute('aria-expanded',String(open===k))); $b('set').classList.toggle('on',FR!==2);
  const v=curView(); bar.hidden=(v==='journey'||v==='me'); if(moment) moment.hidden=!['tree','map','tunnel','list'].includes(v);   /* the list follows the filters too, so it has the playlist button (owner, 3 Dec) */
}
const seg=(name,cur,opts)=>`<span class="seg" role="group">${opts.map(([v,l,t])=>`<button type="button" data-${name}="${v}" aria-pressed="${cur===v}" title="${t||''}">${l}</button>`).join('')}</span>`;

/* place */
const REGS=REG.map(r=>r[0]);
const ctyOf=reg=>Object.keys(ISO).filter(i=>ISO[i][1]===reg).sort((a,b)=>isoName(a).localeCompare(isoName(b)));
const citiesOf=iso=>CITIES.map((c,i)=>({c,i})).filter(o=>o.c.iso2===iso).sort((a,b)=>(b.c.size-a.c.size)||a.c.name.localeCompare(b.c.name));
const cnm=c=>c.name+(c.kind==='area'?' (area)':'');
/* Made in and Heard in: two slots, each one place or several. The list below edits the slot that is pressed. A country with
   no song under the other slot and the years is greyed, and can still be chosen. */
let eslot=null;
const slotGet=r=>slotOf(r), slotSet=(r,p)=>{ if(FPL===r||!STP){ if(!STP) FPL=r; if(p) setPlace(p); else { STP=STP2; STP2=null; if(STP) FPL=r==='made'?'heard':'made'; setPlace(STP); } } else { STP2=p; stApply(); } if(!slotOf('heard')||slotOf('heard').k!=='multi') FALL=false; };
function slotRow(){ const r=eslot||FPL, one=(k,l)=>{ const p=slotGet(k); return `<span class="fslot${r===k?' on':''}"><button type="button" data-slot="${k}" aria-pressed="${r===k}"><small>${l}</small><b>${p?esc(placeName(p)):'Anywhere'}</b></button>${p?`<button type="button" class="fslotx" data-slotx="${k}" aria-label="Clear ${l}">${ic('x')}</button>`:''}</span>`; };
  const h=slotGet('heard');
  return `<div class="fslots">${one('made','Made in')}${one('heard','Heard in')}</div>`+(h&&h.k==='multi'?`<div class="fmode">${seg('fall',FALL?'all':'any',[['any','Heard in any of them','A song that charted in at least one'],['all','In all of them','Only songs that charted in every one']])}</div>`:''); }
let XC=null, XCSIG='';
function slotDim(){ const r=eslot||FPL, other=slotGet(r==='made'?'heard':'made'); if(!other) return null; const sig=JSON.stringify([r,other,stRange(),FALL]); if(XC&&sig===XCSIG) return XC;
  const has=new Set();
  if(r==='made'){ const AH=artistHome(); crossSongs(null,other,false).rows.forEach(x=>{ if(x.s[3]==='home') has.add(x.iso); (AH.get(String(x.s[0]).toLowerCase())||[]).forEach(i=>has.add(i)); }); }
  else crossSongs(other,{k:'multi',items:Object.keys(YEARL).map(iso=>({k:'cty',iso}))},false).rows.forEach(x=>has.add(x.iso));
  XC=has; XCSIG=sig; return has; }
function placeHtml(){ const s=norm(q.place.trim()); let body='', crumbs='';
  if(s){ const out=[];
    REGS.forEach(r=>{ if(norm(regName[r]).includes(s)) out.push(`<button type="button" data-pl="reg:${r}"><b>${esc(regName[r])}</b> <small>continent</small></button>`); });
    Object.keys(ISO).forEach(i=>{ if(norm(isoName(i)).includes(s)) out.push(`<button type="button" data-pl="cty:${i}"><b>${esc(isoName(i))}</b> <small>country</small></button>`); });
    CITIES.forEach((c,i)=>{ if(out.length<60&&(norm(c.name).includes(s)||(c.names||[]).some(n=>norm(n[1]).includes(s)))) out.push(`<button type="button" data-pl="city:${i}"><b>${esc(cnm(c))}</b> <small>${esc(isoName(c.iso2))}</small></button>`); });
    body=out.length?out.slice(0,60).join(''):'<p class="fine">No place by that name.</p>';
  } else if(!drill.place){ body=REGS.map(r=>`<span class="frow"><button type="button" data-pl="reg:${r}"><i class="fdot" style="background:${regColor(r)}"></i><b>${esc(regName[r])}</b></button><button type="button" class="fmore" data-dr="reg:${r}" aria-label="Countries in ${esc(regName[r])}">countries ›</button></span>`).join('');
  } else if(drill.place.k==='reg'){ const r=drill.place.reg; crumbs=`<button type="button" data-dr="">All continents</button> › <b>${esc(regName[r])}</b>`;
    body=`<button type="button" data-pl="reg:${r}"><b>All of ${esc(regName[r])}</b></button>`+ctyOf(r).map(i=>{ const n=citiesOf(i).length; return `<span class="frow"><button type="button" data-pl="cty:${i}">${esc(isoName(i))}</button>${n?`<button type="button" class="fmore" data-dr="cty:${i}">${n} places ›</button>`:''}</span>`; }).join('');
  } else { const i=drill.place.iso, r=isoReg(i); crumbs=`<button type="button" data-dr="">All continents</button> › <button type="button" data-dr="reg:${r}">${esc(regName[r])}</button> › <b>${esc(isoName(i))}</b>`;
    body=`<button type="button" data-pl="cty:${i}"><b>All of ${esc(isoName(i))}</b></button>`+citiesOf(i).map(o=>`<button type="button" data-pl="city:${o.i}">${esc(cnm(o.c))}</button>`).join(''); }
  return `<div class="fhead"><div class="fqw"><input type="search" id="fq" placeholder="Search continents, countries, cities and areas" value="${esc(q.place)}" aria-label="Search places"></div></div>${slotRow()}${modeRow('place')}
  ${crumbs?`<p class="fcrumb">${crumbs}</p>`:''}<div class="flist">${body}</div>`; }
/* one or several: in "Several" mode a tap adds or removes, and the sheet stays open */
let multi={place:false,genre:false};
const pk=p=>p.k==='reg'?'reg:'+p.reg:p.k==='cty'?'cty:'+p.iso:'city:'+p.i, gk=g=>g.k+':'+g.id;
const items=X=>!X?[]:X.k==='multi'?X.items:[X], pack=L=>L.length===0?null:L.length===1?L[0]:{k:'multi',items:L};
const pFrom=v=>{ const [k,x]=v.split(':'); return k==='reg'?{k:'reg',reg:x}:k==='cty'?{k:'cty',iso:x}:{k:'city',i:+x,iso:CITIES[+x].iso2}; };
/* a choice that lies inside another says nothing more than the larger one (Canada and British Columbia; Rock and Punk): adding
   one drops whatever it contains or is contained in, so a list of several never holds both (owner, 3 Dec) */
const pIn=(a,b)=>b.k==='reg'?(a.k!=='reg'&&isoReg(a.k==='cty'?a.iso:CITIES[a.i].iso2)===b.reg):b.k==='cty'?(a.k==='city'&&CITIES[a.i].iso2===b.iso):false;
const gIn=(a,b)=>b.k==='band'?(a.k==='trad'?tradBand(a.id)===b.id:a.k==='mov'&&byId[a.id].band===b.id):b.k==='trad'?(a.k==='mov'&&TRAD_OF[a.id]===b.id):(a.k==='mov'&&b.k==='mov'&&ANC[a.id].has(b.id));
function toggle(L,key,kf,item,inside){ L=L.slice(); const i=L.findIndex(x=>kf(x)===key); if(i>=0) L.splice(i,1); else{ L=L.filter(x=>!inside(x,item)&&!inside(item,x)); L.push(item); } return L; }
function pickPlace(v){ const p=pFrom(v), r=eslot||FPL; if(!multi.place){ slotSet(r,p); if(STP2||eslot) render(); else close(); return; } slotSet(r,pack(toggle(items(slotGet(r)),v,pk,p,pIn))); render(); }
function pickGenre(v){ const [k,id]=v.split(':'), g={k,id}; if(!multi.genre){ FG=g; stApply(); applyHighlight(); close(); return; } FG=pack(toggle(items(FG),v,gk,g,gIn)); stApply(); applyHighlight(); render(); }
function modeRow(which){ const L=which==='place'?items(slotGet(eslot||FPL)):items(FG), kf=which==='place'?pk:gk, nm=which==='place'?(x=>placeName(x).split(', ')[0]):(x=>fgName(x)), attr=which==='place'?'data-pl':'data-fg';
  return `<div class="fmode">${seg('fmm',multi[which]?'m':'s',[['s','One'],['m','Several']])}${multi[which]?`<button type="button" class="lbtn primary" data-done>Done</button>`:''}</div>`+
    (multi[which]&&L.length?`<div class="fsel">${L.map(x=>`<button type="button" class="fselb" ${attr}="${kf(x)}">${esc(nm(x))} ${ic('x')}</button>`).join('')}</div>`:''); }


/* genre */
const tradBand=t=>{ const m=TRADM[t]; return m&&m.length?byId[m[0]].band:null; };
const tradsOf=b=>Object.keys(TRADM).filter(t=>tradBand(t)===b).sort((a,c)=>String(TRADN[a]).localeCompare(String(TRADN[c])));
/* The rigour of the filters (D53): one switch for the picker, the tree, the map, the list and the playlist. */
const RIG=[[1,'Songs','Only genres we hold songs for in the place and years chosen'],[2,'Known','Also genres our records place there then, with or without songs'],[3,'All','Everything, including genres our records do not place there']];
/* Filter settings (owner, 3 Dec): what holds for all three filters at once lives behind one button on the filter row. The rigour is a
   property of a genre in a place in some years, so it reads the same whichever filter was set first. */
const setHtml=()=>`<p class="shlabel">Which genres count as being in a place and time</p><div class="flist">${RIG.map(([v,l,t])=>`<button type="button" class="frig${FR===v?' on':''}" data-rig="${v}" aria-pressed="${FR===v}"><span><b>${l}</b><small>${t}</small></span>${FR===v?ic('check'):''}</button>`).join('')}</div><p class="fine">This applies to the tree, the map, the list, the genre choices and the playlist.</p>`;
/* options follow the rigour: at Songs only those with songs, at Known also those our records place there, at All everything
   with the ones not expected marked red. An option already chosen is always shown. A count is the songs it would give. */
function genreHtml(){ const s=norm(q.genre.trim()); let body='', crumbs='', hid=0;
  const chosen=new Set(items(FG).map(gk));
  const tag=st=>st.st===2?`<small class="gsn">${st.n} song${st.n===1?'':'s'}</small>`:st.st===0?`<small class="gsp gs0"><i></i>${GSW[0]}</small>`:'';
  // one option: v is "kind:id", label its html, more an optional drill button
  const opt=(v,label,more)=>{ const [k,id]=v.split(':'), st=gState({k,id}); if(st.st<3-FR&&!chosen.has(v)){ hid++; return ''; }
    const b=`<button type="button" data-fg="${v}">${label}${tag(st)}</button>`; return more?`<span class="frow">${b}${more}</span>`:b; };
  if(s){ const out=[];
    BANDS.forEach(([b,n])=>{ if(norm(n).includes(s)) out.push(opt('band:'+b,`<b>${esc(n)}</b> <small>family</small>`)); });
    Object.keys(TRADM).forEach(t=>{ if(TRADM[t].length>1&&norm(TRADN[t]||t).includes(s)) out.push(opt('trad:'+t,`<b>${esc(TRADN[t]||t)}</b> <small>tradition · ${TRADM[t].length}</small>`)); });
    N.forEach(n=>{ if(norm(n.name).includes(s)) out.push(opt('mov:'+n.id,`<b>${esc(n.name)}</b> <small>and descendants</small>`)); });
    const L=out.filter(Boolean).slice(0,70); body=L.length?L.join(''):hid?'':'<p class="fine">No genre by that name.</p>';
  } else if(!drill.genre){ body=BANDS.map(([b,n])=>opt('band:'+b,`<b>${esc(n)}</b>`,`<button type="button" class="fmore" data-dg="band:${b}">${tradsOf(b).length} traditions ›</button>`)).join('');
  } else if(drill.genre.k==='band'){ const b=drill.genre.id; crumbs=`<button type="button" data-dg="">All families</button> › <b>${esc(bandName[b])}</b>`;
    body=opt('band:'+b,`<b>All of ${esc(bandName[b])}</b>`)+tradsOf(b).map(t=>TRADM[t].length>1?opt('trad:'+t,esc(TRADN[t]||t),`<button type="button" class="fmore" data-dg="trad:${t}">${TRADM[t].length} movements ›</button>`):opt('mov:'+TRADM[t][0],esc(byId[TRADM[t][0]].name))).join('');
  } else { const t=drill.genre.id, b=tradBand(t); crumbs=`<button type="button" data-dg="">All families</button> › <button type="button" data-dg="band:${b}">${esc(bandName[b])}</button> › <b>${esc(TRADN[t]||t)}</b>`;
    body=opt('trad:'+t,`<b>All of ${esc(TRADN[t]||t)}</b>`)+TRADM[t].slice().sort((a,c)=>byId[a].year-byId[c].year).map(id=>opt('mov:'+id,`${esc(byId[id].name)} <small>${fmtY(byId[id].year)}</small>`)).join(''); }
  const where=gWhere();
  const none=hid&&!body?`<p class="fine">${FR===1?`No genre here has songs ${where?esc(where):''} in our data. Filter settings can show the genres our records place there.`:`Nothing here is placed ${where?esc(where):'there'} by our records. Filter settings can show everything.`}</p>`:'';
  return `<div class="fhead"><div class="fqw"><input type="search" id="fq" placeholder="Search families, traditions and movements" value="${esc(q.genre)}" aria-label="Search genres"></div></div>${modeRow('genre')}
  ${crumbs?`<p class="fcrumb">${crumbs}</p>`:''}<div class="flist">${body}</div>${none}${hid&&body?`<p class="fine">${hid} more ${FR===1?'without songs':'not expected'} ${where?esc(where):'here'}. Filter settings can show them.</p>`:''}<p class="fine">A movement filter keeps the movement and everything descended from it.</p>`; }

/* time */
const ERAS=[['All of history',T0,T1],['Before recording (up to 1876)',T0,1876],['The recording era (1877 to now)',1877,T1],['The streaming era (2008 to now)',2008,T1]];
/* Time: one slider with two handles, a first year and a last year (owner, 3 Dec; roadmap 6.16, 6.14). Along it the years
   that have songs under the place and genre filters are drawn strong, and the years our records place the music there are
   drawn faint. "Fit to the songs" snaps both handles to the strong part. The view is zoomed to the part that matters. */
function timeData(){ const made=slotOf('made'), heard=slotOf('heard'), songs=new Set();
  if(FG){ N.forEach(n=>{ const pl=PL[n.id]; if(!pl||!fMember(n.id)||!homeOK(n.id)) return; (pl.yrs||[]).forEach(y=>{ if(y&&y[0]!=null) songs.add(y[0]); }); }); }
  else if(STP){ isosOf(heard||made).forEach(iso=>{ const L=YEARL[iso]; if(L) for(const y in L){ const S=L[y].songs||[]; if(heard?S.length:S.some(x=>x[3]==='home')) songs.add(+y); }
      const E=ERA[iso]; if(E) for(const d in E){ if(((E[d]||{}).songs||[]).length){ const d0=parseInt(d,10); if(isFinite(d0)) for(let y=d0;y<d0+10;y++) songs.add(y); } } }); }
  const on=!!(FG||STP), mem=on?N.filter(n=>fMember(n.id)):[], pres=y=>mem.some(n=>n.year<=y&&heatAt(n.id,y)>=.45&&(!STP||placeKnown(n.id,y)));
  const ys=[...songs].filter(y=>y>=T0&&y<=T1).sort((x,y)=>x-y); let p0=null,p1=null;
  if(on){ for(let y=T1;y>=T0;y-=(y>1800?1:10)){ if(pres(y)){ if(p1==null) p1=y; p0=y; } } }
  return {on,songs,s0:ys.length?ys[0]:null,s1:ys.length?ys[ys.length-1]:null,pres,p0,p1}; }
let TD=null, TZ=null;
function timeZoom(){ const [a,b]=stRange(), d0=TD.s0??TD.p0, d1=TD.s1??TD.p1, lo=Math.min(a,d0??a), hi=Math.max(b,d1??b);   // zoom to the years with songs and the years chosen; to the presence span only where there are no songs
  if(!TD.on||(TD.s0==null&&TD.p0==null)) return [T0,T1]; const span=Math.max(10,hi-lo), pad=Math.max(3,Math.round(span*.06)); return [Math.max(T0,lo-pad),Math.min(T1,hi+pad)]; }
const tpos=y=>{ const u0=U(TZ[0]), u1=U(TZ[1]); return Math.max(0,Math.min(1,(U(Math.max(TZ[0],Math.min(TZ[1],y)))-u0)/(u1-u0||1))); };
const tyear=f=>{ const u0=U(TZ[0]), u1=U(TZ[1]); return Math.max(TZ[0],Math.min(TZ[1],Math.round(UinvF(u0+f*(u1-u0))))); };
function timeHtml(){ TD=timeData(); TZ=timeZoom(); const [a,b]=stRange();
  return `<div class="trange" id="trange"><canvas id="trc" height="26"></canvas><div class="trsel" id="trsel"></div>
    <button type="button" class="trh" id="trha" data-h="a" role="slider" aria-label="First year" aria-valuemin="${T0}" aria-valuemax="${T1}"></button><button type="button" class="trh" id="trhb" data-h="b" role="slider" aria-label="Last year" aria-valuemin="${T0}" aria-valuemax="${T1}"></button></div>
  <div class="trends"><span>${fmtY(TZ[0])}</span><span>${fmtY(TZ[1])}</span></div>
  <div class="ftime trrow"><label>From <input id="tfrom" type="number" step="1" min="${T0}" max="${T1}" value="${Math.max(T0,a)}" aria-label="First year"></label><label>to <input id="tto" type="number" step="1" min="${T0}" max="${T1}" value="${Math.min(T1,b)}" aria-label="Last year"></label>
    ${TD.s0!=null?`<button type="button" class="lbtn" id="tfit" title="Set both ends to the years we hold songs for">Fit to the songs</button>`:''}${timeIsDefault()?'':`<button type="button" class="lbtn" id="tall">All of history</button>`}</div>
  ${TD.on?`<p class="fine trkey"><i class="k1"></i>years with songs${TD.s0==null?' (none)':''} <i class="k2"></i>${FG?esc(fgName()):'music'} present${STP?' there':''}, no songs</p>`:''}
  <div id="ftslot"></div>
  <div class="ftime">${seg('ftm',FTM,[['heard','Alive then','Everything that could be heard in that time'],['made','Born then','Only what began in that time']])}
  <select id="fera" aria-label="Jump to an era"><option value="">Jump to an era…</option>${ERAS.map(([l],n)=>`<option value="${n}">${l}</option>`).join('')}</select></div>`; }
function setSpan(a,b){ a=Math.max(T0,Math.min(T1,Math.round(a))); b=Math.max(T0,Math.min(T1,Math.round(b))); if(a>b){ const t=a; a=b; b=t; }
  stopPlay(); setYear(b); if(a===b) setStay(0); else if(a<=T0) setStay('until'); else setStay('from',a); stApply(); }
function timeDraw(){ const box=panel.querySelector('#trange'); if(!box||!TD) return; const cv=panel.querySelector('#trc'), w=box.clientWidth||320, dpr=Math.min(3,window.devicePixelRatio||1);
  cv.width=Math.round(w*dpr); cv.height=Math.round(26*dpr); const g=cv.getContext('2d'), cs=getComputedStyle(document.documentElement), acc=cs.getPropertyValue('--accent').trim()||'#0a84ff';
  g.clearRect(0,0,cv.width,cv.height);
  for(let x=0;x<cv.width;x++){ const y0=tyear(x/cv.width), y1=tyear((x+1)/cv.width); let has=false, pr=false; for(let y=y0;y<=Math.max(y0,y1);y++){ if(TD.songs.has(y)){ has=true; break; } }
    if(!has&&TD.on) pr=TD.pres(y0); if(has||pr){ g.globalAlpha=has?1:.22; g.fillStyle=acc; g.fillRect(x,has?0:cv.height*.3,1,has?cv.height:cv.height*.4); } }
  g.globalAlpha=1; timeHandles(); }
function timeHandles(){ const [a,b]=stRange(), A=Math.max(T0,a), B=Math.min(T1,b), ha=panel.querySelector('#trha'), hb=panel.querySelector('#trhb'), sel=panel.querySelector('#trsel'); if(!ha) return;
  const pa=tpos(A)*100, pb=tpos(B)*100; ha.style.left=pa+'%'; hb.style.left=pb+'%'; sel.style.left=pa+'%'; sel.style.width=Math.max(0,pb-pa)+'%';
  ha.setAttribute('aria-valuenow',A); hb.setAttribute('aria-valuenow',B); ha.setAttribute('aria-valuetext',fmtY(A)); hb.setAttribute('aria-valuetext',fmtY(B));
  const f=panel.querySelector('#tfrom'), t=panel.querySelector('#tto'), ae=document.activeElement; if(f&&ae!==f) f.value=A; if(t&&ae!==t) t.value=B; }
function timeWire(){ const box=panel.querySelector('#trange'); if(!box) return; timeDraw();
  let drag=null; const at=e=>{ const r=box.getBoundingClientRect(); return tyear(Math.max(0,Math.min(1,(e.clientX-r.left)/r.width))); };
  const move=e=>{ if(!drag) return; const [a,b]=stRange(), A=Math.max(T0,a), B=Math.min(T1,b), y=at(e); if(drag==='?'){ if(y===A) return; drag=y>B?'b':'a'; }   /* both handles on one year: the direction of the drag picks the handle */
    if(drag==='a') setSpan(Math.min(y,B),B); else setSpan(A,Math.max(y,A)); timeHandles(); paint(); e.preventDefault(); };
  box.onpointerdown=e=>{ const [a,b]=stRange(), y=at(e), h=e.target.closest('.trh'); drag=Math.max(T0,a)===Math.min(T1,b)&&(h||y===Math.max(T0,a))?'?':h?h.dataset.h:(Math.abs(y-Math.max(T0,a))<=Math.abs(y-Math.min(T1,b))?'a':'b'); try{ box.setPointerCapture(e.pointerId); }catch(_){} move(e); };
  box.onpointermove=move; box.onpointerup=box.onpointercancel=()=>{ if(drag){ drag=null; render(); } };
  panel.querySelectorAll('.trh').forEach(h=>{ h.onkeydown=e=>{ const d=e.key==='ArrowLeft'||e.key==='ArrowDown'?-1:e.key==='ArrowRight'||e.key==='ArrowUp'?1:0; if(!d) return; e.preventDefault();
      const [a,b]=stRange(), A=Math.max(T0,a), B=Math.min(T1,b), k=e.shiftKey?10:1; if(h.dataset.h==='a') setSpan(Math.min(A+d*k,B),B); else setSpan(A,Math.max(B+d*k,A)); timeHandles(); paint(); }; });
  const f=panel.querySelector('#tfrom'), t=panel.querySelector('#tto'), go=()=>{ const a=+f.value, b=+t.value; if(isFinite(a)&&isFinite(b)){ setSpan(a,b); TZ=timeZoom(); timeDraw(); paint(); } };   // redrawn in place: replacing the sheet here would take the other box away from under the finger
  [f,t].forEach(i=>{ i.onchange=go; i.onkeydown=e=>{ if(e.key==='Enter'){ e.preventDefault(); i.blur(); } }; });
  const fit=panel.querySelector('#tfit'); if(fit) fit.onclick=()=>{ setSpan(TD.s0,TD.s1); render(); try{ window.TRACK&&window.TRACK('filter',{fit:1}); }catch(_){} };
  const all=panel.querySelector('#tall'); if(all) all.onclick=()=>{ stopPlay(); setYear(T1); setStay('until'); stApply(); render(); };
  const er=panel.querySelector('#fera'); er.onchange=()=>{ const E=ERAS[+er.value]; if(!E) return; stopPlay(); setYear(E[2]); if(E[1]===T0) setStay('until'); else setStay('from',E[1]); stApply(); render(); }; }

let shown=false;
function render(){ if(stctl&&stctl.parentNode!==thost) thost.appendChild(stctl);
  if(!open){ if(shown){ shown=false; UI.sheet.close('filter'); } paint(); return; }
  if(open==='place'){ const cur=slotGet(eslot||FPL); multi.place=!!(cur&&cur.k==='multi')||(multi.place&&!cur); } if(open==='genre'&&FG&&FG.k==='multi') multi.genre=true;
  panel.innerHTML=open==='place'?placeHtml():open==='genre'?genreHtml():open==='set'?setHtml():timeHtml(); paint();
  { const ps=new Set(items(slotGet(eslot||FPL)).map(pk)), dim=open==='place'?slotDim():null; if(dim) panel.querySelectorAll('.flist [data-pl^="cty:"]').forEach(b=>{ const off=!dim.has(b.dataset.pl.slice(4)); b.classList.toggle('dim',off); if(off) b.title='No song in our data with the other place and these years'; }); const  gs=new Set(items(FG).map(gk)); panel.querySelectorAll('.flist [data-pl]').forEach(b=>{ const on=ps.has(b.dataset.pl); b.classList.toggle('on',on); if(b.parentNode.classList.contains('frow')) b.parentNode.classList.toggle('on',on); }); panel.querySelectorAll('.flist [data-fg]').forEach(b=>{ const on=gs.has(b.dataset.fg); b.classList.toggle('on',on); if(b.parentNode.classList.contains('frow')) b.parentNode.classList.toggle('on',on); }); }
  document.getElementById('fsheett').textContent=open==='place'?'Place':open==='genre'?'Genre':open==='set'?'Filter settings':'Time';
  if(!shown||UI.sheet.current()!=='filter'){ shown=true; UI.sheet.open('filter',{clear:true,peek:open==='time',onClose:()=>{ shown=false; if(open){ open=null; if(stctl) thost.appendChild(stctl); paint(); } }}); }
  else document.getElementById('sheet-filter').classList.toggle('peek',open==='time');
  if(open==='time'&&stctl){ const slot=panel.querySelector('#ftslot'); if(slot) slot.appendChild(stctl); }
  const fq=panel.querySelector('#fq'); if(fq){ fq.oninput=()=>{ q[open]=fq.value; const pos=fq.selectionStart; render(); const n=panel.querySelector('#fq'); n.focus(); try{ n.setSelectionRange(pos,pos); }catch(e){} }; }
  if(open==='time') timeWire();
}
function close(){ open=null; render(); }
panel.addEventListener('click',e=>{ const b=e.target.closest('button'); if(!b) return; const d=b.dataset;
  if(d.pl){ pickPlace(d.pl); }
  else if('dr' in d){ const v=d.dr; drill.place=!v?null:v.startsWith('reg:')?{k:'reg',reg:v.slice(4)}:{k:'cty',iso:v.slice(4)}; render(); }
  else if(d.slot){ eslot=d.slot; drill.place=null; render(); }
  else if(d.slotx){ slotSet(d.slotx,null); stApply(); render(); }
  else if(d.fall){ FALL=d.fall==='all'; stApply(); render(); }
  else if(d.fg){ pickGenre(d.fg); }
  else if(d.fmm){ multi[open]=d.fmm==='m'; render(); }
  else if('done' in d){ close(); }
  else if(d.rig){ FR=+d.rig; stApply(); render(); try{ window.TRACK&&window.TRACK('filter',{rig:FR}); }catch(_){} }
  else if('dg' in d){ const v=d.dg; drill.genre=!v?null:{k:v.split(':')[0],id:v.split(':')[1]}; render(); }
  else if(d.ftm){ FTM=d.ftm; stApply(); render(); }
  else if(d.tq){ const [a,b2]=d.tq.split(':').map(Number); stopPlay(); setYear(b2); if(a===T0) setStay('until'); else setStay('from',a); stApply(); render(); } });
bar.addEventListener('click',e=>{ const b=e.target.closest('button'); if(!b) return;
  if(b.dataset.fp){ open=open===b.dataset.fp?null:b.dataset.fp; q.place=q.genre=''; eslot=null; render(); if(open&&open!=='time'&&matchMedia('(pointer:fine)').matches){ const f=panel.querySelector('#fq'); if(f) setTimeout(()=>f.focus(),320); } }
  else if(b.dataset.fr){ resetFilters(b.dataset.fr); render(); }
  else if(b.id==='fresetall'){ resetFilters('all'); close(); } });
document.addEventListener('keydown',e=>{ if(e.key==='Escape'&&open) close(); });
const syncTime=()=>{ paint(); if(open!=='time') return; timeHandles();
  panel.querySelectorAll('[data-ftm]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.ftm===FTM))); };
FHOOKS.push(syncTime);
// while time is playing the year moves without a filter event: follow it
let lastT=''; const stBarUI0=stBarUI; stBarUI=function(){ stBarUI0.apply(this,arguments); const k=STY+'|'+STFROM+'|'+STSPAN; if(k!==lastT){ lastT=k; try{ syncTime(); }catch(e){} } };
const showView0=showView; showView=function(v){ const r=showView0.apply(this,arguments); try{ paint(); }catch(e){} return r; };
const oldExit=document.getElementById('stexit'); if(oldExit) oldExit.hidden=true;
window.FILTERS={ open:k=>{ open=k; render(); }, close, paint };
paint();
