"""The singers and bands a country would miss first, named by hand in artists_by_name.txt, from every country. Whoever is not in the
library, or has fewer than eight songs there, gets the songs the services show first for him, twelve in all.

    python3 add_artists.py who               who is missing, who has few songs, and whose name only somebody from elsewhere bears
    python3 add_artists.py ask               asks Apple and Deezer; the answers are kept in asked_people.json
    python3 add_artists.py                   says what would be added
    python3 add_artists.py --write
    (after any of them the name of another list than artists_by_name.txt)

A line of the list is a country, `LS: Tsepo Tshola; *Sankomota; Ntate Stunna = Stunna`, or a genre of that country, `LS/famo: *Famole`, when
all that these artists do belongs to it: their songs then get the genre too. A star marks artists of old, whose songs get no year from a
service, because its date is that of a later pressing; "=" gives another name a catalogue may use; "@FR" says that MusicBrainz has the
same person under France.

Who an artist is, MusicBrainz says, by any name it has for him, and MusicBrainz and Wikidata know his number at Apple and Deezer. Where
neither knows a number, the artist of that very name is taken, but only if two of the songs shown are titles MusicBrainz has of him, or if
the name is long enough to mean one person and MusicBrainz knows nobody else who bears it. An artist the library has under another
spelling gets the name asked for as one of his names, so that the search finds him by it."""

import array, collections, concurrent.futures as cf, importlib, json, queue, re, sys, time, urllib.parse, urllib.request
from common import *
from styles import Styles

LIST = [x for x in sys.argv[1:] if x not in ('who', 'ask', '--write')] or [os.path.join(HERE, 'artists_by_name.txt')]
AT = os.path.join(CACHE, 'asked_people.json')
KEPT = json.load(open(AT, encoding='utf-8')) if os.path.exists(AT) else {}
EACH, FEW, NOW = 12, 8, time.gmtime().tm_year
LOCK = threading.Lock()
DEEZER, APPLE = Rate(9), Rate(0.32)
PIECE = importlib.import_module('31_famous_artists').PIECE
# Where Apple has no shop, a neighbour's or the largest one is asked.
SHOP = {
    'CN': 'cn',
    'KP': 'kr',
    'IR': 'us',
    'SY': 'lb',
    'SD': 'eg',
    'SO': 'gb',
    'ER': 'us',
    'CU': 'us',
    'PR': 'us',
    'GP': 'fr',
}
SHOP |= {
    'MQ': 'fr',
    'GF': 'fr',
    'RE': 'fr',
    'BD': 'gb',
    'PK': 'gb',
    'HT': 'us',
    'DJ': 'fr',
    'TG': 'fr',
    'GN': 'fr',
    'BI': 'fr',
}
SHOP |= {
    'CF': 'fr',
    'KM': 'fr',
    'TL': 'pt',
    'PF': 'fr',
    'NC': 'fr',
    'GL': 'dk',
    'FO': 'dk',
    'SM': 'it',
    'LS': 'za',
    'PS': 'jo',
}
COLLECTION = re.compile(
    r'best|greatest|hits|collection|anthology|\bvol|years|essential|gold|platinum|legend|complete|classic|original|lo mejor|[ée]xitos|'
    r'sucessos|melhor|coletânea|meilleur|succès|compil|selection|memorial|history|treasury|evergreen|ultimate|remember|retro|oldies|'
    r'전집|베스트|히트|ベスト|全曲集|大全集|精選|精选|經典|经典|金曲|名曲|集锦|珍藏|懷舊|怀旧|tuyển|chọn lọc|รวม|อมตะ|kumpulan|terbaik|kenangan|koleksi|'
    r'اجمل|أجمل|روائع|كلاسيك|أفضل|افضل|مجموعة|лучш|золот|избран|хиты|największe|przeboje|zlatá|legjobb|най-добр|επιτυχ',
    re.I,
)
# Countries whose singers the pages of a neighbour count as their own.
NEAR = [
    {'CN', 'HK', 'TW', 'MO'},
    {'SG', 'MY'},
    {'IN', 'PK', 'BD'},
    {'CD', 'CG'},
    {'GP', 'MQ', 'GF', 'DM'},
    {'PR', 'US'},
    {'GB', 'IE'},
]
NEAR += [
    {'EG', 'LB', 'SY', 'PS', 'JO'},
    {'SA', 'KW', 'BH', 'QA', 'AE', 'OM', 'YE', 'IQ'},
    {'CZ', 'SK', 'XC'},
    {'DE', 'AT', 'CH', 'XG'},
]
NEAR += [
    {'RS', 'BA', 'HR', 'ME', 'MK', 'SI', 'XK', 'AL', 'YU'},
    set('RU SU UA BY KZ GE AM AZ UZ LV LT EE MD TM KG TJ'.split()),
]


