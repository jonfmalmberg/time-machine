"""In which language a song is sung, and whether anybody sings at all. Run after step 44.

    python3 46_words.py fetch      reads who wrote the words, from the MusicBrainz dump (five minutes): words.tsv
    python3 46_words.py            what would be written, and how often the guesses are right
    python3 46_words.py write      into data/media: `lang`, `wordless`

MusicBrainz knows the work behind a recording and the language of its words, or that it has none (CC0); `fetch` needs four more tables of the
dump than the other steps: l_recording_work, link_attribute, work and work_language. Where it does not know whether anybody sings, the
artist's other songs, the style, the title and what a machine heard (step 44) say it together. The machine alone was right in one case of
three."""

import collections, glob, math, os, random, re, sys
import numpy as np
from common import *

mode = sys.argv[1] if len(sys.argv) > 1 else ''
AT = os.path.join(CACHE, 'words.tsv')


def table(name, n):
    with open(DUMP + name, encoding='utf-8') as f:
        for l in f:
            yield l.rstrip('\n').split('\t', n)


if mode == 'fetch':
    arts = {r['id']: r.get('mb') for r in rows('data/artists/*.json')}
    have, own = collections.defaultdict(list), {}
    for s in rows('data/songs/*.json'):
        for c in s['credits'][:3]:
            if arts.get(c['artist']):
                for k in keys(s['title']):
                    have[arts[c['artist']], k].append(s['id'])
    for m in rows('data/media/*.json'):
        if m.get('mb'):
            own[m['mb']] = m['song']
    mine = {a for a, _ in have}
    ids = {int(r[0]): r[1] for r in table('artist', 2) if r[1] in mine}
    credit = collections.defaultdict(list)
    for r in table('artist_credit_name', 3):
        if int(r[2]) in ids:
            credit[r[0]].append(ids[int(r[2])])
    names = []  # songs, by number
    at = {}
    of = {}  # recording -> number of the song
    for r in table('recording', 6):
        s = own.get(r[1])
        if not s:
            if r[3] not in credit or re.search(
                r'\b(live|remix|demo|karaoke|instrumental|acoustic|rehearsal)\b', r[5], re.I
            ):
                continue
            for a in credit[r[3]]:
                L = next((L for k in keys(r[2]) if (L := have.get((a, k)))), None)
                if L and not other_take(r[2]):
                    s = L[0]
                    break
        if s:
            if s not in at:
                at[s] = len(names)
                names.append(s)
            of[int(r[0])] = at[s]
    del have, credit, ids, own
    print(len(of), 'recordings of', len(names), 'songs')
    mute = {r[0] for r in table('link_attribute', 2) if r[1] in ('580', '1261')}  # played without its words
    works, plain = collections.defaultdict(collections.Counter), collections.Counter()
    for r in table('l_recording_work', 4):
        s = of.get(int(r[2]))
        if s is None:
            continue
        if r[1] in mute:
            plain[s] += 1
        else:
            works[int(r[3])][s] += 1
    code = {r[0]: r[3] if r[3] != '\\N' else r[1] for r in table('language', 6)}
    lang = collections.defaultdict(collections.Counter)
    for r in table('work_language', 2):
        for s, n in works.get(int(r[0]), {}).items():
            lang[s][code[r[1]]] += n
    linked = collections.Counter()
    for w, c in works.items():
        for s, n in c.items():
            linked[s] += n
    with open(AT, 'w', encoding='utf-8') as g:
        for i, s in enumerate(names):
            if linked[i] or plain[i]:
                g.write(f'{s}\t{linked[i]}\t{plain[i]}\t{" ".join(f"{k}:{n}" for k, n in lang[i].most_common())}\n')
    print(len(lang), 'songs with a language')
    sys.exit()

# ---- what MusicBrainz knows: 1 nobody sings, 0 somebody does, and in which language ----
arts, songs, media = {}, {}, {}
for r in rows('data/artists/*.json'):
    arts[r['id']] = r['name']
for r in rows('data/songs/*.json'):
    songs[r['id']] = (r['title'], r['credits'][0]['artist'] if r['credits'] else '')
for r in rows('data/media/*.json'):
    media[r['song']] = r
true, lang = {}, {}
for l in open(AT, encoding='utf-8'):
    s, linked, plain, L = l.rstrip('\n').split('\t')
    if s not in songs:
        continue
    d = collections.Counter({k: int(n) for k, n in (x.split(':') for x in L.split())})
    d.pop('\\N', 0)
    none, sung = d.pop('zxx', 0), sum(d.values())
    if int(plain) > int(linked) or none >= 2 * max(sung, 0.5):
        true[s] = 1
    elif sung >= 2 * max(none, 0.5):
        true[s] = 0
        k, n = d.most_common(1)[0]
        if n >= 0.6 * sung and k not in ('mul', 'art', 'und', 'mis'):
            lang[s] = k

# ---- what the machine heard (step 44): how sure it was of a voice, in percent, the middle one of all recordings of a song ----
of, voice = {}, collections.defaultdict(list)
for l in open(os.path.join(CACHE, 'ab_songs.tsv')):
    g, s = l.split()
    of[g] = s
