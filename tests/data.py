#!/usr/bin/env python3
"""The music data against its own rules (docs/ARCHITECTURE.md, "The data"). Standard library only.
Prints every breach and exits non-zero if there is one.   python3 tests/data.py"""

import collections, glob, json, os, re, subprocess, sys, unicodedata

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = os.path.join(ROOT, 'data')
NOW = 2026
KEY = re.compile(r'^([sare])_[0-9a-hjkmnp-tv-z]{10}$')
B = collections.defaultdict(list)
bad = lambda rule, where, msg='': B[rule].append(f'{where}: {msg}')
load = lambda n: json.load(open(os.path.join(D, n), encoding='utf-8'))
rel = lambda p: os.path.relpath(p, D)


def keyed(folder, prefix):
    out = {}
    for p in sorted(glob.glob(f'{D}/{folder}/*.json')):
        for r in json.load(open(p, encoding='utf-8')):
            k = r['id']
            m = KEY.match(k)
            if not m or m[1] != prefix:
                bad('key format', rel(p), k)
            elif os.path.basename(p) != k[2] + '.json':
                bad('key in the wrong file', rel(p), k)
            if k in out:
                bad('key used twice', rel(p), k)
            out[k] = r
    return out


songs, arts, ev = keyed('songs', 's'), keyed('artists', 'a'), keyed('evidence', 'e')
releases = {r['id']: r for r in load('releases.json')}
G = {g['id']: g for g in load('genres.json')}
C = {c['id']: c for c in load('countries.json')}
FAM = {f['id'] for f in load('families.json')}
TR = {t['id']: t for t in load('traditions.json')}
REG = {r['id'] for r in load('regions.json')}
year = lambda y, a=1850: isinstance(y, int) and a <= y <= NOW
fold = lambda s: ' '.join(
    re.sub(
        r'[^\w]+', ' ', ''.join(c for c in unicodedata.normalize('NFKD', s) if not unicodedata.combining(c)).casefold()
    ).split()
)

# ---- places ----
for c in C.values():
    if c['region'] not in REG:
        bad('country without a region', c['id'])
    if not (-90 <= c['lat'] <= 90 and -180 <= c['lon'] <= 180) or not c.get('zoom'):
        bad('country not placed on the globe', c['id'])
for c in load('cities.json'):
    if c['country'] not in C and c['country'] not in ('GI', 'TV', 'NR'):
        bad('city without a country', c['name'], c['country'])

# ---- genres and their tree: one principal parent, two others at most ----
for g in G.values():
    if (
        g['tradition'] not in TR
        or g['family'] not in FAM
        or g['region'] not in REG
        or g['origin'].get('country') not in C
    ):
        bad('genre points at nothing', g['id'])
    if g.get('ended') and g['ended'] < g['began']:
        bad('genre ends before it begins', g['id'])
P = collections.defaultdict(collections.Counter)
for e in load('parentage.json'):
    if e['from'] not in G or e['to'] not in G or e['from'] == e['to']:
        bad('family line to nothing', f'{e["from"]} to {e["to"]}')
    P[e['to']][e['kind']] += 1
for g, c in P.items():
    if c['principal'] != 1 or c['other'] > 2:
        bad('parents of a genre', g, dict(c))
for g in sorted(G.keys() - load('stories.json').keys()):
    bad('genre without a story', g)
for g, s in load('stories.json').items():
    if g not in G:
        bad('story of no genre', g)
    if not s.get('src'):
        bad('story without a source', g)
    if not 60 < len(s.get('hook', '')) < 345 or sum(bool(s.get(x)) for x in ('before', 'who', 'why', 'after')) < 3:
        bad('story without a beginning, or with too little to it', g, len(s.get('hook', '')))

for a, s in load('artist_stories.json').items():
    if a not in arts:
        bad('story of no artist', a, s.get('src'))
    if len(s.get('src', ())) != 1 or not s.get('checked'):
        bad('story of an artist without its source', a)
    if not 40 <= len(s['t'].split()) <= 84:
        bad('story of an artist too short or too long', a, f'{s["src"][0]}: {len(s["t"].split())} words')
