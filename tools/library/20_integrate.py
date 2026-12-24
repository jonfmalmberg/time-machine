"""Step 7: put everything the downloads say into data/.
   data/media/     per song: sound and artwork addresses, video, how well known it is, genre tags (refreshed by script)
   data/artists/   country, city, years, other name, MusicBrainz id
   data/songs/     new songs for every country, and first years for songs that had none
Nothing already recorded from a checked source is overwritten. Songs already in the library keep their keys."""

import sys, array, bisect, collections, gc, itertools, math, re, time, os
import pypinyin
from common import *
from styles import Styles, afrobeats, concert_only, drop_odd, remixed

sys.path.append(os.path.join(REPO, 'tools'))
from site_data import fold  # as the site's search compares titles

t0 = time.time()
say = lambda *a: print(round(time.time() - t0), 's', *a, flush=True)
NOW = 2026
songs = {r['id']: r for r in rows('data/songs/*.json')}
arts = {r['id']: r for r in rows('data/artists/*.json')}
C = json.load(open(REPO + '/data/countries.json'))
CS = {c['id'] for c in C}
CITY = json.load(open(REPO + '/data/cities.json'))
old_songs = {k for k, s in songs.items() if s.get('added') != 'catalogue'}
published = {
    k: arts.get(s['credits'][0]['artist'], {}).get('mb')
    for k, s in songs.items()
    if k not in old_songs and s['credits']
}  # chosen by an earlier run: song -> artist. They stay, so that links and playlists keep working; TM_FRESH=1 starts over
if os.environ.get('TM_FRESH'):
    published = {}
old_arts = {k for k, a in arts.items() if a.get('added') != 'catalogue'}
songs = {k: v for k, v in songs.items() if k in old_songs}
arts = {k: v for k, v in arts.items() if k in old_arts}  # a rerun rebuilds what an earlier run added
for s in songs.values():  # and so are the other singers it credited the old songs to
    s['credits'] = [c for i, c in enumerate(s['credits']) if i == 0 or c['artist'] in arts]
known_mb = {a: r['mb'] for a, r in arts.items() if r.get('mb')}
for r in arts.values():
    for f in ('mb', 'country', 'city', 'born', 'ended', 'alias', 'person', 'apple'):
        r.pop(f, None)
say('library', len(songs), 'songs', len(arts), 'artists')

# ---- who is who ----
mb_of = dict(known_mb)
info = {}
for j in matched():
    mb_of[j['id']] = j['mb']
KEEP = json.load(open(os.path.join(CACHE, 'c1_artists.json')))
want = set(mb_of.values()) | set(KEEP)
p = os.path.join(CACHE, 'joint_artists.txt')  # whoever stands beside a chosen artist in a credit (step 10)
BESIDE = {int(l) for l in open(p)} if os.path.exists(p) else set()
num = {}
for l in open(os.path.join(CACHE, 'mb_artist_country.tsv'), encoding='utf-8'):
    i, m, n, c, b, e, t, _ = (l.rstrip('\n').split('\t') + [''])[:8]
    if m in want or int(i) in BESIDE:
        info[m] = {
            'i': int(i),
            'n': n.replace('\u2010', '-').replace('\u2011', '-'),
            'c': c,
            'b': int(b) if b else 0,
            'e': int(e) if e else 0,
            't': t,
        }
        num[int(i)] = m
pop = {}
for l in open(os.path.join(CACHE, 'lb_a.tsv')):
    m, u, _ = l.split('\t')
    if m in want:
        pop[m] = int(u)
rpop = {}
for l in open(os.path.join(CACHE, 'lb_r.tsv')):
    m, u, _ = l.split('\t')
    u = int(u)
    if u:
        rpop[m] = u
# ListenBrainz counts a song under one of its recordings, the one MusicBrainz calls canonical (step 17)
CANON = {}
p = os.path.join(CACHE, 'rec_canon.tsv')
if os.path.exists(p):
    CANON = dict(l.split() for l in open(p))
heard_by = lambda L: max((max(rpop.get(x, 0), rpop.get(CANON.get(x), 0)) for x in L), default=0)
say('artists known', len(info), 'recordings with listeners', len(rpop))
# worked out here for every title, line by line, so that three million recordings need not stay in memory
HEARD = array.array('I', (heard_by(j[5]) for j in lines('c2_titles.jsonl')))
HEARD_MB = {j['mb']: heard_by([j['mb']]) for j in lines('songs_mb.jsonl') if j.get('mb')}
del rpop, CANON
gc.collect()
say('titles', len(HEARD))
# artists of ours that had no match before: the same name and at least one title in common with an artist the catalogue brings
byname = collections.defaultdict(set)
for m in KEEP:
    if m in info:
        byname[norm(info[m]['n'])].add(m)
mine = collections.defaultdict(set)
for s in songs.values():
    for c in s['credits']:
        if c['artist'] in arts and c['artist'] not in mb_of and norm(arts[c['artist']]['name']) in byname:
            mine[c['artist']].add(key(s['title']))
want2 = {info[m]['i']: m for a in mine for m in byname[norm(arts[a]['name'])]}
tk = collections.defaultdict(set)
for j in lines('c2_titles.jsonl'):
    if j[0] in want2:
        tk[want2[j[0]]].add(j[1])
taken = set(mb_of.values())
late = 0
for a, K in mine.items():
    L = sorted(((len(K & tk[m]), m) for m in byname[norm(arts[a]['name'])]), reverse=True)
    if L and L[0][0] and (len(L) == 1 or L[0][0] > L[1][0]):
        mb_of[a] = L[0][1]
        late += 1
say('matched by name and title', late, 'of', len(mine))

# city: walk up MusicBrainz's areas until one is a city on our map
by_city = {}
for i, c in enumerate(CITY):
    for nm in [c['name']] + [x[1] for x in c.get('names', [])]:
        by_city.setdefault((c['country'], norm(nm)), i)
LOCAL = {  # how MusicBrainz writes a town, or a part of one, that our map has under its English name
    'AT': {'Wien': 'Vienna'},
    'AZ': {'Bakı': 'Baku'},
    'BE': {'Antwerpen': 'Antwerp', 'Bruxelles': 'Brussels'},
    'CH': {'Genève': 'Geneva'},
    'CU': {'La Habana': 'Havana'},
    'CZ': {'Praha': 'Prague'},
    'DE': {'Köln': 'Cologne', 'München': 'Munich', 'Hannover': 'Hanover'},
    'DK': {'København': 'Copenhagen'},
    'DZ': {'Alger': 'Algiers'},
    'EC': {'Santiago de Guayaquil': 'Guayaquil'},
    'EG': {'Al Qāhirah': 'Cairo', 'Al Iskandarīyah': 'Alexandria'},
    'ES': {'Sevilla': 'Seville'},
    'ET': {'Ādīs Ābeba': 'Addis Ababa'},
    'GB': {
        'Hackney': 'London',
        'Croydon': 'London',
        'Brixton': 'London',
        'Marylebone': 'London',
        'Hammersmith': 'London',
    },
    'GR': {'Αθήνα': 'Athens'},
    'IL': {'Tel Aviv-Yafo': 'Tel Aviv'},
    'IN': {'New Delhi': 'Delhi'},
    'IQ': {'Baghdād': 'Baghdad'},
    'IR': {'Tehrān': 'Tehran'},
    'IT': {
        'Roma': 'Rome',
        'Milano': 'Milan',
        'Napoli': 'Naples',
        'Genova': 'Genoa',
        'Torino': 'Turin',
        'Firenze': 'Florence',
        'Venezia': 'Venice',
    },
    'JP': {'Shibuya': 'Tokyo'},
    'KH': {'Phnum Pénh': 'Phnom Penh'},
    'KR': {'Seoul-teukbyeolsi': 'Seoul'},
    'LB': {'Bayrūt': 'Beirut'},
    'MA': {'Marrakesh-Safi': 'Marrakesh', 'Dar el Beïda': 'Casablanca'},
    'MM': {'Rangoon': 'Yangon'},
    'MO': {'Macao': 'Macau'},
    'MX': {'Ciudad de México': 'Mexico City'},
    'NL': {'Den Haag': 'The Hague'},
    'PA': {'Ciudad de Panamá': 'Panama City'},
    'PH': {'Quezon City': 'Manila'},
    'PL': {'Warszawa': 'Warsaw'},
    'PT': {'Lisboa': 'Lisbon'},
    'RO': {'București': 'Bucharest'},
    'RS': {'Beograd': 'Belgrade'},
    'RU': {'Sankt-Peterburg': 'Saint Petersburg', 'Moskva': 'Moscow'},
    'SE': {'Göteborg': 'Gothenburg'},
    'SY': {'Dimashq': 'Damascus'},
    'TR': {'İstanbul': 'Istanbul'},
    'TW': {'New Taipei City': 'Taipei'},
    'UA': {'Odessa': 'Odesa'},
    'US': {
        'Brooklyn': 'New York',
        'The Bronx': 'New York',
        'Queens': 'New York',
        'Manhattan': 'New York',
        'Harlem': 'New York',
        'Staten Island': 'New York',
        'Long Island City': 'New York',
        'Washington, D.C.': 'Washington',
        'Hollywood': 'Los Angeles',
        'Santa Monica': 'Los Angeles',
        'Long Beach': 'Los Angeles',
        'Inglewood': 'Los Angeles',
        'Glendale': 'Los Angeles',
        'Pasadena': 'Los Angeles',
        'Pomona': 'Los Angeles',
        'Berkeley': 'San Francisco',
    },
    'UZ': {'Toshkent': 'Tashkent'},
    'VN': {'Ho Chi Minh': 'Ho Chi Minh City'},
    'XK': {'Prishtina': 'Pristina'},
}
for cc, T_ in LOCAL.items():
    for a, b in T_.items():
        by_city.setdefault((cc, norm(a)), by_city[(cc, norm(b))])
