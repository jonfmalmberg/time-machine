#!/usr/bin/env python3
"""H40: number ones (and the Philippine monthly top tens) for the Czech Republic, Slovakia, Hungary, Uruguay,
the Philippines and Thailand, from the pages tools/wiki_charts.py cached in .cache/wiki/.

  python3 work/2026-12-07-H40/read.py          (from the repository root, after the tool has run on pages.json)

Uses the table reader and the year rule of wiki_charts_decade.py (this folder's copy of tools/wiki_charts.py):
a row's year is the year in its own date cell, else the year row above it in its table, else the page title.
Adds what the tool does not do, as work/2026-12-03-H39/read.py did:
  - which chart each table belongs to (by the page and the heading the table sits under); statistics tables
    ("Artists by total ...", "Most weeks ...") are left out;
  - one record per song per year per chart, with the weeks at number one: the page's own "Weeks" figure summed
    over the song's runs that began that year, or, where the page has no weeks column (Uruguay), the number of
    weekly rows;
  - the Philippine monthly top tens (kind `top ten`): rank from the table, year and month from the label above it;
  - a quote for each record copied from the rendered page text that tools/check_evidence.py reads.
Writes rows.all.json beside this file.
"""
import collections, html, json, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(ROOT, 'tools'))
import wiki_charts_decade as W                             # noqa: E402
from check_evidence import fetch, text_of, norm            # noqa: E402

READ = '2026-12-07'
MONTHS = 'January February March April May June July August September October November December'.split()

# chart of each table: (page test, heading test) -> (source id, kind); None = not a chart table
def chart_of(cc, page, h2, h3):
    if cc == 'CZ': return 'cz-radio-top100', 'Rádio Top 100 Oficiální (Czech Republic) weekly number one'
    if cc == 'SK': return 'sk-radio-top100', 'Rádio Top 100 Oficiálna (Slovakia) weekly number one'
    if cc == 'HU': return 'hu-radios-top40', 'Mahasz Rádiós Top 40 weekly number one'
    if cc == 'UY': return ('uy-monitor-latino', 'Monitor Latino Uruguay airplay weekly number one') if h2 == 'Chart history' else None
    if cc == 'TH': return 'th-official', 'Official Thailand Chart weekly number one'
    if page == 'Philippines Songs':
        return ('ph-songs', 'Billboard Philippines Songs weekly number one') if h2 == 'List of number-one songs' and re.fullmatch(r'20\d\d', h3 or '') else None
    # Philippines Hot 100 page
    if h2 == 'List of number-one singles': return 'ph-hot100', 'Philippines Hot 100 weekly number one'
    if h2 == 'Top Philippine Songs': return 'ph-top-philippine-songs', 'Top Philippine Songs weekly number one'
    if h2 == 'Monthly charts' and h3:
        return 'ph-monthly-' + re.sub(r'[^a-z]+', '-', h3.casefold()).strip('-'), 'Billboard Philippines monthly %s top ten' % h3
    if h2 == 'Defunct charts' and h3:
        return 'ph-' + re.sub(r'[^a-z0-9]+', '-', h3.casefold()).strip('-'), '%s (Billboard Philippines, defunct) weekly number one' % h3
    return None


def outline(h):
    """For each top-level wikitable: (last h2, last h3 since that h2, last 'hidden-title' label since that h3)."""
    out, depth, h2, h3, lab = [], 0, None, None, None
    txt = lambda s: html.unescape(re.sub(r'<[^>]+>', '', s)).replace('[edit]', '').strip()
    for m in re.finditer(r'<(/?)(table|h2|h3)\b([^>]*)>|<div class="hidden-title[^"]*"[^>]*>(.*?)</div>', h, re.S):
        if m.group(4) is not None:
            if depth == 0: lab = txt(m.group(4))
            continue
        close, tag, attrs = m.group(1), m.group(2), m.group(3)
        if tag == 'table':
            if close: depth -= 1; continue
            depth += 1
            if depth == 1 and 'wikitable' in attrs: out.append((h2, h3, lab))
        elif not close and depth == 0:
            end = h.find('</' + tag, m.end())
            t = txt(h[m.end():end])
            if tag == 'h2': h2, h3, lab = t, None, None
            else: h3, lab = t, None
    return out


