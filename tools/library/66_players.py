"""What somebody is known for playing: Coltrane the saxophone, Yo-Yo Ma the cello. Run after songs were added.

    python3 66_players.py ask        asks Wikidata for the occupations and instruments of our artists, by their number at MusicBrainz (15 minutes)
    python3 66_players.py            says who would play what
    python3 66_players.py --write    writes `plays` beside the artist

A singer with a guitar does not count, since a guitar is not what anybody asks for when they ask for him. So it takes somebody whose trade is the
instrument (Wikidata: "saxophonist"; MusicBrainz' listeners: the tag) and who is no singer, or of whose songs most were heard to be without a voice.
Answers are kept in wd_players.jsonl and wd_trades.json."""

import collections, json, re, sys, time, urllib.error, urllib.parse, urllib.request
from common import *

AT, NAMES = os.path.join(CACHE, 'wd_players.jsonl'), os.path.join(CACHE, 'wd_trades.json')
# What people ask for, and the words for whoever plays it. The first that fits counts, in this order.
TRADES = {
    'bass': r'bassist|bass guitarist|double bassist|contrabassist',  # these three are nobody's request, and keep Ron Carter from the cello
    'drums': r'drummer|percussionist',
    'vibraphone': r'vibraphonist',
    'saxophone': r'saxophonist|saxophoniste',
    'trumpet': r'trumpeter|trumpettiste|cornetist|flugelhornist',
    'trombone': r'trombonist',
    'clarinet': r'clarinett?ist',
    'flute': r'flautist|flutist',
    'harmonica': r'harmonicist|harmonica player|harpist \(harmonica\)|harmonica blues',
    'accordion': r'accordionist|bandone[oó]n(?:ist| player)?|bandoneonist|bayanist',
    'violin': r'violinist|fiddler|fiddle player|violist',
    'cello': r'cellist',
    'harp': r'harpist',
    'organ': r'organist',
    'sitar': r'sitar(?:ist| player)',
    'oud': r'oud(?:ist| player)|ud player',
    'kora': r'kora player',
    'banjo': r'banjoist|banjo player',
    'ukulele': r'ukulele player|ukulelist',
    'pipes': r'bagpiper|piper',
    'piano': r'pianist|pianiste|keyboardist',
    'guitar': r'guitarist|guitariste|flamenco guitarist|classical guitarist',
}
SINGS = re.compile(r'\b(?:singer|vocalist|rapper|crooner|chansonnier|cantautor|cantaor|master of ceremonies)\b')
VOICE = re.compile(r'\b(?:opera singer|singer|soprano|tenor|baritone|mezzo|contralto|countertenor|castrato|vocalist)\b')
STAGE = {
    'classical',
    'romantic',
    'baroque',
    'modernism',
    'renaiss',
    'medpoly',
    'impression',
    'opera',
    'classicalcrossover',
    'minimal',
}
# Where a pianist or a guitarist is no accompanist and no producer
QUIET = set(
    'classical baroque romantic impression modernism minimal postminimal newage flamenco rumbaflam ragtime stride boogiewoogie jazz swing bebop modjazz'
    ' contempjazz fusion smoothjazz freejazz gypsyjazz hindustani choro bossa afrocubanjazz spiritualjazz ethiojazz easylistening classicalcrossover'
    ' musette tango celticfolk celticdance bluegrass tanchaz klezmer hungarianfolk'.split()
)
# Whose music is written for films and games, or made with machines, whatever they once learned
OTHER = set(
    'filmscore vgm soundtrack synthwave berlinschool idm techno house ambient electro bigbeat downtempo industrial drone comedy musical'.split()
)
# Known for it though they also sang or nobody wrote it down, and known for something else than what is written down. By hand.
SURE = {
    'trumpet': 'Louis Armstrong|Chet Baker|Hugh Masekela|Harry James|Bix Beiderbecke|Erik Truffaz|Ibrahim Maalouf|Herb Alpert & the Tijuana Brass|Bunny Berigan|Al Hirt',
    'trombone': 'Tommy Dorsey|Kid Ory|Curtis Fuller|Kai Winding',
    'clarinet': 'Benny Goodman|Artie Shaw|Woody Herman|Pete Fountain|Jimmy Dorsey|Giora Feidman|Naftule Brandwein|Mustafa Kandıralı',
    'saxophone': 'Kenny G|Candy Dulfer|Manu Dibango|Louis Jordan|King Curtis|Earl Bostic|Junior Walker & the All Stars|Kamasi Washington|Boots Randolph|Sil Austin',
    'harmonica': 'Toots Thielemans|Little Walter|Sonny Boy Williamson|Sonny Boy Williamson II|Larry Adler|Charlie Musselwhite|Junior Wells|Paul Butterfield',
    'accordion': 'Flaco Jiménez|Celso Piña|Alfredo Gutiérrez|Aniceto Molina|Clifton Chenier|Kepa Junkera|Dominguinhos|Luiz Gonzaga|Aníbal Troilo|Colacho Mendoza|Emilianito Zuleta',
    'guitar': 'Paco de Lucía|Andrés Segovia|Vicente Amigo|Paco Peña|Baden Powell|Chet Atkins|Tomatito|Django Reinhardt|Rodrigo y Gabriela|Joe Satriani|Buckethead|Steve Vai|Ali Farka Touré|Julian Bream|Narciso Yepes|Pepe Romero|Miloš Karadaglić|Christopher Parkening|Xuefei Yang|Manuel Barrueco|Sharon Isbin|David Russell|Alirio Díaz',
    'banjo': 'Béla Fleck|Earl Scruggs|Flatt & Scruggs',
    'sitar': 'Ravi Shankar|Anoushka Shankar|Vilayat Khan',
    'oud': 'Anouar Brahem|Munir Bashir|Le Trio Joubran|Rabih Abou-Khalil|Naseer Shamma|Farid El Atrache|Hamza El Din',
    'kora': 'Toumani Diabaté|Ballaké Sissoko|Sona Jobarteh|Seckou Keita|Mory Kanté',
    'organ': 'Jimmy Smith|Jimmy McGriff|Shirley Scott|Dr. Lonnie Smith|Brother Jack McDuff|Richard “Groove” Holmes|Booker T. & the M.G.’s',
    'piano': 'Duke Ellington|Count Basie|Bill Evans Trio|Keith Jarrett|Scott Joplin|Fats Waller|Ryuichi Sakamoto|坂本龍一|Yann Tiersen|Ludovico Einaudi|Erroll Garner|Dave Brubeck|The Dave Brubeck Quartet|Ahmad Jamal|Richard Clayderman|Oscar Peterson|The Oscar Peterson Trio|Vladimir Horowitz|Arthur Rubinstein|Glenn Gould|Martha Argerich|Vladimir Ashkenazy|Maurizio Pollini|Krystian Zimerman|Murray Perahia|Mitsuko Uchida|Evgeny Kissin|Святослав Рихтер|Wilhelm Kempff|Claudio Arrau|Sir András Schiff|Radu Lupu|Dinu Lipatti|Alfred Cortot|Daniel Barenboim|Emil Gilels|Lang Lang|Yuja Wang|Hélène Grimaud',
    'flute': 'Gheorghe Zamfir|Herbie Mann|Leo Rojas',
    'violin': 'Stéphane Grappelli|Lindsey Stirling|Vanessa‐Mae|L. Shankar|Paganini|Itzhak Perlman|Anne-Sophie Mutter|Yehudi Menuhin|Nigel Kennedy|Maxim Vengerov|Gidon Kremer|Fritz Kreisler|Renaud Capuçon|Daniel Hope|Isaac Stern|Давид Фёдорович Ойстрах|Vanessa-Mae|Pinchas Zukerman',
    'cello': 'Mischa Maisky|Мстислав Ростропович|Pau Casals|Julian Lloyd Webber|Sheku Kanneh-Mason|Gautier Capuçon|Pierre Fournier',
    'pipes': 'Carlos Núñez|Red Hot Chilli Pipers|The Royal Scots Dragoon Guards',
}
NOBODY = set(
    'Kavinsky|Florence Road|John Cage|John Tavener|Terry Riley|Raymond Lefèvre|Saint Preux|Steve Allen|Edo de Waart|Victor Silvester|Armando Trovajoli|Vangelis|Jean-Michel Jarre|Wednesday Addams|Callie Hernandez|Warren Ellis|Karl Jenkins|Quincy Jones|Francis Lai|Kishi Bashi|Vladimir Cosma'
    '|Emily Wells|Arthur Fiedler|Fred Frith|SUGIZO|Nic Jones|Natalia Szroeder|Piotr Rubik|Nikolaus Harnoncourt|Percy Heath|Powerwolf|Don Snow'
    '|Jean-Jacques Perrey|Giuseppe Sinopoli|Jon Lord|Fred Thomas|Edwin Birdsong|John Ireland|بليغ حمدى|Katharine Whalen|Otis Taylor|Wild Child|Jan Hammer'
    '|Percy Faith|Henri René|Paul Mauriat|Paul Weston|Galt MacDermot|Gil Evans|Walter Murphy and the Big Apple Band|Ray Lynch|David Arkenstone|澤野弘之'
    '|Max Richter|Philip Glass|Gus Levene|The Edge|Jonny Greenwood|Tom Misch|Aperture Science Psychoacoustics Laboratory|Glenn Miller|Les Brown|Willie Mitchell'
    '|Bill Justis|Billy May|Ray Anthony|Glenn Osser|Franck Pourcel|Rasputina|Orba Squara|Jessy Greene|Everton Nelson|Weldon Irvine|Marc Moulin'.split(
        '|'
    )
)


