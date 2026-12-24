"""ListenBrainz (CC0): the file of all listens people have shared. Many name the video at YouTube, or the number at Spotify, beside
artist, title, record and length, which is how those services themselves file the song. Who listened, and when, is neither read nor kept.
Run after step 20, before step 25. The file is 115 GB (December 2026) and is read as it arrives, in two hours and a half:

    cc -O3 -mavx2 -D_GNU_SOURCE -o listens listens.c
    python3 38_listens.py want         our songs, as the reader compares them, to lb_want.bin and lb_fold.bin
    python3 38_listens.py fetch 2852-20261215-000003 | zstd -dc --long=31 \\
        | ./listens $TM_CACHE/lb_fold.bin $TM_CACHE/lb_want.bin $TM_CACHE/lb_spotify.tsv > $TM_CACHE/lb_videos.tsv
    python3 38_listens.py match        the videos of our songs, to lb_yt.tsv: song, video, seconds, how it was read, how often it was
                                       played; and their numbers at Spotify, to lb_sp.tsv: song, number, how often"""

import array, collections, re, sys, unicodedata
from common import *

if sys.argv[1] == 'fetch':
    d = f'listenbrainz-dump-{sys.argv[2]}-full/listenbrainz-listens-dump-{sys.argv[2]}-full.tar.zst'
    in_parts('https://data.metabrainz.org/pub/musicbrainz/listenbrainz/fullexport/' + d, 3)
    sys.exit()

arts = {r['id']: r for r in rows('data/artists/*.json')}
names = collections.defaultdict(set)
for a, r in arts.items():
    for x in halves(r['name']) + [r.get('alias') or '']:
        if norm(x):
            names[norm(x)].add(a)
have = collections.defaultdict(list)  # (artist, title key) -> our songs
alone = set()  # and those of them that one artist sings alone
for s in rows('data/songs/*.json'):
    if len(s['credits']) == 1:
        alone.add(s['id'])
    for c in s['credits'][:4]:
        for k in keys(s['title']):
            have[(c['artist'], k)].append(s['id'])
