"""What the title of a video at YouTube says: which song it is, by whom, and whether it is another take of it. For steps 23 and 37, which
read the videos people linked to records at Discogs."""

import html, re
from common import key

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
SORT = re.compile(r'\s*[(\[][^)\]]*(?:remaster|version|mix|mono|stereo)[^)\]]*[)\]]', re.I)


def plain(t):
    return html.unescape(html.unescape(t)).replace('\r', '').strip()


def title(t):
    """The song's own title out of a video's: without brackets and the words uploaders add."""
    bare = WASTE.sub(' ', t).strip(' -–—|.,:"“”\'')
    return bare or t


def said(vt, line, artists, sides):
    """`line` is what YouTube writes under a video that came from a record company, "Title · Artist · Artist", or nothing. `artists` and
    `sides` are the names and the titles that may be meant, as keys. Returns how it was read (p: from the company, t: the title names
    artist and song, n: only the song; in capitals when it is another take), the song's key and the artists it names; or nothing."""
    how = None
    if line and ' · ' in line:
        name, *who = line.split(' · ')
        who = {key(w) for w in who}
        how, by = 'p', [a for a in artists if a in who]
    if not how:
        p = [x for x in SPLIT.split(vt, 1) if x]
        if len(p) == 2:
            for a, b in (p, p[::-1]):
                ak, whole = key(title(a)), key(a)
                by = [x for x in artists if x == ak or (len(x) > 3 and x in whole)]
                if by:
                    how, name = 't', b
                    break
    if not how:
        bare = key(title(vt))
        if bare in sides:
            how, name, by = 'n', vt, []
        else:  # "Toto Africa"
            for x in artists:
                after = bare[len(x) + 1 :] if bare.startswith(x + ' ') else ''
                before = bare[: -len(x) - 1] if bare.endswith(' ' + x) else ''
                for rest in (after, before):
                    if rest in sides:
                        how, name, by = 't', rest, [x]
    if not how:
        return None
    if ODD.search(FINE.sub('', name)):
        k = key(title(name))
        return (how.upper(), k, by) if k else None
    k = key(SORT.sub('', name)) if how == 'p' else key(title(name))
    return (how, k, by) if k else None