def wikidata(url, data=None):
    r = urllib.request.Request(
        url,
        data=data and urllib.parse.urlencode(data).encode(),
        headers={'User-Agent': 'WorldMusicTimeMachine/2.0 (https://github.com/jonfmalmberg/time-machine)'},
    )
    for _ in range(8):
        try:
            return json.load(urllib.request.urlopen(r, timeout=90))
        except urllib.error.HTTPError as e:  # it says how long to wait
            time.sleep(int(e.headers.get('Retry-After') or 30))
        except (OSError, ValueError):
            time.sleep(20)
    raise SystemExit('Wikidata does not answer')


def ask(who):
    have = {json.loads(l)[0] for l in open(AT, encoding='utf-8')} if os.path.exists(AT) else set()
    L = [m for m in who if m not in have]
    print(len(L), 'to ask about', flush=True)
    with open(AT, 'a', encoding='utf-8') as out:
        for i in range(0, len(L), 200):
            part = L[i : i + 200]
            q = (
                'SELECT ?m ?p ?o WHERE { VALUES ?m { %s } ?a wdt:P434 ?m . VALUES ?p { wdt:P106 wdt:P1303 } ?a ?p ?o . }'
                % ' '.join(f'"{m}"' for m in part)
            )
            said = {m: (set(), set()) for m in part}
            for b in wikidata('https://query.wikidata.org/sparql', {'query': q, 'format': 'json'})['results'][
                'bindings'
            ]:
                said[b['m']['value']][b['p']['value'].endswith('P1303')].add(b['o']['value'].rsplit('/', 1)[-1])
            for m, (o, n) in said.items():
                out.write(json.dumps([m, sorted(o), sorted(n)]) + '\n')
            out.flush()
            if i % 8000 == 0:
                print(i, time.strftime('%H:%M'), flush=True)
            time.sleep(0.6)
    names = json.load(open(NAMES, encoding='utf-8')) if os.path.exists(NAMES) else {}
    Q = sorted(
        {q for l in open(AT, encoding='utf-8') for X in json.loads(l)[1:] for q in X if q[0] == 'Q'} - set(names)
    )
    print(len(Q), 'trades and instruments to be named', flush=True)
    for i in range(0, len(Q), 50):
        j = wikidata(
            'https://www.wikidata.org/w/api.php?'
            + urllib.parse.urlencode(
                {
                    'action': 'wbgetentities',
                    'ids': '|'.join(Q[i : i + 50]),
                    'props': 'labels',
                    'languages': 'en',
                    'format': 'json',
                    'maxlag': 5,
                }
            )
        )
        for q, e in j.get('entities', {}).items():
            names[q] = e.get('labels', {}).get('en', {}).get('value', '')
        time.sleep(1.2)
    json.dump(names, open(NAMES, 'w', encoding='utf-8'), ensure_ascii=False)


