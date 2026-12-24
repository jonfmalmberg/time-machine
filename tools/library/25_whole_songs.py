"""Where a whole song can be heard: its video at YouTube and its number at Spotify, for songs that have none. The candidates come from
MusicBrainz (step 22), Discogs (steps 24 and 37) and what people played (step 38); YouTube is asked whether a video is still there and
may be shown on another site. Run after step 20.

    python3 25_whole_songs.py plan [songs]    which videos to ask about, the best known songs first, to yt_plan.jsonl
    python3 25_whole_songs.py ask             ask YouTube about them. Takes hours and little memory; it can be stopped and started
                                              again, since what was asked is kept in yt_ok.jsonl
    python3 25_whole_songs.py write           write it into data/media/: `yt` is the video shown, `y2` the next best for the day the
                                              first is gone. A video nobody asked about is written too: of 90 taken at random 88 were
                                              there (24 December 2026), and the page passes on when YouTube refuses one. What YouTube
                                              has confirmed stays; for the others the best candidate is chosen anew"""

import collections, math, os, queue, sys, threading, time, urllib.error, urllib.parse, urllib.request
from common import *
from rapidfuzz import fuzz

WHAT = sys.argv[1] if len(sys.argv) > 1 else 'write'
MOST = int(sys.argv[2]) if len(sys.argv) > 2 else 60000
DONE = {j['v']: j for j in lines('yt_ok.jsonl')}  # {v, s: 200 or the refusal, t: title, a: channel}


def right(title, names, j):
    """The video is there, may be shown elsewhere, and its title or channel names the song or the artist. A channel called "Somebody -
    Topic" is YouTube's own page for one artist's records: when that is another artist, it is another recording of the song."""
    if j.get('s') != 200:
        return False
    of = re.fullmatch(r'(.+) - Topic', j.get('a', ''))
    if of and of[1] != 'Release':
        who = norm(of[1])
        if not any(n in who or who in n or fuzz.token_sort_ratio(n, who) >= 78 for n in names):
            return False
    hay = ' ' + norm(j.get('t', '') + ' ' + j.get('a', '')) + ' '
    return bool(title and title in hay) or any(n in hay for n in names if len(n) > 2)


if WHAT == 'ask':
    rate, lock = Rate(6), threading.Lock()
    out = open(os.path.join(CACHE, 'yt_ok.jsonl'), 'a', encoding='utf-8')
    todo = lines('yt_plan.jsonl')
    n = collections.Counter()
    rest = [0.0]  # until when nobody asks

    def ask(v):
        u = 'https://www.youtube.com/oembed?format=json&url=' + urllib.parse.quote(
            f'https://www.youtube.com/watch?v={v}', safe=''
        )
        for go in range(5):
            while time.time() < rest[0]:
                time.sleep(1)
            rate.wait()
            try:
                j = json.load(urllib.request.urlopen(u, timeout=20))
                return {'v': v, 's': 200, 't': j.get('title', ''), 'a': j.get('author_name', '')}
            except urllib.error.HTTPError as e:
                if e.code in (429, 503):
                    rest[0] = time.time() + int(e.headers.get('Retry-After') or 60)
                    continue
                return {'v': v, 's': e.code}
            except (OSError, ValueError):
                time.sleep(2 + go * 3)
        return None

    def work():
        while True:
            with lock:
                x = next(todo, None)
            if x is None:
                return
            for v in x['v']:
                j = DONE.get(v)
                if not j:
                    j = ask(v)
                    if not j:
                        break
                    with lock:
                        DONE[v] = j
                        out.write(json.dumps(j, ensure_ascii=False) + '\n')
                        n['asked'] += 1
                        if n['asked'] % 1000 == 0:
                            out.flush()
                            print(dict(n), round(time.time() - t0), 's', flush=True)
                if right(x['t'], x['n'], j):
                    with lock:
                        n['songs with one'] += 1
                    break
            with lock:
                n['songs'] += 1

    t0 = time.time()
    T = [threading.Thread(target=work) for _ in range(8)]
    [t.start() for t in T]
    [t.join() for t in T]
    out.close()
    print('done', dict(n))
    sys.exit()

songs = {r['id']: r for r in rows('data/songs/*.json')}
arts = {r['id']: r for r in rows('data/artists/*.json')}
media = {r['song']: r for r in rows('data/media/*.json')}

# how long a song is, by the track Apple plays
want = {m['ap'] for m in media.values() if m.get('ap')}
long = {}
for f in ('apple_artists.jsonl', 'apple_artists2.jsonl'):
    for j in lines(f):
        for t in j['t']:
            if t[0] in want and t[8]:
                long[t[0]] = t[8] / 1000
alone = {(s['credits'][0]['artist'], q) for s in songs.values() if len(s['credits']) == 1 for q in keys(s['title'])}
at = collections.defaultdict(list)  # (MusicBrainz artist, title key) -> our songs
twofold = set()  # duets of somebody who sang the song alone as well: what is filed under that one name is not the duet
for k, s in songs.items():
    for c in s['credits'][:2]:
        m = arts.get(c['artist'], {}).get('mb')
        for q in keys(s['title']):
            if len(s['credits']) > 1 and (c['artist'], q) in alone:
                twofold.add(k)
            elif m:
                at[(m, q)].append(k)
C = collections.defaultdict(dict)  # song -> {video: worth}
SP = {}


def offer(k, v, w):
    C[k][v] = max(w, C[k].get(v, -99))


for m, q, L in lines('song_links.jsonl'):
    for k in at.get((m, q), ()):
        for i, v in enumerate(L.get('yt', [])[:4]):
            offer(k, v, 6 - i * 0.5)
        if L.get('sp') and k not in SP:
            SP[k] = L['sp'][0]
