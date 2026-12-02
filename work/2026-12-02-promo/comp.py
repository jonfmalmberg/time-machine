import os
from playwright.sync_api import sync_playwright
S=os.path.dirname(os.path.abspath(__file__)); os.makedirs(S+'/fr',exist_ok=True)
with sync_playwright() as pw:
    b=pw.chromium.launch(); p=b.new_context(viewport={'width':1080,'height':1920}).new_page()
    p.goto('file://'+S+'/comp.html'); p.wait_for_timeout(500)
    for i in range(929):
        p.evaluate("i=>__set(i)",i); p.screenshot(path=f'{S}/fr/{i:04d}.jpg',type='jpeg',quality=92)
    b.close()
