"""Songs that have an article in the Wikipedia of the language they come from: what people there found worth writing about, whether or not
anybody else knows it. Step 27 asks for songs with articles in many languages; this is for the others.

    python3 57_home_articles.py ask       reads which songs those are and who sings them (Wikidata, CC0), a file for each language
    python3 57_home_articles.py           how many of them the library has, by language
    python3 57_home_articles.py want      writes down those it lacks; then `names`, how they are read in Latin letters, and `want` once more
    python3 57_home_articles.py find      looks for them at Deezer
    python3 57_home_articles.py singers   finds the numbers their singers have at Apple; then 07_apple.py home_apple_src.txt apple_home.jsonl 5 200
                                          reads their songs. With `names` behind it asks Apple for the others by name, which takes hours
    python3 57_home_articles.py add [--write]
    python3 57_home_articles.py called [--write]   gives our songs the names in Latin letters they are known by elsewhere

A song counts for a language when its singer is from a country where that is spoken. English is left to step 48, which reads the articles."""

import collections, concurrent.futures as cf, http.client, importlib, json, os, random, re, sys, time, urllib.error, urllib.parse, urllib.request

from rapidfuzz import fuzz

from common import *
from roman import bones, bones_of
from styles import Styles

AT, NOW = os.path.join(CACHE, 'home_articles'), time.gmtime().tm_year
VOWELLESS = set('EG LB SY IQ JO PS SA AE KW BH QA OM YE LY TN DZ MA SD IR AF IL MR'.split())
KINDS = 'Q134556 Q7366 Q105543609 Q55850593 Q55850643 Q30198'.split()  # single, song, composed work, recordings
LANDS = {  # a language's Wikipedia, and where it is at home
    'zh': 'CN TW HK SG MY MO', 'zh-yue': 'HK MO', 'ja': 'JP', 'ko': 'KR KP', 'vi': 'VN', 'th': 'TH', 'id': 'ID', 'ms': 'MY SG BN', 'tl': 'PH',
    'hi': 'IN', 'ta': 'IN LK SG MY', 'te': 'IN', 'bn': 'BD IN', 'ml': 'IN', 'mr': 'IN', 'kn': 'IN', 'pa': 'IN PK', 'ur': 'PK IN', 'si': 'LK',
    'ne': 'NP', 'my': 'MM', 'km': 'KH', 'lo': 'LA', 'mn': 'MN', 'fa': 'IR AF', 'ps': 'AF', 'ar': 'EG LB SY IQ JO PS SA AE KW BH QA OM YE LY TN DZ MA SD MR',
    'arz': 'EG', 'tr': 'TR CY', 'he': 'IL', 'el': 'GR CY', 'ru': 'RU BY UA KZ KG UZ TJ TM AM GE AZ MD EE LV LT', 'uk': 'UA', 'be': 'BY',
    'pl': 'PL', 'cs': 'CZ', 'sk': 'SK', 'hu': 'HU', 'ro': 'RO MD', 'bg': 'BG', 'sr': 'RS BA ME HR MK SI XK', 'hr': 'HR BA RS SI', 'bs': 'BA RS HR',
    'sh': 'RS HR BA ME SI MK', 'sl': 'SI', 'mk': 'MK', 'sq': 'AL XK MK', 'et': 'EE', 'lv': 'LV', 'lt': 'LT', 'fi': 'FI', 'sv': 'SE FI AX', 'no': 'NO',
    'nn': 'NO', 'da': 'DK FO GL', 'is': 'IS', 'fo': 'FO', 'nl': 'NL BE SR', 'fy': 'NL', 'de': 'DE AT CH LI', 'lb': 'LU', 'fr': 'FR BE CH CA HT SN CI CM CD CG ML GN BF BJ TG NE TD GA RE MQ GP GF MG DZ MA TN LU MC',
    'it': 'IT CH SM VA', 'es': 'ES MX AR CO CL PE VE EC GT CU BO DO HN PY SV NI CR PA UY PR GQ', 'ca': 'ES AD', 'gl': 'ES', 'eu': 'ES FR', 'pt': 'BR PT AO MZ CV GW ST TL',
    'ga': 'IE', 'cy': 'GB', 'hy': 'AM', 'ka': 'GE', 'az': 'AZ', 'kk': 'KZ', 'uz': 'UZ', 'ky': 'KG', 'tg': 'TJ', 'sw': 'KE TZ UG CD', 'af': 'ZA NA', 'zu': 'ZA', 'am': 'ET', 'ha': 'NG NE',
    'yo': 'NG BJ', 'ig': 'NG', 'mg': 'MG', 'mt': 'MT', 'br': 'FR', 'gn': 'PY', 'qu': 'PE BO EC',
}  # fmt: skip


