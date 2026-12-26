"""What Wikipedia's articles on songs say: what a song is about, its key, its tempo and its genres. Run after step 20.

    for i in 0 1; do python3 48_wikipedia.py read $i & done; wait      the articles, out of the whole file of 27 GB, in an hour and a half
    python3 48_wikipedia.py                                            how many of our songs they are, and samples
    python3 48_wikipedia.py write                                      into data/wiki
    python3 48_wikipedia.py missing LIST                               songs with an article that are not here, for add_songs.py --sure

The file is read as it arrives, 64 MB at a time, by two hands; what is done is kept, so it may be stopped and goes on. Of every article with
the box for a song, a line stays in TM_CACHE/wp/: title, short description, the box, the categories, and the sentences that name a key or a
tempo. Nothing of the text itself goes into data/, only facts out of it (the text is under CC BY-SA)."""

import bz2, html, json, os, re, sys, time, urllib.error, urllib.request
from common import *

URL = 'https://dumps.wikimedia.org/enwiki/latest/enwiki-latest-pages-articles-multistream.xml.bz2'
AGENT = {'User-Agent': 'WorldMusicTimeMachine/2.0 (https://github.com/jonfmalmberg/time-machine)'}
OUT = os.path.join(CACHE, 'wp')
PART, HEAD = 64 << 20, b'BZh91AY&SY'
BOX = re.compile(
    r'\{\{\s*Infobox[ _]+(song|single|standard|musical composition|anthem|hymn|composition|Eurovision song|christmas song)\b',
    re.I,
)
FIELDS = 'name|artist|album|released|recorded|genre|writer|composer|lyricist|producer|language|english_title|type|published|composed'


def get(a, z):
    """The bytes a to z of the file; fewer at its end."""
    for wait in (5, 20, 60, 120, 300, 600):
        try:
            r = urllib.request.Request(URL, headers={**AGENT, 'Range': f'bytes={a}-{z - 1}'})
            with urllib.request.urlopen(r, timeout=90) as f:
                b = f.read()
                if len(b) == z - a or a + len(b) >= int(f.headers['Content-Range'].split('/')[1]):
                    return b
        except urllib.error.HTTPError as e:
            if e.code == 416:
                return b''
            wait = int(e.headers.get('Retry-After') or wait)
        except (OSError, ValueError):
            pass
        time.sleep(wait)
    raise SystemExit(f'nothing came from {a}')


def boxes(t):
    """The boxes of songs in an article, one for each version it tells of: their fields as they are written, and where each begins."""
    out = []
    for m in BOX.finditer(t):
        i, deep, n = m.start(), 0, len(t)
        j = i
        while j < n:
            if t.startswith('{{', j):
                deep += 1
                j += 2
            elif t.startswith('}}', j):
                deep -= 1
                j += 2
                if not deep:
                    break
            else:
                j += 1
        b = re.sub(r'<ref[^>/]*/>|<ref.*?</ref>|<!--.*?-->', '', t[i:j], flags=re.S | re.I)
        o = {'at': i, 'box': m[1].lower()}
        # a field ends at the next line that begins with a bar outside of links and templates
        for f in re.finditer(rf'^\s*\|\s*({FIELDS})\s*=(.*?)(?=^\s*\|\s*[\w ]+\s*=|\Z)', b, re.M | re.S | re.I):
            v = re.sub(r'\s+', ' ', f[2]).strip().removesuffix('}}').strip()
            if v and f[1].lower() not in o:
                o[f[1].lower()] = v[:600]
        out.append(o)
    return out


MUSIC = {'flat': '♭', 'b': '♭', 'sharp': '♯', '#': '♯', 'natural': ''}
KEY = re.compile(r'\b[A-G](?:♭|♯|#|b|[ -]flat|[ -]sharp)?[ -](?:major|minor)\b')
BPM = re.compile(r'\b\d{2,3}(?:\s?[–-]\s?\d{2,3})?\s*(?:beats per minute|beats a minute|BPM)\b', re.I)


def around(r, t):
    """What the expression finds, each with the words before and after it in the same sentence."""
    out = []
    for m in r.finditer(t):
        a, z = (
            re.split(r'[.\n]', t[max(0, m.start() - 90) : m.start()])[-1],
            re.split(r'[.\n]', t[m.end() : m.end() + 60])[0],
        )
        out.append(re.sub(r'\s+', ' ', a + m[0] + z).strip())
        if len(out) > 2:
            break
    return out


