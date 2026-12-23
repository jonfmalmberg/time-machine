"""Step 7: put everything the downloads say into data/.
   data/media/     per song: sound and artwork addresses, video, how well known it is, genre tags (refreshed by script)
   data/artists/   country, city, years, other name, MusicBrainz id
   data/songs/     new songs for every country, and first years for songs that had none
Nothing already recorded from a checked source is overwritten. Songs already in the library keep their keys."""

import sys, collections, math, re, time, os
from common import *

t0 = time.time()
say = lambda *a: print(round(time.time() - t0), 's', *a, flush=True)
NOW = 2026
songs = {r['id']: r for r in rows('data/songs/*.json')}
arts = {r['id']: r for r in rows('data/artists/*.json')}
C = json.load(open(REPO + '/data/countries.json'))
CS = {c['id'] for c in C}
CITY = json.load(open(REPO + '/data/cities.json'))
old_songs = {k for k, s in songs.items() if s.get('added') != 'catalogue'}
old_arts = {k for k, a in arts.items() if a.get('added') != 'catalogue'}
songs = {k: v for k, v in songs.items() if k in old_songs}
arts = {k: v for k, v in arts.items() if k in old_arts}  # a rerun rebuilds what an earlier run added
known_mb = {a: r['mb'] for a, r in arts.items() if r.get('mb')}
for r in arts.values():
    for f in ('mb', 'country', 'city', 'born', 'ended', 'alias', 'person'):
        r.pop(f, None)
say('library', len(songs), 'songs', len(arts), 'artists')

# ---- who is who ----
mb_of = dict(known_mb)
info = {}
for j in lines('artists_mb.jsonl'):
    mb_of[j['id']] = j['mb']
KEEP = json.load(open(os.path.join(CACHE, 'c1_artists.json')))
want = set(mb_of.values()) | set(KEEP)
num = {}
for l in open(os.path.join(CACHE, 'mb_artist_country.tsv'), encoding='utf-8'):
    i, m, n, c, b, e, t, _ = (l.rstrip('\n').split('\t') + [''])[:8]
    if m in want:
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
say('artists known', len(info), 'recordings with listeners', len(rpop))
# artists of ours that had no match before: the same name and at least one title in common with an artist the catalogue brings
byname = collections.defaultdict(set)
for m in KEEP:
    if m in info:
        byname[norm(info[m]['n'])].add(m)
mine = collections.defaultdict(set)
for s in songs.values():
    for c in s['credits']:
        if c['artist'] not in mb_of and norm(arts.get(c['artist'], {}).get('name', '')) in byname:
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


for l in open(DUMP + 'artist', encoding='utf-8'):
    r = l.split('\t')
    i = int(r[0])
    if i in num:
        o = info[num[i]]
        for a in (r[11], r[17]):
            if a != '\\N' and o['c'] and 'city' not in o:
                x = city_of(int(a), o['c'])
                if x is not None:
                    o['city'] = x
# the name in Latin letters, where the artist's own name is written in another script
ali = collections.defaultdict(list)
for l in open(DUMP + 'artist_alias', encoding='utf-8'):
    r = l.rstrip('\n').split('\t')
    a = int(r[1])
    if a in num and not latin(info[num[a]]['n']) and latin(r[2]):
        ali[a].append(((r[3] == 'en') * 4 + (r[14] == 't') * 2 + (r[7] != '3'), -len(r[2]), r[2]))
for a, L in ali.items():
    info[num[a]]['al'] = max(L)[2]
say('cities', sum('city' in o for o in info.values()), 'latin names', len(ali))

# ---- the services ----
BAD = re.compile(
    r'karaoke|tribute|made famous|in the style of|originally performed|cover version|8.?bit|lullaby|ringtone|music box',
    re.I,
)
LIVE = re.compile(
    r'\b(live|remix|mix|instrumental|acoustic|demo|version|edit|sped up|slowed|nightcore|a cappella|acapella)\b|ライブ|现场|現場|伴奏',
    re.I,
)
apple = {}  # mb id -> {title key: (order, track)}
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
seen = 0
for f in ('apple_artists.jsonl', 'apple_artists2.jsonl'):
    for j in lines(f):
        m = src.get(j['a'])
        if not m:
            continue
        d = apple.setdefault(m, {})
        for k, t in enumerate(j['t']):
            if not t[1] or BAD.search((t[1] or '') + ' ' + (t[3] or '')):
                continue
            x = key(t[1])
            p = k + (40 if LIVE.search(t[1]) else 0) + (0 if t[6] else 500)
            if x not in d or p < d[x][0]:
                d[x] = (p, [t[0], art_ref(t[7]), prev_ref(t[6]), t[5] or '', (t[4] or '')[:4], t[8] or 0])
                seen += 1
