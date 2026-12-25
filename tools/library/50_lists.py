"""What people put into lists of their own country's music: "svenska klassiker", "música chilena". Deezer shows such lists to everybody.
A song that many of them hold is one that people there know and still like, which no chart and no worldwide count says of a song from
Chile or Latvia.

    python3 50_lists.py ask [CC ...]      looks for the lists of lists_by_name.txt and reads them, up to 160 of a country
    python3 50_lists.py codes             looks up at MusicBrainz, by their codes (ISRC), the recordings we did not recognise by name
    python3 50_lists.py                   says which songs come first in every country, and which are not here
    python3 50_lists.py who               asks who is on the songs that are not here
    python3 50_lists.py add [--write]     adds them
    python3 50_lists.py years [--write]   corrects years by the codes of the recordings, and finds some that were not known
    python3 50_lists.py write             writes data/lists/: how many lists of a country's music hold a song. The last thing to run

A list from Athens has its titles in Greek or in Latin letters, and one from Hong Kong may have them translated: 青花瓷 is "Blue and White
Porcelain" there. So a line is recognised by the recording's number, by its code, by its title and by how the title is read. A title in
Latin letters by a singer from China, Japan or Korea that nothing explains is left out, because the song is probably here under its own name.

Who made a list is not kept, only a number that tells two makers apart, so that nobody is counted twice. Of lists that hold the same
songs, as copies do, one counts. The answers stay in lists/ in TM_CACHE, a file for each country, and are not asked for again."""

import collections, concurrent.futures as cf, importlib, itertools, json, os, re, sys, time, zlib
from common import *
from rapidfuzz import fuzz, process
from roman import bones, bones_of, loose, plain, roman, script

AT = os.path.join(CACHE, 'lists')
EACH, MOST, LONG = 160, 24, 200  # lists of a country, lists under one name, songs of a list
RATE = Rate(8.5)
NOW = time.gmtime().tm_year


def names():
    """{country: [names of lists]}, and what each country's music is called in English."""
    out, english = {}, {}
    for l in open(os.path.join(HERE, 'lists_by_name.txt'), encoding='utf-8'):
        if l.strip() and l[0] != '#':
            head, _, own = l.partition(':')
            cc, _, called = head.partition(' ')
            english[cc] = [n.strip() for n in called.split(',')]
            out[cc] = list(
                dict.fromkeys(
                    [x.strip() for x in own.split(';') if x.strip()]
                    + [
                        f'{n.strip()}{w}'
                        for n in called.split(',')
                        for w in (' music', ' songs', ' classics', ' hits', '')
                    ]
                )
            )
    return out, english


# Where people name their lists in English as well.
ENGLISH = set(
    'GB IE US CA AU NZ JM TT BB BS GD LC VC AG DM KN VI KY BM GY BZ MS TC NG GH GM SL LR KE UG ZA ZM ZW BW NA LS SZ MW IN PK PH SG MT PG FJ SB VU '
    'WS TO GU KI FM MH PW CK MP AS IM JE NU LK'.split()
)
# Names that listeners all over the world use. A list called "city pop" was hardly ever made in Japan.
FANS = set(
    'jpop,j-pop,city pop,japanese city pop,j-rock,jrock,vocaloid,anison,studio ghibli,visual kei,shibuya kei,showa,enka,okinawa,j-hip hop,group sounds,'
    'kpop,k-pop,k-indie,khiphop,k-rock,k-ballad,old kpop,k-hip hop,trot,kpop old,2nd gen kpop,k-drama ost,pansori,gugak,t-pop,tpop,molam,luk thung,'
    'carabao,cpop,c-pop,mandopop,mandarin pop,beijing,hokkien,taiwan indie,ethio jazz,mahraganat,tarab,belly dance,throat singing,duduk,cambodian rock,'
    'sinn sisamouth,sevdah,rebetiko,soviet,balkan,krautrock,french touch,gamelan,tuareg,griot,anatolian rock,bossa nova,bossa,salsa,fado'.split(
        ','
    )
)
# What a country is called abroad and not at home.
ELSEWHERE = set(
    'iceland,estonia,latvia,lithuania,finland,slovakia,slovenia,croatia,hungary,greece,egypt,algeria,tunisia,morocco,lebanon,syria,palestine,turkey,'
    'poland,sweden,norway,denmark,germany,spain,italy,belgium,austria,thailand,cambodia,vietnam,laos,burma,japan,korea,china,taiwan,hong kong,mongolia,'
    'armenia,georgia,azerbaijan,kazakhstan,uzbekistan,kyrgyzstan,tajikistan,turkmenistan,brazil,cyprus,greenland,faroe islands,faroe,cape verde,'
    'saudi arabia,israel,north korea,south korea,nepal,bhutan,maldives,ethiopia,eritrea,mozambique,cameroon'.split(',')
)


