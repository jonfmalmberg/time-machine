"""Fetch from a Wikipedia API with the project's user agent, slowly, retrying on 429/503, caching to .cache/wiki/."""
import json, os, re, time, urllib.parse, urllib.request
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
CACHE = os.path.join(ROOT, '.cache', 'wiki')
UA = {'User-Agent': 'WorldMusicTimeMachine/0.1 (https://github.com/jonfmalmberg/time-machine)'}


def api(host, **q):
    q['format'] = 'json'
    for attempt in range(8):
        try:
            with urllib.request.urlopen(urllib.request.Request('https://%s/w/api.php?' % host + urllib.parse.urlencode(q), headers=UA), timeout=40) as r:
                time.sleep(1.5)
                return json.load(r)
        except Exception as e:  # noqa: BLE001
            if attempt == 7 or getattr(e, 'code', 429) not in (429, 503):
                raise
            time.sleep(10 * (attempt + 1))


def page_html(title, lang='en'):
    p = os.path.join(CACHE, ('' if lang == 'en' else lang + '_') + re.sub(r'[^\w.-]+', '_', title) + '.html')
    if os.path.exists(p):
        return open(p, encoding='utf-8').read()
    d = api('%s.wikipedia.org' % lang, action='parse', page=title, prop='text', redirects='1', formatversion='2')
    t = d.get('parse', {}).get('text', '')
    os.makedirs(CACHE, exist_ok=True)
    open(p, 'w', encoding='utf-8').write(t)
    return t
