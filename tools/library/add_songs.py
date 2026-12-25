"""Adds songs by name: the ones accepted in Admin, or any list. Each is looked up in Apple's catalogue for its sound and picture.

    python3 tools/library/add_songs.py list.json            says what would happen
    python3 tools/library/add_songs.py list.json --write
    python3 tools/library/add_songs.py list.json --sure --write

With --sure only what a catalogue has under that name is added, spelled as it is there, with the first year MusicBrainz knows (needs
its tables) or none: for lists nobody has checked, such as the songs that define a genre. Deezer is asked, because it answers fifty
questions in the time Apple answers two; what Apple has said about the same song is used too. The answers are kept in
asked_deezer.json and asked_apple.json, so a second run asks nothing again.

list.json: [{"artist": "E.T. Mensah", "title": "Ghana Freedom", "year": 1957, "place": "GH", "apple": 201599702}, ...]
Only artist and title are needed. `year` is the year first released: without it the song takes Apple's, which for old
recordings is that of a later pressing; 0 says that it is not known. `store` is the country whose Apple store has it, when that is not
the artist's own. `alias` is another name of a new artist, `names` others the artist goes by, and `who` the ids of our artists, where the list knows
them; `spelled` says that the title is written there as it should be, and `found` is Deezer's answer where the list comes from there.
A song the library already has is left alone."""

import collections, concurrent.futures, os, sys, time, urllib.parse, urllib.request
from common import *
from rapidfuzz import fuzz
from styles import Styles

L = json.load(open(sys.argv[1], encoding='utf-8'))
WRITE = '--write' in sys.argv
SURE = '--sure' in sys.argv
songs = {r['id']: r for r in rows('data/songs/*.json')}
arts = {r['id']: r for r in rows('data/artists/*.json')}
media = {r['song']: r for r in rows('data/media/*.json')}
n = collections.Counter(c['artist'] for s in songs.values() for c in s['credits'])
names = collections.defaultdict(list)
for a, r in arts.items():
    for x in {norm(r['name']), norm(r.get('alias', ''))} - {''}:
        names[x].append(a)
have = {(c['artist'], key(s['title']).replace(' ', '')) for s in songs.values() for c in s['credits']}


def ask(url):
    for i in range(4):
        try:
            return json.load(urllib.request.urlopen(url, timeout=25))['results']
        except Exception:
            time.sleep(8 * (i + 1))
    raise OSError('Apple does not answer')


KEPT_AT = os.path.join(CACHE, 'asked_apple.json')
KEPT = json.load(open(KEPT_AT, encoding='utf-8')) if os.path.exists(KEPT_AT) else {}


DZ_AT = os.path.join(CACHE, 'asked_deezer.json')
DZ = json.load(open(DZ_AT, encoding='utf-8')) if os.path.exists(DZ_AT) else {}
RATE = Rate(8)


def fits(title, artist, x):
    """The catalogue means the same song, by the singer's name or another he goes by."""
    who = max(fuzz.token_set_ratio(key(artist), key(n)) for n in (x['artist'], *x.get('names', ())))
    return (
        max((fuzz.ratio(a, key(x['title'])) for a in keys(title)), default=0) >= 88
        and who >= 85
        and not other_take(title)
    )


def find(x):
    """What Apple has under that name, from what was kept or asked now; with --sure only from what was kept."""
    k = '|'.join(str(x.get(f) or '') for f in ('artist', 'title', 'place', 'apple'))
    if k not in KEPT:
        if SURE:
            return None
        try:
            KEPT[k] = look(x)
        except OSError as e:
            print(e, k, flush=True)
            return None
        if len(KEPT) % 10 == 0:
            keep()
    r = KEPT[k]
    return None if SURE and r and not (r.get('previewUrl') and fits(r['trackName'], r['artistName'], x)) else r


