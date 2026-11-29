/* Home: the front door (owner, 28 Nov). Everyone arrives here: a signed-in person straight away, a visitor after the landing
   page. It is deliberately small and calm: a greeting, a few places to go with one tap, the last places you went, and the ways
   into the rest of the app. The tree, the map and the tunnel are one tap further in, not the first thing anyone sees. */
const el=document.getElementById('view-home'), ic=UI.ic;
const row=(attr,icon,t,sub)=>`<button type="button" class="rowb" ${attr}><span class="rmedia">${ic(icon)}</span><span class="rmain"><b>${t}</b>${sub?`<small>${sub}</small>`:''}</span><span class="rchev">${ic('chev')}</span></button>`;
let EX=null;
function paint(){ if(!el) return;
  const acct=window.ACCOUNT, u=acct&&acct.user&&acct.user(), p=acct&&acct.profile&&acct.profile(), name=p&&p.handle;
  if(!EX||!EX.length){ try{ EX=(window.LANDING&&window.LANDING.examples?window.LANDING.examples():[]); }catch(e){ EX=[]; } }
  const pick=EX.slice().sort(()=>Math.random()-.5).slice(0,4);
  let sent='', sentT=''; try{ sent=window.LANDING&&window.LANDING.kept?window.LANDING.kept():''; sentT=sent&&window.LINKS&&window.LINKS.titleOf?window.LINKS.titleOf(sent):''; }catch(e){}
  let rec=[]; try{ rec=u&&window.PEOPLE&&window.PEOPLE.recent?window.PEOPLE.recent(3):[]; }catch(e){}
  el.innerHTML=`<div class="home">
    <header class="hmhead"><h2>${u&&name?`Welcome back, ${esc(name)}`:'Welcome'}</h2><p>Where would you like to listen today?</p></header>
    ${sent?`<div class="hmsent"><span><small>Sent to you</small><b>${esc(sentT||'A place in the music')}</b></span><button type="button" class="lbtn primary" data-hact="sent">Take me there</button><button type="button" class="sheet-x" data-hact="nosent" aria-label="Dismiss">${ic('x')}</button></div>`:''}
    <div class="hmcards">${pick.map((x,i)=>`<button type="button" class="hmcard" data-hgo="${x.iso}:${x.y}"><span class="hmwhere"><b>${esc(x.name)}</b><i>${x.y}</i></span>${x.songs.slice(0,2).map(s=>`<span class="hmsong"><b>${esc(s[0])}</b> ${esc(s[1])}</span>`).join('')}</button>`).join('')}</div>
    <div class="rows">${row('data-hact="surprise"','shuffle','Surprise me','A random place and moment')}</div>
    ${rec.length?`<p class="shlabel">Where you have been</p><div class="rows">${rec.map(r=>row(`data-hagain="${esc(r.id)}"`,'clock',esc(r.title),esc(r.when))).join('')}</div>`:''}
    <p class="shlabel">Explore</p>
    <div class="rows">${row('data-hview="map"','globe','The world map','Pick any place and any year')}${row('data-hview="journey"','route','A course in music history','Eleven chapters, with the music')}${row('data-hview="tree"','tree','The family tree of music','How every sound grew from another')}${row('data-hview="list"','list','Every genre','What each one sounds like, with its songs')}${row('data-hact="search"','search','Search','A genre, a place or an artist')}</div>
    ${u?'':`<p class="shlabel">Your travels</p><div class="rows">${row('data-hact="signin"','person','Sign in with Google','Keeps a log of where you have been')}</div>`}
  </div>`; }
el.addEventListener('click',e=>{ const b=e.target.closest('[data-hgo],[data-hact],[data-hview],[data-hagain]'); if(!b) return;
  try{ window.TRACK&&window.TRACK('home',{to:b.dataset.hgo||b.dataset.hact||b.dataset.hview||'again'}); }catch(_){}
  if(b.dataset.hgo){ const [iso,y]=b.dataset.hgo.split(':'); if(window.WELCOME&&window.WELCOME.go) window.WELCOME.go(iso,+y); }
  else if(b.dataset.hview) location.hash=b.dataset.hview;
  else if(b.dataset.hagain){ try{ window.PEOPLE.again(b.dataset.hagain); }catch(_){} }
  else if(b.dataset.hact==='surprise'){ location.hash='map'; setTimeout(()=>{ const x=document.querySelector('[data-go="rolltp"]')||document.getElementById('rolltp'); if(x) x.click(); },350); }
  else if(b.dataset.hact==='sent'){ const s=window.LANDING.kept(); window.LANDING.drop(); if(s&&window.LINKS&&window.LINKS.open) window.LINKS.open(s); }
  else if(b.dataset.hact==='nosent'){ window.LANDING.drop(); paint(); }
  else if(b.dataset.hact==='search'){ try{ window.MENU.openSearch(); }catch(_){} }
  else if(b.dataset.hact==='signin'){ if(window.ACCOUNT&&window.ACCOUNT.signIn) window.ACCOUNT.signIn(); } });
VIEWHOOK.home=paint;
/* signing in always arrives at Home, not at whatever view was open before (owner, 28 Nov): the first time an account appears on a page load that came back from Google */
{ const back=/[?&]code=/.test(location.search)||/access_token=/.test(location.hash); let done=false;
  const go=()=>{ if(done||!back) return; const u=window.ACCOUNT&&window.ACCOUNT.user&&window.ACCOUNT.user(); if(u){ done=true; if(curView()!=='home') location.hash='home'; else paint(); } };
  if(window.ACCOUNT&&window.ACCOUNT.onChange) window.ACCOUNT.onChange(go); }
if(window.ACCOUNT&&window.ACCOUNT.onChange) window.ACCOUNT.onChange(()=>{ if(curView()==='home') paint(); });
setTimeout(()=>{ if(curView()==='home') paint(); },0);   /* after every module has loaded: the places come from the landing module */
window.HOME={paint};
