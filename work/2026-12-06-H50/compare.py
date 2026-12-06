"""H50: agreement between first and second opinions on the random tenth; and the list of answers that go to settling."""
import json, collections
F, S, P = {}, {}, {}
for b in range(1, 67):
    I = json.load(open(f'batches/in.{b}.json'))['pairs']
    for i, o in zip(I, json.load(open(f'batches/first.{b}.json'))): F[(i['genre'], i['place'])] = o; P[(i['genre'], i['place'])] = i
for b in range(1, 8):
    for o in json.load(open(f'batches/second.{b}.json')): S[(o['genre'], o['place'])] = o
agree = collections.Counter((F[k]['made'], S[k]['made']) for k in S)
n = len(S); same = sum(v for (a, b), v in agree.items() if a == b)
hm = [k for k in S if F[k]['confidence'] != 'low' and S[k]['confidence'] != 'low']
print('second opinions', n, 'same answer', same, 'matrix', dict(agree))
print('both medium/high', len(hm), 'same', sum(F[k]['made'] == S[k]['made'] for k in hm))
settle = [k for k in F if F[k]['confidence'] == 'low' or (k in S and (S[k]['made'] != F[k]['made'] or S[k]['confidence'] == 'low'))]
print('to settle', len(settle))
json.dump({'agreement': {f'{a}/{b}': v for (a, b), v in agree.items()}, 'n': n, 'same': same},
          open('agreement.json', 'w'), indent=1)
json.dump(sorted(settle), open('settle_keys.json', 'w'))
