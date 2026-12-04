"""H42 helpers: raw Wikipedia text with a local cache, one request a second per site, redirects followed."""
import json, os, re, time, urllib.parse, urllib.request, urllib.error

UA = 'time-machine-research/1 (+https://github.com/jonfmalmberg/time-machine)'
HERE = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.join(HERE, '..', '..', '..', '.cache', 'h42')
os.makedirs(CACHE, exist_ok=True)
_last = {}


def _get(url):
    host = urllib.parse.urlsplit(url).netloc
    w = 1.0 - (time.time() - _last.get(host, 0))
    if w > 0:
        time.sleep(w)
    for attempt in range(3):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': UA})
            with urllib.request.urlopen(req, timeout=30) as r:
                t = r.read().decode('utf-8')
            _last[host] = time.time()
            return t
        except urllib.error.HTTPError as e:
            _last[host] = time.time()
            if e.code == 404:
                return ''
            if e.code in (429, 503):
                time.sleep(5 * (attempt + 1)); continue
            return None
        except Exception:
            _last[host] = time.time(); time.sleep(3)
    return None


def cached(key, fn):
    p = os.path.join(CACHE, urllib.parse.quote(key, safe='')[:200])
    if os.path.exists(p):
        return json.load(open(p, encoding='utf-8'))
    v = fn()
    if v is not None:
        json.dump(v, open(p, 'w', encoding='utf-8'), ensure_ascii=False)
    return v


def resolve(title, lang='zh'):
    """Canonical title after redirects (and zh script variants); None if no page; '' on fetch failure."""
    def f():
        u = 'https://%s.wikipedia.org/w/api.php?action=query&format=json&redirects=1&converttitles=1&prop=pageprops|langlinks&lllang=%s&titles=%s' % (
            lang, 'en' if lang != 'en' else 'zh', urllib.parse.quote(title))
        t = _get(u)
        if t is None:
            return None
        d = json.loads(t)
        pages = d.get('query', {}).get('pages', {})
        for k, p in pages.items():
            if k.startswith('-') or 'missing' in p or 'invalid' in p:
                return {'title': None}
            ll = p.get('langlinks') or []
            return {'title': p['title'], 'disambig': 'disambiguation' in (p.get('pageprops') or {}),
                    'other': ll[0]['*'] if ll else None}
        return {'title': None}
    return cached('resolve:%s:%s' % (lang, title), f)


def raw(title, lang='zh'):
    def f():
        return _get('https://%s.wikipedia.org/w/index.php?title=%s&action=raw' % (lang, urllib.parse.quote(title.replace(' ', '_'))))
    return cached('raw:%s:%s' % (lang, title), f)


def raw_url(title, lang='zh'):
    return 'https://%s.wikipedia.org/wiki/%s?action=raw' % (lang, urllib.parse.quote(title.replace(' ', '_')))