def abroad(cc, q, called):
    """Whether a list of this name was as likely made by somebody who loves the country's music from afar."""
    q = q.lower()
    return cc not in ENGLISH and (q in FANS or q in ELSEWHERE or any(re.search(rf'\b{w.lower()}\b', q) for w in called))


def found(q):
    """The lists that bear this name, one of those that look alike: [[number, songs, maker]]."""
    out, seen = [], set()
    want = f' {norm(q)} '
    for r in deezer('search/playlist', RATE, q=q, limit=100) or []:
        n, t = r.get('nb_tracks') or 0, f' {norm(r["title"])} '
        k = (t, n)
        if 8 <= n <= 500 and want in t and k not in seen:
            seen.add(k)
            out.append([r['id'], n, zlib.crc32(str((r.get('user') or {}).get('id')).encode())])
    return out


def read(l):
    """[[number, title, artist's number, artist, how much it is played, picture, code of the recording, can it be heard]]"""
    T = deezer(f'playlist/{l[0]}/tracks', RATE, limit=LONG) or []
    return [
        [
            r['id'],
            r['title'],
            r['artist'].get('id') or 0,
            r['artist']['name'],
            r.get('rank') or 0,
            r.get('md5_image') or '',
            r.get('isrc') or '',
            1 if r.get('preview') else 0,
        ]
        for r in T
        if r.get('id') and r.get('title') and (r.get('artist') or {}).get('name')
    ]


def ask(cc, N, pool):
    at = os.path.join(AT, cc + '.json')
    if os.path.exists(at):
        return
    by = []
    for q, L in zip(N, pool.map(lambda q: safe(found, q) or [], N)):
        by.append([[*l, q] for l in L])
    # one of each name in turn, so that a country's rock does not crowd out its folk songs; the more names, the fewer of each
    take, ids, who = [], set(), collections.Counter()
    for l in itertools.chain(*itertools.zip_longest(*[L[:MOST] for L in by])):
        if l and l[0] not in ids and who[l[2]] < 3 and len(take) < EACH:
            ids.add(l[0])
            who[l[2]] += 1
            take.append(l)
    out = []
    for l, T in zip(take, pool.map(lambda l: safe(read, l), take)):
        if T and len(T) >= 6:
            out.append({'id': l[0], 'q': l[3], 'n': l[1], 'u': l[2], 't': T})
    with open(at + '.new', 'w', encoding='utf-8') as f:
        json.dump(out, f, ensure_ascii=False, separators=(',', ':'))
    os.replace(at + '.new', at)
    print(cc, sum(map(len, by)), 'found', len(out), 'read', sum(len(l['t']) for l in out), 'songs', flush=True)


def safe(f, x):
    try:
        return f(x)
    except OSError as e:
        print(e, x, flush=True)


THE = re.compile(
    r'^(?:the|a|an|le|la|les|l|un|une|el|los|las|o|os|as|il|lo|gli|i|der|die|das|de|het|den|det|en|ett|et) '
)


def forms(t):
    """How a title may be compared: as it is, also without the article it begins with; and without what stands in brackets."""
    full, short = [], []
    for x, out in (
        (t, full),
        (plain_title(t), full),
        (re.sub(r'\s*[(\[（【][^)\]）】]*[)\]）】]\s*', ' ', t).strip(), short),
    ):
        for q in keys(x) if x else ():
            out += [q.replace(' ', ''), THE.sub('', q).replace(' ', '')]
    full = [q for q in dict.fromkeys(full) if q]
    return full, [q for q in dict.fromkeys(short) if q and q not in full and len(q) > 2]


