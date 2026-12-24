"""One record per artist and per song. Run before 20_integrate.py.
Artists that MusicBrainz knows as one (鄧麗君, Teresa Teng, テレサ・テン) become one record; the name a song was credited
under is kept on the credit where it says more than the artist's name does ("Prince and The Revolution").
Songs with the same artists and the same title, or the same MusicBrainz recording, become one; their list entries follow.
Add --apply to write; without it the script only reports."""

import sys, collections
from common import *
from rapidfuzz import fuzz

APPLY = '--apply' in sys.argv
songs = {r['id']: r for r in rows('data/songs/*.json') if r.get('added') != 'catalogue'}
arts = {r['id']: r for r in rows('data/artists/*.json')}
notes = {
    k
    for k, s in songs.items()
    if s['credits'] and NOTE.search(s['title']) and arts[s['credits'][0]['artist']]['name'] == s['title']
}
for k in notes:
    del songs[k]
print('notes read as songs', len(notes))
mb_of = {
    **{a: r['mb'] for a, r in arts.items() if r.get('mb')},
    **{j['id']: j['mb'] for j in matched()},
}
rec = {j['s']: j.get('mb') for j in lines('songs_mb.jsonl')}
yr = {j['s']: j.get('y') for j in lines('songs_mb.jsonl')}
mbname = {}
for l in open(os.path.join(CACHE, 'mb_artist_country.tsv'), encoding='utf-8'):
    r = l.split('\t')
    mbname[r[1]] = r[2]


# ---- an artist a chart page names in its own way, "Southern All Stars" for サザンオールスターズ, is the one the catalogue has under
# that other name: when only one bears it and it is long enough to be nobody else's, or when the chart is of the artist's own country ----
def bare(x):
    x = re.sub(r'["“”„«»][^"“”„«»]{1,20}["“”„«»]', ' ', x or '')  # Israel "IZ" Kamakawiwoʻole
    return re.sub(r'[ʻʼ‘’\'` ]', '', norm(x))


alias = collections.defaultdict(set)
for m, x in mbname.items():
    alias[bare(x)].add(m)
KEPT = json.load(open(os.path.join(CACHE, 'c1_artists.json')))
nr = {v[0]: m for m, v in KEPT.items()}
for l in open(DUMP + 'artist_alias', encoding='utf-8'):
    r = l.split('\t', 3)
    if int(r[1]) in nr:
        alias[bare(r[2])].add(nr[int(r[1])])
from_ = {m: v[2] for m, v in KEPT.items()}
home = collections.defaultdict(collections.Counter)  # artist -> the countries whose charts name them
main_ = {k: s['credits'][0]['artist'] for k, s in songs.items() if s['credits']}
for r in rows('data/links/c/*/*.json'):
    if r['song'] in main_:
        home[main_[r['song']]][r['scope'].split(':')[1]] += 1
told = []
for a, r in arts.items():
    if (
        a in mb_of
        or r.get('added') == 'catalogue'
        or norm(r['name']) in ('various artists', 'unknown', 'unknown artist', '群星')
    ):
        continue
    b = bare(r['name'])
    L = {m for m in alias.get(b, ()) if m in from_}
    near = {m for m in L if home[a][from_[m]]}
    m = (
        next(iter(near))
        if len(near) == 1
        else next(iter(L))
        if len(L) == 1 and (len(b) > 9 or (' ' in r['name'].strip() and len(b) > 6))
        else None
    )
    if m:
        mb_of[a] = r['mb'] = m  # step 20 goes by it
        told.append(f'{r["name"]} = {KEPT[m][1]}')
print('known by another name', len(told), told[:40])
n = collections.Counter(c['artist'] for s in songs.values() for c in s['credits'])
G = collections.defaultdict(list)
for a in arts:
    if a in mb_of and arts[a].get('added') != 'catalogue':
        G[mb_of[a]].append(a)
