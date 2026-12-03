/* The landing page: the first thing a visitor who is not signed in sees. A slowly turning Earth, what the app is for in one
   line, a coloured button to sign in, and a plain one to go on without an account (which leads into the guided start).
   Signed-in people never see it. Anyone who is not signed in sees it on every fresh visit: a new tab, a reload, after
   signing out (owner, 28 Nov). Signing in is the main way in and the one big button; going on without an account is a
   small link under it. The places on show are there to make someone want in, not to be a way round signing in. A shared link does not skip it (owner, 28 Nov: the page is there to encourage signing in): the linked view
   waits behind it and opens whichever button is chosen; the link is kept across the trip to Google and back. Only the
   return from sign-in, an invitation and ?welcome skip it. Automated browsers (the tests) skip it unless the address
   asks with ?landing=1. */
/* a saved sign-in is in the browser's storage before the account module has finished reading it: do not flash the page at a member */
const hasSession=()=>{ try{ for(let i=0;i<localStorage.length;i++){ const k=localStorage.key(i); if(/^sb-.*-auth-token$/.test(k)) return true; } }catch(e){} return false; };
const asked=/[?&]landing=1\b/.test(location.search), skip=/[?&](code|invite|welcome)=/.test(location.search)||/access_token=/.test(location.hash), shared=/[?&](p|y|g|pl|sel|v|jk)=/.test(location.search);
/* A shared link and someone who is not signed in (owner, 28 Nov): the person wants what was sent, the owner wants them signed
   in. So the link is kept for this tab and taken off the address, the landing page shows, and once the person is in (signed
   in, or continuing without an account) Home offers to take them there. It is not opened behind the page. */
const LK='wmft-link';
const willShow=asked||(!hasSession()&&!skip&&!navigator.webdriver);
if(shared&&willShow){ try{ const keep=location.search.replace(/^\?/,'').split('&').filter(x=>x&&!/^landing=/.test(x)).join('&'); sessionStorage.setItem(LK,'?'+keep); history.replaceState(null,'',location.pathname+(asked?'?landing=1':'')); }catch(e){} }
/* the Earth as a globe: each pixel of the disc is looked up on the flat map by its latitude and longitude (orthographic
   projection), so countries bunch up toward the edge as on a real sphere. Returns false if the picture cannot be read. */
