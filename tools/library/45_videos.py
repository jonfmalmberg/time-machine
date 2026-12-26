"""What YouTube itself says about the videos of the library, through its official interface, and whole songs for those that have none.

    python3 45_videos.py ask [units]   runs on GitHub (.github/workflows/videos.yml), the only place that has the key
    python3 45_videos.py               here, with the answers: what they would change
    python3 45_videos.py write         into data/media: `yt`, `y2`
    python3 45_videos.py names         data/known_as.json, from MusicBrainz's tables: who else a singer is

The answers are files under the tag `videos-said`, one for each day something was asked. To bring them here:

    git fetch -f origin refs/tags/videos-said:refs/tags/videos-said
    mkdir -p $TM_CACHE/said && git archive videos-said | tar -x -C $TM_CACHE/said

A free key allows 10,000 units and 100 searches a day; the day begins at midnight in California. A run spends them in this order:

1. The videos the library shows, fifty to a unit, the best known songs first. Then the second choices of those that turned out bad.
2. The searches: each gives fifty songs from YouTube's own page for an artist's records ("Toto - Topic"), which nothing else can read.
3. The uploads of all other channels our videos come from, fifty titles to a unit: artists, record companies, archives. The next page is always
   read where most is expected of it, and what a page brought corrects what is expected of the next.
4. A look at the videos that were found.

What was asked in the last 25 days is not asked again, so the next run goes on where this one stopped. YouTube's rules let nobody keep
its answers for more than 30 days without asking again."""

import collections, concurrent.futures as cf, functools, glob, gzip, heapq, html, json, os, re, sys, threading, time
import urllib.error, urllib.parse, urllib.request
from common import *
from video_titles import FINE, ODD, title as bare

