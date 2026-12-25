"""What people play today: the hundred songs most played at Apple Music in each of its countries, as Apple publishes them. In a country without
charts of its own that says what is loved there, old songs and new.

    python3 58_most_played.py ask          reads the lists of the day
    python3 58_most_played.py LIST         says how many of them the library has, and writes the others down for `add_songs.py LIST --sure --write`:
                                           those that stand in the list of a country their artist is from, or in those of three countries
    python3 58_most_played.py credits [--write]    then: a song by several under each of them"""

import collections, http.client, itertools, json, os, re, sys, time, urllib.error, urllib.request

from common import *

AT = os.path.join(CACHE, 'most_played.json')
CS = [
    c['id'] for c in json.load(open(os.path.join(REPO, 'data/countries.json'), encoding='utf-8')) if len(c['id']) == 2
]


def get(url, tries=3):
    for k in range(tries):
        try:
            return json.load(
                urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'}), timeout=40)
            )
        except urllib.error.HTTPError as e:
            if e.code < 429 and e.code != 403:
                return None  # Apple has no shop there
            time.sleep(int(e.headers.get('Retry-After') or (75 if e.code == 403 else 3) * (k + 1)))
        except (OSError, http.client.HTTPException, ValueError):
            time.sleep(3 * (k + 1))
    return None


def ask():
    """{country: [[Apple's number, title, artist, artist's number, day released, picture, genre]]}"""
    F = {}
    for cc in CS:
        d = get(f'https://rss.marketingtools.apple.com/api/v2/{cc.lower()}/music/most-played/100/songs.json')
        R = (d or {}).get('feed', {}).get('results') or []
        if R:
            F[cc] = [
                [
                    int(r['id']),
                    r['name'],
                    r['artistName'],
                    int(r.get('artistId') or 0),
                    r.get('releaseDate') or '',
                    r.get('artworkUrl100') or '',
                    next((g['name'] for g in r.get('genres') or [] if g.get('genreId') not in ('34', None)), ''),
                ]
                for r in R
            ]
        time.sleep(0.15)
    old = json.load(open(AT, encoding='utf-8')) if os.path.exists(AT) else {'days': []}
    old['days'].append({'day': time.strftime('%Y-%m-%d'), 'of': F})
    keep(old)
    print(len(F), 'countries,', len({r[0] for L in F.values() for r in L}), 'songs')


def keep(d):
    with open(AT + '.new', 'w', encoding='utf-8') as f:
        json.dump(d, f, ensure_ascii=False, separators=(',', ':'))
    os.replace(AT + '.new', AT)


FEAT = re.compile(
    r'\s*[(\[]\s*(?:feat|ft|featuring|with|prod|from|para|de la|ost)\b.*?[)\]]|\s+(?:feat|ft)\.?\s.*$', re.I
)
# recitations are no songs, and neither is what people fall asleep to
NOT = re.compile(
    r'\bsour?at(?:e|ul)?\b|\bsurah?\b|qur.?a+n|ruqya|sudais|sheikh|shaikh|maher al|سورة|القرآن|رقية|\bnoise\b|\bsleep|\brain\b.*sound|meditat|lofi|lo-fi',
    re.I,
)
SPLIT = re.compile(r'\s*(?:, | & | x | X | y | e | et | with | feat\.? |、)\s*')


