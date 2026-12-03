#!/usr/bin/env python3
"""H39: weekly number ones of the Dutch Top 40 and VG-lista (Norway), from the pages tools/wiki_charts.py cached.

  python3 work/2026-12-03-H39/read.py          (from the repository root, after tools/wiki_charts.py has run)

Uses the table reader of tools/wiki_charts.py (its Tables class, on the same cached page HTML in .cache/wiki/),
and adds what the tool does not do:
  - one record per song per year with the number of weeks it led (the tool keeps only the first of a run of weeks),
  - the year of a Norwegian row from its own date or, where the date has no year, from the year heading of
    the section the table sits under (the tool gives these rows no year, or the decade's first year),
  - a quote for each record copied from the rendered page text that tools/check_evidence.py reads.
Writes rows.all.json (every record, with a `quote_form` saying which cells the quote is made of) beside this file.
"""
import collections, html, json, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, os.path.join(ROOT, 'tools'))
import wiki_charts as W                                    # noqa: E402
from check_evidence import fetch, text_of, norm            # noqa: E402

READ = '2026-12-03'
MONTHS = 'January February March April May June July August September October November December'.split()


def clean_title(t):
    """'"A" / "B"' -> ['A', 'B']; '"Title" (lit. ...)' -> ['Title']; footnote marks dropped."""
    t = re.sub(r'\[.*?\]', '', t).replace('“', '"').replace('”', '"').strip()
    t = re.sub(r'\s*[♦‡†§¶*^]+\s*$', '', t).strip()
    if '"' not in t:
        return [t] if t else []
    out = []
    for part in re.split(r'"\s*/\s*"', t):
        part = part.strip()
        if part.startswith('"'): part = part[1:]
        if '"' in part: part = part[:part.index('"')]
        part = part.strip()
        if part: out.append(part)
    return out


def clean_artist(a):
    a = re.sub(r'\[.*?\]', '', a).strip()
    a = re.sub(r'\s*[♦‡†§¶*^]+\s*$', '', a).strip()
    if a.count('"') == 2 and a.startswith('"') and a.endswith('"'): a = a[1:-1].strip()
    return a


def headings_before_tables(h):
    """For each top-level wikitable in the page HTML, the text of the last h2/h3 heading before it."""
    out, depth, last = [], 0, None
    for m in re.finditer(r'<(/?)(table|h2|h3)\b([^>]*)>(.*?)(?=<)', h, re.S):
        close, tag, attrs = m.group(1), m.group(2), m.group(3)
        if tag == 'table':
            if close: depth -= 1; continue
            depth += 1
            if depth == 1 and 'wikitable' in attrs: out.append(last)
        elif not close and depth == 0:
            end = h.find('</' + tag, m.end())
            last = html.unescape(re.sub(r'<[^>]+>', '', h[m.start():end])).strip()
    return out


def year_of_date(d):
    m = re.search(r'\b(19|20)\d\d\b', d or '')
    return int(m.group(0)) if m else None


def pages():
    t = json.load(open(os.path.join(HERE, 'pages.json'), encoding='utf-8'))
    return [p for v in t.values() for p in v]


def cached(title):
    p = os.path.join(W.CACHE, re.sub(r'[^\w.-]+', '_', title) + '.html')
    return open(p, encoding='utf-8').read() if os.path.exists(p) else None