for a, L in (load('beside.json') if os.path.exists(f'{D}/beside.json') else {}).items():
    if a not in arts or a in L or not set(L) <= arts.keys() or not 3 <= len(L) <= 10 or len({*L}) < len(L):
        bad('beside an artist stands nobody, too many, or the artist again', a, L)
DAY = re.compile(r'^\d{4}(-\d\d(-\d\d)?)?$')
for r in (r for p in sorted(glob.glob(f'{D}/people/*.json')) for r in load(p)):
    a = r['artist']
    if a not in arts:
        bad('life of no artist', a)
    if any(not DAY.match(r[x]) for x in ('born', 'died') if x in r):
        bad('a day that is none', a, [r.get('born'), r.get('died')])
    if r.get('born', '')[:4] > r.get('died', '9999')[:4]:
        bad('ended before it began', a, [r['born'], r['died']])
    for x in r.get('kin', ()):
        if x[1] not in arts or x[1] == a:
            bad('kin of nobody', a, x)

# ---- songs and artists ----
NOT = re.compile(
    r'休榜|待补充|待補充|暂无|暫無|未公布|轮空|輪空|從缺|从缺|^(n/a|tba|tbc|unknown|no chart|not available|no number one)$|colspan|rowspan|\{\{|\}\}|\[\[|<ref|</|\[\d+\]',
    re.I,
)


REAL = {'n/A', '</c0de>', 'produk 29 [101]'}  # three songs that are called so


def shape(k, t, what):
    if not t or NOT.search(t) and t not in REAL or not any(c.isalnum() for c in t):
        bad(f'{what} that is not one', k, repr(t))
    if t != t.strip() or '  ' in t:
        bad(f'stray space in a {what}', k, repr(t))


pointed = set()
for k, s in list(songs.items()) + list(releases.items()):
    if not s.get('credits'):
        bad('nobody credited', k, s.get('title'))
    for c in s.get('credits', []):
        if isinstance(c, str):
            c = {'artist': c, 'role': 'main'}  # a release names its artists alone
        pointed.add(c['artist'])
        if c['artist'] not in arts:
            bad('credit to nobody', k, c['artist'])
        if c['role'] not in ('main', 'featured', 'with'):
            bad('credit role', k, c['role'])
    N = [
        arts[a]['name'].casefold()
        for c in s.get('credits', [])
        if (a := c['artist'] if isinstance(c, dict) else c) in arts
    ]
    if len(set(N)) < len(N):
        bad('one name twice on a song', k, f'{s.get("title")}: {", ".join(N)}')
same = collections.defaultdict(list)
for k, s in songs.items():
    if (s['title'], arts.get(s['credits'][0]['artist'], {}).get('name')) != ('Unknown', 'JJ'):  # it is called that
        shape(k, s['title'], 'title')
    y = (s.get('released') or {}).get('year')
    if y is not None and not year(y):
        bad('year out of range', k, y)
    if s.get('written') is not None and not year(s['written'], 600):  # the recitation of the Quran is the oldest
        bad('written in no year', k, s['written'])
    if s.get('work') and not re.fullmatch(r'Q\d+', s['work']):
        bad('work without a number', k, s['work'])
    if s.get('genre') and s['genre'] not in G:
        bad('song in no genre', k, s['genre'])
    same[(frozenset(c['artist'] for c in s['credits']), fold(s['title']), s.get('work'))].append(k)
for (a, t, _), L in same.items():
    if len(L) > 1 and t:
        bad(
            'the same song twice',
            L[0],
            f'{songs[L[0]]["title"]} ({", ".join(arts[x]["name"] for x in a if x in arts)}) is also {", ".join(L[1:])}',
        )
# "Fire" of 1967 by Jimi Hendrix is also the one by The Jimi Hendrix Experience: a leader and his band are one performer.
titled = collections.defaultdict(list)
for k, s in songs.items():
    y = (s.get('released') or {}).get('year')
    if y and len(s['credits']) == 1 and (n := arts.get(s['credits'][0]['artist'])):
        titled[fold(s['title']), y].append((re.sub(r'^the ', '', fold(n['name'])), k))
for (t, y), L in titled.items():
    for i, (n, k) in enumerate(sorted(L, key=lambda x: len(x[0]))):
        for m, j in sorted(L, key=lambda x: len(x[0]))[i + 1 :]:
            # "exo" and "exo k": one song in two languages
            if len(n) > 4 and len(n.split()) > 1 and f' {n} ' in f' {m} ' and n != m:
                bad('a leader and his band apart', k, f'{songs[k]["title"]}, {y}: {n}; {m}')
