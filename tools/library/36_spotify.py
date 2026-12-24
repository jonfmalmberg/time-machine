"""The number at Spotify of songs that have none, from ListenBrainz, which matches recordings to the services in the open
(labs.api.listenbrainz.org). Run after step 14; nothing else may write data/ at the same time as `write`.

    python3 36_spotify.py ask       ask for every song with a MusicBrainz recording, a thousand at a time. About half an hour; it can
                                    be stopped and started again, since the answers are kept in lb_spotify.jsonl
    python3 36_spotify.py write     write them into data/media/"""

import collections, os, sys, time, urllib.error, urllib.request
from common import *

KEEP = os.path.join(CACHE, 'lb_spotify.jsonl')  # {m: recording, s: [numbers]}, the empty answers too
ASK = 'https://labs.api.listenbrainz.org/spotify-id-from-mbid/json'
WHO = 'world-music-time-machine/2.0 (https://github.com/jonfmalmberg/time-machine)'


def main():
    told = {j['m']: j['s'] for j in lines('lb_spotify.jsonl')}
    if sys.argv[1:] == ['ask']:
        L = [
            (-r.get('pop', 0), r['mb'])
            for r in rows('data/media/*.json')
            if r.get('mb') and not r.get('sp') and r['mb'] not in told
        ]
        M = list(dict.fromkeys(m for _, m in sorted(L)))
        print('to ask', len(M), flush=True)
        n = 0
        with open(KEEP, 'a', encoding='utf-8') as out:
            for i in range(0, len(M), 1000):
                part = M[i : i + 1000]
                q = urllib.request.Request(
                    ASK,
                    data=json.dumps([{'recording_mbid': m} for m in part]).encode(),
                    headers={'Content-Type': 'application/json', 'User-Agent': WHO},
                )
                for go in range(6):
                    try:
                        with urllib.request.urlopen(q, timeout=120) as r:
                            got = {x['recording_mbid']: x.get('spotify_track_ids') or [] for x in json.load(r)}
                        break
                    except urllib.error.HTTPError as e:
                        time.sleep(int(e.headers.get('Retry-After') or 20 * (go + 1)))
                    except (OSError, ValueError):
                        time.sleep(10 * (go + 1))
                else:
                    sys.exit('ListenBrainz does not answer')
                for m in part:
                    out.write(json.dumps({'m': m, 's': got.get(m, [])[:3]}) + '\n')
                    n += bool(got.get(m))
                out.flush()
                if i % 20000 == 0:
                    print(i + len(part), 'asked', n, 'found', flush=True)
                time.sleep(1)
        print('done', n)
    else:
        n = collections.Counter()
        for f in sorted(glob.glob(REPO + '/data/media/*.json')):
            R, hit = list(rows(os.path.relpath(f, REPO))), False
            for r in R:
                if not r.get('sp') and told.get(r.get('mb')):
                    r['sp'] = told[r['mb']][0]
                    n['new'] += 1
                    hit = True
                n['with'] += 'sp' in r
                n['songs'] += 1
            if hit:
                dump(f, R)
        print(dict(n))


main()