def plain(t):
    t = re.sub(
        r'\{\{\s*music\s*\|\s*([^}|]*)(?:\|[^}]*)?\}\}', lambda m: MUSIC.get(m[1].strip().lower(), ''), t, flags=re.I
    )
    t = re.sub(r'\[\[(?:[^\]|]*\|)?([^\]|]*)\]\]', r'\1', t)
    return re.sub(r"'{2,}|\{\{[^{}]*\}\}|<[^>]+>|&nbsp;", ' ', t).replace('\u00a0', ' ')


def article(p):
    t = re.sub(r'<ref[^>/]*/>|<ref.*?</ref>|<!--.*?-->', '', html.unescape(p), flags=re.S | re.I)
    B = boxes(t)
    # the sentences that name a key or a tempo, each with the number of the version it stands under
    says = {'keys': [], 'bpm': []}
    cut = [0, *(b.pop('at') for b in B), len(t)]
    for n, (a, z) in enumerate(zip(cut, cut[1:])):
        P = plain(t[a:z])
        for k, r in (('keys', KEY), ('bpm', BPM)):
            says[k] += [[max(0, n - 1), x] for x in around(r, P)]
    d = re.search(r'\{\{\s*short description\s*\|\s*([^}|]*)', t, re.I)
    return {
        'boxes': B,
        'about': d[1].strip() if d else '',
        'cats': re.findall(r'\[\[\s*Category\s*:\s*([^\]|]+)', t, re.I),
        **says,
    }


def read(i):
    """The articles on songs in part i of the file, or None when it lies beyond the end."""
    buf = get(i * PART, (i + 1) * PART)
    if not buf:
        return None
    at, L = buf.find(HEAD), []
    more = (i + 1) * PART
    while 0 <= at < PART:
        d, out, pos = bz2.BZ2Decompressor(), [], at
        while not d.eof:
            if pos >= len(buf):
                b = get(more, more + (4 << 20))
                more += len(b)
                if not b:
                    break
                buf += b
            piece = buf[pos : pos + (1 << 20)]
            out.append(d.decompress(piece))
            pos += len(piece)
        at = pos - len(d.unused_data)
        t = b''.join(out).decode('utf-8', 'replace')
        for p in t.split('<page>')[1:]:
            if '<ns>0</ns>' in p and 'nfobox' in p and '<redirect' not in p and BOX.search(p):
                n = re.search(r'<title>(.*?)</title>.*?<id>(\d+)</id>', p, re.S)
                L.append({'id': int(n[2]), 't': html.unescape(n[1]), **article(p)})
        if not buf.startswith(HEAD, at):
            at = buf.find(HEAD, at)
    return L


if sys.argv[1:2] == ['read']:
    os.makedirs(OUT, exist_ok=True)
    i = int(sys.argv[2])
    while True:
        f = f'{OUT}/{i:04}.jsonl'
        if not os.path.exists(f):
            L = read(i)
            if L is None:
                break
            with open(f + '.new', 'w', encoding='utf-8') as g:
                g.writelines(json.dumps(r, ensure_ascii=False) + '\n' for r in L)
            os.replace(f + '.new', f)
        i += 2
    sys.exit()


# ---- what a field says ----
LINK = re.compile(r'\[\[(?:([^\]|]*)\|)?([^\]|]*)\]\]')
NOBODY = re.compile(
    r'^(?:traditional|trad\.?|unknown|anonymous|various|disputed|see (?:below|text)|none|n/?a|music|lyrics?|words|composers?|lyricists?'
    r'|writers?|arrangers?|producers?|original|english|french|spanish|german|italian|adaptation|public domain|arranged|composed|written|uncredited'
    r'|additional|vocals?|live|key|rearrangement|co-producers?|executive|mix(?:ed|ing)?|recorded|studio|single|album|version|remix|self|the band|band|himself|herself)$',
    re.I,
)


LISTS = re.compile(
    r'\{\{\s*(?:hlist|flat ?list|ubl|ublist|unbulleted ?list|plain ?list|nowrap|nobr|small|nobold|bulleted list|collapsible list)\s*\|?',
    re.I,
)