def flat(x):
    """A name as names are compared: no gaps, no accents, and no article before it."""
    n = norm(x)
    return (n[4:] if n[:4] == 'the ' and len(n) > 7 else n).replace(' ', '')


def near(c, cc):
    return c == cc or any(c in g and cc in g for g in NEAR)


def wanted():
    """[(country, genre or '', the artist's names, of old, country MusicBrainz has him under or '')] from the lists."""
    for f in LIST:
        for line in open(f, encoding='utf-8'):
            cc, _, L = line.strip().partition(': ')
            for x in filter(None, (y.strip() for y in L.split(';'))) if cc[:1] != '#' else ():
                old, x = x[0] == '*', x.lstrip('*')
                m = re.search(r'\s*@([A-Z]{2})$', x)
                yield (
                    *(cc.split('/') + [''])[:2],
                    [y.strip() for y in x[: m.start() if m else None].split(' = ')],
                    old,
                    m[1] if m else '',
                )


def people(W, HOME):
    """Who the artists asked for are at MusicBrainz, by name or by any other name it has for them: {(country, first name): {n: number, mb,
    cc, name, names, born, ended, person, there}}. `there` is set where only somebody from elsewhere bears the name."""
    want = {flat(n) for _, _, N, _, _ in W for n in N} - {''}
    hit, rec, other = collections.defaultdict(set), {}, collections.defaultdict(list)
    for l in open(DUMP + 'artist', encoding='utf-8'):
        r = l.split('\t', 4)
        for x in (r[2], ' '.join(reversed(r[3].split(', ')))):
            if flat(x) in want:
                hit[flat(x)].add(int(r[0]))
    A = [l.split('\t', 3) for l in open(DUMP + 'artist_alias', encoding='utf-8')]
    for r in A:
        if flat(r[2]) in want:
            hit[flat(r[2])].add(int(r[1]))
    H = set().union(*hit.values())
    for r in A:
        if int(r[1]) in H:
            other[int(r[1])].append(r[2])
    for l in open(os.path.join(CACHE, 'mb_artist_country.tsv'), encoding='utf-8'):
        n = int(l.split('\t', 1)[0])
        if n in H:
            r = (l.rstrip('\n').split('\t') + [''] * 4)[:8]
            rec[n] = {
                'n': n,
                'mb': r[1],
                'cc': HOME.get(r[1]) or r[3].split('-')[0],
                'name': r[2],
                'person': r[6] == '1',
            }
            rec[n] |= {f: int(v) for f, v in (('born', r[4]), ('ended', r[5])) if v.isdigit() and int(v) > 0}
            rec[n]['names'] = list(dict.fromkeys([r[2], *other[n]]))
    of, used = {}, collections.Counter()
    for l in open(DUMP + 'artist_credit_name', encoding='utf-8'):
        r = l.split('\t', 3)
        if int(r[2]) in H:
            of.setdefault(int(r[0]), []).append(int(r[2]))
    for l in open(DUMP + 'artist_credit', encoding='utf-8'):
        r = l.split('\t', 4)
        for a in of.get(int(r[0]), ()):
            used[a] += int(r[3])
    out = {}
    for cc, _, N, _, at in W:
        C = {a for n in N for a in hit.get(flat(n), ()) if a in rec}
        here = (
            [a for a in C if at and rec[a]['cc'] == at]
            or [a for a in C if near(rec[a]['cc'], cc)]
            or [a for a in C if not rec[a]['cc']]
        )
        if C:
            best = max(here or C, key=lambda a: used[a])
            out[cc, N[0]] = rec[best] | {'there': not here, 'used': used[best]}
    return out


