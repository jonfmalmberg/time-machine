"""The artists' own numbers at Apple Music, Spotify and Deezer, and their channel at YouTube: where an artist's page can lead, and how the site
learns what somebody put out lately (src/worker/releases.js). An iPhone also finds sound by the number at Apple and not by name.

    python3 63_artist_numbers.py ask         reads MusicBrainz' links, asks Wikidata about whoever has no number at Apple, and Apple whose song it is
    python3 63_artist_numbers.py             says what would be added
    python3 63_artist_numbers.py --write

A number that is there stays. Of two in one service the one that MusicBrainz links more often is taken. By a song an artist is found only when he
sings it alone and Apple writes his name the same way. Answers are kept in artist_links.json, wd_ids.jsonl and apple_by_song.json."""

import collections, json, re, sys, urllib.error, urllib.parse, urllib.request
from common import *

AT = lambda f: os.path.join(CACHE, f)
AGENT = {'User-Agent': 'WorldMusicTimeMachine/2.0 (https://github.com/jonfmalmberg/time-machine)'}
ONES = {
    'apple': re.compile(r'(?:itunes|music)\.apple\.com/(?:[a-z]{2}/)?artist/(?:[^/]+/)?(?:id)?(\d+)'),
    'spotify': re.compile(r'open\.spotify\.com/artist/(\w{22})'),
    'deezer': re.compile(r'deezer\.com/(?:[a-z]+/)?artist/(\d+)'),
    'youtube': re.compile(r'www\.youtube\.com/channel/(UC[\w-]{22})'),
}
arts = {a['id']: a for a in rows('data/artists/*.json')}


def links():
    """What people linked at MusicBrainz, the address used most first: {artist: {service: number}}. Links that are marked as ended do not count."""
    of_mb, row, ended = {a['mb']: k for k, a in arts.items() if a.get('mb')}, {}, set()
    for l in open(DUMP + 'artist', encoding='utf-8'):
        n, mb, _ = l.split('\t', 2)
        if mb in of_mb:
            row[n] = of_mb[mb]
    for l in open(DUMP + 'link'):
        r = l.rstrip('\n').split('\t')
        if r[10] == 't' or r[5] != '\\N':
            ended.add(r[0])
    who = collections.defaultdict(list)
    for l in open(DUMP + 'l_artist_url'):
        r = l.split('\t', 4)
        if r[2] in row and r[1] not in ended:
            who[r[3]].append(row[r[2]])
    got = collections.defaultdict(lambda: collections.defaultdict(collections.Counter))
    for l in open(DUMP + 'url', encoding='utf-8'):
        if not ('/artist/' in l or '/channel/' in l):
            continue
        n, _, u, _ = l.split('\t', 3)
        for k, p in ONES.items() if n in who else ():
            m = p.search(u)
            if m:
                for a in who[n]:
                    got[a][k][m[1]] += 1
                break
    # a song or a pair of artists may hang on the same address; of several, the lower number is the older page
    return {a: {k: min(c, key=lambda v: (-c[v], len(v), v)) for k, c in x.items()} for a, x in got.items()}


def wikidata(L):
    """The numbers at Apple and Deezer, by the artist's key at MusicBrainz, 300 a question."""
    Q = 'SELECT ?mb ?ap ?dz WHERE { VALUES ?mb { %s } ?a wdt:P434 ?mb . OPTIONAL { ?a wdt:P2850 ?ap } OPTIONAL { ?a wdt:P2722 ?dz } }'
    with open(AT('wd_ids.jsonl'), 'a') as g:
        for i in range(0, len(L), 300):
            P = L[i : i + 300]
            body = urllib.parse.urlencode({'query': Q % ' '.join(f'"{m}"' for m in P), 'format': 'json'}).encode()
            for tries in range(6):
                try:
                    r = urllib.request.Request('https://query.wikidata.org/sparql', data=body, headers=AGENT)
                    B = json.load(urllib.request.urlopen(r, timeout=90))['results']['bindings']
                    break
                except (urllib.error.URLError, ValueError, TimeoutError) as e:
                    time.sleep(int(getattr(e, 'headers', None) and e.headers.get('Retry-After') or 10 * (tries + 1)))
            else:
                continue
            got = {m: (set(), set()) for m in P}
            for b in B:
                for n, k in enumerate(('ap', 'dz')):
                    if k in b and b['mb']['value'] in got:
                        got[b['mb']['value']][n].add(b[k]['value'])
            for m, (a, d) in got.items():
                g.write(json.dumps([m, sorted(a), sorted(d)]) + '\n')
            g.flush()
            if i % 6000 == 0:
                print(i, 'of', len(L), 'at Wikidata', flush=True)
            time.sleep(1)