class Shelf:
    """Our songs, found by what a service calls them."""

    def __init__(self):
        self.songs = {r['id']: r for r in rows('data/songs/*.json')}
        self.arts = {r['id']: r for r in rows('data/artists/*.json')}
        self.media = {r['song']: r for r in rows('data/media/*.json')}
        self.at = {m['dz']: k for k, m in self.media.items() if m.get('dz')}  # a recording's number at Deezer -> song
        self.code = {i: r['s'] for r in lines('songs_mb.jsonl') for i in r.get('i') or () if r['s'] in self.songs}
        mb = {r['mb']: a for a, r in self.arts.items() if r.get('mb')}
        self.number = {}  # an artist's number at Deezer -> artist
        for l in open(os.path.join(CACHE, 'deezer_src2.tsv'), encoding='utf-8'):
            n, m = l.split()[:2]
            if m in mb:
                self.number[int(n)] = mb[m]
        self.named = collections.defaultdict(set)
        self.did, self.short = collections.defaultdict(dict), collections.defaultdict(dict)
        for a, r in self.arts.items():
            for n in (r['name'], r.get('alias'), *(r.get('also') or [])):
                for x in halves(n) if n else ():
                    if x:
                        self.named[self.name(x)].add(a)
        self.own = collections.defaultdict(
            list
        )  # artist -> how his titles in another script are read: [(script, reading, song)]
        for k, s in self.songs.items():
            full, bare = forms(s['title'])
            w = script(s['title'])
            read = (
                bones_of(s['title']) if w in ('ar', 'he') else w and loose(plain(self.media.get(k, {}).get('rom')), w)
            )
            for c in s['credits']:
                for q in full:
                    self.did[c['artist']][q] = k
                for q in bare:
                    self.short[c['artist']].setdefault(q, k)
                if read:
                    self.own[c['artist']].append((w, read, k))
        self.by_mb = mb
        self.votes = collections.defaultdict(
            collections.Counter
        )  # an artist's number at Deezer -> who made the songs we know under it
        self.codes = collections.defaultdict(set)  # song -> the codes (ISRC) its recordings bear
        at = os.path.join(CACHE, 'lists_codes.json')
        self.said = (
            json.load(open(at, encoding='utf-8')) if os.path.exists(at) else {}
        )  # code -> [title, [[id, name, country]]]

    @staticmethod
    def name(n):
        n = key(n)
        return (n[4:] if n[:4] == 'the ' and len(n) > 7 else n).replace(' ', '')

    def who(self, n, number=0):
        """Our artists of that name or number; of "Wayne Fontana & The Mindbenders", where nobody is called so, Wayne Fontana."""
        A = set(self.named.get(self.name(n), ()))
        if number in self.number:
            A.add(self.number[number])
        if A:
            return A
        first = re.split(
            r'\s*(?:&|\+|,| and | y | und | et | e | och | og | ja | feat\.? | ft\.? | x )\s*', n, maxsplit=1
        )[0]
        return self.named.get(self.name(first), ()) if first != n and len(first) > 3 else ()

    def song(self, t):
        """The song of ours that a line of a list means, or None. The same title spelled a little differently is the same song."""
        k = self.at.get(t[0]) or self.code.get(t[6])
        if k:
            return k
        title, people = self.said.get(t[6], ('', ()))
        A = set(self.who(t[3], t[2])) | {self.by_mb[m] for m, _, _ in people if m in self.by_mb}
        if not A:
            return None
        for x in dict.fromkeys(filter(None, (title, t[1]))):
            full, bare = forms(x)
            for Q, D in ((full, self.did), (full, self.short), (bare, self.did)):
                for q in Q:
                    for a in A:
                        if q in D[a]:
                            return D[a][q]
            for a in A if full and len(full[-1]) > 6 else ():
                m = process.extractOne(full[-1], self.did[a].keys(), scorer=fuzz.ratio, score_cutoff=90)
                if m:
                    return self.did[a][m[0]]
            for a in A:
                k = self.read(a, plain_title(x))
                if k:
                    return k
        return None

    def read(self, a, title):
        """The song of an artist whose title sounds like this one, where the two are written in different letters."""
        w, best = script(title), (87, None)
        if w:  # ours is in Latin letters
            home = self.arts[a].get('country') or ''
            r = bones_of(title) if w in ('ar', 'he') else loose(roman(title, home), w)
            for q, k in self.did[a].items() if len(r) > 3 else ():
                if q.isascii():
                    x = bones(self.songs[k]['title']).replace('j', 'g') if w in ('ar', 'he') else loose(plain(q), w)
                    best = max(best, (fuzz.ratio(r, x), k), key=lambda z: z[0])
        else:
            for w, r, k in self.own[a]:
                x = bones(title).replace('j', 'g') if w in ('ar', 'he') else loose(plain(title), w)
                if len(x) > 3 and len(r) > 3:
                    best = max(best, (fuzz.ratio(r, x), k), key=lambda z: z[0])
        return best[1]

    def asian(self, t, cc):
        """Whether a singer's titles are usually in Chinese, Japanese or Korean, so that one in Latin letters may be a translation."""
        A = self.who(t[3], t[2])
        home = {self.arts[a].get('country') for a in A} - {None} or {cc}
        return bool(home & {'CN', 'HK', 'TW', 'MO', 'JP', 'KR', 'KP', 'SG'}) and (
            not A or any(len(self.own[a]) > 0.3 * len({*self.did[a].values()}) for a in A)
        )

    def of(self, k):
        """The countries of a song's artists."""
        return {self.arts[c['artist']].get('country') for c in self.songs[k]['credits']} - {None}


