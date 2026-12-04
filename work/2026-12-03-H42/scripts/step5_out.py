"""Step 5: decide each artist from read.json and write origins.json, sources.json and unverified.json.
  identity: an artist the chart page links is taken to be that article; an artist looked up by name (or through a
            disambiguation page) is accepted only if the article's lead describes a musician.
  country:  person -> birthplace; group -> infobox 出身地, else "來自…", else the lead's place.
            When neither is found: the place the lead names them a singer of (basis says so).
  based:    the place(s) the lead names them a singer/group of, kept where it differs from country."""
import json, re, time, urllib.parse, collections, sys
sys.path.insert(0, 'scripts')
from lib import raw_url

R = json.load(open('read.json', encoding='utf-8'))
cred = json.load(open('credits.json', encoding='utf-8'))
A = json.load(open('articles.zh.json', encoding='utf-8'))
manual = json.load(open('manual.json', encoding='utf-8')) if __import__('os').path.exists('manual.json') else {}
READ = '2026-12-03'
# read by eye: the lead's place here is not where they are a singer of
DROP_BASED = {'茜拉': '"活跃于中国音乐市场的马来语艺术家": active in the Chinese market, not a singer of China'}
MUSIC = re.compile(r'歌手|歌星|唱作|音樂|音乐|組合|组合|樂隊|乐队|樂團|乐团|團體|团体|男團|女團|男团|女团|饒舌|说唱|說唱|歌唱|DJ|偶像|唱片騎師|唱片骑师|鋼琴家|钢琴家|女高音')
WORK = re.compile(r'^《|^[^，。]{0,12}(?:是一部|是一個|為一個|为一个)[^，。]{0,20}(?:節目|节目|電影|电影|選秀|选秀|真人秀|動畫|动画)|虛構角色|虚构角色')

dec = {}
for key, r in R.items():
    d = {'key': key}
    dec[key] = d
    if key in manual:
        d.update(manual[key]); continue
    if r.get('result'):
        d['result'] = r['result']; d['reason'] = r.get('reason') or ('no zh Wikipedia article at this title' if r['result'] == 'no article' else '')
        continue
    via = A.get(key, {}).get('via_disambiguation')
    if via: d['identity'] = 'through the disambiguation page %s, whose entry for it says: %s' % (via, A[key].get('disambig_line', ''))
    elif r['how'] == 'by name': d['identity'] = 'looked up by name (the chart page does not link it)'
    else: d['identity'] = 'linked from the chart page'
    lead = r.get('lead', '')
    if (r['how'] == 'by name' or via) and not (r['music'] and (r.get('based') or r['names_song'])):
        d['result'] = 'ambiguous'; d['reason'] = 'looked up by name; the article found is not about a musician: ' + lead[:60]; continue
    if WORK.search(lead[:60]) and not r.get('based'):
        d['result'] = 'not an artist'; d['reason'] = 'the linked article is about a programme, film or character: ' + lead[:60]; continue
    o, b = r.get('origin'), r.get('based')
    if o:
        d.update(country=o['country'] if r['kind'] == 'person' or len(o['all']) == 1 or o['basis'].startswith('infobox') else o['all'],
                 basis=o['basis'], quote=o['quote'])
    elif b:
        d.update(country=b['country'] if len(b['all']) == 1 else b['all'], basis='lead sentence (no birthplace found)' if r['kind'] == 'person' else b['basis'], quote=b['quote'])
    else:
        d['result'] = 'not found'; d['reason'] = 'the article gives no birthplace, origin or place in its lead that the reading rules recognise: ' + lead[:60]; continue
    d['kind'] = r['kind']
    if b and key in DROP_BASED: b = None
    if b and b['quote'] != d['quote']:
        bc = b['all'] if len(b['all']) > 1 else b['country']
        if bc != d['country']:
            d['based'] = bc; d['based_quote'] = b['quote']
    d['title'] = r['title']
    if not r['music']: d['note'] = 'linked from the chart page; the lead does not call them a musician: ' + lead[:60]

origins, unver, claims, seen = [], [], [], set()
for c in cred:
    for p in c['parts']:
        key = p['link'] or p['shown']
        d = dec[key]
        if d.get('result'):
            unver.append({'credit': c['credit'], 'artist': p['shown'], 'article': R[key].get('title'), 'result': d['result'], 'reason': d['reason'],
                          'url': raw_url(R[key]['title']) if R[key].get('title') else None, 'tried': ['zh']})
            continue
        url = raw_url(d['title'])
        rec = {'credit': c['credit'], 'artist': p['shown'], 'article': d['title'], 'kind': d['kind'], 'country': d['country'], 'basis': d['basis'],
               'url': url, 'quote': d['quote'], 'identity': d['identity']}
        if 'based' in d: rec['based'] = d['based']; rec['based_quote'] = d['based_quote']
        if 'note' in d: rec['note'] = d['note']
        rec['read'] = READ
        origins.append(rec)
        for kind, q, cc, basis in (('origin', d['quote'], d['country'], d['basis']), ('based', d.get('based_quote'), d.get('based'), 'lead sentence')):
            if q and (url, q) not in seen:
                seen.add((url, q))
                claims.append({'url': url, 'quote': q, 'artist': p['shown'], 'title': '', 'kind': kind, 'basis': basis, 'country': cc, 'read': READ})

def dump(o, f):
    with open(f, 'w', encoding='utf-8') as fh:
        fh.write('[\n' + ',\n'.join(json.dumps(x, ensure_ascii=False) for x in o) + '\n]\n')
dump(origins, 'origins.json'); dump(unver, 'unverified.json')
json.dump({'H42': claims}, open('sources.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
arts = {r['article'] for r in origins}
print('origin records', len(origins), 'distinct articles', len(arts), 'claims', len(claims), 'unverified records', len(unver))
print(collections.Counter(d.get('result', 'found') for d in dec.values()))