def ask(q, tries=7):
    for k in range(tries):
        try:
            r = urllib.request.Request(
                'https://query.wikidata.org/sparql',
                data=urllib.parse.urlencode({'query': q, 'format': 'json'}).encode(),
                headers={'User-Agent': 'WorldMusicTimeMachine/2.0 (https://github.com/jonfmalmberg/time-machine)'},
            )
            return json.load(urllib.request.urlopen(r, timeout=120))['results']['bindings']
        except (OSError, http.client.HTTPException, ValueError) as e:
            wait = int(getattr(e, 'headers', None) and e.headers.get('Retry-After') or 12 * (k + 1))
            print('again in', wait, 's', str(e)[:90], flush=True)
            time.sleep(wait)
    return None


v = lambda b, f: b[f]['value'] if f in b else ''
q_ = lambda b, f: v(b, f).rsplit('/', 1)[-1]


def read(w):
    at = os.path.join(AT, w + '.json')
    if os.path.exists(at):
        return
    T = {}
    for k in KINDS:
        R = ask(
            'SELECT ?s ?t WHERE { ?s wdt:P31 wd:%s . ?a schema:about ?s ; schema:isPartOf <https://%s.wikipedia.org/> ; schema:name ?t }'
            % (k, w)
        )
        if R is None:
            print(w, k, 'no answer')
            return
        for b in R:
            T[q_(b, 's')] = v(b, 't')
        time.sleep(1)
    out, L = [], sorted(T)
    for i in range(0, len(L), 300):
        S = ' '.join('wd:' + x for x in L[i : i + 300])
        by, when = collections.defaultdict(dict), {}
        R = ask(
            'SELECT ?s ?p ?mb ?l ?c WHERE { VALUES ?s { %s } ?s wdt:P175 ?p . OPTIONAL { ?p wdt:P434 ?mb } OPTIONAL { ?p rdfs:label ?l . FILTER(LANG(?l) = "%s") } '
            'OPTIONAL { ?p wdt:P27|wdt:P495 ?n . ?n wdt:P297 ?c } }'
            % (S, w.replace('zh-yue', 'yue').replace('no', 'nb'))
        )
        D = ask('SELECT ?s (MIN(YEAR(?d)) AS ?y) WHERE { VALUES ?s { %s } ?s wdt:P577 ?d } GROUP BY ?s' % S)
        if R is None or D is None:
            print(w, 'no answer')
            return
        for b in R:
            x = by[q_(b, 's')].setdefault(q_(b, 'p'), ['', '', set()])
            x[0], x[1] = x[0] or v(b, 'mb'), x[1] or v(b, 'l')
            x[2] |= {v(b, 'c')} - {''}
        for b in D:
            when[q_(b, 's')] = int(v(b, 'y') or 0)
        out += [
            [s, T[s], [[p, x[0], x[1], sorted(x[2])] for p, x in by[s].items()], when.get(s, 0)] for s in L[i : i + 300]
        ]
        time.sleep(0.6)
    with open(at + '.new', 'w', encoding='utf-8') as f:
        json.dump(out, f, ensure_ascii=False, separators=(',', ':'))
    os.replace(at + '.new', at)
    print(w, len(out), 'songs,', sum(bool(x[2]) for x in out), 'with a singer', flush=True)


BRACKET = re.compile(r'\s*[(（][^()（）]*[)）]\s*$')


def forms_of(t):
    """A title as it is compared: its keys, and for Arabic, Persian and Hebrew what is left without the vowels, which everybody writes in his
    own way in Latin letters."""
    K = {k.replace(' ', '') for k in keys(t)}
    for h in halves(t):
        b = bones(h).replace('j', 'g') if latin(h) else bones_of(h)
        if len(b) > 3:
            K.add('=' + b)
    return K