def listeners(arts):
    """{artist: instruments in the words beside his name at MusicBrainz}"""
    by, who, tag, out = {a['mb']: i for i, a in arts.items() if a.get('mb')}, {}, {}, collections.defaultdict(set)
    for l in open(DUMP + 'artist', encoding='utf-8'):
        r = l.split('\t', 2)
        if r[1] in by:
            who[r[0]] = by[r[1]]
    for l in open(DUMP + 'tag', encoding='utf-8'):
        r = l.split('\t', 2)
        for t, rx in TRADES.items():
            if re.search(rf'\b(?:{rx})s?\b', r[1]) or r[1] == t:
                tag[r[0]] = t
    for l in open(DUMP + 'artist_tag', encoding='utf-8'):
        r = l.split('\t', 3)
        if r[0] in who and r[1] in tag and int(r[2]) > 0:
            out[who[r[0]]].add(tag[r[1]])
    return out


def women(arts):
    """Who is a woman, by MusicBrainz, so that somebody can ask for songs by women; and the bands of which two members or more are known, all of
    them women."""
    by = {a['mb']: i for i, a in arts.items() if a.get('mb')}
    she, band, sex = set(), {}, {}
    for l in open(DUMP + 'artist', encoding='utf-8'):
        r = l.split('\t', 13)
        if r[10] == '1' and r[12] != '\\N':
            sex[r[0]] = r[12] == '2'
        if r[1] in by:
            if r[10] == '1' and r[12] == '2':
                she.add(by[r[1]])
            elif r[10] != '1':
                band[r[0]] = by[r[1]]
    kind = {
        r[0]
        for r in (l.split('\t') for l in open(DUMP + 'link_type', encoding='utf-8'))
        if r[4] == r[5] == 'artist' and r[6] == 'member of band'
    }
    link = {r[0] for r in (l.split('\t', 2) for l in open(DUMP + 'link', encoding='utf-8')) if r[1] in kind}
    of = collections.defaultdict(dict)
    for l in open(DUMP + 'l_artist_artist', encoding='utf-8'):
        r = l.split('\t', 4)
        if r[1] in link and r[3] in band:
            of[r[3]][r[2]] = sex.get(r[2])
    all_ = {band[b] for b, M in of.items() if len(M) > 1 and all(M.values())}
    print(len(she), 'women,', len(all_), 'bands of women:', ', '.join(sorted(arts[a]['name'] for a in all_)[:60]))
    return she | all_


