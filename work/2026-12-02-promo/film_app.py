"""Films the real app frame by frame on a stopped clock: every frame advances the page's time by 1/30 s."""
import os,sys,json
from playwright.sync_api import sync_playwright
PAGE='file://'+os.path.abspath('dist/index.html'); O=sys.argv[1]; os.makedirs(O,exist_ok=True)
FPS=30
B=60/62.0   # one beat of the song (62 beats a minute); the film's events sit on beats
D=0.0   # the app film starts with the video, on the first beat of the phrase where the voice enters
V=lambda beats: (beats-2)*B-D   # app-film time of a beat (numbered as in the cut that had a two-beat lead-in)
HELP="""
window.__ring=document.createElement('div'); __ring.style.cssText='position:fixed;z-index:99999;pointer-events:none;width:64px;height:64px;margin:-32px 0 0 -32px;border-radius:50%;background:rgba(255,255,255,.28);border:2px solid rgba(255,255,255,.85);opacity:0;left:0;top:0';
document.body.appendChild(__ring); window.__tap=null;
window.__frame=()=>{ const now=performance.now();
  document.getAnimations().forEach(a=>{ if(a.__v0==null){ a.__v0=now; try{a.pause()}catch(e){} }
    const end=a.effect&&a.effect.getComputedTiming?a.effect.getComputedTiming().endTime:0; const ct=now-a.__v0;
    try{ if(ct>=end) a.finish(); else a.currentTime=ct; }catch(e){} });
  if(__tap){ const d=(now-__tap.t)/1000; if(d>.55){ __tap=null; __ring.style.opacity=0; } else { const k=d<.15?1.25-1.7*d:1+0*d; const o=d<.12?d/.12:d<.3?1:1-(d-.3)/.25;
      __ring.style.left=__tap.x+'px'; __ring.style.top=__tap.y+'px'; __ring.style.transform='scale('+Math.max(.7,k-(d>.15?.25:0))+')'; __ring.style.opacity=o; } } };
window.__tapAt=(x,y)=>{ __tap={x,y,t:performance.now()}; };
window.__c=sel=>{ const e=typeof sel==='string'?document.querySelector(sel):sel; const b=e.getBoundingClientRect(); return [b.x+b.width/2,b.y+b.height/2]; };
"""
class Film:
    def __init__(s,ctx,q):
        s.p=ctx.new_page(); s.errs=[]; s.p.on('pageerror',lambda e:s.errs.append(str(e)))
        s.p.clock.install(); s.p.goto(PAGE+q,wait_until='domcontentloaded')
        s.p.wait_for_timeout(5000); s.p.clock.pause_at(s.p.evaluate('Date.now()')+500); s.p.wait_for_timeout(200)
        s.p.evaluate('(()=>{'+HELP+'})()'); s.acc=0.0
    def step(s,rate=1.0):
        s.acc+=1000/FPS*rate; ms=int(s.acc); s.acc-=ms; s.p.clock.run_for(ms); s.p.evaluate("__frame()")
    def shot(s,n): s.p.screenshot(path=f'{O}/{n:04d}.jpg',type='jpeg',quality=92)

