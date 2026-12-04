"""Step 3: for every artist title (the linked article, else the shown name), the current zh article's raw text,
fetched 50 titles a request through the API (redirects and zh script variants followed). The same text is what
https://zh.wikipedia.org/wiki/<title>?action=raw returns, which is the address recorded as evidence."""
import json, sys, urllib.parse
from lib import _get, CACHE
import os
cred = json.load(open('credits.json', encoding='utf-8'))
lang = sys.argv[1] if len(sys.argv) > 1 else 'zh'
want = []
if lang == 'zh':
    for c in cred:
        for p in c['parts']:
            t = p['link'] or p['shown']
            if t not in want: want.append(t)
else:
    want = json.load(open('want.%s.json' % lang, encoding='utf-8'))
out = json.load(open('articles.%s.json' % lang, encoding='utf-8')) if os.path.exists('articles.%s.json' % lang) else {}
todo = [t for t in want if t not in out]
for i in range(0, len(todo), 50):
    chunk = todo[i:i + 50]
    u = ('https://%s.wikipedia.org/w/api.php?action=query&format=json&formatversion=2&redirects=1&converttitles=1'
         '&prop=revisions|pageprops|langlinks&rvprop=content&rvslots=main&lllimit=max&titles=%s') % (lang, urllib.parse.quote('|'.join(chunk)))
    t = _get(u)
    if t is None: print('fetch failed at', i); break
    d = json.loads(t)
    q = d.get('query', {})
    m = {}
    for k in ('normalized', 'converted', 'redirects'):
        for x in q.get(k, []): m[x['from']] = x['to']
    pages = {p['title']: p for p in q.get('pages', [])}
    for title in chunk:
        x = title
        for _ in range(4):
            if x in m: x = m[x]
        p = pages.get(x)
        if not p or p.get('missing') or p.get('invalid'):
            out[title] = {'title': None}; continue
        ll = {l['lang']: l['title'] for l in p.get('langlinks', []) if l['lang'] in ('en', 'zh', 'ja', 'ko', 'ms')}
        out[title] = {'title': p['title'], 'disambig': 'disambiguation' in (p.get('pageprops') or {}),
                      'langlinks': ll, 'text': p['revisions'][0]['slots']['main']['content'] if p.get('revisions') else ''}
    # langlinks may be continued; good enough for en which is near the front alphabetically? lllimit=max covers 500 across the batch
    print(i + len(chunk), '/', len(todo))
    json.dump(out, open('articles.%s.json' % lang, 'w', encoding='utf-8'), ensure_ascii=False)
print('have', sum(1 for v in out.values() if v.get('title')), 'of', len(out))
