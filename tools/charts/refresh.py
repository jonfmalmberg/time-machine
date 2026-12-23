#!/usr/bin/env python3
"""Reads the year's charts again and brings the library's lists up to date. Run it a few times a year, and in January for the year before.

    python3 tools/charts/refresh.py 2026            says what would change
    python3 tools/charts/refresh.py 2026 --write    writes data/songs, artists, evidence and links/c

The pages are the ones the library already uses: every Wikipedia list page behind an earlier year's list, with the year
changed. A year-end chart takes the place of a list of number ones. Entries from other sources in the same year stay.
New songs arrive without sound, artwork or genre; tools/library gives them those on its next run, and until then the page
looks each one up when it is played."""

import sys, os, re, json, glob, time, collections, urllib.parse

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(os.path.dirname(HERE), 'library')]
import wiki, rows as R
from common import rows as records, dump, norm, key, new_id, REPO

Y = int(sys.argv[1])
WRITE = '--write' in sys.argv
TODAY = time.strftime('%Y-%m-%d')
wiki.CACHE = os.path.join(REPO, '.cache', 'wiki-' + TODAY)
songs = {r['id']: r for r in records('data/songs/*.json')}
arts = {r['id']: r for r in records('data/artists/*.json')}
ev = {r['id']: r for r in records('data/evidence/*.json')}
used = collections.Counter(
    e
    for f in glob.glob(REPO + '/data/links/c/*/*.json')
    for r in json.load(open(f, encoding='utf-8'))
    if r['scope'][-4:].isdigit() and int(r['scope'][-4:]) >= Y - 3
    for e in r.get('evidence') or []
)
titles = {f'Billboard Year-End Hot 100 singles of {Y}'}
for e in used:
    t = ev.get(e, {}).get('title', '')
    if not t.startswith('Wikipedia: ') or 'en.wikipedia.org' not in ev[e]['url']:
        continue
    t = t[11:]
    if re.search(r'\b\d{3}0s\b', t):
        if f'{Y // 10 * 10}s' in t:
            titles.add(t)
    elif len(re.findall(r'\b20\d\d\b', t)) == 1:
        titles.add(re.sub(r'\b20\d\d\b', str(Y), t))
got, none = [], []
for t in sorted(titles):
    try:
        r, _ = wiki.rows_of(t)
    except Exception as x:
        r = []
        print('  could not read', t, repr(x)[:80])
    r = [x for x in r if x['year'] == Y]
    got += r
    if not r:
        none.append(t)
C, skip = R.candidates(got)
print(
    len(titles), 'pages,', len(got), 'rows,', len(C), 'entries; nothing on', len(none), 'pages:', '; '.join(none)[:900]
)
print('left out', dict(skip))

byname = collections.defaultdict(list)
n = collections.Counter(c['artist'] for s in songs.values() for c in s['credits'])
for a, r in arts.items():
    for x in {r['name'], r.get('alias') or ''}:
        if x:
            byname[norm(x)].append(a)
who = lambda x: max(byname.get(norm(x), []), key=lambda a: n[a], default=None)
new_a = {}


def artist(name):
    a = who(name)
    if a:
        return a
    k = new_id('a', 'name', norm(name))
    arts.setdefault(k, {'id': k, 'name': name})
    new_a[k] = name
    byname[norm(name)].append(k)
    return k


def credits(text):
    """One act, or the acts a credit names: split at "feat." always, at commas and ampersands only where the parts are known acts."""
    text = re.sub(r'\s*/\s*', ', ', text).strip(' ,')
    if who(text):
        return [{'artist': who(text), 'role': 'main'}]
    m = re.split(r'\s+(?:feat\.?|ft\.?|featuring|with)\s+', text, flags=re.I)
    out = []
    for i, part in enumerate(m):
        P = (
            [part]
            if who(part)
            else [x for x in re.split(r'\s*,\s*(?:and\s+)?|\s+(?:&|and|x|×|y|e|og|och|und|et)\s+', part) if x]
        )
        if len(P) > 1 and sum(bool(who(x)) for x in P) < max(1, len(P) - 1):
            P = [part]
        out += [{'artist': artist(x), 'role': 'featured' if i else 'main'} for x in P]
    return out


ix = collections.defaultdict(list)
for k, s in songs.items():
    for c in s['credits']:
        ix[(c['artist'], key(s['title']))].append(k)
new_s = {}


