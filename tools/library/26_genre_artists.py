"""Who plays a genre that listeners' tags do not know: Wikidata (CC0) says of many artists which genre they belong to, and a genre's own
Wikipedia article names the people who made it. Run after step 4 and before step 20, which uses it for the genres of one country or
region; what the whole world plays is known well enough from tags.

Writes genre_artists.jsonl: [MusicBrainz artist, genre of our tree, "wikidata" or "article"]. "article": the genre's article links to
the artist's, and the artist is from a country where the genre is at home. Resumable: genre_pages.json keeps what was read; "write" as the only word
reads no more and writes with that."""

import collections, http.client, json, os, sys, time, urllib.error, urllib.parse, urllib.request

from common import *

AGENT = {'User-Agent': 'WorldMusicTimeMachine/2.0 (https://github.com/jonfmalmberg/time-machine)'}
at = lambda f: os.path.join(CACHE, f)


def ask(u, data=None):
    for tries in range(9):
        try:
            return json.load(urllib.request.urlopen(urllib.request.Request(u, data=data, headers=AGENT), timeout=120))
        except (OSError, http.client.HTTPException, ValueError) as e:
            wait = int(getattr(e, 'headers', None) and e.headers.get('Retry-After') or 8 * (tries + 1))
            print('again in', wait, 's', str(e)[:80], flush=True)
            time.sleep(wait)


G = json.load(open(os.path.join(REPO, 'data', 'genres.json'), encoding='utf-8'))
# ---- the genres' articles: the one we name as the source, or the one of that name, if Wikidata calls it a genre or a tradition ----
STORY = json.load(open(os.path.join(REPO, 'data', 'stories.json'), encoding='utf-8'))
ways = {}  # genre -> titles its article may have, the likeliest first
for g in G:
    u = (g.get('source') or {}).get('page') or ''
    L = [urllib.parse.unquote(u[30:].split('#')[0])] if u.startswith('https://en.wikipedia.org/wiki/') else []
    L += [s for s in STORY.get(g['id'], {}).get('src', [])[:1] if s[2:3] != ':']
    for n in dict.fromkeys(
        x.strip()
        for a in (g['name'], *(g.get('aliases') or []))
        for x in (re.sub(r'\(.*?\)', '', a), *re.findall(r'\(([^()]+)\)', a))
    ):
        if len(n) > 2:
            L += [n + ' music', n, n + ' (music)', n + ' (music genre)', n + ' (genre)']
    ways[g['id']] = list(dict.fromkeys(x.replace('_', ' ')[:1].upper() + x.replace('_', ' ')[1:] for x in L))[:14]
API = 'https://en.wikipedia.org/w/api.php?format=json&formatversion=2&action=query&redirects=1&maxlag=5&'
known = json.load(open(at('genre_pages.json'))) if os.path.exists(at('genre_pages.json')) else {}
item = known.setdefault('item', {})  # title -> [number at Wikidata, the article's title]
links = known.setdefault('links', {})  # article -> numbers of what it links to
kind = known.setdefault('kind', {})  # number -> whether it is a kind of music
save = lambda: json.dump(known, open(at('genre_pages.json'), 'w'))
todo = [t for t in dict.fromkeys(x for L in ways.values() for x in L) if t not in item]
print('genres', len(G), 'titles to look up', len(todo), flush=True)
for i in range(0, len(todo), 50):
    j = ask(API + urllib.parse.urlencode({'prop': 'pageprops', 'titles': '|'.join(todo[i : i + 50])}))
    if not j or 'query' not in j:
        continue
    q = j['query']
    to = {r['from']: r['to'] for r in q.get('normalized', []) + q.get('redirects', [])}
    have = {
        p['title']: p['pageprops']['wikibase_item']
        for p in q['pages']
        if 'wikibase_item' in p.get('pageprops', {}) and 'disambiguation' not in p['pageprops']
    }
    for t in todo[i : i + 50]:
        x = t
        for _ in range(3):
            x = to.get(x, x)
        item[t] = [have.get(x), x]
    if i % 500 == 0:
        save()
        print(i, flush=True)
    time.sleep(2)
