"""H46: build spans.json and sources.json from the first pass, second opinions and settled decisions."""
import json, glob, collections
P = {p['pair']: p for p in json.load(open('pairs.json'))}
F, S = {}, {}
for b in range(1, 7):
    for x in json.load(open(f'batches/first.{b}.json')): F[x['pair']] = x
for b in range(1, 6):
    for x in json.load(open(f'batches/second.{b}.json')): S[x['pair']] = x
D = {}
for f in sorted(glob.glob('batches/settle_out.*.json')):
    for d in json.load(open(f)): D[(d['pair'], d['question'])] = d
dis = {(d['pair'], d['question']) for d in json.load(open('disagreements.json'))}
assert set(D) == dis, (len(D), len(dis))
def flat(a):
    s = a['span']
    return ({'from': s['from'], 'to': s['to']} if isinstance(s, dict) else {'value': s})
out, src = [], []
for p in sorted(P):
    pp = P[p]; row = {'pair': p, 'genre': pp['genre'], 'place': pp['place'], 'record': pp['record'], 'chosen_as': pp['chosen_as']}
    for q in ('made', 'wide', 'following'):
        a = F[p][q]
        e = flat(a) | {'rests_on': a['rests_on'], 'confidence': a['confidence'], 'reason': a['reason']}
        if p in S: e['second'] = flat(S[p][q]) | {'rests_on': S[p][q]['rests_on'], 'confidence': S[p][q]['confidence'], 'reason': S[p][q]['reason']}
        if (p, q) in D:
            d = D[(p, q)]
            e = flat(d) | {'rests_on': d['rests_on'], 'confidence': d['confidence'], 'reason': d['note'],
                           'first': e | {}, 'url': d.get('url'), 'quote': d.get('quote'), 'settled_by': 'opus'}
            e['first'].pop('second', None); e['second'] = flat(S[p][q]) | {'rests_on': S[p][q]['rests_on'], 'confidence': S[p][q]['confidence'], 'reason': S[p][q]['reason']}
            if d.get('url') and d.get('quote'):
                src.append({'pair': p, 'genre': pp['genre'], 'place': pp['place'], 'question': q, 'url': d['url'], 'quote': d['quote']})
        else:
            e['settled_by'] = 'sonnet twice' if p in S else 'sonnet'
        row[q] = e
    out.append(row)
json.dump(out, open('spans.json', 'w'), ensure_ascii=False, indent=1)
json.dump({'H46': src}, open('sources.json', 'w'), ensure_ascii=False, indent=1)
print(len(out), 'pairs;', len(src), 'quotes')
print(collections.Counter(r[q]['settled_by'] for r in out for q in ('made','wide','following')))
