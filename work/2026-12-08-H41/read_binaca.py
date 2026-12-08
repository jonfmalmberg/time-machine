#!/usr/bin/env python3
"""Reader for India's Binaca Geetmala year lists. Two sources:

1. hindigeetmala.net, "Binaca Geetmala Annual List for Year <y>": the year-end countdown, ranked, about 30 to 40
   Hindi film songs a year, 1953 to 1983 (the years the site lists). Ten songs a page, "Page 1 of N".
   Address: https://www.hindigeetmala.net/geetmala/binaca_geetmala_<y>.php?page=<n>
   (English Wikipedia's "Binaca Geetmala" cites the older addresses http://www.hindigeetmala.net/binaca_geetmala_<y>.htm,
   which now redirect here.)
2. English Wikipedia "Binaca Geetmala", table "Lists of top songs per year": the year's top song, 1953 to 2000.
   The year is a column; the artist column is "Singer(s)"; the film is a column.

3. hindigeetmala.net, "Binaca Geetmala Topper - 1953 to 1993": the year's top song, as the site lists it; the year
   stands where the annual lists have the rank.

Output: work/2026-12-08-H41/rows.binaca.json, one record per song per year per source, in H38/H39's shape plus `film`,
`film_year` (from the site: the film's year in brackets), `music_director`, `lyricist`.
Each record has `quote` (rank and title, as the page text runs) and `quote2` (singers, music director, actors and film
with its year, as the page text runs), both copied from the page text that tools/check_evidence.py reads.

  python3 work/2026-12-08-H41/read_binaca.py
Pages are cached in .cache/hgm/ (site) and .cache/wiki/ (Wikipedia); a rerun asks no site again.
"""
import hashlib, html, json, os, re, sys, time, urllib.request
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(ROOT, 'tools'))
from wiki import page_html  # noqa: E402
from check_evidence import text_of, norm  # noqa: E402

UA = {'User-Agent': 'time-machine-research/1 (+https://github.com/jonfmalmberg/time-machine)'}
CACHE = os.path.join(ROOT, '.cache', 'hgm')
SITE = 'https://www.hindigeetmala.net/geetmala/binaca_geetmala_%d.php'
TODAY = time.strftime('%Y-%m-%d')


def get(url):
    os.makedirs(CACHE, exist_ok=True)
    p = os.path.join(CACHE, hashlib.sha256(url.encode()).hexdigest()[:24] + '.html')
    if os.path.exists(p):
        return open(p, encoding='utf-8').read()
    for attempt in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=40) as r:
                body = r.read().decode('utf-8', 'replace')
            break
        except Exception as e:  # noqa: BLE001
            if attempt == 2:
                print('fail', url, e); return ''
            time.sleep(5)
    time.sleep(1.2)
    open(p, 'w', encoding='utf-8').write(body)
    return body


def txt(s):
    return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', s))).strip()


def names(cell):
    return [txt(n) for n in re.findall(r'<span itemprop="name">(.*?)</span>', cell, re.S)]


def tracks(h):
    """The song blocks of one hindigeetmala.net list page: (number in the rank cell, fields, quote, quote2)."""
    out = []
    for tr in re.split(r'<tr itemprop="track"', h)[1:]:
        tr = tr.split('</table></td></tr>')[0]
        rank = re.search(r'<span class="song">(\d+)</span>', tr)
        title = re.search(r'itemprop="url"><span itemprop="name">(.*?)</span>', tr, re.S)
        tds = re.findall(r'<td class="w150[^"]*">(.*?)</td>', tr, re.S)
        if not (rank and title and len(tds) >= 6):
            print('row not read', txt(tr)[:80]); continue
        singers, md, actors, film_cell, lyr = names(tds[0]), names(tds[1]), txt(tds[2]), tds[3], names(tds[4])
        film = names(film_cell)
        fy = re.search(r'\((\d{4})\)', txt(film_cell))
        t, rk = txt(title.group(1)), int(rank.group(1))
        q2 = ' '.join(x for x in [' '.join(singers), ' '.join(md), actors, txt(film_cell)] if x)
        out.append((rk, {'title': t, 'artist': ', '.join(singers), 'film': film[0] if film else None,
                         'film_year': int(fy.group(1)) if fy else None, 'music_director': ', '.join(md),
                         'lyricist': ', '.join(lyr)}, '%d %s' % (rk, t), q2))
    return out


