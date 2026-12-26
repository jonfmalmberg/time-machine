"""Where the artists are from whom no catalogue places: by the lists people make of their own country's music, by the codes of the recordings, by
the language of their songs and by what they play.

    python3 64_homes.py ask        asks Wikidata for those without a home by their numbers at Deezer, Apple and Spotify
    python3 64_homes.py            says how far this can be trusted, who would get a home, and who would move
    python3 64_homes.py --write

The lists that steps 50 and 51 read name 300,000 artists by their number at Deezer. Each has been put into so many lists of so many countries'
music, and the first two letters of a recording's code (ISRC) say in which country the code was given out. None of it says for certain where
somebody is from: a Belgian band is in Dutch lists, and half of the world releases through a company in France. So every kind of evidence is
tried first on the artists whose country MusicBrainz knows: codes from Brazil with songs in Portuguese, forró by itself, a name in Hebrew letters.
Only what is right about them 92 times in 100 at the least, however few they are, places anybody, and only where nothing else that can
be trusted says another country. The first lines show how often this is right for artists it has not learned from. An artist placed
this way is marked `placed: lists`. Where Wikidata knows somebody by the number of a service, what it says comes first.

Where the songs of one entry are by two people of one name, and the lists of two countries say so, the second gets an entry of his own.

An artist who has no number at MusicBrainz and was placed by the crude count of step 50 moves where the evidence is for another
country. Run after step 52; the raw lists stay in TM_CACHE."""

import collections, glob, json, math, os, sys, time, urllib.parse, urllib.request, zlib
from common import *
from roman import script

WRITE = '--write' in sys.argv
SURE = 0.92
# Letters of a code that are not the country's own, and those that are given out to people from anywhere.
SAME = {'BX': 'BR', 'BC': 'BR', 'BK': 'BR', 'UK': 'GB', 'GX': 'GB', 'FX': 'FR', 'KS': 'KR', 'SU': 'RU', 'YU': 'RS'}
SAME |= dict.fromkeys(('QM', 'QZ', 'QT', 'QN'), 'US') | dict.fromkeys(('TC', 'CB', 'ZZ', 'DG', 'CP', 'ZB'), '')


def heard():
    """{track: artist's number}, {number: name}, {number: how many codes of which country}, {number: how many people's lists of which country}"""
    who, name, home = {}, {}, collections.defaultdict(lambda: collections.defaultdict(set))
    code = collections.defaultdict(set)
    for d in ('lists', 'lists/g'):
        for f in glob.glob(os.path.join(CACHE, d, '*.json')):
            cc = os.path.basename(f)[:-5]
            for l in json.load(open(f, encoding='utf-8')):
                for r in l['t']:
                    if r[2]:
                        who[r[0]], name[r[2]] = r[2], r[3]
                        if r[6]:
                            code[r[2]].add(r[6])
                        if d == 'lists':
                            home[r[2]][cc].add(l['u'])
    lands = {}
    for a, X in code.items():
        c = collections.Counter(SAME.get(x[:2].upper(), x[:2].upper()) for x in X)
        c.pop('', None)
        lands[a] = c
    return who, name, lands, {a: collections.Counter({k: len(v) for k, v in H.items()}) for a, H in home.items()}


AT = os.path.join(CACHE, 'wd_home_numbers.jsonl')
NUMBER = {'deezer': 'P2722', 'apple': 'P2850', 'spotify': 'P1902'}
# country of origin; place of formation; place of birth; nationality
WAYS = {
    'o': 'wdt:P495/wdt:P297',
    'f': 'wdt:P740/wdt:P17/wdt:P297',
    'b': 'wdt:P19/wdt:P17/wdt:P297',
    'n': 'wdt:P27/wdt:P297',
}


def ask(need):
    """need: {our artist: {service: number}}. One line for each asked: {id, c, how}."""
    have = {j['id'] for j in lines('wd_home_numbers.jsonl')}
    ways = ' UNION '.join('{ ?a %s ?c . BIND("%s" AS ?k) }' % (p, k) for k, p in WAYS.items())
    with open(AT, 'a', encoding='utf-8') as out:
        for service, prop in NUMBER.items():
            L = [(a, str(n[service])) for a, n in sorted(need.items()) if n.get(service) and a not in have]
            print(service, len(L), flush=True)
            for i in range(0, len(L), 150):
                part = L[i : i + 150]
                q = 'SELECT DISTINCT ?n ?k ?c WHERE { VALUES ?n { %s } ?a wdt:%s ?n . %s }' % (
                    ' '.join('"%s"' % n for _, n in part),
                    prop,
                    ways,
                )
                for tries in range(6):
                    try:
                        r = urllib.request.Request(
                            'https://query.wikidata.org/sparql',
                            data=urllib.parse.urlencode({'query': q, 'format': 'json'}).encode(),
                            headers={
                                'User-Agent': 'WorldMusicTimeMachine/2.0 (https://github.com/jonfmalmberg/time-machine)'
                            },
                        )
                        B = json.load(urllib.request.urlopen(r, timeout=100))['results']['bindings']
                        break
                    except (OSError, ValueError) as e:
                        wait = int(getattr(e, 'headers', None) and e.headers.get('Retry-After') or 10 * (tries + 1))
                        print('again in', wait, 's', str(e)[:80], flush=True)
                        time.sleep(wait)
                else:
                    continue
                H = collections.defaultdict(lambda: collections.defaultdict(set))
                for b in B:
                    H[b['n']['value']][b['k']['value']].add(b['c']['value'])
                for a, n in part:
                    h = H.get(n, {})
                    one = next((k for k in WAYS if len(h.get(k, ())) == 1), None)
                    if one:
                        out.write(json.dumps({'id': a, 'c': next(iter(h[one])), 'how': one}) + '\n')
                        have.add(a)
                out.flush()
                time.sleep(1)


