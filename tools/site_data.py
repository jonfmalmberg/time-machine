"""Turns data/ into the small files the site reads: one for the start, one per country and decade, one per genre, and
buckets of songs and artists. Everything is worked out here, so the page and the agent read the same lists.
Called by build.py. Files go to dist/d/<version>/ and can be kept by a browser for ever, because the version changes with the data."""

import json, glob, os, re, collections, functools, hashlib, math, unicodedata

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ENGLISH = set(  # countries where most songs in English are nobody's choice of a foreign language
    'GB IE US CA AU NZ JM TT BS BB LC GD VC AG DM KN VI KY BM BZ GY FK NG GH GM SL LR ZM ZW MW ZA NA BW LS SZ MU SC UG KE TZ SG PG FJ SB VU'
    ' WS TO GU KI FM MH PW CK IM JE MP AS MS TC SH NU MT'.split()
)
NOW = 2026  # the newest year with music in the library; build() works it out
Y0 = 1900
REG = {
    'eur': '#7b7bff',
    'nam': '#3d9bff',
    'carib': '#d65cf0',
    'latam': '#3fd068',
    'afr': '#d09a62',
    'mena': '#42cdf5',
    'sasia': '#ff9a3d',
    'casia': '#ffd23d',
    'easia': '#ff5c5e',
    'seasia': '#24d6c0',
}


# Titles that say Christmas in the languages it is sung in, without the towns and people named Santa, Noel or Natalie.
XMAS = re.compile(
    r'christmas|\bx-?mas\b|\bno[eë]l\b|navidad|navide|\bnatal\b|\bnatale\b|weihnacht|father christmas|jingle|\bsleigh\b|mistletoe'
    r'|\bsanta (claus|baby)|rudolph|let it snow|mary.?s boy child|ding,? dong,? merrily|wenceslas|we three kings|what child is this'
    r'|kalikimaka|baby,? it.?s cold outside|stop the cavalry|fairytale of new york|peces en el r[ií]o|tu scendi dalle stelle'
    r'|vive le vent|petit papa no|dominick the donkey|leise rieselt|ihr kinderlein|kling,? gl[oö]ckchen|o du fr[oö]hliche'
    r'|winter wonderland|silent night|holy night|little town of bethlehem|star of bethlehem|o,? come,? all|o come,? o come|adeste fideles'
    r'|hark!? the|god rest ye|holly jolly|deck the hall|carol of|carols|drummer boy|wonderful time of the year|feliz ano|stille nacht'
    r'|i saw three ships|(?<!singing )joy to the world|angels we have heard|bleak midwinter|midnight clear|minuit,? chr[ée]tiens|gaudete\b(?! in domino)'
    r'|campana sobre campana|mary,? did you know|(?:wexford|coventry|sussex|huron) carol|first nowell|merry gentlemen|il est n[ée] le divin'
    r'|how a rose e|es ist ein.? ros|good christian men|(?:road to|cradle in|birth in) bethlehem|personent hodie|in dulci jubilo|once in royal'
    r'|while shepherds|patapan'
    r'|\bpasko|mamasko|karácsony|vánoc|vianoc|božić|crăciun|\bkolęd|\bkoled(?!z)|boże narodzenie|\bkerst|\bjõul|kalėd|ziemassvēt|\bjóla'
    r'|és nadal|nadal de|різдв|коляд|χριστούγ|κάλαντα|giáng sinh|성탄|恋人がサンタクロース'
    r'|tannenbaum|away in a manger|frosty the|クリスマス|聖誕|圣诞|크리스마스|рождеств|\bjul(en|e|afton|sang|sång|etid)?\b|joulu',
    re.I,
)
# Santa alone is the man with the sack in English; where Spanish, Portuguese and Italian are sung she is a saint, or the word is holy.
SANTA = re.compile(
    r'\bsanta\b(?! (mar|fe|mon|cruz|barb|clara|carla|caro|lucia|ana|rosa|rita|teresa|cecilia|cata|in|esm|isabel|muerte|espina|yalla))',
    re.I,
)
SAINTS = set('ES MX AR CO CL PE VE CU PR DO EC UY PY BO CR PA GT HN NI SV BR PT IT CV AO MZ'.split())


def rows(p):
    for f in sorted(glob.glob(os.path.join(ROOT, p))):
        with open(f, encoding='utf-8') as h:
            for l in h:
                l = l.strip().rstrip(',')
                if l.startswith('{'):
                    yield json.loads(l)


def jl(n):
    with open(os.path.join(ROOT, 'data', n), encoding='utf-8') as h:
        return json.load(h)


# Countries that hear much the same music, mostly because they share a language. A country with no charts of its own for a
# year is shown what its neighbours were playing.
NEAR = {
    'es': ('the Spanish-speaking world', 'MX GT HN SV NI CR PA CO VE EC PE BO CL AR UY PY CU DO PR ES GQ AD'),
    'pt': ('the Portuguese-speaking world', 'BR PT AO MZ CV GW ST TL'),
    'carib': ('the English-speaking Caribbean', 'JM TT BS BB LC GD VC AG DM KN VI KY BM MS TC GY BZ'),
    'antilles': ('the French-speaking Caribbean', 'HT MQ GP GF'),
    'wafr': ('English-speaking West Africa', 'NG GH GM SL LR'),
    'eafr': ('East Africa', 'KE UG TZ RW BI SS'),
    'horn': ('the Horn of Africa', 'ET ER SO DJ'),
    'safr': ('Southern Africa', 'ZA ZM ZW MW NA BW LS SZ'),
    'frafr': ('French-speaking Africa', 'SN ML GN CI BF NE TG BJ CM TD CF GA CG CD'),
    'islands': ('the islands of the Indian Ocean', 'MU SC RE MG KM TF'),
    'arab': ('the Arab world', 'MA DZ TN LY EG SD EH PS LB SY JO IQ SA YE OM AE QA BH KW MR'),
    'persia': ('the Persian-speaking world', 'IR AF TJ'),
    'turk': ('Turkey and Azerbaijan', 'TR AZ'),
    'soviet': ('the former Soviet Union', 'RU UA BY KZ KG MD EE LV LT AM GE UZ TM MN'),
    'nordic': ('the Nordic countries', 'SE NO DK FI IS FO GL'),
    'german': ('the German-speaking countries', 'DE AT CH LI LU'),
    'french': ('France and Belgium', 'FR BE MC'),
    'dutch': ('the Dutch-speaking world', 'NL CW AW SR'),
    'isles': ('Britain and Ireland', 'GB IE IM JE FK SH'),
    'italy': ('Italy and its neighbours', 'IT SM VA MT'),
    'yugo': ('the former Yugoslavia', 'RS HR SI BA ME MK'),
    'czsk': ('Czechia and Slovakia', 'CZ SK'),
    'hellas': ('Greece and Cyprus', 'GR CY'),
    'albania': ('Albania and Kosovo', 'AL XK'),
    'south': ('South Asia', 'IN PK BD LK NP BT MV'),
    'china': ('the Chinese-speaking world', 'CN TW HK MO SG'),
    'malay': ('Indonesia and Malaysia', 'ID MY BN'),
    'korea': ('Korea', 'KR KP'),
    'thai': ('Thailand and Laos', 'TH LA'),
    'pacific': (
        'Australia, New Zealand and the Pacific',
        'AU NZ PG FJ SB VU NC WS TO PF KI FM MH CK AQ AS NU GU MP PW',
    ),
    'north': ('North America', 'US CA PM'),
}
# These share neither a language nor a radio with anyone, so a year without a chart borrows from the whole world alone: a Filipina born in
# 1955 grew up with the Beatles and with Manila's own bands, not with songs from Thailand.
NEAR |= {c.lower(): ('', c) for c in 'PL HU RO BG VN KH MM PH'.split()}
# For what the whole world was hearing, a hit has to have crossed further than from one of these to the next.
WIDE = {g: 'east' for g in ('pl', 'hu', 'ro', 'bg', 'czsk', 'hellas', 'albania')} | {
    g: 'sea' for g in ('vn', 'kh', 'mm', 'ph', 'thai')
}
_F = str.maketrans(
    {
        'ø': 'o',
        'æ': 'ae',
        'œ': 'oe',
        'ß': 'ss',
        'ł': 'l',
        'đ': 'd',
        'ı': 'i',
        '&': ' and ',
        '’': '',
        "'": '',
        '`': '',
        '´': '',
        'ʼ': '',
        '"': '',
        '“': '',
        '”': '',
    }
)


HAN = {}  # traditional characters to simplified ones, filled by build()