def shelf():
    """What the library has: {artist: his titles as they are compared}, and our artists by their number at MusicBrainz and by name."""
    songs, arts = list(rows('data/songs/*.json')), {a['id']: a for a in rows('data/artists/*.json')}
    have, by = collections.defaultdict(set), collections.defaultdict(set)
    for s in songs:
        far = any(arts[c['artist']].get('country') in VOWELLESS for c in s['credits'])
        K = {
            k
            for t in (s['title'], *(s.get('also') or ()))
            for k in (forms_of(t) if far else (x.replace(' ', '') for x in keys(t)))
        }
        for c in s['credits']:
            have[c['artist']] |= K
    for a in arts.values():
        for n in (a['name'], a.get('alias'), *(a.get('also') or ())):
            if n:
                by[key(n)].add(a['id'])
        if a.get('mb'):
            by[a['mb']].add(a['id'])
    return have, by, arts


def look():
    """Every song with an article in the language of its singer: {w: language, q: Wikidata's number, t: title, y: year, p: [[MusicBrainz
    artist, name, country]], who: our artists of that name, here: whether we have it}. The same song in two languages counts once."""
    have, by, arts = shelf()
    out, met = [], set()
    at = os.path.join(CACHE, 'home_latin.json')
    called = json.load(open(at, encoding='utf-8')) if os.path.exists(at) else {}
    for w in LANDS:
        at = os.path.join(AT, w + '.json')
        if not os.path.exists(at):
            continue
        land = set(LANDS[w].split())
        for q, t, P, y in json.load(open(at, encoding='utf-8')):
            who = [[p[1], p[2], next(c for c in p[3] if c in land), p[0]] for p in P if set(p[3]) & land]
            t = BRACKET.sub('', t)
            if not who or q in met or not t or 'アルバム' in t:
                continue
            met.add(q)
            A = [a for p in who for a in by.get(p[0], ())] or [a for p in who for a in by.get(key(p[1]), ())]
            K = {k for x in (t, *called.get(q, ()), *re.split(r'\s*[/／]\s*', t)) for k in forms_of(x)}
            out.append(
                {
                    'w': w,
                    'q': q,
                    't': t,
                    'y': y,
                    'p': who,
                    'who': list(dict.fromkeys(A)),
                    'here': any(K & have[a] for a in A),
                }
            )
    return out, arts


def want():
    """home_want.json: what is not here, each with the names its singer goes by."""
    R, arts = look()
    R = [r for r in R if not r['here']]
    ids = {p[0]: p[1] for r in R for p in r['p'] if p[0]}
    names, num = collections.defaultdict(list), {}
    for l in open(DUMP + 'artist', encoding='utf-8'):
        r = l.split('\t', 4)
        if r[1] in ids:
            names[r[1]] += [r[2], r[3]]
            num[r[0]] = r[1]
    for l in open(DUMP + 'artist_alias', encoding='utf-8'):
        r = l.split('\t', 4)
        if r[1] in num:
            names[num[r[1]]].append(r[2])
    for r in R:
        L = [BRACKET.sub('', r['p'][0][1])]
        for a in r['who'][:2]:
            L += [arts[a]['name'], arts[a].get('alias') or '', *(arts[a].get('also') or ())[:3]]
        L += names.get(r['p'][0][0], [])
        seen, r['names'] = set(), []
        for n in L:
            if n and key(n) not in seen and not (', ' in n and latin(n)):
                seen.add(key(n))
                r['names'].append(n)
        r['names'] = sorted(r['names'][:12], key=lambda n: r['names'].index(n))
        del r['here']
    with open(os.path.join(CACHE, 'home_want.json'), 'w', encoding='utf-8') as f:
        json.dump(R, f, ensure_ascii=False)
    print(len(R), 'to look for', flush=True)