aname = {}
parent = collections.defaultdict(list)
lt = {}
for l in open(DUMP + 'area', encoding='utf-8'):
    r = l.split('\t', 3)
    aname[int(r[0])] = r[2]
for l in open(DUMP + 'link', encoding='utf-8'):
    r = l.split('\t', 2)
    lt[r[0]] = r[1]
part = {l.split('\t')[0] for l in open(DUMP + 'link_type', encoding='utf-8') if l.split('\t')[6] == 'part of'}
for l in open(DUMP + 'l_area_area', encoding='utf-8'):
    r = l.split('\t', 4)
    if lt.get(r[1]) in part:
        parent[int(r[3])].append(int(r[2]))
del lt


def city_of(a, cc, d=0):
    k = (cc, norm(aname.get(a, '')))
    if k in by_city:
        return by_city[k]
    if d < 6:
        for p in parent.get(a, ()):
            x = city_of(p, cc, d + 1)
            if x is not None:
                return x
    return None


# A country that is no more is replaced by the one the artist's town lies in now.
NOW_IN = {
    'SU': 'RU UA BY KZ KG MD EE LV LT AM GE UZ TM TJ AZ'.split(),
    'YU': 'RS HR SI BA ME MK XK'.split(),
    'XG': ['DE'],
    'CS': ['RS', 'ME'],
    'XC': ['CZ', 'SK'],
}
# Where the famous live is not where they are from: Tina Turner of Tennessee stands under Switzerland, Shirley Bassey of Cardiff under
# Monaco. For these countries the place of birth counts.
HAVEN = set('CH MC LI AD LU BS KY BM AE GI IM JE GG'.split())
# The same for the artists in data/home.json, "born": known everywhere as being from where they were born, or the band was formed,
# though MusicBrainz files them under where they live now (Rihanna, Thomas Mapfumo, Little Big). "is" says it outright, where
# MusicBrainz has neither place right.
HOME = json.load(open(os.path.join(REPO, 'data', 'home.json'), encoding='utf-8'))
iso = {}
for l in open(DUMP + 'iso_3166_1', encoding='utf-8'):
    a, c = l.split()[:2]
    iso[int(a)] = c


def land(a, d=0):
    if a in iso:
        return iso[a]
    return next((c for p in parent.get(a, ()) if d < 7 for c in [land(p, d + 1)] if c), '')


moved_home = []
for l in open(DUMP + 'artist', encoding='utf-8'):
    r = l.split('\t')
    i = int(r[0])
    if i in num:
        o = info[num[i]]
        if (o['c'] in HAVEN and o['t'] == '1' or num[i] in HOME['born']) and r[17] != '\\N':
            c = land(int(r[17]))
            c = (
                c
                if c not in NOW_IN
                else next((x for x in NOW_IN[c] if city_of(int(r[17]), x) is not None), NOW_IN[c][0])
            )
            if c in CS and c != o['c']:
                moved_home.append((pop.get(num[i], 0), o['n'], o['c'], c))
                o['c'] = c
                r[11] = r[17]
        if o['c'] in NOW_IN:
            L = NOW_IN[o['c']]
            o['c'] = next((c for a in (r[11], r[17]) if a != '\\N' for c in L if city_of(int(a), c) is not None), L[0])
        for a in (r[11], r[17]):
            if a != '\\N' and o['c'] and 'city' not in o:
                x = city_of(int(a), o['c'])
                if x is not None:
                    o['city'] = x
for m, (n, c) in HOME['is'].items():
    if m in info and info[m]['c'] != c:
        info[m]['c'] = c
        info[m].pop('city', None)
# A band without a country that bears a person's name is from where that person is: the Dick Hyman Trio, the Jan Garbarek Group.
PERSON = {norm(o['n']): o for o in info.values() if o['t'] == '1' and o['c'] and ' ' in o['n'].strip()}
for o in info.values():
    if o['t'] != '1' and not o['c']:
        w = re.sub(r'^the ', '', o['n'].lower()).split()
        p = next(
            (
                p
                for i in range(len(w) - 1, 1, -1)
                for p in [PERSON.get(norm(re.sub(r"['’]s?$", '', ' '.join(w[:i]))))]
                if p
            ),
            None,
        )
        if p:
            o['c'] = p['c']
            if 'city' in p:
                o['city'] = p['city']
# Whoever still has no country is from where the members are from, or the person behind the name: System F is Ferry Corsten.
kind_ = {l.split('\t')[0]: l.split('\t')[6] for l in open(DUMP + 'link_type', encoding='utf-8')}
type_ = {}
for l in open(DUMP + 'link', encoding='utf-8'):
    r = l.split('\t', 2)
    if kind_.get(r[1]) in ('member of band', 'is person'):
        type_[r[0]] = r[1]
behind = collections.defaultdict(list)
for l in open(DUMP + 'l_artist_artist', encoding='utf-8'):
    r = l.split('\t', 4)
    if r[1] in type_ and int(r[3]) in num and not info[num[int(r[3])]]['c']:
        behind[int(r[3])].append(int(r[2]))
need_ = {p for L in behind.values() for p in L}
home_ = {}
for l in open(os.path.join(CACHE, 'mb_artist_country.tsv'), encoding='utf-8'):
    r = l.split('\t', 4)
    if int(r[0]) in need_ and r[3] in CS:
        home_[int(r[0])] = r[3]
found_ = 0
for i, L in behind.items():
    c = collections.Counter(home_[p] for p in L if p in home_).most_common(1)
    if c:
        info[num[i]]['c'] = c[0][0]
        found_ += 1
del kind_, type_, behind, need_, home_
say('from where their members are', found_)
found_ = 0
for j in lines('wd_home.jsonl'):  # step 29
    if j['c'] in CS and j['mb'] in info and not info[j['mb']]['c']:
        info[j['mb']]['c'] = j['c']
        found_ += 1
say('from where Wikidata says', found_)
for j in json.load(open(REPO + '/data/homes.json', encoding='utf-8'))['artists']:
    if j['mb'] in info:
        info[j['mb']]['c'] = j['country']
# the name in Latin letters, where the artist's own name is written in another script
ali = collections.defaultdict(list)
for l in open(DUMP + 'artist_alias', encoding='utf-8'):
    r = l.rstrip('\n').split('\t')
    a = int(r[1])
    broken = (
        re.search('[\x80-\xbf]', r[2]) or sum(ord(c) > 127 for c in r[2]) > len(r[2]) / 3
    )  # another alphabet read as Latin
    if a in num and not latin(info[num[a]]['n']) and latin(r[2]) and not broken:
        # on the mainland a name is written as it is read today: Zhou Xuan, not Chow Hsuan
        own = info[num[a]]['c'] == 'CN' and norm(r[2]).replace(' ', '') == ''.join(
            pypinyin.lazy_pinyin(info[num[a]]['n'])
        )
        ali[a].append((own * 9 + (r[3] == 'en') * 4 + (r[14] == 't') * 2 + (r[7] != '3'), -len(r[2]), r[2]))
for a, L in ali.items():
    info[num[a]]['al'] = max(L)[2]
say('living elsewhere', len(moved_home), sorted(moved_home, reverse=True)[:40])
say('cities', sum('city' in o for o in info.values()), 'latin names', len(ali))

# ---- the services ----
# An artist's list at a service also has other people's songs with the artist as a guest. "Mirror" in Lil Wayne's list is Bobby V's as
# well as his own, so a title alone does not say which is meant: the service has to name the artist as one who made it.
GUEST = 2000  # added to the place of a song that is somebody else's


def own_songs(m, *names):
    """Says of the names a service writes beside a song whether this artist is among them."""
    N = {f' {norm(x)} ' for x in (*names, info[m]['n'], info[m].get('al')) if x and norm(x)}
    told = {}

    def own(who):
        if who not in told:
            w = f' {norm(who)} '
            told[who] = any(n in w for n in N)
        return told[who]

    return own


BAD = re.compile(
    r'karaoke|tribute|made famous|in the style of|originally performed|cover version|8.?bit|lullaby|ringtone|music box',
    re.I,
)
apple = {}  # mb id -> {title key: (order, track)}: the track to play, a studio version before a live one
ap_pos = collections.defaultdict(dict)  # the place of a title in Apple's list, whatever the version
dz_rank = collections.defaultdict(dict)  # how much a title is played on Deezer, whatever the version
src = {}
for f in ('apple_src1.tsv', 'apple_src2.tsv'):
    p = os.path.join(CACHE, f)
    if os.path.exists(p):
        for l in open(
            p
        ):  # one Apple artist may stand under several old records of ours; those folded away since do not count
            a, cc, who = l.split()
            m = mb_of.get(who) or (who if who in info else None)
            if m:
                src[a] = m


class Track(str):
    """What Apple says of a song: number, artwork, sound, style, year, length, and whom it names. One text instead of seven objects,
    as there are two million of them."""

    __slots__ = ()

    def __getitem__(self, i):
        v = self.split('\t')[i]
        return int(v) if i in (0, 5) else v


