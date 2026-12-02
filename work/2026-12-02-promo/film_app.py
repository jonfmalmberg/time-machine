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
    # Beats are counted from the voice's first beat: Sb(0) is count 1 of bar 1, Sb(4) count 1 of bar 2, and so on.
    Sb=lambda b: b*B
    # ---- bars 1 to 3: landing page, Home, the globe, shuffle and travel to Japan 1985, the playlist ----
    if which in('all','map'):
        f=Film(ctx,'?landing=1'); p=f.p
        p.evaluate("teleportPick=()=>({y:1985,place:{k:'cty',iso:'JP'}})")
        ev={}
        def at(sec,js): ev.setdefault(round(sec*FPS),[]).append(js)
        # bar 1: the opening line on 1, the landing page on 2, Home on 4 (the tap comes early so the middle of the landing page's own fade is on the beat)
        at(Sb(3)-.4,"__tapAt(...__c('#lsign'))"); at(Sb(3)-.22,"document.getElementById('lanon').click()")
        # bar 2: the globe on 1, shuffle and take-off on 2, landing on 4
        at(Sb(4)-.15,"__tapAt(...__c('[data-hview=\"map\"]'))"); at(Sb(4),"document.querySelector('[data-hview=\"map\"]').click()")
        at(Sb(5)-.15,"__tapAt(...__c('#mrandb'))"); at(Sb(5),"document.querySelector('[data-go=\"rolltp\"]').click()")
        HOLD=(Sb(5),Sb(8)-.2)
        # bar 3: the playlist on 1 (sheet up on the beat), the list scrolls from 2 to 4
        at(Sb(8)-.35,"__tapAt(...__c('#stmoment'))"); at(Sb(8)-.2,"(()=>{ if(!stPanelOpen) document.getElementById('stmoment').click(); const x=document.getElementById('stfb'); if(x) x.hidden=true; })()")
        at(Sb(8)-.17,"(()=>{ const x=document.getElementById('stfb'); if(x) x.hidden=true; const m=[...document.querySelectorAll('#stpanel button')].find(e=>/^Show all/.test(e.innerText.trim())); if(m) m.click(); })()")   # the whole list is opened at once
        A=round(Sb(12)*FPS); L0=round((Sb(1)-.3)*FPS)
        for i in range(A):
            for js in ev.get(i,[]): p.evaluate(js)
            if i==L0:   # the landing page is built afresh as it comes into view, so its globe swings round to the first place as on a real first visit
                p.evaluate("(()=>{ const l=document.getElementById('landing'); if(l) l.remove(); LANDING.show(); })()"); p.wait_for_timeout(1500)
            if Sb(9)*FPS<=i<=Sb(11)*FPS:
                p.evaluate("(u)=>{ const P=document.getElementById('stpanel'); const c=[P,...P.querySelectorAll('*')].find(e=>e.scrollHeight>e.clientHeight+40&&getComputedStyle(e).overflowY!='visible'&&getComputedStyle(e).overflowY!='hidden'); if(!c) return; if(window.__st==null){ const rows=P.querySelectorAll('#stlinks .sgrow'), last=rows[rows.length-1]; window.__st=Math.max(0,Math.min(c.scrollHeight-c.clientHeight, c.scrollTop+last.getBoundingClientRect().bottom-c.getBoundingClientRect().bottom+18)); } const e=u<.5?2*u*u:1-Math.pow(-2*u+2,2)/2; c.scrollTop=window.__st*e; }",min(1,(i-Sb(9)*FPS)/(2*B*FPS)))
            f.step(2.4/(2*B) if Sb(5)*FPS<=i<Sb(7)*FPS else 0.62 if L0<=i<(Sb(3)-.45)*FPS else 1.0)   # the flight is run a little fast so it takes exactly two beats
            if i>Sb(5)*FPS: p.evaluate("(()=>{ const r=document.querySelector('.reshuf'); if(r&&!r.hidden) r.hidden=true; })()")
            if HOLD[0]*FPS<=i<HOLD[1]*FPS-1: p.evaluate("(()=>{ if(stPanelOpen){ stPanelOpen=false; stBarUI(); } })()")
            f.shot(n); n+=1
        print('map',n,f.errs, p.evaluate("[PLKEY(STP),STY,stPanelOpen,TP==null]")); p.close()
    # ---- bar 4: three more places on 1, 2 and 3 ----
    if which in('all','cuts'):
        for ci,q in enumerate(['?v=map&p=cty:BR&y=1972&s=0&pl=1','?v=map&p=cty:FR&y=1965&s=0&pl=1','?v=map&p=cty:US&y=1969&s=0&pl=1']):
            n=round(Sb([12,13,14][ci])*FPS); n1=round(Sb([13,14,16][ci])*FPS)
            f=Film(ctx,q); p=f.p
            p.evaluate("(()=>{ flyTo(placeLL(),Math.max(7,pxPerDeg()),30); const x=document.getElementById('stfb'); if(x) x.hidden=true; })()")
            for _ in range(20): f.step()
            p.wait_for_timeout(300); f.step()
            f.shot(n)
            for k in range(n+1,n1): 
                if os.path.exists(f'{O}/{k:04d}.jpg'): os.remove(f'{O}/{k:04d}.jpg')
                os.link(f'{O}/{n:04d}.jpg',f'{O}/{k:04d}.jpg')
            print('cut',q,f.errs); p.close()
    # ---- bars 5 and 6: the tree zooms for a whole bar, Baroque is selected on 1, its card in the list opens on 3 ----
    if which in('all','tree'):
        n=round(Sb(16)*FPS)
        f=Film(ctx,'?v=tree'); p=f.p; G='baroque'
        T=round((8*B+0.5)*FPS); Z=round(4*B*FPS)-2
        for i in range(T):
            if 1<=i<=Z:
                p.evaluate("([g,k])=>{ const b=box(); setScale(s*k,SX(g),SY(g)); tx+=(b.clientWidth*.3-SX(g))*.07; ty+=(b.clientHeight*.5-SY(g))*.07; clampView(); render(); }",[G,(2.57/0.0774)**(1/Z)])
            if i==round((4*B-.15)*FPS): p.evaluate("(g)=>__tapAt(SX(g)+box().getBoundingClientRect().left,SY(g)+box().getBoundingClientRect().top)",G)
            if i==round(4*B*FPS): p.evaluate("(g)=>select(g)",G)
            if i==round((6*B-.15)*FPS): p.evaluate("__tapAt(...__c('#selname'))")
            if i==round(6*B*FPS): p.evaluate("(()=>{ document.getElementById('selname').click(); })()")
            if i>=round(6*B*FPS): p.evaluate("document.querySelectorAll('.flash').forEach(e=>e.classList.remove('flash'))")   # the card's arrival highlight is left out
            f.step(); f.shot(n); n+=1
        print('tree',n,f.errs, p.evaluate("[s,curView(),selected]")); p.close()
    b.close()
