"""Small helpers for H38: raw wikitext (to find pages and sections) and the rendered page via the check script's own fetch."""
import json, os, sys, time, urllib.parse, urllib.request
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'tools'))
from check_evidence import fetch, text_of, norm  # noqa
UA = 'time-machine-evidence-check/1 (+https://github.com/jonfmalmberg/time-machine)'
_last = [0]
def raw(title, lang='zh'):
    d = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '.cache', 'h38raw'); os.makedirs(d, exist_ok=True)
    p = os.path.join(d, urllib.parse.quote(lang + ':' + title, safe='')[:200])
    if os.path.exists(p): return open(p, encoding='utf-8').read()
    w = 1.1 - (time.time() - _last[0])
    if w > 0: time.sleep(w)
    u = 'https://%s.wikipedia.org/w/index.php?title=%s&action=raw' % (lang, urllib.parse.quote(title))
    try:
        with urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': UA}), timeout=25) as r: t = r.read().decode('utf-8')
    except urllib.error.HTTPError as e: t = '' if e.code == 404 else None
    _last[0] = time.time()
    if t is None: return None
    open(p, 'w', encoding='utf-8').write(t); return t
def url(title, lang='zh'):
    return 'https://%s.wikipedia.org/wiki/%s' % (lang, urllib.parse.quote(title.replace(' ', '_')))
