"""H50: write made.json from the first pass, the second opinions, the settled answers and H46's copied answers."""
import json, collections
F, P, S, D = {}, {}, {}, {}
for b in range(1, 67):
    I = json.load(open(f'batches/in.{b}.json'))['pairs']
    for i, o in zip(I, json.load(open(f'batches/first.{b}.json'))): F[(i['genre'], i['place'])] = o; P[(i['genre'], i['place'])] = i
for b in range(1, 8):
    for o in json.load(open(f'batches/second.{b}.json')): S[(o['genre'], o['place'])] = o
for n in range(15):
    I = json.load(open(f'batches/settle_in.{n}.json'))['items']
    for i, o in zip(I, json.load(open(f'batches/settle_out.{n}.json'))): D[(o['genre'], o['place'])] = (o, i['why_settled'])
ans = lambda o: {k: o[k] for k in ('made', 'confidence', 'reason')}
out = []
for k in sorted(F):
    r = {'genre': k[0], 'place': k[1]}
    if k in D:
        r |= ans(D[k][0]) | {'settled_by': 'opus', 'why_settled': D[k][1], 'first': ans(F[k])}
    else:
        r |= ans(F[k]) | {'settled_by': 'sonnet twice' if k in S else 'sonnet'}
    if k in S: r['second'] = ans(S[k])
    out.append(r)
for c in json.load(open('h46_copied.json')):
    out.append({'genre': c['genre'], 'place': c['place'], 'made': c['made'], 'confidence': c['confidence'], 'reason': c['reason'],
                'settled_by': 'H46 (' + c['h46_settled_by'] + ')', 'h46_pair': c['h46_pair'], 'h46_span': c['h46_span']})
out.sort(key=lambda r: (r['genre'], r['place']))
assert len(out) == len({(r['genre'], r['place']) for r in out}) == 3593
json.dump(out, open('made.json', 'w'), ensure_ascii=False, indent=0)
print(len(out), collections.Counter(r['made'] for r in out), collections.Counter(r['settled_by'] for r in out))
print(collections.Counter((r['made'], r['confidence']) for r in out))