def latin_names():
    """What Wikidata calls these songs in Latin letters, kept in home_latin.json. We may have one under its reading, and whoever looks for
    Plastic Love should find プラスティック・ラブ."""
    at = os.path.join(CACHE, 'home_latin.json')
    kept = json.load(open(at, encoding='utf-8')) if os.path.exists(at) else {}
    L = []
    for w in LANDS:
        f, land = os.path.join(AT, w + '.json'), set(LANDS[w].split())
        for q, t, P, _ in json.load(open(f, encoding='utf-8')) if os.path.exists(f) else ():
            if q not in kept and not latin(t) and any(set(p[3]) & land for p in P):
                L.append(q)
    L = list(dict.fromkeys(L))
    print(len(L), 'to ask', flush=True)
    for i in range(0, len(L), 300):
        S = ' '.join('wd:' + x for x in L[i : i + 300])
        R = ask(
            'SELECT ?s ?l WHERE { VALUES ?s { %s } { ?s rdfs:label ?l . FILTER(LANG(?l) IN ("en", "de", "fr", "es", "it", "ja-latn", "zh-latn", "ko-latn")) } '
            'UNION { ?s wdt:P2125 ?l } UNION { ?s wdt:P1721 ?l } UNION { ?s wdt:P2001 ?l } }' % S
        )
        if R is None:
            break
        for q in L[i : i + 300]:
            kept[q] = []
        for b in R:
            if latin(v(b, 'l')) and v(b, 'l') not in kept[q_(b, 's')]:
                kept[q_(b, 's')].append(v(b, 'l'))
        with open(at + '.new', 'w', encoding='utf-8') as f:
            json.dump(kept, f, ensure_ascii=False, separators=(',', ':'))
        os.replace(at + '.new', at)
        time.sleep(1)
    print(sum(bool(x) for x in kept.values()), 'of', len(kept), 'have one', flush=True)


KANA = str.maketrans({'ー': None, 'ァ': 'ア', 'ィ': 'イ', 'ェ': 'エ', 'ォ': 'オ', ' ': None})


def heard_as(t):
    """The keys of a title as it sounds: プラスティック・ラヴ is プラスティック・ラブ, and ヴァイオリン バイオリン."""
    for a, b in (('ヴァ', 'バ'), ('ヴィ', 'ビ'), ('ヴェ', 'ベ'), ('ヴォ', 'ボ'), ('ヴ', 'ブ')):
        t = t.replace(a, b)
    return [k.translate(KANA) for k in keys(t)]


def called(write):
    """Gives our songs the Latin names their articles have elsewhere, so that they are found by them too."""
    LAT = json.load(open(os.path.join(CACHE, 'home_latin.json'), encoding='utf-8'))
    songs, arts = {s['id']: s for s in rows('data/songs/*.json')}, {a['id']: a for a in rows('data/artists/*.json')}
    at, by, n, shown = {}, collections.defaultdict(set), 0, []
    for s in songs.values():
        for c in s['credits']:
            for t in (s['title'], *(s.get('also') or ())):
                for k in heard_as(t):
                    at.setdefault((c['artist'], k), s['id'])
    for a in arts.values():
        for x in (a.get('mb'), key(a['name']), *(key(y) for y in (a.get('alias') or '', *(a.get('also') or ())) if y)):
            if x:
                by[x].add(a['id'])
    for w in LANDS:
        f, land = os.path.join(AT, w + '.json'), set(LANDS[w].split())
        for q, t, P, _ in json.load(open(f, encoding='utf-8')) if os.path.exists(f) else ():
            t = BRACKET.sub('', t)
            for p in P:
                if not LAT.get(q) or not set(p[3]) & land:
                    continue
                for a in by.get(p[1]) or by.get(key(p[2])) or ():
                    k = next((at[a, x] for x in heard_as(t) if (a, x) in at), None)
                    if not k:
                        continue
                    s = songs[k]
                    has = {x for y in (s['title'], *(s.get('also') or ())) for x in keys(y)}
                    new = [
                        x
                        for x in map(lambda x: BRACKET.sub('', x).strip(), LAT[q])
                        if x and key(x) and key(x) not in has and len(x) < 60
                    ][:2]
                    if new:
                        s['also'] = [*(s.get('also') or ()), *dict.fromkeys(new)]
                        n += 1
                        if n % 400 == 1:
                            shown.append((s['title'], arts[a]['name'], new))
    print(n, 'songs have a name in Latin letters now', *shown[:12], sep='\n')
    if write:
        B = collections.defaultdict(list)
        for x in songs.values():
            B[x['id'][2]].append(x)
        for b, L in B.items():
            dump(f'{REPO}/data/songs/{b}.json', sorted(L, key=lambda x: x['id']))