say('apple artists', len(apple), 'titles', seen)
dz_top = {}
dsrc = {}
p = os.path.join(CACHE, 'deezer_src2.tsv')
if os.path.exists(p):
    for l in open(p):
        d, m = l.split()
        dsrc[d] = m
for j in lines('deezer_top.jsonl'):
    m = dsrc.get(j['d'])
    if not m:
        continue
    d = dz_top.setdefault(m, {})
    for t in j['t']:
        if not t[1] or BAD.search(t[1] + ' ' + (t[5] or '')):
            continue
        x = key(t[1])
        r = (t[3] or 0) - (300000 if LIVE.search(t[1]) else 0)
        if x not in d or r > d[x][0]:
            d[x] = (r, t[0])
found_fans = {}
cover = {}  # cover: Deezer song -> its album picture
for f in ('deezer_found.jsonl', 'deezer_pics.jsonl'):
    for j in lines(f):
        if not j.get('d'):
            continue
        m = j['m']
        dsrc.setdefault(str(j['d']), m)
        d = dz_top.setdefault(m, {})
        if j.get('fans'):
            found_fans[m] = max(found_fans.get(m, 0), j['fans'])
        for t in j['t']:
            if t[6]:
                cover[t[0]] = t[6]
            if not t[1] or BAD.search(t[1] + ' ' + (t[5] or '')):
                continue
            x = key(t[1])
            r = (t[3] or 0) - (300000 if LIVE.search(t[1]) else 0)
            if x not in d or r > d[x][0]:
                d[x] = (r, t[0])
from rapidfuzz import fuzz

dz_song = {}
for j in lines('deezer_songs.jsonl'):
    s = songs.get(j['s'])
    if not s or not j.get('c'):
        continue
    names = [norm(arts[c['artist']]['name']) for c in s['credits'] if c['artist'] in arts] or [
        norm(s.get('credit_text') or '')
    ]
    t = core(s['title'])
    best = None
    for c in j['c']:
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
            v = ts + as_ + (c['r'] or 0) / 1e5 - (12 if LIVE.search(c['t']) and not LIVE.search(s['title']) else 0)
            if best is None or v > best[0]:
                best = (v, c['id'], c['r'] or 0)
    if best:
        dz_song[j['s']] = best[1:]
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
    if n:
        P.append((0.13 if west else 0.08, 100 * lg(1 + n) / lg(400)))
    if order is not None and order < 200:
        P.append((0.18 if west else 0.36, max(0, A_pop(m) * 1.02 - 6.5 * math.log2(1 + order))))
    elif not west and rank > 0:
        P.append((0.12, A_pop(m) * 0.8))
    if sid and CH_S[sid]:
        P.append((0.10 if west else 0.2, min(100, 52 + 11 * math.log2(CH_S[sid]) + max(0, 14 - PEAK[sid]) * 0.9)))
    if not P:
        return 0
    w = sum(a for a, _ in P)
    v = sum(a * min(100, b) for a, b in P) / w
    return round(max(1, min(99, v * (0.78 + 0.22 * min(1, w / 0.7)))))


# ---- genres from tags ----
G = json.load(open(REPO + '/data/genres.json'))
GD = {g['id']: g for g in G}
GR = json.load(open(REPO + '/data/groups.json'))
direct = collections.defaultdict(set)
loose = {}
for g in G:
    for nm in [g['name']] + (g.get('aliases') or []) + (g.get('subgenres') or []):
        nm = nm if isinstance(nm, str) else nm.get('name', '')
        direct[norm(nm)].add(g['id'])
        direct[norm(re.sub(r'\(.*?\)', '', nm))].add(g['id'])
        for q in re.findall(r'\(([^)]+)\)', nm):
            if len(q) > 3 and q[0].islower():
                direct[norm(q)].add(g['id'])
MAN = {
    'synth pop': 'synthpop',
    'synthpop': 'synthpop',
    'soft rock': 'softrock',
    'aor': 'softrock',
    'soul': 'soul',
    'motown': 'soul',
    'classic soul': 'soul',
    'country': 'country',
    'reggae': 'reggae',
    'dub': 'dub',
    'new wave': 'synthpop',
    'europop': 'europop',
    'teen pop': 'teenpop',
    'boy band': 'teenpop',
    'southern hip hop': 'southern',
    'dirty south': 'southern',
    'grunge': 'grunge',
    'garage rock': 'garage',
    'post punk': 'postpunk',
    'mpb': 'mpb',
    'tropicalia': 'mpb',
    'rave': 'rave',
    'dance pop': 'dancepop',
    'electropop': 'electropop',
    'pop rap': 'poprap',
    'hard rock': 'metal',
    'singer songwriter': 'folkrev',
    'vocal jazz': 'tinpan',
    'traditional pop': 'tinpan',
    'soukous': 'rumbacongo',
    'congolese rumba': 'rumbacongo',
    'afrobeats': 'afrobeats',
    'mandopop': 'shidaiqu',
}
for k, v in MAN.items():
    if v in GD:
        direct[k] = {v}
