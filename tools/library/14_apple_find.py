"""Songs and artists that the lists of steps 6 and 7 did not bring, asked for by name in Apple's catalogue, about twenty a minute.

    python3 14_apple_find.py songs list.json      [{"s": key, "t": title, "a": [names], "cc": country}]  to apple_songs.jsonl
    python3 14_apple_find.py artists [list.json]  [{"m": MusicBrainz id, "a": [names], "cc": country, "k": [title keys]}]
                                                  to apple_artists2.jsonl and apple_src2.tsv, as step 6 writes them. Without a
                                                  list it goes through all the chosen artists, the best known first

A song counts as found when title and artist both agree; an artist when two of their songs are titles we know them by.
Both can be stopped and run again: what was asked is not asked twice."""

import os, sys, time, urllib.error, urllib.parse, urllib.request

from common import *
from rapidfuzz import fuzz
from unidecode import unidecode

os.chdir(CACHE)
RATE = Rate(0.31)
KEEP = (
    'trackId trackName artistName collectionName releaseDate primaryGenreName previewUrl artworkUrl100 '
    'trackTimeMillis collectionId trackExplicitness'
).split()
STORE = set(
    'us gb ca au nz ie fr de at ch it es pt nl be lu dk se no fi is gr cy tr pl cz sk hu ro bg hr si rs ba mk al ee lv lt ru ua by '
    'md am ge az kz uz kg tj tm mn jp kr hk tw mo sg my th vn id ph in lk np bh kw om qa sa ae jo lb iq il eg ma tn dz ng gh ke ug '
    'tz zm zw mw mz bw na za sn ml bf ne ci cm mx gt hn sv ni cr pa co ve ec pe bo py cl ar uy br do jm bb bs tt gd kn lc vc'.split()
)


def ask(kind, **q):
    u = f'https://itunes.apple.com/{kind}?' + urllib.parse.urlencode(q)
    for tries in range(6):
        RATE.wait()
        try:
            r = urllib.request.Request(u, headers={'User-Agent': 'world-music-time-machine/2.0'})
            return json.load(urllib.request.urlopen(r, timeout=60)).get('results', [])
        except urllib.error.HTTPError as e:
            if e.code in (400, 404):
                return []
            time.sleep((1, 1, 2, 4, 15, 40)[tries])  # Apple turns away about one question in three, whatever the pace
        except (urllib.error.URLError, ValueError, TimeoutError):
            time.sleep(5)
    return None


def sound(s):
    return norm(unidecode(s or '')).replace(' ', '')


def same(a, b, least=86):
    """Two names or titles: the same letters, or the same sound in Latin letters."""
    if key(a) == key(b):
        return True
    x, y = sound(a), sound(b)
    return min(len(x), len(y)) > 2 and fuzz.ratio(x, y) >= least


def store(cc):
    return cc.lower() if (cc or '').lower() in STORE else 'us'


def songs(L):
    done = {j['s'] for j in lines('apple_songs.jsonl')}
    L = [x for x in L if x['s'] not in done]
    print('to ask', len(L), flush=True)
    hit = 0
    with open('apple_songs.jsonl', 'a', encoding='utf-8') as g:
        for n, x in enumerate(L, 1):
            T, best, failed = halves(x['t']), None, False
            own = next(
                (h for h in T[1:] if not latin(h)), T[0]
            )  # the title in its own script, in the artist's own country
            for cc, t in dict.fromkeys(((store(x['cc']), own), ('us', T[-1]))):
                name = next((a for a in x['a'] if latin(a) == latin(t)), x['a'][0])
                R = ask('search', media='music', entity='song', limit=15, country=cc, term=f'{name} {t}'[:180])
                if R is None:
                    failed = True
                    continue
                for r in R:
                    if not r.get('previewUrl') or r.get('kind') != 'song':
                        continue
                    if re.search(r'karaoke|tribute|originally performed|made famous', str(r), re.I):
                        continue
                    by = re.split(r', | & | feat\. ', r['artistName'])
                    if any(same(core(r['trackName']), core(h)) for h in T) and any(
                        same(a, b, 80) for a in x['a'] for b in by + [r['artistName']]
                    ):
                        best = r
                        break
                if best or R:
                    break  # an answer without the song: asking elsewhere seldom helps
            if best or not failed:
                g.write(json.dumps({'s': x['s'], 'r': best and [best.get(k) for k in KEEP]}, ensure_ascii=False) + '\n')
                g.flush()
            hit += bool(best)
            if n % 50 == 0:
                print(n, 'asked', hit, 'found', flush=True)
    print('done', len(L), 'found', hit)


