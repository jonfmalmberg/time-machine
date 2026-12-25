"""How complete the library is in artists, asked of a list nobody of us wrote: singers, players and bands that have an article in twelve
Wikipedias or more (Wikidata, CC0). Whoever is missing, or has fewer songs than their fame lets one expect, gets the songs people play most
at Deezer: twelve for somebody in twelve Wikipedias, twenty in twenty-five, thirty-six in forty. It makes up for the lists of listeners the
earlier steps rest on, which are Western: Farid al-Atrash had six songs, Cho Yong-pil thirteen, and Layal Abboud none.

    python3 31_famous_artists.py ask        who they are, by Wikidata, to wd_artists.json
    python3 31_famous_artists.py            says what it would add; answers of Deezer are kept in asked_famous.json
    python3 31_famous_artists.py --write

An artist is looked up by the number Wikidata or MusicBrainz gives for Deezer, never by name alone. The year is MusicBrainz's first year for
that artist and title, or the date of the release or its ISRC, whichever is earlier; none for collections and for whoever was dead by
then. Run after step 20 and step 30."""

import collections, concurrent.futures as cf, http.client, importlib, json, re, sys, time, urllib.parse, urllib.request
from common import *
from styles import Styles

WRITE = '--write' in sys.argv
AT = os.path.join(CACHE, 'asked_famous.json')
WHO = os.path.join(CACHE, 'wd_artists.json')  # [item, MusicBrainz artist, articles, [Deezer numbers], English name]
LEAST = 12
# Known for the hatred they preach or for murder, not for music: Skrewdriver, Prussian Blue, Absurd, Graveland, Nokturnal Mortum, Charles Manson.
NOBODY = {'Q913786', 'Q1063706', 'Q327310', 'Q942165', 'Q161725', 'Q485508'}


def each(articles):
    """How many songs somebody should have who has an article in so many Wikipedias."""
    return 36 if articles >= 40 else 20 if articles >= 25 else 12


# A piece of the concert hall is known by its composer and comes with step 32, not under the name of whoever conducts it.
PIECE = re.compile(
    r'\bOp\.? ?(?:posth|\d)|\b(?:BWV|HWV|RV|KV|K\.|Hob|Sz\.|FP|TrV|TRV|WWV|D\.|S\.|WoO|BuxWV|TWV|SV|L\.) ?\d|\bAct(?:e|o)? (?:[IVX]+|\d)|: [IVX]+[a-z]?\. '
    r'|\b(?:Symphony|Sonata|Concerto|Quartet|Prelude|Étude|Nocturne|Suite|Partita) (?:No\. ?\d+|in [A-G])|\b(?:Cantata|Oratorio|Requiem|Missa|Messa)\b.*:'
    r'|^(?:J\.? ?S\.? )?(?:Bach|Mozart|Beethoven|Verdi|Puccini|Wagner|Handel|Vivaldi|Schubert|Schumann|Brahms|Chopin|Liszt|Haydn|Rossini|Donizetti|Bellini|Bizet|Massenet|Gounod|Ravel|Debussy|Fauré|Poulenc|Satie|Tchaikovsky|Rachmaninov|Rachmaninoff|Prokofiev|Shostakovich|Stravinsky|Mahler|Strauss|R\. Strauss|Mendelssohn|Dvořák|Grieg|Sibelius|Elgar|Britten|Berlioz|Saint-Saëns|Offenbach|Purcell|Monteverdi|Gluck|Paganini|Bartók|Berg|Bruckner|Leoncavallo|Mascagni|Giordano|Cilea|Boito|Ponchielli|Trad(?:itional)?|Anon(?:ymous)?)\s?:',
    re.I,
)
OCCUPATION = """Q177220 Q488205 Q2252262 Q639669 Q855091 Q130857 Q486748 Q15981151 Q2865819 Q2643890 Q1259917 Q386854 Q12377274 Q12800682
    Q584301 Q1955150 Q18939491""".split()  # singer, singer-songwriter, rapper, musician, guitarist, DJ, pianist, jazz, opera, vocalist, violin ...
KIND = (
    'Q215380 Q5741069 Q9212979 Q216337 Q641066 Q56816954 Q2088357 Q42998 Q131186 Q14756018 Q19464263'.split()
)  # bands of all kinds, choirs, orchestras


