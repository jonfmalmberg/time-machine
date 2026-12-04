"""Step 3b: an artist title that leads to a disambiguation page is followed to the one entry on that page that the
page itself describes as a singer, band or group. If none or more than one does, the artist stays ambiguous."""
import json, re, urllib.parse
from lib import _get
A = json.load(open('articles.zh.json', encoding='utf-8'))
MUS = re.compile(r'歌手|歌星|樂隊|乐队|樂團|乐团|組合|组合|唱作|音樂人|音乐人|饒舌|说唱|團體|团体')
res = {}
for k, v in A.items():
    if not v.get('title') or not v.get('disambig'): continue
    cands = []
    for line in v['text'].split('\n'):
        if not line.lstrip().startswith('*'): continue
        m = re.search(r'\[\[([^\[\]|#]+)(?:\|[^\]]*)?\]\]', line)
        # the entry must be the name itself with a qualifier ("陳琳 (歌手)"), not another article the line mentions,
        # and not a record or someone in another field
        if m and MUS.search(line) and (k.split(' (')[0] in m.group(1) or v['title'].split(' (')[0] in m.group(1)) and not re.search(r'專輯|专辑|歌曲|單曲|单曲|運動員|运动员|電影|电影|頒獎|颁奖', m.group(1)):
            cands.append((m.group(1).strip(), line.strip()))
    res[k] = {'page': v['title'], 'candidates': cands}
    if len(cands) == 1:
        t = cands[0][0]
        u = ('https://zh.wikipedia.org/w/api.php?action=query&format=json&formatversion=2&redirects=1&converttitles=1'
             '&prop=revisions|pageprops&rvprop=content&rvslots=main&titles=%s') % urllib.parse.quote(t)
        g = _get(u)
        if g is None: print('fetch failed', t); continue
        d = json.loads(g); p = d['query']['pages'][0]
        if p.get('missing'): continue
        A[k] = {'title': p['title'], 'disambig': 'disambiguation' in (p.get('pageprops') or {}), 'langlinks': {},
                'text': p['revisions'][0]['slots']['main']['content'], 'via_disambiguation': v['title'], 'disambig_line': cands[0][1]}
json.dump(A, open('articles.zh.json', 'w', encoding='utf-8'), ensure_ascii=False)
json.dump(res, open('disambiguation.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
for k, r in res.items(): print(k, len(r['candidates']), [c[0] for c in r['candidates']][:4])