def people(v):
    """The names in a field, in their order: links, commas, bullets, lists in braces."""
    keep = []

    def hold(m):
        # the name of the page and not the one on the label: Timothy Mosley is Timbaland, and Ulvaeus has a first name
        n = m[1] if m[1] and not re.search(r'[#:]|^list of', m[1], re.I) else m[2]
        keep.append(re.sub(r'\s*\([^)]*\)$', '', n.strip()))
        return f'\x01{len(keep) - 1}\x02'

    v = LINK.sub(hold, re.sub(r'<br[^>]*>', '|', html.unescape(v), flags=re.I))
    v = re.sub(r'\{\{\s*end\w*\s*(?:\}\})?', '|', v, flags=re.I)
    v = re.sub(LISTS, '|', v)
    for _ in range(4):
        v = re.sub(r'\{\{[^{}]*\}\}', '|', v)  # notes and the like, from the inside out
    v = re.sub(r'\{\{.*$', '', v)
    v = re.sub(r"'{2,}|<[^>]+>|\}\}|\([^()]*\)|\b(?:title|class|style|state|expand)\s*=[^|]*", '|', v)
    out = []
    for x in re.split(r'[|,;/•·*\n:]|\s(?:and|&|with|feat\.?|featuring)\s|\s-\s', v):
        x = re.sub('\x01(\\d+)\x02', lambda m: keep[int(m[1])], x)
        x = re.sub(r'\s+', ' ', x).strip(' .\'"–—-()[]{}')
        x = re.sub(r'^by (?=[A-Z])', '', x)  # "arranged by", with the first word on another line
        if (
            2 < len(x) < 42
            and re.search(r'[^\W\d_]{2}', x)
            and not re.search(r'[\[\]{}<>=\x01\x02]|\d{3}', x)
            and not NOBODY.match(x)
            and x not in out
        ):
            out.append(x)
    return out


def title_(t):
    t = re.sub(r"\{\{'-?\}\}", "'", LINK.sub(lambda m: m[2], html.unescape(t)))
    return re.sub(r"'{2,}|\{\{[^{}]*\}\}|\{\{.*$|<[^>]+>", '', t).strip(' "“”')


NOTES = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}
IN = re.compile(
    r'\b(?:(?P<sure>key(?: signature)? (?:of|is|in)|keyed in|composed in|written in|performed in|played in|set in|is in|was in)\s+(?:the (?:musical )?key of\s+)?(?:an? )?|in )'
    r'(?P<n>[A-G])(?:\s?(?P<u>♯|#|-sharp| sharp)|\s?(?P<d>♭|-flat| flat)|(?P<b>b(?= )))?[ -](?P<m>major|minor)\b(?! (?:chord|scale|seventh|7|penta|triad))',
)
PACE = re.compile(r'\b(\d{2,3})(?:\s?[–-]\s?(\d{2,3}))?\s*(?:beats per minute|beats a minute|BPM)\b', re.I)


def key_of(L):
    """The key the sentences name: the one that says so most plainly, and the first of those."""
    A = [
        m
        for x in L
        if not re.search(
            r'\b(?:modulat|chang|shift|mov(?:e|ing) (?:in)?to|ends? in|bridge|Symphony|Concerto|Sonata|jpg|png|remix)',
            x,
        )
        for m in IN.finditer(x)
    ]
    A = [m for m in A if m['sure']] or A[:1]
    if A:
        m = A[0]
        return (NOTES[m['n']] + (1 if m['u'] else -1 if m['d'] or m['b'] else 0)) % 12 + 12 * (m['m'] == 'minor')


def pace_of(L):
    """The tempo they name, in beats a minute. Of a remix it says nothing about the song."""
    for x in L:
        if not re.search(r'\bremix|\bmix\b|versions|Update|per hour', x, re.I) and (m := PACE.search(x)):
            t = round((int(m[1]) + int(m[2] or m[1])) / 2)
            if 40 <= t <= 220:
                return t


# ---- what a song is about ----
THEME = [
    (a.strip(), re.compile(b.strip(), re.I))
    for a, b in (
        l.split('|', 1) for l in open(os.path.join(HERE, 'themes.txt'), encoding='utf-8') if l.strip() and l[0] != '#'
    )
]
PLACES = {
    norm(c['name']): (c['id'], '') for c in json.load(open(os.path.join(REPO, 'data/countries.json'), encoding='utf-8'))
}
for c in json.load(open(os.path.join(REPO, 'data/cities.json'), encoding='utf-8')):
    PLACES.setdefault(norm(c['name']), (c['country'], c['name']))
