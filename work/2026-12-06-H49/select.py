"""H49: choose 300 songs from data/links/c/ by a fixed rule (no hand picking).

Changed from H43's select.py: the seed is "H49", the songs H43 used are left out, and the
songs are spread across decades as well as countries.

Rule
1. Read every link in data/links/c/<CC>/<decade>.json. A song's cell is (country, decade),
   the decade taken from the file name. Songs in work/2026-12-04-H43/songs.json are not candidates.
2. Decades are all decades with at least one link. 300 is shared equally between them:
   floor(300 / n) each; the remainder goes one each to the decades whose sha1("H49:" + decade)
   is smallest.
3. Decades are filled in date order. For each song a decade still needs, the country is the one
   with a candidate left in that decade that has been given the fewest songs so far (over all
   decades), ties broken by sha1("H49:" + code + decade). So countries share as evenly as
   the decades allow.
4. In a cell, candidates are ordered by sha1("H49:" + song id); the first not already chosen
   is taken.
5. Year shown to the classifier: the link's own year when its scope is a year; for a decade
   scope (a seed list) the song's recorded release year if there is one, else the decade.
Run: python3 work/2026-12-06-H49/select.py  -> writes songs.json beside it.
"""
import json, glob, hashlib, os, collections
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
HERE = os.path.dirname(os.path.abspath(__file__))
h = lambda s: hashlib.sha1(("H49:" + s).encode()).hexdigest()

used = {s['song'] for s in json.load(open(os.path.join(ROOT, 'work/2026-12-04-H43/songs.json')))}
songs = {}
for f in glob.glob(os.path.join(ROOT, 'data/songs/*.json')):
    for s in json.load(open(f)): songs[s['id']] = s
artists = {}
for f in glob.glob(os.path.join(ROOT, 'data/artists/*.json')):
    for a in json.load(open(f)): artists[a['id']] = a['name']

cells = collections.defaultdict(lambda: collections.defaultdict(dict))  # decade -> cc -> song -> link
for f in sorted(glob.glob(os.path.join(ROOT, 'data/links/c/*/*.json'))):
    cc = f.split('/')[-2]; dec = int(os.path.basename(f)[:4])
    for r in json.load(open(f)):
        if r['song'] in used: continue
        cells[dec][cc].setdefault(r['song'], r)

decs = sorted(cells)
q, rem = divmod(300, len(decs))
extra = set(sorted(decs, key=lambda d: h(str(d)))[:rem])
quota = {d: q + (d in extra) for d in decs}
order = {d: {cc: sorted(cells[d][cc], key=h) for cc in cells[d]} for d in decs}

chosen, out, given = set(), [], collections.Counter()
for d in decs:
    got = 0
    while got < quota[d]:
        for cc in order[d]:
            while order[d][cc] and order[d][cc][0] in chosen: order[d][cc].pop(0)
        live = [cc for cc in order[d] if order[d][cc]]
        if not live: break
        cc = min(live, key=lambda c: (given[c], h(c + str(d))))
        sid = order[d][cc].pop(0); link = cells[d][cc][sid]
        chosen.add(sid); given[cc] += 1; got += 1
        s = songs[sid]; scope = link['scope'].split(':')[2]
        year = ((s.get('released') or {}).get('year') or scope) if scope.endswith('s') else int(scope)
        artist = s.get('credit_text') or ' & '.join(artists.get(c['artist'], '?') for c in s.get('credits', []))
        out.append({'song': sid, 'artist': artist, 'title': s['title'], 'year': year,
                    'country': cc, 'decade': d, 'role': link.get('role'), 'scope': link['scope']})
json.dump(out, open(os.path.join(HERE, 'songs.json'), 'w'), ensure_ascii=False, indent=0)
print(len(out), 'songs; decade quota', q, '+1 for', sorted(extra))
print(sorted(collections.Counter(o['decade'] for o in out).items()))
print(sorted(collections.Counter(o['country'] for o in out).items()))
print(collections.Counter(o['role'] for o in out))