def missing(out):
    """Writes a list for add_songs.py: what stands in the list of a country its artist is from, or in those of three countries, and is not here."""
    days = json.load(open(AT, encoding='utf-8'))['days']
    songs, arts = list(rows('data/songs/*.json')), {a['id']: a for a in rows('data/artists/*.json')}
    media = {m['ap']: m['song'] for m in rows('data/media/*.json') if m.get('ap')}
    have, by = collections.defaultdict(set), collections.defaultdict(set)
    for s in songs:
        K = {k.replace(' ', '') for t in (s['title'], *(s.get('also') or ())) for k in keys(t)}
        for c in s['credits']:
            have[c['artist']] |= K
    for a in arts.values():
        for n in (a['name'], a.get('alias'), *(a.get('also') or ())):
            if n:
                by[key(n)].add(a['id'])
    where, rec = collections.defaultdict(set), {}
    for d in days:
        for cc, L in d['of'].items():
            for r in L:
                where[r[0]].add(cc)
                rec.setdefault(r[0], (cc, r))
    n, want = collections.Counter(), {}
    for i, (cc, r) in rec.items():
        n['songs'] += 1
        t = plain_title(FEAT.sub('', r[1]).strip() or r[1])
        names = [r[2], *SPLIT.split(r[2])]
        A = [a for x in names for a in by.get(key(x), ())]
        K = {k.replace(' ', '') for k in keys(t)}
        if i in media or any(K & have[a] for a in A):
            n['here'] += 1
            continue
        home = {arts[a].get('country') for a in A} & where[i]
        if (
            other_take(t)
            or NOT.search(f'{r[1]} {r[2]}')
            or not home
            and len(where[i]) < 3
            and (A or len(where[i]) < 2 and cc in ('US', 'GB'))
        ):
            n['left out'] += 1
            continue
        n['the artist is known'] += bool(A)
        k = (key(names[1]), key(t))
        if k in want:
            want[k]['in'] = sorted({*want[k]['in'], *where[i]})
            continue
        want[k] = {
            'artist': SPLIT.split(r[2])[0],
            'title': t,
            'year': int(r[4][:4] or 0),
            'store': cc,
            'apple': i,
            'in': sorted(where[i]),
        }
        if home:
            want[k]['place'] = sorted(home)[0]
    # what Apple says about each, a hundred and fifty at once, kept where add_songs.py looks for it
    at = os.path.join(CACHE, 'asked_apple.json')
    kept, rate, L = json.load(open(at, encoding='utf-8')) if os.path.exists(at) else {}, Rate(0.3), list(want.values())
    name = lambda x: '|'.join(str(x.get(f) or '') for f in ('artist', 'title', 'place', 'apple'))
    for cc, G in itertools.groupby(
        sorted((x for x in L if name(x) not in kept), key=lambda x: x['store']), key=lambda x: x['store']
    ):
        G = list(G)
        for j in range(0, len(G), 150):
            rate.wait()
            d = (
                get(
                    f'https://itunes.apple.com/lookup?id={",".join(str(x["apple"]) for x in G[j : j + 150])}&country={cc.lower()}'
                )
                or {}
            )
            by_ = {r['trackId']: r for r in d.get('results', []) if r.get('trackName')}
            for x in G[j : j + 150]:
                if x['apple'] in by_:
                    kept[name(x)] = by_[x['apple']]
    with open(at + '.new', 'w', encoding='utf-8') as f:
        json.dump(kept, f, ensure_ascii=False)
    os.replace(at + '.new', at)
    json.dump(L, open(out, 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
    print(dict(n), len(L), 'to add')
    print('; '.join(f'{x["artist"]} – {x["title"]} ({"".join(x["in"][:3])})' for x in L[:: max(1, len(L) // 60)]))


def credits(write):
    """A song by several stands under all of them whom the library knows by name: Apple writes them into one line."""
    line = {r[0]: r[2] for d in json.load(open(AT, encoding='utf-8'))['days'] for L in d['of'].values() for r in L}
    songs, arts = {s['id']: s for s in rows('data/songs/*.json')}, {a['id']: a for a in rows('data/artists/*.json')}
    size, by, n = (
        collections.Counter(c['artist'] for s in songs.values() for c in s['credits']),
        collections.defaultdict(set),
        0,
    )
    for a in arts.values():
        by[key(a['name'])].add(a['id'])
    for m in rows('data/media/*.json'):
        s = songs[m['song']]
        if m.get('ap') not in line or len(s['credits']) != 1:
            continue
        have = {s['credits'][0]['artist']}
        for x in SPLIT.split(line[m['ap']])[:6]:
            A = [a for a in by.get(key(x), ()) if size[a] > 2]
            if len(A) == 1 and A[0] not in have and len(key(x)) > 2:
                have.add(A[0])
                s['credits'].append({'artist': A[0], 'role': 'main'})
                n += 1
                if n % 60 == 1:
                    print(
                        '  ',
                        s['title'],
                        '–',
                        ', '.join(arts[c['artist']]['name'] for c in s['credits']),
                        '|',
                        line[m['ap']],
                    )
    print(n, 'more credited')
    if write:
        B = collections.defaultdict(list)
        for s in songs.values():
            B[s['id'][2]].append(s)
        for b, L in B.items():
            dump(f'{REPO}/data/songs/{b}.json', sorted(L, key=lambda s: s['id']))


if __name__ == '__main__':
    if 'ask' in sys.argv:
        ask()
    elif 'credits' in sys.argv:
        credits('--write' in sys.argv)
    else:
        missing(sys.argv[1])