direct.pop('', None)
direct.pop('pop', None)
direct.pop('rock', None)
for g in GR:
    k = norm(g['name'])
    if k not in direct and g.get('kind') != 'near':
        loose[k] = [x for x in g['genres'] if x in GD]
PRES = collections.defaultdict(dict)
for r in rows('data/presence.json'):
    if len(r['place']) == 2 and r.get('from') is not None:
        o = PRES[r['genre']].setdefault(r['place'], [9999, -9999, 0])
        o[0] = min(o[0], r['from'])
        o[1] = max(o[1], r.get('to') or NOW)
        o[2] = max(o[2], r.get('strength') or 0.5)


def fits(g, cc, y):
    d = GD[g]
    f = 1.0
    if y:
        if y < d['began'] - 3:
            return 0
        if d.get('ended') and y > d['ended'] + 12:
            f *= 0.45
    if cc:
        p = PRES.get(g, {})
        if d['origin'].get('country') == cc:
            f *= 1.5
        elif cc in p:
            f *= 1.15 if not y or p[cc][0] - 4 <= y <= p[cc][1] + 12 else 0.6
        else:
            f *= 0.4
    return f


def genres_for(tags, atags, cc, y):
    """At most three genres, only from tags that name one plainly; a broad tag counts when the place and year leave a single possibility."""
    S = collections.Counter()
    for T, w0 in ((tags, 1.0), (atags, 0.45)):
        top = max((n for _, n in T), default=1) or 1
        for t, n in T:
            k = norm(t)
            w = w0 * (0.35 + 0.65 * n / top)
            if k in direct:
                L = direct[k]
                F = [(fits(g, cc, y), g) for g in L]
                F = [x for x in F if x[0] > 0]
                for f, g in F:
                    S[g] += w * f / len(F) ** 0.5
            elif k in loose:
                F = [(fits(g, cc, y), g) for g in loose[k]]
                F = [x for x in F if x[0] >= 1]
                if len(F) == 1:
                    S[F[0][1]] += w * 0.7 * F[0][0]
    L = S.most_common(4)
    return [g for g, v in L if v >= 0.3 and v >= L[0][1] * 0.4][:3] if L else []


atags = {}
for j in lines('artists_mb.jsonl'):
    atags[j['mb']] = j.get('tags') or []
APG = {
    'Reggae': 'reggae',
    'Bossa Nova': 'bossa',
    'MPB': 'mpb',
    'K-Pop': 'kpop',
    'J-Pop': 'jpop',
    'Fado': 'fado',
    'Flamenco': 'flamenco',
    'Dangdut': 'dangdut',
    'Tango': 'tango',
    'Samba': 'samba',
    'Sertanejo': 'sertanejo',
    'Forró': 'forro',
    'Afrobeats': 'afrobeats',
    'Amapiano': 'amapiano',
    'Kwaito': 'kwaito',
    'Cantopop/HK-Pop': 'cantopop',
    'Dancehall': 'dancehall',
    'Ska': 'ska',
    'Soca': 'soca',
    'Enka': 'enka',
    'Kayokyoku': 'kayokyoku',
    'Rai': 'rai',
    'Highlife': 'highlife',
    'Zydeco': 'zydeco',
    'Bluegrass': 'bluegrass',
    'Grime': 'grime',
    'Techno': 'techno',
    'House': 'house',
    'Trance': 'trance',
    'Trot': 'trot',
    'Klezmer': 'klezmer',
    'Honky Tonk': 'honkytonk',
    'Outlaw Country': 'outlaw',
    'Doo Wop': 'doowop',
    'Bebop': 'bebop',
    'Big Band': 'swing',
    'Disco': 'disco',
    'Funk': 'funk',
    'Opera': 'opera',
    'Baroque': 'baroque',
}
APG = {k: v for k, v in APG.items() if v in GD}