caps = lambda t: len(re.sub(r'[^A-Za-zÀ-ɏ]', '', t)) > 3 and t == t.upper()
fixed = collections.Counter()
for a, r in arts.items():  # names shouted by a chart page take the catalogue's spelling
    m = mbname.get(mb_of.get(a), '')
    if caps(r['name']) and m and norm(m) == norm(r['name']) and not caps(m):
        r['name'] = m
        fixed['artist names'] += 1
rt = {j['s']: j.get('t') or '' for j in lines('songs_mb.jsonl')}


def small(t):
    """Capitals to title case: only for titles of two words or more, where no better spelling is known."""
    o = []
    for i, w in enumerate(t.lower().split(' ')):
        b = re.sub(r'\W', '', w)
        o.append(
            w
            if i and b in SMALL
            else w.upper()
            if b in KEEPC
            else re.sub(r'^(\W*)(\w)', lambda q: q[1] + q[2].upper(), w)
        )
    return ' '.join(o)


SMALL = set(
    'a an the and but or of in on at to for with by from vs feat de la el le les du des et y en un una di da do'.split()
)
KEEPC = set('dj mc usa uk nyc ok tv ii iii iv dna abc lsd ymca bmw suv fm am ufo'.split())
for k, s in songs.items():
    if not caps(s['title']):
        continue
    m = rt.get(k, '')
    if m and key(m) == key(s['title']):
        if not caps(m):
            s['title'] = m if '(' in m or '(' not in s['title'] else small(s['title'])
            fixed['song titles'] += 1
    elif len(s['title'].split()) > 1 and latin(s['title']):
        s['title'] = small(s['title'])
        fixed['song titles by rule'] += 1
print('capitals', dict(fixed))
# ---- one credit, several artists: "EMINEM +RIHANNA", "黃耀明、林憶蓮", "SpotemGottem featuring Pooh Shiesty" ----
n = collections.Counter(c['artist'] for s in songs.values() for c in s['credits'])
by = collections.defaultdict(list)
for a, r in arts.items():
    for x in {norm(r['name']), norm(r.get('alias', ''))} - {''}:
        by[x].append(a)
KEEP = json.load(open(os.path.join(CACHE, 'c1_artists.json')))
num = {v[0]: m for m, v in KEEP.items()}
inv = collections.defaultdict(list)
other = collections.defaultdict(set)
for a, m in mb_of.items():
    if a in arts:
        inv[m].append(a)
for l in open(DUMP + 'artist_alias', encoding='utf-8'):
    r = l.rstrip('\n').split('\t')
    if int(r[1]) in num:
        other[norm(r[2])].add(num[int(r[1])])
CJK = re.compile(r'[\u3400-\u9fff\uac00-\ud7af]')


def half(x):
    if CJK.search(x) and re.search(r'[A-Za-z]{2}', x):
        for part in (
            ''.join(re.findall(r'[\u3400-\u9fff\uac00-\ud7af]+', x)),
            ' '.join(re.findall(r"[A-Za-z][A-Za-z.' -]+", x)).strip(),
        ):
            L = [a for a in by.get(norm(part), []) if a in mb_of]
            sure = (
                CJK.search(part) or len(part) > 5 or f'({part})' in x
            )  # a short Latin name alone may be someone else's
            if len(part) > 1 and L and sure:
                return max(L, key=lambda a: n[a])
    return None


def who(x, new=False):
    """The artist a name means: ours, or one MusicBrainz knows by another name, or the half of "JULIA吳卓源" that is known."""
    k = norm(x)
    if by.get(k):
        a = max(by[k], key=lambda a: (a in mb_of, n[a]))
        return a if a in mb_of else half(x) or a
    if len(other.get(k, ())) == 1:
        m = next(iter(other[k]))
        if inv.get(m):
            return max(inv[m], key=lambda a: n[a])
    if half(x):
        return half(x)
    if new and k:
        a = new_id('a', 'name', k)
        arts.setdefault(a, {'id': a, 'name': x.strip()})
        by[k].append(a)
        return a
    return None