def weekly_rows(title, h):
    """Every week row of every chart table on the page: dict(year, date, week, title_cell, artist_cell, weeks_given, table)."""
    T = W.Tables(); T.feed(h)
    heads = headings_before_tables(h)
    if len(heads) != len(T.tables):
        raise SystemExit('heading count differs from table count on ' + title)
    ty = re.search(r'(19|20)\d\d(?!s)', title)
    title_year = int(ty.group(0)) if ty and not re.search(r'\d{4}s', title) else None
    out, problems = [], []
    for ti, (grid, head_text) in enumerate(zip(T.tables, heads)):
        head = next((r for r, th in grid if th), None)
        if not head: continue
        hk = [re.sub(r'\[.*?\]', '', x).strip().casefold() for x in head]
        def col(*pats):
            return next((i for i, x in enumerate(hk) if any(re.match(p, x) for p in pats)), None)
        c_title = col(r'^(song|single|song title|title)$')
        c_artist = col(r'^artist')
        c_date = col(r'^(issue date|publ\. date|reached number one|date|chart date)')
        c_week = col(r'^week$')
        c_weeks = col(r'^weeks at')
        if c_title is None or c_artist is None or c_date is None:
            continue
        hy = re.fullmatch(r'(19|20)\d\d', (head_text or '').strip())
        head_year = int(hy.group(0)) if hy else None
        for r, th in grid:
            if th or len(r) <= max(c_title, c_artist, c_date): continue
            date = r[c_date].strip()
            week = r[c_week].strip() if c_week is not None else None
            # the year is the year of the issue date, also for a week 53 issued on 1 January (2016 and 2021 tables)
            of = None
            if year_of_date(date):
                year, basis = year_of_date(date), 'date on the page'
            elif title_year:
                year, basis = title_year, 'page title'
            elif head_year:
                year, basis = head_year, 'section heading'
            else:
                problems.append((title, ti, r)); continue
            if head_year and year_of_date(date) and year != head_year and not of:
                basis += ' (differs from the section heading %d)' % head_year
            order = sorted([i for i in (c_week, c_date, c_title, c_artist, c_weeks) if i is not None])
            cells = [re.sub(r'\[.*?\]', '', r[i]).strip() for i in order]
            out.append(dict(year=year, year_basis=basis, date=date, week=week, title_cell=r[c_title], artist_cell=r[c_artist], cells=cells,
                            core=[re.sub(r'\[.*?\]', '', r[i]).strip() for i in sorted(x for x in (c_date, c_title, c_artist))],
                            pair=[re.sub(r'\[.*?\]', '', r[i]).strip() for i in sorted((c_title, c_artist))],
                            weeks_given=r[c_weeks].strip() if c_weeks is not None else None, table=ti, heading=head_text))
    return out, problems


def main():
    recs, problems, missing = [], [], []
    texts = {}
    for title in pages():
        h = cached(title)
        if h is None: missing.append(title); continue
        url = 'https://en.wikipedia.org/wiki/' + W.urllib.parse.quote(title.replace(' ', '_'))
        cc = 'NO' if 'Norway' in title else 'NL'
        rows, pr = weekly_rows(title, h)
        problems += pr
        if url not in texts:
            m, body = fetch(url)
            texts[url] = (text_of(body) if body else '')
        raw = texts[url]; nraw = norm(raw)
        byk = collections.OrderedDict()
        for r in rows:
            for t in clean_title(r['title_cell']):
                a = clean_artist(r['artist_cell'])
                if not t or not a: continue
                if re.match(r'no (top 40|chart|release|single)', t.casefold()) or re.match(r'no (top 40|chart|release|single)', a.casefold()):
                    problems.append((title, 'placeholder row, not a song', r['date'], t)); continue
                k = (r['year'], t.casefold(), a.casefold())
                if k not in byk:
                    byk[k] = dict(first=r, title=t, artist=a, n=0, given=0, dates=[], weeks_list=[], seen_cells=[])
                e = byk[k]; e['n'] += 1; e['dates'].append(r['date'])
                if r['week']: e['weeks_list'].append(r['week'])
                if r['weeks_given'] and re.fullmatch(r'\d+', r['weeks_given']): e['given'] += int(r['weeks_given'])
        for (year, _, _), e in byk.items():
            f = e['first']
            # quote: the row's own text as the rendered page shows it; the first form found on the page is used
            tc = re.sub(r'\[.*?\]', '', f['title_cell']).strip(); ac = re.sub(r'\[.*?\]', '', f['artist_cell']).strip()
            forms = [('the row, cells in page order', ' '.join(f['cells'])), ('date, title and artist in page order', ' '.join(f['core'])),
                     ('title and artist in page order', ' '.join(f['pair']))]
            forms.append(('title', tc))
            quote, qf = None, None
            for name, s in forms:
                s = re.sub(r'\s+', ' ', s).strip()
                if norm(s) and norm(s) in nraw: quote, qf = s, name; break
            weeks = e['given'] if (cc == 'NO' and f['week'] is None) else e['n']
            recs.append(dict(cc=cc, year=year, year_basis=f['year_basis'], source='nl-top40' if cc == 'NL' else 'no-vglista',
                             kind=('Dutch Top 40' if cc == 'NL' else 'VG-lista') + ' weekly number one', rank=1, weeks=weeks,
                             dates=e['dates'] if f['week'] is None else ['week ' + w for w in e['weeks_list']],
                             title=e['title'], title_on_page=tc, artist=e['artist'], page=title, url=url,
                             quote=quote, quote_form=qf, section=f['heading'], read=READ))
    json.dump(recs, open(os.path.join(HERE, 'rows.all.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
    print('records', len(recs), 'no quote', sum(1 for r in recs if not r['quote']), 'pages missing', missing)
    print(collections.Counter(r['quote_form'] for r in recs))
    for p in problems[:20]: print('no year:', p)


if __name__ == '__main__':
    main()
