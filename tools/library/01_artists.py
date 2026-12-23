"""Step 1: which MusicBrainz artist is each of our artists, and which country is every MusicBrainz artist from."""

import sys, json, collections, time, pickle, array

sys.path.insert(0, '/home/claude/enrich')
from common import *

T = '/home/claude/mb/t/mbdump/'
t0 = time.time()


def tsv(name):
    with open(T + name, encoding='utf-8') as f:
        for l in f:
            yield l.rstrip('\n').split('\t')


say = lambda *a: print(round(time.time() - t0), 's', *a, flush=True)
iso = {int(r[0]): r[1] for r in tsv('iso_3166_1')}
linktype = {int(r[0]): int(r[1]) for r in tsv('link')}  # link id -> link type
ltname = {int(r[0]): r[6] if len(r) > 6 else '' for r in tsv('link_type')}
partof = [k for k, v in ltname.items() if v == 'part of']
say('part of types', partof)
parent = collections.defaultdict(list)
for r in tsv('l_area_area'):
    if ltname.get(linktype.get(int(r[1]))) == 'part of':
        parent[int(r[3])].append(int(r[2]))
memo = {}


def country(a, depth=0):
    if a in iso:
        return iso[a]
    if a in memo:
        return memo[a]
    memo[a] = None
    if depth < 12:
        for p in parent.get(a, ()):
            c = country(p, depth + 1)
            if c:
                memo[a] = c
                break
    return memo[a]


areas = [int(r[0]) for r in tsv('area')]
ac = {a: country(a) for a in areas}
say('areas', len(areas), 'with country', sum(1 for v in ac.values() if v))
songs, arts = load()
names = collections.defaultdict(set)  # normalised name -> our artist ids
for a in arts.values():
    names[norm(a['name'])].add(a['id'])
    n = norm(a['name'])
    if n.startswith('the '):
        names[n[4:]].add(a['id'])
say('our names', len(names))
A = {}  # MB artist id -> (gid,name,country,begin,end,type)
cand = collections.defaultdict(set)  # MB artist id -> our artist ids
allc = open('/home/claude/enrich/mb_artist_country.tsv', 'w', encoding='utf-8')
n = 0
for r in tsv('artist'):
    i = int(r[0])
    area = int(r[11]) if r[11] != '\\N' else None
    ba = int(r[17]) if len(r) > 17 and r[17] != '\\N' else None
    c = ac.get(area) if area else None
    if not c and ba:
        c = ac.get(ba)
    allc.write(
        '\t'.join(
            (
                r[0],
                r[1],
                r[2],
                c or '',
                r[4] if r[4] != '\\N' else '',
                r[7] if r[7] != '\\N' else '',
                r[10] if r[10] != '\\N' else '',
                r[13] if r[13] != '\\N' else '',
            )
        )
        + '\n'
    )
    n += 1
    nn = norm(r[2])
    for k in (nn, nn[4:] if nn.startswith('the ') else None):
        if k and k in names:
            cand[i] |= names[k]
allc.close()
say('MB artists', n, 'candidates by name', len(cand))
for r in tsv('artist_alias'):
    nn = norm(r[2])
    if nn in names:
        cand[int(r[1])] |= names[nn]
say('with aliases', len(cand))
pickle.dump({k: sorted(v) for k, v in cand.items()}, open('/home/claude/enrich/mb_cand.pkl', 'wb'))
covered = set(x for v in cand.values() for x in v)
say('our artists with a candidate', len(covered), 'of', len(arts))