save()
SPARQL = 'https://query.wikidata.org/sparql'
sparql = lambda q: ask(SPARQL, urllib.parse.urlencode({'query': q, 'format': 'json'}).encode())
new = sorted({v[0] for v in item.values() if v[0] and v[0] not in kind})
for i in range(0, len(new), 200):
    L = ' '.join('wd:' + x for x in new[i : i + 200])
    # a genre of music, a kind of folk music, a dance and its music, a tradition
    j = sparql(
        'SELECT DISTINCT ?g WHERE { VALUES ?g { %s } ?g wdt:P31/wdt:P279* ?k . VALUES ?k { wd:Q188451 wd:Q1640824 wd:Q15975575 } }'
        % L
    )
    if not j:
        continue
    yes = {b['g']['value'].rsplit('/', 1)[1] for b in j['results']['bindings']}
    for x in new[i : i + 200]:
        kind[x] = x in yes
    time.sleep(1)
save()
own = {}  # number at Wikidata -> genre
title = {}
for first in (True, False):  # what we name as the source comes before what only has the name
    for g in G:
        g = g['id']
        if g in title:
            continue
        for t in ways[g][:1] if first else ways[g]:
            q, x = item.get(t) or (None, '')
            if q and kind.get(q) and q not in own:
                own[q], title[g] = g, x
                break
print('with an article', len(title), 'without', [g['id'] for g in G if g['id'] not in title], flush=True)

# ---- Wikidata: everyone of whom it says so ----
told = known.setdefault('told', {})  # number at Wikidata -> the artists it says it of
Q = 'SELECT ?g ?mb WHERE { VALUES ?g { %s } ?a wdt:P136 ?g ; wdt:P434 ?mb }'
items = sorted(q for q in own if q not in told)
for i in range(0, len(items), 25):
    j = sparql(Q % ' '.join('wd:' + x for x in items[i : i + 25]))
    if j:
        told.update({q: [] for q in items[i : i + 25]})
        for b in j['results']['bindings']:
            told[b['g']['value'].rsplit('/', 1)[1]].append(b['mb']['value'])
        save()
    time.sleep(1)
found = {(m, g, 'wikidata') for q, g in own.items() for m in told.get(q, ())}
print('from Wikidata', len(found), 'artists of', len({g for _, g, _ in found}), 'genres', flush=True)

# ---- the articles' own links, for genres that few artists are known of ----
KEEP = json.load(open(at('c1_artists.json')))
n = collections.Counter(g for m, g, _ in found if m in KEEP)
songs = collections.Counter(g for r in rows('data/media/*.json') for g in r.get('g') or ())
few = sorted((songs[g], t) for g, t in title.items() if songs[g] < 60 and t not in links)  # the emptiest first
if 'write' in sys.argv:  # with what has been read so far
    few = []
print('articles to read', len(few), flush=True)
for k, (_, t) in enumerate(few, 1):
    L, more = [], {}
    while True:
        j = ask(
            API
            + urllib.parse.urlencode(
                {
                    'generator': 'links',
                    'gplnamespace': 0,
                    'gpllimit': 'max',
                    'prop': 'pageprops',
                    'ppprop': 'wikibase_item',
                    'titles': t,
                    **more,
                }
            )
        )
        if not j:
            break
        L += [p['pageprops']['wikibase_item'] for p in j.get('query', {}).get('pages', []) if p.get('pageprops')]
        more = j.get('continue')
        if not more:
            break
        time.sleep(1)
    links[t] = sorted(set(L))
    save()
    if k % 10 == 0:
        print(k, 'read', flush=True)
    time.sleep(1.5)
save()

mb = {}  # an artist's number at Wikidata -> at MusicBrainz, which keeps the links itself
num = {v[0]: m for m, v in KEEP.items()}
url = {}
for l in open(DUMP + 'url', encoding='utf-8'):
    if 'wikidata.org/wiki/Q' in l:
        r = l.split('\t', 3)
        url[r[0]] = r[2].rsplit('/', 1)[1]
for l in open(DUMP + 'l_artist_url', encoding='utf-8'):
    r = l.split('\t', 4)
    if r[3] in url and int(r[2]) in num:
        mb[url[r[3]]] = num[int(r[2])]
home = collections.defaultdict(set)
for g in G:
    if (g.get('origin') or {}).get('country'):
        home[g['id']].add(g['origin']['country'])
for r in rows('data/presence.json'):
    if r['kind'] in ('birth', 'peak', 'origin') and len(r['place']) == 2:
        home[r['genre']].add(r['place'])
for g, t in title.items():
    for q in links.get(t) or ():
        m = mb.get(q)
        if m and KEEP[m][2] in home[g] and (m, g, 'wikidata') not in found:
            found.add((m, g, 'article'))
with open(at('genre_artists.jsonl'), 'w') as f:
    for r in sorted(found):
        f.write(json.dumps(r) + '\n')
print('done', collections.Counter(w for *_, w in found))
