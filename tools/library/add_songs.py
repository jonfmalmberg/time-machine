"""Adds songs by name: the ones accepted in Admin, or any list. Each is looked up in Apple's catalogue for its sound and picture.

    python3 tools/library/add_songs.py list.json            says what would happen
    python3 tools/library/add_songs.py list.json --write

list.json: [{"artist": "E.T. Mensah", "title": "Ghana Freedom", "year": 1957, "place": "GH", "apple": 201599702}, ...]
Only artist and title are needed. `year` is the year first released: without it the song takes Apple's, which for old
recordings is that of a later pressing; 0 says that it is not known. `store` is the country whose Apple store has it, when that is not
the artist's own. `alias` is another name of a new artist. A song the library already has is left alone."""

import sys, time, urllib.parse, urllib.request, collections
from common import *
from rapidfuzz import fuzz

L = json.load(open(sys.argv[1], encoding='utf-8'))
WRITE = '--write' in sys.argv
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
    return []


def find(x):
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


add = 0
for x in L:
    a = max(names.get(norm(x['artist']), []), key=lambda i: n[i], default=None)
    k = key(x['title']).replace(' ', '')
    if a and (a, k) in have:
        print('has    ', x['artist'], '-', x['title'])
        continue
    r = find(x)
    y = x['year'] if 'year' in x else int(r['releaseDate'][:4]) if r and r.get('releaseDate') else None
    if not a:
        a = new_id('a', 'name', norm(x['artist']))
        arts[a] = {
            'id': a,
            'name': x['artist'],
            **{q: x[f] for q, f in (('country', 'place'), ('alias', 'alias')) if x.get(f)},
        }
        names[norm(x['artist'])].append(a)
    sid = new_id('s', 'asked', a, k)
    have.add((a, k))
    add += 1
    songs[sid] = {
        'id': sid,
        'title': x['title'],
        'credits': [{'artist': a, 'role': 'main'}],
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
    media[sid] = m
    print('added  ' if r else 'no sound', x['artist'], '-', x['title'], y or '?')
print(add, 'of', len(L), 'new')
if WRITE and add:
    for d, recs, f in (('songs', songs, 'id'), ('artists', arts, 'id'), ('media', media, 'song')):
        B = collections.defaultdict(list)
        for r in recs.values():
            B[r[f][2]].append(r)
        for b, R in B.items():
            dump(f'{REPO}/data/{d}/{b}.json', sorted(R, key=lambda r: r[f]))
