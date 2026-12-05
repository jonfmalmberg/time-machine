#!/usr/bin/env python3
"""H47 step 1: fetch the rendered HTML of the pages read (MediaWiki parse API), into .cache/wiki/ beside the pages
tools/wiki_charts.py caches, and the page text that tools/check_evidence.py reads (its own cache).
  python3 work/2026-12-05-H47/fetch.py      (from the repository root)"""
import json, os, re, sys, time, urllib.error, urllib.parse, urllib.request
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, os.path.join(ROOT, 'tools'))
import wiki_charts as W                                    # noqa: E402
from check_evidence import fetch                           # noqa: E402

PAGES = json.load(open(os.path.join(HERE, 'pages.json'), encoding='utf-8'))

def cache_name(host, title):
    return os.path.join(W.CACHE, re.sub(r'[^\w.-]+', '_', (host.split('.')[0] + '_' + title)) + '.html')

def parse_html(host, title):
    p = cache_name(host, title)
    if os.path.exists(p): return open(p, encoding='utf-8').read()
    q = urllib.parse.urlencode(dict(action='parse', page=title, prop='text', redirects='1', formatversion='2', format='json'))
    for attempt in range(6):                       # the API answers 429 when asked too fast: wait and ask again
        try:
            with urllib.request.urlopen(urllib.request.Request('https://%s/w/api.php?%s' % (host, q), headers=W.UA), timeout=60) as r:
                t = json.load(r)['parse']['text']; break
        except urllib.error.HTTPError as e:
            if e.code != 429 or attempt == 5: raise
            time.sleep(10 * (attempt + 1))
    os.makedirs(W.CACHE, exist_ok=True); open(p, 'w', encoding='utf-8').write(t); time.sleep(1.2)
    return t

def url_of(host, title):
    return 'https://%s/wiki/%s' % (host, urllib.parse.quote(title.replace(' ', '_')))

if __name__ == '__main__':
    for host, titles in PAGES.items():
        for t in titles:
            h = parse_html(host, t); m, body = fetch(url_of(host, t))
            print(host, t, len(h), m.get('status'), len(body))