def told(cc, S):
    """The lists that are about a country's music and differ from each other, each with our songs beside its lines."""
    out, seen = [], []
    for l in json.load(open(os.path.join(AT, cc + '.json'), encoding='utf-8')):
        T = frozenset(t[0] for t in l['t'])
        if any(len(T & o) > 0.7 * min(len(T), len(o)) for o in seen):
            continue
        l['k'] = [S.song(t) for t in l['t']]
        known = [k for k in l['k'] if k]
        from_there = sum(any(near(c, cc) for c in S.of(k)) for k in known)
        # "roots", "son" and "punta" are also the names of lists that have nothing to do with Jamaica, Cuba or Honduras, and Malta is a
        # band from São Paulo
        if not from_there or (len(known) >= 6 and from_there < 0.25 * len(known)):
            continue
        seen.append(T)
        out.append(l)
    return out


LIVE = importlib.import_module('30_live_songs')
CODE = re.compile(r'^[A-Z]{2}\w{3}\d{7}$')


def year_in(code):
    """The year in which a recording was entered under its code. Records from before 1986 often got that of their making."""
    y = int(code[5:7])
    return y + (2000 if y <= NOW % 100 else 1900)


NONE = re.compile(
    r'karaoke|tribute|made famous|originally performed|lullaby|ringtone|workout|various artists|^various$', re.I
)


def put(S, l, cc, H, gone, line, of):
    """Files the songs of one list: those that are here under H, the others under gone, for the country or the genre the list is of."""
    for t, k in zip(l['t'], l['k']):
        if k:
            if CODE.match(t[6]):
                S.codes[k].add(t[6])
            if H is not None:
                H[k].add(l['u'])
            for c in S.songs[k]['credits']:
                if c['artist'] in S.named.get(S.name(t[3]), ()):
                    S.votes[t[2]][c['artist']] += 1
            continue
        if t[0] <= 0:  # a file somebody uploaded, with whatever title they gave it
            continue
        named = S.said.get(t[6], ('', ()))[0]
        if not named and not script(t[1]) and S.asian(t, cc):
            continue
        x = named or t[1]
        stage = bool(LIVE.STAGE.search(x))
        title = LIVE.STAGE.sub('', x).strip() if stage else x
        if not title or other_take(title) or NONE.search(f'{t[1]} {t[3]}') or title.count(' / ') or not keys(title):
            continue
        q = S.name(t[3]), forms(title)[0][-1]
        gone[q][of].add(l['u'])
        # of several entries of one song the one from a studio, that can be heard, and that is played most
        if q not in line or (not stage, t[7], t[4]) > line[q][0]:
            line[q] = (not stage, t[7], t[4]), t, title


def count():
    """Whose lists hold a song, for what is loved at home: {country: {song: {makers}}} and {country: {makers}}. And what is not here:
    {(artist, title): {country: {makers}}} with the best line for each, and {country: how many makers} of all lists."""
    S, (_, english) = Shelf(), names()
    have, home, makers = {}, {}, {}
    gone, line = collections.defaultdict(lambda: collections.defaultdict(set)), {}
    for f in sorted(os.listdir(AT)):
        cc = f[:2]
        if not f.endswith('.json'):
            continue
        L, H = told(cc, S), collections.defaultdict(set)
        makers[cc] = len({l['u'] for l in L})
        # where twenty people have named theirs as one does at home, only those say what is loved there
        own = {id(l): l['u'] for l in L if not abroad(cc, l['q'], english[cc])}
        if len(set(own.values())) < 20:
            own = {id(l): l['u'] for l in L}
        home[cc] = set(own.values())
        for l in L:
            put(S, l, cc, H if id(l) in own else None, gone, line, cc)
        have[cc] = H
        print(cc, end=' ', flush=True)
    print()
    return S, have, home, makers, gone, line