def pages(P):
    """The numbers these artists have at Apple and Deezer: {MusicBrainz id: {'ap': [...], 'dz': [...]}}, from MusicBrainz's links and, for
    whoever has none there, from Wikidata. P: [(number, MusicBrainz id)]."""
    num, item, of = dict(P), {}, collections.defaultdict(set)
    out = {m: {'ap': [], 'dz': []} for m in num.values()}
    for l in open(DUMP + 'l_artist_url', encoding='utf-8'):
        r = l.split('\t', 4)
        if int(r[2]) in num:
            of[int(r[3])].add(num[int(r[2])])
    LINK = (
        ('ap', re.compile(r'(?:music|itunes)\.apple\.com/(?:[a-z]{2}/)?artist/(?:[^/]*/)?(?:id)?(\d+)')),
        ('dz', re.compile(r'deezer\.com/(?:[a-z]{2}/)?artist/(\d+)')),
        ('wd', re.compile(r'wikidata\.org/wiki/(Q\d+)')),
    )
    for l in open(DUMP + 'url', encoding='utf-8'):
        r = l.split('\t', 3)
        for k, p in LINK if int(r[0]) in of else ():
            q = p.search(r[2])
            for m in of[int(r[0])] if q else ():
                if k == 'wd':
                    item[q[1]] = m
                elif q[1] not in out[m][k]:
                    out[m][k].append(q[1])
    asked = [q for q, m in sorted(item.items()) if (not out[m]['ap'] or not out[m]['dz']) and 'wd:' + q not in KEPT]
    for i in range(0, len(asked), 250) if 'ask' in sys.argv else ():
        got = collections.defaultdict(list)
        for b in importlib.import_module('31_famous_artists').wikidata(
            'SELECT ?q ?p ?v WHERE { VALUES ?q { %s } { ?q wdt:P2850 ?v . BIND("ap" AS ?p) } UNION { ?q wdt:P2722 ?v . BIND("dz" AS ?p) } }'
            % ' '.join('wd:' + q for q in asked[i : i + 250])
        ):
            got[b['q']].append([b['p'], b['v']])
        KEPT.update({'wd:' + q: got.get(q, []) for q in asked[i : i + 250]})
        time.sleep(1)
    for q, m in item.items():
        for k, v in KEPT.get('wd:' + q, ()):
            if v not in out[m][k]:
                out[m][k].append(v)
    return out


def titles(N):
    """What MusicBrainz has of the artists with these numbers: {number: {title key: [title, recordings, first year, id of a recording]}}."""
    credit, out, Y = {}, collections.defaultdict(dict), array.array('H')
    for l in open(DUMP + 'artist_credit_name', encoding='utf-8'):
        r = l.split('\t', 3)
        if int(r[2]) in N:
            credit.setdefault(r[0], []).append(int(r[2]))
    Y.frombytes(open(os.path.join(CACHE, 'rec_year.bin'), 'rb').read())
    for l in open(DUMP + 'recording', encoding='utf-8'):
        r = l.split('\t', 4)
        if r[3] in credit and not other_take(r[2]):
            y = Y[int(r[0])]
            for a in credit[r[3]]:
                for k in keys(r[2]):
                    t = out[a].setdefault(k.replace(' ', ''), [r[2], 0, 0, r[1]])
                    t[1] += 1
                    if y and (not t[2] or y < t[2]):
                        t[2:] = y, r[1]
    return out


# ---- the services ----
def keep():
    with LOCK:
        with open(AT + '.new', 'w', encoding='utf-8') as f:
            json.dump(dict(KEPT), f, ensure_ascii=False)
        os.replace(AT + '.new', AT)


def deezer_page(d, dated):
    """The songs Deezer shows first for one artist: [[id, title, artist's id, album, picture, rank, date, [who is on it]]]."""
    k = f'dz:{d}'
    if k in KEPT:
        return
    try:
        T = deezer(f'artist/{d}/top', DEEZER, limit=50) or []
        A = deezer(f'artist/{d}/albums', DEEZER, limit=200) or [] if T and dated else []
    except OSError as e:
        return print(e, d, flush=True)
    date = {a['id']: a.get('release_date') or '' for a in A}
    KEPT[k] = [
        [
            r['id'],
            r['title'],
            r['artist']['id'],
            r['album']['title'],
            r['album'].get('md5_image') or '',
            r['rank'],
            date.get(r['album']['id'], ''),
            [c['name'] for c in r.get('contributors', [])],
        ]
        for r in T
        if r.get('readable', True) and r.get('preview')
    ]


