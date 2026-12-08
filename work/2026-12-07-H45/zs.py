"""Search Chinese Wikipedia through its search page (the API answers 429 to this workspace). Finds pages only; no quote
is ever taken from a search result."""
import html, re, sys, time, urllib.parse, urllib.request
UA = 'time-machine-research/1 (+https://github.com/jonfmalmberg/time-machine)'
def search(q, n=20, lang='zh'):
    u = 'https://%s.wikipedia.org/w/index.php?search=%s&fulltext=1&ns0=1&limit=%d' % (lang, urllib.parse.quote(q), n)
    for a in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': UA}), timeout=25) as r:
                b = r.read().decode('utf-8', 'replace')
            return [html.unescape(t) for t in re.findall(r'class="mw-search-result-heading"><a [^>]*title="([^"]+)"', b)]
        except urllib.error.HTTPError as e:
            if e.code != 429: raise
            time.sleep(15 * (a + 1))
    return ['(429)']
if __name__ == '__main__':
    for q in sys.argv[1:]:
        print('##', q); print('  ' + ' | '.join(search(q)), flush=True); time.sleep(2)