seen = 0
S_mb = {j['s']: j for j in lines('songs_mb.jsonl')}
BY_MB = {
    int(j['ap'][0].split(':')[0]) for j in S_mb.values() if j.get('ap')
}  # songs of Apple's that MusicBrainz links to
by_ap = {}  # Apple's song -> whom Apple names, and the year of the release: for the songs we link to, not for the millions of others
apple_id = {}  # the artist's own number at Apple: an iPhone may look up an artist's songs, though it may not search
for f in ('apple_artists.jsonl', 'apple_artists2.jsonl'):
    for j in lines(f):
        m = src.get(j['a'])
        if not m or not j['t']:
            continue
        apple_id[m] = max((len(j['t']), int(j['a'])), apple_id.get(m, (0, 0)))
        d = apple.setdefault(m, {})
        alone = collections.Counter(t[2] for t in j['t'] if t[2]).most_common(1)[0][0]
        own = own_songs(m, j.get('n'))
        if sum(own(t[2] or '') for t in j['t']) < 0.1 * len(j['t']):
            own = own_songs(m, j.get('n'), alone)  # a name we do not know the artist by
        for k, t in enumerate(j['t']):
            if not t[1] or BAD.search((t[1] or '') + ' ' + (t[3] or '')):
                continue
            x = key(t[1])
            if t[0] in BY_MB:
                by_ap[t[0]] = (t[2] or '', int((t[4] or '0')[:4] or 0))
            mine_too = own(t[2] or '')
            if mine_too:
                ap_pos[m][x] = min(k, ap_pos[m].get(x, 999))
            # the artist's own version before a live one, or one with a guest: Tina Turner's, not Kygo's
            p = k + (40 if other_take(t[1]) else 0) + (0 if t[6] else 500) + (25 if t[2] != alone else 0)
            p += 0 if mine_too else GUEST
            if x not in d or p < d[x][0]:
                d[x] = (
                    p,
                    Track(
                        '\t'.join(
                            map(
                                str,
                                (
                                    t[0],
                                    art_ref(t[7]),
                                    prev_ref(t[6]),
                                    t[5] or '',
                                    (t[4] or '')[:4],
                                    t[8] or 0,
                                    t[2] or '',
                                ),
                            )
                        )
                    ),
                )
                seen += 1
say('apple artists', len(apple), 'titles', seen)
dz_top = {}  # mb id -> {title key: (plays, Deezer's song, whom Deezer names)}
by_dz = {}  # Deezer's song -> whom Deezer names, for the songs we link to
dsrc = {}
p = os.path.join(CACHE, 'deezer_src2.tsv')
if os.path.exists(p):
    for l in open(p):
        d, m = l.split()
        dsrc[d] = m
DZ_GUEST = -2e6  # added to the plays of a song that is somebody else's


def dz_list(m, L):
    d = dz_top.setdefault(m, {})
    own = own_songs(m)
    if L and sum(own(t[2] or '') for t in L) < 0.1 * len(L):
        own = own_songs(m, collections.Counter(t[2] for t in L if t[2]).most_common(1)[0][0])
    for t in L:
        if not t[1] or BAD.search(t[1] + ' ' + (t[5] or '')):
            continue
        x = key(t[1])
        mine_too = own(t[2] or '')
        if mine_too:
            dz_rank[m][x] = max(t[3] or 0, dz_rank[m].get(x, 0))
        r = (t[3] or 0) - (300000 if other_take(t[1]) else 0) + (0 if mine_too else DZ_GUEST)
        if x not in d or r > d[x][0]:
            d[x] = (r, t[0], sys.intern(t[2] or ''))


for j in lines('deezer_top.jsonl'):
    m = dsrc.get(j['d'])
    if m and m in info:
        dz_list(m, j['t'])
found_fans = {}
cover = {}  # cover: Deezer song -> its album picture
for f in ('deezer_found.jsonl', 'deezer_pics.jsonl'):
    for j in lines(f):
        if not j.get('d'):
            continue
        m = j['m']
        if m not in info:
            continue
        dsrc.setdefault(str(j['d']), m)
        if j.get('fans'):
            found_fans[m] = max(found_fans.get(m, 0), j['fans'])
        dz_list(m, j['t'])
wanted = {v[1] for d in dz_top.values() for v in d.values()}
for f in ('deezer_found.jsonl', 'deezer_pics.jsonl'):
    for j in lines(f):
        for t in j.get('t') or ():
            if t[6] and t[0] in wanted:
                cover[t[0]] = t[6]
del wanted
from rapidfuzz import fuzz

DZ_ASKED = {j['s']: j['c'] for j in lines('deezer_songs.jsonl') if j.get('c')}


def dz_match(title, names, found):
    """Of Deezer's answers for one song, the one with this title by this artist: (id, how much it is played, whom it names), or None."""
    t = core(title)
    best = None
    for c in found or ():
        if c.get('m'):
            cover[c['id']] = c['m']
        if BAD.search((c['t'] or '') + ' ' + (c['a'] or '') + ' ' + (c.get('al') or '')):
            continue
        ct = core(c['t'])
        ts = max(
            fuzz.ratio(ct, t), 92 if t and (ct.startswith(t + ' ') or t.startswith(ct + ' ')) and len(ct) > 3 else 0
        )
        a = norm(c['a'])
        as_ = max(fuzz.token_set_ratio(a, n) if len(a) > 2 else 100 * (a == n) for n in names)
        if ts >= 84 and as_ >= 80:
            v = ts + as_ + (c['r'] or 0) / 1e5 - (12 if other_take(c['t']) and not other_take(title) else 0)
            if best is None or v > best[0]:
                best = (v, c['id'], c['r'] or 0, c['a'] or '')
    return best and best[1:]


dz_song = {}
for k, s in songs.items():
    names = [norm(arts[c['artist']]['name']) for c in s['credits'] if c['artist'] in arts]
    hit = dz_match(s['title'], names or [norm(s.get('credit_text') or '')], DZ_ASKED.get(k))
    if hit:
        dz_song[k] = hit
say('deezer artists', len(dz_top), 'songs matched', len(dz_song))

XMAS = re.compile(
    r'christmas|x-?mas|noël|noel\b|navidad|natal\b|natale|weihnacht|santa claus|santa baby|jingle|sleigh|mistletoe|rudolph|snowman|let it snow|winter wonderland|silent night|drummer boy|feliz ano|クリスマス|聖誕|圣诞|크리스마스|\bjul\b|julen|joulu',
    re.I,
)
lg = math.log10
WEST = set('US GB CA AU NZ IE DE AT CH NL BE LU SE NO DK FI IS FR'.split())
FANS = collections.Counter()  # followers on Deezer, by MusicBrainz artist
p = os.path.join(CACHE, 'dz_fans.tsv')
if os.path.exists(p):
    for l in open(p):
        d, f_ = l.split('\t')
        if d in dsrc:
            FANS[dsrc[d]] = int(f_)
for m, f_ in found_fans.items():
    FANS[m] = max(FANS[m], f_)
CH_A = collections.Counter()
CH_S = collections.Counter()
PEAK = {}  # how often an artist and a song were on a chart anywhere
for r in rows('data/links/c/*/*.json'):
    if r['scope'][-1] != 's' and r.get('rank') and r['song'] in songs:
        CH_S[r['song']] += 1
        PEAK[r['song']] = min(PEAK.get(r['song'], 99), r['rank'])
        for c in songs[r['song']]['credits']:
            if c['artist'] in mb_of:
                CH_A[mb_of[c['artist']]] += 1


def A_pop(m):
    """How well known an artist is, 0 to 100, by whichever measure knows them best: listeners, followers, or years on the charts."""
    return max(
        100 * lg(1 + pop.get(m, 0)) / lg(460001) * (1 if info.get(m, {}).get('c') in WEST else 0.62),
        100 * lg(1 + FANS[m]) / lg(12e6) if FANS[m] > 300 else 0,
        min(96, 95 * lg(1 + CH_A[m]) / lg(81)),
    )


def fame(m, rank=0, users=0, n=0, order=None, title='', sid=None):
    """0 to 100: how well known a song is. Plays today (Deezer), listeners (ListenBrainz), how often it was re-released, its place in
    Apple's list for the artist, and the charts it was on. ListenBrainz and Deezer are used mostly in the West, so for artists from
    elsewhere they count for less and Apple's order, the artist's following and the charts for more."""
    if XMAS.search(title):
        rank, order = rank * 0.45, None  # the counts were taken in December
    west = info.get(m, {}).get('c') in WEST
    P = []
    if rank > 0:
        P.append((0.42 if west else 0.28, rank / 9500))
    if users:
        P.append((0.27 if west else 0.12, 100 * lg(1 + users) / lg(120001)))
    if n:  # how often it was released again says most where few people's listening is counted
        P.append((0.13 if west else 0.2, 100 * lg(1 + n) / lg(400 if west else 90)))
    if order is not None and order < 200:
        P.append((0.18 if west else 0.36, max(0, A_pop(m) * 1.02 - 6.5 * math.log2(1 + order))))
    elif not west and rank > 0:
        P.append((0.12, A_pop(m) * 0.8))
    if sid and CH_S[sid]:
        P.append((0.10 if west else 0.2, min(100, 52 + 11 * math.log2(CH_S[sid]) + max(0, 14 - PEAK[sid]) * 0.9)))
    if not P:  # nothing is known of the song: a little for the artist's name
        return round(0.3 * A_pop(m))
    w = sum(a for a, _ in P)
    v = sum(a * min(100, b) for a, b in P) / w
    return round(max(1, min(99, v * (0.78 + 0.22 * min(1, w / 0.7)))))


EAST = set('CN TW HK MO SG JP KR KP VN TH KH LA MM IN PK BD LK NP ID MY PH MN'.split())


# What is known of a title: listeners, releases and year in one number. There are three million of them.
pack = lambda u, n, y: u << 28 | min(n, 65535) << 12 | (y or 0)
heard_ = lambda v: v >> 28
times_ = lambda v: v >> 12 & 65535
since_ = lambda v: v & 4095