def first(c, share=0.6):
    """What most of them say, and how many."""
    if not c:
        return None, 0
    (k, n) = c.most_common(1)[0]
    return (k if n >= share * sum(c.values()) else None), n


def signs(codes, lists, tongues, plays):
    """Every kind of evidence there is for an artist: [(kind, country it names or nothing where that has to be learned)]."""
    (c, m), (h, n), (t, _), (g, _) = first(codes), first(lists), first(tongues), first(plays, 0.5)
    some = lambda x: '3 or more' if x > 2 else str(x)
    out = []
    if h and h == c:
        out.append((('lists and codes', h), h))
        out.append((('lists and codes at all', 'more' if m > 1 or n > 1 else 'once'), h))
    if h:
        out.append((('lists', h, some(n), c or ''), h))
        out += [(('lists and tongue', h, some(n), t), h)] * bool(t) + [(('lists and genre', h, g), h)] * bool(g)
    if c:
        out.append((('codes', c, some(m), h or ''), c))
        out += [(('codes and tongue', c, t), c)] * bool(t) + [(('codes and genre', c, g), c)] * bool(g)
    if t:
        out += [(('tongue', t), None)] + [(('tongue and genre', t, g), None)] * bool(g)
    if g:
        out.append((('genre', g), None))
    return out


def learn(X, true):
    """{kind: (the country it means, how sure)}: the lower end of what so many right ones among so many allow."""
    N = collections.defaultdict(collections.Counter)
    for a, S in X.items():
        for k, cc in S:
            N[k][true[a] if cc is None else (cc if true[a] == cc else '')] += 1
    out = {}
    for k, C in N.items():
        n, cc = sum(C.values()), max((c for c in C if c), key=C.get, default=None)
        if cc:
            p, z = C[cc] / n, 1
            out[k] = cc, (p + z * z / (2 * n) - z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n))) / (1 + z * z / n)
    return out


def place(S, L):
    """(country, how sure, by what), where nothing that can be trusted speaks against it."""
    T = sorted(((L[k][1], L[k][0], k) for k, _ in S if k in L and L[k][1] >= SURE), key=lambda x: -x[0])
    if not T or any(cc != T[0][1] for _, cc, _ in T):
        return None
    # what is known of the country alone has to make way for a code or a list that names another
    if T[0][2][0] in ('tongue', 'genre', 'tongue and genre') and any(cc and cc != T[0][1] for _, cc in S):
        return None
    return T[0][1], T[0][0], T[0][2]


def apart(songs, arts, media, who, name, lands, lists):
    """Two people of one name under one entry: their songs have two numbers at Deezer, and one of them is in the lists of another country. Those
    songs go to the namesake from there, who is made if the library has none. Returns what changed."""
    G, out = collections.defaultdict(lambda: collections.defaultdict(list)), []
    for s in songs:
        a = s['credits'][0]['artist']
        d = who.get(media.get(s['id'], (None,))[0])
        if d and norm(name[d]) in (norm(arts[a]['name']), norm(arts[a].get('alias', ''))):
            G[a][d].append(s)
    named = collections.defaultdict(list)
    for a, r in arts.items():
        named[norm(r['name']), r.get('country')].append(a)
    for a, D in G.items():
        V = {}
        for d in D if len(D) > 1 else ():
            (c, _), (h, n) = first(lands.get(d)), first(lists.get(d))
            if h and (h == c or n >= 4):
                V[d] = h, n
        if len({v[0] for v in V.values()}) < 2:
            continue
        home = arts[a].get('country') or V[max(V, key=lambda d: len(D[d]))][0]
        for d, (cc, n) in V.items():
            if cc == home or n < 2 or lists[d].get(home, 0) * 3 >= n:
                continue
            L = named[norm(arts[a]['name']), cc]
            b = L[0] if len(L) == 1 else new_id('a', 'deezer', str(d))
            if b not in arts:
                arts[b] = {'id': b, 'name': name[d], 'country': cc, 'placed': 'lists', 'deezer': d, 'added': 'lists'}
            for s in D[d]:
                for x in s['credits']:
                    if x['artist'] == a:
                        x['artist'] = b
                out.append(f'{arts[a]["name"]} {home} → {cc}: {s["title"]}')
    return out