for k, a in arts.items():
    if a['name'] != '!!!':  # a band from Sacramento
        shape(k, a['name'], 'name')
    if k not in pointed:
        bad('artist without a song', k, a['name'])
    if a.get('country') and a['country'] not in C:
        bad('artist from nowhere', k, a['country'])
    if a.get('born') and a.get('ended') and a['ended'] < a['born']:
        bad('artist ends before the start', k, a['name'])

# ---- sound, pictures, genres by script ----
ART = re.compile(r'^(~.+|dz:[0-9a-f]{32}|ia:[\w.-]+(/[^/]+)?|[^/]+/[0-9a-f]{32}/.+)$')
PREV = re.compile(r'^(~.+|\d*/[0-9a-f]{32}/\d+(/.+)?)$')
# the plain words a song without a genre is filed under, as src/shared/model.js names them
WORDS = set(
    re.findall(
        r'^  (\w+): \'',
        re.search(
            r'export const WORDS = \{(.*?)\n\};',
            open(os.path.join(ROOT, 'src/shared/model.js'), encoding='utf-8').read(),
            re.S,
        )[1],
        re.M,
    )
)
seen = set()
said = []
for p in glob.glob(f'{D}/media/*.json'):
    for m in json.load(open(p, encoding='utf-8')):
        k = m['song']
        seen.add(k)
        if k not in songs:
            bad('sound for no song', rel(p), k)
        if m.get('art') and not ART.match(m['art']):
            bad('artwork address', k, m['art'])
        if m.get('prev') and not PREV.match(m['prev']):
            bad('preview address', k, m['prev'])
        if not 0 <= m.get('pop', 0) <= 100:
            bad('popularity out of range', k, m['pop'])
        if m.get('b') and m['b'] not in WORDS:
            bad('song under no word', k, m['b'])
        if any(g not in G for g in m.get('g', [])):
            bad('song in no genre', k, m['g'])
        if not (0 <= m.get('key', 0) <= 23 and 40 <= m.get('bpm', 40) <= 220 and 0.4 <= m.get('energy', 1) <= 9.6):
            bad('measured beyond what there is', k, [m.get('key'), m.get('bpm'), m.get('energy')])
        if m.get('lang') and (m.get('wordless') or not re.fullmatch(r'[a-z]{2,3}', m['lang'])):
            bad('a language for a song without words, or none that there is', k, m['lang'])
        if k in songs and {'chanson', 'quebecsong'} & set(m.get('g', ())):
            said.append(songs[k]['title'])

# facts out of Wikipedia's articles (tools/library/48_wikipedia.py): each belongs to a song, names its page, and keeps to what there is
model = open(f'{ROOT}/src/shared/model.js', encoding='utf-8').read()
THEMES = set(re.findall(r'^  (\w+):', re.search(r'export const THEMES = \{\n(.*?)\n\}', model, re.S)[1], re.M))
ISO = {c['id'] for c in load('countries.json')}
told = set()
for p in glob.glob(f'{D}/wiki/*.json'):
    for w in json.load(open(p, encoding='utf-8')):
        k = w['song']
        if k not in songs or k in told or not w.get('page'):
            bad('a fact for no song, twice, or without its page', rel(p), k)
        told.add(k)
        if not 0 <= w.get('key', 0) <= 23 or not 40 <= w.get('tempo', 40) <= 220:
            bad('no such key or tempo', k, [w.get('key'), w.get('tempo')])
        if set(w.get('about', ())) - THEMES or any(c not in ISO for c, _ in w.get('places', ())):
            bad('about nothing we know', k, [w.get('about'), w.get('places')])
        if any(not 2 < len(n) < 42 or re.search(r'[\[\]{}|<>]', n) for n in w.get('by', []) + w.get('made', [])):
            bad('a name that is none', k, w.get('by', []) + w.get('made', []))