def deezer_albums(d):
    """For whom that list is empty or short, because hardly anybody has played him there lately: the songs on his five best known albums."""
    k = f'da:{d}'
    if k in KEPT:
        return
    try:
        A = deezer(f'artist/{d}/albums', DEEZER, limit=100) or []
        L = {}
        for a in sorted(A, key=lambda a: -(a.get('fans') or 0))[:5]:
            for r in deezer(f'album/{a["id"]}/tracks', DEEZER, limit=60) or []:
                if r['artist']['id'] == int(d) and r.get('readable', True) and r.get('preview'):
                    t = key(clean(r['title']))
                    if t not in L or L[t][5] < r['rank']:
                        date = a.get('release_date') or ''
                        L[t] = [
                            r['id'],
                            r['title'],
                            int(d),
                            a['title'],
                            a.get('md5_image') or '',
                            r['rank'],
                            date,
                            [r['artist']['name']],
                        ]
    except OSError as e:
        return print(e, d, flush=True)
    KEPT[k] = sorted(L.values(), key=lambda r: -r[5])[:40]


def his(d):
    """The songs Deezer has shown of an artist, the most played first."""
    return [*KEPT.get(f'dz:{d}', ()), *KEPT.get(f'da:{d}', ())]


def at_deezer(x):
    """By number, else the artists of exactly his names there, who has the most followers first."""
    for d in x['dz'][:3]:
        deezer_page(d, not x['old'])
        if len(songs_of(x)) < EACH:
            deezer_albums(d)
    for n in x['names'][:5]:
        if len(songs_of(x)) >= EACH:
            return
        k = 'named:' + flat(n)
        if k not in KEPT:
            try:
                L = deezer('search/artist', DEEZER, q=n, limit=15) or []
            except OSError as e:
                print(e, n, flush=True)
                continue
            L = sorted((r for r in L if flat(r['name']) == flat(n)), key=lambda r: -(r.get('nb_fan') or 0))
            KEPT[k] = [[r['id'], r['name'], r.get('nb_fan') or 0] for r in L[:4]]
        for d, _, _ in KEPT[k][:3]:
            deezer_page(d, not x['old'])
            if len(songs_of(x)) < EACH:
                deezer_albums(d)


FIELDS = (
    'trackId trackName artistId artistName collectionName releaseDate primaryGenreName previewUrl artworkUrl100'.split()
)


def apple(kind, tries=4, **q):
    u = f'https://itunes.apple.com/{kind}?' + urllib.parse.urlencode(q)
    for i in range(tries):
        APPLE.wait()
        try:
            r = urllib.request.Request(u, headers={'User-Agent': 'world-music-time-machine/2.0'})
            return json.load(urllib.request.urlopen(r, timeout=25)).get('results', [])
        except (OSError, ValueError) as e:
            time.sleep(60 if getattr(e, 'code', 0) in (403, 429) else 5 * (i + 1))


def shop(cc):
    return SHOP.get(cc, cc.lower())


