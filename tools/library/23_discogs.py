"""Discogs (CC0): the monthly file of masters, that is of songs and albums as works. Two things are taken from it:
the videos people linked to each, with the artist and the title of the song in them, and the year each single or album came out.
Run after step 3, before steps 20 and 22. The file: https://data.discogs.com, discogs_<date>_masters.xml.gz.

    python3 -I 23_discogs.py <masters.xml.gz> <folder for the results>

Writes dg_videos.tsv (Discogs artist, artist key, title key, video, seconds, how it was read, how often it was linked) and
dg_masters.tsv (Discogs artist, artist key, title key, year, styles). The artist's number there is what MusicBrainz links to, so two
artists of one name are not mixed up."""

import collections, gzip, html, os, re, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import key  # noqa: E402

FILE, OUT = sys.argv[1:3]
MASTER = re.compile(r'<master id="\d+">(.*?)</master>', re.S)
NAME = re.compile(r'<artist><id>(\d+)</id><name>(.*?)</name>')
VIDEO = re.compile(
    r'<video src="https://www\.youtube\.com/watch\?v=([A-Za-z0-9_-]{11})" duration="(\d+)" embed="(\w+)"><title>(.*?)</title>'
    r'(?:<description>(.*?)</description>)?',
    re.S,
)
HOM = re.compile(r' \(\d+\)$')  # "Soleil (2)": Discogs numbers people of one name
SPLIT = re.compile(r'\s+[-–—―~|:]\s+|\s*[–—―]\s*|:\s+|\s+-|-\s+')
ODD = re.compile(
    r'\b(live|karaoke|instrumental|cover|remix|re-?mix|mix|rmx|teaser|trailer|making of|interview|reaction|snippet|preview|demo|rehearsal|'
    r'session|unplugged|acoustic|sped up|slowed|8d|tutorial|lesson|full album|album|full lp|medley|megamix|mashup|version|edit|dub|'
    r'en vivo|en directo|ao vivo|dal vivo|playback|a ?cappella|part \d|side [ab12])\b|伴奏|現場|现场|ライブ',
    re.I,
)
FINE = re.compile(
    r'\b(original|single|album|7"?|7 inch|45|radio|stereo|mono|official|studio|remaster\w*|hq|hd) (version|edit|mix)\b',
    re.I,
)
WASTE = re.compile(
    r'\s*[\[(【「](?:[^\])】」]*)[\])】」]\s*|\s*\b(?:official (?:music |lyric )?(?:video|audio|clip)|clip officiel|video ?clip|videoclip oficial|'
    r'lyrics?|hq|hd|4k|1080p|720p|audio|\d{4}|stereo|mono|vinyl|45 ?rpm|78 ?rpm)\b\s*',
    re.I,
)


def plain(t):
    return html.unescape(html.unescape(t)).replace('\r', '').strip()


def title(t):
    """The song's own title out of a video's: without brackets and the words uploaders add."""
    bare = WASTE.sub(' ', t).strip(' -–—|.,:"“”\'')
    return bare or t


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
        got = None
        if vd.startswith('Provided to YouTube by'):
            line = [x for x in vd.split('\n') if x.strip()][1:2]
            if line and ' · ' in line[0]:
                p = line[0].split(' · ')
                got = ('p', p[0], p[1:])
        if not got:
            p = [x for x in SPLIT.split(vt, 1) if x]
            if len(p) == 2:
                l, r = p
                lk, rk = key(title(l)), key(title(r))
                if any(a == lk or (len(a) > 3 and a in key(l)) for a in ak):
                    got = ('t', r, [l])
                elif any(a == rk or (len(a) > 3 and a in key(r)) for a in ak):
                    got = ('t', l, [r])
            elif key(title(vt)) in sides:
                got = ('n', vt, [])  # only the title, and it is the title of the single
        if not got:
            continue
        how, name, who = got
        if ODD.search(FINE.sub('', name)):
            how = how.upper()  # a live, remixed or otherwise different take: kept apart
        k = (
            key(title(name))
            if how.lower() != 'p'
            else key(re.sub(r'\s*[(\[][^)\]]*(?:remaster|version|mix|mono|stereo)[^)\]]*[)\]]', '', name, flags=re.I))
        )
        if not k:
            continue
        said = {key(w) for w in who}
        for a in who_:
            if how.lower() == 'p' and a[1] not in said:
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