def clean_title(t):
    """'"A" / "B"' -> ['A', 'B']; '"Title" (feat...)' -> ['Title']; a lone opening or closing quote mark is dropped."""
    t = re.sub(r'\[.*?\]', '', t).replace('“', '"').replace('”', '"').strip()
    t = re.sub(r'\s*[♦‡†§¶*^♪]+\s*$', '', t).strip()
    if t.count('"') < 2:
        t = t.replace('"', '').strip()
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
    a = re.sub(r'\s*[♦‡†§¶*^♪]+\s*$', '', a).strip()
    return a


def cached(title):
    p = os.path.join(W.CACHE, re.sub(r'[^\w.-]+', '_', title) + '.html')
    return open(p, encoding='utf-8').read() if os.path.exists(p) else None


def table_rows(cc, title, h):
    T = W.Tables(); T.feed(h)
    heads = outline(h)
    if len(heads) != len(T.tables):
        raise SystemExit('heading count %d differs from table count %d on %s' % (len(heads), len(T.tables), title))
    ty = re.search(r'(19|20)\d\d(?!s)', title)
    title_year = int(ty.group(0)) if ty else None
    out, problems, skipped = [], [], []
    for ti, (grid, (h2, h3, lab)) in enumerate(zip(T.tables, heads)):
        ch = chart_of(cc, title, h2, h3)
        head = next((r for r, th in grid if th), None)
        if not ch or not head:
            skipped.append((title, ti, h2, h3)); continue
        src, kind = ch
        hk = [re.sub(r'\[.*?\]', '', x).strip().casefold() for x in head]
        col = lambda *p: next((i for i, x in enumerate(hk) if any(re.match(q, x) for q in p)), None)
        c_title, c_artist = col(r'^(song|single|title)$'), col(r'^artist')
        c_date = col(r'^(issue date|reached number one|date)')
        c_weeks = col(r'^weeks')
        c_pos = col(r'^#$') if src.startswith('ph-monthly') else None
        c_ref = col(r'^ref')
        if c_title is None or c_artist is None or (c_date is None and c_pos is None):
            problems.append((title, ti, 'columns not recognised', head)); continue
        top10 = c_pos is not None
        month_year = None
        if top10:
            m = re.fullmatch(r'(%s) (20\d\d)' % '|'.join(MONTHS), lab or '')
            if not m: problems.append((title, ti, 'no month label', lab)); continue
            month_year = (m.group(1), int(m.group(2)))
        section_year = None
        for r, th in grid:
            if th:
                y = W.year_row(r)
                if y: section_year = y
                continue
            if r[c_title] == r[c_artist]:
                problems.append((title, ti, 'a note spanning the table, not a song', r[c_title][:80])); continue
            date = r[c_date].strip() if c_date is not None else None
            if top10:
                year, basis = month_year[1], 'month label above the table'
            else:
                year, basis = W.row_year(date, section_year, title_year)
            if not year:
                problems.append((title, ti, 'no year', r)); continue
            order = [i for i in range(len(r)) if i != c_ref and r[i].strip() and (i == 0 or r[i] != r[i - 1])]
            cells = [re.sub(r'\[.*?\]', '', r[i]).strip() for i in order]
            out.append(dict(src=src, kind=kind, top10=top10, year=year, year_basis=basis, date=date, month=month_year[0] if top10 else None,
                            pos=int(r[c_pos]) if top10 and re.fullmatch(r'\d+', r[c_pos].strip()) else None,
                            title_cell=r[c_title], artist_cell=r[c_artist], cells=cells,
                            core=[re.sub(r'\[.*?\]', '', r[i]).strip() for i in sorted(x for x in (c_date, c_pos, c_title, c_artist) if x is not None)],
                            pair=[re.sub(r'\[.*?\]', '', r[i]).strip() for i in sorted((c_title, c_artist))],
                            weeks_given=r[c_weeks].strip() if c_weeks is not None else None, table=ti, heading=' / '.join(x for x in (h2, h3, lab) if x)))
    return out, problems, skipped