def fits(r, d):
    """Deezer means the same song: the title in one of its halves, and the singer by one of his names."""
    T = {k.replace(' ', '') for x in (r['t'], *re.split(r'\s*[/／]\s*', r['t'])) for k in keys(x)}
    D = {k.replace(' ', '') for k in keys(plain_title(d['title']))}
    if not T & D and max((fuzz.ratio(a, b) for a in T for b in D), default=0) < 92:
        return False
    if other_take(d['title']) and not other_take(r['t']):
        return False
    N = [key(n) for n in r['names']]
    a = key(d['artist']['name'])
    return any(a == n or fuzz.token_set_ratio(a, n) >= 90 and len(n) > 3 or fuzz.ratio(a, n) >= 88 for n in N)


def find():
    """Looks each up at Deezer, by the name in its own script and then by a Latin one. What it says is kept in home_found.json."""
    at = os.path.join(CACHE, 'home_found.json')
    kept = json.load(open(at, encoding='utf-8')) if os.path.exists(at) else {}
    L = json.load(open(os.path.join(CACHE, 'home_want.json'), encoding='utf-8'))
    L = [r for r in L if r['q'] not in kept and r['names']]
    random.Random(1).shuffle(L)  # so that the first thousand say how it goes
    rate = Rate(9)

    def one(r):
        t = re.split(r'\s*[/／]\s*', r['t'])[0]
        own, other = [n for n in r['names'] if not latin(n)], [n for n in r['names'] if latin(n)]
        best = None
        for n in dict.fromkeys([r['names'][0], *own[:1], *other[:1]]):
            try:
                D = deezer('search', rate, q=f'{n} {t}'[:180], limit=15) or []
            except OSError:
                return r['q'], None
            D = [d for d in D if fits(r, d)]
            if D:
                best = max(D, key=lambda d: (key(d['title']) == key(t), d.get('rank') or 0))
                break
        b = best and [
            best['id'],
            best['title'],
            best['artist']['id'],
            best['artist']['name'],
            best.get('rank') or 0,
            (best.get('album') or {}).get('md5_image') or '',
        ]
        return r['q'], b or 0

    with cf.ThreadPoolExecutor(12) as pool:
        for n, (q, b) in enumerate(pool.map(one, L), 1):
            if b is not None:
                kept[q] = b
            if n % 1000 == 0 or n == len(L):
                with open(at + '.new', 'w', encoding='utf-8') as f:
                    json.dump(kept, f, ensure_ascii=False, separators=(',', ':'))
                os.replace(at + '.new', at)
                print(
                    n,
                    'of',
                    len(L),
                    'asked,',
                    sum(bool(x) for x in kept.values()),
                    'there',
                    time.strftime('%H:%M'),
                    flush=True,
                )


APPLE = ('apple_artists.jsonl', 'apple_artists2.jsonl', 'apple_home.jsonl')


def apple_numbers(singers):
    """{MusicBrainz artist: his numbers at Apple}, as MusicBrainz' links say or as they were found by name (home_apple.json)."""
    num, out = {}, collections.defaultdict(list)
    for l in open(DUMP + 'artist', encoding='utf-8'):
        r = l.split('\t', 2)
        if r[1] in singers:
            num[r[0]] = r[1]
    for l in open(os.path.join(CACHE, 'mb_artist_url.tsv'), encoding='utf-8'):
        a, u = l.rstrip('\n').split('\t')
        if a in num and u.startswith('A:') and u.split(':')[1] not in out[num[a]]:
            out[num[a]].append(u.split(':')[1])
    at = os.path.join(CACHE, 'home_apple.json')
    for m, i in (json.load(open(at, encoding='utf-8')) if os.path.exists(at) else {}).items():
        if i and m in singers:
            out[m].append(str(i))
    return out


def at_apple(R):
    """{MusicBrainz artist: his songs at Apple, the best known first}, out of what steps 7 and 14 and `apple` have read."""
    of = {i: m for m, L in apple_numbers({r['p'][0][0] for r in R} - {''}).items() for i in L}
    out = collections.defaultdict(list)
    for f in APPLE:
        at = os.path.join(CACHE, f)
        for l in open(at, encoding='utf-8') if os.path.exists(at) else ():
            m = of.get(l[7:30].split('"')[0])
            if m:
                out[m] += json.loads(l)['t']
    return out


