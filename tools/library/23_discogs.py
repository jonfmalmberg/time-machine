"""Discogs (CC0): the monthly file of masters, that is of songs and albums as works. Two things are taken from it:
the videos people linked to each, with the artist and the title of the song in them, and the year each single or album came out.
Run after step 3, before steps 20 and 22. The file: https://data.discogs.com, discogs_<date>_masters.xml.gz.

    python3 -I 23_discogs.py <masters.xml.gz> <folder for the results>

Writes dg_videos.tsv (Discogs artist, artist key, title key, video, seconds, how it was read, how often it was linked) and
dg_masters.tsv (Discogs artist, artist key, title key, year, styles). The artist's number there is what MusicBrainz links to, so two
artists of one name are not mixed up."""

import collections, gzip, os, re, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import key  # noqa: E402
from video_titles import HOM, plain, said  # noqa: E402

FILE, OUT = sys.argv[1:3]
MASTER = re.compile(r'<master id="\d+">(.*?)</master>', re.S)
NAME = re.compile(r'<artist><id>(\d+)</id><name>(.*?)</name>')
VIDEO = re.compile(
    r'<video src="https://www\.youtube\.com/watch\?v=([A-Za-z0-9_-]{11})" duration="(\d+)" embed="(\w+)"><title>(.*?)</title>'
    r'(?:<description>(.*?)</description>)?',
    re.S,
)
seen = {}
works = collections.defaultdict(lambda: [9999, collections.Counter()])
n = nv = 0
buf = ''


def one(b):
    global n, nv
    n += 1
    head, _, rest = b.partition('<videos>')
    who_ = [(i, key(HOM.sub('', plain(x)))) for i, x in NAME.findall(head)]
    who_ = [(i, k) for i, k in who_ if k and i not in ('194', '355')]  # Various, Unknown Artist
    if not who_:
        return
    ak = [k for _, k in who_]
    t = plain((re.search(r'<title>(.*?)</title>', head.split('</artists>', 1)[-1]) or [0, ''])[1])
    y = int((re.search(r'<year>(\d+)</year>', head) or [0, 0])[1])
    styles = re.findall(r'<style>(.*?)</style>', head)
    # a single is named after its songs: "Take On Me", "Crying / Candy Man"
    sides = {key(x) for x in re.split(r'\s+/\s+|\s*;\s*', t)} | {key(t)}
    sides.discard('')
    if 1880 < y < 2100:
        for a in who_:
            for k in sides:
                w = works[(a, k)]
                w[0] = min(w[0], y)
                w[1].update(plain(s) for s in styles)
    for v, sec, embed, vt, vd in VIDEO.findall(rest):
        sec = int(sec)
        if embed != 'true' or not 55 < sec < 960:
            continue
        nv += 1
        vt, vd = plain(vt), plain(vd)
        line = [x for x in vd.split('\n') if x.strip()][1:2] if vd.startswith('Provided to YouTube by') else []
        got = said(vt, line[0] if line else '', ak, sides)
        if not got:
            continue
        how, k, by = got
        for a in who_:
            if how.lower() == 'p' and a[1] not in by:
                continue
            q = (a, k, v)
            if q in seen:
                seen[q][2] += 1
            else:
                seen[q] = [sec, how, 1]


with gzip.open(FILE, 'rt', encoding='utf-8', errors='replace') as f:
    while True:
        part = f.read(1 << 24)
        buf += part
        cut = 0
        for m in MASTER.finditer(buf):
            one(m.group(1))
            cut = m.end()
        buf = buf[cut:]
        if part and n % 7 == 0:
            print(n, 'works', nv, 'videos', len(seen), 'read', flush=True)
        if not part:
            break
with open(os.path.join(OUT, 'dg_videos.tsv'), 'w', encoding='utf-8') as g:
    for (a, k, v), (sec, how, c) in seen.items():
        g.write(f'{a[0]}\t{a[1]}\t{k}\t{v}\t{sec}\t{how}\t{c}\n')
with open(os.path.join(OUT, 'dg_masters.tsv'), 'w', encoding='utf-8') as g:
    for (a, k), (y, st) in works.items():
        g.write(f'{a[0]}\t{a[1]}\t{k}\t{y}\t{"|".join(s for s, _ in st.most_common(4))}\n')
print('works', n, 'videos', nv, 'songs with a video', len({q[:2] for q in seen}))
