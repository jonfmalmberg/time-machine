"""Shared by the library tools. The raw downloads (MusicBrainz dump, Apple, Deezer and ListenBrainz answers) are large and
live outside the repository, in the folder named by TM_CACHE; what the site needs from them is written into data/."""

import array, collections, json, glob, re, unicodedata, os, threading, time, urllib.parse, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(os.path.dirname(HERE))
CACHE = os.environ.get('TM_CACHE') or os.path.join(REPO, '.cache', 'library')
DUMP = os.path.join(os.environ.get('TM_DUMP') or os.path.join(CACHE, 'mbdump'), '')


def rows(p):
    for f in sorted(glob.glob(os.path.join(REPO, p))):
        for l in open(f, encoding='utf-8'):
            l = l.strip().rstrip(',')
            if l.startswith('{'):
                yield json.loads(l)


def lines(name):
    p = os.path.join(CACHE, name)
    if os.path.exists(p):
        for l in open(p, encoding='utf-8'):
            try:
                yield json.loads(l)
            except ValueError:
                pass


def known(W):
    """What MusicBrainz knows of (artist, title key): the first year of a recording of that title under that name, and who the artist is:
    (id, country)."""
    want = collections.defaultdict(set)
    for a, k in W:
        want[norm(a)].add(k)
    credit, out, by = {}, {}, {}
    for l in open(DUMP + 'artist_credit', encoding='utf-8'):
        r = l.split('\t', 2)
        n = norm(r[1])
        if n in want:
            credit[r[0]] = n
    Y = array.array('H')
    Y.frombytes(open(os.path.join(CACHE, 'rec_year.bin'), 'rb').read())
    for l in open(DUMP + 'recording', encoding='utf-8'):
        r = l.split('\t', 4)
        n = credit.get(r[3])
        if n and not other_take(r[2]):
            for k in keys(r[2]):
                if k in want[n]:
                    by.setdefault(n, r[3])
                    y = Y[int(r[0])]
                    if y:
                        out[n, k] = min(y, out.get((n, k), 9999))
    first = {}  # credit -> the first artist named in it
    for l in open(DUMP + 'artist_credit_name', encoding='utf-8'):
        r = l.split('\t', 3)
        if r[1] == '0':
            first[r[0]] = r[2]
    num = {first[c]: n for n, c in by.items()}
    who = {}
    for l in open(os.path.join(CACHE, 'mb_artist_country.tsv'), encoding='utf-8'):
        r = l.split('\t', 4)
        if r[0] in num:
            who[num[r[0]]] = (r[1], r[3])
    return out, who


def deezer(path, rate, **q):
    """Deezer's answer: a list or a record, None when it has no such thing. OSError when it does not answer."""
    u = f'https://api.deezer.com/{path}' + ('?' + urllib.parse.urlencode(q) if q else '')
    for i in range(6):
        rate.wait()
        try:
            r = urllib.request.Request(u, headers={'User-Agent': 'world-music-time-machine/2.0'})
            d = json.load(urllib.request.urlopen(r, timeout=25))
            if 'error' not in d:
                return d.get('data', d)
            if d['error'].get('code') == 800:
                return None
        except (OSError, ValueError):
            pass
        time.sleep(2 + 2 * i)
    raise OSError('Deezer does not answer')


def matched():
    """Who our artists are at MusicBrainz: by their songs and names (step 2), and under names charts give them (step 28)."""
    yield from lines('artists_mb.jsonl')
    yield from lines('artists_more.jsonl')


# Countries whose singers a neighbour counts as its own.
NEAR = [
    {'CN', 'HK', 'TW', 'MO'},
    {'SG', 'MY'},
    {'IN', 'PK', 'BD'},
    {'CD', 'CG'},
    {'GP', 'MQ', 'GF', 'DM'},
    {'PR', 'US'},
    {'GB', 'IE'},
    {'EG', 'LB', 'SY', 'PS', 'JO'},
    {'SA', 'KW', 'BH', 'QA', 'AE', 'OM', 'YE', 'IQ'},
    {'CZ', 'SK', 'XC'},
    {'DE', 'AT', 'CH', 'XG'},
    {'RS', 'BA', 'HR', 'ME', 'MK', 'SI', 'XK', 'AL', 'YU'},
    set('RU SU UA BY KZ GE AM AZ UZ LV LT EE MD TM KG TJ'.split()),
]


def near(c, cc):
    return c == cc or any(c in g and cc in g for g in NEAR)