def at_shop(A, s):
    """The songs of these artists there. A question that finds no answer, as happens with some long lists, is asked again in halves."""
    R = apple('lookup', 2 if len(A) > 1 else 1, id=','.join(A), entity='song', limit=60, country=s)
    if R is None and len(A) > 1:
        return at_shop(A[: len(A) // 2], s) + at_shop(A[len(A) // 2 :], s)
    return R or []


def apple_pages(jobs):
    """Apple's lists, ten artists a question. jobs: {Apple's number: country}. First the shop at home, then the American one for whoever
    has nothing there."""
    for again in (False, True):
        by = collections.defaultdict(list)
        for a, cc in jobs.items():
            if (not KEPT.get(f'ap:{a}') and f'us:{a}' not in KEPT) if again else f'ap:{a}' not in KEPT:
                by['us' if again else shop(cc)].append(a)
        for s, A in sorted(by.items()):
            for i in range(0, len(A), 10):
                R = at_shop(A[i : i + 10], s)
                for a in A[i : i + 10]:
                    KEPT[f'ap:{a}'] = [
                        [r.get(f) for f in FIELDS] for r in R if r.get('kind') == 'song' and str(r.get('artistId')) == a
                    ]
                    if again:
                        KEPT[f'us:{a}'] = 1
        if by:
            keep()


def at_apple(x):
    return f'who:{shop(x["cc"])}|{flat(x["names"][0])}'


def named_at_apple(L):
    """The artists of these names there, and then their lists."""
    for x in L:
        if at_apple(x) not in KEPT:
            R = apple('search', term=x['names'][0], entity='musicArtist', country=shop(x['cc']), limit=8)
            N = {flat(n) for n in x['names']}
            if R is not None:
                R = [r for r in R if r.get('artistName') and any(flat(h) in N for h in halves(r['artistName']))]
                KEPT[at_apple(x)] = [[str(r['artistId']), r['artistName'], r.get('primaryGenreName') or ''] for r in R][
                    :3
                ]
    apple_pages({r[0]: x['cc'] for x in L for r in KEPT.get(at_apple(x), ())})


def ask(X):
    """X: the artists who need songs. Both services at once; Apple is asked by name only for whom Deezer has too little."""
    thin = queue.PriorityQueue()

    def rest():
        apple_pages({a: x['cc'] for x in X for a in x['ap'][:2]})
        print('by number at Apple: done', flush=True)
        n = 0
        while True:
            L = [thin.get()[2] for _ in range(max(1, min(40, thin.qsize())))]
            named_at_apple([x for x in L if x and len(songs_of(x)) < EACH])
            n += len(L)
            print(n, 'by name at Apple,', thin.qsize(), 'wait', flush=True)
            if None in L:
                return

    t = threading.Thread(target=rest)
    t.start()
    # Apple takes twenty questions a minute: the countries whose own letters Deezer hardly has come first, then whoever has next to nothing
    FIRST = ('KR', 'JP', 'CN', 'HK', 'TW', 'VN', 'TH', 'RU')
    X = sorted(X, key=lambda x: x['cc'] not in FIRST)
    with cf.ThreadPoolExecutor(9) as ex:
        for i, (x, _) in enumerate(zip(X, ex.map(at_deezer, X))):
            got = len(songs_of(x))
            if got < (EACH if x['cc'] in FIRST else 3):
                thin.put((x['cc'] not in FIRST, i, x))
            if i % 200 == 199:
                keep()
                print(i + 1, 'of', len(X), 'at Deezer', flush=True)
    thin.put((True, len(X), None))
    keep()
    t.join()
    keep()


# ---- whose songs, and which ----
def clean(t):
    """A title as it is printed: without the guests, a footnote's number, or the translation some records put behind two spaces."""
    t = re.sub(r'[(\[][^)\]]*[)\]]', lambda m: ' '.join(m[0].split()), t or '')
    t = re.split(r'\s{2,}', re.sub(r'\s*\[\d+\]$', '', t).strip())[0]
    return plain_title(re.sub(r'\s*[(\[]?\b(?:feat|ft|featuring|with)\b\.?\s[^)\]]*[)\]]?', '', t, flags=re.I).strip())


def good(t):
    """The key of a title that is a song and no other take of one, or ''."""
    k = key(clean(t)).replace(' ', '')
    return '' if not k or len(clean(t)) > 80 or '_' in t or PIECE.search(t) or other_take(t) or NOTE.search(t) else k


def theirs(x, L):
    """Whether a list found by name alone is this artist's. L: title keys."""
    K = {k for k in L if k}
    same = len(K & x['titles'].keys())
    if same >= 2 or (same and len(K) < 6):
        return True
    n = x['names'][0]
    long = len(flat(n)) >= 9 or (len(n.split()) >= 2 and len(flat(n)) >= 7) or not latin(n)
    return bool(long and not x['there'] and (not x['mb'] or len(x['titles']) < 8))


def songs_of(x):
    """What the services show of an artist, joined by title, the best placed first: {title key: {t, score, date, ap, dz ...}}."""
    S = {}

    def put(L, whose, form):
        i = 0
        for r in L:
            k = good(r[1])
            f = form(r) if k and str(r[2]) == whose else None
            if f:
                o = S.setdefault(k, {'score': 0, 'date': ''})
                o['score'] += 1 / (3 + i)
                o['date'] = min(filter(None, (o['date'], f.pop('date'))), default='')
                S[k] = {
                    **{a: b for a, b in f.items() if b},
                    't': clean(r[1]),
                    **{a: b for a, b in o.items() if b or a in ('date', 'score')},
                }
                i += 1

    def from_apple(a):
        put(
            KEPT.get(f'ap:{a}', []),
            str(a),
            lambda r: (
                {
                    'ap': r[0],
                    'prev': r[7],
                    'art': r[8],
                    'style': r[6],
                    'date': '' if COLLECTION.search(r[4] or '') else (r[5] or '')[:4],
                }
                if r[7]
                else None
            ),
        )

    def from_deezer(d):
        put(
            his(d),
            str(d),
            lambda r: {
                'dz': r[0],
                'pic': r[4],
                'rank': r[5],
                'on': r[7],
                'date': '' if COLLECTION.search(r[3] or '') else (r[6] or '')[:4],
            },
        )

    for a in x['ap'][:2]:
        from_apple(a)
    for d in x['dz'][:3]:
        from_deezer(d)
    if not S:
        for a, _, _ in KEPT.get(at_apple(x), ()):
            if theirs(x, [good(t[1]) for t in KEPT.get(f'ap:{a}', ())]) and KEPT.get(f'ap:{a}'):
                from_apple(a)
                break
    if len(S) < EACH and not x['dz']:
        for n in x['names'][:5]:
            for d, _, _ in KEPT.get('named:' + flat(n), [])[:3]:
                if his(d) and theirs(x, [good(t[1]) for t in his(d)]):
                    from_deezer(d)
                    break
    for k, o in S.items():
        o['score'] += min(0.3, 0.06 * x['titles'].get(k, (0, 0))[1])
    return dict(sorted(S.items(), key=lambda q: -q[1]['score']))


def main():
    songs = {r['id']: r for r in rows('data/songs/*.json')}
    arts = {r['id']: r for r in rows('data/artists/*.json')}
    n = collections.Counter(c['artist'] for s in songs.values() for c in s['credits'])
    HOME = {j['mb']: j['country'] for j in json.load(open(REPO + '/data/homes.json', encoding='utf-8'))['artists']}
    W = list(wanted())
    P = people(W, HOME)
    mine, by_name = {a['mb']: i for i, a in arts.items() if a.get('mb')}, collections.defaultdict(list)

    def called(a):
        return {flat(h) for y in (a['name'], a.get('alias'), *(a.get('also') or ())) for h in halves(y or '')} - {''}

    for i, a in arts.items():
        for y in called(a):
            by_name[y].append(i)
    X, seen, more = [], set(), 0
    for cc, genre, N, old, at in W:
        p = P.get((cc, N[0])) or {'n': 0, 'mb': '', 'cc': '', 'names': [], 'there': False}
        a = mine.get(p['mb'])
        if not a:
            # one of ours with another number is another person, unless only somebody from elsewhere has the name there
            L = [i for y in N for i in by_name.get(flat(y), ()) if near(arts[i].get('country') or cc, cc)]
            a = max(
                (i for i in L if not arts[i].get('mb') or not p['mb'] or p['there']), key=lambda i: n[i], default=None
            )
        if (a or (cc, flat(N[0]))) in seen:
            continue
        seen.add(a or (cc, flat(N[0])))
        x = {
            'cc': cc,
            'genre': genre,
            'old': old,
            'at': at,
            'a': a,
            'have': n[a] if a else 0,
            'home': p['cc'],
            'ap': [],
            'dz': [],
            'titles': {},
        }
        x |= {f: p.get(f) for f in ('n', 'mb', 'there', 'born', 'ended', 'person')}
        # the names in our letters first: a catalogue abroad has him under one of those
        x['elsewhere'] = [] if a else [i for y in N for i in by_name.get(flat(y), ())]
        x['names'] = list(dict.fromkeys([*N, *([] if p['there'] else sorted(p['names'], key=lambda y: not latin(y)))]))
        X.append(x)
        if a and not p['there']:
            new = [y for y in N if flat(y) and flat(y) not in called(arts[a])]
            if new:
                arts[a]['also'] = [*(arts[a].get('also') or ()), *new]
                more += 1
    need = [x for x in X if x['have'] < FEW]
    print(
        *(
            len(X),
            'artists,',
            sum(not x['have'] for x in X),
            'not in the library,',
            sum(0 < x['have'] < FEW for x in X),
        ),
        *('with fewer than', FEW, 'songs;', more, 'get a name more'),
        flush=True,
    )
    if 'who' in sys.argv:
        by, far = collections.defaultdict(list), []
        for x in need:
            by[x['cc']].append(x['names'][0] + (f' {x["have"]}' if x['have'] else ''))
            if x['there']:
                far.append(f'{x["cc"]} {x["names"][0]} @{x["home"]}')
        for cc, L in sorted(by.items()):
            print(cc, len(L), '; '.join(L))
        return print('only from elsewhere:', len(far), '; '.join(far))
    for x in need:
        if x['there']:
            x |= {'n': 0, 'mb': ''}
    Q = {x['n']: x['mb'] for x in need if x['mb']}
    G, T = pages(list(Q.items())), titles(Q.keys())
    for x in need:
        if x['mb']:
            x |= {'titles': T.get(x['n'], {}), **G[x['mb']]}
    if 'ask' in sys.argv:
        ask(need)
    write(need, songs, arts, n, by_name)


def write(need, songs, arts, n, by_name):
    media = {r['song']: r for r in rows('data/media/*.json')}
    pop_of = importlib.import_module('30_live_songs').pop_of
    have, used, style = collections.defaultdict(set), set(), collections.defaultdict(collections.Counter)
    for i, s in songs.items():
        m = media.get(i, {})
        used |= {('dz', m.get('dz')), ('ap', m.get('ap'))}
        for c in s['credits']:
            have[c['artist']] |= {k.replace(' ', '') for y in (s['title'], *(s.get('also') or ())) for k in keys(y)}
        if s['credits']:
            style[s['credits'][0]['artist']][(tuple(m.get('g', ())), m.get('b', ''))] += 1
    used -= {('dz', None), ('ap', None)}
    ST, tags, num = (
        Styles(REPO, rows('data/presence.json')),
        collections.defaultdict(list),
        {str(x['n']) for x in need if x['n']},
    )
    tag = {r[0]: r[1] for r in (l.split('\t', 2) for l in open(DUMP + 'tag', encoding='utf-8'))}
    for l in open(DUMP + 'artist_tag', encoding='utf-8'):
        r = l.split('\t', 3)
        if r[0] in num and int(r[2]) > 0:
            tags[int(r[0])].append((tag[r[1]], int(r[2])))
    CS = {c['id'] for c in json.load(open(REPO + '/data/countries.json'))}
    out, added, nothing, known = collections.Counter(), [], [], []
    for x in need:
        a, L = x['a'], []
        for k, o in songs_of(x).items():
            if not (a and k in have[a]) and ('dz', o.get('dz')) not in used and ('ap', o.get('ap')) not in used:
                L.append((k, o))
            if len(L) + x['have'] >= EACH:
                break
        if not L:
            nothing.append(x)
            continue
        if any(k in have[i] for i in x['elsewhere'] for k in songs_of(x)):
            known.append(x)  # we have him, under the country MusicBrainz or Wikidata gives
            continue
        if not a:
            a = new_id('a', x['mb']) if x['mb'] else new_id('a', 'name', x['cc'], norm(x['names'][0]))
            if a in arts:
                continue
            home = x['cc'] if x['at'] or x['home'] not in CS else x['home']
            native = next((y for y in x['names'] if not latin(y)), '')
            name = native if native and latin(x['names'][0]) else x['names'][0]
            others = [y for y in x['names'] if flat(y) != flat(name)][:6]
            arts[a] = {'id': a, 'name': name, **({'mb': x['mb']} if x['mb'] else {}), 'country': home, 'added': 'asked'}
            arts[a] |= {f: x[f] for f in ('born', 'ended') if x.get(f)} | ({'person': True} if x.get('person') else {})
            arts[a] |= {'also': others} if others else {}
            if not latin(name) and any(latin(y) for y in others):
                arts[a]['alias'] = next(y for y in others if latin(y))
            out['artists'] += 1
        o = arts[a]
        if x['mb'] and not o.get('mb'):  # a name an album or a chart brought: now we know who it is
            o |= (
                {'mb': x['mb']}
                | {f: x[f] for f in ('born', 'ended') if x.get(f)}
                | ({'person': True} if x.get('person') else {})
            )
        o.setdefault('country', x['cc'])
        g, b = style[a].most_common(1)[0][0] if style[a] else ((), '')
        for place, (k, q) in enumerate(L):
            i = new_id('s', 'asked', a, k)
            if i in songs:
                continue
            t = x['titles'].get(k)
            y, src = (t[2], 'musicbrainz') if t and t[2] else (0, '')
            d = int(q['date']) if q['date'].isdigit() else 0
            d = d if d <= NOW else 0  # an album that is announced has next year's date
            born = o.get('born', 9999) if o.get('person') else 9999
            old = x['old'] and not 1960 < born < 9999
            if old and y > 1992 or y > o.get('ended', 9999) + 3:
                y, src = 0, ''  # of a singer of old, MusicBrainz knows the compact disc and not the record
            if d and not (old or born < 1945 or d > born + 62 or d > o.get('ended', 9999)) and (not y or d < y):
                y, src = d, 'apple' if q.get('ap') else 'deezer'
            on = []  # who else is on it, of the artists the library has
            for c in q.get('on', ()):
                w = max((j for j in by_name.get(flat(c), ()) if j != a and n[j] >= 5), key=lambda j: n[j], default=None)
                if w and w not in on and flat(c) not in {flat(z) for z in x['names']}:
                    on.append(w)
            G = (
                [x['genre']]
                if x['genre']
                else list(g) or ST.fine([], tags[x['n']], o['country'], y, q.get('style') or '')
            )
            songs[i] = {
                'id': i,
                'title': t[0] if t and flat(t[0]) == flat(q['t']) else q['t'],
                'credits': [{'artist': w, 'role': 'main'} for w in [a, *on[:3]]],
                **({'released': {'year': y, 'source': src}} if y else {}),
                **({'genre': x['genre'], 'genre_basis': 'given'} if x['genre'] else {}),
                'added': 'asked',
            }
            rank = q.get('rank') or 0
            r = {
                'song': i,
                'mb': t[3] if t else '',
                'pop': max(24 - place, min(50, pop_of(rank)) if rank and rank != 100000 else 0),
                'ap': q.get('ap'),
                'art': art_ref(q.get('art')) or ('dz:' + q['pic'] if q.get('pic') else ''),
                'prev': prev_ref(q.get('prev')),
                'dz': q.get('dz'),
                'g': G,
                'b': b or ST.broad([], tags[x['n']], q.get('style') or ''),
            }
            media[i] = {f: v for f, v in r.items() if v}
            have[a].add(k)
            used |= {(f, q[f]) for f in ('dz', 'ap') if q.get(f)}
            added.append(i)
            out[o['country']] += 1
    print(len(added), 'songs', dict(out.most_common()))
    print(len(known), 'we have from another country:', '; '.join(x['cc'] + ' ' + x['names'][0] for x in known))
    print(len(nothing), 'of whom no service shows anything:', '; '.join(x['cc'] + ' ' + x['names'][0] for x in nothing))
    import random

    random.seed(7)
    for i in random.sample(added, min(100, len(added))):
        s, m = songs[i], media[i]
        who = ' & '.join(arts[c['artist']]['name'] for c in s['credits'])
        y = s.get('released') or {}
        print(
            arts[s['credits'][0]['artist']]['country'],
            who,
            '|',
            s['title'],
            '|',
            y.get('year'),
            y.get('source'),
            m.get('g'),
            m.get('b'),
            m['pop'],
        )
    if '--write' in sys.argv:
        for d, recs, f in (('songs', songs, 'id'), ('artists', arts, 'id'), ('media', media, 'song')):
            B = collections.defaultdict(list)
            for r in recs.values():
                B[r[f][2]].append(r)
            for b, R in B.items():
                dump(f'{REPO}/data/{d}/{b}.json', sorted(R, key=lambda r: r[f]))


if __name__ == '__main__':
    main()