for f in ('dg_yt.tsv', 'dg_yt2.tsv'):  # Discogs, by works and by records
    p = os.path.join(CACHE, f)
    for l in open(p, encoding='utf-8') if os.path.exists(p) else ():
        m, q, v, sec, how, n, *off = l.rstrip('\n').split('\t')
        if how.isupper():
            continue  # live, remixed, or otherwise another take
        for k in at.get((m, q), ()):
            d = long.get(media[k].get('ap'))
            far = abs(int(sec) - d) if d else int(off[0]) if off and off[0] else 9
            w = (
                {'p': 5, 't': 3.5, 'n': 2}[how]
                + min(3, int(n) * 0.5)
                - (0 if far < 6 else 1 if far < 20 else 3 if far < 45 else 6)
            )
            offer(k, v, w)
p = os.path.join(CACHE, 'lb_yt.tsv')
for l in open(p, encoding='utf-8') if os.path.exists(p) else ():  # what people played: m in YouTube Music, y at YouTube
    k, v, sec, how, n = l.rstrip('\n').split('\t')
    if how == 'O' or k not in media:
        continue
    d = long.get(media[k].get('ap'))
    far = abs(int(sec) - d) if d and int(sec) else 9
    offer(
        k,
        v,
        {'m': 4.5, 'y': 3}[how]
        + min(4, math.log2(int(n) + 1) * 0.6)
        - (0 if far < 6 else 1 if far < 20 else 3 if far < 45 else 6),
    )
PLAYED = {}  # song -> (its number at Spotify that was played most, how often)
p = os.path.join(CACHE, 'lb_sp.tsv')
for l in open(p, encoding='utf-8') if os.path.exists(p) else ():
    k, sp, n = l.rstrip('\n').split('\t')
    if k not in twofold:  # the reader had both under one number
        PLAYED[k] = (sp, int(n))
C = {k: sorted(((w, v) for v, w in L.items() if w > 0), reverse=True)[:5] for k, L in C.items()}
order = sorted((k for k in C if C[k]), key=lambda k: -media[k].get('pop', 0))
print(
    'songs with a video on offer',
    len(order),
    'with a Spotify number',
    len(SP),
    'videos asked before',
    len(DONE),
    flush=True,
)


def told(k):
    """The title and the names a video of the song should have, as they are compared."""
    A = [arts[c['artist']] for c in songs[k]['credits'] if c['artist'] in arts]
    return norm(core(songs[k]['title'])), [norm(x) for a in A for x in (a['name'], a.get('alias')) if x]


if WHAT == 'plan':
    with open(os.path.join(CACHE, 'yt_plan.jsonl'), 'w', encoding='utf-8') as g:
        for k in order[:MOST]:
            # the one we show already is asked about first
            V = list(dict.fromkeys([*([media[k]['yt']] if media[k].get('yt') else []), *(v for _, v in C[k])]))
            g.write(json.dumps({'k': k, 'v': V, 't': told(k)[0], 'n': told(k)[1]}, ensure_ascii=False) + '\n')
    print('planned', min(MOST, len(order)))
else:
    n = collections.Counter()
    for k, m in media.items():
        if k not in songs:
            continue
        old = DONE.get(m.get('yt'))
        if old and not right(*told(k), old):
            del m['yt']  # taken down, or its owner lets nobody else show it
            n['videos gone'] += 1
        V = [v for _, v in C.get(k, ()) if v not in DONE or right(*told(k), DONE[v])]
        V.sort(key=lambda v: v not in DONE)  # the ones YouTube has confirmed first
        if V and m.get('yt') != V[0] and m.get('yt') not in DONE:
            n['another video' if m.get('yt') else 'videos'] += 1
            m['yt'] = V[0]
        m.pop('y2', None)
        if m.get('yt') and (V := [v for v in V if v != m['yt']]):
            m['y2'] = V[:2]
        sp, often = PLAYED.get(k, ('', 0))
        if often < 10:  # a number that people play is better than one somebody once wrote down
            sp = m.get('sp') or SP.get(k) or sp
        if sp and sp != m.get('sp'):
            n['another number at Spotify' if m.get('sp') else 'Spotify'] += 1
            m['sp'] = sp
    solo = {(s['credits'][0]['artist'], key(s['title'])): k for k, s in songs.items() if len(s['credits']) == 1}
    for k in twofold:  # one video for the duet and for the song sung alone: it shows the better known one
        for c in songs[k]['credits']:
            m = media.get(solo.get((c['artist'], key(songs[k]['title']))))
            if m and m.get('yt') and m['yt'] == media[k].get('yt') and m.get('pop', 0) < media[k].get('pop', 0):
                V = [v for v in m.pop('y2', []) if v != m['yt']]
                del m['yt']
                n['videos of the duet'] += 1
                if V:
                    m['yt'] = V[0]
    parts = collections.defaultdict(list)
    for f in glob.glob(REPO + '/data/media/*.json'):
        for r in rows(os.path.relpath(f, REPO)):
            parts[f].append(media[r['song']])
    for f, L in parts.items():
        dump(f, L)
    by = collections.defaultdict(collections.Counter)
    for m in media.values():
        b = by[m.get('pop', 0) // 10 * 10]
        b['n'] += 1
        b['yt'] += 'yt' in m
        b['sp'] += 'sp' in m
    print(dict(n))
    for b in sorted(by, reverse=True):
        c = by[b]
        print(b, c['n'], f'YouTube {100 * c["yt"] // c["n"]}%', f'Spotify {100 * c["sp"] // c["n"]}%')
