"""H43: choose 300 songs from data/links/c/ by a fixed rule (no hand picking).

Rule
1. Read every link in data/links/c/<CC>/<decade>.json. A song's cell is (country, decade),
   the decade taken from the file name. A song linked to several cells is a candidate in each.
2. Countries are all those with at least one link (sorted by code). 300 is shared equally:
   each country gets floor(300 / n); the remainder goes one each to the countries whose
   sha1("H43:" + code) is smallest.
3. Within a country with D decades and quota k: if k <= D, one song from each of the decades
   at positions round(i*(D-1)/(k-1)), i = 0..k-1 (evenly spaced, first and last included);
   if k > D, its decades in date order, round robin, until the quota is filled. In a decade, candidates are ordered
   by sha1("H43:" + song id); the first not already chosen (anywhere) is taken. A decade with
   no candidates left is skipped.
4. Year shown to the classifier: the link's own year when its scope is a year; for a decade
   scope (a seed list) the song's recorded release year if there is one, else the decade
   ("1960s").
Run: python3 work/2026-12-04-H43/select.py  -> writes songs.json beside it.
"""
import json, glob, hashlib, os, collections
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
HERE = os.path.dirname(os.path.abspath(__file__))
h = lambda s: hashlib.sha1(("H43:" + s).encode()).hexdigest()

songs = {}
for f in glob.glob(os.path.join(ROOT, 'data/songs/*.json')):
    for s in json.load(open(f)): songs[s['id']] = s
artists = {}
for f in glob.glob(os.path.join(ROOT, 'data/artists/*.json')):
    for a in json.load(open(f)): artists[a['id']] = a['name']

cells = collections.defaultdict(lambda: collections.defaultdict(dict))  # cc -> decade -> song -> link
for f in sorted(glob.glob(os.path.join(ROOT, 'data/links/c/*/*.json'))):
    cc = f.split('/')[-2]; dec = int(os.path.basename(f)[:4])
    for r in json.load(open(f)):
        cells[cc][dec].setdefault(r['song'], r)

ccs = sorted(cells)
q, rem = divmod(300, len(ccs))
extra = set(sorted(ccs, key=h)[:rem])
quota = {c: q + (c in extra) for c in ccs}

chosen, out = set(), []
for cc in ccs:
    decs = sorted(cells[cc]); k = quota[cc]
    if k <= len(decs):
        idx = sorted({round(i * (len(decs) - 1) / (k - 1)) for i in range(k)}) if k > 1 else [0]
        decs = [decs[i] for i in idx]
    order = {d: sorted(cells[cc][d], key=h) for d in decs}
    got = 0
    while got < quota[cc] and any(order.values()):
        for d in decs:
            if got >= quota[cc]: break
            while order[d] and order[d][0] in chosen: order[d].pop(0)
            if not order[d]: continue
            sid = order[d].pop(0); link = cells[cc][d][sid]; chosen.add(sid); got += 1
            s = songs[sid]; scope = link['scope'].split(':')[2]
            if scope.endswith('s'):
                year = (s.get('released') or {}).get('year') or scope
            else:
                year = int(scope)
            artist = s.get('credit_text') or ' & '.join(artists.get(c['artist'], '?') for c in s.get('credits', []))
            out.append({'song': sid, 'artist': artist, 'title': s['title'], 'year': year,
                        'country': cc, 'decade': d, 'role': link.get('role'), 'scope': link['scope']})
json.dump(out, open(os.path.join(HERE, 'songs.json'), 'w'), ensure_ascii=False, indent=0)
print(len(out), 'songs;', len(ccs), 'countries; quota', q, '+1 for', sorted(extra))
print(collections.Counter(o['decade'] for o in out))
print(collections.Counter(o['role'] for o in out))