# ---- songs already in the library ----
S_mb = {j['s']: j for j in lines('songs_mb.jsonl')}
media = {}
first = {}
before = {r['song']: r for r in rows('data/media/*.json')}
for r in rows('data/links/c/*/*.json'):
    p = r['scope'].split(':')[2]
    if len(p) == 4:
        first[r['song']] = min(first.get(r['song'], 9999), int(p))
stat = collections.Counter()
used = collections.defaultdict(set)  # mb artist id -> title keys the library already holds
sq = lambda k: k.replace(' ', '')
near = collections.defaultdict(set)  # the same, with the spaces out: "Im Nin'alu" and "Im Nin' Alu" are one song
NOT = re.compile(r'colspan|rowspan|\{\{|\}\}|\[\[|<ref|</|\[\d+\]|^unknown$', re.I)


def country_of(a):
    m = mb_of.get(a)
    return info[m]['c'] if m in info and info[m]['c'] in CS else ''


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
        if A:
            am = m
            order = A[0]
            break
    if A:
        o.update({'ap': A[1][0], 'art': A[1][1], 'prev': A[1][2]})
    D = dz_song.get(k)
    if not D:
        for m in ms:
            hit = [dz_top[m][k_] for k_ in KK if k_ in dz_top.get(m, {})]
            if hit:
                r, i = max(hit)
                D = (i, max(r, 0))
                break
    if D:
        o['dz'] = D[0]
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
    y0 = (s.get('released') or {}).get('year') if (s.get('released') or {}).get('source') != 'musicbrainz' else None
    ym = x.get('y')
    yl = first.get(k)
    y = y0
    if not y:
        c = [v for v in (yl, ym) if v]
        if yl and ym and ym < yl - 25:
            c = [yl]  # a title this much older than its chart run is usually another song of the same name
        y = min(c) if c else None
        if y:
            s['released'] = {'year': y, 'source': 'musicbrainz' if ym and y == ym else 'first list'}
    cc = next((country_of(c['artist']) for c in s['credits'] if country_of(c['artist'])), '')
    o['pop'] = fame(am, D[1] if D else 0, rpop.get(x.get('mb'), 0), x.get('n', 0), order, s['title'], k)
    g = genres_for(x.get('tags', []), atags.get(am, []), cc, y) if not s.get('genre') else []
    if A and not g and not s.get('genre') and A[1][3] in APG and fits(APG[A[1][3]], cc, y) >= 1:
        g = [APG[A[1][3]]]
    if g:
        o['g'] = g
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


def b_known(i):
    return bool(i['b'])


# ---- new songs: what the best known artists of each country released, decade by decade ----
RT = {}
rid_need = set()
T = collections.defaultdict(list)
SKIPN = re.compile(
    r'^(untitled|intro|outro|interlude|prologue|epilogue|opening|ending|theme|main theme|jingle bells|silent night|happy birthday|white christmas|o holy night|ave maria|amazing grace)$'
)
for j in lines('c2_titles.jsonl'):
    m = num.get(j[0])
    if not m or not j[4]:
        continue
    i = info[m]
    y = j[4]
    b, e, t = i['b'], i['e'], i['t']
    if (
        i['c'] not in CS
        or sq(j[1]) in near[m]
        or sq(norm(j[2])) in near[m]
        or any(sq(k_) in near[m] for k_ in keys(j[2]))
        or SKIPN.match(j[1])
        or not j[1]
        or NOT.search(j[2])
        or not any(c.isalnum() for c in j[2])
        or not any(c.isalnum() for c in i['n'])
        or XMAS.search(j[2])
        or re.search(r'\(.*\b(the|your|my|of|a|love|in)\b.*\)$', j[2], re.I)
        and not b_known(i)
    ):
        continue
    pen = 0
    if t == '1' and b:
        age = y - b
        if age < 11 or age > 66 or (e and y > e + 1):
            continue
        if age > 52:
            pen = 14
    elif b and (y < b - 2 or (e and y > e + 3)):
        continue
    elif not b:
        pen = 3
    A = apple.get(m, {}).get(j[1])
    D = dz_top.get(m, {}).get(j[1])
    u = max((rpop.get(x, 0) for x in j[5]), default=0)
    if A and A[1][4].isdigit() and int(A[1][4]) < y - 1 and int(A[1][4]) > 1900 and (not b or int(A[1][4]) > b + 10):
        y = int(A[1][4])
    f = fame(m, max(D[0], 0) if D else 0, u, j[3], A[0] if A else None, j[2])
    if A and A[1][5] and not 50000 < A[1][5] < 960000:
        continue
    T[i['c']].append((f - pen, m, j[1], j[2], y, A, D, j[5][0], j[6], u, j[3]))