def by_song(want, known):
    """Whoever sings alone a song that Apple has: the artist Apple names there, if the name is the same."""
    ap = {m['song']: (m.get('pop', 0), m['ap']) for m in rows('data/media/*.json') if m.get('ap')}
    best = {}
    for s in rows('data/songs/*.json'):
        a = s['credits'][0]['artist']
        if len(s['credits']) == 1 and a in want and s['id'] in ap and a not in known:
            best[a] = max(best.get(a, (-1, 0)), ap[s['id']])
    L = [(a, n) for a, (_, n) in best.items()]
    for i in range(0, len(L), 150):
        P = L[i : i + 150]
        u = f'https://itunes.apple.com/lookup?id={",".join(str(n) for _, n in P)}'
        for tries in range(5):
            try:
                R = json.load(urllib.request.urlopen(urllib.request.Request(u, headers=AGENT), timeout=60))['results']
                break
            except (urllib.error.URLError, ValueError, TimeoutError):
                time.sleep(20 * (tries + 1))
        else:
            continue
        by = {r.get('trackId'): r for r in R}
        for a, n in P:
            r = by.get(n)
            names = {key(x) for x in (arts[a]['name'], arts[a].get('alias')) if x}
            known[a] = r['artistId'] if r and key(r['artistName']) in names else 0
        time.sleep(3)
    return known


def main():
    ask, write = 'ask' in sys.argv, '--write' in sys.argv
    if ask or not os.path.exists(AT('artist_links.json')):
        keep_json(AT('artist_links.json'), links())
    mb = json.load(open(AT('artist_links.json')))
    wd = {j[0]: j for j in lines('wd_ids.jsonl')}
    known = json.load(open(AT('apple_by_song.json'))) if os.path.exists(AT('apple_by_song.json')) else {}
    none = lambda a: not arts[a].get('apple') and 'apple' not in mb.get(a, {})
    if ask:
        wikidata(sorted(arts[a]['mb'] for a in arts if none(a) and arts[a].get('mb') and arts[a]['mb'] not in wd))
        wd = {j[0]: j for j in lines('wd_ids.jsonl')}
        by_song({a for a in arts if none(a) and not (wd.get(arts[a].get('mb')) or [0, 0])[1]}, known)
        keep_json(AT('apple_by_song.json'), known)
    n = collections.Counter()
    for a, r in arts.items():
        w = [[v for v in x if v.isdigit()] for x in (wd.get(r.get('mb')) or ['', [], []])]
        new = dict(mb.get(a, {}))
        if w[1]:
            new.setdefault('apple', w[1][0])
        if w[2]:
            new.setdefault('deezer', w[2][0])
        if known.get(a):
            new.setdefault('apple', known[a])
        for k, v in new.items():
            v = int(v) if k in ('apple', 'deezer') else v
            if not r.get(k):
                r[k] = v
                n[k] += 1
    # one number for two artists of ours says that one of the two is somebody else: where it was only found now, neither gets it
    for k in ONES:
        c = collections.Counter(r[k] for r in arts.values() if r.get(k))
        for a, r in arts.items():
            if r.get(k) and c[r[k]] > 1 and k != 'apple':
                del r[k]
                n[k + ' twice'] += 1
    print('added', dict(n))
    print('now', {k: sum(1 for r in arts.values() if r.get(k)) for k in ONES}, 'of', len(arts))
    if write:
        by = collections.defaultdict(list)
        for r in arts.values():
            by[r['id'][2]].append(r)
        for b, L in by.items():
            dump(f'{REPO}/data/artists/{b}.json', sorted(L, key=lambda r: r['id']))


main()
