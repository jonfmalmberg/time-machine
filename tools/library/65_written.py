"""The year in which a piece of the concert hall was written, where step 32 found none: for the works Wikidata gives no date for, and for the pieces
that came from the shops under their composer without a word on the work. Run after step 32.

    python3 65_written.py ask        asks Wikidata and Wikipedia about works without a year (a minute): written.json
    python3 65_written.py            says what it would do
    python3 65_written.py --write

Two witnesses: Wikidata's date of the work, and the year under which its article is filed at Wikipedia ("1888 compositions", "1867 operas"). A piece is
known by its number in the catalogue of its composer, or by its name. As in step 32 no year is believed that lies outside the composer's life."""

import collections, json, re, sys, time, urllib.error, urllib.parse, urllib.request
from common import *

AT = os.path.join(CACHE, 'written.json')
D = json.load(open(os.path.join(CACHE, 'wd_works2.json'), encoding='utf-8'))
MORE = json.load(open(os.path.join(CACHE, 'wd_works.json'), encoding='utf-8'))
WORKS = {**MORE, **D['works']}
CATALOG = re.compile(
    r'\b(op|bwv|kv|k|rv|hwv|d|hob|woo|sz|bb|s|l|lwv|wwv|trv|th|b|m|fp)\.?\s?(\d+[a-z]?|[ivx]+:\d+)\b', re.I
)
FILED = re.compile(
    r'^Category:(1[2-9]\d\d|20[01]\d) (?:compositions|operas|ballets|ballet premieres|songs|symphonies|oratorios|choral compositions)$'
)
SMALL = set('in of the from for a an and la le les il lo de des der die das du no nr op et und e y'.split())
# Names that a composer has given to many: they need a number beside them
WIDE = set(
    """symphony sinfonia sonata sonatas concerto concert quartet trio quintet nocturne nocturnes prelude preludes etude etudes waltz waltzes mazurka mazurkas
    polonaise ballade impromptu impromptus rhapsody serenade suite overture variations fantasy fantasia rondo mass requiem partita invention inventions
    piano violin cello string strings orchestra major minor flat sharp hungarian dance dances songs song barcarolle berceuse scherzo capriccio toccata
    fugue canon minuet gavotte sarabande gigue lied lieder ouverture aria arias intermezzo romance elegy march chorale cantata motet allegro allegretto andante andantino adagio
    adagietto largo larghetto lento presto prestissimo vivace vivo moderato maestoso grave cantabile sostenuto rondeau menuetto menuet finale con brio moto
    non troppo molto assai ma tanto piu poco allemande courante bourree cadenza remastered version arr live opening closing movement divertimento
    sinfonietta concertante gloria kyrie credo sanctus agnus dei act scene""".split()
)
# Written over many years, whatever the one date says: the Well-Tempered Clavier, the Songs Without Words, the Années de pèlerinage
OVER_YEARS = {'Q211971', 'Q732949', 'Q567462'}
# The other year their article is filed under is that of a ballet made to them, a first staging or a revision
BUT_FIRST = {'Q171405', 'Q775812', 'Q1189814'}


def ask_api(host, q):
    r = urllib.request.Request(
        f'https://{host}/w/api.php?' + urllib.parse.urlencode({'format': 'json', 'formatversion': 2, 'maxlag': 5, **q}),
        headers={'User-Agent': 'WorldMusicTimeMachine/2.0 (https://github.com/jonfmalmberg/time-machine)'},
    )
    for _ in range(8):
        try:
            j = json.load(urllib.request.urlopen(r, timeout=60))
            if j.get('error', {}).get('code') == 'maxlag':
                time.sleep(6)
                continue
            time.sleep(1.2)
            return j
        except urllib.error.HTTPError as e:  # it says how long to wait
            time.sleep(int(e.headers.get('Retry-After') or 20))
    raise SystemExit('no answer from ' + host)