# what people put into lists of their own country's music (tools/library/50_lists.py)
for p in glob.glob(f'{D}/lists/*.json'):
    head, *L = json.load(open(p, encoding='utf-8'))
    if head.get('country') != os.path.basename(p)[:2] or head['country'] not in ISO:
        bad('lists of no country', rel(p), head)
    K = [x['song'] for x in L]
    if any(k not in songs for k in K) or len(K) != len(set(K)):
        bad('a list holds no song of ours, or one twice', rel(p), [k for k in K if k not in songs][:3])
    if any(not 2 <= x['in'] <= head['makers'] for x in L):
        bad('in more lists than there are, or in one alone', rel(p))

# chanson and the Quebec song are sung in French: an artist's tags must not bring them to what he sings in English
english = [
    t
    for t in said
    if re.search(r"\b(?:the|you|my|and|with|don't|i'm)\b", t, re.I)
    and not re.search(r'\b(?:le|la|les|de|du|et|je)\b', t, re.I)
]
if len(english) > len(said) / 50:
    bad('songs in English filed under chanson', len(english), english[:5])
# ---- lists: which songs belong to which genre, and to which country and year ----
near = 0
for p in glob.glob(f'{D}/links/*/*.json') + glob.glob(f'{D}/links/*/*/*.json'):
    ranks = collections.defaultdict(list)
    for l in json.load(open(p, encoding='utf-8')):
        w = l['scope'].split(':')
        who = l.get('song') or l.get('release')
        if who not in songs and who not in releases:
            bad('entry for no song', rel(p), who)
        if any(e not in ev for e in l.get('evidence') or []):
            bad('entry with a missing source', rel(p), who)
        if w[0] == 'g':
            if w[1] not in G or os.path.basename(p) != w[1] + '.json':
                bad('entry in the wrong file', rel(p), l['scope'])
        else:
            if w[1] not in C or not re.fullmatch(r'\d{4}|\d{3}0s', w[2]) or f'/{w[1]}/{w[2][:3]}0.json' not in p:
                bad('entry in the wrong file', rel(p), l['scope'])
            if l.get('rank'):
                ranks[l['scope']].append(l['song'])
            y = (songs.get(l.get('song'), {}).get('released') or {}).get('year')
            if len(w[2]) == 4 and y and y > int(w[2]) + 1:
                near += 1
    for s, L in ranks.items():
        if len(L) != len(set(L)):
            bad('a song twice in one list', rel(p), s)
        if len(L) > 330:
            bad('a list too long for one year', rel(p), f'{s} has {len(L)}')

# ---- the history chapters and the moments ----
for f in ('course.json', 'course_china.json', 'course_africa.json'):
    for i, c in enumerate(load(f)['chapters'], 1):
        if len(c.get('stops', [])) < 3:
            bad('chapter with hardly a song', f, f'chapter {i}')
        for s in c.get('stops', []):
            if 's_' + s['id'].replace('s_', '') not in songs:
                bad('chapter plays no song', f'{f} chapter {i}', s['id'])
for m in load('moments.json'):
    if m['c'] not in C or not year(m['y'], 1900) or (m.get('g') and m['g'] not in G):
        bad('moment nowhere', m['t'])

# ---- what was there at the last commit is still there, or is known under another key ----
git = lambda *a: subprocess.run(['git', *a], cwd=ROOT, capture_output=True, text=True)
if git('diff', '--quiet', 'HEAD', '--', 'data/songs').returncode == 1:
    then = set(
        re.findall(r's_[0-9a-z]{10}', git('grep', '-ohE', '"id": ?"s_[0-9a-z]{10}"', 'HEAD', '--', 'data/songs').stdout)
    )
    lost = then - songs.keys() - load('moved.json')['songs'].keys()
    if len(lost) > len(then) / 100:
        bad(
            'songs lost since the last commit',
            f'{len(lost):,} of {len(then):,}',
            'tools/library/35_put_back.py HEAD lists them',
        )

n = sum(map(len, B.values()))
for r, L in sorted(B.items()):
    print(f'BREACH {r} ({len(L)})')
    [print('   ', x[:200]) for x in L[:8]]
print(
    f'{len(songs):,} songs, {len(arts):,} artists, {len(G)} genres, {len(ev):,} sources; {len(songs.keys() - seen):,} songs without sound or picture data, {near} list entries earlier than the release year on record: {"ok" if not n else f"{n} breaches"}'
)
sys.exit(1 if n else 0)