DAY, KEEP = int(time.time() // 86400), 25
AT = os.path.join(REPO if 'ask' in sys.argv else CACHE, 'said')

# Each line is one answer: its letter, what it is about, the day, and what was said.
#   v video         state (ok, gone, closed: only on YouTube itself, age), seconds, where ("-CA,US" not there, "+DE" only there), channel, its
#                   name, title
#   n song video    how it was found (r: YouTube's page of an artist's records, u: uploads, s: a search), title, name of the channel
#   p channel       where to read its uploads on (nothing: read to the end), titles read (-1: closed), what they were worth
#   q channel or artist    the same for searches
#   z channel       how many videos it has
SAID = {k: {} for k in 'vpqz'}
V, P, Q, Z = (SAID[k] for k in 'vpqz')
N = collections.defaultdict(dict)  # {song: {video: [day, how, title, channel]}}
for f in sorted(glob.glob(AT + '/*.tsv.gz')):
    for l in gzip.open(f, 'rt', encoding='utf-8'):
        k, *r = l.rstrip('\n').split('\t')
        if k == 'n':
            N[r[0]][r[1]] = r[2:]
        else:
            SAID[k][r[0]] = r[1:]


def save():
    """Only what was said today: the files of other days stay as they are."""
    os.makedirs(AT, exist_ok=True)
    flat = lambda r: '\t'.join(re.sub(r'[\t\r\n]+', ' ', str(x)) for x in r) + '\n'
    today = lambda r: int(r[0]) == DAY
    with gzip.open(f'{AT}/{DAY}.new', 'wt', encoding='utf-8') as g:
        for k in SAID:
            g.writelines(flat((k, i, *r)) for i, r in SAID[k].items() if today(r))
        g.writelines(flat(('n', k, v, *r)) for k, L in N.items() for v, r in L.items() if today(r))
    os.replace(f'{AT}/{DAY}.new', f'{AT}/{DAY}.tsv.gz')


songs = {r['id']: r for r in rows('data/songs/*.json')}
arts = {r['id']: r for r in rows('data/artists/*.json')}
media = {r['song']: r for r in rows('data/media/*.json')}
pop = lambda k: media[k].get('pop', 0)
young = lambda r, days=KEEP: r is not None and DAY - int(r[0]) <= days
topic = lambda name: name[:-8] if name.endswith(' - Topic') else ''


@functools.cache
def names(a):
    return {key(x) for x in (arts[a]['name'], arts[a].get('alias'), *(arts[a].get('also') or ())) if x} - {''}


# ---- asking ----
class Full(Exception):
    """The day's allowance is used up."""


LEFT, LOCK = [int(next((x for x in sys.argv[2:] if x.isdigit()), 9800))], threading.Lock()


def youtube(what, cost=1, **q):
    """The answer, None when there is no such list or nobody may read it."""
    if cost:
        with LOCK:
            if LEFT[0] < cost:
                raise Full
            LEFT[0] -= cost
    u = f'https://www.googleapis.com/youtube/v3/{what}?' + urllib.parse.urlencode(q)
    r = urllib.request.Request(u, headers={'X-Goog-Api-Key': os.environ['YOUTUBE_KEY'], 'Accept': 'application/json'})
    for go in range(5):
        try:
            return json.load(urllib.request.urlopen(r, timeout=40))
        except urllib.error.HTTPError as e:
            said = e.read().decode('utf-8', 'replace')
            why = ' '.join(re.findall(r'"reason": *"(\w+)"', said))
            if re.search(r'quotaExceeded|dailyLimit', why):
                raise Full from None
            if re.search(r'(?i)key|accessNotConfigured|SERVICE_DISABLED', why):
                raise SystemExit(f'YouTube refuses the key: {why}') from None
            if e.code < 500 and not re.search(r'(?i)rate_?limit', why):
                return None
        except (OSError, ValueError):
            pass
        time.sleep(1.5 * 2**go)
    return {}


def together(what, jobs):
    """Eight at a time. Returns whether all were done before the allowance ended."""
    full = False
    with cf.ThreadPoolExecutor(8) as ex:
        T = [ex.submit(what, j) for j in jobs]
        for n, t in enumerate(T, 1):
            try:
                t.result()
            except Full:
                full = True
            if n % 1000 == 0:
                print(n, 'of', len(T), flush=True)
    return not full


def fifty(L, known=V, days=KEEP):
    L = [i for i in dict.fromkeys(L) if not young(known.get(i), days)]
    return [L[i : i + 50] for i in range(0, len(L), 50)]


def videos(L):
    j = youtube(
        'videos',
        part='snippet,status,contentDetails',
        id=','.join(L),
        fields='items(id,snippet(title,channelId,channelTitle),status(embeddable,privacyStatus,uploadStatus),'
        'contentDetails(duration,regionRestriction,contentRating/ytRating))',
    )
    if not j:
        return
    here = {i['id']: i for i in j.get('items', ())}
    for v in L:
        i = here.get(v)
        s, d = (i or {}).get('status', {}), (i or {}).get('contentDetails', {})
        if not i or s.get('privacyStatus') == 'private' or s.get('uploadStatus') not in ('processed', 'uploaded'):
            V[v] = [DAY, 'gone']
            continue
        n = [
            int(x or 0)
            for x in re.fullmatch(r'P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?', d.get('duration') or 'P').groups()
        ]
        far = d.get('regionRestriction') or {}
        where = (
            '-' + ','.join(far['blocked'])
            if far.get('blocked')
            else '+' + ','.join(far['allowed'])
            if 'allowed' in far
            else ''
        )
        state = 'closed' if not s.get('embeddable') else 'age' if d.get('contentRating', {}).get('ytRating') else 'ok'
        t = i['snippet']
        sec = n[0] * 86400 + n[1] * 3600 + n[2] * 60 + n[3]
        V[v] = [DAY, state, sec, where, t['channelId'], t['channelTitle'], t['title']]


def sizes(L):
    j = youtube('channels', part='statistics', id=','.join(L), maxResults=50, fields='items(id,statistics/videoCount)')
    here = {i['id']: int(i['statistics'].get('videoCount', 0)) for i in (j or {}).get('items', ())}
    for c in L:
        Z[c] = [DAY, here.get(c, 0)]


# ---- which songs have none, and what one is worth ----
def worth():
    """A whole song is worth most where a page shows it first: among the best known of its country and year, or of its style, or on a chart."""
    w = {k: pop(k) / 250 for k in media if k in songs}
    by = collections.defaultdict(list)
    for k in w:
        c = arts.get(songs[k]['credits'][0]['artist'], {}).get('country')
        if c:
            by[c, (songs[k].get('released') or {}).get('year') or 0].append(k)
        for g in (media[k].get('g') or ())[:2]:
            by[g].append(k)
    for q, L in by.items():
        for k in heapq.nlargest(40 if isinstance(q, str) else 16 if q[1] else 60, L, key=pop):
            w[k] += 1
    for k in {r['song'] for r in rows('data/links/c/*/*.json') if r.get('song') in w}:
        w[k] += 1
    # three in ten of the well known pieces of the concert hall play whole, and seven or eight in ten of everything else
    for k in w:
        if media[k].get('b') == 'classical' and pop(k) >= 20:
            w[k] = 3 * w[k] + 0.5
    return w


def lacking():
    """{artist: {song}} of the songs without a video that plays."""
    out = collections.defaultdict(set)
    for k, s in songs.items():
        m = media.get(k)
        if m and not s.get('work'):
            L = [v for v in (m.get('yt'), *(m.get('y2') or ()), *N.get(k, ())) if v]
            if not any(judge(k, v) in ('', 'not asked') for v in L):
                for c in s['credits'][:2]:
                    if c['artist'] in arts:
                        out[c['artist']].add(k)
    return out


# ---- which song a title names ----
ASIDES = re.compile(r'[(\[【（]([^()\[\]【】（）]*)[)\]】）]')
CUT = re.compile(r'\s+[-–—―~|:•·/]+\s+|\s*[–—―|•·]+\s*|:\s+|\s+-|-\s+|\s*[「」『』"“”«»]+\s*')
AND = re.compile(r'\s*[,;+]\s*|\s+(?:&|feat\.?|ft\.?|featuring|with|x|and|y|e|et|und|og|och|ja|a|i|и|с)\s+', re.I)
NO_NAME = set(
    'audio video live official lyrics lyrical hd hq album music full song songs topic single remastered clip vinyl stereo mono promo exclusive'.split()
) | {''}


def reader(need):
    """Finds the songs of `need` that a video may be, by its title and its channel."""
    who, side = collections.defaultdict(set), {}
    for a in need:
        side[a] = {}
        for n in names(a) - NO_NAME:
            who[n].add(a)
    for k, s in songs.items():
        for c in s['credits'][:2]:
            if c['artist'] in side:
                for q in keys(s['title']):
                    side[c['artist']].setdefault(q, []).append(k)
    named = lambda x: who.get(key(x), set()) | set().union(*(who.get(key(y), set()) for y in AND.split(x) if y))

    def meant(vt, owner):
        """YouTube's own page for an artist's records gives the bare title. Everybody else writes the artist and the title in some order, with
        something between, and often the album: when two parts are titles of his, nobody can tell which one it is."""
        of = topic(owner)
        if of:
            return {
                k
                for a in who.get(key(of), ())
                if not other_take(vt)
                for q in keys(vt)
                for k in side[a].get(q, ())
                if k in need[a]
            }
        own = who.get(key(re.sub(r'(?i)\s*(?:vevo|official|oficial|officiel|music|tv|channel)\s*$', '', owner)), set())
        said = [x for x in CUT.split(ASIDES.sub(' ', vt)) if x and x.strip()]
        more = [x for y in ASIDES.findall(vt) for x in CUT.split(y) if x and x.strip()]
        by = [named(x) for x in said]
        out = set()
        for a in own.union(*by, *map(named, more)):
            for parts in ([x for x, A in zip(said, by) if a not in A], more):
                T = {
                    q
                    for x in parts
                    for q in (key(x), key(bare(x)))
                    if q in side[a] and q not in NO_NAME and not q.isdigit()
                }
                if T:
                    if len(T) == 1:
                        out.update(k for k in side[a][min(T)] if k in need[a] and not odd(vt, k))
                    break
        return out

    return meant


STAGE = re.compile(
    r'\b(?:big weekend|live lounge|glastonbury|festival|concert|tiny desk|kexp|top of the pops|totp|rockpalast|jools|letterman|kimmel|fallon|'
    r'awards|en concierto|rock am ring|lollapalooza|coachella|sessions?|tour)\b|演唱會|演唱会',
    re.I,
)


@functools.cache
def _odd(t):
    return {norm(m[0]) for x in (ODD, STAGE) for m in x.finditer(FINE.sub('', t))}


def odd(vt, k):
    """Whether a video's title speaks of another take, and the song's own title does not."""
    n = f' {norm(songs[k]["title"])} '
    return any(f' {w} ' not in n for w in _odd(vt))


# ---- what to read ----
def sources(need):
    """Where the videos we know come from: {channel: {artist who lacks songs: how many of his}}, and the names of the channels."""
    of, name = collections.defaultdict(collections.Counter), {}
    for k, s in songs.items():
        m = media.get(k)
        for v in (m.get('yt'), *(m.get('y2') or ())) if m else ():
            r = V.get(v)
            if r and len(r) > 5:
                name[r[4]] = r[5]
                for c in s['credits'][:2]:
                    if c['artist'] in need:
                        of[r[4]][c['artist']] += 1
    return of, name


def ask():
    if not os.environ.get('YOUTUBE_KEY'):
        raise SystemExit('The secret YOUTUBE_KEY is not set.')
    best = sorted((k for k in media if k in songs), key=lambda k: -pop(k))
    n0 = LEFT[0]
    tell = lambda what: print(f'{n0 - LEFT[0]:>6} units  {what}', flush=True)
    try:
        together(videos, fifty(media[k]['yt'] for k in best if media[k].get('yt')))
        tell(f'the videos shown: {collections.Counter(r[1] for r in V.values())}')
        bad = [k for k in best if media[k].get('yt') and judge(k, media[k]['yt'])]
        together(videos, fifty(v for L in ([media[k].get('y2') or () for k in bad], N.values()) for x in L for v in x))
        tell(f'second choices of {len(bad)} songs')
        W, need = worth(), lacking()
        meant = reader(need)
        lack = {a: sorted((W[k] for k in L), reverse=True) for a, L in need.items()}
        of, name = sources(need)
        tell(f'{len(set().union(*need.values()))} songs have none; {len(of)} channels are known')

        def take(v, vt, owner, how):
            """Keeps a video for the songs it may be. Returns what it is worth."""
            got = 0
            for k in meant(vt, owner):
                with LOCK:
                    if v not in N[k] and len(N[k]) < 4:
                        got += W[k] if not N[k] else W[k] / 10
                        N[k][v] = [DAY, how, vt, owner]
            return got

        # searches: YouTube's page for the records of whoever lacks most, or his name where that page is not known yet
        page = {}
        for c, A in of.items():
            for a, n in A.items() if topic(name[c]) else ():
                if key(topic(name[c])) in names(a) and n > page.get(a, ('', 0))[1]:
                    page[a] = (c, n)
        L = []
        for a, w in lack.items():
            c = page.get(a, ('',))[0]
            q = Q.get(c or a)
            if not q or q[1] and not young(q, 0):
                L.append((sum(w[:40]) * (1 if c else 0.4) * (0.5 if q else 1), a, c))
        T = [0, 0, 0]

        def search(x):
            _, a, c = x
            q = Q.get(c or a) or [0, '', 0, 0]
            j = youtube(
                'search',
                0,
                part='snippet',
                type='video',
                videoEmbeddable='true',
                maxResults=50,
                **({'channelId': c, 'order': 'viewCount'} if c else {'q': arts[a]['name'], 'videoCategoryId': '10'}),
                **({'pageToken': q[1]} if q[1] else {}),
                fields='nextPageToken,items(id/videoId,snippet(title,channelTitle))',
            )
            I = [(i['id']['videoId'], i['snippet']) for i in (j or {}).get('items', ())]
            got = sum(
                take(v, html.unescape(t['title']), html.unescape(t['channelTitle']), 'r' if c else 's') for v, t in I
            )
            Q[c or a] = [DAY, (j or {}).get('nextPageToken', ''), int(q[2]) + len(I), round(float(q[3]) + got, 1)]
            T[:] = T[0] + 1, T[1] + len(I), T[2] + got

        try:
            for x in sorted(L, reverse=True)[:98]:
                search(x)
        except Full:
            pass
        tell(f'{T[0]} searches, {T[1]} titles, worth {T[2]:.0f}')

        # uploads
        kept = min(LEFT[0], 300)  # units for looking at what is found
        LEFT[0] -= kept
        try:
            his = collections.Counter()
            for A in of.values():
                his.update(A)
            hope = {
                c: sum(sum(lack[a]) * n / (his[a] + 2) for a, n in A.items())
                for c, A in of.items()
                if not topic(name[c]) and (c not in P or P[c][1])
            }
            top = heapq.nlargest(12000, hope, key=hope.get)
            together(sizes, fifty(top, Z, 100))
            tell(f'the size of {len(top)} channels')

            def rate(c):
                """What the next page of a channel should bring. What we thought before counts as much as three pages read."""
                first = hope[c] / max(1, min(400, int(Z[c][1]) / 50))
                seen, found = (int(P[c][2]) / 50, float(P[c][3])) if c in P else (0, 0)
                return (first * 3 + found) / (3 + seen)

            H = [(-rate(c), c) for c in top if c in Z and int(Z[c][1])]
            heapq.heapify(H)
            more, U = threading.Lock(), [0, 0, 0]

            def read(_):
                while True:
                    with more:
                        if not H or -H[0][0] < 0.04:
                            return
                        c = heapq.heappop(H)[1]
                    p = P.get(c) or [0, '', 0, 0]
                    j = youtube(
                        'playlistItems',
                        part='snippet',
                        playlistId='UU' + c[2:],
                        maxResults=50,
                        **({'pageToken': p[1]} if p[1] else {}),
                        fields='nextPageToken,items/snippet(title,resourceId/videoId)',
                    )
                    if j is None:
                        P[c] = [DAY, '', -1, 0]
                        continue
                    I = [i['snippet'] for i in j.get('items', ())]
                    got = sum(take(i['resourceId']['videoId'], i['title'], name[c], 'u') for i in I)
                    P[c] = [DAY, j.get('nextPageToken', ''), int(p[2]) + len(I), round(float(p[3]) + got, 2)]
                    with more:
                        U[:] = U[0] + 1, U[1] + len(I), U[2] + got
                        if U[0] % 1000 == 0:
                            tell(f'{U[1]} titles, worth {U[2]:.0f}')
                        if P[c][1] and I:
                            heapq.heappush(H, (-rate(c), c))

            together(read, range(8))
            tell(f'{U[0]} pages of uploads, {U[1]} titles, worth {U[2]:.0f}')
        finally:
            LEFT[0] += kept
        together(videos, fifty(v for k in sorted((k for k in N if k in W), key=lambda k: -W[k]) for v in N[k]))
        tell(
            f'{sum(any(not judge(k, v) for v in L) for k, L in N.items() if k in W)} songs have a new video that plays'
        )
    finally:
        save()


# ---- what the answers mean for the library ----
LANDS = dict.fromkeys(
    'IE AU NZ DE AT CH FR BE NL IT ES PT SE NO DK FI PL CZ HU RO GR TR UA IL EG MA SA IN PK BD LK ID PH TH VN MY SG JP KR TW HK BR MX AR CO CL '
    'PE JM NG KE GH ZA'.split(),
    1,
) | {'CA': 9, 'US': 9, 'GB': 4}


@functools.cache
def lands(where):
    """In which of the countries that count a video may be played."""
    far = set(where[1:].split(','))
    return frozenset(LANDS) if not where else frozenset(c for c in LANDS if (c in far) == (where[0] == '+'))


reach = lambda S: sum(LANDS[c] for c in S) / sum(LANDS.values())
WASTE = re.compile(
    r'\b(karaok[eê]|sped up|slowed|nightcore|8d|tutorial|lesson|how to play|drum cam|reaction|a ?cappella|acapella|backing track|bass boosted|'
    r'ringtone|type beat|reverb|teaser|trailer|snippet|shorts|(?:piano|guitar|drum|bass|violin|cello|ukulele|sax\w*|flute|harp|metal|choir) cover)\b|'
    r'カラオケ|伴奏',
    re.I,
)
COVER = re.compile(r'[(\[]([^)\]]*?)\bcover\b(?:ed)?\s*(by\s+[^)\]]+)?', re.I)
close = lambda x: key(x).replace(' ', '')  # "at17" is "At 17", 许嵩 is 許嵩


@functools.cache
def called(k):
    """The names of a song's artists and the forms of its title, as `close` makes them."""
    s = songs[k]
    A = {
        close(x)
        for c in s['credits']
        if (a := arts.get(c['artist']))
        for x in (a['name'], a.get('alias'), *(a.get('also') or ()))
        if x
    }
    T = [
        *halves(s['title']),
        re.sub(r'\s*[(\[][^)\]]*[)\]]\s*$', '', s['title']),
    ]  # "9 PM (Till I Come)" is often just "9 PM"
    return A - {''}, {close(x) for x in T} - {''}


def stranger(k, v):
    """Whether the video is from YouTube's page for the records of an artist whom the song does not name."""
    from rapidfuzz import fuzz

    of = topic(V[v][5])
    if not of or of == 'Release':
        return False
    x, words = close(of), norm(of)
    return not any(n in x or x in n for n in called(k)[0]) and not any(
        fuzz.token_sort_ratio(norm(n), words) >= 78
        for c in songs[k]['credits']
        if (a := arts.get(c['artist']))
        for n in (a['name'], a.get('alias'), *(a.get('also') or ()))
        if n
    )


@functools.cache
def everybody():
    """{name: who is called that} of the singers and players in the library, and {artist: other names of his, of his bands and their members}."""
    who, kin = collections.defaultdict(set), collections.defaultdict(set)
    known = json.load(open(REPO + '/data/known_as.json', encoding='utf-8'))
    other = set(known['other'])
    lands = {close(c['name']) for c in json.load(open(REPO + '/data/countries.json', encoding='utf-8'))}
    for a, r in arts.items():
        for x in (r['name'], r.get('alias'), *(r.get('also') or ())) if a not in other else ():
            if x and len(close(x)) > 2 and close(x) not in lands:
                who[close(x)].add(a)
    for r in rows('data/people/*.json'):
        kin[r['artist']] = {close(x[0]) for x in (*r.get('bands', ()), *r.get('members', ()))}
    for a, L in known['as'].items():
        kin[a].update(L)
    for s in songs.values():
        A = [c['artist'] for c in s['credits']]
        for a in A if 1 < len(A) < 6 else ():
            kin[a].update(close(arts[b]['name']) for b in A if b != a and b in arts)
    return who, kin


# the names of films stand where others write the singer
FILMS = re.compile(
    r'(?i)t-series|zee music|sony ?music ?(?:india|south)|yrf|saregama|think music|tips (?:official|music)|eros now|venus|ishtar|aditya music|lahari|'
    r'goldmines|shemaroo|speed records|times music|muzik247|mango music|hindi songs|bollywood'
)
is_title = lambda x, T: close(x) in T or any(len(t) > 7 and t in close(x) for t in T)


def another(k, v):
    """Whether the title of a video names another singer whom the library knows, and nobody of the song's own: "The Corrs - Dreams" is not
    Fleetwood Mac. The song's singer may be there in another spelling, under another name, by a band he was in, or with somebody he sings with."""
    from rapidfuzz import fuzz

    name, vt = V[v][5], V[v][6]
    if topic(name) or FILMS.search(name):
        return False
    A, T = called(k)
    hay, text = close(vt) + ' ' + close(name), f'{norm(vt)} {norm(name)}'
    if any(n in hay for n in A):
        return False
    ours = [c['artist'] for c in songs[k]['credits'] if c['artist'] in arts]
    spelt = [norm(x) for a in ours for x in (arts[a]['name'], arts[a].get('alias'), *(arts[a].get('also') or ())) if x]
    if any(fuzz.partial_ratio(n, text) >= 80 if len(n) > 4 else f' {n} ' in f' {text} ' for n in spelt):
        return False
    who, kin = everybody()
    flat = FINE.sub(' ', vt)
    aside = any(is_title(x, T) for x in ASIDES.findall(flat))  # "Queen - Evolution (Heaven For Everyone)"
    said = {}  # as it is compared: as it is written
    for part in ASIDES.sub(' ', flat).split('|'):  # what stands behind a "|" is a film, its actors or a label
        L = [x for x in CUT.split(part) if x and x.strip()]
        if aside or any(is_title(x, T) for x in L):
            # many a word is the name of some band: one word counts only before a dash, "Madonna - I Want You"
            said |= {
                close(x): norm(x)
                for x in L
                if not is_title(x, T)
                and key(x) not in NO_NAME
                and (' ' in x.strip() or re.match(r'\s*' + re.escape(x) + r'\s*[-–—:"“]', part))
            }
        whole = close(part)  # "The Ramones-Baby I Love You": the name stands right before or after the title
        said |= {x: x for t in T if len(t) > 5 and t in whole for x in whole.split(t, 1) if len(x) > 7}
    words = [set(n.split()) - {'the', 'and', 'his', 'orchestra'} for n in spelt]
    for x, n in said.items():
        W = set(n.split()) - {'the', 'and', 'his', 'orchestra'}
        if (
            any(x in kin[a] for a in ours)
            or any(x in y for y in A if len(x) > 3)
            or any(W <= o or o <= W for o in words if W and o)
        ):
            return False
    return any(x in who and not who[x] & set(ours) for x in said)


def known_as():
    """data/known_as.json: under which names of others here a singer is known, too, by MusicBrainz's aliases and by what it says of who is who.
    Avicii is Tim Bergling, and Beast were called Highlight later. And who is no singer: a film, a game, a figure in one."""
    ours = {r['mb']: a for a, r in arts.items() if r.get('mb')}
    who = collections.defaultdict(set)
    for a, r in arts.items():
        who[close(r['name'])].add(a)
    num, name, other = {}, {}, []
    for l in open(DUMP + 'artist', encoding='utf-8'):
        r = l.rstrip('\n').split('\t')
        name[r[0]] = r[2]
        if r[1] in ours:
            num[r[0]] = ours[r[1]]
            if r[10] in ('3', '4'):
                other.append(ours[r[1]])
    out = collections.defaultdict(set)
    add = lambda a, x: who.get(x, set()) - {a} and out[a].add(x)
    for l in open(DUMP + 'artist_alias', encoding='utf-8'):
        r = l.split('\t', 3)
        if r[1] in num:
            add(num[r[1]], close(r[2]))
    kind = {}
    for l in open(DUMP + 'link_type', encoding='utf-8'):
        r = l.split('\t')
        if r[4] == r[5] == 'artist' and r[6] in ('is person', 'artist rename', 'subgroup', 'collaboration', 'founder'):
            kind[r[0]] = r[6]
    link = {r[0] for r in (l.split('\t', 2) for l in open(DUMP + 'link', encoding='utf-8')) if r[1] in kind}
    for l in open(DUMP + 'l_artist_artist', encoding='utf-8'):
        r = l.rstrip('\n').split('\t')
        if r[1] in link:
            for x, y in ((r[2], r[3]), (r[3], r[2])):
                if x in num and y in name:
                    add(num[x], close(name[y]))
    with open(REPO + '/data/known_as.json', 'w', encoding='utf-8') as f:
        json.dump(
            {
                'note': re.sub(r'\s+', ' ', known_as.__doc__),
                'as': {a: sorted(L) for a, L in sorted(out.items())},
                'other': sorted(other),
            },
            f,
            ensure_ascii=False,
            indent=0,
        )
    print(len(out), 'singers have a name of somebody else here,', len(other), 'are no singers')


WRONG = {(r['song'], r['video']) for r in json.load(open(REPO + '/data/wrong_video.json', encoding='utf-8'))['videos']}


def judge(k, v):
    """Why this video should not stand for this song, or ''."""
    from rapidfuzz import fuzz

    r = V.get(v)
    if not r:
        return 'not asked'
    if (k, v) in WRONG:
        return 'by hand'
    if r[1] != 'ok':
        return r[1]
    s, sec, name, vt = songs[k], int(r[2]), r[5], r[6]
    if reach(lands(r[3])) < 0.3:
        return 'nowhere'
    A, T = called(k)
    own, hay = {close(x) for x in halves(vt)}, close(vt) + ' ' + re.sub(r'\W+', '', norm(vt)) + ' ' + close(name)
    if topic(name) and own & T:
        return ''  # a duet stands on the page of the one named first
    if topic(name) and stranger(k, v) or another(k, v):
        return 'somebody else'
    if sec > 1200 and not s.get('work') and media[k].get('b') != 'classical' and not any(t in hay for t in T):
        return 'an album'
    if sec < 35:
        return 'a piece'
    if not any(t in hay for t in T):
        rest = close(vt)
        for n in A:
            rest = rest.replace(n, ' ')
        if all(
            latin(t) == latin(rest) for t in T
        ):  # 全力少年 may be "Zenryoku Syounen": where the scripts differ nobody can tell
            if max(fuzz.partial_ratio(t, rest) for t in T or ('',)) < 50 or not any(
                n in hay for n in A if len(n) > 2 or not latin(n)
            ):
                return 'another song'
    m, c = WASTE.search(vt), COVER.search(vt)
    if (
        m
        and norm(m[0])
        not in f'{norm(s["title"])} {" ".join(norm(arts[c["artist"]]["name"]) for c in s["credits"] if c["artist"] in arts)}'
    ):
        return 'another take'
    if (
        c
        and not any(n in close(name) for n in A)
        and (  # on the channel of the one who sings it, "(his cover)" is the song itself
            any(n in close(c[1]) for n in A) or c[2] and not any(n in close(c[2]) or close(c[2][3:]) in n for n in A)
        )
    ):
        return 'another take'
    return ''


def order(k, L):
    """The videos that may stand for a song, the best first: one that plays in North America and most other places, the take that the song is,
    by the artist it names, and then the order they came in. The second is one that plays where the first does not, if there is one: the
    page goes on to it by itself."""
    L = [v for v in dict.fromkeys(L) if not judge(k, v)]
    if not L:
        return []
    S = {v: lands(V[v][3]) for v in L}
    of = {v: (not topic(V[v][5]) and odd(V[v][6], k), stranger(k, v)) for v in L}
    first = min(L, key=lambda v: (not {'CA', 'US'} <= S[v] or reach(S[v]) < 0.7, of[v], L.index(v)))
    rest = sorted((v for v in L if v != first), key=lambda v: (-round(reach(S[v] - S[first]), 1), of[v], L.index(v)))
    return [first, *rest[:2]]


def main():
    n, ex = collections.Counter(), collections.defaultdict(list)
    used = {m['yt'] for m in media.values() if m.get('yt')}
    for k, m in media.items():
        old, two = m.get('yt'), m.get('y2') or []
        if k not in songs or old and old not in V:
            continue
        why = judge(k, old) if old else 'none'
        found = sorted((v for v in N.get(k, ()) if v not in used), key=lambda v: 'rus'.index(N[k][v][1]))
        new = order(k, [*([old] if old else []), *two, *found])
        late = [v for v in two if v not in V]  # never asked about, because the first one plays
        m['y2'] = [*new[1:], *late][:2] if new else []
        if not m['y2']:
            del m['y2']
        if (new[0] if new else None) == old:
            continue
        n[f'{why or "plays in fewer countries":<26}{"another" if new else "no other"}' if old else 'had none'] += 1
        if new:
            m['yt'] = new[0]
            used.add(new[0])
        else:
            del m['yt']
        name = lambda v: ' | '.join((V.get(v) or [''] * 7)[5:7]) or '-'
        who = arts[songs[k]['credits'][0]['artist']]['name']
        ex[why].append((pop(k), songs[k]['title'], '/', who, '::', name(old), '->', name(new[0] if new else None)))
    for w, c in n.most_common():
        print(f'{c:>7} {w}')
    print(sum(1 for m in media.values() if m.get('yt')), 'songs have a video')
    import random

    random.seed(3)
    for why, L in ex.items():
        L.sort(key=lambda x: -x[0])
        print('##', why or 'plays in fewer countries', len(L))
        for x in L if why in sys.argv else L[:14] + random.sample(L[14:], min(16, len(L[14:]))):
            print('   ', *x)
    if 'write' in sys.argv:
        by = collections.defaultdict(list)
        for m in media.values():
            by[m['song'][2]].append(m)
        for b, L in by.items():
            dump(f'{REPO}/data/media/{b}.json', sorted(L, key=lambda m: m['song']))
        # step 25 keeps what YouTube has confirmed and leaves out what it refused
        with open(os.path.join(CACHE, 'yt_ok.jsonl'), 'a', encoding='utf-8') as g:
            for v, r in V.items():
                fine = r[1] == 'ok' and reach(lands(r[3])) >= 0.3
                j = (
                    {'v': v, 's': 200, 't': r[6], 'a': r[5]}
                    if fine
                    else {'v': v, 's': {'gone': 404, 'closed': 401}.get(r[1], 403)}
                )
                g.write(json.dumps(j, ensure_ascii=False) + '\n')


if __name__ == '__main__':
    ask() if 'ask' in sys.argv else known_as() if 'names' in sys.argv else main()
