"""A year for songs that have none: singers of old whom MusicBrainz knows by a reissue, and whoever step 16 brought. The witnesses are
Discogs, whose monthly file of releases names the songs of every pressing (step 37 writes them out when it is given a second list), its
file of masters (step 23), the Internet Archive's 78s (step 21), and MusicBrainz's first year where a life or a career makes it possible.
The first year anybody gives counts, compilations aside. It is not believed when the singer was a child or dead, or when it comes thirty
years after the singer's first record: that is the date of a reissue, and no year is better than a wrong one.

    python3 43_missing_years.py artists    the Discogs numbers of those who have songs without a year, to dg_late.txt
    python3 43_missing_years.py            says what it would do; reads the lines beginning with Y in dg_short.txt
    python3 43_missing_years.py write"""

import collections, html, sys
from common import *

NOW = 2026
arts = {r['id']: r for r in rows('data/artists/*.json')}
songs = {r['id']: r for r in rows('data/songs/*.json')}
year = lambda s: (s.get('released') or {}).get('year')
mute = {i: s for i, s in songs.items() if not year(s) and not s.get('work') and s['credits']}
who = {c['artist'] for s in mute.values() for c in s['credits'][:1]}
mine = collections.defaultdict(set)  # MusicBrainz id -> ours
for a in who:
    if arts[a].get('mb'):
        mine[arts[a]['mb']].add(a)
of = collections.defaultdict(set)  # Discogs number -> ours
for l in open(os.path.join(CACHE, 'dg_artists.tsv'), encoding='utf-8'):
    d, m = l.rstrip('\n').split('\t')
    of[d] |= mine.get(m, set())
of = {d: A for d, A in of.items() if A}
print(len(mute), 'songs without a year, by', len(who), 'artists,', len(set().union(*of.values())), 'of them at Discogs')
if 'artists' in sys.argv:
    with open(os.path.join(CACHE, 'dg_late.txt'), 'w') as g:
        g.write('\n'.join(of) + '\n')
    sys.exit()

want = collections.defaultdict(list)  # (artist, title key) -> songs
for i, s in mute.items():
    for t in (s['title'], *(s.get('also') or ())):
        for k in keys(t):
            want[s['credits'][0]['artist'], k.replace(' ', '')].append(i)
first = {}  # artist -> the year of the first record anybody dates
said = collections.defaultdict(dict)  # song -> source -> year


def told(a, k, y, by):
    if 1890 <= y <= NOW:
        first[a] = min(y, first.get(a, 9999))
        for i in want.get((a, k), ()):
            said[i][by] = min(y, said[i].get(by, 9999))


for s in songs.values():
    if year(s):
        for c in s['credits'][:1]:
            if c['artist'] in who:
                first[c['artist']] = min(year(s), first.get(c['artist'], 9999))
short = {}
for name in ('dg_short.txt', 'dg_short2.txt'):
    p = os.path.join(CACHE, name)
    for l in open(p, encoding='utf-8', errors='replace') if os.path.exists(p) else ():
        if l[0] == 'Y':
            r = l.rstrip('\n').split('\t')
            if len(r) == 5 and r[4] != 'c' and r[2] in of:
                t = r[3]
                if t not in short:
                    x = html.unescape(t)
                    short[t] = '' if other_take(x) else key(x).replace(' ', '')
                if short[t]:
                    for a in of[r[2]]:
                        told(a, short[t], int(r[1]), 'discogs')
p = os.path.join(CACHE, 'dg_masters.tsv')
for l in open(p, encoding='utf-8') if os.path.exists(p) else ():
    r = l.split('\t')
    if r[0] in of and r[3].isdigit():
        for a in of[r[0]]:
            told(a, r[2].replace(' ', ''), int(r[3]), 'discogs')
names = collections.defaultdict(set)
for a in who:
    for x in (arts[a]['name'], arts[a].get('alias'), *(arts[a].get('also') or ())):
        if x and len(norm(x)) > 6:
            names[norm(x)].add(a)
for t, c, y in lines('old_records.jsonl'):
    if any(norm(x) in names for x in c) and not other_take(t):
        for a in {a for x in c for a in names.get(norm(x), ())}:
            told(a, key(t).replace(' ', ''), y, 'archive')


def possible(a, y):
    r = arts[a]
    b, e = r.get('born'), r.get('ended')
    if e and y > e + 1:
        return False
    if b and r.get('person'):
        if not b + 12 <= y <= b + 65:
            return False
    elif b and y < b - 2:
        return False
    return y <= first.get(a, y) + 30


n, out = collections.Counter(), {}
for i, W in said.items():
    a = songs[i]['credits'][0]['artist']
    L = sorted((y, by) for by, y in W.items() if possible(a, y))
    if L:
        out[i] = L[0]
        n[L[0][1]] += 1
    else:
        n['not believed'] += 1
print(len(out), 'get one', dict(n))
print(sorted(collections.Counter(y // 10 * 10 for y, _ in out.values()).items()))
import random

random.seed(5)
for i in random.sample(sorted(out), min(70, len(out))):
    a = arts[songs[i]['credits'][0]['artist']]
    print(
        a.get('country'),
        a['name'],
        a.get('born', ''),
        '|',
        songs[i]['title'],
        '|',
        *out[i],
        '| first record',
        first.get(a['id']),
    )
if 'write' in sys.argv:
    B = collections.defaultdict(list)
    for i, s in songs.items():
        if i in out:
            s['released'] = {'year': out[i][0], 'source': out[i][1]}
        B[i[2]].append(s)
    for b, L in B.items():
        dump(f'{REPO}/data/songs/{b}.json', sorted(L, key=lambda s: s['id']))
