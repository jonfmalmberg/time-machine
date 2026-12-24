"""Stage C1: the artists to consider: the most listened to of every country on ListenBrainz, everyone listened to by many wherever they
are from, whoever sang a song that has an article in many Wikipedias (step 27), and every artist already in the library. Orchestras, choirs and conductors are left out, since what they play is known by its
composer; so are composers born before 1890. Dance bands, film composers and pianists of our own time are in.

Writes c1_artists.json: MusicBrainz id -> number, name, country, born, ended, kind, listeners, "lib" or "new"."""

import os, sys, json, collections, re

from common import *

os.chdir(CACHE)

CS = {c['id'] for c in json.load(open(REPO + '/data/countries.json'))}
ONCE = {'SU', 'YU', 'XG', 'CS', 'XC'}  # states that are no more; step 20 says which country it is now
WEST = set('US GB CA AU NZ IE DE AT CH NL BE LU SE NO DK FI IS FR'.split())
TOP = {'US': 450, 'GB': 350, 'CA': 260}  # so many of each country whatever their number of listeners; 300 elsewhere
MANY = lambda c: 4000 if c in WEST else 1000  # ListenBrainz is used mostly in the West

BAD = re.compile(
    r'\b(h[oö]rspiel|audio ?drama|audiobook|non-music|spoken word|kabarett|podcast|sound effects|interview|speech|poetry|field recording|'
    r'karaoke|tribute|white noise|asmr|sleep|meditation|children|kids|kinder|nature sounds|bible|audio book|lecture|cover band|stand-?up)\b',
    re.I,
)
CLASSICAL = re.compile(
    r'\b(classical|composer|baroque|opera|early music|conductor|choral|symphony|orchestral|romantic|renaissance|chamber music|classique)\b',
    re.I,
)
DANCE = re.compile(
    r'\b(jazz|swing|big band|easy listening|lounge|mambo|salsa|cumbia|tango|latin|dance band|merengue|highlife|soul|funk|exotica|pop|'
    r'danz[oó]n|bolero|chach?a|folk|schlager|disco|ska|reggae)\b',
    re.I,
)
SKIP = re.compile(
    r'^\[|^various|^traditional$|^unknown( artist)?$|philharm|sinfoni|sinfôni|(symphony|chamber|radio|national|festival|studio|concert) orch|'
    r'^(the )?(\w+ )?(choir|chorus) of (the|st|king|trinity|new|christ|clare)\b|staatskapelle|kammerorch|orchestre national|'
    r'string quartet$|^the london .*(voices|orchestra)|cast of|(original|broadway|london|film) .*cast|tribute|karaoke',
    re.I,
)
SOLEMN = re.compile(r'symphon|symfon|chamber|baroque|consort|cap+ella|voices$|camerata|ensemble', re.I)
# what MusicBrainz writes beside a name to tell it from another of the same name
OTHER_WORK = re.compile(r'\b(conductor|actor|actress|comedian|audiobook|narrator|author|engineer)\b', re.I)
MUSIC_TOO = re.compile(r'\b(singer|musician|rapper|composer|pianist|songwriter|parod\w+)\b', re.I)

kind = {}
for l in open(DUMP + 'tag', encoding='utf-8'):
    r = l.split('\t', 2)
    k = 'b' if BAD.search(r[1]) else 'c' if CLASSICAL.search(r[1]) else 'd' if DANCE.search(r[1]) else ''
    if k:
        kind[int(r[0])] = k
tags = collections.defaultdict(collections.Counter)
for l in open(DUMP + 'artist_tag', encoding='utf-8'):
    r = l.split('\t', 3)
    n = int(r[2])
    if n > 0:
        tags[int(r[0])].update({'all': n, kind.get(int(r[1]), 'other'): n})
heard = {}
for l in open('lb_a.tsv'):
    m, u, n = l.split('\t')
    heard[m] = int(u)
have = {j['mb'] for j in lines('artists_mb.jsonl')} | {a['mb'] for a in rows('data/artists/*.json') if a.get('mb')}


def left_out(i, n, b, t, note, u):
    T = tags.get(i) or collections.Counter()
    if SKIP.search(n) or (SOLEMN.search(n) and T['c'] * 2 >= T['all']):
        return 'its name'
    if OTHER_WORK.search(note) and not MUSIC_TOO.search(note) and T['d'] + T['other'] < 4:
        return 'its other work'
    if b and int(b) < 1890 and (T['c'] * 2.5 >= T['all'] or int(b) < 1870):
        return 'a composer of old'
    if T['b'] and T['b'] * 2 >= T['all']:
        return 'its tags'
    if t == '5' and T['d'] <= T['c'] and not re.search(r'\b(his|her|their) orch', n, re.I):
        return 'an orchestra'
    if t == '6' and T['d'] <= T['c'] and u < 30000:
        return 'a choir'


# who is named with a famous song: seldom anyone has heard of them besides, as with most winners of the Eurovision contest
KNOWN_FOR = {m for j in lines('wd_famous.jsonl') if not 0 < j[3] < 1900 for m, _ in j[2][:3]}
keep, L, out = {}, collections.defaultdict(list), collections.Counter()
for l in open('mb_artist_country.tsv', encoding='utf-8'):
    i, m, n, c, b, e, t, note = l.rstrip('\n').split('\t')
    u = heard.get(m, 0)
    r = (int(i), n, c, b, e, t, u)
    if m in have:
        keep[m] = (*r, 'lib')
    if (u >= 2 and (c in CS or c in ONCE or (not c and u >= 15000))) or m in KNOWN_FOR:
        why = m not in have and left_out(int(i), n, b, t, note, u)
        if why:
            out[why] += 1
        else:
            L[c].append((u, m, r))
new = collections.Counter()
for c, x in L.items():
    x.sort(reverse=True)
    for k, (u, m, r) in enumerate(x):
        if m not in keep and (u >= MANY(c) or (c in CS and k < TOP.get(c, 300)) or m in KNOWN_FOR):
            keep[m] = (*r, 'new')
            new[c] += 1
print('countries with artists', len(L), 'new artists', sum(new.values()), 'all', len(keep))
print('left out for', dict(out), 'most from', new.most_common(20))
json.dump(keep, open('c1_artists.json', 'w'), ensure_ascii=False)
