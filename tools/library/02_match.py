"""Step 2: match our songs to MusicBrainz recordings by artist and title; the matches also settle which MusicBrainz artist is which."""

import sys, time, pickle, collections

sys.path.insert(0, '/home/claude/enrich')
from common import *
import opencc

T2S = opencc.OpenCC('t2s')


def key(t):
    k = core(t)
    return T2S.convert(k) if not latin(k) else k


T = '/home/claude/mb/t/mbdump/'
t0 = time.time()
say = lambda *a: print(round(time.time() - t0), 's', *a, flush=True)
songs, arts = load()
cand = pickle.load(open('mb_cand.pkl', 'rb'))
bya = collections.defaultdict(lambda: collections.defaultdict(list))
for s in songs.values():
    k = key(s['title'])
    for c in s['credits']:
        bya[c['artist']][k].append(s['id'])
credits = collections.defaultdict(list)
with open(T + 'artist_credit_name', encoding='utf-8') as f:
    for l in f:
        r = l.split('\t', 4)
        a = int(r[2])
        if a in cand:
            credits[int(r[0])].append((a, int(r[1])))
say('credits', len(credits))
out = open('mb_match.tsv', 'w', encoding='utf-8')
n = m = 0
with open(T + 'recording', encoding='utf-8') as f:
    for l in f:
        r = l.split('\t', 9)
        n += 1
        ac = int(r[3])
        L = credits.get(ac)
        if not L:
            continue
        k = None
        for a, pos in L:
            for oa in cand[a]:
                d = bya.get(oa)
                if not d:
                    continue
                if k is None:
                    k = key(r[2])
                ss = d.get(k)
                if ss:
                    for s in ss:
                        out.write(
                            f'{s}\t{oa}\t{a}\t{pos}\t{r[0]}\t{r[1]}\t{r[2]}\t{r[4] if r[4] != chr(92) + "N" else ""}\t{r[5]}\n'
                        )
                        m += 1
out.close()
say('recordings', n, 'matches', m)
