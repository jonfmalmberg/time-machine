"""In which language a song is sung, and whether anybody sings at all. Run after step 44.

    python3 46_words.py fetch      reads who wrote the words, from the MusicBrainz dump (five minutes): words.tsv
    python3 46_words.py            what would be written, and how often the guesses are right
    python3 46_words.py write      into data/media: `lang`, `wordless`

MusicBrainz knows the work behind a recording and the language of its words, or that it has none; `fetch` needs four more tables of the dump
than the other steps: l_recording_work, link_attribute, work and work_language.
"""

import array, collections, json, math, os, re, sys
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