KEEP = 'trackId trackName artistName collectionName releaseDate primaryGenreName previewUrl artworkUrl100 trackTimeMillis collectionId trackExplicitness'.split()


def singers():
    """home_apple_src.txt: the singers with missing songs whom MusicBrainz links to Apple, for step 7 to read. The others are asked for by name
    here, those with most missing songs first; what they sing goes to apple_home.jsonl, where step 7 writes too, their numbers to home_apple.json."""
    R = json.load(open(os.path.join(CACHE, 'home_want.json'), encoding='utf-8'))
    n = collections.Counter(r['p'][0][0] or r['p'][0][1] for r in R)
    who = {(r['p'][0][0] or r['p'][0][1]): r for r in reversed(R)}
    has = apple_numbers(set(n))
    at = os.path.join(CACHE, 'home_apple.json')
    kept = json.load(open(at, encoding='utf-8')) if os.path.exists(at) else {}

    # Wikidata knows the numbers of many whom MusicBrainz does not link
    L = [m for m in n if m not in has and m not in kept]
    for i in range(0, len(L), 300):
        of = {who[m]['p'][0][3]: m for m in L[i : i + 300]}
        for b in ask('SELECT ?s ?i WHERE { VALUES ?s { %s } ?s wdt:P2850 ?i }' % ' '.join('wd:' + q for q in of)) or ():
            if v(b, 'i').isdigit():
                kept.setdefault(of[q_(b, 's')], int(v(b, 'i')))
        time.sleep(0.5)
    with open(at + '.new', 'w', encoding='utf-8') as f:
        json.dump(kept, f, ensure_ascii=False, separators=(',', ':'))
    os.replace(at + '.new', at)
    has = apple_numbers(set(n))
    with open(os.path.join(CACHE, 'home_apple_src.txt'), 'w') as f:
        for m, _ in n.most_common():
            for i in has.get(m, ())[:2]:
                f.write(f'{i} {who[m]["p"][0][2].lower()}\n')
    print(len(has), 'with a number, of', len(n), flush=True)
    if 'names' not in sys.argv:
        return
    L = [m for m, c in n.most_common() if m not in has and m not in kept]
    print(len(has), 'with a number,', len(L), 'to ask by name', flush=True)
    at_apple_ = os.path.join(CACHE, 'apple_home.jsonl')
    read_ = {}
    for l in open(at_apple_, encoding='utf-8') if os.path.exists(at_apple_) else ():
        j = json.loads(l)
        read_[j['n']] = int(j['a'])
    first = lambda m: who[m]['names'][0] if who[m]['names'] else who[m]['p'][0][1]
    kept |= {m: read_[first(m)] for m in L if first(m) in read_}
    L, out = [m for m in L if m not in kept], open(at_apple_, 'a', encoding='utf-8')
    print(len(L), 'left', flush=True)

    def songs_by(name, cc):
        """What Apple has under a singer's name. It refuses for some minutes when it was asked too much."""
        u = 'https://itunes.apple.com/search?' + urllib.parse.urlencode(
            {'term': name, 'entity': 'song', 'attribute': 'artistTerm', 'limit': 200, 'country': cc}
        )
        for k in range(12):
            try:
                return json.load(urllib.request.urlopen(u, timeout=40))['results']
            except urllib.error.HTTPError as e:
                if e.code not in (403, 429, 502, 503):
                    return []
                time.sleep(240)
            except (OSError, ValueError):
                time.sleep(10)
        return None

    for k, m in enumerate(L, 1):
        N, cc = {key(x) for x in who[m]['names']} or {key(first(m))}, who[m]['p'][0][2]
        T = songs_by(first(m), cc)
        time.sleep(5)
        if T is None:
            break
        T = [t for t in T if key(t.get('artistName')) in N]
        # two who bear one name are kept apart by their numbers: the one with most songs
        a = collections.Counter(t['artistId'] for t in T).most_common(1)
        kept[m] = a[0][0] if a else 0
        if a:
            T = [[t.get(f) for f in KEEP] for t in T if t['artistId'] == kept[m]]
            out.write(
                json.dumps({'a': str(kept[m]), 'cc': cc.lower(), 'n': first(m), 't': T}, ensure_ascii=False) + '\n'
            )
        if k % 25 == 0 or k == len(L):
            out.flush()
            with open(at + '.new', 'w', encoding='utf-8') as f:
                json.dump(kept, f, ensure_ascii=False, separators=(',', ':'))
            os.replace(at + '.new', at)
            print(
                k,
                'of',
                len(L),
                'asked,',
                sum(bool(x) for x in kept.values()),
                'there',
                time.strftime('%H:%M'),
                flush=True,
            )