JUNK = re.compile(
    r'\((?:[^()]*\b(?:remaster(?:ed)?|version|edit|mix|live|feat|ft|with|from|theme|soundtrack|mono|stereo|bonus|acoustic|radio|single|original|vivo|directo|remasteri[sz]\w*|versi[oó]n|versão|unplugged|sped up|slowed)\b[^()]*)\)|\[[^\]]*\]|\s-\s.*\b(?:remaster(?:ed)?|version|edit|mix|live|mono|stereo|radio|single|original|vivo|directo|remasteri[sz]\w*|versi[oó]n|versão|unplugged|sped up|slowed)\b.*$',
    re.I,
)
# Another take of a song says so beside its title: "Creep (Live)", "Creep - Acoustic", "Creep remix". In "Live Forever", "Enjoy the Silence"
# and "Interlude for Two" those words are the song.
_TAKE = (
    r'(?:live|vivo|directo|remix|rmx|mix|mixed|karaoke|instrumental|demo|acoustic|a cappella|acapella|acappella|commentary|interview|'
    r'rehearsal|outtake|alternate|extended|bonus|sessions?|unplugged|excerpt|reprise|intro|outro|interlude|skit|medley|chapter|take \d+|'
    r'sped up|slowed|nightcore|8d|cover|dub|teaser|trailer|making of|reaction|snippet|preview)'
)
ASIDE = re.compile(
    r'(?:[(\[（【](?![^)\]）】]*\b(?:i|you|we|me|my|your)\b)[^)\]）】]*|\s[-–—~]\s.*|\s/\s.*)\b' + _TAKE + r'\b', re.I
)
ANYWHERE = re.compile(
    r'^\[|\b(?:remix|rmx|karaoke|megamix|medley|backing track|audiobook|hörbuch|kapitel|teil \d+|track \d+|dj mix|dub mix|club mix|'
    r'extended (?:mix|version|edit)|live (?:at|from|version|session)|live \d{4}|(?:demo|instrumental|alternate|acoustic) (?:version|take|mix)|'
    r'chapter (?:\d+|[ivx]+|one|two|three|four|five)|bwv|op\.? ?\d+|k\. ?\d+|no\. ?\d+ in|prelude (?:and|in|no|op)|prélude (?:en|et)|'
    r'overture (?:to|from))\b|\b(?:overture|instrumental|reprise|excerpt)$|\w,? act [ivx]+\b|ライブ|カラオケ|现场|現場|演唱會|伴奏',
    re.I,
)
ALONE = re.compile(
    r'^(?:intro|outro|interlude|skit|prelude|overture|untitled|live|demo|instrumental|interview|commentary|session|bonus|reprise|chapter)'
    r'(?:\W*(?:\d+|[ivx]+|no\W*\d+))?\W*$|^(?:intro|outro|interlude|skit|interview|commentary|overture|prelude)\s*[:#–-]',
    re.I,
)


def other_take(t):
    """Whether a title says that this is a live, remixed or otherwise different take, or no song at all."""
    return bool(ASIDE.search(t) or ANYWHERE.search(t) or ALONE.match(t))


_SORT = (
    r'(?:(?:the |original |single |album |radio |lp |ep |video |film |movie |full(?:[- ]length)? |full band |band |long |short |main |clean |'
    r'explicit |dirty |airplay |regular |standard |official |studio |digital |cd |uk |us |international |pop |mono |stereo |new |old |'
    r'5\.1 |surround |vinyl |itunes originals |\d{1,4}(?:["″”]| ?-?inch)? )*(?:version|mix|edit|ver\.?|remaster(?:ed)?|remasteri[sz]ed|'
    r'remasteris[eé]e?|remasterizad[oa]|mono|stereo|lp|single|album)(?: (?:in |en )?\d{4})?)'
)
PLAIN = re.compile(r'\s*[(\[]\s*' + _SORT + r'(?:\s*[/,–-]\s*' + _SORT + r')*\s*[)\]]\s*$', re.I)


def plain_title(t):
    """A title without "(single version)", "(2004 remaster)" and the like: they tell pressings apart, not songs. A remix keeps its name."""
    while True:
        n = PLAIN.sub('', t).strip()
        if not n or n == t:
            return t
        t = n


# What a chart page says where a week had no list, "Summer break - no chart", is not a song.
NOTE = re.compile(r'\bno (?:chart|ranking|top \d+|information|data)\b', re.I)
FEAT = re.compile(r'\s*[\(\[]?\b(?:feat\.?|ft\.?|featuring|con|duet with|with)\b.*$', re.I)


