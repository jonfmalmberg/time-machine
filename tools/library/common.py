"""Shared by the library tools. The raw downloads (MusicBrainz dump, Apple, Deezer and ListenBrainz answers) are large and
live outside the repository, in the folder named by TM_CACHE; what the site needs from them is written into data/."""

import json, glob, re, unicodedata, os, threading, time

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(os.path.dirname(HERE))
CACHE = os.environ.get('TM_CACHE') or os.path.join(REPO, '.cache', 'library')
DUMP = os.path.join(os.environ.get('TM_DUMP') or os.path.join(CACHE, 'mbdump'), '')


def rows(p):
    for f in sorted(glob.glob(os.path.join(REPO, p))):
        for l in open(f, encoding='utf-8'):
            l = l.strip().rstrip(',')
            if l.startswith('{'):
                yield json.loads(l)


def lines(name):
    p = os.path.join(CACHE, name)
    if os.path.exists(p):
        for l in open(p, encoding='utf-8'):
            try:
                yield json.loads(l)
            except ValueError:
                pass


JUNK = re.compile(
    r'\((?:[^()]*\b(?:remaster(?:ed)?|version|edit|mix|live|feat|ft|with|from|theme|soundtrack|mono|stereo|bonus|acoustic|radio|single|original|vivo|directo|remasteri[sz]\w*|versi[oó]n|versão|unplugged|sped up|slowed)\b[^()]*)\)|\[[^\]]*\]|\s-\s.*\b(?:remaster(?:ed)?|version|edit|mix|live|mono|stereo|radio|single|original|vivo|directo|remasteri[sz]\w*|versi[oó]n|versão|unplugged|sped up|slowed)\b.*$',
    re.I,
)
# What a chart page says where a week had no list, "Summer break - no chart", is not a song.
NOTE = re.compile(r'\bno (?:chart|ranking|top \d+|information|data)\b', re.I)
FEAT = re.compile(r'\s*[\(\[]?\b(?:feat\.?|ft\.?|featuring|con|duet with|with)\b.*$', re.I)


def norm(s):
    s = unicodedata.normalize('NFKD', s or '').lower()
    s = ''.join(c for c in s if not unicodedata.combining(c))
    for a, b in (('&', ' and '), ('ß', 'ss'), ('ø', 'o'), ('æ', 'ae'), ('œ', 'oe'), ('ł', 'l'), ('đ', 'd'), ('ı', 'i')):
        s = s.replace(a, b)
    s = re.sub(r"\s?[’'`´ʼ]\s?(?=s\b|t\b|m\b|ll\b|re\b|ve\b|d\b)|[’'`´ʼ]", '', s)
    return ' '.join(re.sub(r'[^\w]+', ' ', s, flags=re.U).split())


def core(t):
    x = FEAT.sub('', JUNK.sub(' ', t or '')).strip()
    return norm(x) or norm(t)


def latin(s):
    return not any(ord(c) > 0x24F and unicodedata.category(c)[0] == 'L' for c in s or '')


_han = None


def key(t):
    """A title as it is compared: no accents, no 'remastered', and every Chinese character in one form (data/han.json, which the page's
    search uses too)."""
    global _han
    k = core(t)
    if latin(k):
        return k
    if _han is None:
        q = json.load(open(os.path.join(REPO, 'data/han.json'), encoding='utf-8'))['pairs']
        _han = {ord(a): b for a, b in zip(q[::2], q[1::2])}
    return k.translate(_han)


def halves(t):
    """A title or name with its reading in brackets, "الأطلال (El Atlal)", is known by either half. Returns every form it may be met in."""
    m = re.match(r'^(.+?)\s*[(（\[]([^()（）\[\]]+)[)）\]]\s*$', t or '') or re.match(
        r"^([^\sA-Za-z(]+(?:\s[^\sA-Za-z(]+)*)\s+([A-Z][a-z]+(?: [A-Za-z'’]+)+)$", t or ''
    )  # with brackets, or as "青花瓷 Qing Hua Ci"
    return [t, m[1], m[2]] if m and latin(m[1]) != latin(m[2]) else [t]


def keys(t):
    """All the ways a title may be compared, the plain one first."""
    return list(dict.fromkeys(k for k in map(key, halves(t)) if k))


def first_year(L):
    """The first year of a title and, or 0, a likelier one: see 03_years.c. L holds (year, releases that say so, likelier year) of its
    recordings."""
    C = {}
    for y, n, z in L:
        if y:
            C[y] = C.get(y, 0) + max(1, n)
            if z:
                C[z] = C.get(z, 0) + 3
    Y = sorted(C)
    if not Y:
        return 0, 0
    return Y[0], Y[1] if len(Y) > 1 and C[Y[0]] == 1 and Y[0] + 2 <= Y[1] <= Y[0] + 4 and C[Y[1]] >= 3 else 0


class Rate:
    """At most so many requests a second, over all threads."""

    def __init__(self, per_s):
        self.gap = 1 / per_s
        self.t = 0
        self.l = threading.Lock()

    def wait(self):
        with self.l:
            n = time.time()
            self.t = max(self.t + self.gap, n)
            d = self.t - n
        if d > 0:
            time.sleep(d)


def dump(path, L):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w', encoding='utf-8') as g:
        g.write('[\n' + ',\n'.join(json.dumps(r, ensure_ascii=False, separators=(',', ':')) for r in L) + '\n]\n')


ABC = '0123456789abcdefghjkmnpqrstvwxyz'


def new_id(prefix, *parts):
    """A key that is always the same for the same song, so a second run adds nothing twice."""
    import hashlib

    n = int(hashlib.sha1('|'.join(parts).encode()).hexdigest(), 16)
    o = ''
    for _ in range(10):
        o += ABC[n % 32]
        n //= 32
    return prefix + '_' + o


def art_ref(u):
    """Apple's artwork address in parts: folder/number/file, or ~path for the older addresses that carry no number."""
    m = re.search(r'thumb/([^/]+)/v4/../../../([0-9a-f-]{36})/(.+)/\d+x\d+', u or '')
    if m:
        return f'{m[1]}/{m[2].replace("-", "")}/{m[3]}'
    m = re.search(r'/image/thumb/(.+)/\d+x\d+', u or '')
    return '~' + m[1] if m else ''


def prev_ref(u):
    m = re.search(r'itunes-assets/AudioPreview(\d*)/v4/../../../([0-9a-f-]{36})/mzaf_(\d+)\.(.+)$', u or '')
    if m:
        return f'{m[1]}/{m[2].replace("-", "")}/{m[3]}' + ('' if m[4] == 'plus.aac.p.m4a' else '/' + m[4])
    m = re.search(r'audio-ssl\.itunes\.apple\.com/itunes-assets/(.+)$', u or '')
    return '~' + m[1] if m else ''