def find_deezer(x):
    """What Deezer has under that name: {id, title, artist, cover, rank}."""
    if x.get('found'):
        return x['found']
    k = f'{x["artist"]}|{x["title"]}'
    if k not in DZ:
        try:
            DZ[k] = []
            for n in [x['artist'], *x.get('names', ())][:3]:
                DZ[k] += [
                    {
                        'id': r['id'],
                        't': r['title'],
                        'a': r['artist']['name'],
                        'm': r['album'].get('md5_image'),
                        'r': r['rank'],
                    }
                    for r in deezer('search', RATE, q=f'{n} {x["title"]}'[:180], limit=12) or []
                ]
                if any(fits(r['t'], r['a'], x) for r in DZ[k]):
                    break
        except OSError as e:
            print(e, k, flush=True)
            return None
    # the song itself before somebody's edit of it
    return max(
        (r for r in DZ[k] if fits(r['t'], r['a'], x)),
        key=lambda r: (key(r['t']) == key(x['title']), r['r']),
        default=None,
    )


def keep():
    os.makedirs(CACHE, exist_ok=True)
    for p, D in ((KEPT_AT, KEPT), (DZ_AT, DZ)):
        with open(p + '.new', 'w', encoding='utf-8') as f:
            json.dump(D.copy(), f, ensure_ascii=False)
        os.replace(p + '.new', p)


def look(x):
    if x.get('apple'):
        R = [
            r
            for r in ask(
                f'https://itunes.apple.com/lookup?id={x["apple"]}&country={(x.get("store") or x.get("place") or "us").lower()}'
            )
            or ask(f'https://itunes.apple.com/lookup?id={x["apple"]}')
            if r.get('trackName')
        ]
        if R:
            return R[0]
    best = (0, None)
    for cc in dict.fromkeys([(x.get('place') or 'US').lower(), 'us']):
        for r in ask(
            'https://itunes.apple.com/search?'
            + urllib.parse.urlencode(
                {'media': 'music', 'entity': 'song', 'limit': 15, 'country': cc, 'term': x['artist'] + ' ' + x['title']}
            )
        ):
            v = (
                fuzz.ratio(core(r.get('trackName', '')), core(x['title']))
                + fuzz.token_set_ratio(norm(r.get('artistName', '')), norm(x['artist']))
                - (
                    60
                    if re.search(
                        'karaoke|tribute|made famous|cover', str(r.get('trackName')) + str(r.get('artistName')), re.I
                    )
                    else 0
                )
                - (0 if r.get('previewUrl') else 40)
            )
            if v > best[0]:
                best = (v, r)
        time.sleep(3.2)  # Apple allows about twenty questions a minute
        if best[0] >= 185:
            break
    return best[1] if best[0] >= 165 else None


add, ST = 0, Styles(REPO, rows('data/presence.json'))
if SURE:
    F = []
    with concurrent.futures.ThreadPoolExecutor(8) as pool:  # Deezer is asked beforehand, eight at a time
        for i, _ in enumerate(pool.map(find_deezer, L)):
            if i % 1000 == 999:
                keep()
                print(i + 1, 'asked at Deezer', time.strftime('%H:%M'), flush=True)
    for i, x in enumerate(L):
        r, d = find(x), find_deezer(x)
        if r or d:
            # Apple writes everybody into one line; the first of them is who the list asks for
            main = r and (x['artist'] if key(x['artist']) in key(r['artistName']) else r['artistName'])
            a, t = (d['a'], d['t']) if d else (main, r['trackName'])
            t = re.sub(r'\s*[(\[]?\b(?:feat|ft|featuring)\b\.?\s.*$', '', t, flags=re.I) or t
            t = (
                re.sub(
                    r'\s*\((?:album|explicit|clean|edited|main|lp|single)\b[^()]*\)$', '', plain_title(t), flags=re.I
                )
                or t
            )
            if x.get('spelled') and key(x['title']) == key(t) and not re.search(r'[(\[/\xa0]', x['title']):
                t = x['title']
            F.append({**x, 'artist': a, 'title': t, 'asked': x})
        if i % 50 == 49:
            keep()
            print(i + 1, 'looked up', len(F), 'there', flush=True)
    keep()
    print('not there:', [f'{x["artist"]} - {x["title"]}' for x in L if not find(x) and not find_deezer(x)])
    if WRITE:
        # MusicBrainz writes a singer's name in his own letters, a service often in Latin ones
        all_ = lambda x: list(
            dict.fromkeys(
                [
                    x['artist'],
                    *(arts[a]['name'] for a in x.get('who', ()) if a in arts),
                    *x['asked'].get('names', ())[:3],
                ]
            )
        )
        Y1, WHO = known([(n, key(x['title'])) for x in F for n in all_(x)])
        for x in F:
            Y = [y for n in all_(x) if (y := Y1.get((norm(n), key(x['title']))))]
            x['year'] = min(Y) if Y else x.get('year', 0)
            x['mb'], x['place'] = WHO.get(norm(x['artist']), ('', x.get('place') if x.get('home') else ''))
    L = F