def add(write):
    """Adds what a service has. The title is the article's, in its own script, and the year the one Wikidata has for the first release."""
    LIVE, ST = importlib.import_module('30_live_songs'), Styles(REPO, rows('data/presence.json'))
    R = json.load(open(os.path.join(CACHE, 'home_want.json'), encoding='utf-8'))
    DZ = json.load(open(os.path.join(CACHE, 'home_found.json'), encoding='utf-8'))
    AP = at_apple(R)
    songs, arts, media = (
        {r[f]: r for r in rows(f'data/{d}/*.json')} for d, f in (('songs', 'id'), ('artists', 'id'), ('media', 'song'))
    )
    by, named, have, used = {}, collections.defaultdict(set), collections.defaultdict(set), {}
    for a in arts.values():
        if a.get('mb'):
            by[a['mb']] = a['id']
        for x in (a['name'], a.get('alias'), *(a.get('also') or ())):
            if x:
                named[key(x)].add(a['id'])
    size = collections.Counter()
    for s in songs.values():
        K = {k for t in (s['title'], *(s.get('also') or ())) for k in forms_of(t)}
        for c in s['credits']:
            have[c['artist']] |= K
            size[c['artist']] += 1
    for k, m in media.items():
        used |= {(f, m[f]): k for f in ('dz', 'ap') if m.get(f)}
    life = {}
    ids = {p[0] for r in R for p in r['p'] if p[0]}
    for l in open(os.path.join(CACHE, 'mb_artist_country.tsv'), encoding='utf-8'):
        r = (l.rstrip('\n').split('\t') + [''] * 4)[:8]
        if r[1] in ids:
            life[r[1]] = (int(r[4]) if r[4].isdigit() else 0, int(r[5]) if r[5].isdigit() else 0, r[6] == '1')
    n, shown = collections.Counter(), []

    def artist(p, names):
        a = by.get(p[0]) if p[0] else None
        if a:
            return a
        A = [
            i
            for i in named.get(key(p[1]), ())
            if near(arts[i].get('country') or p[2], p[2]) and not (p[0] and arts[i].get('mb'))
        ]
        if A:
            return max(A, key=lambda i: size[i])
        a = new_id('a', p[0]) if p[0] else new_id('a', 'name', p[2], norm(p[1]))
        if a not in arts:
            born, ended, one = life.get(p[0], (0, 0, False))
            arts[a] = {'id': a, 'name': p[1], **({'mb': p[0]} if p[0] else {}), 'country': p[2], 'added': 'article'}
            arts[a] |= {f: v for f, v in (('born', born), ('ended', ended)) if v} | ({'person': True} if one else {})
            alias = next((x for x in names if latin(x)), '')
            if not latin(p[1]) and alias:
                arts[a]['alias'] = alias
            n['artists'] += 1
        named[key(p[1])].add(a)
        if p[0]:
            by[p[0]] = a
        return a

    for r in R:
        T = AP.get(r['p'][0][0], ())
        for i, t in enumerate(x for x in re.split(r'\s*[/／]\s*', r['t']) if x):
            K = {k.replace(' ', '') for k in keys(t)}
            A = next(
                (
                    (j, x)
                    for j, x in enumerate(T)
                    if K & {k.replace(' ', '') for k in keys(plain_title(x[1]))}
                    and (other_take(t) or not other_take(x[1]))
                ),
                None,
            )
            D = DZ.get(r['q']) if not i else None
            if not A and not D or not t:
                n['nowhere to be heard'] += 1
                continue
            if A and ('ap', A[1][0]) in used or D and ('dz', D[0]) in used:
                n['here under another title'] += 1
                k = used.get(('ap', A[1][0]) if A else 0) or used.get(('dz', D[0]) if D else 0)
                if k and not latin(t) and latin(songs[k]['title']):
                    songs[k]['also'] = list(dict.fromkeys([*(songs[k].get('also') or ()), songs[k]['title']]))
                    songs[k]['title'] = t
                    n['its own script given back'] += 1
                continue
            # a name without the brackets that tell two of one name apart, and MusicBrainz' where Wikidata has none in that language
            P = [
                [p[0], BRACKET.sub('', p[1]) or (r['names'][0] if j == 0 and r['names'] else ''), p[2]]
                for j, p in enumerate(r['p'][:4])
            ]
            who = list(dict.fromkeys(artist(p, r['names'] if j == 0 else []) for j, p in enumerate(P) if p[1]))
            if not who:
                continue
            F = forms_of(t) if any(p[2] in VOWELLESS for p in r['p']) else K
            if any(F & have[a] for a in who):
                n['here after all'] += 1
                continue
            a, y, by_ = arts[who[0]], r['y'], 'wikidata'
            if y and (
                a.get('person')
                and a.get('born')
                and y < a['born'] + 5
                or a.get('ended')
                and y > a['ended'] + 15
                or y > NOW
            ):
                y = 0
            k = new_id('s', 'article', who[0], sorted(K)[0])
            if k in songs:
                continue
            songs[k] = {
                'id': k,
                'title': t,
                'credits': [{'artist': x, 'role': 'main'} for x in who],
                **({'released': {'year': y, 'source': by_}} if y else {}),
                'added': 'asked',
            }
            label = A[1][5] or '' if A else ''
            m = {
                'song': k,
                'pop': max(14, 30 - A[0] // 4 if A else 0, min(60, LIVE.pop_of(D[4])) if D else 0),
                'ap': A and A[1][0],
                'art': art_ref(A[1][7]) if A and A[1][7] else 'dz:' + D[5] if D and D[5] else '',
                'prev': prev_ref(A[1][6]) if A and A[1][6] else '',
                'dz': D and D[0],
                'g': ST.fine([], [], a.get('country', ''), y, label) if label else [],
                'b': ST.broad([], [], label) if label else '',
            }
            media[k] = {f: v_ for f, v_ in m.items() if v_}
            for x in who:
                have[x] |= F
            used |= {(f, m[f]): k for f in ('dz', 'ap') if m[f]}
            n['songs'] += 1
            n['with Apple'] += bool(A)
            n['with Deezer'] += bool(D)
            n['without a year'] += not y
            n['in ' + r['w']] += 1
            if random.random() < 0.002:
                shown.append((r['w'], ' & '.join(arts[x]['name'] for x in who), t, y, m['g'], m['b'], m['pop']))
    print(dict(n))
    print(*shown, sep='\n')
    if write:
        for d, recs, f in (('songs', songs, 'id'), ('artists', arts, 'id'), ('media', media, 'song')):
            B = collections.defaultdict(list)
            for x in recs.values():
                B[x[f][2]].append(x)
            for b, L in B.items():
                dump(f'{REPO}/data/{d}/{b}.json', sorted(L, key=lambda x: x[f]))


if __name__ == '__main__':
    os.makedirs(AT, exist_ok=True)
    if 'ask' in sys.argv:
        for w in LANDS:
            read(w)
        print('done', flush=True)
    elif 'want' in sys.argv:
        want()
    elif 'names' in sys.argv:
        latin_names()
    elif 'called' in sys.argv:
        called('--write' in sys.argv)
    elif 'find' in sys.argv:
        find()
    elif 'singers' in sys.argv:
        singers()
    elif 'add' in sys.argv:
        add('--write' in sys.argv)
    else:
        n, ex = collections.defaultdict(collections.Counter), collections.defaultdict(list)
        for r in look()[0]:
            n[r['w']]['all'] += 1
            n[r['w']]['here'] += r['here']
            n[r['w']]['strange'] += not r['who']
            if not r['here']:
                ex[r['w']].append(f'{r["p"][0][1]}: {r["t"]} ({r["y"] or "?"})')
        for w, C in sorted(n.items(), key=lambda x: -x[1]['all']):
            some = ex[w][:: max(1, len(ex[w]) // 6)][:6]
            print(
                w,
                C['all'],
                'songs,',
                f'{100 * C["here"] / C["all"]:.0f} in 100 here,',
                C['strange'],
                'by singers who are not |',
                '; '.join(some),
            )
