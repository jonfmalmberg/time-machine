"""Genres for the songs nobody labelled, from what their artist plays. Run after songs were added, before step 34.

    python3 56_their_genre.py            says what it would do, and how well it does where the genre is known
    python3 56_their_genre.py --write

Asked in this order, for the first artist of a song:
1. people's lists. Those that 51_genre_lists.py found to be of the genre they are named after: when three people or more have put the artist
   into such a list, and half of all who have him in one, he plays that. Abo Lila stands in mahraganat lists and hardly anywhere else.
2. his other songs. When three or more have a label and three in five of them the same one.
3. what listeners wrote beside his name at MusicBrainz, and under which style Discogs keeps his records.
4. two people's lists, when nobody else says anything.
5. of a singer whom many have in lists of many kinds, the genre that most name among those of the song's year and his country: Johnny Cash.

A song is of no genre that had not begun in its year. Songs for Christmas and works for the concert hall are left alone. A label from here has
`g_by: artist` beside it, so that it counts for nothing when this runs again."""

import array, collections, importlib, json, os, random, sys
import numpy as np
from common import *
from styles import Styles

WRITE = '--write' in sys.argv
GL = importlib.import_module('51_genre_lists')
G, L = GL.G, GL.L


def in_lists(S):
    """[{artist: {genre: people who have him in a list of it}}, {artist: people who have him in any}, {genre: people who made its lists}, and the
    first two once more for single songs]"""
    beside, style = GL.kin(), GL.styles(S)
    genres, songs, singers, makers, number = [], {}, {}, {}, {}
    said, heard = (
        array.array('Q'),
        array.array('Q'),
    )  # song or artist, genre and person in one number each: three million of them
    for f in sorted(os.listdir(GL.AT)):
        g = f[:-5]
        if not f.endswith('.json') or g not in G:
            continue
        F = GL.told(g, S, beside, style)
        makers[g] = max(1, len({l['u'] for l in F}))
        genres.append(g)
        for l in F:
            low = (len(genres) - 1) << 24 | number.setdefault(l['u'], len(number))
            for k in l['k']:
                if k and S.songs[k]['credits']:
                    said.append(songs.setdefault(k, len(songs)) << 36 | low)
                    heard.append(singers.setdefault(S.songs[k]['credits'][0]['artist'], len(singers)) << 36 | low)

    def count(names, X):
        names, X = list(names), np.unique(np.frombuffer(X, dtype=np.uint64))
        one, all_ = collections.defaultdict(dict), {}
        W, n = np.unique(X >> np.uint64(24), return_counts=True)
        for w, c in zip(W.tolist(), n.tolist()):
            one[names[w >> 12]][genres[w & 4095]] = c
        W, n = np.unique(
            np.unique((X >> np.uint64(36)) << np.uint64(24) | X & np.uint64(0xFFFFFF)) >> np.uint64(24),
            return_counts=True,
        )
        for w, c in zip(W.tolist(), n.tolist()):
            all_[names[w]] = c
        return one, all_

    return [*count(singers, heard), makers, *count(songs, said)]


def lists_say(again=False):
    """The same, kept beside the caches: finding our songs in 90,000 lists takes three gigabytes and two minutes, and three steps ask."""
    at = os.path.join(CACHE, 'lists_say.json')
    if again or not os.path.exists(at):
        json.dump(in_lists(L.Shelf()), open(at, 'w', encoding='utf-8'))
    return json.load(open(at, encoding='utf-8'))


# Where a genre is at home beside the places its page names: Cubans who sang salsa in New York and Miami, the French of the islands, and those who
# had half of their hits in German
ALSO_AT = {
    'salsa': 'CU',
    'bouyon': 'MQ GP',
    'kompa': 'FR GP MQ GF',
    'zouk': 'FR GF',
    'varietefrancaise': 'MQ GP MC BE',
    'schlager': 'GR',
    'yeye': 'GB MC',
    'neotango': 'FR',
    'arabpop': 'US',
    'tropipop': 'VE US',
    'balada': 'IT',
    'shibuyakei': 'US',
}


def home(ST, g, cc):
    """Whether a genre is made in a country."""
    return (
        not cc
        or g in ST.world
        or cc == G[g]['origin'].get('country')
        or cc in ST.P.get(g, {})
        or cc in ALSO_AT.get(g, '').split()
    )


def alive(g, y, after=3):
    """Whether it was played in a year: three years sooner than its page says, and three later."""
    return not y or (y >= G[g]['began'] - 3 and (not G[g].get('ended') or y <= G[g]['ended'] + after))


