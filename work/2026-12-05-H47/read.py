#!/usr/bin/env python3
"""H47: VG-lista (Norway) before October 1994, from the pages fetch.py cached.

  python3 work/2026-12-05-H47/read.py          (from the repository root, after fetch.py)

Reads:
  - the Norwegian Wikipedia list of every VG-lista number one since October 1958
    ("Liste over førsteplasser på den norske singellisten"): one row per run at number one, with the first and
    last week as year–week and the weeks at number one. Rows whose run starts before week 41 of 1994 are taken:
    from week 41 of 1994 the English number-one list read in H39 takes over.
  - the English pages "VG-lista 1958" to "VG-lista 1963": the "Top singles of <year>" table on each (singles that
    entered the chart that year, ranked by points), written to rows.points.json.
  - the English number ones (1958 to 1962 week tables, the 1963 list, "VG-lista 1964 to 1994"), used only to
    compare with the Norwegian list (comparison.json); no rows are made from them.
Writes rows.no1.json, rows.points.json (both before checking) and comparison.json beside this file.
"""
import collections, datetime, html, json, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, os.path.join(ROOT, 'tools')); sys.path.insert(0, HERE)
import wiki_charts as W                                    # noqa: E402
from check_evidence import fetch, text_of, norm            # noqa: E402
from fetch import parse_html, url_of                       # noqa: E402

READ = '2026-12-05'
NO_PAGE = 'Liste over førsteplasser på den norske singellisten'
CUT = (1994, 41)            # H39's rows start with the chart of 10 October 1994, week 41


def iso_weeks(y):
    return datetime.date(y, 12, 28).isocalendar()[1]          # 52 or 53


def yw(s):
    m = re.fullmatch(r'(\d{4})\s*[–-]\s*(\d{1,2})', s.strip())
    return (int(m.group(1)), int(m.group(2))) if m else None


def span_by_year(a, b):
    """Calendar weeks from year-week a to year-week b, inclusive, counted per year (ISO week numbers)."""
    out = collections.OrderedDict(); y, w = a
    while (y, w) <= b:
        out[y] = out.get(y, 0) + 1
        w += 1
        if w > iso_weeks(y): y, w = y + 1, 1
    return out


def page_text(url):
    m, body = fetch(url)
    return norm(text_of(body)) if body else ''


def quote_for(forms, ntext):
    for name, s in forms:
        s = re.sub(r'\s+', ' ', s).strip()
        if norm(s) and norm(s) in ntext: return s, name
    return None, None


def number_ones():
    h = parse_html('no.wikipedia.org', NO_PAGE)
    T = W.Tables(); T.feed(h)
    grid = max(T.tables, key=len)
    head = [c.casefold() for c in grid[0][0]]
    ca, ct, cf, cto, cu = (head.index(x) for x in ('artist', 'tittel', 'fra uke', 'til uke', 'uker'))
    url = url_of('no.wikipedia.org', NO_PAGE); ntext = page_text(url)
    runs, problems = [], []
    for r, th in grid[1:]:
        if th: continue
        a, b = yw(r[cf]), yw(r[cto])
        if not a or not b: problems.append(('week not read', r)); continue
        if a >= CUT: continue
        t = r[ct].strip(); re_entry = bool(re.search(r'\(re\)\s*$', t))
        title = re.sub(r'\s*\(re\)\s*$', '', t).strip().strip('«»').strip()
        m = re.match(r'\s*(\d+)', r[cu])
        # a double A-side is written «A»/«B»: one record per side, as tools/chart_rows.py does («A/B» stays one title)
        for side in re.split(r'»\s*/\s*«', title):
            runs.append(dict(artist=r[ca].strip(), title=side.strip(), title_on_page=t, start=a, end=b, re_entry=re_entry,
                             double_a_side=side != title, weeks_on_page=r[cu].strip(), weeks_page_n=int(m.group(1)) if m else None,
                             cells=[r[ca], r[ct], r[cf], r[cto], r[cu]]))
    # per song: do the calendar weeks of all its runs add up to the page's weeks? (the page gives the song's total
    # on every run of a re-entered song; weeks with no chart, at Easter and Christmas, make the span longer)
    song_runs = collections.defaultdict(list)
    for x in runs: song_runs[(norm(x['title']), norm(x['artist']))].append(x)
    agree = {}
    for k, xs in song_runs.items():
        span = sum(sum(span_by_year(x['start'], x['end']).values()) for x in xs)
        agree[k] = (span, xs[0]['weeks_page_n'], span == xs[0]['weeks_page_n'])
    recs = collections.OrderedDict()
    for x in runs:
        k = (norm(x['title']), norm(x['artist']))
        for y, n in span_by_year(x['start'], x['end']).items():
            key = (y,) + k
            if key not in recs:
                q, qf = quote_for([('the row, cells in page order', ' '.join(x['cells'])),
                                   ('artist, title, first and last week', ' '.join(x['cells'][:4])),
                                   ('artist and title', ' '.join(x['cells'][:2]))], ntext)
                span, pg, ok = agree[k]
                recs[key] = dict(cc='NO', year=y, year_basis='week numbers on the page (year–week)', source='no-vglista',
                                 kind='VG-lista weekly number one', rank=1, weeks=0, dates=[],
                                 title=x['title'], title_on_page=x['title_on_page'], artist=x['artist'], page=NO_PAGE, url=url,
                                 quote=q, quote_form=qf, section='Førsteplasser gjennom tidene',
                                 weeks_on_page=x['weeks_on_page'], weeks_span_all_runs=span, weeks_agree=ok, read=READ)
            e = recs[key]; e['weeks'] += n
            e['dates'].append('%d–%02d to %d–%02d' % (x['start'] + x['end']))
    return list(recs.values()), runs, problems


