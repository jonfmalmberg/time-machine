"""Genres for the songs nobody labelled, from what their artist plays. Run after songs were added, before step 34.

    python3 56_their_genre.py            says what it would do, and how well it does where the genre is known
    python3 56_their_genre.py --write

Asked in this order, for the first artist of a song:
1. people's lists. Those that 51_genre_lists.py found to be of the genre they are named after: when three people or more have put the artist
   into such a list, and half of all who have him in one, he plays that. Abo Lila stands in mahraganat lists and hardly anywhere else.
2. his other songs. When three or more have a label and three in five of them the same one.
3. what listeners wrote beside his name at MusicBrainz, and under which style Discogs keeps his records.
4. two people's lists, when nobody else says anything.

A song is of no genre that had not begun in its year. Songs for Christmas and works for the concert hall are left alone. A label from here has
`g_by: artist` beside it, so that it counts for nothing when this runs again."""

import collections, importlib, json, os, random, sys
from common import *
from styles import Styles

WRITE = '--write' in sys.argv
GL = importlib.import_module('51_genre_lists')
G, L = GL.G, GL.L


def in_lists(S):
    """{artist: {genre: people who have him in a list of it}}, {artist: people who have him in any}"""
    beside, style = GL.kin(), GL.styles(S)
    U = collections.defaultdict(lambda: collections.defaultdict(set))
    makers = {}
    for f in sorted(os.listdir(GL.AT)):
        g = f[:-5]
        if not f.endswith('.json') or g not in G:
            continue
        F = GL.told(g, S, beside, style)
        makers[g] = max(1, len({l['u'] for l in F}))
        for l in F:
            for k in l['k']:
                if k and S.songs[k]['credits']:
                    U[S.songs[k]['credits'][0]['artist']][g].add(l['u'])
    return U, {a: len(set().union(*H.values())) for a, H in U.items()}, makers


def main():
    S = L.Shelf()
    songs, media, arts = S.songs, S.media, S.arts
    for m in media.values():
        if m.get('g_by'):
            del m['g_by']
            m.pop('g', None)
    U, all_, makers = in_lists(S)

    def by_lists(a, least, share):
        H = U.get(a, {})
        R = [(len(u) / makers[g] ** 0.5, len(u), g) for g, u in H.items() if len(u) >= least]
        R = sorted((x for x in R if x[1] >= share * all_[a]), reverse=True)
        return [g for _, _, g in R[:2]]

    keyed = {r['song'] for r in rows('data/links/g/*.json') if r.get('song')}
    first = lambda s: s['credits'][0]['artist'] if s['credits'] else None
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

    n, shown = collections.Counter(), []
    for a, K in bare.items():
        cc = arts[a].get('country', '')
        strong, own, weak = by_lists(a, 3, 0.5), by_songs(a), by_lists(a, 2, 0.6)
        for k in K:
            y, m = year(songs[k]), media[k]
            said = lambda: ST.fine([], tags[a], cc, y, '') or ST.fine([], shelf.get(a) or [], cc, y, '')
            for how, get in (('lists', lambda: strong), ('songs', lambda: own), ('tags', said), ('two', lambda: weak)):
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
