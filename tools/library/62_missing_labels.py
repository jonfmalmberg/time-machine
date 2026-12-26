"""Gives songs the genres that people and the genres' own stories say they are of, and that no tag had said. Run after steps 56 and 61, before 34.

    python3 62_missing_labels.py            says what it would do
    python3 62_missing_labels.py --write

1. People's lists (step 51), song by song: a third or half of all who have the song in a list of a genre have it in one of this genre.
2. The same for an artist: Whitney Houston under new jack swing, Dr. Dre under gangsta rap, Françoise Hardy under yé-yé. A label goes to all he
   recorded in the years of the songs that stand in such lists, when a quarter of his best known songs of those years stand there; one that has
   nothing to do with the rest of what he plays goes to those songs alone. Ariana Grande sang in a musical and is no musical singer.
3. A genre's story (data/stories.json) is written from the articles that stand below it, so it is a witness for the songs it names between
   quotation marks, when their singer is named beside them, is from a country where the genre is at home, and the song is not older than it.
4. Singers a story names in "who" of whom no song stood under the genre, read by eye (SINGERS), for a story also names neighbours and forebears.

A song has at most three genres. The one that most people say comes first."""

import collections, importlib, json, re, sys
from common import *
from styles import Styles

WRITE = '--write' in sys.argv
T = importlib.import_module('56_their_genre')
PARTS = ('hook', 'before', 'who', 'why', 'after')
# named by a story as something else, or to be told apart from it
NOT = {'jazz': {'Big Four'}}  # by title


# {genre: singers}: what a story says of them and no tag did
SINGERS = {
    'abstracthiphop': 'El-P',
    'acidjazz': 'Digable Planets',
    'afrohouse': 'Black Coffee|DJ Zinhle',
    'afroperuvianmusic': 'Eva Ayllón',
    'alte': 'Lady Donli',
    'arabelec': 'Mercan Dede',
    'australiancountrya': 'Tex Morton|Smoky Dawson',
    'axe': 'Ilê Aiyê',
    'bedroompop': 'boy pablo',
    'bongoflava': 'Juma Nature',
    'boogie': 'Kashif',
    'breakcore': 'DJ Scotch Egg',
    'cantautori': 'Umberto Bindi',
    'celticfolk': 'Jeannie Robertson',
    'champeta': 'Viviano Torres',
    'chicagoblues': 'Big Bill Broonzy',
    'choro': 'Ernesto Nazareth',
    'crunk': 'DJ Paul',
    'cuarteto': 'Cuarteto Leo',
    'entekhno': 'Manos Loizos',
    'frevo': 'Claudionor Germano',
    'gqom': 'Rudeboyz|DJ Tira',
    'griot': 'Kélétigui Diabaté',
    'habanera': 'Antonio María Romeu',
    'handsup': 'Cascada',
    'hinrg': 'Sylvester',
    'indonesianrock': 'Koes Plus',
    'intervencao': 'José Afonso|José Mário Branco',
    'jamband': 'Blues Traveler',
    'katajjaq': 'Tanya Tagaq',
    'kizomba': 'Eduardo Paim',
    'kompa': 'Webert Sicot',
    'liedermacher': 'Franz Josef Degenhardt',
    'makossa': 'Zangalewa',
    'muineira': 'Carlos Núñez',
    'neotrad': 'Randy Travis',
    'nhactre': 'Lam Trường',
    'ozgun': 'Ahmet Kaya',
    'puntaandpuntarock': 'Pen Cayetano|Aurelio Martinez|Paul Nabor',
    'reggaerock': 'Sublime',
    'reparto': 'Chocolate MC',
    'romanianfolk': 'Phoenix',
    'ruspostpunk': 'Ploho|Motorama',
    'safropop': 'Johnny Clegg|Juluka|Mango Groove',
    'sierreno': 'Eslabon Armado|Ivan Cornejo',
    'spiritualjazz': 'Lonnie Liston Smith',
    'tecnobrega': 'Banda Calypso',
    'tejano': 'Valerio Longoria',
    'tropipop': 'Carlos Vives',
    'ukfunky': 'Donae’o|Crazy Cousinz',
    'uzbekpop': 'Yalla',
    'yugoslavnewwave': 'Idoli',
}
DROP = {'Randy Travis': {'outlaw', 'poprock'}, 'Mango Groove': {'softrock', 'hiphop', 'emo'}}
# Names that people use for almost anything; and singers whom lists of a genre mean by the same name, or for one recording that others made of theirs
CATCH = {'rocknroll', 'dancerock', 'electropop'}
NOT_HIS = {
    'anison': 'Eve|YUNGBLUD',
    'dubstep': 'La Roux|Blue Foundation',
    'brostep': 'Blue Foundation',
    'groupsounds': 'Irma Thomas|Brenda Holloway',
    'dancerock': 'The Baseballs',
    'colombiansalsa': 'Cardi B',
    'brocountry': 'Bebe Rexha',
    'moombahton': 'Eva Simons',
    'reggaeton': 'Aventura|Romeo Santos|Prince Royce',
}
NOT_IN_ENGLISH = set(
    'varietefrancaise chanson quebecsong canzone cantautori schlager svvisa liedermacher kleinkunst levenslied balada nuevacancion nuevatrova rockesp'
    ' mpb sertanejo laiko entekhno modernlaiko israelirock hebrewsong russianrock popsa estrada yeye'.split()
)


