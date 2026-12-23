"""Where a whole song can be heard: its video at YouTube and its number at Spotify, for songs that have none. The candidates come from
MusicBrainz (step 22) and Discogs (step 24); YouTube is asked whether a video is still there and may be shown on another site.
Run after step 20. It can be stopped and started again: what was asked is kept in yt_ok.jsonl.

    python3 25_whole_songs.py ask [songs]     ask YouTube, the best known songs first
    python3 25_whole_songs.py write           write what is known into data/media/"""

import collections, os, queue, sys, threading, time, urllib.error, urllib.parse, urllib.request
from common import *

WHAT = sys.argv[1] if len(sys.argv) > 1 else 'write'
MOST = int(sys.argv[2]) if len(sys.argv) > 2 else 60000
songs = {r['id']: r for r in rows('data/songs/*.json')}
arts = {r['id']: r for r in rows('data/artists/*.json')}
media = {r['song']: r for r in rows('data/media/*.json')}
DONE = {j['v']: j for j in lines('yt_ok.jsonl')}  # {v, s: 200 or the refusal, t: title, a: channel}

# how long a song is, by the track Apple plays
want = {m['ap'] for m in media.values() if m.get('ap')}
long = {}
for f in ('apple_artists.jsonl', 'apple_artists2.jsonl'):
    for j in lines(f):
        for t in j['t']:
            if t[0] in want and t[8]:
                long[t[0]] = t[8] / 1000
at = collections.defaultdict(list)  # (MusicBrainz artist, title key) -> our songs
for k, s in songs.items():
    for c in s['credits'][:2]:
        m = arts.get(c['artist'], {}).get('mb')
        if m:
            for q in keys(s['title']):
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
p = os.path.join(CACHE, 'dg_yt.tsv')
for l in open(p, encoding='utf-8') if os.path.exists(p) else ():
    m, q, v, sec, how, n = l.rstrip('\n').split('\t')
    if how.isupper():
        continue  # live, remixed, or otherwise another take
    for k in at.get((m, q), ()):
        d = long.get(media[k].get('ap'))
        off = abs(int(sec) - d) if d else 9
        w = (
            {'p': 5, 't': 3.5, 'n': 2}[how]
            + min(3, int(n) * 0.5)
            - (0 if off < 6 else 1 if off < 20 else 3 if off < 45 else 6)
        )
        offer(k, v, w)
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


def right(k, j):
    """The video is there, may be shown elsewhere, and its title or channel names the song or the artist."""
    if j.get('s') != 200:
        return False
    hay = ' ' + norm(j.get('t', '') + ' ' + j.get('a', '')) + ' '
    names = [arts[c['artist']]['name'] for c in songs[k]['credits'] if c['artist'] in arts]
    names += [arts[c['artist']].get('alias') or '' for c in songs[k]['credits'] if c['artist'] in arts]
    t = norm(core(songs[k]['title']))
    return bool(t and t in hay) or any(norm(n) and norm(n) in hay for n in names if len(norm(n)) > 2)


if WHAT == 'ask':
    rate, lock = Rate(6), threading.Lock()
    out = open(os.path.join(CACHE, 'yt_ok.jsonl'), 'a', encoding='utf-8')
    todo = iter(order[:MOST])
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
                k = next(todo, None)
            if k is None:
                return
            for _, v in C[k]:
                j = DONE.get(v)
                if not j:
                    j = ask(v)
                    if not j:
                        break
                    with lock:
                        DONE[v] = j
                        out.write(json.dumps(j, ensure_ascii=False) + '\n')
                        n['asked'] += 1
                        if n['asked'] % 2000 == 0:
                            out.flush()
                            print(dict(n), round(time.time() - t0), 's', flush=True)
                if right(k, j):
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
else:
    n = collections.Counter()
    for k, m in media.items():
        if k not in songs:
            continue
        old = DONE.get(m.get('yt'))
        if old and not right(k, old):
            del m['yt']  # taken down, or its owner lets nobody else show it
            n['videos gone'] += 1
        if not m.get('yt'):
            v = next((v for _, v in C.get(k, ()) if v in DONE and right(k, DONE[v])), None)
            if v:
                m['yt'] = v
                n['videos'] += 1
        if not m.get('sp') and k in SP:
            m['sp'] = SP[k]
            n['Spotify'] += 1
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