def norm(s):
    s = unicodedata.normalize('NFKD', s or '').lower()
    s = ''.join(c for c in s if not unicodedata.combining(c))
    for a, b in (('&', ' and '), ('ß', 'ss'), ('ø', 'o'), ('æ', 'ae'), ('œ', 'oe'), ('ł', 'l'), ('đ', 'd'), ('ı', 'i')):
        s = s.replace(a, b)
    s = re.sub(r"\s?[’'`´ʼ]\s?(?=s\b|t\b|m\b|ll\b|re\b|ve\b|d\b)|[’'`´ʼ]", '', s)
    return ' '.join(re.sub(r'[^\w]+', ' ', s, flags=re.U).split())


def core(t):
    x = FEAT.sub('', JUNK.sub(' ', t or '')).strip()
    return norm(x) or norm(t)


def latin(s):
    return not any(ord(c) > 0x24F and unicodedata.category(c)[0] == 'L' for c in s or '')


_han = None


def original(s):
    """One that step 41 added beside a later duet or remix; its year was looked up then, and it is a song of its own."""
    C = s.get('credits') or ()
    return len(C) == 1 and s['id'] == new_id('s', 'alone', C[0]['artist'], key(s['title']).replace(' ', ''))


def key(t):
    """A title as it is compared: no accents, no 'remastered', and every Chinese character in one form (data/han.json, which the page's
    search uses too)."""
    global _han
    k = core(t)
    if latin(k):
        return k
    if _han is None:
        q = json.load(open(os.path.join(REPO, 'data/han.json'), encoding='utf-8'))['pairs']
        _han = {ord(a): b for a, b in zip(q[::2], q[1::2])}
    return k.translate(_han)


def halves(t):
    """A title or name with its reading in brackets, "الأطلال (El Atlal)", is known by either half. Returns every form it may be met in."""
    m = re.match(r'^(.+?)\s*[(（\[]([^()（）\[\]]+)[)）\]]\s*$', t or '') or re.match(
        r"^([^\sA-Za-z(]+(?:\s[^\sA-Za-z(]+)*)\s+([A-Z][a-z]+(?: [A-Za-z'’]+)+)$", t or ''
    )  # with brackets, or as "青花瓷 Qing Hua Ci"
    return [t, m[1], m[2]] if m and latin(m[1]) != latin(m[2]) else [t]


def keys(t):
    """All the ways a title may be compared, the plain one first."""
    return list(dict.fromkeys(k for k in map(key, halves(t)) if k))


def first_year(L):
    """The first year of a title and, or 0, a likelier one: see 03_years.c. L holds (year, releases that say so, likelier year) of its
    recordings."""
    C = {}
    for y, n, z in L:
        if y:
            C[y] = C.get(y, 0) + max(1, n)
            if z:
                C[z] = C.get(z, 0) + 3
    Y = sorted(C)
    if not Y:
        return 0, 0
    return Y[0], Y[1] if len(Y) > 1 and C[Y[0]] == 1 and Y[0] + 2 <= Y[1] <= Y[0] + 4 and C[Y[1]] >= 3 else 0


def chosen():
    """The artists of step 4 with the names and the titles they are known by, the most heard first:
    [{'m': MusicBrainz id, 'a': [names], 'cc': country, 'k': [title keys]}]. A name in another script is joined by its Latin one."""
    KEEP = json.load(open(os.path.join(CACHE, 'c1_artists.json')))
    num = {v[0]: m for m, v in KEEP.items()}
    also, K = {}, {}
    for l in open(DUMP + 'artist_alias', encoding='utf-8'):
        r = l.rstrip('\n').split('\t')
        a = int(r[1])
        if a in num and latin(r[2]) and not latin(KEEP[num[a]][1]):
            best = (r[14] == 't') * 4 + (r[3][:2] == 'en') * 2 + (r[6] == '1')
            also.setdefault(num[a], []).append((-best, len(r[2]), r[2]))
    for j in lines('c2_titles.jsonl'):
        if j[0] in num:
            K.setdefault(num[j[0]], []).append(j[1])
    return [
        {
            'm': m,
            'a': list(dict.fromkeys([v[1], *(x[2] for x in sorted(also.get(m, ()))[:2])])),
            'cc': v[2],
            'k': K.get(m, []),
        }
        for m, v in sorted(KEEP.items(), key=lambda x: -x[1][6])
    ]


class Rate:
    """At most so many requests a second, over all threads."""

    def __init__(self, per_s):
        self.gap = 1 / per_s
        self.t = 0
        self.l = threading.Lock()

    def wait(self):
        with self.l:
            n = time.time()
            self.t = max(self.t + self.gap, n)
            d = self.t - n
        if d > 0:
            time.sleep(d)


