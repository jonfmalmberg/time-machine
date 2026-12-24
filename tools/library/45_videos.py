"""What YouTube itself says about the videos of the library, through its official interface, and whole songs for those that have none.

    python3 45_videos.py ask [units]   runs on GitHub (.github/workflows/videos.yml), the only place that has the key
    python3 45_videos.py               here, with the answers: what they would change
    python3 45_videos.py write         into data/media: `yt`, `y2`

The answers are said.tsv.gz under the tag `videos-said`. To bring them here:

    git fetch -f origin refs/tags/videos-said:refs/tags/videos-said
    git show videos-said:said.tsv.gz > $TM_CACHE/said.tsv.gz

A free key allows 10,000 units and 100 searches a day; the day begins at midnight in California. A run spends them in this order:
the videos the library shows, fifty to a unit, the best known songs first; the second choices of those that turned out bad; the channels of
artists some of whose songs have none, fifty titles to a unit, whoever lacks most first; and the searches for the best known songs that
still have none. What was asked in the last 25 days is not asked again, so the next run goes on where this one stopped. YouTube's rules let
nobody keep its answers for more than 30 days without asking again."""

import collections, concurrent.futures as cf, gzip, json, os, re, sys, threading, time, urllib.error, urllib.parse, urllib.request
from common import *

