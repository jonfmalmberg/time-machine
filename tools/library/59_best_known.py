"""Which of an artist's songs are the best known, for all of them alike. Songs came in by many ways, and each way counted how well known they
are in its own fashion: by plays at Deezer, by listeners at ListenBrainz, by a place in a list. Both services are little used in Asia and the Arab
world, so that 十年 stood twenty-second among the songs of Eason Chan. Run after the last songs were added.

    python3 59_best_known.py             says what it would do, and where the songs of tests/canon.txt stand before and after
    python3 59_best_known.py --write

Seven lists are asked at once: the order there was, Apple's in the artist's own country, people's own lists of a country's or a genre's music,
the charts, plays and listeners at ListenBrainz, and on how many records MusicBrainz has a song. A place near the top of any of them counts for
much, a low place or none for little, so that one odd list does not decide; an article of its own, or standing for a genre, counts a little. Only the order
within an artist's songs changes: the numbers stay, and go to other songs of his."""

import collections, json, os, sys, uuid
from common import *

WRITE = '--write' in sys.argv
# How much each of the lists counts: the order there was, Apple's, people's own, the charts, plays, records, listeners, others who sing it.
# The order there was rests on plays at Deezer, which says most where Deezer is used.
WEIGHTS = {True: (1.2, 0.5, 0.9, 0.9, 0.7, 0.4, 0.7, 0), False: (0.7, 0.8, 0.9, 0.9, 0.4, 1, 0.4, 0.6)}
DEEZER = set(
    'US GB CA AU NZ IE FR DE AT CH BE NL LU SE NO DK FI IS IT ES PT PL CZ HU BR CO MX AR CL PE UY PY BO EC VE CR GT PA DO PR'.split()
)


def apple_order(arts):
    """{artist: {title key: place}} out of what steps 7, 14 and 57 have read."""
    num, of = {}, collections.defaultdict(list)
    ours = {a['mb']: a['id'] for a in arts.values() if a.get('mb')}
    for l in open(DUMP + 'artist', encoding='utf-8'):
        r = l.split('\t', 2)
        if r[1] in ours:
            num[r[0]] = ours[r[1]]
    for l in open(os.path.join(CACHE, 'mb_artist_url.tsv'), encoding='utf-8'):
        i, u = l.rstrip('\n').split('\t')
        if i in num and u.startswith('A:'):
            of[u.split(':')[1]].append(num[i])
    for f in ('apple_src1.tsv', 'apple_src2.tsv'):
        for l in open(os.path.join(CACHE, f)) if os.path.exists(os.path.join(CACHE, f)) else ():
            i, _, who = l.split()
            if who in ours or who in arts:
                of[i].append(ours.get(who, who))
    at = os.path.join(CACHE, 'home_apple.json')
    for m, i in (json.load(open(at, encoding='utf-8')) if os.path.exists(at) else {}).items():
        if i and m in ours:
            of[str(i)].append(ours[m])
    out = collections.defaultdict(dict)
    for f in ('apple_artists.jsonl', 'apple_artists2.jsonl', 'apple_home.jsonl'):
        at = os.path.join(CACHE, f)
        for l in open(at, encoding='utf-8') if os.path.exists(at) else ():
            i = l[7:30].split('"')[0]
            if i not in of:
                continue
            place, seen = 0, set()
            for t in json.loads(l)['t']:
                if not t[1]:
                    continue
                k = key(plain_title(t[1])).replace(' ', '')
                if k in seen:
                    continue
                seen.add(k)
                place += 1
                for a in set(of[i]):
                    out[a][k] = min(place, out[a].get(k, 999))
    return out


def told(songs, arts, media):
    """{song: how often MusicBrainz has it on a record}, {song: listeners at ListenBrainz}, {song: how many artists have one of that name}, from
    what steps 6 and 10 have read. The last tells a standard from the rest where titles are not everyday words."""
    ours, at = {a['mb']: a['id'] for a in arts.values() if a.get('mb')}, {}
    for l in open(DUMP + 'artist', encoding='utf-8'):
        r = l.split('\t', 2)
        if r[1] in ours:
            at[int(r[0])] = ours[r[1]]
    # a title belongs to the song the artist sings himself before it belongs to one where he stands behind somebody else: Children is Robert Miles's,
    # and not that of whoever has remixed it with him
    want = {}
    for i in range(max(len(s['credits']) for s in songs.values())):
        for k, s in sorted(
            songs.items(), key=lambda x: (len(x[1]['credits']), -media.get(x[0], {}).get('pop', 0), x[0])
        ):
            if i < len(s['credits']):
                for t in (s['title'], *(s.get('also') or ())):
                    for x in keys(t):
                        want.setdefault((s['credits'][i]['artist'], x.replace(' ', '')), k)
    times, who, sung, names = collections.Counter(), {}, collections.Counter(), collections.defaultdict(list)
    for (_, x), k in want.items():
        names[x].append(k)
    was = None
    for l in open(os.path.join(CACHE, 'c2_titles.jsonl'), encoding='utf-8'):
        j = json.loads(l)
        a, x = at.get(j[0]), j[1].replace(' ', '')
        if (j[0], x) != was and x in names:
            sung[x] += 1
        was = (j[0], x)
        k = a and want.get((a, x))
        if k:
            times[k] += j[3]
            for m in j[5]:
                who[uuid.UUID(m).bytes] = k
    heard = collections.Counter()
    for l in open(os.path.join(CACHE, 'lb_r.tsv')):
        r = l.rstrip('\n').split('\t')
        k = who.get(uuid.UUID(r[0]).bytes) if len(r[0]) == 36 else None
        if k:
            heard[k] = max(heard[k], int(r[-1]))
    others = {k: sung[x] for x, K in names.items() for k in K if 2 < sung[x]}
    return times, heard, others