def main():
    arts = {a['id']: a for a in rows('data/artists/*.json')}
    CC = {c['id'] for c in json.load(open(REPO + '/data/countries.json', encoding='utf-8'))}
    media = {m['song']: (m.get('dz'), m.get('lang'), m.get('g')) for m in rows('data/media/*.json')}
    who, name, lands, lists = heard()
    songs = list(rows('data/songs/*.json'))
    other = apart(songs, arts, media, who, name, lands, lists)
    print(len(other), 'songs belong to a namesake')
    for x in other:
        print('  ', x)
    mine, n = collections.defaultdict(collections.Counter), collections.Counter()
    tongues, plays = collections.defaultdict(collections.Counter), collections.defaultdict(collections.Counter)
    for s in songs:
        a = s['credits'][0]['artist']
        n[a] += 1
        d, lang, g = media.get(s['id'], (None, None, None))
        own = script(s['title'])
        if own and own not in ('la', 'cy', 'ar', 'zh'):
            tongues[a][own] += 1
        elif lang:
            tongues[a][lang] += 1
        for x in (g or [])[:1]:
            plays[a][x] += 1
        if (d := who.get(d)) and norm(name[d]) in (norm(arts[a]['name']), norm(arts[a].get('alias', ''))):
            mine[a][d] += 1
    if 'ask' in sys.argv:
        ask(
            {
                a: {
                    'deezer': next((d for d, _ in mine[a].most_common(1)), r.get('deezer')),
                    'apple': r.get('apple'),
                    'spotify': r.get('spotify'),
                }
                for a, r in arts.items()
                if n[a] and not r.get('country')
            }
        )
        return
    X = {}
    for a in n:
        c, h = collections.Counter(), collections.Counter()
        for d, _ in mine[a].most_common(2):
            c += lands.get(d, collections.Counter())
            h += lists.get(d, collections.Counter())
        X[a] = signs(c, h, tongues[a], plays[a])
    true = {
        a: r['country'] for a, r in arts.items() if a in X and r.get('mb') and r.get('country') and not r.get('placed')
    }
    # half of the known artists teach, the other half are placed as if nobody knew them
    half = lambda a: zlib.crc32(a.encode()) % 2
    L = learn({a: X[a] for a in true if half(a)}, true)
    T = [(a, p) for a in true if not half(a) and (p := place(X[a], L))]
    ok = sum(p[0] == true[a] for a, p in T)
    print(
        f'tried on {sum(1 for a in true if not half(a))} known artists: {len(T)} placed, {ok / len(T):.3f} of them right'
    )
    by = collections.defaultdict(lambda: [0, 0])
    for a, p in T:
        by[p[2][0]][0] += p[0] == true[a]
        by[p[2][0]][1] += 1
    for k, (x, m) in sorted(by.items(), key=lambda q: -q[1][1]):
        print(f'   {x / m:.3f} of {m:5d}  {k}')
    L = learn({a: X[a] for a in true}, true)
    placed, moved = [], []
    for j in lines('wd_home_numbers.jsonl'):
        r = arts.get(j['id'])
        if r and not r.get('country') and j['c'] in CC:
            r['country'] = j['c']
            placed.append((n[j['id']], r['name'], ' ' + j['c'], 'wikidata'))
    for a, S in X.items():
        r = arts[a]
        if a in true or not (p := place(S, L)) or p[0] not in CC or r.get('country') == p[0]:
            continue
        if r.get('country') and not r.get('placed') and (r.get('mb') or not p[2][0].startswith('lists')):
            continue
        (moved if r.get('country') else placed).append(
            (n[a], r['name'], (r.get('country') or '') + ' ' + p[0], ' '.join(map(str, p[2])))
        )
        r['country'], r['placed'] = p[0], 'lists'
    print(len(placed), 'artists get a home, with', sum(x[0] for x in placed), 'songs;', len(moved), 'move')
    print(collections.Counter(x[2].strip() for x in placed).most_common(60))
    for Q, m in ((placed, 80), (moved, 60)):
        for x in sorted(Q, key=lambda x: zlib.crc32(x[1].encode()))[:m]:
            print('  ', *x[:3], '|', x[3])
    left = [a for a, r in arts.items() if not r.get('country') and n[a]]
    print('without a home still', len(left), 'with', sum(n[a] for a in left), 'songs')
    if WRITE:
        for d, X in (('artists', arts.values()), ('songs', songs)):
            B = collections.defaultdict(list)
            for r in X:
                B[r['id'][2]].append(r)
            for b, R in B.items():
                dump(f'{REPO}/data/{d}/{b}.json', sorted(R, key=lambda r: r['id']))


if __name__ == '__main__':
    main()