def artists(L):
    """One question finds the artists of a name; the songs of ten artists come in one answer."""
    good = {j['a'] for f in ('apple_artists.jsonl', 'apple_artists2.jsonl') for j in lines(f) if j['t']}
    mbo = {j['id']: j['mb'] for j in lines('artists_mb.jsonl')}
    done = {  # a number that leads to no songs is as good as none
        mbo.get(who, who)
        for f in ('apple_src1.tsv', 'apple_src2.tsv')
        for a, _, who in map(str.split, open(f))
        if a in good
    } | {l.strip() for l in (open('apple_asked.txt') if os.path.exists('apple_asked.txt') else ())}
    L = [x for x in L if x['m'] not in done]
    print('to ask', len(L), flush=True)
    hit = n = 0
    waiting = {}  # store -> [(artist, Apple's candidates)]
    out = open('apple_artists2.jsonl', 'a', encoding='utf-8')
    src, asked = open('apple_src2.tsv', 'a'), open('apple_asked.txt', 'a')

    def settle(cc):
        nonlocal hit
        batch = waiting.pop(cc, [])
        ids = list(dict.fromkeys(str(i) for _, C in batch for i in C))
        T = ask('lookup', id=','.join(ids), entity='song', limit=60, country=cc) if ids else []
        if T is None:
            return  # left for the next run
        by, cur = {i: [] for i in ids}, None
        for r in T:
            if r.get('wrapperType') == 'artist':
                cur = str(r['artistId'])
            elif r.get('kind') == 'song':
                i = str(r.get('artistId'))
                i = i if i in by else cur
                if i in by:
                    by[i].append([r.get(k) for k in KEEP])
        for x, C in batch:
            K = set(x['k'])
            best = max(((sum(key(t[1] or '') in K for t in by[str(i)]), str(i)) for i in C), default=(0, None))
            if best[0] >= 2 or (best[0] == 1 and len(by[best[1]]) <= 8):
                i = best[1]
                out.write(json.dumps({'a': i, 'cc': cc, 'n': x['a'][0], 't': by[i]}, ensure_ascii=False) + '\n')
                src.write(f'{i} {cc} {x["m"]}\n')
                hit += 1
            asked.write(x['m'] + '\n')
        for f in (out, src, asked):
            f.flush()

    for x in L:
        cc = store(x['cc'])
        R = ask('search', media='music', entity='musicArtist', limit=6, country=cc, term=x['a'][0][:120])
        n += 1
        if R is not None:
            C = [
                r['artistId'] for r in R if r.get('artistId') and any(same(r.get('artistName'), a, 88) for a in x['a'])
            ]
            waiting.setdefault(cc, []).append((x, C[:3]))
            if len(waiting[cc]) >= 10:
                settle(cc)
            elif sum(map(len, waiting.values())) >= 60:
                settle(max(waiting, key=lambda c: len(waiting[c])))
        if n % 50 == 0:
            print(n, 'asked', hit, 'found', flush=True)
    for cc in list(waiting):
        settle(cc)
    print('done', len(L), 'found', hit)


{'songs': songs, 'artists': artists}[sys.argv[1]](
    json.load(open(sys.argv[2], encoding='utf-8')) if len(sys.argv) > 2 else [x for x in chosen() if x['k']]
)
