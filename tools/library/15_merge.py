"""One record per artist and per song. Run before 20_integrate.py.
   Artists that MusicBrainz knows as one (鄧麗君, Teresa Teng, テレサ・テン) become one record; the name a song was credited
   under is kept on the credit where it says more than the artist's name does ("Prince and The Revolution").
   Songs with the same artists and the same title, or the same MusicBrainz recording, become one; their list entries follow.
   Add --apply to write; without it the script only reports."""
import sys, collections
from common import *
from rapidfuzz import fuzz
APPLY = '--apply' in sys.argv
songs = {r['id']: r for r in rows('data/songs/*.json') if r.get('added') != 'catalogue'}; arts = {r['id']: r for r in rows('data/artists/*.json')}
mb_of = {j['id']: j['mb'] for j in lines('artists_mb.jsonl')}; rec = {j['s']: j.get('mb') for j in lines('songs_mb.jsonl')}; yr = {j['s']: j.get('y') for j in lines('songs_mb.jsonl')}
mbname = {}
for l in open(os.path.join(CACHE, 'mb_artist_country.tsv'), encoding='utf-8'): r = l.split('\t'); mbname[r[1]] = r[2]
n = collections.Counter(c['artist'] for s in songs.values() for c in s['credits'])
G = collections.defaultdict(list)
for a in arts:
    if a in mb_of and arts[a].get('added') != 'catalogue': G[mb_of[a]].append(a)
caps = lambda t: len(re.sub(r'[^A-Za-zÀ-ɏ]', '', t)) > 3 and t == t.upper()
fixed = collections.Counter()
for a, r in arts.items():                                                # names shouted by a chart page take the catalogue's spelling
    m = mbname.get(mb_of.get(a), '')
    if caps(r['name']) and m and norm(m) == norm(r['name']) and not caps(m): r['name'] = m; fixed['artist names'] += 1
rt = {j['s']: j.get('t') or '' for j in lines('songs_mb.jsonl')}
def small(t):
    """Capitals to title case: only for titles of two words or more, where no better spelling is known."""
    o = []
    for i, w in enumerate(t.lower().split(' ')):
        b = re.sub(r'\W', '', w); o.append(w if i and b in SMALL else w.upper() if b in KEEPC else re.sub(r"^(\W*)(\w)", lambda q: q[1] + q[2].upper(), w))
    return ' '.join(o)
SMALL = set('a an the and but or of in on at to for with by from vs feat de la el le les du des et y en un una di da do'.split()); KEEPC = set('dj mc usa uk nyc ok tv ii iii iv dna abc lsd ymca bmw suv fm am ufo'.split())
for k, s in songs.items():
    if not caps(s['title']): continue
    m = rt.get(k, '')
    if m and key(m) == key(s['title']):
        if not caps(m): s['title'] = m if '(' in m or '(' not in s['title'] else small(s['title']); fixed['song titles'] += 1
    elif len(s['title'].split()) > 1 and latin(s['title']): s['title'] = small(s['title']); fixed['song titles by rule'] += 1
print('capitals', dict(fixed))
to = {}; odd = []
for m, L in G.items():
    if len(L) < 2: continue
    M = norm(mbname.get(m, '')); L.sort(key=lambda a: (-(n[a] + 3 * (norm(arts[a]['name']) == M) + 2 * latin(arts[a]['name']) + 50 * (arts[a]['name'] == mbname.get(m) and latin(M))), a)); k = L[0]
    for a in L[1:]:
        to[a] = k; x, y = norm(arts[k]['name']), norm(arts[a]['name'])
        if latin(x) and latin(y) and fuzz.token_set_ratio(x, y) < 70: odd.append((arts[k]['name'], arts[a]['name'], mbname.get(m)))
print('artists', len(arts), 'folded into another', len(to)); print('least alike:', len(odd), odd[:60])
def credit(c):
    a = c['artist']; k = to.get(a)
    if not k: return c
    x, y = arts[k]['name'], arts[a]['name']; o = {**c, 'artist': k}
    if latin(y) and norm(x) != norm(y) and len(norm(y)) > len(norm(x)) + 2 and latin(x): o['as'] = y
    return o
C2 = {k: [credit(c) for c in s['credits']] for k, s in songs.items()}
links = collections.Counter(); hand = set()
for r in rows('data/links/c/*/*.json'): links[r['song']] += 1
for r in rows('data/links/g/*.json'):
    if r.get('song'): links[r['song']] += 3; hand.add(r['song'])