n=0
with sync_playwright() as pw:
    b=pw.chromium.launch(); ctx=b.new_context(viewport={'width':400,'height':711},color_scheme='dark',device_scale_factor=2.025)
    which=sys.argv[2] if len(sys.argv)>2 else 'all'
    meta={}
    # ---- scene A: the landing page, sign in, Home, Surprise me, arrive in Japan 1985, a short wait, the playlist ----
    if which in('all','map'):
        f=Film(ctx,'?landing=1'); p=f.p
        p.evaluate("teleportPick=()=>({y:1985,place:{k:'cty',iso:'JP'}})")
        ev={}
        def at(sec,js): ev.setdefault(round(sec*FPS),[]).append(js)
        at(V(4)-.4,"__tapAt(...__c('#lsign'))"); at(V(4)-.22,"document.getElementById('lanon').click()")   # the tap comes early so the middle of the page's own fade falls on the beat   # the Google screen cannot be filmed: the film goes on as the app does after it
        at(V(6)-.15,"__tapAt(...__c('[data-hact=\"surprise\"]'))"); at(V(6),"document.querySelector('[data-hact=\"surprise\"]').click()")
        HOLD=(V(6),V(10)-.2)
        at(V(10)-.35,"__tapAt(...__c('#stmoment'))"); at(V(10)-.2,"(()=>{ if(!stPanelOpen) document.getElementById('stmoment').click(); const x=document.getElementById('stfb'); if(x) x.hidden=true; })()")
        at(V(10)-.1,"(()=>{ const x=document.getElementById('stfb'); if(x) x.hidden=true; })()")
        A=round(V(12)*FPS)
        for i in range(A):
            for js in ev.get(i,[]): p.evaluate(js)
            if V(10.6)*FPS<=i<V(11.8)*FPS:   # the list is scrolled a little, as a finger would
                p.evaluate("(u)=>{ const P=document.getElementById('stpanel'); const c=[P,...P.querySelectorAll('*')].find(e=>e.scrollHeight>e.clientHeight+40&&getComputedStyle(e).overflowY!='visible'&&getComputedStyle(e).overflowY!='hidden'); if(c){ const e=u<.5?2*u*u:1-Math.pow(-2*u+2,2)/2; c.scrollTop=150*e; } }",(i-V(10.6)*FPS)/(1.2*B*FPS))
            f.step(2.4/(3*B-0.35) if (V(6)+.35)*FPS<=i<V(9)*FPS else 1.0)
            if i>V(6)*FPS: p.evaluate("(()=>{ const r=document.querySelector('.reshuf'); if(r&&!r.hidden) r.hidden=true; })()")
            if HOLD[0]*FPS<=i<HOLD[1]*FPS-1: p.evaluate("(()=>{ if(stPanelOpen){ stPanelOpen=false; stBarUI(); } })()")   # the film's own, slightly longer wait before the playlist
            f.shot(n); n+=1
        meta['map']=[0,n]; print('map',n,f.errs, p.evaluate("[PLKEY(STP),STY,stPanelOpen,TP==null]")); p.close()
    # ---- three more places: stills, shown as cuts ----
    if which in('all','cuts'):
        for ci,q in enumerate(['?v=map&p=cty:BR&y=1972&s=0&pl=1','?v=map&p=cty:FR&y=1965&s=0&pl=1','?v=map&p=cty:US&y=1969&s=0&pl=1']):
            n=round(V([12,14,16][ci])*FPS); n1=round(V([14,16,18][ci])*FPS)
            f=Film(ctx,q); p=f.p
            p.evaluate("(()=>{ flyTo(placeLL(),Math.max(7,pxPerDeg()),30); const x=document.getElementById('stfb'); if(x) x.hidden=true; })()")
            for _ in range(20): f.step()
            p.wait_for_timeout(300); f.step()
            for i in range(n1-n): f.shot(n) if i==0 else os.link(f'{O}/{n-i:04d}.jpg',f'{O}/{n:04d}.jpg') if not os.path.exists(f'{O}/{n:04d}.jpg') else None; n+=1
            print('cut',q,f.errs); p.close()
    # ---- scene B: the tree. Zoom in on city pop as two fingers would, then tap it ----
    if which in('all','tree'):
        n=round(V(18)*FPS)
        f=Film(ctx,'?v=tree'); p=f.p; G='baroque'
        T=round((8*B+0.5)*FPS)
        for i in range(T):
            t=i/FPS
            if 0.5*B<=t<3.5*B:
                p.evaluate("(g)=>{ const b=box(); setScale(s*1.0398,SX(g),SY(g)); tx+=(b.clientWidth*.3-SX(g))*.07; ty+=(b.clientHeight*.5-SY(g))*.07; clampView(); render(); }",G)
            if i==round((4*B-.15)*FPS): p.evaluate("(g)=>__tapAt(SX(g)+box().getBoundingClientRect().left,SY(g)+box().getBoundingClientRect().top)",G)
            if i==round(4*B*FPS): p.evaluate("(g)=>select(g)",G)
            f.step(); f.shot(n); n+=1
        print('tree',n,f.errs, p.evaluate("s")); p.close()
    b.close()