def best_known(m):
    """An artist's title keys, best known first. Five lists are asked at once: Apple's order, plays on Deezer, listeners on
    ListenBrainz, how often a title was released, and the charts. A place near the top of any of them counts for much, a low place
    or none for little, so that one odd list does not decide. Deezer and ListenBrainz say little about East and South Asia."""
    cc = info[m]['c']
    w = (0.9, 1, 1, 0.5, 1.1) if cc in WEST else (1.2, 0.35, 0.35, 1, 1.1) if cc in EAST else (1.2, 0.7, 0.5, 0.9, 1.1)
    S = SIG[m]
    A, D, C = ap_pos.get(m, {}), dz_rank.get(m, {}), CHART.get(m, {})
    lists = (
        sorted((k for k in S if k in A), key=lambda k: A[k]),
        sorted((k for k in S if D.get(k, 0) > 0), key=lambda k: -D[k]),
        sorted((k for k in S if heard_(S[k])), key=lambda k: -heard_(S[k])),
        sorted((k for k in S if times_(S[k]) > 1), key=lambda k: -times_(S[k]))[:80],
        sorted(C, key=lambda k: C[k], reverse=True),
    )
    v = collections.Counter()
    for n_, L in enumerate(lists):
        for i, k in enumerate(L):
            new = n_ < 2 and since_(S.get(k, 0)) >= NOW - 1  # what is new is played most, for now
            v[k] += w[n_] / (6 + i) * (0.7 if new else 1)
    return [k for k, _ in v.most_common()]


# ---- styles, from the tags people gave and from Apple's own label ----
ST = Styles(REPO, rows('data/presence.json'))
atags = {}
for j in lines('artists_mb.jsonl'):
    atags[j['mb']] = j.get('tags') or []
DGS = {}  # what most of an artist's records are filed under at Discogs: asked when nobody else names a genre
p = os.path.join(CACHE, 'dg_styles.tsv')
if os.path.exists(p):
    for l in open(p, encoding='utf-8'):
        m, L = l.rstrip('\n').split('\t')
        if m in info:
            DGS[m] = [(x.rpartition(':')[0], int(x.rpartition(':')[2])) for x in L.split('|')]

# ---- who plays a genre that tags do not know, from Wikidata and the genres' own articles (step 26) ----
PLAYS = collections.defaultdict(list)
for m, g, _ in lines('genre_artists.jsonl'):
    if m in info and g in ST.G and g not in ST.world:
        PLAYS[m].append(g)


def and_known(g, m, cc, y):
    """The genres of a song, and one its artist is known for, if the song is of the right country and age and there is room."""
    more = [x for x in PLAYS.get(m, ()) if x not in g and ST.fits(x, cc, y) >= 1]
    return [*g[:2], more[0]] if more else g


# ---- first years from Wikidata, for what MusicBrainz has no date of, or only that of a reissue ----
WD = {}  # (artist, title key) -> (year, whether the page names several performers: then the year is that of the first of them)
who_of = collections.Counter()
W_ = [j for j in lines('wd_years.jsonl') if isinstance(j, list)]
for j in W_:
    who_of[(j[1], *j[2])] += 1
for j in W_:
    for t in j[2]:
        for k in keys(t):
            v = (j[1], who_of[(j[1], *j[2])] > 1)
            WD[(j[0], k)] = min(v, WD.get((j[0], k), (9999, True)))
del W_


def plausible(i, y):
    """Could this artist have released it that year? A person from eleven years after birth to the year after death, a group from two
    years before it formed to three years after it ended."""
    b, e = i['b'], i['e']
    if i['t'] == '1':
        return (not b or y >= b + 11) and (not e or y <= e + 1)
    return (not b or y >= b - 2) and (not e or y <= e + 3)


def wiki_year(m, K, y):
    """Wikidata's year for one of these title keys, when it can be this artist's own version."""
    L = [WD[(m, k)] for k in K if (m, k) in WD]
    if not L:
        return 0
    yw, shared = min(L)
    if not plausible(info[m], yw) or (shared and y and y - yw > 3):
        return 0
    if yw == y - 1:
        return 0  # when it was written or announced: Killer Queen is of 1974 and Ticket to Ride of 1965
    return yw


say('years from Wikidata', len(WD))

# ---- first years from Discogs (step 24): singles and albums by name ----
DG = {}
p = os.path.join(CACHE, 'dg_years.tsv')
if os.path.exists(p):
    for l in open(p, encoding='utf-8'):
        m, k, y = l.rstrip('\n').split('\t')
        if m in info:
            DG[(m, k)] = int(y)
dg = collections.Counter()


def alone(m, y):
    """Whether a year is the artist's first by a long way, with nothing else from two years before to three after: mostly a slip.
    J. Cole's Work Out stood in 2001, six years before his next title."""
    L = TITLE_YEARS.get(m, ())
    return len(L) > 5 and bisect.bisect_left(L, y) == 0 and bisect.bisect_right(L, y + 3) < 2


def discogs_year(m, K, y, by, yl, ya):
    """What Discogs changes in the year of a song: (year, source). y and by are what we have, yl is the first year on a chart, ya the year
    of the release Apple plays. An album can bear a name before the song of that name is out, and a demo or somebody else's song can
    be older than the record everybody knows, so it takes two to overrule a year."""
    i = info[m]
    if y and not plausible(i, y) and not (yl and yl <= y + 1):
        y, by = 0, ''  # the year of the song somebody else sang first
        dg['not theirs'] += 1
    yd = min((DG[(m, k)] for k in K if (m, k) in DG), default=0)
    if yd and not plausible(i, yd):
        yd = 0
    ya = ya if ya and plausible(i, ya) else 0
    if by == 'musicbrainz' and 1985 <= y <= yd - 3 and abs(yd - ya) <= 1 and alone(m, y):
        dg['one odd date'] += 1
        return min(yd, ya), 'discogs'
    if not y:
        c = [v for v in (yd, yl) if v]
        if not c:
            return 0, ''
        dg['had none'] += 1
        y = min(c)
        if yd and ya and ya < y - 1:
            y = ya
        return y, 'first list' if y == yl and y != yd else 'discogs'
    if not yd:
        return y, by
    if yl and y <= yl - 3 and abs(yd - yl) <= 2 and (abs(ya - yl) <= 2 or by == 'wikidata' or not ya):
        dg['a demo, or another song'] += 1
        return min(v for v in (yd, ya, yl) if v), 'discogs'  # Discogs, the charts and Apple agree on a later one
    if yd < y and by == 'first list':
        dg['before the chart'] += 1
        return yd, 'discogs'  # the chart says when it was heard, not when it came out
    if yd <= y - 2 and not (ya and abs(ya - y) <= 1):
        dg['a reissue'] += 1
        return (ya if ya and ya < yd and yd - ya < 13 else yd), 'discogs'
    return y, by


say('years from Discogs', len(DG))

# ---- first recordings, of the time before the LP (step 21) ----
OLD, OLD_N = {}, collections.defaultdict(list)
for m, k, y, by in lines('old_years.jsonl'):
    OLD[(m, k)] = (y, by)
    OLD_N[m].append(y)
TITLE_YEARS = collections.defaultdict(lambda: array.array('h'))  # of every artist: the years their titles were released
for l in open(os.path.join(CACHE, 'c2_titles.jsonl'), encoding='utf-8'):
    m = num.get(int(l[1 : l.index(',')]))
    if m:
        y = json.loads(l)[4]
        if y:
            TITLE_YEARS[m].append(y)
TITLE_YEARS = {m: array.array('h', sorted(L)) for m, L in TITLE_YEARS.items()}
SOON = {m: L[min(1, len(L) - 1)] for m, L in TITLE_YEARS.items() if m in OLD_N}


def old_year(m, K, y, yl):
    """The year of the session or of the 78, when what we have is two or more years later. Not when the charts date the song: then the
    version people know is the later one. A year long before anything else of the artist needs three more like it."""
    L = [OLD[(m, k)] for k in K if (m, k) in OLD]
    if not L:
        return 0, ''
    o, by = min(L)
    if (y and y - o < 2) or (yl and o < yl - 2) or not plausible(info[m], o):
        return 0, ''
    if o < SOON.get(m, 0) - 3 and sum(abs(x - o) < 7 for x in OLD_N[m]) < 4:
        return 0, ''
    return o, by


say('years of first recordings', len(OLD))
by_session = {}  # which of the new songs took their year from there

# ---- songs asked for by name in Apple's catalogue (step 14): what was found, or None ----
ASKED = {j['s']: j['r'] for j in lines('apple_songs.jsonl')}

# ---- songs already in the library ----
media = {}
first = {}
before = {r['song']: r for r in rows('data/media/*.json')}
for r in rows('data/links/c/*/*.json'):
    p = r['scope'].split(':')[2]
    if len(p) == 4:
        first[r['song']] = min(first.get(r['song'], 9999), int(p))
stat = collections.Counter()
SIG = collections.defaultdict(dict)  # artist -> title key -> listeners, releases and year, packed
CHART = collections.defaultdict(dict)  # artist -> title key -> (charts it was on, best place)
made_by = {}  # song -> (artist, title key), for the order of an artist's songs
used = collections.defaultdict(set)  # mb artist id -> title keys the library already holds
sq = lambda k: k.replace(' ', '')
near = collections.defaultdict(set)  # the same, with the spaces out: "Im Nin'alu" and "Im Nin' Alu" are one song
NOT = re.compile(r'colspan|rowspan|\{\{|\}\}|\[\[|<ref|</|\[\d+\]|^\W*(unknown|tbc|tba|tbd|n/?a)\W*$', re.I)


def country_of(a):
    m = mb_of.get(a)
    return info[m]['c'] if m in info and info[m]['c'] in CS else ''


