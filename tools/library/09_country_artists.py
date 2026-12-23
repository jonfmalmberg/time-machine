"""Stage C1: the artists to consider for every country (most listened to on ListenBrainz), plus every artist already in the library."""

import sys, json, collections, re

sys.path.insert(0, '/home/claude/enrich')
from common import *

C = [c['id'] for c in json.load(open(REPO + '/data/countries.json'))]
CS = set(C)
bad = re.compile(
    r'\b(h[oö]rspiel|audio ?drama|audiobook|non-music|spoken word|comedy|humou?r|kabarett|podcast|sound effects|interview|speech|poetry|field recording|karaoke|tribute|white noise|asmr|sleep|meditation|children|kids|kinder|nature sounds|bible|audio book|lecture)\b',
    re.I,
)
cls = re.compile(
    r'\b(classical|composer|baroque|opera|orchestra|early music|conductor|contemporary classical|choral|symphony)\b',
    re.I,
)
tag = {}
for l in open('/home/claude/mb/t/mbdump/tag', encoding='utf-8'):
    r = l.split('\t', 2)
    if bad.search(r[1]):
        tag[int(r[0])] = 'b'
    elif cls.search(r[1]):
        tag[int(r[0])] = 'c'
BT = collections.Counter()
CT = collections.Counter()
AT = collections.Counter()
for l in open('/home/claude/mb/t/mbdump/artist_tag', encoding='utf-8'):
    r = l.split('\t', 3)
    a = int(r[0])
    n = int(r[2])
    if n <= 0:
        continue
    AT[a] += n
    k = tag.get(int(r[1]))
    if k == 'b':
        BT[a] += n
    elif k == 'c':
        CT[a] += n
pop = {}
for l in open('lb_a.tsv'):
    m, u, n = l.split('\t')
    pop[m] = int(u)
have = {}
for l in open('artists_mb.jsonl'):
    j = json.loads(l)
    have[j['mb']] = j['id']
SK = re.compile(
    r'^\[|^various|^traditional$|^unknown|orchestra$|philharmoni|symphony|sinfoni|choir of|staatskapelle', re.I
)
L = collections.defaultdict(list)
keep = {}
for l in open('mb_artist_country.tsv', encoding='utf-8'):
    i, m, n, c, b, e, t, cm = l.rstrip('\n').split('\t')
    u = pop.get(m, 0)
    if m in have:
        keep[m] = (int(i), n, c, b, e, t, u, 'lib')
    if c not in CS or u < 2 or SK.search(n):
        continue
    ii = int(i)
    if b and int(b) < 1870:
        continue
    if BT[ii] and BT[ii] * 2 >= AT[ii]:
        continue
    if CT[ii] and CT[ii] * 2.5 >= AT[ii]:
        continue
    L[c].append((u, ii, m, n, b, e, t))
N = {
    'US': 450,
    'GB': 350,
    'DE': 240,
    'SE': 240,
    'NO': 220,
    'FI': 220,
    'NL': 240,
    'AU': 240,
    'CA': 260,
    'DK': 220,
    'BE': 220,
}
tot = 0
for c, x in L.items():
    x.sort(reverse=True)
    top = x[: N.get(c, 300)]
    for u, ii, m, n, b, e, t in top:
        if m not in keep:
            keep[m] = (ii, n, c, b, e, t, u, 'new')
            tot += 1
print('countries with artists', len(L), 'new artists', tot, 'all', len(keep))
json.dump(keep, open('c1_artists.json', 'w'), ensure_ascii=False)
for c in ('KE', 'CL', 'BR', 'VN', 'IR', 'ML', 'CA', 'GE', 'PG', 'FJ'):
    print(c, len(L[c]), [(x[3], x[0]) for x in L[c][:14]])