for f in glob.glob(os.path.join(CACHE, 'ab_moods*.tsv')):
    for l in open(f):
        p = l.rstrip('\n').split('\t')
        if len(p) == 4 and p[0] in of and len(q := p[3].split(' ')) == 9:
            voice[of[p[0]]].append(float(q[8]))
del of
voice = {s: float(np.median(L)) for s, L in voice.items() if s in songs}

# ---- the others are told by what is known of the artist's other songs, of the style, of the title, and by the machine ----
CUE = re.compile(
    r'\b(?:symphon\w*|concerto|sonat\w*|op\.|suite|pr[eé]lude|nocturne|[eé]tude|waltz(?:es)?|theme|instrumental|overture|quartet|quintet|trio'
    r'|fugue|rhapsody|march|rag|stomp|jam|dub|intro|interlude|pt\.|part|variations?|adagio|allegro|andante|bolero|tango|polka|reel|jig'
    r'|hornpipe|mazurka|polonaise|impromptu|bagatelle|m[ei]nuet|gavotte)\b',
    re.I,
)
odds = lambda p: np.log(p / (1 - p))
heard = lambda s: odds(np.clip(voice[s], 0.5, 99.5) / 100)
style = lambda s: (media.get(s, {}).get('g') or ['?'])[0]
word = lambda s: media.get(s, {}).get('b') or '?'
by, his, of_style, of_word = (collections.defaultdict(lambda: [0, 0]) for _ in range(4))
for s, t in true.items():
    for d, k in ((by, songs[s][1]), (of_style, style(s)), (of_word, word(s))):
        d[k][0] += t
        d[k][1] += 1
for s in voice:
    his[songs[s][1]][0] += heard(s)
    his[songs[s][1]][1] += 1
usual = sum(true.values()) / len(true)


def signs(s, known):
    """What tells whether anybody sings. A song that is known itself is left out of what is said of its artist."""
    a = songs[s][1]
    f = of_word.get(word(s)) or (0, 0)
    f = (f[0] + 10 * usual) / (f[1] + 10)
    g = of_style.get(style(s)) or (
        0,
        0,
    )  # leans to how the song is filed: of Moroccan hip hop only eleven songs are known
    g = (g[0] + 20 * f) / (g[1] + 20)
    n, m = by.get(a, (0, 0))
    if known:
        n, m = n - true[s], m - 1
    v = heard(s) if s in voice else 0
    w, k = his.get(a, (0, 0))
    if s in voice:
        w, k = w - v, k - 1
    return [
        1,
        v,
        s in voice,
        odds(np.clip(g, 0.002, 0.998)),
        odds(np.clip((n + 1.5 * g) / (m + 1.5), 0.002, 0.998)),
        w / (k + 1.5),
        math.log1p(max(m, 0)),
        bool(CUE.search(songs[s][0])),
        word(s) == 'classical',
    ]


K = sorted(true)
random.Random(1).shuffle(K)
X, y = np.array([signs(s, True) for s in K], float), np.array([true[s] for s in K], float)
mid, wide = X.mean(0), X.std(0) + 1e-9
mid[0], wide[0] = 0, 1
X = (X - mid) / wide


def learn(X, y):
    w = np.zeros(X.shape[1])
    for _ in range(30):
        p = 1 / (1 + np.exp(-X @ w))
        w += np.linalg.solve((X * (p * (1 - p))[:, None]).T @ X + np.eye(len(w)), X.T @ (y - p) - w)
    return w


SURE = 0.7
h = len(K) // 5
p = 1 / (1 + np.exp(-X[:h] @ learn(X[h:], y[h:])))
print(
    f'{len(true)} songs known, {sum(true.values())} of them without words. Tried on {h} of them: of those it calls wordless'
    f' {y[:h][p > SURE].mean():.0%} are, and it finds {(p > SURE)[y[:h] > 0].mean():.0%} of all'
)
w = learn(X, y)
rest = [s for s in songs if s not in true]
p = 1 / (1 + np.exp(-(np.array([signs(s, False) for s in rest], float) - mid) / wide @ w))
mute = {s for s, t in true.items() if t} | {s for s, x in zip(rest, p) if x > SURE}
print(
    len(mute),
    'songs without words;',
    len(lang),
    'songs with a language:',
    collections.Counter(lang.values()).most_common(24),
)
if mode != 'write':
    new = random.Random(2).sample([s for s, x in zip(rest, p) if x > SURE], 40)
    print('; '.join(f'{songs[s][0]} – {arts.get(songs[s][1])}' for s in new))
    sys.exit()
out = collections.defaultdict(list)
for s, m in media.items():
    m.pop('wordless', None)
    m.pop('lang', None)
    if s in mute:
        m['wordless'] = True
    elif s in lang:
        m['lang'] = lang[s]
    out[s[2]].append(m)
for b, L in out.items():
    dump(f'{REPO}/data/media/{b}.json', sorted(L, key=lambda m: m['song']))
