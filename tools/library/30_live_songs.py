"""Songs that exist only as a live or acoustic recording: in Brazil most sertanejo and pagode comes out that way, "Supera (Ao Vivo)" by
Marília Mendonça, and Juan Gabriel sang Amor eterno for the record on a stage. The steps before leave such takes out, because usually there
is a studio recording of the same song. This one looks through the best known songs of our artists at Deezer and Apple Music for takes whose
song we do not have at all, and adds them. Run after step 20 and before the songs added by hand.

    python3 30_live_songs.py            says what it would add
    python3 30_live_songs.py --write

The title goes without "(Ao Vivo)", since there is no other to tell it from; "(Acoustic Version)" stays. The year is that of the release or
of its ISRC, whichever is earlier. Answers are kept in asked_live.json."""

import bisect, collections, concurrent.futures as cf, json, re, sys
from common import *

WRITE = '--write' in sys.argv
TAKE = re.compile(r'\b(live|en vivo|ao vivo|directo|dal vivo|en public|unplugged|acoustic|ac[uú]stic[oa])\b', re.I)
NOT = re.compile(
    r'remix|\bmix\b|karaoke|medley|pot-?pourri|instrumental|sped up|slowed|session|interview|intro\b|/', re.I
)
STAGE = re.compile(
    r'\s*[(\[][^)\]]*\b(?:live|en vivo|ao vivo|directo|dal vivo|en public|unplugged)\b[^)\]]*[)\]]|\s+-\s+(?:live|en vivo|ao vivo)\b.*$',
    re.I,
)
AT = os.path.join(CACHE, 'asked_live.json')
KEPT = json.load(open(AT, encoding='utf-8')) if os.path.exists(AT) else {}
RATE = Rate(8)
# How well known the library's songs are, at the middle, by their rank at Deezer
KNOWN = [
    (0, 31),
    (100, 36),
    (200, 43),
    (300, 48),
    (400, 53),
    (500, 56),
    (600, 61),
    (700, 67),
    (800, 74),
    (900, 81),
    (1000, 85),
]


def pop_of(rank):
    r = min(rank / 1000, 999)
    i = bisect.bisect([a for a, _ in KNOWN], r) - 1
    (a, x), (b, y) = KNOWN[i], KNOWN[i + 1]
    return round(x + (y - x) * (r - a) / (b - a))