def main():
    arts = {a['id']: a for a in rows('data/artists/*.json')}
    if 'ask' in sys.argv:
        return ask([a['mb'] for a in arts.values() if a.get('mb')])
    name = json.load(open(NAMES, encoding='utf-8'))
    said = {m: ([name.get(q, '') for q in o], [name.get(q, '') for q in n]) for m, o, n in lines('wd_players.jsonl')}
    media = {m['song']: m for m in rows('data/media/*.json')}
    # composers with eight works of their own or more in Wikidata's list: what they once played says nothing of who plays their music now
    W = json.load(open(os.path.join(CACHE, 'wd_works.json'), encoding='utf-8'))
    writes = {x for x, k in collections.Counter(c[0] for w in W.values() for c in w['c'].values()).items() if k > 7}
    plain, heard, best, kinds = (
        collections.Counter(),
        collections.Counter(),
        collections.Counter(),
        collections.defaultdict(collections.Counter),
    )
    for s in rows('data/songs/*.json'):
        for c in s['credits']:
            m, a = media.get(s['id'], {}), c['artist']
            best[a] = max(best[a], m.get('pop') or 0)
            if c['role'] == 'main':
                kinds[a].update((m.get('g') or [m.get('b')])[:1])
                if m.get('energy') and m.get('bpm'):
                    heard[a] += 1
                    plain[a] += bool(m.get('wordless'))
    also = listeners(arts)
    out, n = {}, collections.Counter()
    for a, r in arts.items():
        o, i = said.get(r.get('mb'), ([], []))
        words = [w.lower() for w in o]
        if re.search(r'\b(?:quartet|quatuor|quartett|orchestr|philharmon)', r['name'], re.I):
            continue
        T = [t for t, rx in TRADES.items() if any(re.search(rf'\b(?:{rx})\b', w) for w in words)]
        T += [t for t in TRADES if t in also[a] and t not in T]
        if (
            set(k for k, _ in kinds[a].most_common(2)) & STAGE
            and any(VOICE.search(w) for w in words)
            and not any('conductor' in w or 'compos' in w for w in words)
        ):
            out[a] = 'voice'  # a singer of the concert hall: a record of his is a song, whatever orchestra plays it
            continue
        if not T:
            continue
        sings, silent = any(SINGS.search(w) for w in words), plain[a] / heard[a] if heard[a] else 0
        top = [g for g, _ in kinds[a].most_common(2)]
        hall = set(top) & {'classical', 'romantic', 'baroque', 'modernism', 'renaiss', 'impression', 'opera'}
        late = any('compos' in w for w in words) and (r.get('ended') or 9999) < 9999  # whose works others play now
        if (
            (r.get('born') or 1900) < 1870
            or r['name'] in writes
            or hall
            and (late or any('conductor' in w for w in words))
        ):
            n['a composer or a conductor'] += 1
            continue
        if set(top[:1]) & {'swing', 'tinpan', 'easylistening', 'tango', 'danceband'} and any(
            'bandleader' in w or 'arranger' in w for w in words
        ):
            n['who led a band'] += 1
            continue
        if top and top[0] in OTHER:
            n['films, games or machines'] += 1
            continue
        if (
            silent < (0.4 if heard[a] > 2 else 1.1)
            if sings
            else T[0] in ('piano', 'guitar', 'violin') and silent < 0.5 and not set(top) & QUIET
        ):
            n['a singer, or one who accompanies'] += 1
            continue
        named = [t for t in T if any(t in x.lower() or x.lower() in t for x in i)]
        out[a] = (named or T)[0]
        if out[a] == 'banjo' and 'guitar' in T and 'bluegrass' not in top:
            out[a] = 'guitar'
    out = {a: t for a, t in out.items() if t not in ('bass', 'drums', 'vibraphone') and arts[a]['name'] not in NOBODY}
    for t, N in SURE.items():
        for a, r in arts.items():
            if r['name'] in N.split('|') and best[a] >= 20:
                out[a] = t
    print(len(said), 'asked;', len(out), 'play something;', dict(n))
    C = collections.defaultdict(list)
    for a, t in out.items():
        C[t].append((best[a], arts[a]['name']))
    for t in [*TRADES, 'voice']:
        L = sorted(C[t], reverse=True)
        print(f'## {t} {len(L)}:', ', '.join(f'{x}' for _, x in L[: 60 if 'show' in sys.argv else 14]))
    she = women(arts)
    if '--write' in sys.argv:
        B = collections.defaultdict(list)
        for a in arts.values():
            a.pop('plays', None)
            a.pop('woman', None)
            if a['id'] in she:
                a['woman'] = True
            if a['id'] in out:
                a['plays'] = out[a['id']]
            B[a['id'][2]].append(a)
        for b, L in B.items():
            dump(f'{REPO}/data/artists/{b}.json', sorted(L, key=lambda r: r['id']))


main()