# What a piece of the concert hall is played on, by its title: [instrument, what says so, what speaks against it]. The first that fits counts.
PIECE = [
    (i, re.compile(yes, re.I), re.compile(no, re.I) if no else None)
    for i, yes, no in (
        ('quartet', r'string quartet|streichquartett|quatuor [aà] cordes|cuarteto de cuerda|quartetto d.archi', ''),
        (
            'choir',
            r'\bmotet|\bmass in\b|\bmissa\b|requiem|magnificat|kyrie|miserere|te deum|\bcantata\b|kantate|hallelujah chorus|messiah.*hallelujah|\bchorus|\bch(?:oe|œ)ur|spem in|o magnum|madrigal|\banthem\b',
            r'piano|violin|guitar',
        ),
        (
            'orchestra',
            r'symphon|sinfoni[aek]|overture|ouvert[uü]re|orchestral|concerto grosso|brandenburg|\bballet\b|the planets|pictures at an exhibition|bol[eé]ro|peer gynt|nutcracker|swan lake|sleeping beauty|rite of spring|sacre du printemps|firebird|water music|royal fireworks|blue danube|radetzky|finlandia|moldau|vltava|fanfare',
            r'piano|organ\b|orgel|guitar|concertante|vesp',
        ),
    )
]
SOLO = [
    (i, re.compile(yes, re.I), re.compile(no, re.I) if no else None)
    for i, yes, no in (
        ('organ', r'\borgan\b|\borgel|\borgue\b|toccata (?:and|&|und|et) fug', r'piano|guitar'),
        (
            'guitar',
            r'guitar|recuerdos de la alhambra|capricho [aá]rabe|l[aá]grima|aranjuez|cavatina',
            r'quartet|furtiva|con tu amor',
        ),
        ('cello', r'\bcello\b|violoncell|the swan\b|le cygne', r'piano sonata|quartet|quintet|\btrio\b'),
        (
            'violin',
            r'\bviolin\b|\bviolon\b|\bvioline\b|zigeunerweisen|four seasons|quattro stagioni|lark ascending',
            r'piano|quartet|quintet|\btrio\b',
        ),
        ('flute', r'\bflute\b|\bfl[öo]te\b|\bsyrinx\b', r'magic|zauber|quartet|piano'),
        ('trumpet', r'\btrumpet\b|\btrompete\b', r'piano'),
        ('clarinet', r'\bclarinet\b|\bklarinette\b', r'piano'),
        (
            'piano',
            r'\bpiano\b(?! (?:trio|quartet|quintet))|klavier|nocturne|[eé]tude|impromptu|polonaise|mazurka|gymnop[eé]d|gnossienn|goldberg|well.tempered|kinderszenen|tr[äa]umerei|arabesque|consolation|liebestr|without words|ohne worte|clair de lune|f[üu]r elise|sonatin|bagatelle|moments? music|r[eê]verie|two.part invention|barcarolle|ann[eé]es de p|estampes|children.s corner|lyric pieces',
            r'orchest|symphon|violin|cello|quartet|quintet|\btrio\b|\bact\b|flute|guitar|chorus',
        ),
    )
]
# and by who plays it, where the title does not say: an orchestra with a choir is an orchestra
BY_NAME = [
    ('quartet', re.compile(r'\bquartet|\bquatuor|\bquartett', re.I)),
    ('orchestra', re.compile(r'orchest|orkest|philharmon|filharmon|symphon|staatskapelle|academy of st', re.I)),
    (
        'choir',
        re.compile(
            r'\bchoir|\bchorale?\b|\bchor\b|\bch(?:oe|œ)ur|\bsingers\b|\bcantorum|\bvoices\b|the sixteen|\bcoro\b', re.I
        ),
    ),
]
HALL_GENRES = set('classical baroque romantic impression modernism renaiss medpoly minimal opera'.split())
INSTRUMENTS = 'piano guitar saxophone trumpet violin cello flute clarinet harmonica accordion organ harp trombone sitar oud kora banjo ukulele pipes quartet orchestra choir'.split()


KINDS = 'women girls ones onehit duets eurovision winners film tv oscars grammy bond novelty banned diss answer after feminist cup acappella medley'.split()


def one_hit(AB, now):
    """The songs that are the only hit of whoever sings them: one alone was high on a chart on record, and of the others none is half as well known.
    Not of the last years, since there the second may still come."""
    out = set()
    for A in AB.values():
        for a, r in A.items():
            L = [t for t in r.get('s', ()) if t[3] and t[3][0] == a]
            if not L or not r.get('on') or max(o[1] for o in r['on']) != 1 or min(o[2] for o in r['on']) > 20:
                continue
            P = [t[10] if len(t) > 10 else 0 for t in L[:2]] + [0]
            if P[0] >= 52 and P[1] <= min(54, P[0] - 20) and L[0][4] and L[0][4] <= now - 6:
                out.add(L[0][0])
    return out


def played_on(title, who, hall, opera, sung):
    """What a song is played on, or ''. who: [(name, what he is known for playing)] of everybody on the record but the composer. sung: whether
    the language of its words is known, as of 'O sole mio with an orchestra."""
    known = next((p for _, p in who if p and p != 'voice'), '')
    if not hall:
        return next((p for _, p in who[:2] if p and p != 'voice'), '')
    by = lambda L: next((i for i, yes, no in L if yes.search(title) and not (no and no.search(title))), '')
    if opera or (sung or any(p == 'voice' for _, p in who)) and by(PIECE) != 'choir':
        stage = re.search(r'overture|ouvert[uü]re|prelude|intermezzo|polonaise|polovtsian|valkyr', title, re.I)
        return 'orchestra' if stage and not sung else ''
    names = '' if 'pour la fin' in title else ' / '.join(n for n, _ in who)
    return by(PIECE) or known or by(SOLO) or next((i for i, rx in BY_NAME if rx.search(names)), '')


def fold(s):
    """The same folding as fold() in src/shared/model.js: letters and digits only, no accents, lower case, simplified Chinese."""
    s = (
        ''.join(c for c in unicodedata.normalize('NFKD', (s or '').translate(HAN)) if unicodedata.category(c)[0] != 'M')
        .lower()
        .translate(_F)
    )
    return ' '.join(''.join(c if unicodedata.category(c)[0] in 'LN' else ' ' for c in s).split())


TAIL = re.compile(
    r'\b(live|remix\w*|mix|version|versi[oó]n|vers[aã]o|versione|edit|remaster\w*|feat|ft|with|from|mono|stereo|vivo|directo'
    r'|acoustic|ac[uú]stic[oa]|unplugged|instrumental|demo|dub|take \d+|rehearsal|session|sessions|recording|bonus|explicit'
    r'|album|single|intro|outro|interlude|reprise)(?![^\W_])',
    re.I,
)


def forms(t):
    """The ways a title may be written down, folded. The same as forms() in src/shared/model.js."""
    cut = re.sub(r'\s*[(\[（【][^)\]）】]*[)\]）】]', ' ', t)
    cut = re.sub(r'\s[-–—]\s.*$', '', cut)
    cut = re.sub(r'\s(feat|ft|featuring)\b.*$', '', cut, flags=re.I)
    inner = [
        x
        for x in re.findall(r'[(\[（【]([^)\]）】]+)[)\]）】]', t)
        if not TAIL.search(x) and not re.fullmatch(r'[\d\s]*', x)
    ]  # a year is no name
    parts = [x for x in re.split(r'\s*[~〜～]\s*|\s+/\s+', cut) if len(x) > 3]
    return list(dict.fromkeys(x for x in map(fold, [t, cut, *inner, *(parts if len(parts) > 1 else [])]) if x))


class Named:
    """What a title is about, by the word it has for it in the language of the singer's country (tools/library/subjects.txt)."""

    ENDING = re.compile('(?:가|는|를|을|이|은|에|의|와|과|도|로|처럼|에서|속에|속에서|속으로)$')
    ELSE = re.compile('上海|北海道|东海|南海|珠海|青海')  # the sea is in these names, and the songs are not about it

    def __init__(self):
        lands, self.asked = {}, []
        self.W = collections.defaultdict(
            lambda: ({}, {}, {})
        )  # country -> words, words in Korean, and what stands without spaces around it
        for l in open('tools/library/subjects.txt', encoding='utf-8'):
            l = l.rstrip('\n')
            if l[:1] == '@':
                c, *lands[l[1:].split()[0]] = l[1:].split()
            elif l[:1] == ' ':
                for x in l.split('|'):
                    c, *words = x.split()
                    for w in {fold(w.replace('_', ' ')) for w in words} - {''}:
                        kind = (
                            2 if ' ' in w or '\u3040' <= w[0] <= '\u9fff' else 1 if '\uac00' <= w[0] <= '\ud7af' else 0
                        )
                        for cc in lands[c]:
                            self.W[cc][kind].setdefault(w, []).append((self.asked[-1][0], c))
            elif l and l[0] != '#':
                self.asked.append(l.split(' | ', 1))

    def of(self, title, cc):
        """{subject: the language its word is in}"""
        if cc not in self.W:
            return {}
        one, korean, bare = self.W[cc]
        out = {}
        for f in forms(title):
            T = f.split()
            for x in T:
                for k in one.get(x, ()):
                    out.setdefault(*k)
                for n in range(1, len(x)) if korean else ():
                    if x[:n] in korean and self.ENDING.match(x[n:]):
                        for k in korean[x[:n]]:
                            out.setdefault(*k)
                for k in korean.get(x, ()):
                    out.setdefault(*k)
            if bare:
                g = f' {self.ELSE.sub("", f)} '
                for w, S in bare.items():
                    if (f' {w} ' if w.isascii() or ' ' in w else w) in g:
                        for k in S:
                            out.setdefault(*k)
        return out


