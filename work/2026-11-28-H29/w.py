"""Survey helpers for H29: search a Wikipedia, and look at a page's tables (rendered through the API, as the queue asks)."""
import json, os, re, sys, time, urllib.parse, urllib.request, hashlib, html
UA = {'User-Agent': 'time-machine-evidence-check/1 (+https://github.com/jonfmalmberg/time-machine)'}
CACHE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '.cache', 'h29'); os.makedirs(CACHE, exist_ok=True)
_last = [0]
def get(u):
    p = os.path.join(CACHE, hashlib.sha256(u.encode()).hexdigest()[:24])
    if os.path.exists(p): return open(p, encoding='utf-8').read()
    for a in range(4):
        w = 1.1 - (time.time() - _last[0])
        if w > 0: time.sleep(w)
        try:
            with urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=30) as r: t = r.read().decode('utf-8', 'replace')
            _last[0] = time.time(); open(p, 'w', encoding='utf-8').write(t); return t
        except urllib.error.HTTPError as e:
            _last[0] = time.time()
            if e.code == 429: time.sleep(5 + 5 * a); continue
            return json.dumps({'error': e.code})
        except Exception as e: _last[0] = time.time(); time.sleep(3)
    return json.dumps({'error': 'failed'})
def search(lang, q, n=10):
    u = 'https://%s.wikipedia.org/w/api.php?action=query&list=search&srsearch=%s&srlimit=%d&format=json' % (lang, urllib.parse.quote(q), n)
    d = json.loads(get(u)); return [x['title'] for x in d.get('query', {}).get('search', [])] if 'query' in d else ['ERROR %s' % d]
def parse(lang, title):
    u = 'https://%s.wikipedia.org/w/api.php?action=parse&page=%s&prop=text&format=json&redirects=1' % (lang, urllib.parse.quote(title))
    d = json.loads(get(u)); return d.get('parse', {}).get('text', {}).get('*') if 'parse' in d else None
def tables(h):
    out = []
    for t in re.findall(r'(?is)<table[^>]*class="[^"]*wikitable[^"]*"[^>]*>.*?</table>', h or ''):
        rows = re.findall(r'(?is)<tr[^>]*>(.*?)</tr>', t)
        cell = lambda r: [re.sub(r'\s+', ' ', html.unescape(re.sub(r'(?s)<sup.*?</sup>|<[^>]+>', '', c))).strip() for c in re.findall(r'(?is)<t[hd][^>]*>(.*?)</t[hd]>', r)]
        out.append({'rows': len(rows), 'head': cell(rows[0]) if rows else [], 'first': cell(rows[1]) if len(rows) > 1 else [], 'row': rows[1] if len(rows) > 1 else ''})
    return out
if __name__ == '__main__':
    cmd = sys.argv[1]
    if cmd == 's':
        lang = sys.argv[2]
        for q in sys.argv[3:]: print(lang, q, '->', search(lang, q))
    elif cmd == 'p':
        lang = sys.argv[2]
        for t in sys.argv[3:]:
            T = tables(parse(lang, t)); print('##', lang, t, 'tables', len(T))
            for x in T[:4]: print('   rows', x['rows'], x['head'][:6], '|', x['first'][:6])
