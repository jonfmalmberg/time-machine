"""The key a song is in, as a machine heard it in the recording (AcousticBrainz, CC0). Run after step 44, whose list of recordings it uses.

    python3 44_feel.py fetch lowlevel-features tonal | zstd -dc | ./moods $TM_CACHE/ab_want.bin csv > $TM_CACHE/ab_tonal.csv
    python3 47_key.py            how often it is right: where a title names the key, and where Wikidata does (CC0)
    python3 47_key.py write      into data/media: `key`, 0 to 11 for C major to B major, 12 to 23 for C minor to B minor

Each recording of a song that somebody measured has a vote. The machine names the key of a popular song in only half of all cases. But it
hears which notes there are: in three cases of four its answer has the same notes as the true key, or all but one of them. That is good
enough to lay songs side by side that go together, and not good enough to tell anybody what key a song is in. So this is used for the order
of a list and shown nowhere; what a page says of a key comes from Wikipedia (step 48)."""

import array, collections, csv, io, os, re, sys, urllib.parse, urllib.request
import numpy as np
from common import *

AGENT = {'User-Agent': 'WorldMusicTimeMachine/2.0 (https://github.com/jonfmalmberg/time-machine)'}
NOTES = {'C': 0, 'C#': 1, 'D': 2, 'D#': 3, 'E': 4, 'F': 5, 'F#': 6, 'G': 7, 'G#': 8, 'A': 9, 'A#': 10, 'B': 11}
NAMES = 'C Db D Eb E F F# G Ab A Bb B'.split()
name = lambda k: NAMES[k % 12] + ('m' if k > 11 else '')

# ---- the votes ----
at, ids = {}, []
of = {}
for l in open(os.path.join(CACHE, 'ab_songs.tsv')):
    g, s = l.split()
    if s not in at:
        at[s] = len(ids)
        ids.append(s)
    of[g] = at[s]
I, R, K, V = array.array('i'), array.array('i'), array.array('b'), array.array('f')
rec = {}
for l in open(os.path.join(CACHE, 'ab_tonal.csv')):
    p = l.rstrip('\n').split(',')
    if len(p) == 6 and p[2] in NOTES and p[0] in of:
        I.append(of[p[0]])
        R.append(rec.setdefault(p[0], len(rec)))
        K.append(NOTES[p[2]] + 12 * (p[3] == 'minor'))
        V.append(min(1, max(0.05, float(p[5] or 0))))
I, R, K, V = (np.frombuffer(x, t) for x, t in ((I, np.int32), (R, np.int32), (K, np.int8), (V, np.float32)))
print(len(I), 'measurements of', len(rec), 'recordings of', len(np.unique(I)), 'songs')
del of, rec
# all measurements of one recording count together as one, by how sure each of them was
each = np.zeros((R.max() + 1, 24), np.float32)
np.add.at(each, (R, K), V)
whose = np.zeros(len(each), np.int32)
whose[R] = I
sure = each.max(1)
each /= each.sum(1, keepdims=True)
votes = np.zeros((len(ids), 24), np.float32)
np.add.at(votes, whose, each * sure[:, None])
all_ = votes.sum(1)
best = votes.argmax(1)
share = np.where(all_ > 0, votes.max(1) / np.maximum(all_, 1e-9), 0)


# ---- where the key is known ----
songs = {r['id']: r for r in rows('data/songs/*.json')}
arts = {r['id']: r for r in rows('data/artists/*.json')}
media = {r['song']: r for r in rows('data/media/*.json')}
FLAT = {'flat': -1, 'sharp': 1, '♭': -1, '♯': 1, '-flat': -1, '-sharp': 1, 'b': -1, '#': 1}
SAYS = re.compile(r'\bin ([A-G])(?:[ -]?(flat|sharp)|([♭♯b#]))? (major|minor)\b', re.I)


def says(t):
    m = SAYS.search(t)
    if m:
        n = NOTES[m[1].upper()] + FLAT.get((m[2] or m[3] or '').lower(), 0)
        return n % 12 + 12 * (m[4].lower() == 'minor')


def written():
    """Songs whose key Wikidata names, found by title and singer."""
    f = os.path.join(CACHE, 'wd_keys.csv')
    if not os.path.exists(f):
        q = 'SELECT ?iLabel ?pLabel ?kLabel WHERE { ?i wdt:P826 ?k; wdt:P175 ?p. SERVICE wikibase:label { bd:serviceParam wikibase:language "en,mul". } }'
        a = urllib.request.Request(
            'https://query.wikidata.org/sparql?query=' + urllib.parse.quote(q),
            headers={**AGENT, 'Accept': 'text/csv'},
        )
        open(f, 'wb').write(urllib.request.urlopen(a, timeout=90).read())
    have = collections.defaultdict(list)
    for k, s in songs.items():
        have[key(s['title'])].append(k)
    out = {}
    for r in csv.DictReader(io.StringIO(open(f, encoding='utf-8').read())):
        k = says('in ' + r['kLabel'])
        if k is None:
            continue
        for x in have.get(key(r['iLabel']), ()):
            if any(
                norm(arts[c['artist']]['name']) == norm(r['pLabel']) for c in songs[x]['credits'] if c['artist'] in arts
            ):
                out[x] = k
    return out


def report(what, true, least=0):
    n, steps, t = collections.Counter(), collections.Counter(), 0
    fifth = lambda k: (k if k < 12 else k + 3) * 7 % 12
    for s, k in true.items():
        i = at.get(s)
        if i is None or not all_[i] or share[i] < least:
            continue
        t += 1
        b = int(best[i])
        d = abs(fifth(b) - fifth(k))
        steps[min(d, 12 - d)] += 1
        up, same = (b - k) % 12, (b > 11) == (k > 11)
        n[
            'right'
            if b == k
            else 'a semitone lower'
            if same and up == 11
            else 'a semitone higher'
            if same and up == 1
            else 'a fifth off'
            if same and up in (5, 7)
            else 'its relative'
            if (not same) and up == (3 if k > 11 else 9)
            else 'major for minor'
            if (not same) and not up
            else 'wrong'
        ] += 1
    print(f'{what}, {t} songs:', ', '.join(f'{k} {v / max(t, 1):.1%}' for k, v in n.most_common()))
    print(
        '      steps on the circle of fifths:', ', '.join(f'{k}: {v / max(t, 1):.0%}' for k, v in sorted(steps.items()))
    )


T = {k: q for k, s in songs.items() if (q := says(s['title'])) is not None}
W_ = written()
for least in (0, 0.5, 0.7, 0.9):
    print('at least', least, 'of the votes:', int((share[all_ > 0] >= least).sum()), 'songs')
    report('  the title says it', T, least)
    report('  Wikidata says it', W_, least)
if sys.argv[1:] == ['write']:
    LEAST = 0.7  # the surer ones
    n = 0
    for k, m in media.items():
        m.pop('key', None)
        i = at.get(k)
        if i is not None and all_[i] and share[i] >= LEAST:
            m['key'] = int(best[i])
            n += 1
    out = collections.defaultdict(list)
    for k, m in media.items():
        out[k[2]].append(m)
    for b, L in out.items():
        dump(f'{REPO}/data/media/{b}.json', sorted(L, key=lambda m: m['song']))
    print(n, 'songs have a key')
