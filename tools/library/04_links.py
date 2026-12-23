"""Step 4: streaming addresses for artists and recordings (Apple, Spotify, Deezer, YouTube), from the link tables."""

import sys, time, re, collections, array

from common import *

os.chdir(CACHE)  # the downloads and what is made of them

T = DUMP
t0 = time.time()
say = lambda *a: print(round(time.time() - t0), 's', *a, flush=True)
A = re.compile(r'(?:itunes|music)\.apple\.com/(?:([a-z]{2})/)?artist/(?:[^/]+/)?(?:id)?(\d+)')
S = re.compile(r'open\.spotify\.com/(artist|track)/([A-Za-z0-9]{22})')
D = re.compile(r'deezer\.com/(?:[a-z]{2}/)?(artist|track)/(\d+)')
Y = re.compile(r'(?:youtube\.com/watch\?v=|youtu\.be/|music\.youtube\.com/watch\?v=)([A-Za-z0-9_-]{11})')
AT = re.compile(
    r'(?:itunes|music)\.apple\.com/(?:([a-z]{2})/)?(?:album/(?:[^/]+/)?(?:id)?\d+\?i=(\d+)|song/(?:[^/]+/)?(\d+))'
)
U = {}
with open(T + 'url', encoding='utf-8') as f:
    for l in f:
        r = l.split('\t', 3)
        u = r[2]
        v = None
        if 'apple.com' in u:
            m = A.search(u)
            if m:
                v = 'A:' + m.group(2) + ':' + (m.group(1) or '')
            else:
                m = AT.search(u)
                if m:
                    v = 'a:' + (m.group(2) or m.group(3)) + ':' + (m.group(1) or '')
        elif 'spotify.com' in u:
            m = S.search(u)
            v = (('S:' if m.group(1) == 'artist' else 's:') + m.group(2)) if m else None
        elif 'deezer.com' in u:
            m = D.search(u)
            v = (('D:' if m.group(1) == 'artist' else 'd:') + m.group(2)) if m else None
        elif 'youtu' in u:
            m = Y.search(u)
            v = 'y:' + m.group(1) if m else None
        if v:
            U[int(r[0])] = v
say('urls kept', len(U), collections.Counter(v[0] for v in U.values()))
for t, o in (('l_artist_url', 'mb_artist_url.tsv'), ('l_recording_url', 'mb_rec_url.tsv')):
    n = 0
    with open(T + t, encoding='utf-8') as f, open(o, 'w') as g:
        for l in f:
            r = l.split('\t', 5)
            v = U.get(int(r[3]))
            if v:
                g.write(r[2] + '\t' + v + '\n')
                n += 1
    say(t, n)