def names_one(s, who):
    """Whether a service's line of names has one of the artists a song is credited to."""
    w = f' {norm(who)} '
    return any(f' {norm(arts[c["artist"]]["name"])} ' in w for c in s['credits'] if c['artist'] in arts)


for k, s in songs.items():
    KK = keys(s['title'])
    kk = KK[0] if KK else key(s['title'])
    ms = [mb_of[c['artist']] for c in s['credits'] if c['artist'] in mb_of]
    for m in ms:
        used[m].add(kk)
        near[m] |= {sq(kk), sq(norm(s['title']))} | {sq(k_) for k_ in KK}
    x = S_mb.get(k, {})
    o = {}
    A = None
    order = None
    am = ms[0] if ms else None
    for m in ms:
        A = min((apple[m][k_] for k_ in KK if k_ in apple.get(m, {})), default=None, key=lambda v: v[0])
        if A and A[0] >= GUEST and not names_one(s, A[1][6]):
            A = None
        if A:
            am = m
            order = A[0]
            break
    if not A and ASKED.get(k):
        r = ASKED[k]
        A = (None, [r[0], art_ref(r[7]), prev_ref(r[6]), r[5] or '', (r[4] or '')[:4], r[8] or 0, r[2] or ''])
    if A:
        o.update({'ap': A[1][0], 'art': A[1][1], 'prev': A[1][2]})
        by_ap[o['ap']] = (A[1][6], int(A[1][4] or 0))
    D = dz_song.get(k)
    if not D:
        for m in ms:
            hit = [dz_top[m][k_] for k_ in KK if k_ in dz_top.get(m, {})]
            if hit and (max(hit)[0] > DZ_GUEST / 2 or names_one(s, max(hit)[2])):
                r, i, w = max(hit)
                D = (i, max(r, 0), w)
                break
    if D:
        o['dz'] = D[0]
        by_dz[D[0]] = D[2]
    elif x.get('dz'):
        o['dz'] = int(x['dz'][0])
    if not o.get('art') and o.get('dz') in cover:
        o['art'] = 'dz:' + cover[o['dz']]
    if x.get('yt'):
        o['yt'] = x['yt'][0]
    if x.get('sp'):
        o['sp'] = x['sp'][0]
    if not A and x.get('ap'):
        o['ap'] = int(x['ap'][0].split(':')[0])
    if x.get('mb'):
        o['mb'] = x['mb']
    r0 = s.get('released') or {}
    y0 = (
        r0.get('year') if r0.get('source') not in ('musicbrainz', 'wikidata', 'first list') else None
    )  # those are asked again
    ym = x.get('y')
    ya = by_ap.get(o.get('ap'), ('', 0))[1]
    if x.get('y2') and first.get(k) and first[k] - ym >= 2 and first[k] - 1 <= x['y2'] <= first[k]:
        ym = x['y2']  # one release dated years before the rest, and the charts agree with the rest
    yl = first.get(k)
    if ym and yl and ms and ms[0] in info and not plausible(info[ms[0]], ym):
        ym = None  # the year of the song somebody else sang first
    if ym and yl and yl - ym >= 5 and ym + 2 <= ya <= yl <= ya + 2:
        ym = ya  # a demo, or one odd date: Apple's release and the charts agree
    if y0 and yl and yl < y0 and (r0.get('check') or {}).get('by') != 'wikipedia':
        y0 = yl  # nobody charts before the release
        s['released'] = {'year': yl, 'source': 'first list'}
    yw = min((v for v in (wiki_year(m, KK, ym) for m in ms if m in info) if v), default=0)
    y = y0
    if not y:
        c = [v for v in (yl, ym) if v]
        if yl and ym and ym < yl - 25:
            c = [yl]  # a title this much older than its chart run is usually another song of the same name
        y = min(c) if c else None
        # Wikidata dates the song, not the version: a hit seldom charts five years after it came out
        if yw and (not y or (yw < y and not (yl and yw < yl - 4))):
            y = yw
        by = 'musicbrainz' if ym and y == ym else 'wikidata' if yw and y == yw else 'first list'
        if ms and ms[0] in info:
            y, by = discogs_year(ms[0], KK, y, by, yl, ya)
            o_, b_ = old_year(ms[0], KK, y, yl)
            if o_:
                y, by = o_, b_
        if y:
            s['released'] = {'year': y, 'source': by}
        else:
            s.pop('released', None)
    cc = next((country_of(c['artist']) for c in s['credits'] if country_of(c['artist'])), '')
    u = HEARD_MB.get(x.get('mb'), 0)
    o['pop'] = fame(am, D[1] if D else 0, u, x.get('n', 0), order, s['title'], k)
    if am:
        kk = next((q for q in KK if q in ap_pos.get(am, {}) or q in dz_rank.get(am, {})), kk)
        made_by[k] = (am, kk)
        SIG[am][kk] = pack(u, x.get('n', 0), y)
        if CH_S[k]:
            CHART[am][kk] = max(CHART[am].get(kk, (0, 0)), (CH_S[k], -PEAK[k]))
    style = (x.get('tags') or [], atags.get(am) or [])
    label = A[1][3] if A else ''
    g = (ST.fine(*style, cc, y, label) or ST.fine([], DGS.get(am) or [], cc, y, label)) if not s.get('genre') else []
    if not s.get('genre'):
        g = and_known(g, am, cc, y)
    if g:
        o['g'] = g
    o['b'] = ST.broad(*style, label) or ST.broad([], DGS.get(am) or [], label)
    if s.get('added') == 'asked':
        o = {
            **{a: b for a, b in before.get(k, {}).items() if a != 'song'},
            **{a: b for a, b in o.items() if b and a != 'pop'},
        }  # added by name: what was found then stays
    media[k] = {a: b for a, b in o.items() if b}
    stat['with sound'] += bool(o.get('prev') or o.get('dz'))
    stat['with art'] += bool(o.get('art'))
    stat['video'] += 'yt' in o
    stat['genre'] += bool(g or s.get('genre'))
    stat['year'] += bool(y)
    stat['n'] += 1
say('existing songs', dict(stat))
# Entries of the first library that nothing confirms are taken out: no page names them, no chart held them, and no catalogue has a song
# of that name by that artist.
held = {
    r.get('song')
    for p in ('data/links/c/*/*.json', 'data/links/g/*.json')
    for r in rows(p)
    if r.get('evidence') or r.get('rank')
}
gone = {
    k
    for k, r in ASKED.items()
    if not r and k in songs and k not in held and not any(media[k].get(f) for f in ('prev', 'dz', 'yt', 'mb', 'sp'))
}
for k in gone:
    del songs[k], media[k]
for f in glob.glob(REPO + '/data/links/*/**/*.json', recursive=True) if gone else ():
    L = list(rows(os.path.relpath(f, REPO)))
    keep = [r for r in L if r.get('song') not in gone]
    if len(keep) < len(L):
        dump(f, keep)
say('taken out, known to nobody', len(gone))


# ---- new songs: what the best known artists of each country released, decade by decade ----
T = collections.defaultdict(list)  # country -> what may be chosen
SKIPN = re.compile(
    r'^(untitled|intro|outro|interlude|prologue|epilogue|opening|ending|theme|main theme|jingle bells|silent night|happy birthday|white christmas|o holy night|ave maria|amazing grace)$'
)
TRANSLATED = re.compile(r'\(.*\b(the|your|my|of|a|love|in)\b.*\)$', re.I)


def year_of(m, j, A, D):
    """The year a title counts from and what an odd one costs it, or None when no source gives a year this artist could have released
    it in: that is a reissue, or somebody else's song of the same name."""
    i = info[m]
    b, e, person = i['b'], i['e'], i['t'] == '1'
    y = j[4]
    yw = wiki_year(m, [j[1]], y)
    ya = int(A[1][4]) if A and A[1][4].isdigit() and int(A[1][4]) > 1900 else 0
    said = y and (abs(ya - y) < 2 or yw == y)  # two sources date it the same
    if yw and (not y or yw < y):
        y = yw
    if ya and ya < y - 1 and (not b or ya > b + 10):
        y = ya
    y, by = discogs_year(m, [j[1]], y, 'musicbrainz', 0, ya)
    if by == 'discogs':
        by_session[(m, j[1])] = by
    if not y:
        # an artist of the download age, or a date within a lifetime that is over: the release, not a reissue
        ok = ya and b and (b >= (1975 if person else 1995) or (e and person and b + 11 < ya <= e))
        return (ya if ok else 0), 0  # without a year only a well known song is taken
    if plausible(i, y):
        if person and b and y - b > 66:  # mostly the year of a reissue
            if said and ((A and A[0] < 12) or yw == y or (D and D[0] > 500000 and y > 2004)):
                return y, 6
            return 0, 0  # it is taken without a year, if it is well known
        if person and b and y - b > 52:
            return y, 4 if said else 14
        return y, 0 if b else 3
    if said and 1993 <= e < y <= e + 12:
        return y, 6  # left behind by the artist and released since
    return None


LONG = set('EG LB SY IQ JO PS SA KW BH AE QA OM YE MA TN DZ LY SD IN PK BD IR AF AZ'.split())  # as in step 10
FAMOUS = collections.defaultdict(
    dict
)  # artist -> title key -> year: songs with an article in eight Wikipedias or more (step 27)
for _, names, who, y, _ in lines('wd_famous.jsonl'):
    if not y and len(who) > 3:
        continue  # an old song that many have sung, and nothing says which of them made it known
    for t in names:
        for k in {*keys(t), key(re.sub(r'\s*\([^()]*\)$', '', t))}:
            for m, _ in who:
                FAMOUS[m][k] = y or 0


