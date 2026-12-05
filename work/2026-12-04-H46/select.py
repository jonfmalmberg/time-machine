"""H46: choose 300 genre-and-country pairs from data/presence.json by a fixed rule (no hand picking).

Rule
1. A pair is (genre, place) for every record in data/presence.json whose place is a country
   (two-letter code; the ten region records such as 'eur' are left out) and is not the genre's
   home country (genres.json origin.country). Each such pair has exactly one record.
2. Forced pairs: every pair for CA, JP and SE whose genre is kpop, citypop, reggae, hiphop or
   bossa, or whose genre is in the family 'rock' (there is no genre id 'rock'; the queue's
   "rock" is read as the rock family in genres.json). citypop's only such pair, JP, is its home
   and is left out by rule 1.
3. The rest (300 minus the forced pairs) is shared equally over seven buckets by the record's
   'from' year: before 1800, 1800-1899, 1900-1944, 1945-1969, 1970-1989, 1990-2009, 2010 on.
   The remainder goes one each to the buckets whose sha1("H46:" + bucket name) is smallest.
4. Within a bucket, pairs are ordered by sha1("H46:" + genre + "|" + country). A pair is taken
   if its genre has not been taken yet in steps 3-4 and its country has fewer than 3 pairs
   taken in steps 3-4. Not already forced. Buckets are filled in date order.
5. A bucket that runs out under rule 4 leaves a shortfall; it is filled by a second pass over
   the buckets in date order with the same order and conditions (marked "(refill)").
Run: python3 work/2026-12-04-H46/select.py  -> writes pairs.json beside it.
"""
import json, hashlib, os, collections
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
HERE = os.path.dirname(os.path.abspath(__file__))
h = lambda s: hashlib.sha1(("H46:" + s).encode()).hexdigest()

G = {g['id']: g for g in json.load(open(os.path.join(ROOT, 'data/genres.json')))}
C = {c.get('code') or c.get('cc') or c.get('id'): c for c in json.load(open(os.path.join(ROOT, 'data/countries.json')))}
P = json.load(open(os.path.join(ROOT, 'data/presence.json')))

pairs = {}
for p in P:
    if len(p['place']) != 2: continue
    if G[p['genre']].get('origin', {}).get('country') == p['place']: continue
    assert (p['genre'], p['place']) not in pairs
    pairs[(p['genre'], p['place'])] = p

FORCE_G = {'kpop', 'citypop', 'reggae', 'hiphop', 'bossa'}
forced = sorted(k for k in pairs if k[1] in ('CA', 'JP', 'SE') and (k[0] in FORCE_G or G[k[0]]['family'] == 'rock'))

BUCKETS = [(1800, '<1800'), (1900, '1800-1899'), (1945, '1900-1944'), (1970, '1945-1969'),
           (1990, '1970-1989'), (2010, '1990-2009'), (10**6, '2010-')]
def bucket(y):
    for lim, n in BUCKETS:
        if y < lim: return n
names = [n for _, n in BUCKETS]
q, rem = divmod(300 - len(forced), len(names))
extra = set(sorted(names, key=h)[:rem])
quota = {n: q + (n in extra) for n in names}

by_b = collections.defaultdict(list)
for k, p in pairs.items():
    if k in forced: continue
    by_b[bucket(p['from'])].append(k)
gen_used, cc_used, sample = set(), collections.Counter(), []
for n in names:
    got = 0
    for k in sorted(by_b[n], key=lambda k: h(k[0] + '|' + k[1])):
        if got >= quota[n]: break
        if k[0] in gen_used or cc_used[k[1]] >= 3: continue
        gen_used.add(k[0]); cc_used[k[1]] += 1; sample.append((k, n)); got += 1
    if got < quota[n]: print('bucket', n, 'short by', quota[n] - got)
short = 300 - len(forced) - len(sample)
for n in names:  # rule 5
    for k in sorted(by_b[n], key=lambda k: h(k[0] + '|' + k[1])):
        if short <= 0: break
        if k[0] in gen_used or cc_used[k[1]] >= 3: continue
        gen_used.add(k[0]); cc_used[k[1]] += 1; sample.append((k, n + ' (refill)')); short -= 1

def cname(cc):
    c = C.get(cc) or {}
    return c.get('name') or c.get('en') or cc
out = []
for i, (k, why) in enumerate([(k, 'forced') for k in forced] + sample):
    g, p = G[k[0]], pairs[k]
    out.append({'pair': i + 1, 'genre': k[0], 'genre_name': g['name'],
                'genre_home': cname(g['origin']['country']), 'genre_years': [g.get('began'), g.get('ended')],
                'sound': (g.get('definition') or {}).get('sound'),
                'place': k[1], 'place_name': cname(k[1]),
                'record': {'kind': p['kind'], 'from': p['from'], 'to': p.get('to'), 'strength': p.get('strength')},
                'chosen_as': why})
json.dump(out, open(os.path.join(HERE, 'pairs.json'), 'w'), ensure_ascii=False, indent=0)
print(len(out), 'pairs;', len(forced), 'forced; quota', quota)
print(collections.Counter(o['chosen_as'] for o in out))
print('countries', len(set(o['place'] for o in out)), 'genres', len(set(o['genre'] for o in out)))
