"""Discogs' artists are matched to MusicBrainz's by the links MusicBrainz keeps, and where there is none by a name that only one artist
has there and a title the two have in common. Then what step 23 read is written down under the MusicBrainz artist.
Run after steps 5 and 23, before steps 20 and 25.

    python3 24_discogs_match.py <folder with dg_masters.tsv and dg_videos.tsv>

Writes dg_years.tsv (MusicBrainz artist, title key, year of the first single or album of that name), dg_styles.tsv (MusicBrainz artist, the styles most of their records are filed
under), dg_yt.tsv (MusicBrainz artist, title key, video, seconds, how it was read, how often it was linked) and dg_artists.tsv (Discogs
artist, MusicBrainz artist), which step 37 goes by."""

import collections, os, re, sys
from common import *

SRC = sys.argv[1]
want = {j['mb'] for j in lines('artists_mb.jsonl')} | set(json.load(open(os.path.join(CACHE, 'c1_artists.json'))))
num, name = {}, {}
for l in open(os.path.join(CACHE, 'mb_artist_country.tsv'), encoding='utf-8'):
    i, m, n = l.rstrip('\n').split('\t')[:3]
    if m in want:
        num[int(i)] = m
        name[m] = key(n)
url = {}
for l in open(DUMP + 'url', encoding='utf-8'):
    if 'discogs.com/artist/' in l:
        r = l.split('\t', 3)
        d = re.search(r'discogs\.com/artist/(\d+)', r[2])
        if d:
            url[r[0]] = d[1]
of = collections.defaultdict(set)  # Discogs artist -> MusicBrainz artists
linked = set()
for l in open(DUMP + 'l_artist_url', encoding='utf-8'):
    r = l.split('\t', 4)
    if r[3] in url and int(r[2]) in num:
        m = num[int(r[2])]
        of[url[r[3]]].add(m)
        linked.add(m)
print('artists', len(want), 'linked', len(linked), flush=True)

# the others: the same name, one artist of that name there, and a title in common
by_name = collections.defaultdict(set)
for m in want - linked:
    if m in name:
        by_name[name[m]].add(m)
titles = collections.defaultdict(set)
for j in lines('c2_titles.jsonl'):
    m = num.get(j[0])
    if m and m not in linked:
        titles[m].add(j[1])
there = collections.defaultdict(lambda: collections.defaultdict(set))
for l in open(os.path.join(SRC, 'dg_masters.tsv'), encoding='utf-8'):
    a, n, k, _ = l.split('\t', 3)
    if n in by_name:
        there[n][a].add(k)
late = 0
for n, A in there.items():
    M = by_name[n]
    if len(M) > 1:
        continue
    (m,) = M
    best = sorted(((len(K & titles[m]), a) for a, K in A.items()), reverse=True)
    if best[0][0] >= (1 if len(best) == 1 else 2) and (len(best) == 1 or best[0][0] > best[1][0]):
        of[best[0][1]].add(m)
        late += 1
print('matched by name and title', late, flush=True)
with open(os.path.join(CACHE, 'dg_artists.tsv'), 'w', encoding='utf-8') as g:
    for a, M in of.items():
        for m in M:
            g.write(f'{a}\t{m}\n')
del there, titles

Y, STYLE, WORKS = {}, collections.defaultdict(collections.Counter), collections.Counter()
for l in open(os.path.join(SRC, 'dg_masters.tsv'), encoding='utf-8'):
    a, _, k, y, st = l.rstrip('\n').split('\t', 4)
    for m in of.get(a, ()):
        q = (m, k)
        Y[q] = min(int(y), Y.get(q, 9999))
        if st:
            WORKS[m] += 1
            STYLE[m].update(st.split('|'))
with open(os.path.join(CACHE, 'dg_styles.tsv'), 'w', encoding='utf-8') as g:
    for m, C in STYLE.items():  # what at least a fifth of an artist's records are filed under
        L = [f'{s}:{n}' for s, n in C.most_common(5) if n >= max(1, WORKS[m] / 5)]
        if L:
            g.write(m + '\t' + '|'.join(L) + '\n')
with open(os.path.join(CACHE, 'dg_years.tsv'), 'w', encoding='utf-8') as g:
    for (m, k), y in Y.items():
        g.write(f'{m}\t{k}\t{y}\n')
print('years', len(Y), flush=True)
n = 0
with open(os.path.join(CACHE, 'dg_yt.tsv'), 'w', encoding='utf-8') as g:
    for l in open(os.path.join(SRC, 'dg_videos.tsv'), encoding='utf-8'):
        a, _, rest = l.split('\t', 2)
        for m in of.get(a, ()):
            g.write(m + '\t' + rest)
            n += 1
print('videos', n)