def pages_of(first, label):
    """Fetch page 1 and the rest it names ("<label> - Page 1 of N"); yield (url, page heading, html)."""
    n, pages = 1, 1
    while n <= pages:
        url = first + ('' if n == 1 else '?page=%d' % n)
        h = get(url)
        m = re.search(re.escape(label) + r' - Page \d+ of (\d+)', h or '')
        if not m:
            print('no list on', url); return
        pages = int(m.group(1))
        yield url, '%s - Page %d of %d' % (label, n, pages), h
        n += 1


def site_rows(year):
    out = []
    for url, heading, h in pages_of(SITE % year, 'Binaca Geetmala Annual List for Year %d' % year):
        page_text = norm(' '.join(text_of(h).split()))
        for rk, f, q1, q2 in tracks(h):
            rec = {'cc': 'IN', 'year': year, 'year_basis': "the list's year in the page heading", 'source': 'in-binaca-annual',
                   'kind': 'Binaca Geetmala annual list (year-end countdown)', 'rank': rk, 'weeks': None, **f,
                   'page': heading, 'url': url, 'quote': q1, 'quote2': q2, 'read': TODAY}
            rec['quote_on_page'] = norm(q1) in page_text and norm(q2) in page_text
            out.append(rec)
    return out


def topper_rows():
    out = []
    for url, heading, h in pages_of('https://www.hindigeetmala.net/geetmala/binaca_geetmala_topper.php', 'Binaca Geetmala Topper - 1953 to 1993'):
        page_text = norm(' '.join(text_of(h).split()))
        for yr, f, q1, q2 in tracks(h):
            rec = {'cc': 'IN', 'year': yr, 'year_basis': 'year in the rank cell', 'source': 'in-binaca-topper-hgm',
                   'kind': 'Binaca Geetmala top song of the year', 'rank': 1, 'weeks': None, **f,
                   'page': heading, 'url': url, 'quote': q1, 'quote2': q2, 'read': TODAY}
            rec['quote_on_page'] = norm(q1) in page_text and norm(q2) in page_text
            out.append(rec)
    return out


def wiki_rows():
    t = page_html('Binaca Geetmala')
    page_text = ' '.join(text_of(t).split())
    tab = [x for x in re.findall(r'<table.*?</table>', t, re.S) if 'Singer(s)' in x and 'Film' in x][0]
    out = []
    for tr in re.findall(r'<tr>(.*?)</tr>', tab, re.S):
        tds = re.findall(r'<td[^>]*>(.*?)</td>', tr, re.S)
        if len(tds) != 6:
            continue
        cells = [txt(re.sub(r'<sup.*?</sup>', '', c, flags=re.S)) for c in tds]
        y, song, film, md, lyr, sing = cells
        if not re.fullmatch(r'\d{4}', y):
            print('wiki row not read', cells); continue
        q = ' '.join(cells)
        out.append({'cc': 'IN', 'year': int(y), 'year_basis': 'year column in the table', 'source': 'in-binaca-topper',
                    'kind': 'Binaca Geetmala top song of the year', 'rank': 1, 'weeks': None, 'title': song, 'artist': sing,
                    'film': film, 'film_year': None, 'music_director': md, 'lyricist': lyr, 'page': 'Binaca Geetmala',
                    'url': 'https://en.wikipedia.org/wiki/Binaca_Geetmala', 'quote': q, 'quote2': None,
                    'section': 'Lists of top songs per year', 'read': TODAY, 'quote_on_page': norm(q) in norm(page_text)})
    return out


def main():
    years = [int(a) for a in sys.argv[1:]] or list(range(1953, 1984))
    rows = wiki_rows() + topper_rows()
    for y in years:
        r = site_rows(y)
        print(y, len(r), flush=True)
        rows += r
    json.dump(rows, open(os.path.join(HERE, 'rows.binaca.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
    print('records', len(rows), 'quote not on page', sum(not r['quote_on_page'] for r in rows))


if __name__ == '__main__':
    main()