def codes(S, at=AT):
    """What MusicBrainz knows of the recordings that were not recognised, by their code: title, and who made it."""
    want = set()
    for f in sorted(os.listdir(at)):
        for l in json.load(open(os.path.join(at, f), encoding='utf-8')) if f.endswith('.json') else ():
            want |= {t[6] for t in l['t'] if t[6] and t[6] not in S.said and not S.song(t)}
    rec, credit, out = {}, {}, {}
    for l in open(DUMP + 'isrc', encoding='utf-8'):
        r = l.split('\t', 3)
        if r[2] in want:
            rec.setdefault(r[1], []).append(r[2])
    print(len(want), 'codes,', len(rec), 'recordings known', flush=True)
    for l in open(DUMP + 'recording', encoding='utf-8'):
        i = l[: l.index('\t')]
        if i in rec:
            r = l.split('\t', 4)
            for c in rec[i]:
                out[c] = [r[2], r[3]]
    need = {c for _, c in out.values()}
    for l in open(DUMP + 'artist_credit_name', encoding='utf-8'):
        r = l.rstrip('\n').split('\t')
        if r[0] in need:
            credit.setdefault(r[0], []).append((int(r[1]), r[2], r[3]))
    who = {a for C in credit.values() for _, a, _ in C}
    home = {}
    for l in open(os.path.join(CACHE, 'mb_artist_country.tsv'), encoding='utf-8'):
        r = l.split('\t', 4)
        if r[0] in who:
            home[r[0]] = (r[1], r[3].split('-')[0])
    say = {
        c: [t, [[*home.get(a, ('', ''))[:1], n, home.get(a, ('', ''))[1]] for _, a, n in sorted(credit.get(k, ()))]]
        for c, (t, k) in out.items()
    }
    with open(os.path.join(CACHE, 'lists_codes.json'), 'w', encoding='utf-8') as f:
        json.dump({**S.said, **say}, f, ensure_ascii=False, separators=(',', ':'))
    print(len(say), 'told')


def enough(n):
    """In how many lists a song must stand before it is looked for."""
    return 3 if n >= 45 else 2


if __name__ == '__main__' and 'ask' in sys.argv:
    os.makedirs(AT, exist_ok=True)
    only = [x for x in sys.argv[1:] if len(x) == 2 and x.isupper()]
    with cf.ThreadPoolExecutor(9) as pool:
        for cc, N in names()[0].items():
            if not only or cc in only:
                ask(cc, N, pool)
    print('done', flush=True)


def wanted(makers, gone):
    """What is not here and stands in enough lists of some country, the most listed first: [(artist and title, country)]."""
    out = []
    for q, by in gone.items():
        cc = max(by, key=lambda c: (len(by[c]) / max(20, makers[c]), len(by[c])))
        if len(by[cc]) >= enough(makers[cc]):
            out.append((len(by[cc]), q, cc))
    return [(q, cc) for _, q, cc in sorted(out, key=lambda x: (-x[0], x[1]))]


FEAT = re.compile(r'\s*[(\[]?\b(?:feat|ft|featuring)\b\.?\s*([^)\]]*)[)\]]?.*$', re.I)
PEOPLE = re.compile(r'\s*(?:,|&|\+| and | y | et | und | x )\s*', re.I)


def who(W, line, S):
    """Which recordings have to be asked for at Deezer, those MusicBrainz tells nobody of. The library fills the memory and the asking takes
    an hour, so a small process takes the place of this one."""
    L = dict.fromkeys((line[q][1][0], line[q][1][6]) for q, _ in W)
    with open(os.path.join(CACHE, 'deezer_need.json'), 'w', encoding='utf-8') as f:
        json.dump([i for i, c in L if c not in S.said], f)
    sys.stdout.flush()
    os.execv(sys.executable, [sys.executable, '-u', os.path.join(HERE, '50_lists.py'), 'fetch'])