def in_parts(url, hands):
    """Writes a large file to standard output as it arrives, fetched in pieces of 32 MB, several at once: one connection alone slows down,
    and one that breaks would mean starting over. A connection that has become slow is given up for a new one."""
    import concurrent.futures, sys

    part = 1 << 25

    def piece(i, to=part):
        for go in range(12):
            try:
                q = urllib.request.Request(
                    url,
                    headers={
                        'Range': f'bytes={i * part}-{i * part + to - 1}',
                        'User-Agent': 'world-music-time-machine/2.0',
                    },
                )
                with urllib.request.urlopen(q, timeout=60) as r:
                    b, whole, t = b'', int(r.headers['Content-Range'].split('/')[1]), time.time()
                    while x := r.read(1 << 20):
                        b += x
                        if time.time() - t > 15 + len(b) / 4e5 and go < 8:
                            raise OSError('slow')
                if len(b) == min(to, whole - i * part):
                    return b, whole
            except OSError:
                pass
            time.sleep(3 + go * 5)
        raise OSError(f'part {i} does not come')

    n = -(-piece(0, 1)[1] // part)
    with concurrent.futures.ThreadPoolExecutor(hands) as pool:
        ahead = collections.deque(pool.submit(piece, i) for i in range(min(hands + 1, n)))
        for i in range(n):
            sys.stdout.buffer.write(ahead.popleft().result()[0])
            if i + hands + 1 < n:
                ahead.append(pool.submit(piece, i + hands + 1))


# In the concert hall the composer wrote down how a piece goes, and a loud orchestra is a quiet record.
FAST = re.compile(
    r'\b(?:allegro|allegretto|presto|prestissimo|vivace|vivacissimo|con (?:brio|fuoco)|furioso|scherzo|march|marsch|marche|galop|can-?can|overture|ouverture|ouvertüre|dies irae|ride of the valkyries|ritt der walküren|tarantell\w*|polka|hungarian dance|sabre dance|bumble-?bee)\b',
    re.I,
)
SLOW = re.compile(
    r'\b(?:adagio|adagietto|largo|larghetto|lento|lent|andante|grave|nocturne|berceuse|lullaby|wiegenlied|rêverie|pavane|gymnopédie|elegie|élégie|elegy|aria)\b',
    re.I,
)


def written(title):
    """The energy a composer asks for in the title of a movement: 4.8 for an allegro, 1.4 for an adagio, 0 where he says nothing, or both."""
    f, s = bool(FAST.search(title)), bool(SLOW.search(title))
    return 4.8 if f and not s else 1.4 if s and not f else 0


def keep_json(path, answers):
    """Writes what was asked beside the old file and then in its place, so that a step stopped half way leaves the old one whole."""
    with open(path + '.new', 'w', encoding='utf-8') as f:
        json.dump(answers, f, ensure_ascii=False)
    os.replace(path + '.new', path)


def dump(path, L):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w', encoding='utf-8') as g:
        g.write('[\n' + ',\n'.join(json.dumps(r, ensure_ascii=False, separators=(',', ':')) for r in L) + '\n]\n')


ABC = '0123456789abcdefghjkmnpqrstvwxyz'


def new_id(prefix, *parts):
    """A key that is always the same for the same song, so a second run adds nothing twice."""
    import hashlib

    n = int(hashlib.sha1('|'.join(parts).encode()).hexdigest(), 16)
    o = ''
    for _ in range(10):
        o += ABC[n % 32]
        n //= 32
    return prefix + '_' + o


def art_ref(u):
    """Apple's artwork address in parts: folder/number/file, or ~path for the older addresses that carry no number."""
    m = re.search(r'thumb/([^/]+)/v4/../../../([0-9a-f-]{36})/(.+)/\d+x\d+', u or '')
    if m:
        return f'{m[1]}/{m[2].replace("-", "")}/{m[3]}'
    m = re.search(r'/image/thumb/(.+)/\d+x\d+', u or '')
    return '~' + m[1] if m else ''


def prev_ref(u):
    m = re.search(r'itunes-assets/AudioPreview(\d*)/v4/../../../([0-9a-f-]{36})/mzaf_(\d+)\.(.+)$', u or '')
    if m:
        return f'{m[1]}/{m[2].replace("-", "")}/{m[3]}' + ('' if m[4] == 'plus.aac.p.m4a' else '/' + m[4])
    m = re.search(r'audio-ssl\.itunes\.apple\.com/itunes-assets/(.+)$', u or '')
    return '~' + m[1] if m else ''