def by_lists(songs, media, arts, G, ST):
    """1. and 2."""
    U, all_, _, V, of_song = T.lists_say()
    near = collections.defaultdict(set)
    for r in json.load(open(REPO + '/data/parentage.json', encoding='utf-8')):
        near[r['from']].add(r['to'])
        near[r['to']].add(r['from'])
    near = {g: {g} | near[g] | {y for x in near[g] for y in near[x]} for g in G}
    shown = {(r['song'], r['scope'][2:]) for r in rows('data/links/g/*.json') if r.get('song')}
    his, plays = collections.defaultdict(list), collections.defaultdict(collections.Counter)
    year = lambda k: (songs[k].get('released') or {}).get('year') or 0
    for k, s in songs.items():
        m = media.get(k)
        if m and s['credits'] and m.get('b') not in ('holiday', 'classical') and not s.get('work'):
            a = s['credits'][0]['artist']
            his[a].append(k)
            plays[a].update((m.get('g') or [])[:2])
    fits = lambda g, k, a: (
        T.alive(g, year(k), 8)
        and (g not in NOT_IN_ENGLISH or media[k].get('lang') != 'en')
        and T.home(ST, g, arts[a].get('country', ''))
        and arts[a]['name'] not in NOT_HIS.get(g, '').split('|')
    )
    give, n = collections.defaultdict(dict), collections.Counter()  # {song: {genre: how sure}}
    said = []
    for a, K in his.items():
        for k in K:
            N, H = of_song.get(k, 0), V.get(k, {})
            for g, u in sorted(H.items(), key=lambda x: -x[1])[:2]:
                p = u / N
                if (
                    (u >= 3 and p >= 0.5 or N >= 8 and p >= 0.35 or N >= 20 and p >= 0.25)
                    and (g not in CATCH or p >= 0.6)
                    and fits(g, k, a)
                ):
                    give[k][g] = p
        N, H = all_.get(a, 0), U.get(a, {})
        for r, (g, u) in enumerate(sorted(H.items(), key=lambda x: -x[1])[:3]):
            p = u / N
            if N < 4 or g in CATCH and p < 0.5:
                continue
            if not (
                u >= 4 and p >= 0.5 or u >= 5 and p >= 0.35 or u >= 8 and p >= 0.2 or u >= 15 and p >= 0.12 and not r
            ):
                continue
            K2 = [k for k in K if fits(g, k, a)]
            there = [k for k in K2 if g in V.get(k, {})]
            if not there or len(there) < min(3, 0.4 * len(K2)):
                continue
            Y = [year(k) for k in there if year(k)] or [0]
            K2 = [k for k in K2 if not year(k) or min(Y) - 2 <= year(k) <= max(Y) + 2 or Y == [0]]
            top = sorted(K2, key=lambda k: -(media[k].get('pop') or 0))[:20]
            # the fewer say it, the more of his songs have to stand there; else it goes to those that two people have there
            if sum(g in V.get(k, {}) for k in top) < max(0.25, 1 - 2.5 * p) * len(top):
                K2 = [k for k in there if V[k][g] >= 2]
            size = sum(1 for k in K)
            if p < 0.35 and not any(x in near[g] for x, c in plays[a].items() if x != g and c >= 0.2 * size):
                continue
            K2 = [k for k in K2 if g not in NOT_IN_ENGLISH or media[k].get('lang') != 'en']
            new = 0
            for k in K2:
                if g not in give[k]:
                    give[k][g] = p * 0.5
                    new += g not in (media[k].get('g') or ())
            if new:
                said.append(
                    (
                        max(media[k].get('pop') or 0 for k in K),
                        arts[a]['name'],
                        arts[a].get('country', ''),
                        g,
                        f'{u}/{N}',
                        f'{new} of {len(K)}',
                        ' '.join(x for x, _ in plays[a].most_common(3)),
                    )
                )
    for k, H in give.items():
        m, V_, N = media[k], V.get(k, {}), of_song.get(k, 0)
        a = songs[k]['credits'][0]['artist']
        old = list(m.get('g') or ()) if not m.get('g_by') else []
        # how many say it: of this song, and half as much of the artist
        weight = lambda g: max(
            H.get(g, 0), V_.get(g, 0) / N if N >= 4 else 0, 0.5 * U.get(a, {}).get(g, 0) / max(1, all_.get(a, 0))
        )
        G_ = old + [g for g in sorted(H, key=lambda g: -H[g]) if g not in old]
        first = max(G_, key=lambda g: (weight(g), -G_.index(g)))
        if G_[0] != first and weight(first) >= 2 * weight(G_[0]) + 0.1 and (k, G_[0]) not in shown:
            G_.remove(first)
            G_.insert(0, first)
            n['another comes first'] += bool(old)
        while len(G_) > 3:
            G_.remove(min((g for g in G_[1:] if (k, g) not in shown), key=weight))
        if G_ != m.get('g'):
            if '--all' in sys.argv and (m.get('pop') or 0) > 45 and hash(k) % 97 == 0:
                print(
                    '~',
                    songs[k]['title'][:40],
                    '–',
                    arts[a]['name'],
                    year(k),
                    ' '.join(old) or '(none)',
                    '→',
                    ' '.join(G_),
                    f'({N})',
                )
            n['labels'] += len(set(G_) - set(old))
            n['songs'] += 1
            m['g'] = G_
            m.pop('g_by', None)
    print("people's lists:", dict(n), len(said), 'times to all of an artist')
    if '--all' in sys.argv:
        for x in sorted(said, key=lambda x: -x[0]):
            print('+', *x)