def famous(m, k, y):
    """Whether everybody should find this song here. The article names those who sang it later as well: the year tells them apart."""
    w = FAMOUS[m].get(k) if m in FAMOUS else None
    return w is not None and (not w or not y or abs(y - w) < 4)


JOINT = {}  # (artist, title key) -> everyone credited, by number; guests with a minus
for a_, J in itertools.groupby(enumerate(lines('c2_titles.jsonl')), key=lambda x: x[1][0]):
    m = num.get(a_)
    if not m or (info[m]['c'] and info[m]['c'] not in CS) or not any(c.isalnum() for c in info[m]['n']):
        continue
    i = info[m]
    J = list(J)
    if i['t'] == '1' and i['b'] >= 1980:
        # some artists are entered with the year they began as their year of birth
        early = sum(0 <= j[4] - i['b'] < 9 and (j[1] in ap_pos[m] or j[1] in dz_rank[m]) for _, j in J if j[4])
        if early > 2:
            i['b'] = 0
    for line, j in J:
        k, t, n = j[1], j[2], j[3]
        if not k or SKIPN.match(k) or NOT.search(t) or not any(c.isalnum() for c in t):
            continue
        if len(j) > 7:
            JOINT[(m, k)] = j[7]
        A = apple.get(m, {}).get(k)
        if A and A[0] >= GUEST:
            A = None
        D = dz_top.get(m, {}).get(k)
        if D and D[0] < DZ_GUEST / 2:
            D = None
        if A and A[1][5] and not 50000 < A[1][5] < (5400000 if i['c'] in LONG else 960000):
            if not D:
                continue
            A = None
        u = HEARD[line]
        if A or D or u or n > 1:
            o = SIG[m].get(k, 0)
            SIG[m][k] = pack(max(heard_(o), u), max(times_(o), n), since_(o) or j[4])
        if sq(k) in near[m] or sq(norm(t)) in near[m] or any(sq(q) in near[m] for q in keys(t)):
            continue
        y = year_of(m, j, A, D)
        o_, by = old_year(m, [k], y[0] if y else 0, 0)
        if o_:
            y = (o_, min(y[1], 4) if y else 4)
            by_session[(m, k)] = by
        if not y:
            continue
        f = fame(m, max(D[0], 0) if D else 0, u, n, A[0] if A else None, t)
        if TRANSLATED.search(t) and not i['b'] and f < 35:
            continue
        if not (A or D) and n < 5 and (f < 12 or u < 2) and not famous(m, k, y[0]):
            continue  # nobody would take it, and there are hundreds of thousands of them
        T[i['c']].append((f - y[1], m, k, t, y[0], A, D, line, 0, u, n, i['c']))
