"""Build the 'Made there' seed list for every year of the chosen countries, by calling the built page's own functions.

Run from the repository root after python3 build.py:  python3 work/2026-12-09-H44/survey.py
Writes work/2026-12-09-H44/survey.json: per country and year, what the page's prompt gives in Made there mode for that
single year (stPrompt(), the function behind the playlist panel): the seed list, where the year list's own songs end
(`own`), the kind of list (`era`), and whether the page fitted the request to another year (`fitted`).
"""
import json, os, sys
from playwright.sync_api import sync_playwright

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
PAGE = 'file://' + os.path.join(ROOT, 'dist', 'index.html')
ISOS = sys.argv[1].split(',') if len(sys.argv) > 1 else ['CN', 'US', 'ID', 'NG', 'BR', 'MX']
JS = """(iso)=>{ const out={}; const ys=Object.keys(YEARL[iso]||{}).map(Number).sort((a,b)=>a-b);
  for(const y of ys){ setPlace({k:'cty',iso}); setYear(y); setStay(0); FPL='made'; PMODE='home'; STSKIP=null; STROLE=null;
    const P=stPrompt(); const F=P.fitted||{};
    out[y]={era:P.era, own:P.own, fitted:F.fit?[F.y0,F.y1]:null, yearHome:(YEARL[iso][y].songs||[]).filter(s=>s[3]==='home').length,
      seeds:P.seeds.slice(0,16).map(x=>[x[0],x[1]])}; }
  return out; }"""
with sync_playwright() as pw:
    b = pw.chromium.launch(); p = b.new_page(viewport={'width': 1280, 'height': 800})
    errs = []; p.on('pageerror', lambda e: errs.append(str(e)))
    p.route('**/*', lambda r: r.continue_() if r.request.url.startswith('file:') else r.abort())
    p.goto(PAGE, wait_until='domcontentloaded'); p.wait_for_timeout(1500)
    res = {iso: p.evaluate(JS, iso) for iso in ISOS}
    b.close()
json.dump(res, open(os.path.join(os.path.dirname(__file__), 'survey.json'), 'w'), ensure_ascii=False, indent=1)
print('errors:', errs[:3])
for iso, Y in res.items():
    print(iso, ' '.join(f"{y}:{v['yearHome']}/{v['own']}{'*' if v['fitted'] and v['fitted']!=[int(y),int(y)] else ''}{'' if v['era']=='year' else '('+str(v['era'])+')'}" for y, v in Y.items()))