def fetch():
    """Asks Deezer who is on each recording of deezer_need.json; the answers are kept in deezer_tracks.json."""
    at = os.path.join(CACHE, 'deezer_tracks.json')
    kept = json.load(open(at, encoding='utf-8')) if os.path.exists(at) else {}
    need = [i for i in json.load(open(os.path.join(CACHE, 'deezer_need.json'), encoding='utf-8')) if str(i) not in kept]
    print(len(need), 'to ask', flush=True)

    def one(i):
        r = safe(lambda i: deezer(f'track/{i}', RATE), i)
        return i, r and {
            't': r.get('title'),
            'a': r['artist']['name'],
            'i': r['artist']['id'],
            'c': [(c['id'], c['name'], c.get('role')) for c in r.get('contributors') or []],
            'isrc': r.get('isrc'),
            'y': (r.get('release_date') or '')[:4],
        }

    with cf.ThreadPoolExecutor(12) as pool:
        for n, (i, r) in enumerate(pool.map(one, need), 1):
            if r:
                kept[str(i)] = r
            if n % 2000 == 0 or n == len(need):
                with open(at + '.new', 'w', encoding='utf-8') as f:
                    json.dump(kept, f, ensure_ascii=False)
                os.replace(at + '.new', at)
                print(n, time.strftime('%H:%M'), flush=True)


