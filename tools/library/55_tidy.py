"""Small things the catalogues bring along, put right by rule. Run before step 34, and again whenever songs have been added.

    python3 55_tidy.py            says what it would change
    python3 55_tidy.py --write

- names and titles without stray spaces;
- a country that is no more, or is none (the Soviet Union, East Germany, "Europe"), becomes the one it is now where that is certain, by rule
  or by name, and otherwise the artist has none;
- "Various Artists", "Traditional" and the like are nobody: they are not credited beside somebody who is;
- the year in square brackets behind a title belongs into the year, and the title in its own script takes the place of its reading;
- entries whose title only says that nobody knew it, and artists who are left without a song, go."""

import collections, re, sys
from common import *
from roman import script

WRITE = '--write' in sys.argv
NOBODY = {
    'various artists',
    'various',
    'traditional',
    '[traditional]',
    'anonymous',
    '[anonymous]',
    '[unknown]',
    '.',
    '-',
}
NOW = {'XG': 'DE', 'GG': 'GB', 'JE': 'GB', 'IM': 'GB', 'XC': 'CZ'}
# former Yugoslavs and Soviets whose country is sure
SURE = {
    'RS': "RADNIČKA KONTROLA; Bulevar; PROFILI PROFILI; Laboratorija zvuka; D'BOYS; Divlji Anđeli; Milance Radosavljevic; Suncokret; VIA TALAS; "
    'U ŠKRIPCU; Beograd; BEZOBRAZNO ZELENO; Du-Du-A',
    'HR': 'Patrola; Dorian Gray; Metak; Xenia',
    'MK': 'Kaliopi',
    'AZ': 'Polad Bülbüloğlu',
    'GE': 'Ирма Сохадзе',
    'SK': 'Sara Rikas',
    'RU': 'Сергей Парамонов; Голубые береты; Виктор Берковский; ВИА Пламя; Владимир Макаров; Электроклуб-2; ВИА "Поющие сердца"; Алексей Глызин; '
    'Татьяна Рузавина; Евгений Клячкин; Александр Цфасман; Клара Румянова; Крис Кельми; Синяя птица; Валентина Легкоступова; Людмила Сенчина; '
    'ансамбль "Мелодия"; Александр Суханов; Юрий Пузырев',
}
SURE = {norm(n): cc for cc, L in SURE.items() for n in L.split('; ')}
NONE = re.compile(r'unknown|untitled track|track \d+', re.I)
YEAR = re.compile(r'^(.+?)\s*\[(1[89]\d\d|20\d\d)\]\s*(?:\((.+)\))?$')


def main():
    songs = {r['id']: r for r in rows('data/songs/*.json')}
    arts = {r['id']: r for r in rows('data/artists/*.json')}
    media = {r['song']: r for r in rows('data/media/*.json')}
    CS = {c['id'] for c in json.load(open(REPO + '/data/countries.json', encoding='utf-8'))}
    n, out = collections.Counter(), set()
    space = lambda t: re.sub(r'\s+', ' ', t).strip()
    for a in arts.values():
        if a['name'] != space(a['name']):
            a['name'] = space(a['name'])
            n['names'] += 1
        cc = a.get('country')
        if cc and cc not in CS:
            to = SURE.get(norm(a['name'])) or NOW.get(cc)
            n[f'{cc} is {to or "nobody knows"}'] += 1
            a.pop('country')
            if to:
                a['country'] = to
    nobody = {i for i, a in arts.items() if a['name'].lower() in NOBODY}
    for k, s in songs.items():
        t = space(s['title'])
        if m := YEAR.match(t):
            t = m[3] if m[3] and script(m[3]) else m[1]
            s.setdefault('released', {'year': int(m[2]), 'source': 'discogs'})
            n['years out of the title'] += 1
        if t != s['title']:
            s['title'] = t
            n['titles'] += 1
        C = [c for c in s['credits'] if c['artist'] not in nobody]
        if C and len(C) < len(s['credits']):
            s['credits'] = C
            n['credited nobody beside somebody'] += 1
        brought = s.get('added') == 'asked'
        if brought and (
            NONE.fullmatch(t) or not C and arts[s['credits'][0]['artist']]['name'].lower() != 'various artists'
        ):
            out.add(k)
            print('  goes:', t, '–', ', '.join(arts[c['artist']]['name'] for c in s['credits']))
    used = {c['artist'] for k, s in songs.items() if k not in out for c in s['credits']}
    named = set(json.load(open(REPO + '/data/artist_stories.json', encoding='utf-8')))
    named |= {a for r in json.load(open(REPO + '/data/releases.json', encoding='utf-8')) for a in r['credits']}
    gone = {i for i in arts if i not in used and i not in named}
    n['songs that go'], n['artists without a song'] = len(out), len(gone)
    print(dict(n))
    # a fact follows its song to the one it became
    became = json.load(open(REPO + '/data/moved.json', encoding='utf-8'))['songs']
    facts = {}
    for r in rows('data/wiki/*.json'):
        r['song'] = r['song'] if r['song'] in songs else became.get(r['song'])
        if r['song'] in songs and r['song'] not in out:
            facts.setdefault(r['song'], r)
    if not WRITE:
        return
    for d, R, f, no in (
        ('songs', songs, 'id', out),
        ('artists', arts, 'id', gone),
        ('media', media, 'song', out),
        ('wiki', facts, 'song', out),
    ):
        B = collections.defaultdict(list)
        for r in R.values():
            if r[f] not in no:
                B[r[f][2]].append(r)
        for b, L in B.items():
            dump(f'{REPO}/data/{d}/{b}.json', sorted(L, key=lambda r: r[f]))


if __name__ == '__main__':
    main()