def main():
    G = {g['id']: g for g in json.load(open(REPO + '/data/genres.json', encoding='utf-8'))}
    ST = Styles(REPO, rows('data/presence.json'))
    songs = {s['id']: s for s in rows('data/songs/*.json')}
    media = {m['song']: m for m in rows('data/media/*.json')}
    arts = {a['id']: a for a in rows('data/artists/*.json')}
    of, titles = collections.defaultdict(list), collections.defaultdict(list)
    for i, s in songs.items():
        if s['credits']:
            of[s['credits'][0]['artist']].append(i)
            for t in (s['title'], *(s.get('also') or [])):
                titles[key(re.sub(r'\s*[([].*$', '', t)) or key(t)].append(i)
    names = collections.defaultdict(list)
    for a, r in arts.items():
        for n in (r['name'], *(r.get('aliases') or [])):
            if len(key(n)) > 3:
                names[key(n)].append(a)
    has = lambda i: {
        *(media.get(i, {}).get('g') or ()),
        *([songs[i]['genre']] if isinstance(songs[i].get('genre'), str) else songs[i].get('genre') or ()),
    }
    year = lambda s: (s.get('released') or {}).get('year') or 0
    pop = lambda i: media.get(i, {}).get('pop') or 0

    def home(g, a):
        cc = arts[a].get('country')
        return g in ST.world or not cc or cc == G[g]['origin'].get('country') or cc in ST.P.get(g, {})

    by_lists(songs, media, arts, G, ST)
    c = 0
    for g, N in SINGERS.items():
        for name in N.split('|'):
            A = [a for a in names.get(key(name), ()) if arts[a]['name'] == name and home(g, a)]
            for i in of[max(A, key=lambda a: len(of[a]))] if A else ():
                m = media.get(i)
                if m and m.get('b') != 'holiday' and T.alive(g, year(songs[i]), 30) and g not in (m.get('g') or ())[:1]:
                    m['g'] = [g, *(x for x in m.get('g') or () if x != g and x not in DROP.get(name, ()))][:3]
                    m.pop('g_by', None)
                    c += 1
            if not A:
                print('  not here:', name, g)
    print('by eye:', c, 'songs')
    n, told, none = collections.Counter(), [], []
    for g, s in json.load(open(REPO + '/data/stories.json', encoding='utf-8')).items():
        text = ' '.join(str(s.get(x) or '') for x in PARTS)
        flat = ' ' + ' '.join(key(w) for w in re.split(r'[\s\-–]+', text)) + ' '
        for t in dict.fromkeys(re.findall(r'"([^"]{2,60})"', text)):
            k = key(re.sub(r'[,.!?]+$', '', t))
            best = [
                i
                for i in titles.get(k, ())
                if home(g, songs[i]['credits'][0]['artist'])
                and (not year(songs[i]) or year(songs[i]) >= G[g]['began'] - 3)
                and ' '
                + ' '.join(key(w) for w in re.split(r'[\s\-–]+', arts[songs[i]['credits'][0]['artist']]['name']))
                + ' '
                in flat
                and songs[i]['title'] not in NOT.get(g, ())
            ]
            n['titles'] += 1
            if not best:
                n['not here, or by somebody the story does not name'] += 1
                continue
            for i in best:
                m = media.get(i)
                if not m or g in has(i):
                    n['stand there'] += 1
                    continue
                n['go there'] += 1
                told.append(
                    (
                        g,
                        songs[i]['title'],
                        arts[songs[i]['credits'][0]['artist']]['name'],
                        year(songs[i]),
                        sorted(has(i)),
                    )
                )
                m['g'] = [g, *(m.get('g') or [])][:3]
                m.pop('g_by', None)
        who = s.get('who') or ''
        W = re.findall(
            r"(?:[A-ZÀ-ÖØ-ÞĀ-ŽΑ-ΩА-Я][\w'’.]*|\b(?:de|da|do|dos|el|al|la|of|the|and|van|von|y|e|&)\b)(?:[ -](?:[A-ZÀ-ÖØ-ÞĀ-ŽΑ-ΩА-Я][\w'’.]*|(?:de|da|do|dos|el|al|la|of|the|van|von|y|e|&)\b))*",
            who,
        )
        for w in dict.fromkeys(W):
            w = re.sub(r'^(?:and|the|of|The) ', '', w).strip(" '.")
            A = [a for a in names.get(key(w), ()) if home(g, a) and len(of[a]) > 2]
            if A:
                a = max(A, key=lambda a: max(map(pop, of[a])))
                c = sum(g in has(i) for i in of[a])
                n['singers'] += 1
                if not c:
                    H = collections.Counter(x for i in of[a] for x in has(i))
                    none.append(
                        (g, arts[a]['name'], arts[a].get('country'), len(of[a]), [x for x, _ in H.most_common(3)])
                    )
    for x in told:
        print('  song', *x)
    for x in none:
        print('  singer', *x)
    print(dict(n), len(none), 'singers without a song there')
    if WRITE:
        out = collections.defaultdict(list)
        for m in media.values():
            out[m['song'][2]].append(m)
        for b, M in out.items():
            dump(f'{REPO}/data/media/{b}.json', sorted(M, key=lambda m: m['song']))


if __name__ == '__main__':
    main()