def main():
    U, all_, makers, _, _ = lists_say()
    songs = {
        r['id']: {x: r[x] for x in ('title', 'credits', 'released', 'genre', 'work') if r.get(x)}
        for r in rows('data/songs/*.json')
    }
    arts = {r['id']: {x: r[x] for x in ('name', 'mb', 'country') if r.get(x)} for r in rows('data/artists/*.json')}
    media = {r['song']: r for r in rows('data/media/*.json')}
    for m in media.values():
        if m.get('g_by'):
            del m['g_by']
            m.pop('g', None)

    def by_lists(a, least, share):
        H = U.get(a, {})
        R = [(u / makers[g] ** 0.5, u, g) for g, u in H.items() if u >= least]
        R = sorted((x for x in R if x[1] >= share * all_[a]), reverse=True)
        return [g for _, _, g in R[:2]]

    keyed = {r['song'] for r in rows('data/links/g/*.json') if r.get('song')}
    first = lambda s: s['credits'][0]['artist'] if s.get('credits') else None
    label, size, bare, broad = (
        collections.defaultdict(collections.Counter),
        collections.Counter(),
        collections.defaultdict(list),
        collections.defaultdict(collections.Counter),
    )
    for k, s in songs.items():
        a, m = first(s), media.get(k, {})
        g = m.get('g') or ([s['genre']] if isinstance(s.get('genre'), str) else s.get('genre') or [])
        if m.get('b') and m['b'] != 'holiday':
            broad[a][m['b']] += 1
        if g:
            label[a].update(g[:2])
            size[a] += 1
        elif a and k in media and k not in keyed and not s.get('work') and m.get('b') not in ('holiday', 'classical'):
            bare[a].append(k)

    def by_songs(a):
        if size[a] < 3:
            return []
        g, c = label[a].most_common(1)[0]
        return [g] if c >= 0.6 * size[a] else []

    # what MusicBrainz' listeners and Discogs say of those artists
    num = {arts[a]['mb']: a for a in bare if arts[a].get('mb')}
    who, tags = {}, collections.defaultdict(list)
    for l in open(DUMP + 'artist', encoding='utf-8'):
        r = l.split('\t', 2)
        if r[1] in num:
            who[r[0]] = num[r[1]]
    tag = {r[0]: r[1] for r in (l.split('\t', 2) for l in open(DUMP + 'tag', encoding='utf-8'))}
    for l in open(DUMP + 'artist_tag', encoding='utf-8'):
        r = l.split('\t', 3)
        if r[0] in who and int(r[2]) > 0:
            tags[who[r[0]]].append((tag[r[1]], int(r[2])))
    shelf = {}
    for l in open(os.path.join(CACHE, 'dg_styles.tsv'), encoding='utf-8'):
        i, T = l.rstrip('\n').split('\t')
        if i in num:
            shelf[num[i]] = [(x.rsplit(':', 1)[0], int(x.rsplit(':', 1)[1])) for x in T.split('|')]
    ST = Styles(REPO, rows('data/presence.json'))
    year = lambda s: (s.get('released') or {}).get('year') or 0
    young = lambda g, y: bool(y) and y < G[g]['began'] - 3

    def by_most(a, cc, y):
        H = sorted(
            (
                (u, g)
                for g, u in U.get(a, {}).items()
                if u >= 5 and u >= 0.05 * all_[a] and alive(g, y) and home(ST, g, cc)
            ),
            reverse=True,
        )
        return [g for _, g in H[:1]]

    n, shown = collections.Counter(), []
    for a, K in bare.items():
        cc = arts[a].get('country', '')
        strong, own, weak = by_lists(a, 3, 0.5), by_songs(a), by_lists(a, 2, 0.6)
        for k in K:
            y, m = year(songs[k]), media[k]
            said = lambda: ST.fine([], tags[a], cc, y, '') or ST.fine([], shelf.get(a) or [], cc, y, '')
            for how, get in (
                ('lists', lambda: strong),
                ('songs', lambda: own),
                ('tags', said),
                ('two', lambda: weak),
                ('most', lambda: by_most(a, cc, y)),
            ):
                g = [x for x in get() if not young(x, y)]
                if g:
                    m['g'], m['g_by'] = g, 'artist'
                    n[how] += 1
                    if random.random() < 0.0004:
                        shown.append((how, arts[a]['name'], cc, songs[k]['title'], y, g))
                    break
            else:
                n['nothing'] += 1
            if not m.get('b') and broad[a]:
                m['b'] = broad[a].most_common(1)[0][0]
                n['a plain word from his other songs'] += 1
    print(sum(map(len, bare.values())), 'songs without a label;', dict(n))
    print(*shown, sep='\n')

    # how well does each do, for artists whose songs carry labels of their own?
    kin = GL.kin()
    for name, f in (('lists', lambda a: by_lists(a, 3, 0.5)), ('two lists', lambda a: by_lists(a, 2, 0.6))):
        c = collections.Counter()
        for a in U:
            if size[a] >= 5 and (B := f(a)):
                top = {g for g, x in label[a].items() if x >= 0.25 * size[a]}
                c['all'] += 1
                c['the same' if B[0] in top else 'beside it' if kin[B[0]] & top else 'another'] += 1
        print(name, {w: f'{100 * x / c["all"]:.0f} in 100' for w, x in c.items() if w != 'all'}, c['all'], 'artists')
    if WRITE:
        by = collections.defaultdict(list)
        for m in media.values():
            by[m['song'][2]].append(m)
        for b, R in by.items():
            dump(f'{REPO}/data/media/{b}.json', sorted(R, key=lambda m: m['song']))


if __name__ == '__main__':
    main()