def main():
    songs = {s['id']: s for s in rows('data/songs/*.json')}
    arts = {a['id']: a for a in rows('data/artists/*.json')}
    media = {m['song']: m for m in rows('data/media/*.json')}
    of = collections.defaultdict(list)
    for k, s in songs.items():
        if s['credits'] and k in media:
            of[s['credits'][0]['artist']].append(k)
    AP = apple_order(arts)
    print(len(AP), 'artists with an order at Apple', flush=True)
    times, heard, others = told(songs, arts, media)
    print(len(times), 'songs on a record of MusicBrainz,', len(heard), 'with listeners', flush=True)
    held, chart, plays, stands = (
        collections.Counter(),
        collections.Counter(),
        collections.Counter(),
        collections.Counter(),
    )
    for d in ('lists', 'genre_lists'):
        for r in rows(f'data/{d}/*.json'):
            if 'song' in r:
                held[r['song']] += r['in']
    for r in rows('data/links/c/*/*.json'):
        if r['scope'][-1] != 's' and r.get('rank'):
            chart[r['song']] += 1 + max(0, 21 - r['rank']) / 10
    for f, n in (('lb_yt.tsv', 4), ('lb_sp.tsv', 2)):
        at = os.path.join(CACHE, f)
        for l in open(at, encoding='utf-8') if os.path.exists(at) else ():
            r = l.rstrip('\n').split('\t')
            if r[n].isdigit():
                plays[r[0]] += int(r[n])
    for r in rows('data/links/g/*.json'):
        if r.get('song') and r['role'] in ('intro', 'peak', 'reference'):
            stands[r['song']] += 1
    article = {r['song'] for r in rows('data/wiki/*.json')}
    pop = lambda k: media[k].get('pop', 0)
    new, moved = {}, 0
    for a, K in of.items():
        if len(K) < 4:
            continue
        west = arts[a].get('country') in DEEZER
        O = AP.get(a, {})
        place = {
            k: min(
                (
                    O[x.replace(' ', '')]
                    for t in (songs[k]['title'], *(songs[k].get('also') or ()))
                    for x in keys(t)
                    if x.replace(' ', '') in O
                ),
                default=0,
            )
            for k in K
        }
        v = collections.Counter()
        for w, N in zip(
            WEIGHTS[west],
            ({k: pop(k) for k in K}, {k: -place[k] for k in K if place[k]}, held, chart, plays, times, heard, others),
        ):
            for i, k in enumerate(sorted((k for k in K if N.get(k)), key=lambda k: -N[k])):
                v[k] += w / (6 + i)
        for k in K:
            v[k] += 0.04 * (k in article) + 0.05 * bool(stands[k])
        P = sorted((pop(k) for k in K), reverse=True)
        for p, k in zip(P, sorted(K, key=lambda k: (-v[k], -pop(k), k))):
            new[k] = p
            moved += p != pop(k)
    print(moved, 'songs change places')

    # where the songs that everybody would expect stand
    by = collections.defaultdict(set)
    for a in arts.values():
        for n in (a['name'], a.get('alias'), *(a.get('also') or ())):
            if n:
                by[key(n)].add(a['id'])
    seen, before, after, low = 0, collections.Counter(), collections.Counter(), []
    for l in open(os.path.join(REPO, 'tests/canon.txt'), encoding='utf-8'):
        if ' - ' not in l or l.startswith('#'):
            continue
        n, t = (x.strip() for x in l.split(' - ', 1))
        T = {k.replace(' ', '') for k in keys(t)}
        for a in by.get(key(n), ()):
            k = next(
                (
                    k
                    for k in of[a]
                    if T
                    & {x.replace(' ', '') for y in (songs[k]['title'], *(songs[k].get('also') or ())) for x in keys(y)}
                ),
                None,
            )
            if k:
                seen += 1
                x = 1 + sum(pop(j) > pop(k) for j in of[a])
                y = 1 + sum(new.get(j, pop(j)) > new.get(k, pop(k)) for j in of[a])
                for c, r in ((before, x), (after, y)):
                    c['first'] += r == 1
                    c['five'] += r <= 5
                    c['ten'] += r <= 10
                    c['twenty'] += r <= 20
                if y > 20 or y > x + 6:
                    low.append(f'{n} - {t}: {x} -> {y} of {len(of[a])}')
                break
    print(seen, 'of the songs of tests/canon.txt; before', dict(before), 'after', dict(after))
    print(*low[:40], sep='\n')
    for n in (
        '陳奕迅',
        'Umm Kulthum',
        '王菲',
        'IU',
        'ABBA',
        'Los Jaivas',
        '五月天',
        'Spitz',
        'Michael Jackson',
        'Fela Kuti',
        'Lata Mangeshkar',
        'Radiohead',
    ):
        for a in sorted(by.get(key(n), ()), key=lambda a: -len(of[a]))[:1]:
            print(
                f'{n}:',
                '; '.join(f'{songs[k]["title"]} ({pop(k)})' for k in sorted(of[a], key=lambda k: -new.get(k, 0))[:12]),
            )
    if WRITE:
        for k, p in new.items():
            media[k]['pop'] = p
        B = collections.defaultdict(list)
        for m in media.values():
            B[m['song'][2]].append(m)
        for b, L in B.items():
            dump(f'{REPO}/data/media/{b}.json', sorted(L, key=lambda m: m['song']))


if __name__ == '__main__':
    main()