say('candidate titles', sum(map(len, T.values())))
WD.clear(), DG.clear(), OLD.clear(), OLD_N.clear()  # the machine has eight gigabytes for all of this
gc.collect()
BIG = {
    'US': 190,
    'GB': 170,
    'JP': 150,
    'FR': 150,
    'BR': 150,
    'DE': 120,
    'IT': 130,
    'ES': 120,
    'KR': 130,
    'IN': 130,
    'CN': 120,
    'TW': 120,
    'HK': 100,
    'MX': 130,
    'AR': 120,
    'CA': 120,
    'NG': 110,
    'ZA': 110,
    'JM': 130,
    'CU': 110,
    'CO': 110,
    'CL': 100,
    'TR': 110,
    'EG': 100,
    'ID': 100,
    'PH': 100,
}
newS = []
per = collections.Counter()
sel = collections.Counter()
for cc, L in T.items():
    L.sort(key=lambda x: -x[0])
    if not cc:
        continue  # nobody knows where the artist is from; the second pass may still take the best known songs
    dec = collections.Counter()
    ad = collections.Counter()
    ay = collections.Counter()
    yr = collections.Counter()
    tot = collections.Counter()
    cap = BIG.get(cc, 84)
    sound = sum(1 for x in L if x[5] or x[6])
    for x in L:
        f, m, k, t, y, A, D, _, _, u, n, _ = x
        d = y // 10 * 10
        if d < 1900 or XMAS.search(t):
            continue  # with no year it belongs to no decade; the second pass may still take it
        if not (A or D) and (sound > 400 or f < 12 or u < 2):
            sel['no sound'] += 1
            continue
        few = len(L) < 500
        if (
            dec[d] >= cap
            or yr[y] >= max(9, cap // 7)
            or ad[(m, d)] >= (9 if few else 5)
            or ay[(m, y)] >= (4 if few else 2)
            or tot[m] >= (26 if few else 14)
        ):
            continue
        dec[d] += 1
        yr[y] += 1
        ad[(m, d)] += 1
        ay[(m, y)] += 1
        tot[m] += 1
        newS.append(x)
        per[cc] += 1
say('first pass', len(newS))
# Second pass: whoever is well known, in the world or at home, brings the songs they are known for, whatever the country's list already
# holds; and a song enough people know is in whoever made it.
newS_of = collections.defaultdict(list)
for x in newS:
    newS_of[x[1]].append(x)
WELL_KNOWN = 50
ranked = sorted((m for m in info if m in want), key=lambda m: -pop.get(m, 0))
R1 = {m: i for i, m in enumerate(ranked)}
R2 = {}
k_ = collections.Counter()
for m in ranked:
    c = info[m]['c']
    R2[m] = k_[c]
    k_[c] += 1
STEP = lambda r, S: next((n for lim, n in S if r < lim), 0)


def target(m):
    return max(
        STEP(R1[m], ((100, 50), (400, 40), (1500, 28), (5000, 18), (12000, 12), (22000, 8))),
        STEP(R2[m], ((6, 24), (20, 16), (60, 9), (150, 5), (400, 3)))
        if info[m]['c'] in WEST
        else STEP(R2[m], ((8, 60), (30, 38), (90, 20), (200, 10), (450, 5))),
    )


cand = collections.defaultdict(dict)
for cc, L in T.items():
    for x in L:
        if x[5] or x[6]:
            cand[x[1]][x[2]] = x
was = collections.defaultdict(
    set
)  # what an earlier version of the library had stays, as long as it is still a candidate
for k, m in published.items():
    was[m].add(k)
why = collections.Counter()
left_out = collections.Counter()  # how well known the songs are that were not taken
for m, L in cand.items():
    t = target(m)
    have = {x[2] for x in newS_of[m]}
    xmas = 0
    for i, k in enumerate(best_known(m)):
        x = L.get(k)
        if not x or k in have:
            continue
        f = x[0]
        if XMAS.search(x[3]):
            ok = (f >= 46 and xmas < 4 and 'christmas') or (famous(m, k, x[4]) and 'an article in many languages')
            xmas += bool(ok)
        elif famous(m, k, x[4]):
            ok = 'an article in many languages'
        elif f < 14 or (not x[4] and f < 34 and i > t / 3):  # without a year only what is well known, there or anywhere
            ok = False
        else:
            ok = (
                (i < t and 'among the best known of the artist')
                or (f >= WELL_KNOWN - 6 * (info[m]['c'] not in WEST) and 'well known by itself')
                or (new_id('s', m, k) in was.get(m, ()) and 'published before')
            )
        if ok:
            newS.append(x)
            per[x[-1]] += 1
            why[ok] += 1
        elif f >= 30:
            left_out[int(f) // 3 * 3] += 1
say(
    'new songs',
    len(newS),
    dict(why),
    'not taken, by how well known',
    sorted(left_out.items()),
    'countries',
    len(per),
    'dropped without sound',
    sel['no sound'],
    per.most_common(12),
    per.most_common()[-25:],
)

# Third pass: classics no service gave us a sound for. How often they were released again says that people know them; the player
# looks for their sound when they are asked for.
have_n = collections.Counter(x[1] for x in newS)
chosen = {(x[1], x[2]) for x in newS}
silent = collections.defaultdict(list)
most = collections.Counter()
for cc, L in T.items():
    for x in L:
        most[x[1]] = max(most[x[1]], x[10])
        if not (x[5] or x[6]) and x[4] and (x[1], x[2]) not in chosen and (x[10] >= 5 or famous(x[1], x[2], x[4])):
            silent[x[1]].append(x)
quiet = collections.Counter()
ask_dz = []
for m, L in silent.items():
    t = target(m)
    L.sort(key=lambda x: -x[10])
    F = [x for x in L if famous(m, x[2], x[4])]
    L = [x for x in L if x not in F and x[10] >= 5] if t >= 5 else []
    for i, x in enumerate(F + L[: 2 + (t >= 9) + 2 * (t >= 22)]):
        i -= len(F)
        if i >= 0 and x[10] < 0.3 * most[m]:
            break
        sid = new_id('s', m, x[2])
        names = [norm(n) for n in (info[m]['n'], info[m].get('al')) if n]
        ask_dz.append({'s': sid, 't': x[3], 'a': info[m]['n']})
        D = dz_match(x[3], names, DZ_ASKED.get(sid))
        if D:  # asked for by name (step 16)
            D = (D[1], D[0], D[2])
            newS.append((fame(m, D[0], x[9], x[10], None, x[3]), *x[1:6], D, *x[7:]))
            quiet['found by name'] += 1
        elif i < 0 or (i < 2 and t >= 9 and x[10] >= max(8, 0.6 * most[m])):
            newS.append(x)
            quiet['still silent'] += 1
json.dump(ask_dz, open(os.path.join(CACHE, 'quiet_need.json'), 'w'), ensure_ascii=False)
say('classics no list brought', dict(quiet), 'of', len(ask_dz))
seen_ = set()
L_ = []
for x in newS:  # two spellings of one new title
    q = {(x[1], sq(x[2])), (x[1], sq(norm(x[3]))), (x[1], sq(norm(x[3].replace('&', ' ').replace('+', ' '))))}
    if not q & seen_:
        seen_ |= q
        L_.append(x)
print('spelled twice', len(newS) - len(L_))
newS = L_
del L_, seen_, silent, cand
T.clear(), apple.clear(), dz_top.clear(), DZ_ASKED.clear()  # the chosen titles carry what they need with them
gc.collect()
place_ = {x[7]: i for i, x in enumerate(newS)}  # line of c2_titles.jsonl -> song
for line, j in enumerate(lines('c2_titles.jsonl')):
    i = place_.get(line)
    if i is not None:
        newS[i] = (*newS[i][:7], j[5][0], array.array('i', j[6][:8]).tobytes(), *newS[i][9:])
del place_
# streaming addresses and tags for the chosen recordings
rid = {}
for n_, x in enumerate(newS):
    for r in array.array('i', x[8]):
        rid[r] = n_
U = collections.defaultdict(lambda: collections.defaultdict(list))
for l in open(os.path.join(CACHE, 'mb_rec_url.tsv')):
    a, v = l.rstrip('\n').split('\t')
    a = int(a)
    if a in rid:
        k, _, z = v.partition(':')
        U[rid[a]][k].append(z)
tag = {}
for l in open(DUMP + 'tag', encoding='utf-8'):
    r = l.split('\t', 2)
    tag[int(r[0])] = r[1]
RTG = collections.defaultdict(collections.Counter)
for l in open(DUMP + 'recording_tag', encoding='utf-8'):
    r = l.split('\t', 3)
    a = int(r[0])
    if a in rid and int(r[2]) > 0:
        RTG[rid[a]][tag[int(r[1])]] += int(r[2])
need = {info[x[1]]['i']: x[1] for x in newS}
AT = collections.defaultdict(list)
for l in open(DUMP + 'artist_tag', encoding='utf-8'):
    r = l.split('\t', 3)
    a = int(r[0])
    if a in need and int(r[2]) > 0:
        AT[need[a]].append((tag[int(r[1])], int(r[2])))
del tag
ours = {}
for a, m in mb_of.items():
    if a in arts:
        ours.setdefault(m, a)
made_a = {}


def artist_id(m):
    if m in ours:
        return ours[m]
    if m not in made_a:
        made_a[m] = new_id('a', m)
        arts[made_a[m]] = {'id': made_a[m], 'name': info[m]['n'], 'added': 'catalogue'}
        mb_of[made_a[m]] = m
    return made_a[m]


g_n = 0
for n_, x in enumerate(newS):
    f, m, k, t, y, A, D, mb, rec, u, n, cc = x
    sid = new_id('s', m, k)
    t = plain_title(t).replace('\u2010', '-').replace('\u2019', "'")
    if sid in songs:
        continue
    songs[sid] = {
        'id': sid,
        'title': t,
        'credits': [{'artist': artist_id(m), 'role': 'main'}],
        **({'released': {'year': y, 'source': by_session.get((m, k), 'musicbrainz')}} if y else {}),
        'added': 'catalogue',
    }
    o = {'mb': mb, 'pop': max(1, f)}
    if A:
        o.update({'ap': A[1][0], 'art': A[1][1], 'prev': A[1][2]})
        by_ap[o['ap']] = (A[1][6], int(A[1][4] or 0))
    if D:
        o['dz'] = D[1]
        by_dz[D[1]] = D[2]
    if not o.get('art') and o.get('dz') in cover:
        o['art'] = 'dz:' + cover[o['dz']]
    q = U.get(n_, {})
    if q.get('y'):
        o['yt'] = q['y'][0]
    if q.get('s'):
        o['sp'] = q['s'][0]
    if not D and q.get('d'):
        o['dz'] = int(q['d'][0])
    if not A and q.get('a'):
        o['ap'] = int(q['a'][0].split(':')[0])
    style = (RTG[n_].most_common(10) if n_ in RTG else [], AT.get(m, []))
    label = A[1][3] if A else ''
    g = and_known(ST.fine(*style, cc, y, label) or ST.fine([], DGS.get(m) or [], cc, y, label), m, cc, y)
    if g:
        o['g'] = g
        g_n += 1
    o['b'] = ST.broad(*style, label) or ST.broad([], DGS.get(m) or [], label)
    media[sid] = {a: b for a, b in o.items() if b}
    made_by[sid] = (m, k)
say('library now', len(songs), 'new with a genre', g_n)
# A song by several is credited to all of them, in the order of the record's own credit: "I Remember" is Kaskade's and deadmau5's.
n_joint = 0
for k, s in songs.items():
    if len(s['credits']) != 1:
        continue
    a = s['credits'][0]['artist']
    m = mb_of.get(a)
    J = next(
        (JOINT[(m, q)] for q in ([made_by[k][1]] if k in made_by else []) + keys(s['title']) if (m, q) in JOINT), ()
    )
    for i in J:
        x = num.get(abs(i))
        if x and x != m:
            b = artist_id(x)
            if b not in {c['artist'] for c in s['credits']}:
                s['credits'].append({'artist': b, 'role': 'featured' if i < 0 else 'main'})
    n_joint += len(s['credits']) > 1
JOINT.clear()
say('credited to several', n_joint, 'artists now', len(arts))
# a song nobody labelled is filed as most of its artist's songs are
B_of = collections.defaultdict(collections.Counter)
for k, s in songs.items():
    if k in media and media[k].get('b') and s['credits']:
        B_of[s['credits'][0]['artist']][media[k]['b']] += 1
for k, s in songs.items():
    if k in media and not media[k].get('b') and s['credits'] and B_of[s['credits'][0]['artist']]:
        media[k]['b'] = B_of[s['credits'][0]['artist']].most_common(1)[0][0]
# and has the genre that four in five of them have
G_of, G_n = collections.defaultdict(collections.Counter), collections.Counter()
KEYED = collections.defaultdict(set)  # songs that stand under a genre as its examples
for r in rows('data/links/g/*.json'):
    if r.get('song'):
        KEYED[r['song']].add(r['scope'].split(':')[1])
for k, s in songs.items():
    g = set(media.get(k, {}).get('g') or ()) | KEYED.get(k, set())
    if g and s['credits']:
        G_of[s['credits'][0]['artist']].update(g)
        G_n[s['credits'][0]['artist']] += 1
for k, s in songs.items():
    if k in media and s['credits'] and not media[k].get('g') and k not in KEYED and media[k].get('b') != 'holiday':
        a = s['credits'][0]['artist']
        if G_n[a] >= 4 and G_of[a].most_common(1)[0][1] >= 0.8 * G_n[a]:
            media[k]['g'] = [G_of[a].most_common(1)[0][0]]
say('filed', sum(bool(o.get('g')) for o in media.values()), 'broadly', sum(bool(o.get('b')) for o in media.values()))


# ---- one recording, one song ----
# A duet is in the lists of both its singers, and charts credit a song each in their own way ("Fairytale of New York" by The Pogues, by
# The Pogues and Kirsty McColl): one record, credited to everyone the service names. A later version that was matched to the first
# recording is another song, and loses a sound that is not its own.
def named(k, R):
    """The credited artists of a song that a service's line of names holds, in its order."""
    hay = f' {norm(R)} '
    L = []
    for c in songs[k]['credits']:
        r = arts.get(c['artist'], {})
        at = [
            hay.find(f' {norm(x)} ')
            for x in (r.get('name'), r.get('alias'), info.get(mb_of.get(c['artist']), {}).get('n'))
            if x
        ]
        at = [i for i in at if i >= 0]
        if at:
            L.append((min(at), c['artist']))
    return [a for _, a in sorted(L)]


def fit(k, R):
    L = named(k, R)
    C = [c['artist'] for c in songs[k]['credits']]
    return (len(L) == len(C) > 0) + 0.5 * bool(L and L[0] == C[0]) if R else 0


year_ = lambda k: (songs[k].get('released') or {}).get('year') or 0
shared = collections.defaultdict(list)
for k, o in media.items():
    if songs[k]['credits']:
        for f in ('ap', 'dz', 'mb'):
            if o.get(f):
                shared[(f, o[f], sq(core(songs[k]['title'])))].append(k)
        if len(songs[k]['credits']) > 1:
            who = ' '.join(sorted(c['artist'] for c in songs[k]['credits']))
            shared[('who', who, sq(core(songs[k]['title'])))].append(k)
into, muted = {}, 0


def end(k):
    while k in into:
        k = into[k]
    return k


def fold(a, b):
    """The second song becomes part of the first."""
    for g, v in media[b].items():
        media[a].setdefault(g, v)
    media[a]['pop'] = max(media[a].get('pop', 0), media[b].get('pop', 0))
    if not year_(a) and year_(b):
        songs[a]['released'] = songs[b]['released']
    if not songs[a].get('genre') and songs[b].get('genre'):
        songs[a].update({g: songs[b][g] for g in ('genre', 'genre_basis') if songs[b].get(g)})
    into[b] = a
    del songs[b], media[b]
    made_by.pop(b, None)


for (f, i, _), L in sorted(shared.items(), key=lambda x: str(x[0])):
    L = list(dict.fromkeys(map(end, L)))
    if len(L) < 2:
        continue
    R, ry = by_ap.get(i, ('', 0)) if f == 'ap' else (by_dz.get(i, ''), 0)
    same = lambda k: f == 'who' or media[k].get(f) == i
    L.sort(key=lambda k: (songs[k].get('added') == 'catalogue', -CH_S[k], -fit(k, R), -media[k].get('pop', 0), k))
    for b in L[1:]:
        a = L[0]
        if a not in songs or b not in songs or not same(a) or not same(b):
            continue
        both = {c['artist'] for c in songs[a]['credits']} & {c['artist'] for c in songs[b]['credits']}
        apart = abs(year_(a) - year_(b)) if year_(a) and year_(b) else 0
        cats = songs[a].get('added') == songs[b].get('added') == 'catalogue'
        if (f == 'mb' and not both and apart > 1) or (f == 'who' and apart > 3):
            continue
        if apart > 3 and not (cats and R and fit(a, R) >= 1 and fit(b, R) >= 1):
            # two versions: the sound stays with the one the service names, or whose year is nearer
            w = [(fit(k, R), -abs(year_(k) - ry) if ry else 0) for k in (a, b)]
            if w[0] == w[1]:
                continue
            k = b if w[0] > w[1] else a
            for g in ('ap', 'prev') if f == 'ap' else (f,):
                media[k].pop(g, None)
            if str(media[k].get('art', '')).startswith('dz:') == (f == 'dz') and f != 'mb':
                media[k].pop('art', None)
            muted += 1
            continue
        A_ = [c for k in (a, b) for c in songs[k]['credits']]
        told = named(a, R) + named(b, R)
        hay = f' {norm(R)} '
        if told:
            first_ = {c['artist']: c for c in reversed(A_)}
            place_ = {
                x: min(hay.find(f' {norm(n_)} ') % 10**6 for n_ in (arts[x].get('name'), arts[x].get('alias')) if n_)
                for x in told
            }
            songs[a]['credits'] = [first_[x] for x in sorted(dict.fromkeys(told), key=lambda x: place_[x])]
            songs[a]['credits'][0] = {**songs[a]['credits'][0], 'role': 'main'}
        fold(a, b)
# one song under titles that no rule would join, written down by hand
for r in json.load(open(os.path.join(REPO, 'data', 'same_song.json'), encoding='utf-8')):
    A_ = {a for a, x in arts.items() if norm(x['name']) == norm(r['artist'])}
    T_ = {sq(core(x)) for x in (r['title'], *r['also'])}
    L = [k for k, s in songs.items() if s['credits'] and s['credits'][0]['artist'] in A_ and sq(core(s['title'])) in T_]
    L.sort(key=lambda k: (songs[k].get('added') == 'catalogue', -CH_S[k], -media[k].get('pop', 0), k))
    for b in L[1:]:
        fold(L[0], b)
    if L:
        songs[L[0]].update(title=r['title'], released={'year': r['year'], 'source': 'by hand'})
# the same people and the same title are one song, however far the years on record are apart. The earlier year is the song's, unless
# far fewer people know that recording: then it was somebody else's idea of the song
twice = collections.defaultdict(list)
for k, s in songs.items():
    twice[frozenset(c['artist'] for c in s['credits']), norm(s['title']).replace(' ', '')].append(k)
for (_, x), L in twice.items():
    if len(L) > 1 and x:
        L.sort(key=lambda k: (songs[k].get('added') == 'catalogue', -CH_S[k], -media[k].get('pop', 0), k))
        a = L[0]
        for b in L[1:]:
            if 0 < year_(b) < year_(a) and media[b].get('pop', 0) >= 0.7 * media[a].get('pop', 0):
                songs[a]['released'] = songs[b]['released']
            fold(a, b)
if into:
    for p in glob.glob(REPO + '/data/links/*/**/*.json', recursive=True):
        L = list(rows(os.path.relpath(p, REPO)))
        if not any(r.get('song') in into for r in L):
            continue
        O = {}
        for r in L:
            if r.get('song') in into:
                r['song'] = end(r['song'])
            q = (
                r.get('song') or r.get('release') or json.dumps(r),
                r['scope'],
                r['role'] if r['scope'][0] == 'g' else '',
            )
            if q not in O or (r.get('rank') or 999) < (O[q].get('rank') or 999):
                O[q] = r
        dump(p, list(O.values()))
say('one recording under two names', len(into), 'versions that had the sound of another', muted)

# ---- within each artist, the numbers go to the songs in the order people know them ----
mine_ = collections.defaultdict(list)
for k, (m, kk) in made_by.items():
    if k in media and not XMAS.search(songs[k]['title']):
        mine_[m].append((k, kk))
for m, L in mine_.items():
    if len(L) > 1:
        place = {q: i for i, q in enumerate(best_known(m))}
        v = sorted((media[k].get('pop', 0) for k, _ in L), reverse=True)
        L.sort(key=lambda x: (place.get(x[1], 9999), -media[x[0]].get('pop', 0)))
        for (k, _), p in zip(L, v):
            media[k]['pop'] = p or 1
say('songs put in order for', len(mine_), 'artists')

# ---- titles spelled in Latin letters, for search only ----
from unidecode import unidecode
import pykakasi

KK = pykakasi.kakasi()


def roman(t, cc):
    if latin(t):
        return ''
    if re.search(r'[\u3040-\u30ff]', t) or (cc == 'JP' and re.search(r'[\u4e00-\u9fff]', t)):
        return norm(' '.join(x['hepburn'] for x in KK.convert(t)))
    if re.search(r'[\u4e00-\u9fff]', t):
        a = ''.join(pypinyin.lazy_pinyin(t))
        return norm(' '.join(pypinyin.lazy_pinyin(t)) + ' ' + a)
    return norm(unidecode(t))


for k, s in songs.items():
    if latin(s['title']):
        continue
    c = s['credits'][0]['artist'] if s['credits'] else ''
    r = roman(s['title'], country_of(c))
    if r and k in media:
        media[k]['rom'] = r[:80]
say('romanised', sum('rom' in o for o in media.values()))

# ---- artists ----
fold_ = lambda s: norm(s).replace(' ', '')
for a, r in arts.items():
    m = mb_of.get(a)
    if not m or m not in info:
        continue
    i = info[m]
    r['mb'] = m
    # the other name: first the one in another script (少女時代 is Girls' Generation), then one that is plainly another name
    more = [x for x in (i['n'], i.get('al')) if x and norm(x) != norm(r['name'])]
    other = next((x for x in more if latin(x) != latin(r['name'])), '') or next(
        (x for x in more if fuzz.token_set_ratio(norm(x), norm(r['name'])) < 80), ''
    )
    for k, v in (
        ('country', i['c'] if i['c'] in CS else ''),
        ('born', i['b']),
        ('ended', i['e'] if i['e'] >= i['b'] else 0),
        ('apple', apple_id.get(m, (0, 0))[1]),
        ('alias', other),
    ):
        if v:
            r[k] = v
    if i['t'] == '1':
        r['person'] = True
    if 'city' in i:
        r['city'] = CITY[i['city']]['name']


# Other names people know them by, for search only: how a name in another script sounds, and what MusicBrainz lists besides.
also = collections.defaultdict(list)
who_ = {info[m]['i']: a for a, m in mb_of.items() if a in arts and m in info}
for l in open(DUMP + 'artist_alias', encoding='utf-8'):
    r = l.split('\t')
    a = who_.get(int(r[1]))
    if a and r[6] != '2' and r[2] and len(r[2]) < 60:  # 2: a legal name nobody calls them by
        also[a].append((r[14] != 't', r[6] == '3', r[2]))  # the main one of a language first, search hints last
for a, r in arts.items():
    r.pop('rom', None)
    r.pop('also', None)
    own = [r['name'], r.get('alias') or '']
    seen = {fold_(x) for x in own}
    L = []
    for x in own:
        if x and not latin(x):
            w = roman(x, r.get('country', '')).split()
            joined = len(w) > 2 and w[-1] == ''.join(w[:-1])  # a Chinese name syllable by syllable, and in one word
            L += [' '.join(w[:-1]), w[-1]] if joined else [' '.join(w)]
    L += [x for _, _, x in sorted(also[a], key=lambda x: x[:2])]
    out = []
    for x in L:
        k = fold_(x)
        if k and k not in seen and not any(k in q or q in k for q in seen if min(len(k), len(q)) > 5) and len(out) < 6:
            seen.add(k)
            out.append(x)
    if out:
        r['also'] = out


say('artists with other names', sum('also' in r for r in arts.values()))


def shard(d, recs, pre):
    B = collections.defaultdict(list)
    for r in recs:
        B[r[pre][2]].append(r)
    for k, L in B.items():
        dump(f'{REPO}/data/{d}/{k}.json', sorted(L, key=lambda r: r[pre]))


# an artist whose last song went, and who made no release we list, goes too
used_ = {c['artist'] for s in songs.values() for c in s['credits']} | {
    c['artist'] if isinstance(c, dict) else c
    for r in json.load(open(REPO + '/data/releases.json'))
    for c in r['credits']
}
for a in [a for a in arts if a not in used_]:
    del arts[a]

for j in json.load(open(REPO + '/data/not_genre.json', encoding='utf-8'))['artists']:
    for k, x in songs.items():
        if (
            k in media
            and arts[x['credits'][0]['artist']].get('mb') == j['mb']
            and set(media[k].get('g', ())) & set(j['not'])
        ):
            media[k]['g'] = [g for g in media[k]['g'] if g not in j['not']] or [j['genre']]
say('genres of the concert hall taken from other songs', concert_only(songs, media))
say('Afrobeat told from Afrobeats', afrobeats(songs, media, arts))
shown = {(r['song'], r['scope'][2:]) for r in rows('data/links/g/*.json') if r.get('song')}
say('dance genres that came with a remix', remixed(songs, media, shown))
say('genres that do not go with the filing taken out', drop_odd(media.values()))
shard('songs', songs.values(), 'id')
shard('artists', arts.values(), 'id')
shard('media', ({'song': k, **v} for k, v in media.items()), 'song')
say('written')