STATES = (
    'alabama alaska arizona arkansas california colorado connecticut delaware florida georgia-(u.s.-state) hawaii idaho illinois indiana iowa'
    ' kansas kentucky louisiana maine maryland massachusetts michigan minnesota mississippi missouri montana nebraska nevada new-hampshire'
    ' new-jersey new-mexico new-york-(state) north-carolina north-dakota ohio oklahoma oregon pennsylvania rhode-island south-carolina'
    ' south-dakota tennessee texas utah vermont virginia washington-(state) west-virginia wisconsin wyoming'
).split()
for s in STATES:
    n = s.replace('-', ' ')
    PLACES.setdefault(norm(re.sub(r' \(.*', '', n)), ('US', re.sub(r' \(.*', '', n).title()))
ABOUT = re.compile(r'^(?:[\w ]+ )?songs about (?:the )?(.+)$', re.I)


SAME = [  # categories that are not called "Songs about …", and what they are about
    (re.compile(a, re.I), b)
    for a, b in (
        (r'christmas (?:songs|carols)', 'christmas'),
        (r'halloween songs', 'halloween'),
        (r"new year(?:'s)? songs", 'new year'),
        (r'breakup songs', 'breakups'),
        (r'torch songs', 'heartache'),
        (r'anti-war songs', 'war'),
        (r'protest songs', 'protest'),
        (r'drinking songs', 'drinking'),
        (r'murder ballads', 'murder'),
        (r'wedding songs', 'weddings'),
        (r'environmental songs', 'environment'),
        (r'lullabies', 'sleep'),
        (r'sea shanties', 'the sea'),
        (r'football songs', 'football'),
        (r'graduation songs', 'graduation'),
        (r'hymns', 'god'),
    )
]


KIND = [  # what people ask for by name and no title tells: the category that says it. The names are in KINDS, src/shared/model.js
    (re.compile(a, re.I), b)
    for a, b in (
        (r'number.one (?:\w+ )*(?:singles|songs)', 'ones'),
        (r'vocal duets$', 'duets'),
        (r'^eurovision songs of|eurovision song contest.winning songs', 'eurovision'),
        (r'eurovision song contest.winning songs', 'winners'),
        (r'^film theme songs|^love themes from|songs from james bond films|songs written for films', 'film'),
        (r'(?:television|telenovela|animated|drama|sitcom|soap opera|anime|children.s)\b.*theme (?:songs|music)', 'tv'),
        (r'best original song academy award', 'oscars'),
        (r'songs from james bond films', 'bond'),
        (r'songs banned by|banned songs', 'banned'),
        (r'novelty songs|musical parodies', 'novelty'),
        (r'diss tracks', 'diss'),
        (r'songs released posthumously', 'after'),
        (r'fifa world cup (?:official )?songs|world cup songs', 'cup'),
        (r'grammy award for (?:record|song) of the year', 'grammy'),
        (r'a cappella songs', 'acappella'),
        (r'answer songs', 'answer'),
        (r'music medleys', 'medley'),
        (r'feminist anthems|songs about feminism', 'feminist'),
    )
]


def kinds(cats):
    """What kind of song it is, as far as a category says so: ['ones', 'duets']."""
    C = [c.replace('_', ' ').strip() for c in cats]
    return [k for r, k in KIND if any(r.search(c) for c in C)]


def themes(cats):
    """The themes, the most telling first; the subjects as they are called, "trains"; and the places: [('US', 'New York City')]."""
    T, S, P = [], [], []
    for c in cats:
        c = c.replace('_', ' ').strip()
        if re.search(
            r'\b(?:written|recorded|produced|composed|performed) by\b|\brecords\b|\balbums\b|singles$', c, re.I
        ):
            continue
        m = ABOUT.match(c)
        about = m and re.sub(r' \(.*', '', m[1]).lower()
        if about and about not in S:
            S.append(about)
        S += [b for r, b in SAME if r.search(c) and b not in S]
        at = m and (
            ('US', m[1].split(' (')[0]) if '(U.S. state)' in m[1] else PLACES.get(norm(re.sub(r',.*| \(.*', '', m[1])))
        )
        if at:
            if at not in P:
                P.append(at)
            if 'places' not in T:
                T.append('places')
            continue
        for t, r in THEME:
            if t not in T and r.search(c):
                T.append(t)
    return T, S, P