function globe(box,img){ const N=Math.max(240,Math.min(560,Math.round((box.clientWidth||320)*Math.min(2,window.devicePixelRatio||1)))), TW=1024, TH=512;
  const t=document.createElement('canvas'); t.width=TW; t.height=TH; const tx=t.getContext('2d'); let src;
  try{ tx.drawImage(img,0,0,TW,TH); src=new Uint32Array(tx.getImageData(0,0,TW,TH).data.buffer); }catch(e){ return null; }
  const c=document.createElement('canvas'); c.width=c.height=N; c.className='lcanvas'; const ctx=c.getContext('2d'), out=ctx.createImageData(N,N), o=new Uint32Array(out.data.buffer);
  const pix=[], rowv=[], colv=[], tilt=16*Math.PI/180, ct=Math.cos(tilt), st=Math.sin(tilt), R=N/2, RAD=Math.PI/180;
  for(let j=0;j<N;j++) for(let i=0;i<N;i++){ const x=(i+.5-R)/R, y=(R-j-.5)/R, d=x*x+y*y; if(d>=1) continue; const z=Math.sqrt(1-d);
    const y2=y*ct+z*st, z2=z*ct-y*st, lat=Math.asin(Math.max(-1,Math.min(1,y2))), lon=Math.atan2(x,z2);
    pix.push(j*N+i); rowv.push(Math.min(TH-1,Math.floor((.5-lat/Math.PI)*TH))*TW); colv.push(lon/(2*Math.PI)*TW); }
  const P=Int32Array.from(pix), RW=Int32Array.from(rowv), CL=Float32Array.from(colv), n=P.length;
  /* lon0: the longitude facing the viewer, in degrees. pin: a place to mark, or null */
  let lon0=-30, goal=null, pin=null, last=0, lastNow=0;
  const draw=()=>{ const off=((lon0/360+.5)%1+1)%1*TW; for(let k=0;k<n;k++){ let u=(CL[k]+off)|0; if(u<0) u+=TW; else if(u>=TW) u-=TW; o[P[k]]=src[RW[k]+u]; } ctx.putImageData(out,0,0);
    if(pin){ const dl=(pin.lon-lon0)*RAD, la=pin.lat*RAD, X=Math.cos(la)*Math.sin(dl), Y=Math.sin(la), Z=Math.cos(la)*Math.cos(dl), sy=Y*ct-Z*st, sz=Z*ct+Y*st;
      if(sz>0.05){ const px=R+X*R, py=R-sy*R, r=Math.max(4,N/60); ctx.beginPath(); ctx.arc(px,py,r*2.4,0,7); ctx.fillStyle='rgba(255,255,255,.22)'; ctx.fill(); ctx.beginPath(); ctx.arc(px,py,r,0,7); ctx.fillStyle='#fff'; ctx.fill(); ctx.lineWidth=Math.max(1.5,r/3); ctx.strokeStyle='#0a84ff'; ctx.stroke(); } } };
  const still=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
  draw(); box.insertBefore(c,box.querySelector('.lshade'));
  const tick=now=>{ if(!c.isConnected) return; const dt=Math.min(100,now-(lastNow||now)); lastNow=now;
    if(goal!=null){ let d=((goal-lon0+540)%360)-180; if(Math.abs(d)<.3){ lon0=goal; goal=null; } else lon0+=d*Math.min(1,dt/420); }
    else if(!still&&!pin) lon0+=dt*360/90000;
    if(now-last>33){ last=now; draw(); } requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
  return { to(lon,lat){ pin={lon,lat}; if(still){ lon0=lon; draw(); } else goal=lon; } }; }
/* what the page shows: real places and years with the songs on file for them, one after another */
function examples(){ const want=[['JP',1983],['BR',1972],['FR',1965],['NG',1978],['US',1969],['GB',1981],['IT',1958],['MX',1995],['DE',1979],['KR',2012],['AR',1985],['ZA',1987],['SE',1976],['ES',1990]], out=[];
  try{ want.forEach(([iso,y])=>{ const L=YEARL[iso]; if(!L||!ISO[iso]) return; const ys=Object.keys(L).map(Number).filter(v=>((L[v].songs)||[]).length>=3).sort((a,b)=>Math.abs(a-y)-Math.abs(b-y)); if(!ys.length) return;
      const yr=ys[0], S=L[yr].songs, home=S.filter(s=>s[3]==='home'), pick=(home.length>=3?home:S).slice(0,3);
      const city=CITIES.filter(c=>c.iso2===iso).sort((a,b)=>(b.size||0)-(a.size||0))[0]; if(!city) return;
      out.push({iso,y:yr,name:isoName(iso),lat:city.lat,lon:city.lon,songs:pick.map(s=>[s[1],s[0]])}); }); }catch(e){}
  return out.slice(0,8); }
function build(){ const el=document.createElement('div'); el.id='landing'; el.setAttribute('role','dialog'); el.setAttribute('aria-label','World Music Time Machine');
  const EX=examples(); let cur=0, G=null, timer=0;
  el.innerHTML=`<div class="lstars" aria-hidden="true"></div>
    <div class="lglobe" aria-hidden="true"><div class="learth"></div><div class="lshade"></div></div>
    <div class="ltext"><h1>World Music Time Machine</h1><p>Hear what any place was listening to, in any year.</p></div>
    ${EX.length?'<div class="lcard" id="lcard" aria-live="polite"></div>':''}
    <div class="lbtns">${shared?'<p class="lshared">Someone sent you a place in the music. It will be waiting once you are in.</p>':''}<button type="button" class="lgo" id="lsign">Sign in with Google</button>
      <p class="lfine">A couple of taps. It keeps a log of where you have been.</p><button type="button" class="llink" id="lanon">Continue without an account</button></div>`;
  document.body.appendChild(el);
  const card=el.querySelector('#lcard'), anonB=el.querySelector('#lanon');
  const paint=()=>{ const x=EX[cur]; if(!x||!card) return; card.classList.remove('in');
    setTimeout(()=>{ card.innerHTML=`<span class="lwhere"><b>${esc(x.name)}</b><i>${x.y}</i></span>${x.songs.map(s=>`<span class="lsong"><b>${esc(s[0])}</b> ${esc(s[1])}</span>`).join('')}`; card.classList.add('in'); },card.innerHTML?260:0);
    if(G) G.to(x.lon,x.lat); };
  const next=()=>{ cur=(cur+1)%EX.length; paint(); };
  if(EX.length){ paint(); timer=setInterval(next,5200); }
  // the same Earth the map uses: the file beside the page if there is one, otherwise NASA's Blue Marble
  const earth=el.querySelector('.learth'), use=img=>{ G=globe(el.querySelector('.lglobe'),img); if(G){ earth.style.display='none'; el.querySelector('.lglobe').classList.add('true'); if(EX[cur]) G.to(EX[cur].lon,EX[cur].lat); } else earth.style.backgroundImage=`url("${img.src}")`;   /* the flat sliding picture is only the fallback */
    el.classList.add('lit'); };
  /* (a file 'earth.jpg' beside the page used to be tried first; the site never shipped one, so every landing page logged a 'not found') */
  const a=new Image(); a.crossOrigin='anonymous'; a.onload=()=>use(a); a.src='https://cdn.jsdelivr.net/npm/three-globe@2.31.0/example/img/earth-blue-marble.jpg';
  const close=()=>{ clearInterval(timer); el.classList.add('out'); setTimeout(()=>el.remove(),450); try{ if(curView()!=='home') location.hash='home'; }catch(e){} };   /* leaving the landing page always arrives at Home */
  /* going on without an account opens the app at Home (or at the view a shared link names); nothing is remembered, so the next fresh visit shows this page again */
  anonB.onclick=()=>{ try{ window.TRACK&&window.TRACK('landing',{to:'anon',shared}); }catch(e){} close(); };
  el.querySelector('#lsign').onclick=()=>{ try{ window.TRACK&&window.TRACK('landing',{to:'signin',shared}); window.TRACKFLUSH&&window.TRACKFLUSH(); }catch(e){}
    if(window.ACCOUNT&&window.ACCOUNT.signIn) window.ACCOUNT.signIn(); else if(window.ACCOUNT) { close(); window.ACCOUNT.open(); } };
  return el; }
window.LANDING={ up:false, show(){ if(!document.getElementById('landing')){ this.up=true; build(); } } };
window.LANDING.examples=examples;
window.LANDING.kept=()=>{ try{ return sessionStorage.getItem(LK)||''; }catch(e){ return ''; } };
window.LANDING.drop=()=>{ try{ sessionStorage.removeItem(LK); }catch(e){} };
if(willShow){ window.LANDING.up=true; build(); }
