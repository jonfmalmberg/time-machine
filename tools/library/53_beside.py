"""Who stands beside whom in the lists people make: somebody who puts Los Jaivas into a list puts Inti-Illimani and Congreso there too. Out of the
lists that 50_lists.py and 51_genre_lists.py have read.

    python3 53_beside.py            shows a few
    python3 53_beside.py write      writes data/beside.json: {artist: [artists, the nearest first]}. After those two have written

Two artists are the nearer, the more people have put both into one list, measured against how many have put in each: a cosine, so that the
world's stars are not beside everybody. Three people at least have to agree, and a long list says less about any two in it than a short one."""

import collections, importlib, json, math, os, sys
from common import *

L = importlib.import_module('50_lists')
MOST, LEAST = 10, 3


def lists(S):
    """[(who made it, {artists})], a list of the same songs once."""
    out, seen = [], set()
    for d in (L.AT, os.path.join(L.AT, 'g')):
        for f in sorted(os.listdir(d)):
            if not f.endswith('.json'):
                continue
            for l in json.load(open(os.path.join(d, f), encoding='utf-8')):
                if l['id'] in seen:
                    continue
                seen.add(l['id'])
                A = set()
                for t in l['t']:
                    k = S.song(t)
                    if k and S.songs[k]['credits']:
                        A.add(S.songs[k]['credits'][0]['artist'])
                if 4 < len(A) <= 120:
                    out.append((l['u'], A))
    return out


def beside(F):
    at, makers = collections.defaultdict(list), collections.defaultdict(set)
    for i, (u, A) in enumerate(F):
        for a in A:
            at[a].append(i)
            makers[a].add(u)
    out = {}
    for a, I in at.items():
        if len(makers[a]) < LEAST:
            continue
        by, w = collections.defaultdict(set), collections.Counter()
        for i in I:
            u, A = F[i]
            v = 1 / math.log2(6 + len(A))
            for b in A:
                if b != a:
                    by[b].add(u)
                    w[b] += v
        R = [
            (w[b] * len(U) / len({*U}) / math.sqrt(len(I) * len(at[b])) * (1 - 1 / (len(U) + 1)), len(U), b)
            for b, U in by.items()
            if len(U) >= LEAST
        ]
        R.sort(key=lambda x: (-x[0], x[2]))
        if len(R) >= 3:
            out[a] = [b for _, _, b in R[:MOST]]
    return out


if __name__ == '__main__':
    S = L.Shelf()
    F = lists(S)
    B = beside(F)
    print(len(F), 'lists,', len({u for u, _ in F}), 'people,', len(B), 'artists')
    by = collections.defaultdict(list)
    for a in B:
        by[S.arts[a]['name']].append(a)
    for n in (
        'Los Jaivas',
        'Violeta Parra',
        'ABBA',
        'Ted Gärdestad',
        'Fela Kuti',
        'Björk',
        '鄧麗君',
        '五月天',
        'Radiohead',
        'Slowdive',
        'Fairuz',
        'Müslüm Gürses',
        'Tito Fernández',
        'Bach',
        'Charles Aznavour',
        'Кино',
        'BTS',
    ):
        for a in by.get(n, [])[:1]:
            print(f'{n}:', ', '.join(S.arts[b]['name'] for b in B[a]))
    if 'write' in sys.argv:
        with open(os.path.join(REPO, 'data/beside.json'), 'w', encoding='utf-8') as f:
            f.write(
                '{\n'
                + ',\n'.join(f'"{a}":{json.dumps(b, separators=(",", ":"))}' for a, b in sorted(B.items()))
                + '\n}\n'
            )
