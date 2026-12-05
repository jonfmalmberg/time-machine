"""H46: compare first and second Sonnet opinions; write disagreements.json and agreement stats.
A question (made, wide, following) of a pair disagrees when the two answers differ in kind
(span / never / unsure) or, both spans, when 'from' or 'to' differ by more than five years
(an open 'to' counts as 2026)."""
import json, collections
F, S = {}, {}
for b in range(1, 7):
    for x in json.load(open(f'batches/first.{b}.json')): x['batch'] = b; F[x['pair']] = x
for b in range(1, 6):
    for x in json.load(open(f'batches/second.{b}.json')): x['batch'] = b; S[x['pair']] = x
P = {p['pair']: p for p in json.load(open('pairs.json'))}
sel = json.load(open('second_set.json'))
assert set(S) == set(sel['unsure_or_low']) | set(sel['random40'])
kind = lambda s: s if isinstance(s, str) else 'span'
def diff(a, b):
    ka, kb = kind(a['span']), kind(b['span'])
    if ka != kb: return ('kind', None)
    if ka != 'span': return (None, 0)
    t = lambda v: 2026 if v is None else v
    d = max(abs(a['span']['from'] - b['span']['from']), abs(t(a['span']['to']) - t(b['span']['to'])))
    return ('years' if d > 5 else None, d)
dis, stats = [], collections.defaultdict(list)
for p, s in S.items():
    f = F[p]
    for q in ('made', 'wide', 'following'):
        why, d = diff(f[q], s[q])
        grp = 'random40' if p in sel['random40'] else 'unsure_or_low'
        stats[grp].append((q, why, d))
        if why:
            dis.append({'pair': p, 'genre': P[p]['genre'], 'place': P[p]['place'], 'question': q, 'differ_in': why,
                        'years_apart': d, 'first': f[q], 'second': s[q]})
json.dump(dis, open('disagreements.json', 'w'), ensure_ascii=False, indent=1)
for grp, L in stats.items():
    print(grp, 'answers', len(L), 'kind differs', sum(1 for x in L if x[1] == 'kind'),
          '>5y', sum(1 for x in L if x[1] == 'years'),
          'agree', sum(1 for x in L if not x[1]))
    ds = sorted(x[2] for x in L if x[1] != 'kind' and x[2] is not None)
    if ds: print('  span-vs-span year gap: median', ds[len(ds)//2], 'mean', round(sum(ds)/len(ds), 1), 'n', len(ds))
    for q in ('made', 'wide', 'following'):
        LL = [x for x in L if x[0] == q]; print('  ', q, 'agree', sum(1 for x in LL if not x[1]), 'of', len(LL))
print('disagreements', len(dis), 'pairs', len({d['pair'] for d in dis}), collections.Counter(d['question'] for d in dis))