DAY, KEEP = int(time.time() // 86400), 25
HERE_ = os.path.join(REPO, 'said.tsv.gz')  # on GitHub
AT = HERE_ if 'ask' in sys.argv else os.path.join(CACHE, 'said.tsv.gz')

# v: a video. id, day, state (ok, gone, closed: only on YouTube itself, age), seconds, where ("-CA,US" not there, "+DE" only there), channel, its name, title
# c: a channel that was read. id, day, the artist it was read for, titles seen, songs found
# n: a video for a song that has none. song, video, how (u: from the channel, s: from a search), title, name of the channel
# s: a song that was searched for. id, day
V, C, N, S = {}, {}, collections.defaultdict(dict), {}
if os.path.exists(AT):
    for l in gzip.open(AT, 'rt', encoding='utf-8'):
        k, *r = l.rstrip('\n').split('\t')
        if k == 'v':
            V[r[0]] = r[1:]
        elif k == 'c':
            C[r[0]] = r[1:]
        elif k == 'n':
            N[r[0]][r[1]] = r[2:]
        elif k == 's':
            S[r[0]] = r[1:]


def save():
    flat = lambda r: '\t'.join(re.sub(r'[\t\r\n]+', ' ', str(x)) for x in r) + '\n'
    with gzip.open(AT + '.new', 'wt', encoding='utf-8') as g:
        g.writelines(flat(('v', i, *r)) for i, r in V.items())
        g.writelines(flat(('c', i, *r)) for i, r in C.items())
        g.writelines(flat(('n', k, v, *r)) for k, L in N.items() for v, r in L.items())
        g.writelines(flat(('s', i, *r)) for i, r in S.items())
    os.replace(AT + '.new', AT)


songs = {r['id']: r for r in rows('data/songs/*.json')}
arts = {r['id']: r for r in rows('data/artists/*.json')}
media = {r['song']: r for r in rows('data/media/*.json')}
pop = lambda k: media[k].get('pop', 0)
names = lambda a: {key(x) for x in (arts[a]['name'], arts[a].get('alias'), *(arts[a].get('also') or ())) if x} - {''}
young = lambda r: r is not None and DAY - int(r[0]) <= KEEP
topic = lambda name: name[:-8] if name.endswith(' - Topic') else ''


class Full(Exception):
    """The day's allowance is used up."""


LEFT, LOCK = [int(next((x for x in sys.argv[2:] if x.isdigit()), 9800))], threading.Lock()


def youtube(what, cost=1, **q):
    if cost:
        with LOCK:
            if LEFT[0] < cost:
                raise Full
            LEFT[0] -= cost
    u = f'https://www.googleapis.com/youtube/v3/{what}?' + urllib.parse.urlencode(q)
    r = urllib.request.Request(u, headers={'X-Goog-Api-Key': os.environ['YOUTUBE_KEY'], 'Accept': 'application/json'})
    for go in range(5):
        try:
            return json.load(urllib.request.urlopen(r, timeout=40))
        except urllib.error.HTTPError as e:
            said = e.read().decode('utf-8', 'replace')
            why = ' '.join(re.findall(r'"reason": *"(\w+)"', said))
            if re.search(r'quotaExceeded|dailyLimit', why):
                raise Full from None
            if e.code == 404:
                return None
            if e.code < 500 and not re.search(r'rateLimit|RATE_LIMIT', why):
                raise SystemExit(f'YouTube answers {e.code}: {why or said[:300]}') from None
        except (OSError, ValueError):
            pass
        time.sleep(1.5 * 2**go)
    return {}


def together(what, jobs):
    """Eight at a time. Returns whether all were done before the allowance ended."""
    done, full = 0, False
    with cf.ThreadPoolExecutor(8) as ex:
        T = [ex.submit(what, j) for j in jobs]
        for t in T:
            try:
                t.result()
                done += 1
            except Full:
                full = True
            if done % 1000 == 999:
                print(done, 'of', len(T), flush=True)
    return not full


def videos(L):
    """Fifty videos in one question."""
    j = youtube(
        'videos',
        part='snippet,status,contentDetails',
        id=','.join(L),
        fields='items(id,snippet(title,channelId,channelTitle),status(embeddable,privacyStatus,uploadStatus),'
        'contentDetails(duration,regionRestriction,contentRating/ytRating))',
    )
    if not j:
        return
    here = {i['id']: i for i in j.get('items', ())}
    for v in L:
        i = here.get(v)
        s, d, w = (i or {}).get('status', {}), (i or {}).get('contentDetails', {}), ''
        if not i or s.get('privacyStatus') == 'private' or s.get('uploadStatus') not in ('processed', 'uploaded'):
            V[v] = [DAY, 'gone']
            continue
        n = [
            int(x or 0)
            for x in re.fullmatch(r'P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?', d.get('duration') or 'P').groups()
        ]
        far = d.get('regionRestriction') or {}
        w = (
            '-' + ','.join(far['blocked'])
            if far.get('blocked')
            else '+' + ','.join(far['allowed'])
            if 'allowed' in far
            else ''
        )
        state = 'closed' if not s.get('embeddable') else 'age' if d.get('contentRating', {}).get('ytRating') else 'ok'
        t = i['snippet']
        V[v] = [
            DAY,
            state,
            n[0] * 86400 + n[1] * 3600 + n[2] * 60 + n[3],
            w,
            t['channelId'],
            t['channelTitle'],
            t['title'],
        ]


def fifty(L):
    L = [v for v in dict.fromkeys(L) if not young(V.get(v))]
    return [L[i : i + 50] for i in range(0, len(L), 50)]


def lacking():
    """{artist: {title key: song}} of the songs without a video that plays."""
    out = collections.defaultdict(dict)
    for k, s in songs.items():
        m = media.get(k)
        if (
            not m
            or s.get('work')
            or any(not judge(k, v) for v in (m.get('yt'), *(m.get('y2') or ()), *N.get(k, ())) if v)
        ):
            continue
        for c in s['credits'][:2]:
            if c['artist'] in arts:
                for q in keys(s['title']):
                    out[c['artist']].setdefault(q, k)
    return out


def channels(need):
    """The channels of artists who lack songs: YouTube's own page for an artist's records first ("Toto - Topic"), then a channel with the
    artist's name. They are the ones that the videos we know of came from."""
    of = collections.defaultdict(collections.Counter)
    for k, s in songs.items():
        m = media.get(k)
        for v in (m.get('yt'), *(m.get('y2') or ())) if m else ():
            r = V.get(v)
            if r and len(r) > 5:
                for c in s['credits'][:2]:
                    if c['artist'] in need:
                        of[c['artist']][r[4], r[5]] += 1
    out = []
    for a, n in of.items():
        A = names(a)
        own = [(c, 't') for (c, t), _ in n.most_common() if topic(t) and key(topic(t)) in A]
        own += [
            (c, 'o')
            for (c, t), _ in n.most_common()
            if key(re.sub(r'(?i)vevo$| official$| oficial$', '', t)) in A
            or key(t).replace(' ', '') in {x.replace(' ', '') for x in A}
        ]
        worth = sum(max(0, pop(k) - 12) for k in set(need[a].values()))
        out += [
            (worth / (1 + 2 * i), a, c, how)
            for i, (c, how) in enumerate(dict(own).items())
            if i < 2 and not young(C.get(c))
        ]
    return sorted(out, reverse=True)


def pages(playlist, most):
    at = ''
    for _ in range(most):
        j = youtube(
            'playlistItems',
            part='snippet',
            playlistId=playlist,
            maxResults=50,
            fields='nextPageToken,items/snippet(title,resourceId/videoId,videoOwnerChannelTitle)',
            **({'pageToken': at} if at else {}),
        )
        if j is None:
            return
        yield [
            (
                i['snippet']['resourceId']['videoId'],
                i['snippet']['title'],
                i['snippet'].get('videoOwnerChannelTitle', ''),
            )
            for i in j.get('items', ())
        ]
        at = j.get('nextPageToken')
        if not at:
            return


def reader(need):
    from video_titles import said

    def read(x):
        _, a, c, how = x
        want, seen, found, any_ = need[a], 0, 0, False
        for L in pages('UU' + c[2:], 12 if how == 't' else 8):
            any_ = True
            for v, t, owner in L:
                seen += 1
                if how == 't':
                    K = [] if other_take(t) else keys(t)
                else:
                    r = said(t, None, names(a), want.keys())
                    K = [r[1]] if r and r[0] in ('t', 'n') else []
                for q in K:
                    k = want.get(q)
                    if k and len(N[k]) < 6 and v not in N[k]:
                        N[k][v] = ['u' + how, t, owner]
                        found += 1
            if found >= len(set(want.values())) * 1.5:
                break
        C[c] = [DAY, a, seen if any_ else -1, found]

    return read


def search(k):
    from video_titles import said

    s = songs[k]
    who = [arts[c['artist']]['name'] for c in s['credits'][:2] if c['artist'] in arts]
    j = youtube(
        'search',
        0,
        part='snippet',
        type='video',
        videoEmbeddable='true',
        videoCategoryId='10',
        maxResults=15,
        q=f'{who[0]} {plain_title(s["title"])}',
        fields='items(id/videoId,snippet(title,channelTitle))',
    )
    import html

    A = set().union(*(names(c['artist']) for c in s['credits'][:3] if c['artist'] in arts))
    K = set(keys(s['title']))
    for i in (j or {}).get('items', ()):
        v, t, ch = i['id']['videoId'], html.unescape(i['snippet']['title']), html.unescape(i['snippet']['channelTitle'])
        if topic(ch):
            fits = key(topic(ch)) in A and not other_take(t) and K & set(keys(t))
        else:
            r = said(t, None, A, K)
            fits = r and r[1] in K and (r[0] == 't' or r[0] == 'n' and key(ch) in A)
        if fits:
            N[k].setdefault(v, ['s', t, ch])
    S[k] = [DAY]


def ask():
    if not os.environ.get('YOUTUBE_KEY'):
        raise SystemExit('The secret YOUTUBE_KEY is not set.')
    best = sorted((k for k in media if k in songs), key=lambda k: -pop(k))
    n0 = LEFT[0]
    tell = lambda what: print(f'{n0 - LEFT[0]:>6} units  {what}', flush=True)
    try:
        ok = together(videos, fifty(media[k]['yt'] for k in best if media[k].get('yt')))
        tell(f'the videos shown: {collections.Counter(r[1] for r in V.values())}')
        if ok:
            bad = [k for k in best if media[k].get('yt') and judge(k, media[k]['yt'])]
            ok = together(videos, fifty(v for k in bad for v in media[k].get('y2') or ()))
            tell(f'second choices of {len(bad)} songs')
        if ok:
            need = lacking()
            L = channels(need)
            tell(f'{len({k for w in need.values() for k in w.values()})} songs have none; {len(L)} channels to read')
            keep = 260  # units for looking at what is found
            LEFT[0] -= keep
            try:
                together(reader(need), L)
            finally:
                LEFT[0] += keep
            R = [r for r in C.values() if int(r[0]) == DAY]
            tell(
                f'{len(R)} channels read, {sum(int(r[2]) < 0 for r in R)} of them closed, {sum(max(0, int(r[2])) for r in R)} titles; {len(N)} songs found so far'
            )
        need = {k for w in lacking().values() for k in w.values()}
        try:
            for k in [k for k in best if k in need and not N.get(k) and DAY - int(S.get(k, [0])[0]) > 60][:98]:
                search(k)
        except Full:
            pass
        tell(f'searched for {sum(int(r[0]) == DAY for r in S.values())} songs')
        together(videos, fifty(v for k in best for v in N.get(k, ())))
        tell(f'{sum(any(not judge(k, v) for v in L) for k, L in N.items())} songs have a new video that plays')
    finally:
        save()


# ---- what the answers mean for the library ----
def judge(k, v, how=''):
    """Why this video should not stand for this song, or ''."""
    from rapidfuzz import fuzz

    r = V.get(v)
    if not r:
        return 'not asked'
    if r[1] != 'ok':
        return r[1]
    s, sec, where, name, title = songs[k], int(r[2]), r[3], r[5], r[6]
    A = [arts[c['artist']] for c in s['credits'] if c['artist'] in arts]
    N_ = [norm(x) for a in A for x in (a['name'], a.get('alias'), *(a.get('also') or ())) if x]
    t = norm(core(s['title']))
    if (
        where[:1] == '-'
        and {'CA', 'US', 'GB'} & set(where[1:].split(','))
        or where[:1] == '+'
        and not {'CA', 'US', 'GB'} <= set(where[1:].split(','))
    ):
        return 'not everywhere'
    if sec > 1200 and not s.get('work') and media[k].get('b') != 'classical' and t not in norm(title):
        return 'an album'
    if sec < 35:
        return 'a piece'
    of = topic(name)
    if of and of != 'Release':
        who = norm(of)
        if not any(n in who or who in n or fuzz.token_sort_ratio(n, who) >= 78 for n in N_):
            return 'somebody else'
    hay = f' {norm(title + " " + name)} '
    if not (t and t in hay or any(len(n) > 2 and n in hay for n in N_)):
        return 'another song'
    return ''


def main():
    n, ex = collections.Counter(), collections.defaultdict(list)
    for k, m in media.items():
        if k not in songs:
            continue
        old, two = m.get('yt'), m.get('y2') or []
        why = judge(k, old) if old else 'none'
        if why in ('', 'not asked'):
            m['y2'] = [v for v in two if judge(k, v) in ('', 'not asked')]
        else:
            new = [v for v in (*two, *sorted(N.get(k, ()), key=lambda v: N[k][v][0] != 'ut')) if not judge(k, v)]
            if not new and why == 'not everywhere':
                n['not everywhere, and no other'] += 1
                continue
            n[why if old else 'had none'] += 1
            if new:
                n['with another' if old else 'have one now'] += 1
                m['yt'] = new[0]
            elif old:
                del m['yt']
            m['y2'] = [v for v in new[1:3]]
            r = V.get(old) if old else None
            q = V.get(new[0]) if new else None
            ex[why].append(
                (
                    pop(k),
                    songs[k]['title'],
                    arts[songs[k]['credits'][0]['artist']]['name'],
                    (r or [''] * 7)[5:7],
                    '->',
                    (q or [''] * 7)[5:7],
                )
            )
        if not m['y2']:
            del m['y2']
    print(dict(n))
    import random

    random.seed(3)
    for why, L in ex.items():
        L.sort(key=lambda x: -x[0])
        print('##', why, len(L))
        for x in L[:12] + random.sample(L[12:], min(12, len(L[12:]))):
            print('   ', *x)
    if 'write' in sys.argv:
        by = collections.defaultdict(list)
        for m in media.values():
            by[m['song'][2]].append(m)
        for b, L in by.items():
            dump(f'{REPO}/data/media/{b}.json', sorted(L, key=lambda m: m['song']))
        # step 25 keeps what YouTube has confirmed and leaves out what it refused
        with open(os.path.join(CACHE, 'yt_ok.jsonl'), 'a', encoding='utf-8') as g:
            for v, r in V.items():
                j = (
                    {'v': v, 's': 200, 't': r[6], 'a': r[5]}
                    if r[1] == 'ok'
                    else {'v': v, 's': {'gone': 404, 'closed': 401}.get(r[1], 403)}
                )
                g.write(json.dumps(j, ensure_ascii=False) + '\n')


if __name__ == '__main__':
    ask() if 'ask' in sys.argv else main()