def add(S, W, gone, line, makers, write, fits=None, land=None, label='lists'):
    """Adds the songs that are not here, with everybody on them as MusicBrainz or Deezer names them. The year is the first that MusicBrainz
    has; where it knows none, that in the recording's code, which is the year the recording was entered under it, but only if the singer is
    of our time: a recording from 1965 got its code when it was put on sale again. A year long after the death of somebody on it is that of a
    reissue. Others have no year, and step 28 looks for it.
    fits(artist, of) says whether our artist of that name may be meant in lists of a country or genre, and land(name, number, of) where a
    new one is from."""
    T = json.load(open(os.path.join(CACHE, 'deezer_tracks.json'), encoding='utf-8'))
    first, songs_of = collections.defaultdict(lambda: 9999), collections.Counter()
    for s in S.songs.values():
        for c in s['credits']:
            first[c['artist']] = min(first[c['artist']], (s.get('released') or {}).get('year') or 9999)
            songs_of[c['artist']] += 1
    guessed = set()  # numbers we go by because songs of that name were ours
    for n, V in S.votes.items():
        if n and n not in S.number:
            S.number[n] = V.most_common(1)[0][0]
            guessed.add(n)
    has_number = set(S.number.values())
    # where an artist nobody knows is from: the country in whose lists he stands most
    stands = collections.defaultdict(collections.Counter)
    for q, by in gone.items():
        for cc, U in by.items():
            stands[q[0]][cc] += len(U) / max(20, makers[cc])

    def people(q):
        """[(number at Deezer, MusicBrainz id, name, country)], the main artist first, and how many of them are the main ones."""
        t, title = line[q][1:]
        if t[6] in S.said:
            return [(0, m, n, c) for m, n, c in S.said[t[6]][1]]
        d = T.get(str(t[0])) or {}
        C = [(i, '', n, '') for i, n, r in sorted(d.get('c') or (), key=lambda c: (c[0] != t[2], c[2] != 'Main')) if n]
        if not any(i == t[2] for i, _, _, _ in C):
            C.insert(0, (t[2], '', t[3], ''))
        m = FEAT.search(t[1])
        for n in PEOPLE.split(m[1]) if m and len(C) == 1 else ():
            n = re.sub(r'\s*[(\[][^)\]]*$', '', n).strip()  # "feat. Amsterdam Klezmer Band (Single Edit"
            if len(n) > 1:
                C.append((0, '', n, ''))
        return C

    fits = fits or (lambda a, cc: near(S.arts[a].get('country') or cc, cc))
    land = land or (lambda name, num, cc: (stands[S.name(name)].most_common(1) or [(cc, 0)])[0][0])
    asked = [(q, cc, people(q)[:6]) for q, cc in W]
    Y1, WHO = known([(C[0][2], key(line[q][2])) for q, _, C in asked])
    B, ids = {}, {m for m, _ in WHO.values()} | {p[1] for _, _, C in asked for p in C if p[1]}
    ids |= {a['mb'] for a in S.arts.values() if a.get('mb')}
    over = {}  # when they died or parted
    for l in open(os.path.join(CACHE, 'mb_artist_country.tsv'), encoding='utf-8'):
        r = (l.rstrip('\n').split('\t') + [''] * 4)[:8]
        if r[1] in ids:
            B[r[1]] = (int(r[4]) if r[4].isdigit() else 0, r[6] == '1')
            if r[5].isdigit():
                over[r[1]] = int(r[5])
    n = collections.Counter()

    def person(p, cc, lead):
        """Our artist, or a new one. Two who bear one name are told apart by their numbers, else by their countries."""
        num, mb, name, home = p
        a = S.by_mb.get(mb) or S.number.get(num)
        # one word may be two people whom the service keeps under one number: Zulu of Lima is not Zulu of Mauritius
        if a and (mb or num not in guessed or ' ' in name.strip() or songs_of[a] > 7 or fits(a, cc)):
            return a
        A = [a for a in S.named.get(S.name(name), ()) if a in S.arts]
        if not mb and lead:
            mb, home = WHO.get(norm(name), ('', ''))
            a = S.by_mb.get(mb)
            if a and fits(a, cc):
                return a
            if a:  # MusicBrainz knows the title from a namesake elsewhere, or he is loved here as well
                mb, home = '', ''
        here = [a for a in A if fits(a, cc) and not (mb and S.arts[a].get('mb'))]
        # a full name means one person wherever he is from; Kiko from Lomé is not Kiko from Paris
        here = here or [
            a for a in A if not mb and ' ' in name.strip() and len(name) > 9 and not (num and a in has_number)
        ]
        if here:
            a = max(here, key=lambda a: songs_of[a])
        else:
            a = new_id('a', 'name', norm(name))
            if a in S.arts:
                a = new_id('a', 'name', norm(name), cc)
            place = home or land(name, num, cc)
            if a not in S.arts:
                n['artists'] += 1
            S.arts[a] = {
                'id': a,
                'name': name,
                **({'mb': mb} if mb else {}),
                **({'country': place} if place else {}),
                'added': label,
            }
            S.named[S.name(name)].add(a)
            if mb:
                S.by_mb[mb] = a
        if num:
            S.number[num] = a
            guessed.discard(num)
            has_number.add(a)
        return a

    shown = collections.Counter()
    for q, cc, C in asked:
        t, title = line[q][1:]
        title = plain_title(FEAT.sub('', title).strip() or title)
        A = list(dict.fromkeys(person(p, cc, i == 0) for i, p in enumerate(C)))
        full, bare = forms(title)
        if not full or any(f in S.did[a] for a in A for f in full):
            n['here after all'] += 1
            continue
        y, by = Y1.get((norm(C[0][2]), key(line[q][2])), 0), 'musicbrainz'
        ends = [over[m] for a in A if (m := S.arts[a].get('mb')) in over]
        if y and ends and y > min(ends) + 15:  # it knows only a reissue: Frans Halsema died in 1984
            y = 0
            n['only a late reissue'] += 1
        if not y and CODE.match(t[6]):
            code = year_in(t[6])
            a = S.arts[A[0]]
            born, one = B.get(a.get('mb'), (a.get('born') or 0, a.get('person')))
            ours = first[A[0]]
            modern = (
                born >= (1972 if one else 1990) or 1995 <= ours < 9999 or (ours == 9999 and not born and code >= 2016)
            )
            if modern and code >= 1996 and code >= min(ours, born + 15):
                y, by = code, 'isrc'
        k = new_id('s', 'asked', A[0], full[0])
        S.songs[k] = {
            'id': k,
            'title': title,
            'credits': [{'artist': a, 'role': 'main'} for a in A],
            **({'released': {'year': y, 'source': by}} if y else {}),
            'added': 'asked',
        }
        S.media[k] = {'song': k, 'pop': LIVE.pop_of(t[4]), 'dz': t[0], **({'art': f'dz:{t[5]}'} if t[5] else {})}
        for a in A:
            for f in full:
                S.did[a][f] = k
        n['songs'] += 1
        n[by if y else 'without a year'] += 1
        shown[cc] += 1
        if shown[cc] in (1, 40, 200):
            print(
                '  ',
                cc,
                len(gone[q][cc]),
                title,
                '–',
                ', '.join(f'{S.arts[a]["name"]} ({S.arts[a].get("country")})' for a in A),
                y or '?',
                by if y else '',
            )
    print(dict(n))
    if write:
        save('songs', S.songs, 'id')
        save('artists', S.arts, 'id')
        save('media', S.media, 'song')