def ask(Q):
    said = json.load(open(AT, encoding='utf-8')) if os.path.exists(AT) else {}
    Q = [q for q in Q if q not in said]
    print(len(Q), 'works to ask about')
    title = {}
    for i in range(0, len(Q), 50):
        j = ask_api(
            'www.wikidata.org',
            {
                'action': 'wbgetentities',
                'ids': '|'.join(Q[i : i + 50]),
                'props': 'claims|sitelinks',
                'sitefilter': 'enwiki',
            },
        )
        for q, e in j.get('entities', {}).items():
            y = {}
            for p, f in (('P1191', 'first'), ('P571', 'inception'), ('P577', 'published')):
                for c in e.get('claims', {}).get(p, []):
                    v = c.get('mainsnak', {}).get('datavalue', {}).get('value', {})
                    if v.get('precision', 0) >= 9 and v['time'][0] == '+':
                        y[f] = min(y.get(f, 9999), int(v['time'][1:5]))
            t = (e.get('sitelinks', {}).get('enwiki') or {}).get('title')
            said[q] = {**({'y': y} if y else {}), **({'at': t} if t else {})}
            if t:
                title[t] = q
    T = list(title)
    for i in range(0, len(T), 40):
        q = {
            'action': 'query',
            'prop': 'categories',
            'cllimit': 'max',
            'clshow': '!hidden',
            'titles': '|'.join(T[i : i + 40]),
        }
        while q:
            j = ask_api('en.wikipedia.org', q)
            for p in j['query']['pages']:
                for c in p.get('categories', []):
                    if m := FILED.match(c['title']):
                        r = said[title[p['title']]]
                        r['filed'] = sorted({*r.get('filed', []), int(m[1])})
            q = {**q, **j['continue']} if j.get('continue') else None
    json.dump(said, open(AT, 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
    print(
        sum('filed' in r for r in said.values()),
        'filed under a year,',
        sum('y' in r for r in said.values()),
        'with a date, of',
        len(said),
    )


def lines(t):
    """The words of a title that name the piece, as a whole and of its last part."""
    t = re.sub(r'\([^)]*\)|\[[^\]]*\]', ' ', CATALOG.sub(' ', t))
    out = set()
    for x in {t, re.split(r'[:–]', t)[-1]}:
        W = [stem_(w) for w in norm(x).split() if w not in SMALL and not re.fullmatch(r'[ivx]+', w)]
        own = [w for w in W if w not in {stem_(y) for y in WIDE} and not w.isdigit()]
        if sum(map(len, own)) > 7:
            out.add(frozenset(W))
    return out


def stem_(w):
    return re.sub(r'(?<=\w{4})(?:es|e|s)$', '', w)


def main():
    songs = {r['id']: r for r in rows('data/songs/*.json')}
    arts = {r['id']: r for r in rows('data/artists/*.json')}
    said = json.load(open(AT, encoding='utf-8')) if os.path.exists(AT) else {}
    of = collections.defaultdict(dict)  # composer's name -> {work: his year of birth}
    for q, w in WORKS.items():
        for x in w['c'].values():
            of[norm(x[0])][q] = x[1]
    by_mb = {
        m: norm(x[0])
        for w in WORKS.values()
        for k, x in w['c'].items()
        for m in D['composers'].get(k, {}).get('mb', [])
    }
    # Прокофьев is Prokofiev: by the number at MusicBrainz, and by the name where there is none
    who = {a: by_mb.get(r.get('mb')) or norm(r['name']) for a, r in arts.items()}
    died = {norm(x[0]): int(D['composers'].get(k, {}).get('d') or 0) for w in WORKS.values() for k, x in w['c'].items()}
    writes = {
        a
        for s in songs.values()
        if s.get('written') or s.get('work')
        for a in [s['credits'][0]['artist']]
        if s['credits']
    }
    mute = {
        i: s
        for i, s in songs.items()
        if s['credits']
        and not s.get('written')
        and s['credits'][0]['artist'] in writes
        and not (s.get('released') or {}).get('year')
    }

    def year(q, c):
        b, d = of[c].get(q, 0), died.get(c) or 2000
        r, y = said.get(q, {}), {}
        for f in ('first', 'inception', 'published'):
            y[f] = (WORKS[q].get('y') or {}).get(f) or r.get('y', {}).get(f)
        F = r.get('filed') or [0]
        if q in OVER_YEARS or F[-1] - F[0] > 3 and q not in BUT_FIRST:
            return 0
        for v in (y['first'], y['inception'], F[0], y['published']):
            if v and b + 8 <= v <= d + 1 and not (v in (1700, 1750, 1800, 1850, 1900) and v not in F):
                return v
        return 0

    def codes(t):
        return {(a.lower().rstrip('v') if a.lower() == 'kv' else a.lower(), b.lower()) for a, b in CATALOG.findall(t)}

    known = collections.defaultdict(list)  # composer's name -> [(numbers, words, work)]
    for c, Q in of.items():
        for q in Q:
            for _, n in [['', WORKS[q]['l']], *WORKS[q].get('names', [])]:
                W = frozenset(
                    stem_(x)
                    for x in norm(re.sub(r'\([^)]*\)', '', CATALOG.sub('', n))).split()
                    if x not in SMALL and x not in c.split()
                )
                known[c].append((codes(n), W, q))
    wide = {stem_(x) for x in WIDE}
    # A piece that stands here once more with its year: "Clair de lune" and "Suite bergamasque, L. 75: III. Clair de lune"
    again = collections.defaultdict(set)
    for s in songs.values():
        if s.get('written') and s['credits']:
            for x in lines(s['title']):
                again[who[s['credits'][0]['artist']], x].add(s['written'])
    twin, found, asks = {}, {}, set()
    for i, s in mute.items():
        c = who[s['credits'][0]['artist']]
        if c not in of:
            continue
        if s.get('work') in of[c]:
            found[i] = (s['work'], c)
            continue
        K = codes(s['title'])
        H = {stem_(x) for x in norm(re.sub(r'\([^)]*\)', ' ', CATALOG.sub(' ', s['title']))).split()}
        best = []
        for k, W, q in known[c]:
            if K and k and K & k:
                best.append((9, q))
            elif W and W <= H and not (K and k and {a for a, _ in K} & {a for a, _ in k}):
                own = [x for x in W if x not in wide and not x.isdigit()]
                if own and max(map(len, own)) > 3:
                    best.append((sum(map(len, own)) / 10, q))
        if best:
            found[i] = (max(best)[1], c)
        for x in lines(s['title']):
            if len(again.get((c, x), ())) == 1:
                twin[i] = next(iter(again[c, x]))
    for i, s in mute.items():
        c = who[s['credits'][0]['artist']]
        for x in lines(s['title']) if c in of and i not in twin else ():
            if len(again.get((c, x), ())) == 1:
                twin[i] = next(iter(again[c, x]))
    asks = {q for q, _ in found.values()} | {q for q, w in D['works'].items() if not w.get('y')}
    if 'ask' in sys.argv:
        return ask(sorted(asks))
    if 'left' in sys.argv:  # what no work was found for, the best known first
        pop = {m['song']: m.get('pop') or 0 for m in rows('data/media/*.json')}
        for i in sorted(
            (i for i in mute if i not in twin and (i not in found or not year(*found[i]))), key=lambda i: -pop.get(i, 0)
        )[:150]:
            s = mute[i]
            print(
                pop.get(i),
                s['title'][:80],
                '|',
                arts[s['credits'][0]['artist']]['name'],
                '|',
                WORKS[found[i][0]]['l'] if i in found else '-',
                i,
            )
        return
    n, by = collections.Counter(), collections.Counter()
    for i in {*found, *twin}:
        y = year(*found[i]) if i in found else 0
        n['a year' if y else 'a year from the same piece' if i in twin else 'the work, without a year'] += 1
        if y or i in twin:
            songs[i]['written'] = y or twin[i]
            by[who[songs[i]['credits'][0]['artist']]] += 1
    print(len(mute), 'pieces without a year;', dict(n), by.most_common(12))
    if 'show' in sys.argv:
        for i in list(twin)[:: max(1, len(twin) // 90)]:
            print(
                songs[i]['title'][:80],
                '|',
                who[songs[i]['credits'][0]['artist']],
                '|',
                songs[i].get('written'),
                twin[i],
            )
    if '--write' in sys.argv:
        B = collections.defaultdict(list)
        for s in songs.values():
            B[s['id'][2]].append(s)
        for b, L in B.items():
            dump(f'{REPO}/data/songs/{b}.json', sorted(L, key=lambda s: s['id']))


main()