for x in L:
    on = [a for a in x.get('who', ()) if a in arts]
    a = on[0] if on else max(names.get(norm(x['artist']), []), key=lambda i: n[i], default=None)
    k = key(x['title']).replace(' ', '')
    if any((i, k) in have for i in on or [a]):
        print('has    ', x['artist'], '-', x['title'])
        continue
    q = x.pop('asked', x)
    r, d = find(q), find_deezer(q) if SURE else None
    y = x['year'] if 'year' in x else int(r['releaseDate'][:4]) if r and r.get('releaseDate') else None
    if not a:
        a = new_id('a', 'name', norm(x['artist']))
        arts[a] = {
            'id': a,
            'name': x['artist'],
            **{q: x[f] for q, f in (('country', 'place'), ('alias', 'alias'), ('mb', 'mb')) if x.get(f)},
        }
        names[norm(x['artist'])].append(a)
    sid = new_id('s', 'asked', a, k)
    have.add((a, k))
    add += 1
    songs[sid] = {
        'id': sid,
        'title': x['title'],
        'credits': [{'artist': i, 'role': 'main'} for i in on or [a]],
        **({'released': {'year': y, 'source': 'given' if x.get('year') else 'apple'}} if y else {}),
        **({'genre': x['genre'], 'genre_basis': 'given'} if x.get('genre') else {}),
        'added': 'asked',
    }
    m = {'song': sid, 'pop': x.get('pop', 24)}
    if r:
        m.update(
            {
                q: v
                for q, v in (
                    ('ap', r['trackId']),
                    ('art', art_ref(r.get('artworkUrl100'))),
                    ('prev', prev_ref(r.get('previewUrl'))),
                )
                if v
            }
        )
    if d:
        m.update({'dz': d['id'], 'pop': max(8, min(60, (d['r'] - 50000) // 10000))})
        if d.get('m'):
            m.setdefault('art', 'dz:' + d['m'])
    if r and r.get('primaryGenreName'):  # how Apple files it, which says too whether it is one for Christmas
        g = ST.fine([], [], arts[(on or [a])[0]].get('country', ''), y or 0, r['primaryGenreName'])
        b = ST.broad([], [], r['primaryGenreName'])
        m |= ({'g': g} if g and b != 'holiday' else {}) | ({'b': b} if b else {})
    media[sid] = m
    print('added  ' if r or d else 'no sound', x['artist'], '-', x['title'], y or '?')
keep()
print(add, 'of', len(L), 'new')
if WRITE and add:
    for d, recs, f in (('songs', songs, 'id'), ('artists', arts, 'id'), ('media', media, 'song')):
        B = collections.defaultdict(list)
        for r in recs.values():
            B[r[f][2]].append(r)
        for b, R in B.items():
            dump(f'{REPO}/data/{d}/{b}.json', sorted(R, key=lambda r: r[f]))