def bucket(i):
    h = 0
    for c in i:
        h = (h * 31 + ord(c)) & 0xFFFFFFFF
    h %= 2048
    d = '0123456789abcdefghijklmnopqrstuvwxyz'
    return d[h // 1296] + d[h // 36 % 36] + d[h % 36]


def build(out_dir):
    global NOW
    pairs = jl('han.json')['pairs']
    HAN.update({ord(a): b for a, b in zip(pairs[::2], pairs[1::2])})
    songs = {r['id']: r for r in rows('data/songs/*.json')}
    # a new year opens when the library holds a few hundred of its songs, not on the first of January
    heard = collections.Counter((s.get('released') or {}).get('year') for s in songs.values())
    NOW = max(y for y, n in heard.items() if y and n >= 300)
    arts = {r['id']: r for r in rows('data/artists/*.json')}
    media = {r['song']: r for r in rows('data/media/*.json')}
    wiki = {
        r['song']: r for r in rows('data/wiki/*.json')
    }  # facts out of Wikipedia's articles on songs (tools/library/48_wikipedia.py)
    NOT_XMAS = set(json.load(open('data/not_holiday.json', encoding='utf-8'))['songs'])
    ev = {r['id']: r for r in rows('data/evidence/*.json')}
    genres = jl('genres.json')
    G = {g['id']: g for g in genres}
    countries = jl('countries.json')
    CS = {c['id'] for c in countries}
    cities = jl('cities.json')
    # ---- a name most visitors can read comes first, the artist's own spelling second ----
    latin = lambda t: not any(ord(c) > 0x24F and unicodedata.category(c)[0] == 'L' for c in t or '')
    for a in arts.values():
        if a.get('alias') and not latin(a['name']) and latin(a['alias']):
            a['name'], a['alias'] = a['alias'], a['name']
    # ---- one compact record per song ----
    sid = lambda i: i[2:]
    has = lambda m: (
        bool(m.get('sp')) + 2 * bool(m.get('ap')) + 4 * bool(m.get('yt')) + 8 * bool(m.get('ia'))
    )  # who has it: 1 Spotify, 2 Apple Music, 4 YouTube, 8 the Internet Archive
    T = {}
    gl = collections.defaultdict(list)
    in_gen = collections.defaultdict(list)
    for r in rows('data/links/g/*.json'):
        g = r['scope'].split(':')[1]
        gl[g].append(r)
        if r['role'] in ('intro', 'peak', 'reference'):
            in_gen[r['song']].append(g)
    # ---- what people put into lists they name after a genre (tools/library/51_genre_lists.py): how many of them hold a song. One that stands
    #      in every tenth list is of the genre, whatever a shop files it under ----
    filed, readers = collections.defaultdict(dict), {}
    for r in rows('data/genre_lists/*.json'):
        if 'genre' in r:
            readers[r['genre']] = r['makers']
        elif r['song'] in songs:
            filed[r['of']][r['song']] = r['in']
    meant = collections.defaultdict(list)
    for g, H in filed.items():
        for k, n in H.items():
            if n >= 3 and n >= 0.1 * readers[g]:
                meant[k].append((n / readers[g], g))
    meant = {k: [g for _, g in sorted(L, reverse=True)] for k, L in meant.items()}
    # ---- how a song feels (tools/library/44_feel.py): what was measured in the recording, or else what is usual for the artist and the style ----
    his, usual = collections.defaultdict(list), collections.defaultdict(list)
    style = lambda k: (media.get(k, {}).get('g') or [media.get(k, {}).get('b')])[0]
    for k, m in media.items():
        if m.get('energy') and k in songs:
            usual[style(k)].append(m['energy'])
            for c in songs[k]['credits'][:1]:
                his[c['artist']].append(m['energy'])
    usual = {g: sum(L) / len(L) for g, L in usual.items() if len(L) > 14}
    # In the concert hall the composer wrote down how a piece goes. The two numbers are what was measured in 200 recordings whose titles have
    # such a word: 1.4 to 1.6 for nocturnes and andantes, 4.6 to 4.8 for marches and allegros.
    slow = re.compile(
        r'\b(?:largo|larghetto|lento|lent|adagio|adagietto|grave|andante|andantino|nocturnes?|notturno|berceuse|lullaby|wiegenlied|pavane|'
        r'r[eê]verie|sarabande|langsam|ruhig|tranquillo|lacrimosa|lacrymosa|cantabile|sostenuto|calme)\b',
        re.I,
    )
    quick = re.compile(
        r'\b(?:allegro|allegretto|vivace|vivo|vivacissimo|presto|prestissimo|scherzo|marche?|marcia|marsch|con brio|con fuoco|agitato|furioso|'
        r'galopp?|polka|tarantella|saltarello|dies irae|schnell|lebhaft|rasch|vif|anim[eé]|csárdás|hopak|trepak|can-?can|precipitato|feroce)\b',
        re.I,
    )

    def written(title):
        """The word that says how it goes, in the part after the last colon if there is one: "String Quartet No. 8: II. Allegro molto"."""
        for x in (title.rsplit(': ', 1)[-1], title):
            a, b = slow.search(x), quick.search(x)
            if a or b:
                return 1.5 if a and (not b or a.start() < b.start()) else 4.7
        return 0

    def feel(k):
        """22067118: A minor, energy 6.7, 118 beats a minute; 100000 more: hardly a voice; without beats an estimate (src/shared/flow.js)."""
        m = media.get(k, {})
        if m.get('energy'):
            return (
                round(m['energy'] * 10) * 1000
                + m.get('bpm', 0)
                + 100000 * bool(m.get('wordless'))
                + 1000000 * (m.get('key', -1) + 1)
            )
        if m.get('b') == 'classical' and (w := written(songs[k]['title'])):
            return round(10 * w) * 1000
        L = [x for c in songs[k]['credits'][:1] for x in his[c['artist']]]
        g = usual.get(style(k))
        if len(L) < 2 and g is None:
            return 0
        return round(10 * (sum(L) + 2 * (g or sum(L) / len(L))) / (len(L) + 2)) * 1000

    cc_of = {}

    def tongue(k):
        """Of a singer from a country where English is not the first language: 1 when the song is in another one, 2 when it is in English."""
        l = media.get(k, {}).get('lang')
        return (2 if l == 'en' else 1) if l and cc_of[k] and cc_of[k] not in ENGLISH else 0

    def hers(k):
        """Whether it is by a woman: the first who is named, or in the concert hall whoever sings."""
        A = [arts[c['artist']] for c in songs[k]['credits'] if c['artist'] in arts]
        hall = songs[k].get('work') or media.get(k, {}).get('b') == 'classical'
        return bool(A and (A[0].get('woman') or hall and any(a.get('woman') and a.get('plays') == 'voice' for a in A)))

    def duet(k):
        """Whether a woman and a man sing it together: two names of equal rank, neither of them somebody's guest, a player or a producer."""
        C, m = songs[k]['credits'], media.get(k, {})
        if len(C) != 2 or any(c['role'] != 'main' or c['artist'] not in arts for c in C):
            return False
        a, b = (arts[c['artist']] for c in C)
        if not all(x.get('person') and x.get('mb') and x.get('plays', 'voice') == 'voice' for x in (a, b)):
            return False
        loud = {G[g]['family'] for g in m.get('g', ())[:1] if g in G} & {'dance', 'electronica', 'hiphop'}
        return (
            bool(a.get('woman')) != bool(b.get('woman'))
            and not loud
            and m.get('b') not in ('electronic', 'dance', 'hiphop', 'classical')
            and not m.get('wordless')
            and {a['name'], b['name']} != {'John Lennon', 'Yoko Ono'}
        )

    for k, s in songs.items():
        A = [arts[c['artist']] for c in s['credits'] if c['artist'] in arts]
        m = media.get(k, {})
        # a work for the concert hall or the stage belongs to the year it was written, not to that of the recording
        y = s.get('written') if s.get('work') else (s.get('released') or {}).get('year')
        y = y or 0
        g = []
        for x in (
            ([s['genre']] if isinstance(s.get('genre'), str) else s.get('genre') or [])
            + in_gen.get(k, [])
            + [x for x in meant.get(k, []) if x in m.get('g', [])]
            + meant.get(k, [])
            + m.get('g', [])
        ):
            if x in G and x not in g:
                g.append(x)
        cc = next((a['country'] for a in A if a.get('country') in CS), '')
        cc_of[k] = cc
        sung = XMAS.search(s['title']) or (SANTA.search(s['title']) and cc not in SAINTS)
        if (m.get('b') == 'holiday' or sung) and k not in NOT_XMAS:
            g = g[:2] + ['~holiday']  # a Christmas song whatever its style: no playlist wants it unasked
        elif not g and m.get('b'):
            g = ['~' + m['b']]  # no genre of the tree is known: one plain word instead
        t = [
            sid(k),
            s['title'],
            ', '.join(c.get('as') or arts[c['artist']]['name'] for c in s['credits'] if c['artist'] in arts)
            or s.get('credit_text')
            or '',
            [a['id'][2:] for a in A],
            y,
            g[:3],
            m.get('art', ''),
            m.get('prev', ''),
            m.get('dz', 0),
            m.get('yt', ''),
            m.get('pop', 0),
            cc,
            has(m),
            feel(k),
            tongue(k) + 4 * hers(k),
        ]
        while t and not t[-1]:
            t.pop()
        T[k] = t
    pop = lambda k: media.get(k, {}).get('pop', 0)
    # ---- what people put into lists of their own country's music (tools/library/50_lists.py), from 0 to 100: how well known a song is at
    #      home, where the worldwide count hardly knows it. A hundred is what the tenth of a country's songs reaches ----
    kept, read = {}, {}
    for r in rows('data/lists/*.json'):
        if 'country' in r:
            c = r['country']
            read[c] = r['makers']
        elif cc_of.get(r['song']) == c:
            kept[r['song']] = r['in']
    tenth = {c: max(8, *sorted((n for k, n in kept.items() if cc_of[k] == c), reverse=True)[9:10], 0) for c in read}
    loved = lambda k: min(100, 100 * math.log1p(kept[k]) / math.log1p(tenth[cc_of[k]])) if k in kept else 0
    home = lambda k: max(pop(k) * 0.92 + 2, loved(k) * 0.96)
    # ---- places: made there, and on the charts there ----
    H = collections.defaultdict(dict)
    FR = collections.defaultdict(dict)
    where = collections.defaultdict(list)
    srcs = collections.defaultdict(dict)
    for r in rows('data/links/c/*/*.json'):
        k = r['song']
        if k not in songs:
            continue
        _, c, p = r['scope'].split(':')
        dec = p.endswith('s')
        y = 0 if dec else int(p)
        d = int(p[:4]) // 10 * 10
        rank = r.get('rank') or 0
        own = r['role'] == 'home' or (r['role'] == 'charted' and cc_of[k] == c)
        if own:
            sc = 0.62 * max(pop(k), loved(k)) + (38 * max(0.12, 1 - (rank - 1) / 45) if rank and not dec else 20)
            ry = T[k][4] if len(T[k]) > 4 else 0
            yy = y or (ry if ry // 10 * 10 == d else 0)
            o = H[(c, d)].get((k, yy))
            if o is None or sc > o:
                H[(c, d)][(k, yy)] = sc
        if not dec and rank:
            o = FR[(c, d)].get((k, y))
            if o is None or rank < o[0]:
                FR[(c, d)][(k, y)] = (rank, r.get('weeks') or 0, r.get('peak') or r.get('chart_pos') or 0)
            where[k].append((c, y, rank, r.get('peak') or r.get('chart_pos') or 0, r.get('weeks') or 0))
        elif dec and not own:
            where[k].append((c, d, 0, 0, 0))
        for e in r.get('evidence') or []:
            u = ev.get(e, {}).get('url')
            if u:
                srcs[k].setdefault(u, None)
    for k, t in T.items():
        y = t[4] if len(t) > 4 else 0
        c = cc_of[k]
        if y and c and y >= Y0:
            d = y // 10 * 10
            o = H[(c, d)].get((k, y))
            H[(c, d)][(k, y)] = max(o or 0, home(k))
    # ---- a song whose year nobody wrote down stands in the decades its artist was recording in, as one without a year. A page takes it
    #      where few songs with a year are at hand, and says so ----
    dated = collections.defaultdict(list)
    for k, t in T.items():
        if len(t) > 4 and t[4] and songs[k]['credits']:
            dated[songs[k]['credits'][0]['artist']].append(t[4])

    def recording(a):
        """From when to when an artist was recording: the bulk of the years we have, else the years in which most people or bands do; or
        nothing, if neither his years nor his age are known. Half of all singers here made half of their songs between 26 and 37, nine
        in ten between 21 and 49; a band most of them within eleven years."""
        r, Y = arts.get(a, {}), sorted(dated.get(a, ()))
        b, one = r.get('born') or 0, bool(r.get('person'))
        n = len(Y) // 6
        if len(Y) > 2:
            lo, hi = Y[n], Y[-1 - n]
        elif Y:
            lo, hi = Y[0] - 4, Y[-1] + 4
        elif b:
            lo, hi = (b + 21, b + 45) if one else (b, b + 12)
        else:
            return None
        if b and one and 0 < len(Y) < 8:  # a few years may all be those of later pressings
            lo, hi = min(lo, b + 24), max(hi, b + 38)
        lo, hi = max(lo, b + 15 * one), min(hi, r.get('ended') or NOW, NOW)
        return (lo, hi) if Y0 <= hi and lo <= hi else None

    maybe = collections.Counter()  # how many of them may be from a year
    for k, t in T.items():
        c = cc_of[k]
        if not c or (len(t) > 4 and t[4]) or songs[k].get('work') or not songs[k]['credits']:
            continue
        w = recording(songs[k]['credits'][0]['artist'])
        if w:
            lo, hi = max(Y0, w[0]), w[1]
            for d in range(lo // 10 * 10, hi + 1, 10):
                H[(c, d)].setdefault((k, 0), (home(k), max(lo, d), min(hi, d + 9)))
            for y in range(lo, hi + 1):
                maybe[(c, y)] += 1 / (hi - lo + 1)
    files = {}
    n_year = collections.Counter()
    per = collections.Counter()
    for key in sorted(set(H) | set(FR)):
        c, d = key
        ix = {}
        S = []

        def at(k):
            if k not in ix:
                ix[k] = len(S)
                # on its own country's pages a song is as well known as it is at home
                S.append(
                    [*T[k][:10], max(T[k][10], round(loved(k) * 0.9)), *T[k][11:]]
                    if k in kept and cc_of[k] == c
                    else T[k]
                )
            return ix[k]

        byy = collections.defaultdict(list)
        span = {}
        for (k, y), sc in H.get(key, {}).items():
            if isinstance(sc, tuple):
                sc, *span[k] = sc
            byy[y].append((sc, k))
        h = []
        for y, L in sorted(byy.items()):
            L.sort(key=lambda x: (-x[0], x[1]))
            again = collections.Counter()
            M = []  # each further song by one artist in one year steps down, so a year is not one album
            for sc, k in L:
                a = (T[k][3] or [T[k][2]])[0]
                M.append((sc - min(48, 9 * again[a] + 2.5 * again[a] ** 2), k))
                again[a] += 1
            M.sort(key=lambda x: (-x[0], x[1]))
            for sc, k in M[: 70 if y else 60]:
                h.append([at(k), y, max(1, round(sc)), *(span.get(k, ()) if not y else ())])
            if y:
                n_year[(c, y)] += len(L)
        fy = collections.defaultdict(list)
        for (k, y), v in FR.get(key, {}).items():
            fy[y].append((v, k))
        f = []
        for y, L in sorted(fy.items()):
            L.sort(key=lambda x: (x[0][0], x[1]))
            for v, k in L[:60]:
                f.append([at(k), y, *v][: 5 if v[2] else 4 if v[1] else 3])
            n_year[(c, y)] += min(20, len(L)) // 2
        # which of the songs made there come from which town, for someone who lived near it
        town = collections.defaultdict(list)
        for k, i in ix.items():
            a = arts.get(songs[k]['credits'][0]['artist'], {}) if songs[k]['credits'] else {}
            if a.get('city') and a.get('country') == c:
                town[a['city']].append(i)
        files[f'c/{c}/{d}.json'] = {'s': S, 'h': h, 'f': f, **({'t': dict(sorted(town.items()))} if town else {})}
    # ---- what a group of neighbours was hearing, and what the whole world was ----
    grp = {c: g for g, (_, L) in NEAR.items() for c in L.split()}
    NB = collections.defaultdict(lambda: collections.defaultdict(dict))
    MB = collections.defaultdict(lambda: collections.defaultdict(list))
    for (c, d), L in FR.items():
        g = grp.get(c)
        for (k, y), v in L.items():
            w = max(0.25, 1 - (v[0] - 1) / 40)
            for q in (g, 'world'):
                if q:
                    NB[q][y].setdefault(k, {})[c] = w
    for k, t in T.items():
        y = t[4] if len(t) > 4 else 0
        g = grp.get(cc_of[k])
        if g and y >= Y0 and pop(k) >= 26:
            MB[g][y].append(k)
    for g in list(NEAR) + ['world']:
        dec = collections.defaultdict(lambda: {'s': [], 'f': [], 'h': [], 'ix': {}})

        def at(D, k):
            if k not in D['ix']:
                D['ix'][k] = len(D['s'])
                D['s'].append(T[k])
            return D['ix'][k]

        for y in sorted(set(NB[g]) | set(MB[g])):
            D = dec[y // 10 * 10]
            L = []
            for k, W in NB[g][y].items():
                spread = len({WIDE.get(grp.get(c), grp.get(c)) for c in W})
                if g == 'world' and (spread < 3 or len(W) < 4):
                    continue
                L.append(
                    (
                        sum(W.values()) + (spread if g == 'world' else 0) + pop(k) / 90,
                        len(W),
                        max(W, key=lambda c: (c != cc_of[k], W[c])),
                        k,
                    )
                )
            L.sort(key=lambda x: (-x[0], x[3]))
            for i, (sc, n, c, k) in enumerate(L[: 46 if g != 'world' else 40]):
                D['f'].append([at(D, k), y, i + 1, n, c])
            again = collections.Counter()
            m = 0
            for k in sorted(MB[g][y], key=lambda k: (-pop(k), k)):
                a = (T[k][3] or [T[k][2]])[0]
                if again[a] < 3 and m < 40:
                    again[a] += 1
                    m += 1
                    D['h'].append([at(D, k), y, pop(k)])
        for d, D in dec.items():
            files[f'r/{g}/{d}.json'] = {x: D[x] for x in ('s', 'h', 'f')}
    for k, c in cc_of.items():
        per[c] += 1
    seenc = collections.defaultdict(set)
    for k, L in where.items():
        for x in L:
            seenc[x[0]].add(k)
    for k, c in cc_of.items():
        if c:
            seenc[c].add(k)
    LV = [1, 2, 4, 7, 11, 17, 28, 45, 80]

    def years(c):
        o = ''
        for y in range(Y0, NOW + 1):
            n = n_year[(c, y)] + 0.3 * (n_year[(c, y - 1)] + n_year[(c, y + 1)]) + maybe[(c, y)]
            o += str(sum(n >= v for v in LV))
        return o.rstrip('0')

    # ---- the pictures on the globe, one small file a year: the places with most to hear, at most four of a region, each with the first of
    #      its songs that has a picture. Without it the page would read a decade of 26 countries to show 26 pictures ----
    def leads(c, y, want):
        """The songs `made` in src/shared/model.js would put first."""
        D = files.get(f'c/{c}/{y // 10 * 10}.json')
        if not D:
            return []
        L = sorted((x for x in D['h'] if x[1] == y), key=lambda x: -x[2])
        if len(L) < want:
            near = [
                (x[0], x[1], x[2] - (18 * abs(x[1] - y) if x[1] else 25))
                for x in D['h']
                if x[1] != y and (abs(x[1] - y) <= 2 if x[1] else len(x) < 5 or x[3] <= y <= x[4])
            ]
            L += sorted(near, key=lambda x: -x[2])[: want - len(L)]
        return [D['s'][x[0]] for x in L[:want]]

    def pictured(L):
        return next((t for t in L if len(t) > 6 and t[6]), None)

    much = {c['id']: years(c['id']) for c in countries}
    for y in range(Y0, NOW + 1):
        of = lambda c: int(much[c][y - Y0]) if y - Y0 < len(much[c]) else 0
        region, L = collections.Counter(), []
        for c in sorted(countries, key=lambda c: -of(c['id'])):
            if of(c['id']) <= 2 or len(L) == 26:
                break
            if region[c['region']] < 4:
                region[c['region']] += 1
                A = leads(c['id'], y, 6)
                if A:
                    L.append([c['id'], pictured(A) or A[0]])
        files[f'y/{y}.json'] = L

    # ---- genres ----
    top = collections.defaultdict(list)
    for k, t in T.items():
        for g in t[5] if len(t) > 5 else []:
            if g[0] != '~':
                top[g].append(k)
    par = collections.defaultdict(list)
    for r in jl('parentage.json'):
        par[r['to']].append((r['kind'] != 'principal', r['from']))
    pres = collections.defaultdict(list)
    for r in rows('data/presence.json'):
        if (
            len(r['place']) == 2
            and r['place'] in CS
            and r.get('made') == 'yes'
            or (len(r['place']) == 2 and r['place'] == G.get(r['genre'], {}).get('origin', {}).get('country'))
        ):
            pres[r['genre']].append((-(r.get('strength') or 0.5), r['place']))

    def deeper(L, have):
        """More songs of a genre, for a playlist that wants what is less played: the best known of every decade, and of the countries
        besides the two largest, with at most two by one artist."""
        dec, by, far, out = collections.Counter(), collections.Counter(), 0, []
        for k in L:
            y = T[k][4] if len(T[k]) > 4 else 0
            a = songs[k]['credits'][0]['artist'] if songs[k]['credits'] else ''
            if k in have or not y or by[a] >= 2:
                continue
            abroad = cc_of[k] not in ('US', 'GB', '')
            if dec[y // 10] < 40 or (abroad and far < 120):
                out.append(k)
                dec[y // 10] += 1
                by[a] += 1
                far += abroad
        return out

    def agreed(g):
        """From 0 to 100, how much those who love a genre agree on each of its songs. A hundred is what the tenth of its songs reaches."""
        H = filed.get(g, {})
        if readers.get(g, 0) < 8:
            return {}
        most = max(4, *sorted(H.values(), reverse=True)[9:10], 0)
        return {k: min(100, round(100 * math.log1p(n) / math.log1p(most))) for k, n in H.items()}

    crow = []
    stories = jl('stories.json')
    for g in genres:
        i = g['id']
        key = []
        seen = set()
        for role in ('peak', 'reference', 'intro'):
            for r in gl.get(i, []):
                if r['role'] == role and r['song'] in T and r['song'] not in seen:
                    seen.add(r['song'])
                    key.append(r['song'])
        key.sort(key=lambda k: T[k][4] if len(T[k]) > 4 and T[k][4] else 9999)
        fit = agreed(i)
        whole = sorted(top.get(i, []), key=lambda k: (-(0.4 * pop(k) + 0.6 * fit.get(k, 0) if fit else pop(k)), k))
        tp = whole[:120]
        ks = list(dict.fromkeys(key[:80] + tp))
        if len(whole) > len(tp):
            files[f'more/{i}.json'] = {'s': [T[k] for k in deeper(whole, set(ks))]}
        D = g.get('definition') or {}
        pl = collections.Counter(cc_of[k] for k in top.get(i, []) if cc_of[k])
        ys = {}
        for k in tp:
            if len(T[k]) > 4 and T[k][4]:
                ys.setdefault(cc_of[k], T[k][4])
        refs = {}
        for r in gl.get(i, []):
            for e in r.get('evidence') or []:
                u = ev.get(e, {})
                if u.get('url'):
                    refs.setdefault(
                        u['url'].split('?')[0], u.get('title') or re.sub(r'^www\.', '', u['url'].split('/')[2])
                    )
        rec = {
            's': [T[k] for k in ks],
            'key': [sid(k) for k in key[:80]],
            'top': [sid(k) for k in tp],
            'lists': readers[i] if fit else 0,
            'fit': [fit.get(k, 0) for k in ks] if fit else [],
            'sound': D.get('sound', ''),
            'markers': D.get('markers') or [],
            'note': g.get('note', ''),
            'places': [[c, n, ys.get(c, 0)] for c, n in pl.most_common(12)]
            or [[p, 0, 0] for _, p in sorted(set(pres.get(i, [])))[:8]],
            'refs': [[t, u] for u, t in list(refs.items())[:6]],
            'hook': stories.get(i, {}).get('hook', ''),
            'story': [stories[i].get(b, '') for b in ('before', 'who', 'why', 'after')] if i in stories else None,
            'src': stories.get(i, {}).get('src', []),
        }
        # a list shows only the place; how sure it is, and what lies behind it, is on the genre's own page
        told = g['origin'].get('text', '')
        town_ = re.sub(r'\s*\([^()]*\)', '', told).split(';')[0].strip()
        if len(town_) > 34:
            town_ = town_.split(',')[0]
        if town_ != told:
            rec['at'] = told
        files[f'g/{i}.json'] = {a: b for a, b in rec.items() if b}
        al = [
            x if isinstance(x, str) else x.get('name', '')
            for x in (g.get('aliases') or []) + (g.get('subgenres') or [])
        ]
        o = g['origin']
        best = max([pop(k) for k in tp[:12]] or [0])
        crow.append(
            [
                i,
                g['name'],
                g['family'],
                g['began'],
                g.get('ended'),
                o.get('lat'),
                o.get('lon'),
                town_,
                o.get('country', ''),
                [p for _, p in sorted(par.get(i, []))],
                len(set(top.get(i, [])) | set(key)),
                g['tier'],
                round(best * 0.6 + 8 * (g.get('judgements') or {}).get('fame', 1)),
                '',
                '|'.join(al),
            ]
        )
    # ---- who wrote and who produced the songs: a page for everybody with two or more ----
    makers = collections.defaultdict(lambda: {'name': collections.Counter(), 'did': {}})
    for k, w in wiki.items():
        if k in T:
            for bit, L in ((1, w.get('by', ())), (2, w.get('made', ()))):
                for n in L:
                    m = makers[fold(n).replace(' ', '-')]
                    m['name'][n] += 1
                    m['did'][k] = m['did'].get(k, 0) | bit
    makers.pop('', None)
    BB = collections.defaultdict(dict)
    many = []
    for slug, m in makers.items():
        L = sorted(m['did'], key=lambda k: (-pop(k), k))
        if len(L) < 2:
            continue
        name, sung = (
            m['name'].most_common(1)[0][0],
            collections.Counter(c['artist'] for k in L for c in songs[k]['credits']),
        )
        BB[bucket(slug)][slug] = {
            'n': name,
            's': [T[k] for k in L[:200]],
            'r': ''.join(
                str(m['did'][k]) for k in L[:200]
            ),  # what they did for each: 1 wrote it, 2 produced it, 3 both
            'w': sum(1 for k in L if m['did'][k] & 1),
            'p': sum(1 for k in L if m['did'][k] & 2),
            **{'a': a[2:] for a in sung if a in arts and fold(arts[a]['name']).replace(' ', '-') == slug},
        }
        # those who worked for many others, for the page of the library
        if len(sung) > 5 and sung.most_common(1)[0][1] < 0.45 * len(L):
            many.append((sum(pop(k) for k in L), slug, name, len(L)))
    for b, v in BB.items():
        files[f'b/{b}.json'] = v
    made_by = lambda L: [[n, len(makers[fold(n).replace(' ', '-')]['did'])] for n in L]
    # ---- what every country keeps of its own, and the first of each ----
    fav, firsts = collections.defaultdict(list), []
    for k in kept:
        fav[cc_of[k]].append(k)
    for c, L in fav.items():
        L.sort(key=lambda k: (-kept[k], -pop(k), k))
        firsts.append([c, read[c], kept[L[0]], T[L[0]]])
        if len(L) >= 8:
            files[f'o/{c}.json'] = {'n': read[c], 's': [T[k] for k in L[:100]], 'in': [kept[k] for k in L[:100]]}
    files['loved.json'] = sorted(firsts, key=lambda x: (-x[2] / max(x[1], 20), x[0]))

    # ---- "Guess the music" (src/shared/quiz.js): songs that play whole on this site and whose year has a witness, a chart of that time or an
    #      article on the song. The best known of every decade, and what every country loves of its own ----
    def certain(k):
        y = T[k][4] if len(T[k]) > 4 else 0
        return (
            1900 <= y
            and has(media.get(k, {})) & 12
            and '~holiday' not in T[k][5]
            and not songs[k].get('work')
            and media[k].get('b') != 'classical'
            and not re.search(
                r'\b(?:19|20)\d\d\b|fuck|shit|bitch|nigg|pussy|whore|slut|\b(?:sex|dick|cock)\b',
                songs[k]['title'],
                re.I,
            )
            and (
                any(x[2] and y - 1 <= x[1] <= y + 2 for x in where.get(k, []))
                or (k in wiki and songs[k]['released'].get('source') in ('musicbrainz', 'wikidata'))
            )
        )

    G_ = collections.defaultdict(list)
    for k in sorted((k for k in T if pop(k) >= 40), key=lambda k: (-pop(k), k)):
        d = T[k][4] // 10 if len(T[k]) > 4 else 0
        if len(G_[d]) < (190 if 195 <= d < 202 else 90 if d == 202 else 45) and certain(k):
            G_[d].append(k)
    files['guess.json'] = {
        'known': [T[k] for L in G_.values() for k in L],
        'world': [
            T[k] for c, L in sorted(fav.items()) if read[c] >= 10 for k in [k for k in L[:100] if certain(k)][:8]
        ],
    }
    # ---- songs and artists, in buckets ----
    B = collections.defaultdict(dict)
    AB = collections.defaultdict(dict)

    def short(u):
        t = u.split('?')[0]
        h = t.split('/')[2].replace('www.', '')
        return (
            ('Wikipedia, ' + __import__('urllib.parse').parse.unquote(t.rsplit('/', 1)[1]).replace('_', ' ')[:70])
            if 'wikipedia.org' in h
            else h
        )

    for k, t in T.items():
        m = media.get(k, {})
        r = {'t': t}
        best = {}
        for x in where.get(k, []):
            o = best.get(x[0])
            v = (x[3] or 99, x[2] or 99)
            if o is None or v < (o[3] or 99, o[2] or 99):
                best[x[0]] = x
        if best:
            r['in'] = [list(x) for x in sorted(best.values(), key=lambda x: (x[3] or 99, x[2] or 99))[:16]]
        for a in ('ap', 'sp', 'mb', 'ia', 'y2'):  # y2: another video, for when the first is gone
            if m.get(a):
                r[a] = m[a]
        if k in wiki:
            w = wiki[k]
            r['w'] = {
                a: w[b]
                for a, b in (
                    ('p', 'page'),
                    ('by', 'by'),
                    ('made', 'made'),
                    ('k', 'key'),
                    ('t', 'tempo'),
                    ('ab', 'about'),
                    ('at', 'places'),
                    ('kd', 'kind'),
                )
                if b in w
            }
            for a in ('by', 'made'):
                if a in r['w']:
                    r['w'][a] = made_by(r['w'][a])
        if songs[k].get('also') and m.get('b') != 'classical' and not songs[k].get('work'):
            r['aka'] = songs[k]['also'][
                0
            ]  # the title most people outside its country know: プラスティック・ラブ is Plastic Love
        if k in kept:
            r['kept'] = [kept[k], read[cc_of[k]]]
        if srcs.get(k):
            r['src'] = [[short(u), u.replace('?action=raw', '')] for u in list(srcs[k])[:3]]
        B[bucket(sid(k))][sid(k)] = r
    aks = collections.defaultdict(list)
    for k, s in songs.items():
        for c in s['credits']:
            if c['artist'] in arts:
                aks[c['artist']].append(k)
    ppl = {r['artist']: r for r in rows('data/people/*.json')}  # tools/library/52_artist_facts.py
    told = jl('artist_stories.json')  # who they were and why it mattered, written by hand out of the articles it names
    # whom people put into the same lists, tools/library/53_beside.py
    near = jl('beside.json') if os.path.exists(os.path.join(ROOT, 'data', 'beside.json')) else {}

    def time_and_place(a, L):
        """What an artist's page tells of a life beside the songs: `bo` and `di`, the day and the town of birth and death (or of a band's beginning
        and its end); `mem` and `ban`, who was in the band, and in which bands; `kin`; and `on`, the countries on whose charts the songs
        were: [country, how many songs, the best place, the first year, the last]."""
        r = ppl.get(a, {})
        who = lambda P: [[n, b[2:] if b in aks else '', y, z] for n, b, y, z in P]
        on = {}
        for k in L:
            for c, y, rank, peak, _ in where.get(k, ()):
                if rank or peak:
                    o = on.setdefault(c, [set(), 999, y, y])
                    o[0].add(k)
                    o[1] = min(o[1], peak or rank)
                    o[2], o[3] = min(o[2], y), max(o[3], y)
        return {
            'bo': [r.get('born', ''), r.get('in', '')] if 'born' in r or 'in' in r else None,
            'di': [r.get('died', ''), r.get('at', '')] if 'died' in r or 'at' in r else None,
            'mem': who(r.get('members', ())),
            'ban': who(r.get('bands', ())),
            'kin': [[w, b[2:], arts[b]['name'], g] for w, b, g in r.get('kin', ()) if b in aks],
            'on': [[c, len(o[0]), *o[1:]] for c, o in sorted(on.items(), key=lambda x: (-len(x[1][0]), x[1][1], x[0]))],
        }

    @functools.cache
    def tile(a):
        """An artist as a round picture with a name: [key, name, country, the picture of the best known song]. The sleeve of a song on which they
        are somebody's guest shows somebody else."""
        best = sorted(aks[a], key=lambda k: (T[k][3][:1] != [a[2:]], -pop(k), k))
        cc = arts[a].get('country')
        art = next((T[k][6] for k in best if len(T[k]) > 6 and T[k][6]), '')
        return [a[2:], arts[a]['name'], cc if cc in CS else '', art]

    for a, L in aks.items():
        A = arts[a]
        L.sort(key=lambda k: (-pop(k), k))
        N = [tile(b) for b in near.get(a, ()) if b in aks]
        r = {
            'name': A['name'],
            'alias': A.get('alias'),
            'cc': A.get('country') if A.get('country') in CS else None,
            'maybe': 1 if A.get('placed') else None,  # by who lists them, not by a catalogue
            'city': A.get('city'),
            'b': A.get('born'),
            'e': A.get('ended'),
            'person': A.get('person'),
            'ap': A.get('apple'),
            'sp': A.get('spotify'),
            'dz': A.get('deezer'),
            'yt': A.get('youtube'),
            's': [T[k] for k in L[:120]],
            **time_and_place(a, L),
            'st': [told[a]['t'], *told[a]['src']] if a in told else None,
            'be': N if len(N) > 2 else None,
        }
        AB[bucket(a[2:])][a[2:]] = {x: y for x, y in r.items() if y}

    # ---- those with a story, the oldest first: [key, name, country, born, ended, picture, how the story begins, 1 for one person, the name in
    #      its own script] ----
    def begins(t, most=172):
        """As many whole sentences as fit on a card, the first in any case."""
        P = re.findall(r'.+?[.!?](?= |$)', re.sub(r'\b(St|Dr|Mr|Mrs|No|[A-Z])\. ', '\\1.\u00a0', t))
        out = P[0]
        for x in P[1:]:
            if len(out) + len(x) > most:
                break
            out += x
        return out.replace('\u00a0', ' ')

    famous = []
    for a in told.keys() & aks.keys():
        A, art = arts[a], next((T[k][6] for k in aks[a] if len(T[k]) > 6 and T[k][6]), '')
        cc = A.get('country') if A.get('country') in CS else ''
        # beside the name that readers of English know stands the one in its own script
        own = '' if re.search(r'[A-Za-z]', A.get('alias') or 'x') else A['alias']
        famous.append(
            [a[2:], A['name'], cc, A.get('born') or 0, A.get('ended') or 0, art, begins(told[a]['t'])]
            + [int(bool(A.get('person'))), own]
        )
    files['people.json'] = sorted(famous, key=lambda r: (r[3] or 9999, r[1]))
    # a key that was published once stays good (tools/library/moved.py)
    if os.path.exists(os.path.join(ROOT, 'data', 'moved.json')):
        gone = jl('moved.json')
        for a, z in gone['songs'].items():
            if z in songs and a not in songs:
                B[bucket(sid(a))][sid(a)] = {'to': sid(z)}
        for a, z in gone['artists'].items():
            if z in aks and a not in aks:
                AB[bucket(a[2:])][a[2:]] = {'to': z[2:]}
    for b, v in B.items():
        files[f's/{b}.json'] = v
    for b, v in AB.items():
        files[f'a/{b}.json'] = v
    # ---- the whole library in columns, best known first ----
    order = sorted(T, key=lambda k: (-pop(k), k))
    made = collections.Counter(cc_of[k] for k in T)
    rk = {}
    [rk.setdefault(c['artist'], len(rk)) for k in order for c in songs[k]['credits'] if c['artist'] in arts]
    al = sorted(aks, key=lambda a: rk[a])
    ai = {a: i for i, a in enumerate(al)}
    ccs = [''] + sorted(CS)
    ci = {c: i for i, c in enumerate(ccs)}
    gs = sorted({g for t in T.values() for g in (t[5] if len(t) > 5 else [])})
    gi = {g: i for i, g in enumerate(gs)}
    one = lambda s: str(s or '').replace('\n', ' ')
    used = set(''.join(songs[k]['title'] for k in order)) | set(
        ''.join(a['name'] + (a.get('alias') or '') for a in arts.values())
    )
    han = ''.join(a + b for a, b in zip(pairs[::2], pairs[1::2]) if a in used or b in used)
    files['han.json'] = {'pairs': han}
    # ---- the best known songs filed under one plain word and no genre, and every Christmas song: a mood can ask for them ----
    by_word = collections.defaultdict(list)
    for k in order:
        for g in T[k][5] if len(T[k]) > 5 else ():
            if g[0] == '~' and (len(by_word[g]) < 1200 or g == '~holiday'):
                by_word[g].append(T[k])
    for g, L in by_word.items():
        files[f'w/{g[1:]}.json'] = {'s': L}
    # the first file holds the songs people know and those who made them; the rest follows in others
    HEAD, PART = 50000, 100000
    parts = [order[:HEAD], *(order[i : i + PART] for i in range(HEAD, len(order), PART))]
    # the plain word each song is filed under, one letter a song: the word's place in `words`, counted from "A"; "@" is none
    in_word = collections.Counter(media[k]['b'] for k in order if media.get(k, {}).get('b'))
    words = [w for w, _ in in_word.most_common()]
    letter = {w: chr(65 + i) for i, w in enumerate(words)}
    cols = lambda O: {
        'id': ' '.join(sid(k) for k in O),
        'title': '\n'.join(one(songs[k]['title']) for k in O),
        'by': [[ai[c['artist']] for c in songs[k]['credits'] if c['artist'] in ai] for k in O],
        'year': [T[k][4] if len(T[k]) > 4 else 0 for k in O],
        'gen': [[gi[g] for g in (T[k][5] if len(T[k]) > 5 else [])] for k in O],
        'pop': [pop(k) for k in O],
        'cc': [ci.get(cc_of[k], 0) for k in O],
        'word': ''.join(letter.get(media.get(k, {}).get('b'), '@') for k in O),
        'sv': ''.join(f'{has(media.get(k, {})):x}' for k in O),
        # how it is said in Latin letters, and what it is called besides: "Moonlight Sonata", "Plastic Love"
        'rom': '\n'.join(
            one(' '.join(x for x in [media.get(k, {}).get('rom'), *map(fold, songs[k].get('also', [])[:4])] if x))
            for k in O
        ),
    }
    people = lambda A: {
        'artist': '\n'.join(one(arts[a]['name']) for a in A),
        'alias': '\n'.join(one(arts[a].get('alias')) for a in A),
        'also': '\n'.join(one(' '.join(arts[a].get('also') or [])) for a in A),
        'aid': ' '.join(a[2:] for a in A),
        'acc': [ci.get(arts[a].get('country'), 0) for a in A],
        'acount': [len(aks[a]) for a in A],
        'atop': [max(pop(k) for k in aks[a]) for a in A],
    }
    lib = {
        'total': len(order),
        'people': len(al),
        'parts': len(parts),
        'genres': gs,
        'ccs': ccs,
        'han': han,
        'words': words,
    }
    met = 0  # artists are in the order of their best known song, so each file brings the next ones
    for n, O in enumerate(parts, 1):
        upto = max([met, *(1 + ai[c['artist']] for k in O for c in songs[k]['credits'] if c['artist'] in ai)])
        files['lib.json' if n == 1 else f'lib{n}.json'] = {**(lib if n == 1 else {}), **people(al[met:upto]), **cols(O)}
        met = upto
    # ---- how the songs sound, in the same order: a letter for the energy, in quarters and 39 more where hardly a voice was heard, one for the
    #      tempo, in steps of 2.5 beats from 40, and one for the key that Wikipedia names, one for the language of the words; "0" where it is not known. And what they are about:
    #      the places of the songs, each as its distance from the one before (src/app/core/data.js, src/app/ui/mood.jsx) ----
    letter_ = lambda x: chr(49 + x) if x is not None else '0'
    heard_ = [media[k] if media.get(k, {}).get('bpm') and media[k].get('energy') else None for k in order]
    tongues = collections.Counter(m['lang'] for k in order if (m := media.get(k, {})).get('lang')).most_common(75)
    place_ = {l: chr(49 + i) for i, (l, _) in enumerate(tongues)}
    tone = lambda l: place_.get(l, '0')
    ab = collections.defaultdict(list)
    # and what kind of song it is, by the same: a duet, a number one; by a woman; and the only hit its singer had
    once = one_hit(AB, NOW)
    kind_of = lambda k: [
        *(x for x in wiki.get(k, {}).get('kind', ()) if x in KINDS),
        *(['duets'] if duet(k) and 'duets' not in wiki.get(k, {}).get('kind', ()) else []),
        *(['women'] if hers(k) else []),
        *(['girls'] if hers(k) and not arts[songs[k]['credits'][0]['artist']].get('person') else []),
        *(['onehit'] if sid(k) in once else []),
    ]
    for i, k in enumerate(order):
        for t in [*wiki.get(k, {}).get('about', ()), *kind_of(k)]:
            ab[t].append(i)
    files['mood.json'] = {
        'e': ''.join(letter_(m and min(38, round(m['energy'] * 4)) + 39 * bool(m.get('wordless'))) for m in heard_),
        'b': ''.join(letter_(m and max(0, round((m['bpm'] - 40) / 2.5))) for m in heard_),
        'k': ''.join(letter_(wiki.get(k, {}).get('key')) for k in order),
        'l': ''.join(tone(media.get(k, {}).get('lang')) for k in order),
        'langs': [l for l, _ in tongues],
        'ab': {t: [b - a for a, b in zip([-1, *L], L)] for t, L in ab.items()},
        'heard': sum(1 for m in heard_ if m),
        'keyed': sum(1 for k in order if 'key' in wiki.get(k, {})),
    }
    # ---- the best known songs in each language but English, and the songs about each subject that Wikipedia has a category for, or a theme:
    #      a request for either is answered from here (src/shared/cook.js) ----
    # what they are played on: the best known for each instrument, and a column of letters like that for the languages
    plays_on = {}
    for k in order:
        s, m = songs[k], media.get(k, {})
        crew = [
            (arts[c['artist']]['name'], arts[c['artist']].get('plays', '')) for c in s['credits'] if c['artist'] in arts
        ]
        tags = T[k][5]
        hall = m.get('b') == 'classical' or any(g in HALL_GENRES for g in tags)
        if hall and len(crew) > 1 and (s.get('work') or s.get('written') or crew[0][1] == ''):
            crew = crew[1:]  # the first is who wrote it
        if '~holiday' not in tags and (
            i := played_on(s['title'], crew, hall, 'opera' in tags, m.get('lang') not in (None, 'zxx'))
        ):
            plays_on[k] = i
    heard_on = collections.Counter(plays_on.values())
    insts = sorted((i for i in INSTRUMENTS if heard_on[i] >= 12), key=lambda i: -heard_on[i])
    files['mood.json'] |= {
        'i': ''.join(chr(49 + insts.index(plays_on[k])) if plays_on.get(k) in insts else '0' for k in order),
        'insts': insts,
    }
    for i in insts:
        files[f'i/{i}.json'] = {'s': [T[k] for k in order if plays_on.get(k) == i][:1200]}
    for l, n in tongues:
        if l != 'en' and n >= 20:
            files[f'l/{l}.json'] = {'s': [T[k] for k in order if media.get(k, {}).get('lang') == l][:1500]}
    subjects = collections.defaultdict(list)
    for k in order:
        for t in wiki.get(k, {}).get('of', ()):
            subjects[fold(t)].append(k)
    names_ = {}
    for t, L in sorted(subjects.items()):
        if t and len(L) >= 5:
            names_[t] = [f's{len(names_)}', len(L)]
            files[f't/{names_[t][0]}.json'] = {'s': [T[k] for k in L[:400]]}
    for t, L in ab.items():
        # the best known of all, and of each country the best forty: "Italian duets" has to find some. Of the number ones enough for every year.
        n, O, of_cc = 4000 if t == 'ones' else 900, [order[i] for i in L], collections.Counter()
        files[f't/{t}.json'] = {
            's': [T[k] for x, k in enumerate(O) if of_cc.update([cc_of[k]]) or x < n or of_cc[cc_of[k]] <= 40]
        }
    # and the songs whose title names something people ask for songs about, in the language of where they come from: Wikipedia's categories
    # know mostly English ones. Of a country no more than forty for each.
    names = Named()
    held, of_ = collections.defaultdict(list), collections.Counter()
    for k in order:
        cc = cc_of[k]
        if (
            cc in names.W
            and media.get(k, {}).get('lang') != 'en'
            and media.get(k, {}).get('b') not in ('classical', 'holiday')
        ):
            for t, l in names.of(songs[k]['title'], cc).items():
                of_[t, cc] += 1
                if of_[t, cc] <= 40 and len(held[t]) < 1200:
                    held[t].append((k, l))
    for t, L in held.items():
        files[f't/in-{t}.json'] = {'s': [T[k] for k, _ in L], 'l': [l for _, l in L]}
    files['t/index.json'] = names_ | {'@': [x for x in names.asked if x[0] in held]}
    # songs about a country, or about a town or a state in it, which is named beside the song
    sung_of = collections.defaultdict(list)
    for k in order:
        for c in dict.fromkeys(c for c, _ in wiki.get(k, {}).get('places', ())):
            sung_of[c].append((k, next(t for i, t in wiki[k]['places'] if i == c)))
    for c, L in sung_of.items():
        files[f'p/{c}.json'] = {'s': [T[k] for k, _ in L[:200]], 'at': [t for _, t in L[:200]]}
    # ---- one line per song, for the server's search: what is written in Latin letters apart from the rest, because a text with one
    #      Chinese character in it takes twice the room in memory; and in files of twelve megabytes, because 25 is the most a file may have ----
    L_ = ([], [])
    names = {  # every name of an artist, apart, so one artist is not taken for another
        a: list(dict.fromkeys(x for x in map(fold, [r['name'], r.get('alias'), *(r.get('also') or [])]) if x))
        for a, r in arts.items()
    }
    for k in order:
        hall = media.get(k, {}).get('b') == 'classical'
        more = [] if hall else [f for x in songs[k].get('also', []) for f in forms(x)]
        t = '|'.join(dict.fromkeys(forms(songs[k]['title']) + [x for x in [media.get(k, {}).get('rom')] if x] + more))
        who = ' / '.join(dict.fromkeys(n for c in songs[k]['credits'] for n in names.get(c['artist'], ())))
        l = '\t'.join(
            [
                sid(k),
                t,
                who or fold(songs[k].get('credit_text')),
                str(T[k][4] if len(T[k]) > 4 else 0),
                cc_of[k],
                str(pop(k)),
                # only the concert hall has a seventh: the other names of the piece, none for most
                *(['|'.join(map(fold, songs[k].get('also', [])))] if hall else []),
            ]
        )
        L_[not l.isascii()].append(l)
    finds = []
    for L in L_:
        n = 12e6
        for l in L:
            if n + len(l) > 12e6:
                finds.append([])
                n = 0
            finds[-1].append(l)
            n += len(l.encode()) + 1
    for i, L in enumerate(finds, 1):
        files[f'find{i}.txt'] = '\n'.join(L)
    for n in range(0, len(order), 1000):
        files[f'm/{n // 1000}.json'] = [
            [
                T[k][6] if len(T[k]) > 6 else '',
                T[k][7] if len(T[k]) > 7 else '',
                T[k][8] if len(T[k]) > 8 else 0,
                T[k][9] if len(T[k]) > 9 else '',
            ]
            for k in order[n : n + 1000]
        ]
    # ---- cities the artists come from, by decade ----
    CN = {(c['country'], c['name']): c for c in cities}
    dots = collections.defaultdict(lambda: [0] * 13)
    for k, s in songs.items():
        y = T[k][4] if len(T[k]) > 4 else 0
        if y < Y0:
            continue
        for c in s['credits'][:1]:
            a = arts.get(c['artist'], {})
            if a.get('city') and (a.get('country'), a['city']) in CN:
                dots[(a['country'], a['city'])][(y - Y0) // 10] += 1
    crows = [[n, c, CN[(c, n)]['lat'], CN[(c, n)]['lon'], v] for (c, n), v in dots.items()]
    crows.sort(key=lambda r: -sum(r[4]))
    fam = sorted(jl('families.json'), key=lambda f: f['order'])
    regs = {r['id']: r['name'] for r in jl('regions.json')}
    playable = sum(
        1 for k in T if media.get(k, {}).get('prev') or media.get(k, {}).get('dz') or media.get(k, {}).get('yt')
    )
    # known by name and not researched yet: shown as waiting, never hidden (the owner, 28 November)
    waiting = sorted(
        (
            [
                w['name'],
                w.get('what', ''),
                [g for g in w.get('genres', []) if g in G],
                0 if str(w.get('plan', 'C'))[0] == 'A' else 1 if w.get('plan') == 'B' else 2,
            ]
            for w in jl('groups.json')
            if w.get('kind') == 'near'
        ),
        key=lambda w: (w[3], w[0].lower()),
    )
    core = {
        'waiting': len(waiting),
        'finds': len(finds),
        'near': {g: [n, L] for g, (n, L) in NEAR.items()},
        'y0': Y0,
        'now': NOW,
        'countries': [
            [
                c['id'],
                c['name'],
                c['region'],
                c['lat'],
                c['lon'],
                len(seenc[c['id']]),
                much[c['id']],
                1 if c.get('the') else 0,
                c['zoom'],
                made[
                    c['id']
                ],  # songs by artists from there; the number before the years counts what was on the charts there, too
            ]
            for c in countries
        ],
        'regions': regs,
        'regcol': REG,
        'genres': crow,
        'families': [[f['id'], f['name'], ''] for f in fam],
        'cities': crows,
        'moments': [{**m, 'a': (pictured(leads(m['c'], m['y'], 30)) or [''] * 7)[6]} for m in jl('moments.json')],
        'words': in_word.most_common(),
        'tongues': tongues,
        'insts': [[i, heard_on[i]] for i in insts],
        'makers': [[s, n, c] for _, s, n, c in sorted(many, reverse=True)[:60]],
        'sung': {c: len(L) for c, L in sung_of.items()},  # how many songs are about each country
        'loved': {
            c: len(L) for c, L in fav.items() if len(L) >= 8
        },  # how many of its own songs its people keep in lists
        'who': collections.Counter(
            r[2] for r in famous if r[2]
        ),  # how many of those with a story are from each country
        'themes': sorted(((t, len(L)) for t, L in ab.items() if t not in KINDS), key=lambda x: (-x[1], x[0])),
        'kinds': [[t, len(ab[t])] for t in KINDS if len(ab.get(t, ())) > 11],
        'stats': {
            'songs': len(T),
            'artists': len(aks),
            'places': sum(1 for c in countries if seenc[c['id']]),
            'playable': playable,
            'art': sum(1 for k in T if media.get(k, {}).get('art')),
            'video': sum(1 for k in T if media.get(k, {}).get('yt')),
            'apple': sum(1 for k in T if media.get(k, {}).get('ap')),
            'spotify': sum(1 for k in T if media.get(k, {}).get('sp')),
            'year': sum(1 for t in T.values() if len(t) > 4 and t[4]),
            'genre': sum(1 for t in T.values() if len(t) > 5 and t[5] and t[5][0][0] != '~'),
        },
    }
    fc = collections.defaultdict(collections.Counter)
    for g in genres:
        fc[g['family']][g['region']] += 1
    for f in core['families']:
        f[2] = REG[fc[f[0]].most_common(1)[0][0]] if fc[f[0]] else '#999'
    files['core.json'] = core
    # ---- names for shared links ----
    art1 = lambda L: next((T[k][6] for k in L if len(T[k]) > 6 and T[k][6]), '')
    bc = collections.defaultdict(list)
    for k in order:
        if cc_of[k] and len(bc[cc_of[k]]) < 12:
            bc[cc_of[k]].append(k)
    files['names.json'] = {
        'c': {c['id']: [('the ' if c.get('the') else '') + c['name'], art1(bc[c['id']])] for c in countries},
        'g': {
            g['id']: [
                g['name'],
                (g.get('definition') or {}).get('sound', '')[:200]
                or f'{g["name"]}, from {g["origin"].get("text", "")}.',
                art1(sorted(top.get(g['id'], []), key=lambda k: -pop(k))[:12]),
            ]
            for g in genres
        },
    }
    L = jl('layout.json')
    trad = {t['id']: t for t in jl('traditions.json')}
    files['tree.json'] = {
        'lanes': L['lanes'],
        'R': L['R'],
        'trad': {t: trad[t]['name'] for t in trad},
        'of': {g['id']: g['tradition'] for g in genres},
        'row': {g['id']: g['row'] for g in genres},
        'edges': [[r['from'], r['to'], 1 if r['kind'] == 'principal' else 0] for r in jl('parentage.json')],
    }
    files['course.json'] = jl('course.json')
    files['course-china.json'] = jl('course_china.json')
    files['course-africa.json'] = jl('course_africa.json')
    files['waiting.json'] = waiting
    files['towns.json'] = [
        [c['name'], c['country'], c['lat'], c['lon']] + ([[x[1] for x in c['names']]] if c.get('names') else [])
        for c in cities
    ]
    for f in glob.glob(os.path.join(ROOT, 'data', 'site', '*.json')):
        files[os.path.basename(f)] = json.load(open(f, encoding='utf-8'))
    line = lambda v: json.dumps(v, ensure_ascii=False, separators=(',', ':'))
    # songs and artists stand one to a line, so that the server can cut one out without reading the rest (src/worker/files.js)
    lined = lambda v: '{\n' + ',\n'.join(f'"{k}":{line(r)}' for k, r in v.items()) + '\n}'
    blob = {
        n: (v if isinstance(v, str) else lined(v) if n[:2] in ('s/', 'a/') else line(v)).encode()
        for n, v in files.items()
    }
    h = hashlib.sha256()
    for n in sorted(blob):
        h.update(n.encode())
        h.update(hashlib.sha256(blob[n]).digest())
    ver = h.hexdigest()[:10]
    for n, b in blob.items():
        p = os.path.join(out_dir, 'd', ver, n)
        os.makedirs(os.path.dirname(p), exist_ok=True)
        with open(p, 'wb') as f:
            f.write(b)
    return ver, len(blob), sum(map(len, blob.values())), core


if __name__ == '__main__':
    import sys, time

    t = time.time()
    v = build(sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'dist'))
    print(v[0], v[1], 'files', round(v[2] / 1e6, 1), 'MB', round(time.time() - t, 1), 's')