B = collections.defaultdict(list)
for k, s in songs.items():
    t = key(s['title']); A = {c['artist'] for c in C2[k]}
    for a in A: B[(a, t)].append(k)
par = {}
def root(k):
    while par.get(k, k) != k: k = par[k]
    return k
def join(a, b):
    a, b = root(a), root(b)
    if a != b: par[b] = a
for (a, t), L in B.items():
    if len(L) < 2 or not t: continue
    for i, x in enumerate(L):
        for y in L[i + 1:]:
            X, Y = {c['artist'] for c in C2[x]}, {c['artist'] for c in C2[y]}
            if X <= Y or Y <= X:                                       # same artists, or one list names a guest the other leaves out
                y1, y2 = [(songs[q].get('released') or {}).get('year') or yr.get(q) for q in (x, y)]
                if X != Y and y1 and y2 and abs(y1 - y2) > 6: continue  # a later version with a guest is another recording
                join(x, y)
R = collections.defaultdict(list)
for k in songs:
    if rec.get(k): R[rec[k]].append(k)
for m, L in R.items():
    for y in L[1:]:
        if {c['artist'] for c in C2[L[0]]} & {c['artist'] for c in C2[y]} and fuzz.ratio(key(songs[L[0]]['title']), key(songs[y]['title'])) > 60: join(L[0], y)
sets = collections.defaultdict(list)
for k in songs: sets[root(k)].append(k)
same = {}; ex = []
for L in sets.values():
    if len(L) < 2: continue
    L.sort(key=lambda k: (k not in hand, not (songs[k].get('released') or {}).get('check'), -len(C2[k]), -links[k], k)); k = L[0]
    for x in L[1:]: same[x] = k
    ex.append([(songs[x]['title'], ', '.join(arts[c['artist']]['name'] for c in songs[x]['credits'] if c['artist'] in arts), (songs[x].get('released') or {}).get('year')) for x in L])
print('songs', len(songs), 'folded into another', len(same))
import random; random.seed(4)
for e in random.sample(ex, min(30, len(ex))): print(' ', e)
if not APPLY: sys.exit()
for k, s in songs.items(): s['credits'] = C2[k]
for x, k in same.items():
    a, b = songs[k], songs[x]
    ra, rb = a.get('released') or {}, b.get('released') or {}
    if not ra.get('year') or (not ra.get('check') and rb.get('year') and (rb.get('check') or rb['year'] < ra['year'])): a['released'] = rb or ra
    if not a.get('genre') and b.get('genre'): a['genre'] = b['genre']; a['genre_basis'] = b.get('genre_basis', '')
    if a.get('released') == {}: a.pop('released')
keep = [s for k, s in songs.items() if k not in same]; S = collections.defaultdict(list)
for s in keep: S[s['id'][2]].append(s)
for k, L in S.items(): dump(f'{REPO}/data/songs/{k}.json', sorted(L, key=lambda r: r['id']))
left = {c['artist'] for s in keep for c in s['credits']} | {to.get(x, x) for r in json.load(open(REPO + '/data/releases.json', encoding='utf-8')) for c in r['credits'] for x in [c['artist'] if isinstance(c, dict) else c]}
S = collections.defaultdict(list)
for a, r in arts.items():
    if a in left and a not in to and r.get('added') != 'catalogue': S[a[2]].append(r)
for k, L in S.items(): dump(f'{REPO}/data/artists/{k}.json', sorted(L, key=lambda r: r['id']))
rel = json.load(open(REPO + '/data/releases.json', encoding='utf-8'))
for r in rel: r['credits'] = [{**c, 'artist': to.get(c['artist'], c['artist'])} if isinstance(c, dict) else to.get(c, c) for c in r['credits']]
dump(REPO + '/data/releases.json', rel)
moved = gone = 0
for f in glob.glob(REPO + '/data/links/c/*/*.json') + glob.glob(REPO + '/data/links/g/*.json'):
    L = [json.loads(l.strip().rstrip(',')) for l in open(f, encoding='utf-8') if l.strip().startswith('{')]; O = {}; ch = False
    for r in L:
        if r.get('song') in same: r['song'] = same[r['song']]; ch = True; moved += 1
        q = (r.get('song') or r.get('release') or json.dumps(r), r['scope'], r['role'] if r['scope'][0] == 'g' else '')
        if q in O:
            gone += 1; o = O[q]
            if (r.get('rank') or 999) < (o.get('rank') or 999): O[q] = r
        else: O[q] = r
    if ch: dump(f, list(O.values()))
print('list entries moved', moved, 'and joined', gone)