def years(S, write):
    """Years that the codes of the recordings show to be wrong, or that were not known. Some companies number their codes as they like, so a
    company's codes count only if they rarely name a year before the first MusicBrainz has, and one of two or three years earlier is no
    proof: many a recording waited that long for its release. A code from after somebody's death was given to an old recording."""
    many, early = collections.Counter(), collections.Counter()
    year = lambda k: (S.songs[k].get('released') or {}).get('year') or 0
    for k, C in S.codes.items():
        if year(k) >= 1995 and S.songs[k]['released'].get('source') == 'musicbrainz':
            for c in C:
                many[c[:5]] += 1
                early[c[:5]] += year_in(c) < year(k) - 1
    first = collections.defaultdict(lambda: 9999)
    for k, s in S.songs.items():
        for c in s['credits']:
            first[c['artist']] = min(first[c['artist']], year(k) or 9999)
    n, shown = collections.Counter(), []
    for k, C in S.codes.items():
        if S.songs[k].get('work') or not S.songs[k]['credits']:
            continue
        a, y = S.arts[S.songs[k]['credits'][0]['artist']], year(k)
        least = (a.get('born') or 0) + (15 if a.get('person') else -1)
        good = sorted(year_in(c) for c in C if many[c[:5]] >= 5 and early[c[:5]] <= 0.12 * many[c[:5]])
        few = sorted({(year_in(c), c[:5]) for c in C if many[c[:5]] < 5})
        if len({p for _, p in few}) > 1:  # two companies that hardly occur, and agree that it is as old as this
            good = sorted([*good, few[1][0]])
        good = [z for z in good if least <= z <= (a.get('ended') or NOW) + 3 and z >= 1925]
        if not good:
            continue
        z = good[0]
        now = first[a['id']] in range(1995, 9999) or (a.get('born') or 0) >= (1972 if a.get('person') else 1990)
        # what MusicBrainz dates before 1995 stood on a record of its own time
        if y and z <= y - 4 and (y >= 1995 or S.songs[k]['released'].get('source') != 'musicbrainz'):
            n['earlier'] += 1
        elif not y and (z < 2000 or now):
            n['new'] += 1
        else:
            continue
        shown.append((len(C), k, y, z))
        S.songs[k]['released'] = {'year': z, 'source': 'isrc'}
    for _, k, y, z in sorted(shown, reverse=True)[:60]:
        print('  ', S.songs[k]['title'], '–', S.arts[S.songs[k]['credits'][0]['artist']]['name'], y or '?', '->', z)
    print(dict(n))
    if write:
        save('songs', S.songs, 'id')


def save(d, recs, f):
    B = collections.defaultdict(list)
    for r in recs.values():
        B[r[f][2]].append(r)
    for b, R in B.items():
        dump(f'{REPO}/data/{d}/{b}.json', sorted(R, key=lambda r: r[f]))


def write(S, have, home):
    """data/lists/SE.json: how many people's lists of Swedish music were read, and every song that at least two of them hold."""
    D = os.path.join(REPO, 'data/lists')
    os.makedirs(D, exist_ok=True)
    for f in os.listdir(D):
        os.remove(os.path.join(D, f))
    n = collections.Counter()
    for cc, H in have.items():
        L = sorted(((len(u), k) for k, u in H.items() if len(u) > 1), key=lambda x: (-x[0], x[1]))
        if not L:
            continue
        n['countries'] += 1
        n['songs'] += len(L)
        dump(f'{D}/{cc}.json', [{'country': cc, 'makers': len(home[cc])}, *({'song': k, 'in': c} for c, k in L)])
    print(dict(n))


if __name__ == '__main__' and 'fetch' in sys.argv:
    fetch()
    sys.exit()

if __name__ == '__main__' and 'codes' in sys.argv:
    codes(Shelf())
    sys.exit()

if __name__ == '__main__' and 'ask' not in sys.argv:
    S, have, home, makers, gone, line = count()
    W = wanted(makers, gone)
    if 'who' in sys.argv:
        who(W, line, S)
    if 'add' in sys.argv:
        add(S, W, gone, line, makers, '--write' in sys.argv)
        sys.exit()
    if 'years' in sys.argv:
        years(S, '--write' in sys.argv)
        sys.exit()
    if 'write' in sys.argv:
        write(S, have, home)
        sys.exit()
    M = collections.defaultdict(list)
    for q, cc in W:
        M[cc].append(f'{len(gone[q][cc])} {line[q][1][3]} – {line[q][2]}')
    for cc in sorted(have, key=lambda c: -len(home[c])):
        L = sorted(((len(u), k) for k, u in have[cc].items() if cc in S.of(k)), reverse=True)
        print(
            cc,
            len(home[cc]),
            'makers;',
            len(L),
            'songs from there:',
            '; '.join(
                f'{n} {S.songs[k]["title"]} – {S.arts[S.songs[k]["credits"][0]["artist"]]["name"]}' for n, k in L[:6]
            ),
            f'| not here: {len(M[cc])}:',
            '; '.join(M[cc][:6]),
        )
    print(len(W), 'songs that are not here')
