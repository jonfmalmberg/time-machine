"""H50: every country-level genre-and-place pair outside the genre's home country, and how it is answered.

Rule
1. As H46's select.py rule 1: a pair is (genre, place) for every record in data/presence.json whose place is a
   country (two-letter code; region records such as 'eur' are left out) and is not the genre's home country
   (genres.json origin.country). Each such pair has exactly one record.
2. Pairs that H46 answered (work/2026-12-04-H46/spans.json) are not asked again: their `made` answer is copied
   (a span becomes yes, 'never' becomes no, 'unsure' stays unsure).
3. The rest are ordered by sha1("H50:" + genre + "|" + place) and cut into batches of 50 in that order, so
   every batch, and the first 500 pairs (batches 1-10), is a mixed sample of genres and places.
4. The second opinion: the pairs whose sha1("H50-second:" + genre + "|" + place) is among the smallest tenth
   (rounded up) go to a second Sonnet, in their own batches of 50, without the first answer.
Run: python3 work/2026-12-06-H50/select.py -> writes pairs.json, h46_copied.json, batches/in.N.json, batches/in2.N.json.
"""
import json, hashlib, os, math
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
HERE = os.path.dirname(os.path.abspath(__file__))
h = lambda s: hashlib.sha1(s.encode()).hexdigest()
G = {g['id']: g for g in json.load(open(os.path.join(ROOT, 'data/genres.json')))}
C = {c['id']: c for c in json.load(open(os.path.join(ROOT, 'data/countries.json')))}
P = json.load(open(os.path.join(ROOT, 'data/presence.json')))
H46 = {(r['genre'], r['place']): r for r in json.load(open(os.path.join(ROOT, 'work/2026-12-04-H46/spans.json')))}

pairs = {}
for p in P:
    if len(p['place']) != 2: continue
    if G[p['genre']].get('origin', {}).get('country') == p['place']: continue
    assert (p['genre'], p['place']) not in pairs
    pairs[(p['genre'], p['place'])] = p
cname = lambda cc: (C.get(cc) or {}).get('name') or cc

def row(k):
    g, p = G[k[0]], pairs[k]
    return {'genre': k[0], 'genre_name': g['name'], 'genre_home': cname(g['origin']['country']),
            'genre_years': [g.get('began'), g.get('ended')], 'sound': (g.get('definition') or {}).get('sound'),
            'place': k[1], 'place_name': cname(k[1]),
            'record': {'kind': p['kind'], 'from': p['from'], 'to': p.get('to')}}

copied = []
for k in sorted(pairs):
    if k in H46:
        m = H46[k]['made']
        v = 'yes' if 'from' in m else {'never': 'no', 'unsure': 'unsure'}[m['value']]
        copied.append(row(k) | {'made': v, 'confidence': m['confidence'], 'reason': m['reason'],
                                'h46_pair': H46[k]['pair'], 'h46_settled_by': m['settled_by'],
                                'h46_span': {kk: m[kk] for kk in ('from', 'to', 'value') if kk in m}})
missing = set(H46) - set(pairs)
rest = sorted((k for k in pairs if k not in H46), key=lambda k: h('H50:' + k[0] + '|' + k[1]))
out = []
for i, k in enumerate(rest):
    out.append({'pair': i + 1, 'batch': i // 50 + 1} | row(k))
n2 = math.ceil(len(out) / 10)
second = sorted(out, key=lambda r: h('H50-second:' + r['genre'] + '|' + r['place']))[:n2]
second = sorted(second, key=lambda r: r['pair'])
for r in second: r['second'] = True
json.dump(out, open(os.path.join(HERE, 'pairs.json'), 'w'), ensure_ascii=False, indent=0)
json.dump(copied, open(os.path.join(HERE, 'h46_copied.json'), 'w'), ensure_ascii=False, indent=0)
strip = lambda r: {k: v for k, v in r.items() if k not in ('batch', 'second')}
for b in range(1, out[-1]['batch'] + 1):
    json.dump({'pairs': [strip(r) for r in out if r['batch'] == b]}, open(os.path.join(HERE, f'batches/in.{b}.json'), 'w'), ensure_ascii=False, indent=0)
for j in range(math.ceil(len(second) / 50)):
    json.dump({'pairs': [strip(r) for r in second[j*50:(j+1)*50]]}, open(os.path.join(HERE, f'batches/in2.{j+1}.json'), 'w'), ensure_ascii=False, indent=0)
print(len(pairs), 'pairs;', len(copied), 'copied from H46;', len(missing), 'H46 pairs no longer in presence;', len(out), 'to ask in', out[-1]['batch'], 'batches;', len(second), 'second opinions')