def date_key(d, year):
    """'December 15, 2009', 'December 15', '15 December 2009' -> (year, month, day), to join a run printed on two pages."""
    m = re.search(r'(%s)' % '|'.join(MONTHS), d or '')
    dd = re.search(r'\b(\d{1,2})\b', re.sub(r'\b(19|20)\d\d\b', '', d or ''))
    return (year, MONTHS.index(m.group(1)) + 1 if m else None, int(dd.group(1)) if dd else None)


def main():
    pages = json.load(open(os.path.join(HERE, 'pages.json'), encoding='utf-8'))
    recs, problems, skipped, missing, texts = [], [], [], [], {}
    byk = collections.OrderedDict()
    for cc, titles in pages.items():
        for title in titles:
            h = cached(title)
            if h is None: missing.append(title); continue
            url = 'https://en.wikipedia.org/wiki/' + W.urllib.parse.quote(title.replace(' ', '_'))
            rows, pr, sk = table_rows(cc, title, h)
            problems += pr; skipped += sk
            if url not in texts:
                m, body = fetch(url)
                texts[url] = norm(text_of(body)) if body else ''
            for r in rows:
                a = clean_artist(r['artist_cell'])
                for t in clean_title(r['title_cell']):
                    if not t or not a: problems.append((title, 'empty title or artist', r['cells'])); continue
                    k = (cc, r['src'], r['year'], r['month'], t.casefold(), a.casefold())
                    e = byk.get(k)
                    if e is None:
                        e = byk[k] = dict(cc=cc, first=r, title=t, artist=a, page=title, url=url, runs={}, n=0, weeks=0, weeks_ok=True, weeks_raw=[], pages={title})
                    e['pages'].add(title)
                    dk = date_key(r['date'], r['year']) if r['date'] else ('row', len(e['runs']))
                    if dk in e['runs'] and not r['top10']:
                        continue                                    # the same run printed again (end of one decade page, start of the next)
                    e['runs'][dk] = r['date']; e['n'] += 1
                    if r['weeks_given'] is not None:
                        e['weeks_raw'].append(r['weeks_given'])
                        if re.fullmatch(r'\d+', r['weeks_given']): e['weeks'] += int(r['weeks_given'])
                        else: e['weeks_ok'] = False
    for k, e in byk.items():
        f = e['first']
        nraw = texts[e['url']]
        tc = re.sub(r'\[.*?\]', '', f['title_cell']).strip()
        forms = [('the row, cells in page order', ' '.join(f['cells'])), ('date, title and artist in page order', ' '.join(f['core'])),
                 ('title and artist in page order', ' '.join(f['pair'])), ('title', tc)]
        quote, qf = None, None
        for name, s in forms:
            s = re.sub(r'\s+', ' ', s).strip()
            if norm(s) and norm(s) in nraw: quote, qf = s, name; break
        if f['top10']:
            weeks, wb = None, None
        elif f['weeks_given'] is not None:
            weeks, wb = (e['weeks'] if e['weeks_ok'] else None), 'the page\'s weeks at number one, summed over runs that began this year'
        else:
            weeks, wb = e['n'], 'weekly rows on the page'
        recs.append(dict(cc=e['cc'], year=f['year'], year_basis=f['year_basis'], source=f['src'], kind=f['kind'] if not f['top10'] else f['kind'],
                         rank=f['pos'] if f['top10'] else 1, weeks=weeks, weeks_basis=wb if weeks is not None or f['top10'] else 'not a number on the page: ' + ' + '.join(e['weeks_raw']),
                         dates=[d for d in e['runs'].values() if d] if not f['top10'] else ['%s %d' % (f['month'], f['year'])],
                         title=e['title'], title_on_page=tc, artist=e['artist'], page=e['page'], url=e['url'],
                         quote=quote, quote_form=qf, section=f['heading'], read=READ))
    json.dump(recs, open(os.path.join(HERE, 'rows.all.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
    print('records', len(recs), 'no quote', sum(1 for r in recs if not r['quote']), 'pages missing', missing)
    print(collections.Counter(r['quote_form'] for r in recs))
    print(collections.Counter(r['source'] for r in recs))
    for s in skipped: print('table left out:', s)
    for p in problems[:40]: print('problem:', p)


if __name__ == '__main__':
    main()