def wikidata(q):
    for i in range(6):
        try:
            r = urllib.request.Request(
                'https://query.wikidata.org/sparql',
                data=urllib.parse.urlencode({'query': q, 'format': 'json'}).encode(),
                headers={'User-Agent': 'WorldMusicTimeMachine/2.0 (https://github.com/jonfmalmberg/time-machine)'},
            )
            return [
                {k: v['value'].rsplit('/', 1)[-1] if v['type'] == 'uri' else v['value'] for k, v in b.items()}
                for b in json.load(urllib.request.urlopen(r, timeout=120))['results']['bindings']
            ]
        except (OSError, http.client.HTTPException, ValueError) as e:
            wait = int(getattr(e, 'headers', None) and e.headers.get('Retry-After') or 15 * (i + 1))
            print('again in', wait, 's', str(e)[:80], flush=True)
            time.sleep(wait)
    raise SystemExit('Wikidata does not answer')


def ask():
    many = '?x wikibase:sitelinks ?n . FILTER(?n >= %d)' % LEAST
    play = {
        b['x']
        for p, V in (('P106', OCCUPATION), ('P31', KIND))
        for q in V
        for b in wikidata('SELECT ?x WHERE { ?x wdt:%s wd:%s ; wdt:P434 ?mb . %s }' % (p, q, many))
    }
    X = {}
    for b in wikidata('SELECT ?x ?mb ?n WHERE { %s ?x wdt:P434 ?mb . }' % many):
        if b['x'] in play:
            X.setdefault(b['x'], [b['x'], [], int(b['n']), [], ''])[1].append(b['mb'])
    for b in wikidata('SELECT ?x ?d WHERE { %s ?x wdt:P2722 ?d . }' % many):
        if b['x'] in X:
            X[b['x']][3].append(b['d'])
    L = sorted(X)
    for i in range(0, len(L), 1500):
        for b in wikidata(
            'SELECT ?x ?l WHERE { VALUES ?x { %s } ?x rdfs:label ?l . FILTER(LANG(?l) = "en") }'
            % ' '.join('wd:' + x for x in L[i : i + 1500])
        ):
            X[b['x']][4] = b['l']
    json.dump([X[x] for x in L], open(WHO, 'w', encoding='utf-8'), ensure_ascii=False)
    print(len(X), 'artists,', sum(bool(x[3]) for x in X.values()), 'with a number at Deezer')


