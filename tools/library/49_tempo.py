"""Tempos that the machine counted double. Run after steps 44 and 48.

    python3 49_tempo.py            how often the tempo is right before and after, where Wikipedia names it
    python3 49_tempo.py write      into data/media: `bpm`

A ballad of 70 beats a minute is easily heard as 140. How often that happens depends on how fast the machine says it is, how lively the
recording is and what style it is in, and Wikipedia's articles name the tempo of some thousand songs: from those it is learned. Where an
article names the tempo of a song, that one is taken."""

import collections, os, random, sys
import numpy as np
from common import *

# ---- as the machine heard it: the middle one of all recordings of a song (step 44) ----
of, raw = {}, collections.defaultdict(list)
for l in open(os.path.join(CACHE, 'ab_songs.tsv')):
    g, s = l.split()
    of[g] = s
for l in open(os.path.join(CACHE, 'ab_rhythm.csv')):
    p = l.split(',', 3)
    if p[0] in of:
        try:
            raw[of[p[0]]].append(float(p[2]))
        except ValueError:
            pass
del of
media = {r['song']: r for r in rows('data/media/*.json')}
raw = {
    s: float(np.median(L))
    for s, L in raw.items()
    if s in media and media[s].get('energy') and 40 <= np.median(L) <= 220
}
true = {r['song']: r['tempo'] for r in rows('data/wiki/*.json') if 'tempo' in r}
near = lambda a, b: abs(a - b) <= 0.05 * b
SLOW = (
    'crnb rnb soul neosoul hiphop trap gangsta southernrap eastcoast westcoast'.split()
)  # beats are counted at half time there


def signs(s):
    b, e, g = np.log2(raw[s] / 120), media[s]['energy'] - 5, (media[s].get('g') or [''])[0]
    hop = media[s].get('b') in ('hiphop', 'rnb') or g in SLOW
    rock = media[s].get('b') in ('rock', 'metal')
    return [1, b, e, b * e, b * b, hop, hop * b, rock]


# ---- learned from the songs that are either right or counted double ----
P = [s for s in raw if s in true and (near(raw[s], true[s]) or near(raw[s], 2 * true[s]))]
random.Random(3).shuffle(P)
X, y = np.array([signs(s) for s in P], float), np.array([near(raw[s], 2 * true[s]) for s in P], float)


def learn(X, y):
    w = np.zeros(X.shape[1])
    for _ in range(30):
        p = 1 / (1 + np.exp(-X @ w))
        w += np.linalg.solve((X * (p * (1 - p))[:, None]).T @ X + 0.5 * np.eye(len(w)), X.T @ (y - p) - 0.5 * w)
    return w


odds = np.zeros(len(P))
for k in range(5):  # each fifth is judged by what the other four teach
    out = np.arange(len(P)) % 5 == k
    odds[out] = X[out] @ learn(X[~out], y[~out])
double = {s for s, o in zip(P, odds) if o > 0}
A = [s for s in raw if s in true]
say = lambda f: f'{sum(near(f(s), true[s]) for s in A) / len(A):.0%}'
print(
    f'{len(A)} songs with a tempo on Wikipedia: right as measured {say(lambda s: raw[s])}, halved where it seems double'
    f' {say(lambda s: raw[s] / 2 if s in double else raw[s])}; {int(y.sum())} of {len(P)} were counted double'
)
w = learn(X, y)
n = collections.Counter()
for s, m in media.items():
    if s not in raw:
        if s in true and m.get('energy'):
            m['bpm'] = true[s]
        continue
    b = raw[s]
    if s in true:
        b, how = true[s], 'as written'
    elif b >= 80 and np.dot(signs(s), w) > 0:
        b, how = b / 2, 'halved'
    else:
        how = 'as measured'
    n[how] += 1
    m['bpm'] = round(b)
print(dict(n))
L = sorted((s for s in raw if s not in true and media[s]['bpm'] < raw[s] * 0.6), key=lambda s: -media[s].get('pop', 0))
name = {}
for r in rows('data/songs/*.json'):
    name[r['id']] = r['title']
print('halved:', '; '.join(f'{name[s]} {raw[s]:.0f}>{media[s]["bpm"]}' for s in L[:50]))
if sys.argv[1:] == ['write']:
    out = collections.defaultdict(list)
    for s, m in media.items():
        out[s[2]].append(m)
    for b, L in out.items():
        dump(f'{REPO}/data/media/{b}.json', sorted(L, key=lambda m: m['song']))
