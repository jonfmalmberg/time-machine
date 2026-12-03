# python3 measure.py <port> [label]: first paint and readiness on a mid phone (4x slower CPU, fast 4G), first visit and repeat visit
import sys,json,statistics
from playwright.sync_api import sync_playwright
PORT=sys.argv[1]; LABEL=sys.argv[2] if len(sys.argv)>2 else ''
JS="""()=>{ const nav=performance.getEntriesByType('navigation')[0]; const fcp=(performance.getEntriesByType('paint').find(p=>p.name==='first-contentful-paint')||{}).startTime;
  return {fcp:Math.round(fcp||0), dcl:Math.round(nav.domContentLoadedEventEnd), load:Math.round(nav.loadEventEnd), ready:Math.round(window.__ready||0), html:Math.round(nav.responseEnd), long:Math.round((window.__long||[]).reduce((a,b)=>a+b,0)), maxlong:Math.round(Math.max(0,...(window.__long||[])))}; }"""
INIT="window.__long=[]; try{ new PerformanceObserver(l=>l.getEntries().forEach(e=>window.__long.push(e.duration))).observe({type:'longtask',buffered:true}); }catch(e){}"
def run(pw,repeat,net=True):
    b=pw.chromium.launch(); c=b.new_context(viewport={'width':400,'height':800},device_scale_factor=2,color_scheme='dark'); p=c.new_page(); p.add_init_script(INIT)
    s=c.new_cdp_session(p); s.send('Emulation.setCPUThrottlingRate',{'rate':4})
    if net: s.send('Network.enable'); s.send('Network.emulateNetworkConditions',{'offline':False,'latency':60,'downloadThroughput':9e6/8,'uploadThroughput':1.5e6/8})
    url=f'http://127.0.0.1:{PORT}/'
    if repeat: p.goto(url,wait_until='load'); p.wait_for_timeout(2500)
    p.goto(url,wait_until='load'); p.wait_for_timeout(3500)
    # when the app itself is usable: the page's own mark if it sets one, else when its last script has run (TRACK exists)
    r=p.evaluate(JS); r['app']=p.evaluate("typeof TRACK==='function'"); b.close(); return r
with sync_playwright() as pw:
    for name,rep in (('first visit',False),('repeat visit',True)):
        R=[run(pw,rep) for _ in range(3)]
        print(LABEL,name,{k:int(statistics.median(x[k] for x in R)) for k in ('html','fcp','dcl','load','ready','long','maxlong')},'app' ,R[0]['app'])