def main():
    pop_of = importlib.import_module('30_live_songs').pop_of
    KEPT = json.load(open(AT, encoding='utf-8')) if os.path.exists(AT) else {}
    songs = {r['id']: r for r in rows('data/songs/*.json')}
    arts = {r['id']: r for r in rows('data/artists/*.json')}
    media = {r['song']: r for r in rows('data/media/*.json')}
    CS = {c['id'] for c in json.load(open(REPO + '/data/countries.json'))}
    n = collections.Counter(c['artist'] for s in songs.values() for c in s['credits'])
    have = collections.defaultdict(set)
    for s in songs.values():
        K = {x.replace(' ', '') for x in keys(s['title'])}
        for c in s['credits']:
            have[c['artist']] |= K
    dz = {m['dz'] for m in media.values() if m.get('dz')}
    mine = {a['mb']: i for i, a in arts.items() if a.get('mb')}
    by_name = collections.defaultdict(list)
    for a, r in arts.items():
        for x in {norm(r['name']), norm(r.get('alias', ''))} - {''}:
            by_name[x].append(a)
    X = json.load(open(WHO, encoding='utf-8'))
    number = collections.defaultdict(list)
    for l in open(os.path.join(CACHE, 'deezer_src2.tsv')):
        d, m = l.split()
        number[m].append(d)
    print(
        len(X),
        'singers, players and bands;',
        sum(any(m in mine for m in x[1]) for x in X),
        'in the library,',
        sum(max([n[mine[m]] for m in x[1] if m in mine] or [0]) >= 10 for x in X),
        'with ten songs or more',
    )
    todo = []
    for q, M, art, ds, label in X:
        if q in NOBODY:
            continue
        a = next((mine[m] for m in M if m in mine), None)
        ds = list(dict.fromkeys(ds + [d for m in M for d in number.get(m, [])]))
        if ds and (not a or n[a] < (each(art) * 5) // 6):
            todo.append((q, M, art, ds, label, a))
    todo.sort(key=lambda x: -x[2])
    print(len(todo), 'to look at', flush=True)

    def top(x):
        long = each(x[2]) > 12
        for d in x[3][:3]:
            k = d + '+' if long else d
            if k not in KEPT:
                try:
                    KEPT[k] = [
                        [
                            r['id'],
                            r['title'],
                            r['artist']['id'],
                            r['artist']['name'],
                            r['album']['title'],
                            r['album'].get('md5_image'),
                            r['rank'],
                            [c['name'] for c in r.get('contributors', [])],
                        ]
                        for r in deezer(f'artist/{d}/top', RATE, limit=80 if long else 40) or []
                        if r.get('readable', True) and r.get('preview')
                    ]
                except OSError:
                    pass

    with cf.ThreadPoolExecutor(8) as ex:
        for i, _ in enumerate(ex.map(top, todo)):
            if i % 1000 == 0:
                print(i, 'asked', flush=True)
                keep_json(AT, dict(KEPT))
    keep_json(AT, KEPT)
    info = {}
    W = {m for x in todo for m in x[1]}
    for l in open(os.path.join(CACHE, 'mb_artist_country.tsv'), encoding='utf-8'):
        r = (l.rstrip('\n').split('\t') + [''])[:8]
        if r[1] in W:
            info[r[1]] = r
    F = []
    for q, M, art, ds, label, a in todo:
        T = max(
            (KEPT.get(d + '+') or KEPT.get(d, []) for d in ds[:3]), key=lambda T: max((t[6] or 0 for t in T), default=0)
        )
        best = max((t[6] or 0 for t in T), default=0)
        if not a and best < (120000 if art >= 40 else 180000 if art >= 25 else 280000):
            continue  # an actor who once sang, a politician with a spoken record
        names = {norm(label)} | {norm(info[m][2]) for m in M if m in info}
        seen, L = set(have.get(a, ())) if a else set(), []
        for t in sorted(T, key=lambda t: -(t[6] or 0)):
            who = {norm(t[3])} | {norm(c) for c in t[7]}
            title = plain_title(
                re.sub(r'\s*[(\[]?\b(?:feat|ft|featuring|with)\b\.?\s[^)\]]*[)\]]?', '', t[1], flags=re.I)
            )
            k = key(title).replace(' ', '')
            if (
                PIECE.search(t[1])
                or other_take(t[1])
                or not k
                or k in seen
                or t[0] in dz
                or len(title) > 80
                or str(t[2]) not in ds
                and not (who & names)
            ):
                continue
            seen.add(k)
            L.append((title, k, t))
            if len(L) + (n[a] if a else 0) >= each(art):
                break
        if L and (a or len(L) >= 3):
            F.append((q, M, art, label, a, names, L))
    print(
        len(F),
        'artists get',
        sum(len(x[-1]) for x in F),
        'songs;',
        sum(1 for x in F if not x[4]),
        'of them are new',
        flush=True,
    )
    Y1, _ = known([(nm, key(t)) for x in F for nm in x[5] for t, _, _ in x[-1]])
    year = {}
    ask_ = []
    for x in F:
        for t, k, r in x[-1]:
            y = next((Y1[nm, key(t)] for nm in x[5] if (nm, key(t)) in Y1), 0)
            year[r[0]] = (y, 'musicbrainz') if y else (0, '')
            if not y and f'#{r[0]}' not in KEPT:
                ask_.append(r[0])
    print(
        len(year),
        'songs,',
        sum(1 for y, _ in year.values() if y),
        'with a year at MusicBrainz;',
        len(ask_),
        'to ask',
        flush=True,
    )

    def date(i):
        try:
            d = deezer(f'track/{i}', RATE) or {}
            KEPT[f'#{i}'] = [
                d.get('release_date') or (d.get('album') or {}).get('release_date') or '',
                d.get('isrc') or '',
            ]
        except OSError:
            pass

    with cf.ThreadPoolExecutor(8) as ex:
        for i, _ in enumerate(ex.map(date, ask_)):
            if i % 1000 == 0:
                print(i, 'dated', flush=True)
                keep_json(AT, dict(KEPT))
    keep_json(AT, KEPT)
    # what MusicBrainz's people call these artists
    num = {info[m][0]: m for x in F for m in x[1] if m in info}
    tag = {}
    for l in open(DUMP + 'tag', encoding='utf-8'):
        r = l.split('\t', 2)
        tag[r[0]] = r[1]
    TG = collections.defaultdict(list)
    for l in open(DUMP + 'artist_tag', encoding='utf-8'):
        r = l.split('\t', 3)
        if r[0] in num and int(r[2]) > 0:
            TG[num[r[0]]].append((tag[r[1]], int(r[2])))
    ST = Styles(REPO, rows('data/presence.json'))
    style = collections.defaultdict(collections.Counter)
    for k, s in songs.items():
        m = media.get(k, {})
        style[s['credits'][0]['artist']][(tuple(m.get('g', ())), m.get('b', ''))] += 1
    out = collections.Counter()
    for q, M, art, label, a, names, L in F:
        m = next((m for m in M if m in info), M[0])
        r = info.get(m, [''] * 8)
        if not a:
            a = new_id('a', m)
            if a in arts:
                continue
            name = r[2] or label
            arts[a] = {
                'id': a,
                'name': name,
                'mb': m,
                **({'country': r[3]} if r[3] in CS else {}),
                'added': 'catalogue',
            }
            for f, v in (('born', r[4]), ('ended', r[5])):
                if v and v.lstrip('-').isdigit() and int(v) > 0:
                    arts[a][f] = int(v)
            if r[6] == '1':
                arts[a]['person'] = True
            if label and not latin(name) and latin(label):
                arts[a]['alias'] = label
            out['artists'] += 1
        o = arts[a]
        g, b = (), ''
        if style[a]:
            (g, b), _ = style[a].most_common(1)[0]
        for t, k, x in L:
            y, src = year[x[0]]
            if not y:
                d, isrc = KEPT.get(f'#{x[0]}', ['', ''])
                Y = [int(d[:4])] if d[:4].isdigit() and int(d[:4]) > 1900 else []
                if isrc[5:7].isdigit() and Y:
                    i = int(isrc[5:7]) + (2000 if int(isrc[5:7]) < 40 else 1900)
                    if 1985 <= i < Y[0]:
                        Y.append(i)
                y = min(Y) if Y else 0
                old = (o.get('person') and o.get('born', 9999) < 1945) or o.get('ended', 9999) < (y or 0)
                if old or re.search(
                    r'best|greatest|hits|collection|anthology|\bvol|years|essential|gold|platinum|legend|complete|classic|original',
                    x[4],
                    re.I,
                ):
                    y = 0
                src = 'deezer'
            if y and o.get('person') and y > o.get('born', 9999) + 62:
                y = 0  # the year of a collection: Kirk Douglas sang "A Whale of a Tale" in 1954, not in 2008
            s = new_id('s', 'famous', a, k)
            if s in songs:
                continue
            with_ = []
            for c in x[7]:
                w = by_name.get(norm(c))
                if w and norm(c) not in names:
                    w = max(w, key=lambda i: n[i])
                    if w != a and w not in with_:
                        with_.append(w)
            songs[s] = {
                'id': s,
                'title': t,
                'credits': [{'artist': a, 'role': 'main'}] + [{'artist': w, 'role': 'main'} for w in with_[:4]],
                **({'released': {'year': y, 'source': src}} if y else {}),
                'added': 'catalogue',
            }
            rank = x[6] or 0
            G, B = (
                list(g) or ST.fine([], TG.get(m, []), o.get('country', ''), y, ''),
                b or ST.broad([], TG.get(m, []), ''),
            )
            media[s] = {
                'song': s,
                'pop': 20 if rank == 100000 else pop_of(rank),
                'dz': x[0],
                **({'art': 'dz:' + x[5]} if x[5] else {}),
                **({'g': G} if G else {}),
                **({'b': B} if B else {}),
            }
            out['songs'] += 1
            out[o.get('country', '?')] += 1
    print(dict(out.most_common(60)))
    import random

    random.seed(5)
    N = [s for s in songs.values() if s['id'] in media and media[s['id']].get('dz') in year]
    for s in random.sample(N, min(70, len(N))):
        print(
            arts[s['credits'][0]['artist']].get('country'),
            arts[s['credits'][0]['artist']]['name'],
            '|',
            s['title'],
            '|',
            (s.get('released') or {}).get('year'),
            (s.get('released') or {}).get('source'),
            media[s['id']].get('g'),
            media[s['id']]['pop'],
        )
    if WRITE:
        for d, recs, f in (('songs', songs, 'id'), ('artists', arts, 'id'), ('media', media, 'song')):
            B = collections.defaultdict(list)
            for r in recs.values():
                B[r[f][2]].append(r)
            for b, R in B.items():
                dump(f'{REPO}/data/{d}/{b}.json', sorted(R, key=lambda r: r[f]))


RATE = Rate(8)
if __name__ == '__main__':
    ask() if 'ask' in sys.argv else main()
