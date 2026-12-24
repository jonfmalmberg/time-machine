"""Discogs (CC0): the monthly file of releases, that is of every pressing of every record. Far more videos are linked there than to the
masters of step 23, each beside the titles and lengths of the songs on that record, compilations with the artist of each song included.
Run after steps 20 and 24, before step 25. The file, 11.4 GB in December 2026, is read as it arrives and need not be kept:

    python3 37_discogs_releases.py artists     whose records to look for, to dg_want.txt
    cc -O3 -o discogs_releases discogs_releases.c
    python3 37_discogs_releases.py fetch 20261201 | gzip -dc | ./discogs_releases $TM_CACHE/dg_want.txt > $TM_CACHE/dg_short.txt
                                               (in four parts at a time: a single connection slows down to two megabytes a second)
    python3 37_discogs_releases.py match       the videos of our songs, to dg_yt2.tsv: MusicBrainz artist, title key, video, seconds,
                                               how it was read, on how many records, seconds between it and the song on the record"""

import collections, functools, os, re, sys
from common import *
import video_titles

if sys.argv[1] == 'fetch':
    day = sys.argv[2]
    in_parts(f'https://data.discogs.com/?download=data%2F{day[:4]}%2Fdiscogs_{day}_releases.xml.gz', 4)
    sys.exit()
HOM, plain = video_titles.HOM, video_titles.plain
video_titles.key = key = functools.lru_cache(1 << 20)(key)

arts = {r['id']: r['mb'] for r in rows('data/artists/*.json') if r.get('mb')}
of = collections.defaultdict(list)  # Discogs artist -> MusicBrainz artists that are ours
ours = set(arts.values())
for l in open(os.path.join(CACHE, 'dg_artists.tsv'), encoding='utf-8'):
    a, m = l.rstrip('\n').split('\t')
    if m in ours:
        of[a].append(m)
if sys.argv[1] == 'artists':
    with open(os.path.join(CACHE, 'dg_want.txt'), 'w') as g:
        g.write('\n'.join(of) + '\n')
    print('artists', len(ours), 'at Discogs', len({m for M in of.values() for m in M}))
    sys.exit()

# the names of artists who are only ever given beside a song, by number
NAME = {}
for l in open(os.path.join(CACHE, 'mb_artist_country.tsv'), encoding='utf-8'):
    _, m, name = l.rstrip('\n').split('\t')[:3]
    if m in ours:
        NAME[m] = key(name)
NAME = {a: NAME[M[0]] for a, M in of.items() if NAME.get(M[0])}
have = collections.defaultdict(set)  # MusicBrainz artist -> the keys of our songs by them
for s in rows('data/songs/*.json'):
    for c in s['credits'][:2]:
        m = arts.get(c['artist'])
        if m:
            have[m].update(keys(s['title']))
seen = {}
n = collections.Counter()


def seconds(t):
    p = re.fullmatch(r'(?:(\d+):)?(\d+):(\d\d)', t)
    return int(p[1] or 0) * 3600 + int(p[2]) * 60 + int(p[3]) if p else 0


def record(who, tracks, videos):
    """One release: its artists {number: name}, its songs [(title, length, numbers)] and its videos [(video, seconds, title, line)]."""
    names = {
        i: key(HOM.sub('', plain(x))) for i, x in who.items() if i not in ('194', '355')
    }  # Various, Unknown Artist
    songs = {}
    for t, d, by in tracks:
        songs.setdefault(key(plain(t)), (seconds(d), by))
    songs.pop('', None)
    main = {k: i for i, k in names.items() if k}
    others = {}
    for _, by in songs.values():
        for i in by:
            if i in NAME and i not in names:
                others[NAME[i]] = i
    for v, sec, vt, line in videos:
        sec = int(sec)
        if not 55 < sec < 1500:
            continue
        n['videos'] += 1
        got = video_titles.said(plain(vt), plain(line), [*main, *others], songs)
        if not got:
            continue
        how, k, by = got
        d, own = songs.get(k, (0, []))
        if sec > 960 and abs(sec - d) > 15:
            continue  # a whole side, or an album
        if how.lower() == 'n':
            ids = own or list(main.values())
        else:
            ids = [others[x] for x in by if x in others]
            mine = [main[x] for x in by if x in main]
            ids += list(main.values()) if mine and how.lower() == 't' else mine
        for i in ids:
            for m in of.get(i, ()):
                if k in have[m]:
                    q = (m, k, v)
                    if q in seen:
                        seen[q][2] += 1
                        if d:
                            seen[q][3] = min(seen[q][3], abs(sec - d))
                    else:
                        seen[q] = [sec, how, 1, abs(sec - d) if d else 9999]


who, tracks, videos = {}, [], []
# a second reading of the file, for artists who came later, may stand beside the first
SHORT = [p for p in (os.path.join(CACHE, x) for x in ('dg_short.txt', 'dg_short2.txt')) if os.path.exists(p)]
for l in (l for p in SHORT for l in open(p, encoding='utf-8', errors='replace')):
    r = l.rstrip('\n').split('\t')
    if r[0] == 'R':
        if videos:
            record(who, tracks, videos)
        who, tracks, videos = {}, [], []
        n['releases'] += 1
        if n['releases'] % 200000 == 0:
            print(dict(n), len(seen), flush=True)
    elif r[0] == 'A' and len(r) == 3:
        who[r[1]] = r[2]
    elif r[0] == 'T' and len(r) == 4:
        tracks.append((r[1], r[2], [x for x in r[3].split(',') if x]))
    elif r[0] == 'V' and len(r) == 5:
        videos.append(r[1:])
if videos:
    record(who, tracks, videos)
with open(os.path.join(CACHE, 'dg_yt2.tsv'), 'w', encoding='utf-8') as g:
    for (m, k, v), (sec, how, c, off) in seen.items():
        g.write(f'{m}\t{k}\t{v}\t{sec}\t{how}\t{c}\t{off if off < 9999 else ""}\n')
print(dict(n), 'videos of ours', len(seen), 'songs with one', len({q[:2] for q in seen}))
