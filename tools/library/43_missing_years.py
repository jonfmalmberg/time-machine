"""A year for songs that have none: singers of old whom MusicBrainz knows by a reissue, and whoever step 16 brought. The witnesses are
Discogs, whose monthly file of releases names the songs of every pressing (step 37 writes them out when it is given a second list), its
file of masters (step 23), the Internet Archive's 78s (step 21), and MusicBrainz's first year where a life or a career makes it possible.
The first year anybody gives counts, compilations aside. It is not believed when the singer was a child or dead, or when it comes thirty
years after the singer's first record: that is the date of a reissue, and no year is better than a wrong one.

    python3 43_missing_years.py artists    the Discogs numbers of those who have songs without a year, to dg_late.txt
    python3 43_missing_years.py            says what it would do; reads the lines beginning with Y in dg_short.txt
    python3 43_missing_years.py write
    python3 43_missing_years.py late [write]   what came out only after its singer's death or the end of the band: "Hurt" is not lost because Johnny
                                           Cash died, nor "Free as a Bird". Here two must agree on the year: the first that MusicBrainz knows of any
                                           recording of that title by them, and the date Apple gives the record.
    python3 43_missing_years.py codes [write]  the year in the recording's code, where the date at Deezer is the same and the singer sang in those
                                           years: others of theirs are from then, or none is from before 1995. An old recording gets a new code
                                           when it is sold again, so of a singer nobody knows a year of, it says nothing."""

import collections, html, json, sys, time, urllib.request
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
if 'codes' in sys.argv:
    T = json.load(open(os.path.join(CACHE, 'deezer_tracks.json'), encoding='utf-8'))
    dz = {m['song']: str(m.get('dz')) for m in rows('data/media/*.json') if m['song'] in mute}
    his = collections.defaultdict(list)
    for s in songs.values():
        if year(s) and s['credits']:
            his[s['credits'][0]['artist']].append(year(s))
    n, out = collections.Counter(), {}
    for i, s in mute.items():
        r = T.get(dz.get(i)) or {}
        c, a = re.sub(r'\W', '', r.get('isrc') or ''), arts[s['credits'][0]['artist']]
        if s.get('written') or not r.get('y') or len(c) != 12 or not c[5:7].isdigit():
            continue
        y, z = int(c[5:7]) + (1900 if c[5:7] > '40' else 2000), int(r['y'])
        if abs(y - z) > 1:
            n['the two differ'] += 1
            continue
        y, L, b, one = min(y, z), his[a['id']], a.get('born') or 0, a.get('person')
        if a.get('ended') and y > a['ended'] + 1 or b and y < (b + 12 if one else b - 1):
            n['not in their life'] += 1
        elif b >= (1972 if one else 1990) or L and min(L) >= 1995 or sum(abs(x - y) <= 6 for x in L) > 1:
            n['a year'] += 1
            out[i] = y
        else:
            n['of an old singer, or of one nobody knows a year of'] += 1
    print(dict(n))
    if 'write' in sys.argv:
        B = collections.defaultdict(list)
        for i, s in songs.items():
            if i in out:
                s['released'] = {'year': out[i], 'source': 'isrc'}
            B[i[2]].append(s)
        for b, L in B.items():
            dump(f'{REPO}/data/songs/{b}.json', sorted(L, key=lambda s: s['id']))
    sys.exit()
if 'late' in sys.argv:
    AT = os.path.join(CACHE, 'apple_dates.json')
    said = json.load(open(AT, encoding='utf-8')) if os.path.exists(AT) else {}
    apple = {m['song']: str(m['ap']) for m in rows('data/media/*.json') if m.get('ap') and m['song'] in mute}
    late = {
        i: s
        for i, s in mute.items()
        if i in apple and not s.get('written') and arts[s['credits'][0]['artist']].get('ended')
    }
    need = sorted({apple[i] for i in late} - set(said))
    for i in range(0, len(need), 150):
        r = urllib.request.Request(
            'https://itunes.apple.com/lookup?id=' + ','.join(need[i : i + 150]), headers={'User-Agent': 'Mozilla/5.0'}
        )
        got = {
            str(x.get('trackId')): x.get('releaseDate', '')[:4]
            for x in json.load(urllib.request.urlopen(r, timeout=60))['results']
        }
        said.update({n: got.get(n, '') for n in need[i : i + 150]})
        time.sleep(4)
    json.dump(said, open(AT, 'w', encoding='utf-8'))
    title = lambda s: key(s['title'])
    # Somebody whose records are written down: a song of theirs that nobody knows from before their death was not out before it. Of a singer with six
    # songs here, the record of 2019 is the first that anybody entered.
    pop = {m['song']: m.get('pop') or 0 for m in rows('data/media/*.json')}
    own = collections.defaultdict(list)
    for s in songs.values():
        if s['credits']:
            own[s['credits'][0]['artist']].append(s)

    def told_of(a):
        L = own[a]
        return (
            len(L) >= 25 and sum(bool(year(s)) for s in L) >= 0.8 * len(L) and max(pop.get(s['id'], 0) for s in L) >= 60
        )

    mb, _ = known({(arts[s['credits'][0]['artist']]['name'], title(s)) for s in late.values()})
    n, out = collections.Counter(), {}
    for i, s in late.items():
        a = arts[s['credits'][0]['artist']]
        y, z = mb.get((norm(a['name']), title(s)), 0), int(said.get(apple[i]) or 0)
        if not y or not z:
            n['only one witness'] += 1
        elif abs(y - z) > 1:
            n['they do not agree'] += 1
        elif y > a['ended'] + 1 and not told_of(a['id']):
            n['perhaps only issued again'] += 1
        else:
            out[i] = min(y, z)
            n['after the end' if y > a['ended'] + 1 else 'in their time'] += 1
    print(len(late), 'by those who are gone;', dict(n))
    for i in sorted(
        (i for i in out if out[i] > arts[songs[i]['credits'][0]['artist']]['ended'] + 1), key=lambda i: -pop.get(i, 0)
    ):
        a = arts[songs[i]['credits'][0]['artist']]
        print(out[i], '|', songs[i]['title'][:60], '|', a['name'], a.get('ended'))
    if 'write' in sys.argv:
        B = collections.defaultdict(list)
        for i, s in songs.items():
            if i in out:
                s['released'] = {'year': out[i], 'source': 'musicbrainz'}
            B[i[2]].append(s)
        for b, L in B.items():
            dump(f'{REPO}/data/songs/{b}.json', sorted(L, key=lambda s: s['id']))
    sys.exit()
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