def main():
    songs = {r['id']: r for r in rows('data/songs/*.json')}
    arts = {r['id']: r for r in rows('data/artists/*.json')}
    media = {r['song']: r for r in rows('data/media/*.json')}
    by, have, best = collections.defaultdict(list), collections.defaultdict(set), collections.Counter()
    n, style = collections.Counter(), collections.defaultdict(collections.Counter)
    for a, r in arts.items():
        for x in {norm(r['name']), norm(r.get('alias', ''))} - {''}:
            by[x].append(a)
    for k, s in songs.items():
        m = media.get(k, {})
        for c in s['credits']:
            have[c['artist']].update(x.replace(' ', '') for x in keys(s['title']))
            best[c['artist']] = max(best[c['artist']], m.get('pop', 0))
            n[c['artist']] += 1
        style[s['credits'][0]['artist']][(tuple(m.get('g', ())), m.get('b', ''))] += 1
    of_apple = {str(r['apple']): a for a, r in arts.items() if r.get('apple')}
    F = {}

    def look(a, title, rank, dz, ap):
        t = re.sub(r'\s*[(\[]?\b(?:feat|ft|part)\b\.?\s[^)\]]*[)\]]?', '', title, flags=re.I)
        t = plain_title(STAGE.sub('', t).strip())
        k = key(t).replace(' ', '')
        if not k or k in have[a] or key(title).replace(' ', '') in have[a] or NOT.search(title) or len(t) > 70:
            return
        o = F.get((a, k))
        if not o:
            F[a, k] = {'artist': a, 'title': t, 'rank': rank, 'dz': dz, 'ap': ap}
        else:
            o['rank'] = max(o['rank'], rank)
            o['dz'] = o['dz'] or dz
            o['ap'] = o['ap'] or ap

    for j in lines('deezer_top.jsonl'):
        for t in j['t'][:15]:
            if t[1] and t[2] and TAKE.search(t[1]) and other_take(t[1]) and (t[3] or 0) >= 250000:
                who = by.get(norm(t[2]))
                if who:
                    look(max(who, key=lambda a: n[a]), t[1], t[3], t[0], None)
    for f in ('apple_artists.jsonl', 'apple_artists2.jsonl'):
        for j in lines(f):
            a = of_apple.get(str(j['a']))
            if not a or best[a] < 45:
                continue
            for i, t in enumerate(j['t'][:6]):
                if (
                    t[1]
                    and norm(t[2] or '') in (norm(arts[a]['name']), norm(arts[a].get('alias', '')))
                    and TAKE.search(t[1])
                    and other_take(t[1])
                ):
                    look(a, t[1], (best[a] - 12 - 4 * i) * 5000, None, t)
    print(
        len(F),
        'songs we have in no take;',
        sum(1 for x in F.values() if x['dz']),
        'at Deezer,',
        sum(1 for x in F.values() if x['ap']),
        'at Apple',
    )

    def ask(x):
        k = str(x['dz'])
        if x['dz'] and k not in KEPT:
            d = deezer(f'track/{x["dz"]}', RATE) or {}
            KEPT[k] = {
                'm': (d.get('album') or {}).get('md5_image') or d.get('md5_image'),
                'y': (d.get('album') or {}).get('release_date') or d.get('release_date'),
                'i': d.get('isrc'),
                'ok': d.get('readable', True) and bool(d.get('preview')),
                'c': [c['name'] for c in d.get('contributors', [])],
            }

    with cf.ThreadPoolExecutor(8) as ex:
        list(ex.map(ask, F.values()))
    json.dump(KEPT, open(AT, 'w', encoding='utf-8'), ensure_ascii=False)
    out = []
    for (a, k), x in F.items():
        d = KEPT.get(str(x['dz']), {}) if x['dz'] else {}
        if x['dz'] and not d.get('ok') and not x['ap']:
            continue
        Y = [
            int(v)
            for v in ((d.get('y') or '')[:4], ((x['ap'] or [''] * 5)[4] or '')[:4])
            if v.isdigit() and int(v) > 1900
        ]
        i = (d.get('i') or '')[5:7]
        if i.isdigit() and Y:
            y = int(i) + (2000 if int(i) < 40 else 1900)
            if 1985 <= y <= min(Y):
                Y.append(y)
        with_ = []
        for c in d.get('c', []):
            w = by.get(norm(c))
            if w and max(w, key=lambda q: n[q]) != a:
                with_.append(max(w, key=lambda q: n[q]))
        s = new_id('s', 'live', a, k)
        if s in songs:
            continue
        (g, b), _ = style[a].most_common(1)[0] if style[a] else (((), ''), 0)
        songs[s] = {
            'id': s,
            'title': x['title'],
            'credits': [{'artist': a, 'role': 'main'}] + [{'artist': w, 'role': 'main'} for w in dict.fromkeys(with_)],
            **({'released': {'year': min(Y), 'source': 'deezer' if d.get('y') else 'apple'}} if Y else {}),
            'added': 'catalogue',
        }
        m = {'song': s, 'pop': pop_of(x['rank'])}
        if x['dz'] and d.get('ok'):
            m['dz'] = x['dz']
            if d.get('m'):
                m['art'] = 'dz:' + d['m']
        if x['ap']:
            m['ap'] = x['ap'][0]
        if g:
            m['g'] = list(g)
        if b:
            m['b'] = b
        media[s] = m
        out.append((m['pop'], arts[a]['name'], x['title'], songs[s].get('released', {}).get('year')))
    out.sort(key=lambda x: -x[0])
    print(len(out), 'added')
    for x in out[:400]:
        print(*x)
    if WRITE and out:
        for d, recs, f in (('songs', songs, 'id'), ('media', media, 'song')):
            B = collections.defaultdict(list)
            for r in recs.values():
                B[r[f][2]].append(r)
            for b, R in B.items():
                dump(f'{REPO}/data/{d}/{b}.json', sorted(R, key=lambda r: r[f]))


if __name__ == '__main__':
    main()