say('candidate titles', sum(map(len, T.values())))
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
    dec = collections.Counter()
    ad = collections.Counter()
    ay = collections.Counter()
    yr = collections.Counter()
    tot = collections.Counter()
    cap = BIG.get(cc, 84)
    sound = sum(1 for x in L if x[5] or x[6])
    for x in L:
        f, m, k, t, y, A, D, mb, rec, u, n = x
        d = y // 10 * 10
        if d < 1900:
            continue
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
        newS.append(x + (cc,))
        per[cc] += 1
say('first pass', len(newS))
# Second pass: whoever is well known, in the world or at home, brings the songs they are known for, whatever the country's list already holds.
chosen = {(x[1], x[2]) for x in newS}
ranked = sorted(info, key=lambda m: -pop.get(m, 0))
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
        STEP(R1[m], ((60, 44), (250, 34), (1000, 22), (3000, 13), (8000, 7), (16000, 4))),
        STEP(R2[m], ((6, 24), (20, 16), (60, 9), (150, 5), (400, 3))),
    )


byart = collections.defaultdict(list)
for cc, L in T.items():
    for x in L:
        if (x[5] or x[6]) and (x[1], x[2]) not in chosen:
            byart[x[1]].append(x + (cc,))
extra = 0
first_n = collections.Counter(x[1] for x in newS)
for m, L in byart.items():
    t = target(m)
    n_ = len(used.get(m, ())) + first_n[m]
    got = 0
    L.sort(key=lambda x: (x[5][0] if x[5] else 400, -x[0]))
    top = [x for x in L if x[5] and x[5][0] < t * 0.6]
    rest = sorted((x for x in L if x not in top), key=lambda x: -x[0])
    for i, x in enumerate(top + rest):
        if x[0] < 14 or got >= t or (i >= len(top) and n_ + got >= t):
            break  # the artist's own best known songs always, others up to the target
        newS.append(x)
        per[x[-1]] += 1
        got += 1
        extra += 1
say(
    'new songs',
    len(newS),
    'of them by who made them',
    extra,
    'countries',
    len(per),
    'dropped without sound',
    sel['no sound'],
    per.most_common(12),
    per.most_common()[-25:],
)

seen_ = set()
L_ = []
for x in newS:  # two spellings of one new title
    q = {(x[1], sq(x[2])), (x[1], sq(norm(x[3])))}
    if not q & seen_:
        seen_ |= q
        L_.append(x)
print('spelled twice', len(newS) - len(L_))
newS = L_
# streaming addresses and tags for the chosen recordings
rid = {}
for n_, x in enumerate(newS):
    for r in x[8]:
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
    t = t.replace('\u2010', '-').replace('\u2019', "'")
    if sid in songs:
        continue
    songs[sid] = {
        'id': sid,
        'title': t,
        'credits': [{'artist': artist_id(m), 'role': 'main'}],
        'released': {'year': y, 'source': 'musicbrainz'},
        'added': 'catalogue',
    }
    o = {'mb': mb, 'pop': max(1, f)}
    if A:
        o.update({'ap': A[1][0], 'art': A[1][1], 'prev': A[1][2]})
    if D:
        o['dz'] = D[1]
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
    g = genres_for(RTG[n_].most_common(10) if n_ in RTG else [], AT.get(m, []), cc, y)
    if not g and A and A[1][3] in APG and fits(APG[A[1][3]], cc, y) >= 1:
        g = [APG[A[1][3]]]
    if g:
        o['g'] = g
        g_n += 1
    media[sid] = {a: b for a, b in o.items() if b}
say('library now', len(songs), 'new with a genre', g_n)

# ---- titles spelled in Latin letters, for search only ----
from unidecode import unidecode
import pypinyin, pykakasi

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
for a, r in arts.items():
    m = mb_of.get(a)
    if not m or m not in info:
        continue
    i = info[m]
    r['mb'] = m
    for k, v in (
        ('country', i['c'] if i['c'] in CS else ''),
        ('born', i['b']),
        ('ended', i['e']),
        ('alias', i.get('al')),
    ):
        if v:
            r[k] = v
    if i['t'] == '1':
        r['person'] = True
    if 'city' in i:
        r['city'] = CITY[i['city']]['name']


def shard(d, recs, pre):
    B = collections.defaultdict(list)
    for r in recs:
        B[r[pre][2]].append(r)
    for k, L in B.items():
        dump(f'{REPO}/data/{d}/{k}.json', sorted(L, key=lambda r: r[pre]))


shard('songs', songs.values(), 'id')
shard('artists', arts.values(), 'id')
shard('media', ({'song': k, **v} for k, v in media.items()), 'song')
say('written')