def keep(k):
    """A song on a chart is one of our own from now on: the next library run may not drop it."""
    songs[k].pop('added', None)
    for c in songs[k]['credits']:
        arts[c['artist']].pop('added', None)


def song(title, credit):
    cr = credits(credit)
    for c in cr:
        L = ix.get((c['artist'], key(title)))
        if L:
            k = max(L, key=lambda k: (songs[k].get('added') != 'catalogue', len(songs[k]['credits'])))
            keep(k)
            return k
    k = new_id('s', 'chart', cr[0]['artist'], key(title))
    r = {
        'id': k,
        'title': title,
        'credits': list({c['artist']: c for c in reversed(cr)}.values())[::-1],
        'released': {'year': Y, 'source': 'first list'},
    }
    if len(r['credits']) > 1:
        r['credit_text'] = credit
    songs[k] = new_s[k] = r
    keep(k)
    for c in cr:
        ix[(c['artist'], key(title))].append(k)
    return k


S = collections.defaultdict(list)
for r in C:
    S[r['cc']].append(r)
ev_url = {}
for e, r in ev.items():
    if 'text' not in r and r.get('title'):
        ev_url.setdefault(urllib.parse.unquote(r['url']), e)


def source(r):
    u = urllib.parse.unquote(r['url'])
    if u not in ev_url:
        k = new_id('e', u)
        ev[k] = {'id': k, 'title': 'Wikipedia: ' + r['page'], 'url': r['url']}
        ev_url[u] = k
    ev[ev_url[u]]['read'] = TODAY
    return ev_url[u]


CHART = {'weekly number ones', 'weekly top ten', 'year-end chart'}
for cc, L in sorted(S.items()):
    kinds = collections.Counter(r['kind'] for r in L)
    end = [r for r in L if r['kind'] == 'year-end']
    top = [r for r in L if r['kind'] == 'top ten']
    one = [r for r in L if r['kind'] == 'number one']
    pick = sorted(end, key=lambda r: r['pos']) if len(end) >= 15 else top if len(top) >= 15 else one or end or top
    if pick is one and all('weeks' in r for r in one):
        pick = sorted(one, key=lambda r: -r['weeks'])
    lead = {(r['artist'], r['title']): r for r in one}
    out = []
    seen = set()
    if len(pick) < 5:
        print('  ', cc, 'only', len(pick))
        continue
    for r in pick:
        k = song(r['title'], r['artist'])
        if k in seen:
            continue
        seen.add(k)
        l = {
            'song': k,
            'scope': f'c:{cc}:{Y}',
            'role': 'charted',
            'rank': len(out) + 1,
            'evidence': [source(r)],
            'quote': r['title'],
            'check': {'result': 'found', 'date': TODAY},
        }
        if r['kind'] == 'year-end':
            l['chart_pos'] = r['pos']
            l['chart'] = 'year-end chart'
        elif r['kind'] == 'top ten':
            l['chart'] = 'weekly top ten'
        else:
            l['peak'] = 1
            l['chart'] = 'weekly number ones'
        for q in (r, lead.get((r['artist'], r['title']))):
            if q and q.get('weeks') and q['kind'] == 'number one':
                l['weeks'] = q['weeks']
                l['peak'] = 1
        out.append(l)
    p = f'{REPO}/data/links/c/{cc}/{Y // 10 * 10}.json'
    old = json.load(open(p, encoding='utf-8')) if os.path.exists(p) else []
    same = [r for r in old if r['scope'] == f'c:{cc}:{Y}']
    stay = [r for r in same if r.get('chart') not in CHART and r['song'] not in seen]
    for i, r in enumerate(stay):
        r['rank'] = len(out) + 1 + i
    print(
        f'   {cc} {len(same)} -> {len(out) + len(stay)}',
        dict(kinds),
        '|',
        '; '.join(
            f'{songs[l["song"]]["title"]} – {", ".join(arts[c["artist"]]["name"] for c in songs[l["song"]]["credits"])}'
            for l in out[:3]
        ),
    )
    if WRITE:
        dump(p, [r for r in old if r['scope'] != f'c:{cc}:{Y}'] + out + stay)
print('new songs', len(new_s), 'new artists', len(new_a), list(new_a.values())[:40])
if WRITE:
    for d, recs in (('songs', songs), ('artists', arts), ('evidence', ev)):
        B = collections.defaultdict(list)
        for r in recs.values():
            B[r['id'][2]].append(r)
        for b, L in B.items():
            dump(f'{REPO}/data/{d}/{b}.json', sorted(L, key=lambda r: r['id']))