# ---- the articles and our songs ----
KNOWN_AS = {'pink': 'p!nk', 'kesha': 'ke$ha', 'prince and the revolution': 'prince', 'cher horowitz': ''}


def singers(b, about=''):
    """Everybody a box names as the artist, under every form a name may have in our data."""
    L = people(b.get('artist', '')) + [title_(b.get('artist', ''))]
    if about:
        by = re.search(r'\bby (.+)$', re.sub(r'\(.*?\)', '', about))
        if by:
            L += [by[1], *people(by[1])]
    out = set()
    for n in L:
        for x in [n, KNOWN_AS.get(n.lower(), ''), *re.split(r',| and | & | featuring | with |/', n)]:
            x = re.sub(r'^the ', '', x.strip(), flags=re.I)
            out.add(norm(x))
            if len(w := x.split()) == 2:
                out.add(norm(f'{w[1]} {w[0]}'))  # Koda Kumi is Kumi Koda
    out.discard('')
    return out


def billed(b, named, best):
    """Those of our artists whom a box names, in its order: a name that is known whole is not taken apart."""
    out = []
    for n in people(b.get('artist', '')) or [title_(b.get('artist', ''))]:
        for L in ([n], re.split(r',| and | & | featuring | with |/', n)):
            A = [named.get(norm(re.sub(r'^the ', '', x.strip(), flags=re.I)), ()) for x in L]
            if A[0]:
                out += [max(a, key=lambda i: best[i]) for a in A if a]
                break
    return list(dict.fromkeys(out))


def main():
    songs = {r['id']: r for r in rows('data/songs/*.json')}
    arts = {r['id']: r for r in rows('data/artists/*.json')}
    media = {r['song']: r for r in rows('data/media/*.json')}
    called = collections.defaultdict(set)  # every name of an artist
    for a, r in arts.items():
        for n in (r['name'], r.get('alias'), *(r.get('also') or [])):
            for x in [n, *halves(n)] if n else ():
                if x:
                    called[a].add(norm(re.sub(r'^the ', '', x, flags=re.I)))
        called[a].discard('')
    have = collections.defaultdict(list)
    for k, s in songs.items():
        for t in keys(s['title']):
            have[t].append(k)
    DUO = re.compile(r'&| and | y | und | et |/')  # two people under one name
    who_ = lambda k: arts[songs[k]['credits'][0]['artist']]['name'] if songs[k]['credits'] else ''
    out, n = {}, collections.Counter()
    for f in sorted(os.listdir(OUT)):
        if not f.endswith('.jsonl'):
            continue
        for l in open(os.path.join(OUT, f), encoding='utf-8'):
            r = json.loads(l)
            if not r['boxes']:
                continue
            n['articles'] += 1
            page = re.sub(
                r' \((?:[^()]* )?(?:song|single|composition|instrumental|standard|carol|hymn|tune|ballad|track)s?\)$',
                '',
                r['t'],
            )
            wrote = people(' | '.join(r['boxes'][0].get(x, '') for x in ('writer', 'composer', 'lyricist')))
            T, S, P = themes(r['cats'])
            kind = kinds(r['cats'])
            hits = set()
            for i, b in enumerate(r['boxes']):
                who = singers(b, '' if i else r['about'])
                if not who:
                    continue
                for t in {page, title_(b.get('name', '')), title_(b.get('english_title', ''))}:
                    for q in keys(t) if t else ():
                        for k in have.get(q, ()):
                            if k not in hits and any(
                                called[c['artist']] & who for c in songs[k]['credits'] if c['artist'] in called
                            ):
                                hits.add(k)
                                w = {'song': k, 'page': r['t']}
                                if wrote:
                                    w['by'] = wrote[:6]
                                if made := people(b.get('producer', ''))[:4]:
                                    w['made'] = made
                                if (y := key_of([x for j, x in r['keys'] if j == i])) is not None:
                                    w['key'] = y
                                if y := pace_of([x for j, x in r['bpm'] if j == i]):
                                    w['tempo'] = y
                                if T:
                                    w['about'] = T[:4]
                                if S:
                                    w['of'] = S[:6]
                                if P:
                                    w['places'] = P[:3]
                                if K := [
                                    x
                                    for x in kind
                                    if x != 'duets' or len(songs[k]['credits']) > 1 or DUO.search(who_(k))
                                ]:
                                    w['kind'] = K
                                if k not in out or len(w) > len(out[k]):
                                    out[k] = w
            n['found'] += bool(hits)
    print(dict(n), len(out), 'songs of ours')
    print(
        {x: sum(1 for w in out.values() if x in w) for x in ('by', 'made', 'key', 'tempo', 'about', 'places', 'kind')}
    )
    print(collections.Counter(x for w in out.values() for x in w.get('kind', ())).most_common())
    return out, songs, arts, media, called