if sys.argv[1] == 'want':
    # what each letter is compared as: without its accent, small, and Chinese ones in one form; anything else is left out
    han = json.load(open(os.path.join(REPO, 'data/han.json'), encoding='utf-8'))['pairs']
    han = {ord(a): b for a, b in zip(han[::2], han[1::2])}
    odd = {'&': 'and', 'ß': 'ss', 'ø': 'o', 'æ': 'ae', 'œ': 'oe', 'ł': 'l', 'đ': 'd', 'ı': 'i'}
    F = {}
    for c in range(65536):
        if 0xD800 <= c < 0xE000:
            continue
        x = chr(c).lower() if len(chr(c).lower()) == 1 else chr(c)
        x = odd.get(x) or ''.join(q for q in unicodedata.normalize('NFKD', x).lower() if q.isalnum()).translate(han)
        F[c] = [ord(q) for q in x if ord(q) < 65536][:3]
    with open(os.path.join(CACHE, 'lb_fold.bin'), 'wb') as g:
        array.array('H', [q for c in range(65536) for q in (F.get(c, []) + [0, 0, 0])[:3]]).tofile(g)
    ALL = (1 << 64) - 1

    def letters(s):
        h, n = 1469598103934665603, 0
        for c in s:
            for q in F.get(ord(c), ()):
                h = ((h ^ q) * 0x100000001B3) & ALL
                n = 1
        return h if n else 0

    def pair(a, t):
        h = (((a * 0x9E3779B97F4A7C15) & ALL ^ t) * 0xFF51AFD7ED558CCD) & ALL
        return (h ^ h >> 32) or 1

    order, A, W = [], {}, array.array('Q')
    pop = {r['song']: r.get('pop', 0) for r in rows('data/media/*.json')}
    for a, r in arts.items():
        A[a] = {h for x in halves(r['name']) + [r.get('alias') or ''] if (h := letters(x))}
    S = sorted(
        rows('data/songs/*.json'), key=lambda s: -pop.get(s['id'], 0)
    )  # of two that look alike, the better known
    for i, s in enumerate(S):
        order.append(s['id'])
        T = {h for x in halves(s['title']) for y in (x, plain_title(x), core(x)) if (h := letters(y))}
        for c in s['credits'][:4]:
            for a in A.get(c['artist'], ()):
                for h in T:
                    W.extend((pair(a, h), i))
    L = array.array('Q', {h for H in A.values() for h in H})
    with open(os.path.join(CACHE, 'lb_want.bin'), 'wb') as g:
        array.array('Q', (len(L), len(W) // 2, len(S))).tofile(g)
        L.tofile(g)
        W.tofile(g)
    with open(os.path.join(CACHE, 'lb_want.txt'), 'w') as g:
        g.write('\n'.join(order) + '\n')
    print('artists', len(L), 'entries', len(W) // 2, 'songs', len(S))
    sys.exit()

AND = re.compile(
    r'\s*(?:,|&|;|\band\b|\by\b|\be\b|\bund\b|\bet\b|\bи\b|\bfeat\.?|\bft\.?|\bfeaturing\b|\bx\b|및|和|と)\s*', re.I
)
OTHER = re.compile(
    r'\b(?:live|en vivo|en directo|ao vivo|dal vivo|unplugged|karaoke|tribute|remix(?:es|ed)?|sessions?|demos|covers?|acoustic|piano versions?|'
    r'lullaby|orgel|music box|8-?bit|nightcore|sped up|slowed)\b|ライブ|カラオケ|オルゴール|现场|現場|演唱會|伴奏',
    re.I,
)


def plain(t):
    try:
        return json.loads(f'"{t}"')
    except ValueError:
        return ''


# The same artist by another name or with a word more: "Sir Victor Uwaifo", "Ramblers International Band". Only for songs that nobody has
# played under the very name, and only where the title is the same.
SMALL = set(
    'the a an and or his her their with feat featuring presents of de la le los las les el y e und et as orchestra band orkest orchester orquesta orchestre '
    'group trio quartet quintet sextet ensemble international chief dr sir mr mrs dj mc ft official topic music'.split()
)
NOT_HIM = set(
    'tribute karaoke cover covers originally style famous made players allstars hits playback instrumental lullaby kids'.split()
)
words = lambda x: frozenset(w for w in norm(x).split() if w not in SMALL and len(w) > 1)
called, holds, rare = collections.defaultdict(set), collections.defaultdict(set), collections.Counter()
for a, r in arts.items():
    for x in {r['name'], r.get('alias') or '', *(r.get('also') or ())}:
        if W := words(x):
            called[W].add(a)
            if x == r['name'] and len(W) > 1:
                for w in W:
                    holds[w].add((W, a))
                    rare[w] += 1


def near(a):
    W = words(a)
    if not W or W & NOT_HIM:
        return set()
    if L := called.get(W):
        return L if len(L) < 6 else set()
    if len(W) < 2:
        return set()
    # ours has every word of it, or it has every word of ours
    return {
        b
        for w in sorted(W, key=lambda w: rare[w])[: len(W)]
        if 0 < rare[w] < 400
        for V, b in holds[w]
        if V < W or W < V
    }


def who(a, memo={}):
    """The artists of ours a name may mean, and whether it is only nearly the name: the whole of it, or else each of those it lists."""
    if a not in memo:
        L = names.get(norm(a))
        L = [L] if L else [names[norm(x)] for x in AND.split(a) if norm(x) in names][:4]
        memo[a] = (L, False) if L else ([L] if (L := near(a)) else [], True)
    return memo[a]


got, times, n = {}, {}, collections.Counter()
for l in open(os.path.join(CACHE, 'lb_videos.tsv'), encoding='utf-8', errors='replace'):
    r = l.rstrip('\n').split('\t')
    if len(r) == 2 and r[0][0] == '=':
        if r[0][1:] in times:
            times[r[0][1:]] = int(r[1])
        continue
    if len(r) != 7:
        continue
    n['read'] += 1
    h, v, sec, where, a, t, rec = r
    W, almost = who(plain(a))
    if not W:
        continue
    n['by nearly an artist of ours' if almost else 'by an artist of ours'] += 1
    t = plain(t)
    k = key(t)
    S = next((L for A in W for b in A if (L := have.get((b, k)))), None)
    if not S:
        continue
    if len(W) == 1 and len(S) > 1 and any(s in alone for s in S):
        S = [s for s in S if s in alone]  # one name was played, so it is not the duet
    n['of nearly ours' if almost else 'of ours'] += 1
    how = 'O' if other_take(t) or OTHER.search(plain(rec)) or OTHER.search(t) and not OTHER.search(k) else where
    got[h] = (S, v, int(sec), how, almost)
    times[h] = 1
best, sure = {}, {s for S, *_, almost in got.values() if not almost for s in S}
for h, (S, v, sec, how, almost) in got.items():
    for s in S:
        if almost and s in sure:
            continue
        q = best.setdefault((s, v), [0, collections.Counter()])
        q[0] = q[0] or sec
        q[1][how] += times[h]
title, under = {s: k for (_, k), L in have.items() for s in L}, collections.defaultdict(list)
for (s, v), (_, C) in best.items():
    under[v].append((C.total(), C['m'], s))
for v, L in under.items():
    if len({title[s] for _, _, s in L}) < 2:
        continue
    # one video under several songs: a whole record, or somebody's player had not yet seen that the next song had begun
    L.sort(reverse=True)
    most, rest = L[0][0], max((c for c, _, s in L if title[s] != title[L[0][2]]), default=0)
    for c, m, s in L:
        twin = m and c > 1 and c * 25 >= most  # the same song under two titles
        if not (title[s] == title[L[0][2]] and most >= 4 * rest) and not twin:
            del best[s, v]
            n['under another song too'] += 1
with open(os.path.join(CACHE, 'lb_yt.tsv'), 'w', encoding='utf-8') as g:
    for (s, v), (sec, C) in best.items():
        c = C.total()
        how = 'O' if C['O'] * 2 > c else 'm' if C['m'] else 'y'  # what most plays call another take is one
        g.write(f'{s}\t{v}\t{sec}\t{how}\t{c}\n')
        n['videos' if how != 'O' else 'other takes'] += 1
print(dict(n))
order = open(os.path.join(CACHE, 'lb_want.txt')).read().split()
top = {}
for l in open(os.path.join(CACHE, 'lb_spotify.tsv'), encoding='utf-8'):
    i, sp, c = l.rstrip('\n').split('\t')
    s = order[int(i)]
    if int(c) > top.get(s, ('', 0))[1]:
        top[s] = (sp, int(c))
with open(os.path.join(CACHE, 'lb_sp.tsv'), 'w', encoding='utf-8') as g:
    for s, (sp, c) in top.items():
        g.write(f'{s}\t{sp}\t{c}\n')
print('songs with a number at Spotify', len(top))