GUEST = re.compile(r'\s*[\(\[]?\b(?:featuring\s|feat\.\s*|feat\s|ft\.\s*|ft\s|duet with\s|with\s|vs\.?\s)\s*', re.I)
SURE = re.compile(r'\s*(?:、|；|;|＋|\+)\s*')
MAYBE = re.compile(r'\s*(?:,|，|/|＆|&|\band\b|\by\b|\bog\b|\boch\b|\bund\b|\bet\b|\sו\s|\s[x×]\s)\s*', re.I)
BAND = re.compile(
    r'\b(orchest|orquesta|band|boys|girls|ensemble|choir|chorus|group|grupo|conjunto|his|her|friends|family|brothers|sisters|the|party|troupe|company|singers|players|musicians)\b',
    re.I,
)


def parts(name, me=None):
    """[(artist, role)] when a name holds several artists, else None."""
    out = []
    for i, g in enumerate(x.strip(' ]') for x in GUEST.split(name)):
        if g.count(')') > g.count('('):
            g = g.rstrip(')')
        g = re.sub(r'(?:סולן|סולנית|סולנים)\s*:\s*', '', g)  # Hebrew lists name the singer of a troupe as "soloist:"
        if not g:
            continue
        for h in SURE.split(g):
            if not h.strip():
                continue
            if who(h) and who(h) != me:
                out.append((who(h), i))
                continue
            P = [x for x in MAYBE.split(h) if x.strip()]
            k = sum(bool(who(x)) for x in P)
            if len(P) > 1 and (
                k == len(P)
                or (k and k >= len(P) / 2 and (CJK.search(h) or (',' in h and not BAND.search(h))))
                # "Elton John & Alessandro Safina": one is well known, and nobody goes by the two names together
                or (not BAND.search(h) and any(who(x) in mb_of and n[who(x)] >= 3 for x in P))
            ):
                out += [(who(x, True), i) for x in P]
            else:
                out.append((who(h, True), i))
    out = list(dict((a, (a, i)) for a, i in reversed(out) if a).values())[::-1]
    return out if len(out) > 1 else None


# Some charts name everyone who sang a hit there, "The Beatles/Los Tammys": the song is that of the first one known for it, or of the
# first one named. Where a service knows the name as it stands ("Miksu/Macloud") it stays.
TK = collections.defaultdict(set)
for s in rows('data/songs/*.json'):
    for c in s['credits']:
        TK[c['artist']] |= set(keys(s['title']))
heard_ = {m['song'] for m in rows('data/media/*.json') if m.get('prev') or m.get('dz')}
sung = 0
for k, s in songs.items():
    a = s['credits'][0]['artist'] if len(s['credits']) == 1 else None
    name = arts[a]['name'] if a else ''
    P = [x.strip() for x in name.split('/') if len(x.strip()) > 2]
    if len(P) < 2 or a in mb_of:
        continue
    w = next((w for w in map(who, P) if w and w != a and TK[w] & set(keys(s['title']))), None)
    if not w and k not in heard_:
        w = who(P[0], True)
    if w and w != a:
        s['credits'] = [{'artist': w, 'role': 'main'}]
        s['credit_text'] = name
        sung += 1
print('several singers of one hit, filed under the first', sung)
n = collections.Counter(c['artist'] for s in songs.values() for c in s['credits'])
split = {}
same_as = {}
for a, r in list(arts.items()):
    if (
        r.get('added') == 'catalogue'
        or a not in n
        or (a in mb_of and norm(mbname.get(mb_of[a], '')) == norm(r['name']))
    ):
        continue
    if a in mb_of:  # matched by its first name only: "Shakira & Burna Boy"
        P = (
            parts(r['name'], a)
            if (GUEST.search(r['name']) or MAYBE.search(r['name']) or SURE.search(r['name']))
            else None
        )
        if P and all(x in mb_of and x != a for x, _ in P) and len({mb_of[x] for x, _ in P}) == len(P):
            split[a] = P
        continue
    if GUEST.search(r['name']) or SURE.search(r['name']) or MAYBE.search(r['name']):
        P = parts(r['name'], a)
        if P and a not in [x for x, _ in P]:
            split[a] = P
            continue
    w = half(r['name'])
    if w and w != a:
        same_as[a] = w
