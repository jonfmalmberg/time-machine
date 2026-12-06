"""H50: which Sonnet answers the run settles, and the settling batches.
Settled: every first answer with low confidence (this includes every `unsure`); every pair where the second
opinion differs from the first or is low; and every `yes` for the 17 genres where the first pass mixed `yes`
with a `no` that rests on the genre's name (so that one rule is applied to the whole genre).
Batches are sorted by genre, then place, so a settler sees each genre's countries together; cut at about 100.
"""
import json, re, collections
F, P, S = {}, {}, {}
for b in range(1, 67):
    I = json.load(open(f'batches/in.{b}.json'))['pairs']
    for i, o in zip(I, json.load(open(f'batches/first.{b}.json'))): F[(i['genre'], i['place'])] = o; P[(i['genre'], i['place'])] = i
for b in range(1, 8):
    for o in json.load(open(f'batches/second.{b}.json')): S[(o['genre'], o['place'])] = o
why = {}
for k, o in F.items():
    if o['confidence'] == 'low': why[k] = 'low'
    elif k in S and (S[k]['made'] != o['made'] or S[k]['confidence'] == 'low'): why[k] = 'second opinion differs or is low'
byg = collections.defaultdict(list)
for k, o in F.items(): byg[k[0]].append(o)
rx = re.compile(r'name (itself )?carries|named (after|for)|place-named|by that name|called', re.I)
mixed = sorted(g for g, L in byg.items() if any(o['made'] == 'no' and rx.search(o['reason']) for o in L) and any(o['made'] == 'yes' for o in L))
for k, o in F.items():
    if k[0] in mixed and k not in why and o['made'] == 'yes': why[k] = 'name rule applied unevenly across this genre'
keys = sorted(why)
items = []
for k in keys:
    it = dict(P[k]); it['why_settled'] = why[k]
    it['first'] = {x: F[k][x] for x in ('made', 'confidence', 'reason')}
    if k in S: it['second'] = {x: S[k][x] for x in ('made', 'confidence', 'reason')}
    items.append(it)
# cut into ~100, never splitting a genre unless it alone is over 100
batches, cur = [], []
for g in sorted(set(k[0] for k in keys)):
    gi = [it for it in items if it['genre'] == g]
    if cur and len(cur) + len(gi) > 105: batches.append(cur); cur = []
    cur += gi
if cur: batches.append(cur)
for n, b in enumerate(batches):
    json.dump({'items': b}, open(f'batches/settle_in.{n}.json', 'w'), ensure_ascii=False, indent=0)
json.dump({'mixed_genres': mixed, 'counts': collections.Counter(why.values())}, open('settle_select.json', 'w'), indent=1)
print(len(items), 'items in', len(batches), 'batches', [len(b) for b in batches], collections.Counter(why.values()))