def points_tables():
    out = []
    for y in range(1958, 1964):
        title = 'VG-lista %d' % y; url = url_of('en.wikipedia.org', title); ntext = page_text(url)
        h = parse_html('en.wikipedia.org', title)
        T = W.Tables(); T.feed(h)
        for grid in T.tables:
            head = [c.casefold() for c in grid[0][0]]
            if 'points' not in head: continue
            cp, ca, ct, ch, cpt = (head.index(x) for x in ('position', 'artist', 'song title', 'highest position', 'points'))
            for r, th in grid[1:]:
                if th: continue
                t = r[ct].strip(); tc = t.strip('"').strip()
                q, qf = quote_for([('the row, cells in page order', ' '.join(r[:5])), ('artist and title', r[ca] + ' ' + t)], ntext)
                out.append(dict(cc='NO', year=y, year_basis='page title: the year the single entered the chart', source='no-vglista-entries',
                                kind='VG-lista singles that entered in the year, ranked by chart points over their whole run', rank=int(r[cp]),
                                weeks=None, peak=int(r[ch]) if r[ch].isdigit() else r[ch], points=int(r[cpt]) if r[cpt].isdigit() else r[cpt],
                                title=tc, title_on_page=t, artist=r[ca].strip(), page=title, url=url, quote=q, quote_form=qf,
                                section='Top singles of %d' % y, read=READ))
    return out


def english_number_ones():
    """Year -> list of (artist, title, weeks text) as the English pages give them."""
    by = collections.defaultdict(list)
    for y in range(1958, 1963):
        h = parse_html('en.wikipedia.org', 'VG-lista %d' % y)
        T = W.Tables(); T.feed(h)
        for grid in T.tables:
            if not grid or 'week' != grid[0][0][0].casefold(): continue
            seen = set()
            for r, th in grid:
                if th: continue
                k = (r[1], r[2].strip('"'))
                if k in seen: continue
                seen.add(k); by[y].append((r[1], r[2].strip('"'), r[4]))
    for title in ('VG-lista 1963', 'VG-lista 1964 to 1994'):
        h = parse_html('en.wikipedia.org', title)
        for m in re.finditer(r'<h2[^>]*>(.*?)</h2>(.*?)(?=<h2|$)', h, re.S):
            yy = re.search(r'(19\d\d)', re.sub(r'<[^>]+>', '', m.group(1)))
            if not yy: continue
            for li in re.findall(r'<li>(.*?)</li>', m.group(2), re.S):
                s = html.unescape(re.sub(r'<[^>]+>', '', li)).strip()
                mm = re.match(r'(.*?)\s+[-–]\s+"(.*)"\s*\((\d+) weeks?\)', s)
                if mm: by[int(yy.group(1))].append((mm.group(1), mm.group(2), mm.group(3)))
                else: by[int(yy.group(1))].append((None, s, None))
    return by


def compare(runs, en):
    """Per year in which a run started: songs on one list and not the other (titles compared after norm)."""
    no = collections.defaultdict(list)
    for x in runs:
        if not x['re_entry']: no[x['start'][0]].append((x['artist'], x['title'], x['weeks_on_page']))
    out = []
    for y in sorted(set(no) | set(en)):
        a = {norm(t): (ar, t, w) for ar, t, w in no.get(y, [])}
        b = {norm(t): (ar, t, w) for ar, t, w in en.get(y, [])}
        only_no = [a[k] for k in a if k not in b]; only_en = [b[k] for k in b if k not in a]
        weeks_differ = [dict(title=a[k][1], no=a[k][2], en=b[k][2]) for k in a if k in b and b[k][2] and re.match(r'\d+', a[k][2] or '') and re.match(r'\d+', a[k][2]).group(0) != b[k][2]]
        out.append(dict(year=y, no_songs=len(a), en_songs=len(b), only_no=only_no, only_en=only_en, weeks_differ=weeks_differ))
    return out


def main():
    recs, runs, problems = number_ones()
    pts = points_tables()
    comp = compare(runs, english_number_ones())
    for name, data in (('rows.no1.json', recs), ('rows.points.json', pts)):
        with open(os.path.join(HERE, name), 'w', encoding='utf-8') as f:
            f.write('[\n' + ',\n'.join(json.dumps(r, ensure_ascii=False) for r in data) + '\n]\n')
    json.dump(comp, open(os.path.join(HERE, 'comparison.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print('runs', len(runs), 'records', len(recs), 'no quote', sum(1 for r in recs if not r['quote']),
          'weeks disagree', sum(1 for r in recs if not r['weeks_agree']), 'problems', problems[:5])
    print('points rows', len(pts), 'no quote', sum(1 for r in pts if not r['quote']))
    print(collections.Counter(r['quote_form'] for r in recs + pts))


if __name__ == '__main__':
    main()