for s in songs.values():
    if any(c['artist'] in split or c['artist'] in same_as for c in s['credits']):
        C = []
        for c in s['credits']:
            if c['artist'] in split:
                s.setdefault('credit_text', arts[c['artist']]['name'])
                C += [{'artist': x, 'role': 'featured' if i else c['role']} for x, i in split[c['artist']]]
            else:
                C.append({**c, 'artist': same_as.get(c['artist'], c['artist'])})
        s['credits'] = list({c['artist']: c for c in reversed(C)}.values())[::-1]
for s in songs.values():  # whoever is credited by hand is kept as a record of our own
    for c in s['credits']:
        arts[c['artist']].pop('added', None)
print(
    'credits split',
    len(split),
    'two spellings joined',
    len(same_as),
    [(arts[a]['name'], arts[w]['name']) for a, w in list(same_as.items())[:30]],
    [(arts[a]['name'], [arts[x]['name'] for x, _ in P]) for a, P in list(split.items())[:: max(1, len(split) // 40)]],
)
# ---- an artist without a match whose name is another name of one we have: 周璇 and Zhou Xuan, 罗大佑 and Lo Ta-yu ----
n = collections.Counter(c['artist'] for s in songs.values() for c in s['credits'])
T_ = collections.defaultdict(set)
tight = lambda x: key(x).replace(' ', '')
for s in songs.values():
    for c in s['credits']:
        T_[c['artist']] |= {k.replace(' ', '') for k in keys(s['title'])}
known = {m for a, m in mb_of.items() if a in n}
idx = collections.defaultdict(set)
numof = {}
for l in open(DUMP + 'artist', encoding='utf-8'):
    r = l.split('\t', 3)
    if r[1] in known:
        numof[int(r[0])] = r[1]
        idx[tight(r[2])].add(r[1])
for l in open(DUMP + 'artist_alias', encoding='utf-8'):
    r = l.split('\t', 4)
    if int(r[1]) in numof:
        idx[tight(r[2])].add(numof[int(r[1])])
idx.pop('', None)
cand = {}
for a, r in arts.items():
    if a in mb_of or a not in n or r['name'].startswith('Various'):
        continue
    L = set().union(*[idx.get(tight(x), set()) for x in halves(r['name']) + halves(r.get('alias') or '')])
    if len(L) == 1:
        cand[a] = next(iter(L))
# the name alone is not proof: at least one of our titles must be among that artist's recordings, unless it is the same name written
# with other characters, or nobody else on MusicBrainz goes by it
WN = {tight(x) for a in cand for x in halves(arts[a]['name'])}
bear = collections.defaultdict(set)
for f, i, j in (('artist', 0, 2), ('artist_alias', 1, 2)):
    for l in open(DUMP + f, encoding='utf-8'):
        r = l.split('\t', 4)
        q = tight(r[j]) if len(r[j]) < 60 else ''
        if q in WN:
            bear[q].add(r[i])
only = lambda a: any(
    len(bear[tight(x)]) == 1 and len(tight(x)) > (5 if latin(x) else 2) for x in halves(arts[a]['name'])
)
back = {m: i for i, m in numof.items()}
need = {back[m] for m in cand.values()}
cr = collections.defaultdict(set)
have = collections.defaultdict(set)
for l in open(DUMP + 'artist_credit_name', encoding='utf-8'):
    r = l.split('\t', 4)
    if int(r[2]) in need:
        cr[r[0]].add(numof[int(r[2])])
for l in open(DUMP + 'recording', encoding='utf-8'):
    r = l.split('\t', 4)
    if r[3] in cr:
        for m in cr[r[3]]:
            have[m] |= {k.replace(' ', '') for k in keys(r[2])}
alike = lambda a, m: not latin(arts[a]['name']) and tight(arts[a]['name']) == tight(mbname.get(m, ''))
# read by the lead on 23 December 2026: our titles for these are the romanised names of songs of theirs ("Jiang Nan" is 江南)
SEEN = {
    'Zhou Xuan',
    'JJ Lin',
    'Mayday',
    'Sung Si-kyung',
    'Kan',
    'DDT',
    'Agatha Christie',
    'J. Arie',
    'Tuki',
    'Eito',
    'Kara',
    'China Dolls',
    'Tokio',
    'W-inds',
    'The Blue Hearts',
    'Yolka',
    'Marinella',
    'Tube',
    'The Peanuts',
    'Kino',
    'Samul Nori',
}
joined = {a: m for a, m in cand.items() if arts[a]['name'] in SEEN or T_[a] & have[m] or alike(a, m) or only(a)}
mb_of.update(joined)
print(
    'another name of an artist we have',
    len(joined),
    'not proved',
    [(arts[a]['name'], mbname.get(m)) for a, m in cand.items() if a not in joined],
)
G = collections.defaultdict(list)
for a in arts:
    if a in mb_of and arts[a].get('added') != 'catalogue':
        G[mb_of[a]].append(a)
to = {}
odd = []
for m, L in G.items():
    if len(L) < 2:
        continue
    M = norm(mbname.get(m, ''))
    L.sort(
        key=lambda a: (
            -(
                n[a]
                + 3 * (norm(arts[a]['name']) == M)
                + 2 * latin(arts[a]['name'])
                + 50 * (arts[a]['name'] == mbname.get(m) and latin(M))
            ),
            a,
        )
    )
    k = L[0]
    for a in L[1:]:
        to[a] = k
        x, y = norm(arts[k]['name']), norm(arts[a]['name'])
        if latin(x) and latin(y) and fuzz.token_set_ratio(x, y) < 70:
            odd.append((arts[k]['name'], arts[a]['name'], mbname.get(m)))
print('artists', len(arts), 'folded into another', len(to))
print('least alike:', len(odd), odd[:60])
# ---- one song under a romanised title and under its own: "Qing Hua Ci" is 青花瓷 ----
from roman import roman, loose, plain, bones, bones_of, script

lead = lambda s: to.get(s['credits'][0]['artist'], s['credits'][0]['artist']) if s['credits'] else ''
home = {}
for l in open(os.path.join(CACHE, 'mb_artist_country.tsv'), encoding='utf-8'):
    r = l.split('\t')
    home[r[1]] = r[3]
OWN = collections.defaultdict(dict)  # artist -> their titles in their own script, with how often each was released
gidn = {v[0]: m for m, v in KEEP.items()}
mine_ = {mb_of[a] for a in arts if a in mb_of and not latin(mbname.get(mb_of[a], ''))}
for j in lines('c2_titles.jsonl'):
    m = gidn.get(j[0])
    if m in mine_ and not latin(j[2]) and '(' not in j[2]:
        OWN[m][j[2]] = max(OWN[m].get(j[2], 0), j[3])
for s in songs.values():
    m = mb_of.get(lead(s))
    if m in mine_ and not latin(s['title']) and len(halves(s['title'])) > 1:
        OWN[m].setdefault(next(h for h in halves(s['title'])[1:] if not latin(h)), 1)
renamed = []
for k, s in songs.items():
    m = mb_of.get(lead(s))
    t = s['title']
    if m not in OWN or not latin(t):
        continue
    best = (0, 0, '')
    for o, c in OWN[m].items():
        q = script(o)
        if q in ('ar', 'he'):
            a, b = bones_of(o), bones(t).replace('j', 'g')
            b = b.replace('f', 'p') if q == 'he' else b
            v = 100 if a == b and len(a) > 2 else 0
        else:
            a, b = loose(roman(o, home.get(m, '')), q), loose(plain(re.sub(r'\(.*?\)', '', t)), q)
            v = fuzz.ratio(a, b) if len(b) > 3 else 0
            if v < (92 if len(b) < 9 else 86):
                v = 0
        best = max(best, (v, c, o))
    if best[0]:
        renamed.append((t, best[2], arts[lead(s)]['name'], round(best[0])))
        s['title'] = (
            best[2] if home.get(m) in ('CN', 'TW', 'HK', 'SG') else f'{best[2]} ({t})' if '(' not in t else best[2]
        )
print('romanised titles given their own', len(renamed))
print(renamed)


def credit(c):
    a = c['artist']
    k = to.get(a)
    if not k:
        return c
    x, y = arts[k]['name'], arts[a]['name']
    o = {**c, 'artist': k}
    if latin(y) and norm(x) != norm(y) and len(norm(y)) > len(norm(x)) + 2 and latin(x):
        o['as'] = y
    return o


C2 = {k: [credit(c) for c in s['credits']] for k, s in songs.items()}
links = collections.Counter()
hand = set()
for r in rows('data/links/c/*/*.json'):
    links[r['song']] += 1
for r in rows('data/links/g/*.json'):
    if r.get('song'):
        links[r['song']] += 3
        hand.add(r['song'])
B = collections.defaultdict(list)
T = collections.defaultdict(list)
for k, s in songs.items():
    A = {c['artist'] for c in C2[k]}
    # "平凡之路 (Pingfan zhi lu)" is 平凡之路: the half in its own script counts, the reading does not, since two titles can share one
    for t in {key(s['title'])} | {key(h) for h in halves(s['title'])[1:] if not latin(h)}:
        T[t].append(k)
        for a in A:
            B[(a, t)].append(k)
par = {}


def root(k):
    while par.get(k, k) != k:
        k = par[k]
    return k


def join(a, b):
    a, b = root(a), root(b)
    if a != b:
        par[b] = a


for (a, t), L in B.items():
    if len(L) < 2 or not t:
        continue
    for i, x in enumerate(L):
        for y in L[i + 1 :]:
            X, Y = {c['artist'] for c in C2[x]}, {c['artist'] for c in C2[y]}
            M1, M2 = ({c['artist'] for c in C2[q] if c['role'] == 'main'} for q in (x, y))
            if X <= Y or Y <= X or M1 == M2:  # same artists, or one list names a guest the other leaves out
                y1, y2 = [(songs[q].get('released') or {}).get('year') or yr.get(q) for q in (x, y)]
                if X != Y and y1 and y2 and abs(y1 - y2) > 6:
                    continue  # a later version with a guest is another recording
                if X != Y and any(
                    z not in (x, y) and Z.isdisjoint(min(X, Y, key=len)) and Z < max(X, Y, key=len)
                    for z in T.get(t, ())
                    for Z in [{c['artist'] for c in C2[z]}]
                ):
                    continue  # two artists charted with the same song, and the list names both
                join(x, y)
# titles in Arabic, Persian and Hebrew are romanised in every way there is: compare them without vowels
Q = collections.defaultdict(list)
alike_ = []
for k, s in songs.items():
    m = mb_of.get(to.get(s['credits'][0]['artist'], s['credits'][0]['artist'])) if s['credits'] else None
    if m not in mine_ or script(mbname.get(m, '')) not in ('ar', 'he'):
        continue
    for h in halves(s['title'])[-2:] if len(halves(s['title'])) > 1 else [s['title']]:
        b = bones_of(h) or bones(h).replace('j', 'g')
        if script(mbname[m]) == 'he':
            b = b.replace('f', 'p')
        if len(b) > 2:
            Q[(m, b)].append(k)
for L in Q.values():
    for y in dict.fromkeys(L[1:]):
        if y != L[0] and root(y) != root(L[0]):
            alike_.append((songs[L[0]]['title'], songs[y]['title']))
            join(L[0], y)
print('the same but for the vowels', len(alike_), alike_)
R = collections.defaultdict(list)
for k in songs:
    if rec.get(k):
        R[rec[k]].append(k)
for m, L in R.items():
    for y in L[1:]:
        if {c['artist'] for c in C2[L[0]]} & {c['artist'] for c in C2[y]} and fuzz.ratio(
            key(songs[L[0]]['title']), key(songs[y]['title'])
        ) > 60:
            join(L[0], y)
sets = collections.defaultdict(list)
for k in songs:
    sets[root(k)].append(k)
same = {}
ex = []
for L in sets.values():
    if len(L) < 2:
        continue
    L.sort(key=lambda k: (k not in hand, not (songs[k].get('released') or {}).get('check'), -len(C2[k]), -links[k], k))
    k = L[0]
    for x in L[1:]:
        same[x] = k
    ex.append(
        [
            (
                songs[x]['title'],
                ', '.join(arts[c['artist']]['name'] for c in songs[x]['credits'] if c['artist'] in arts),
                (songs[x].get('released') or {}).get('year'),
            )
            for x in L
        ]
    )
print('songs', len(songs), 'folded into another', len(same))
import random

random.seed(4)
for e in random.sample(ex, min(30, len(ex))):
    print(' ', e)
if not APPLY:
    sys.exit()
for k, s in songs.items():
    s['credits'] = C2[k]
for x, k in same.items():
    a, b = songs[k], songs[x]
    ra, rb = a.get('released') or {}, b.get('released') or {}
    if not ra.get('year') or (not ra.get('check') and rb.get('year') and (rb.get('check') or rb['year'] < ra['year'])):
        a['released'] = rb or ra
    if not a.get('genre') and b.get('genre'):
        a['genre'] = b['genre']
        a['genre_basis'] = b.get('genre_basis', '')
    if a.get('released') == {}:
        a.pop('released')
keep = [s for k, s in songs.items() if k not in same]
S = collections.defaultdict(list)
for s in keep:
    S[s['id'][2]].append(s)
for k, L in S.items():
    dump(f'{REPO}/data/songs/{k}.json', sorted(L, key=lambda r: r['id']))
left = {c['artist'] for s in keep for c in s['credits']} | {
    to.get(x, x)
    for r in json.load(open(REPO + '/data/releases.json', encoding='utf-8'))
    for c in r['credits']
    for x in [c['artist'] if isinstance(c, dict) else c]
}
S = collections.defaultdict(list)
for a, r in arts.items():
    if a in left and a not in to and r.get('added') != 'catalogue':
        S[a[2]].append(r)
for k, L in S.items():
    dump(f'{REPO}/data/artists/{k}.json', sorted(L, key=lambda r: r['id']))
rel = json.load(open(REPO + '/data/releases.json', encoding='utf-8'))
for r in rel:
    r['credits'] = [
        {**c, 'artist': to.get(c['artist'], c['artist'])} if isinstance(c, dict) else to.get(c, c) for c in r['credits']
    ]
dump(REPO + '/data/releases.json', rel)
moved = gone = 0
for f in glob.glob(REPO + '/data/links/c/*/*.json') + glob.glob(REPO + '/data/links/g/*.json'):
    L = [json.loads(l.strip().rstrip(',')) for l in open(f, encoding='utf-8') if l.strip().startswith('{')]
    O = {}
    ch = False
    for r in L:
        if r.get('song') in notes:
            ch = True
            continue
        if r.get('song') in same:
            r['song'] = same[r['song']]
            ch = True
            moved += 1
        q = (r.get('song') or r.get('release') or json.dumps(r), r['scope'], r['role'] if r['scope'][0] == 'g' else '')
        if q in O:
            gone += 1
            o = O[q]
            if (r.get('rank') or 999) < (o.get('rank') or 999):
                O[q] = r
        else:
            O[q] = r
    if ch:
        dump(f, list(O.values()))
print('list entries moved', moved, 'and joined', gone)