def missing(songs, arts, media, called):
    """Songs with an article, by artists of ours, that are not here: [{artist, title, year}], the best known artists first."""
    named, has, best = collections.defaultdict(set), collections.defaultdict(set), collections.Counter()
    for a, N in called.items():
        for n in N:
            named[n].add(a)
    for k, s in songs.items():
        for c in s['credits']:
            has[c['artist']].update(keys(s['title']))
            best[c['artist']] = max(best[c['artist']], media.get(k, {}).get('pop', 0))
    out = {}
    for f in sorted(os.listdir(OUT)):
        if not f.endswith('.jsonl'):
            continue
        for l in open(os.path.join(OUT, f), encoding='utf-8'):
            r = json.loads(l)
            page = re.sub(r' \([^()]*\)$', '', r['t'])
            for i, b in enumerate(r['boxes'][:4]):
                if b['box'] not in ('song', 'single'):
                    continue
                A = {a for n in singers(b, '' if i else r['about']) for a in named.get(n, ())}
                on = billed(b, named, best)
                a = on[0] if on else max(A, key=lambda a: best[a], default=None)
                y = re.search(r'\b(?:1[89]|20)\d\d\b', b.get('released', '') + ' ' + b.get('published', ''))
                for t in re.split(r'["”]\s*/\s*["“]', title_(b.get('name', '')) or page) if A else ():
                    if (
                        0 < len(t) < 90
                        and not other_take(t)
                        and not re.search(r'Eurovision Song Contest|\bEP$|medley|megamix|mega mix', t, re.I)
                        and not any(q in has[a] for a in A for x in (t, page) for q in keys(x))
                    ):
                        out.setdefault(
                            (a, key(t)),
                            {
                                'artist': arts[a]['name'],
                                'title': t,
                                'spelled': True,
                                'who': [a, *(x for x in on if x != a)][:5],
                                **({'year': int(y[0])} if y else {}),
                            },
                        )
    return [x for (a, _), x in sorted(out.items(), key=lambda o: -best[o[0][0]])]


if __name__ == '__main__':
    out, songs, arts, media, called = main()
    if sys.argv[1:2] == ['missing']:
        L = missing(songs, arts, media, called)
        json.dump(L, open(sys.argv[2], 'w', encoding='utf-8'), ensure_ascii=False)
        print(len(L), 'songs with an article are not here')
        sys.exit()
    T = collections.Counter(t for w in out.values() for t in w.get('about', ()))
    for t, c in T.most_common():
        L = sorted(
            (k for k, w in out.items() if t in w.get('about', ())), key=lambda k: -media.get(k, {}).get('pop', 0)
        )
        print(f'{t} {c}:', '; '.join(songs[k]['title'] for k in L[:12]))
    # how well the machine's tempo agrees with the one that is written down
    A = [(media[k]['bpm'], w['tempo']) for k, w in out.items() if 'tempo' in w and media.get(k, {}).get('bpm')]
    near = lambda a, b: abs(a - b) <= 0.04 * b
    print(
        len(A),
        'tempos to compare: the same',
        f'{sum(near(a, b) for a, b in A) / max(1, len(A)):.0%},',
        'double or half',
        f'{sum(near(a, 2 * b) or near(2 * a, b) for a, b in A) / max(1, len(A)):.0%}',
    )
    if sys.argv[1:] == ['write']:
        shelf_ = collections.defaultdict(list)
        for k, w in out.items():
            shelf_[k[2]].append(w)
        os.makedirs(f'{REPO}/data/wiki', exist_ok=True)
        for b, L in shelf_.items():
            dump(f'{REPO}/data/wiki/{b}.json', sorted(L, key=lambda w: w['song']))
        print(len(out), 'songs written')
