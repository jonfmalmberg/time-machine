"""Turns the rows of a chart page (wiki.py) into clean candidates: country, year, kind of chart, position or weeks.
Nothing is guessed: a page whose country cannot be read from its title, or that measures part of the public only
(R&B, country, dance: DECISIONS.md D7), is left out and counted."""

import collections, json, os, re

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
NAMES = {
    c['name'].casefold(): c['id']
    for c in json.load(open(os.path.join(ROOT, 'data', 'countries.json'), encoding='utf-8'))
}
NAMES.update(
    {
        'flanders': 'BE',
        'wallonia': 'BE',
        'czech republic': 'CZ',
        'u.s.': 'US',
        'uk': 'GB',
        'south korea': 'KR',
        'russia': 'RU',
        'turkey': 'TR',
    }
)
NOT_ARTISTS = {
    'no release',
    'various artists',
    'various',
    'compilation',
    'varios',
    'varios artistas',
    'multi-interprètes',
    'artistes variés',
    'n/a',
    'tba',
    '—',
    '-',
    'none',
    'unknown',
}
SUBSET = re.compile(
    r'R&B|country|rock|dance|Latin|adult|rap|hip|Christian|club|alternative|digital|airplay|streaming', re.I
)


def place(page):
    m = re.search(r'\(([^)]+)\)\s*$', page)
    if m:
        return NAMES.get(m.group(1).strip().casefold())
    m = re.search(r' in (?:the )?([A-Z][\w .]+?)(?: \(|$)', page)
    if m and m.group(1).strip().casefold() in NAMES:
        return NAMES[m.group(1).strip().casefold()]
    if re.match(r'Billboard|List of (Billboard|Hot 100)', page):
        return 'US'
    if 'Oricon' in page:
        return 'JP'
    if re.match(r'List of UK ', page):
        return 'GB'
    return None


MONTHS = {
    m: i + 1 for i, m in enumerate(['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'])
}
DATE = re.compile(r'(\d{1,2})\s+([A-Za-z]{3})[a-z]*\.?\b|\b([A-Za-z]{3})[a-z]*\.?\s+(\d{1,2})\b')


def week_index(d):
    """Where in its year a row's date falls, in weeks from 1: from a date ('5 October', 'May 27') or a week number ('40', 'Week 6')."""
    if not d:
        return None
    m = re.fullmatch(r'\s*(?:week\s*)?(\d{1,2})\s*', d, re.I)
    if m:
        return int(m.group(1)) if 1 <= int(m.group(1)) <= 53 else None
    m = DATE.search(d)
    if not m:
        return None
    day, mon = (m.group(1), m.group(2)) if m.group(1) else (m.group(4), m.group(3))
    mon = MONTHS.get(mon.lower())
    if not mon or not 1 <= int(day) <= 31:
        return None
    return ((mon - 1) * 30.44 + int(day)) / 7 + 1


def reigns(R):
    """Weeks at number one for each row of a number-one page, from the gap to the next row's date (the last row runs
    to the end of the year). Only for a page where every row has a place in the year and the places never go backwards:
    otherwise nothing is worked out for that page."""
    by = collections.defaultdict(list)
    for i, r in enumerate(R):
        if not r['pos']:
            by[r['page']].append(i)
    out = {}
    for page, ix in by.items():
        if re.search(r'\d{4}s', page):
            continue  # a decade page: dates restart each year
        w = [week_index(R[i].get('date')) for i in ix]
        if any(x is None for x in w) or any(b < a for a, b in zip(w, w[1:])) or len(ix) < 3:
            continue
        for k, i in enumerate(ix):
            out[i] = max(1, round((w[k + 1] if k + 1 < len(w) else 53.2) - w[k]))
    return out


def candidates(R):
    out, seen, skip = [], {}, collections.Counter()
    weeks = reigns(R)
    for ri, r in enumerate(R):
        # footnote marks the pages hang on a title or an artist ("Title" ♦, Artist ‡) are not part of the name
        for f in ('title', 'artist'):
            v = re.sub(r'\s*[♦‡†§¶◁▷⁂*^]+\s*$', '', r[f]).strip()
            v = re.sub(r'["“”]\s*$', '', v).strip() if v.count('"') + v.count('“') + v.count('”') == 1 else v
            if v != r[f]:
                skip['(cleaned a footnote mark, kept)'] += 1
                r[f] = v
        if not r['title'] or not r['artist']:
            skip['empty after cleaning'] += 1
            continue
        # a row that is a remark, not a song ("No charts exist for 34 weeks due to a strike.", "Various Artists", "No release")
        af, tf = r['artist'].casefold().strip(), r['title'].casefold().strip()
        if (
            af in NOT_ARTISTS
            or tf in NOT_ARTISTS
            or (af.endswith('.') and len(af.split()) >= 4)
            or re.match(r'no (chart|release|single)', tf)
            or re.match(r'no (chart|release|single)', af)
        ):
            skip['a remark or placeholder, not a song'] += 1
            continue
        # The reader takes a title cell as one title. Three cases where it is not, read from the stray quote marks:
        t = r['title'].replace('“', '"').replace('”', '"')
        if re.search(
            r'"\s*(?:\([^)]*\)|\*)?\s*,\s*"', t
        ):  # a list of several titles: the page's by-artist summary table
            skip['several titles in one cell (a by-artist table)'] += 1
            continue
        parts = (
            [x for x in re.split(r'"\s*(?:/\s*)+"', t)] if '"' in t else [t]
        )  # "A" / "B": a double A-side is two songs
        clean = []
        for x in parts:
            m = re.search(r'""|"\s*\(', x)  # Title" (kana; reading) "Translation: the title ends at that quote
            if m:
                x = x[: m.start()]
            if x.count('"') % 2:
                x = x[: x.index('"')]  # Title" (#2), Title" (lit. ...): what follows the closing quote is a note
            x = x.strip().rstrip('(/ ').strip()
            if x:
                clean.append(x)
        if not clean:
            skip['empty after cleaning'] += 1
            continue
        if len(clean) > 1 or clean[0] != r['title']:
            skip['(title cleaned or double A-side split, kept)'] += 1
        cc = place(r['page'])
        if not cc:
            skip['no country: ' + re.sub(r'\d{4}', 'YYYY', r['page'])] += 1
            continue
        if SUBSET.search(re.sub(r'\([^)]*\)', '', r['page'])):
            skip['subset chart: ' + re.sub(r'\d{4}', 'YYYY', r['page'])] += 1
            continue
        if not r['year']:
            skip['no year'] += 1
            continue
        year = r['year']
        if re.search(r'\d{4}s', r['page']):  # a page for a whole decade: the row's own date must name the year
            m = re.search(r'(19|20)\d\d', r.get('date') or '')
            if not m:
                skip['decade page, year not in the row: ' + re.sub(r'\d{4}', 'YYYY', r['page'])] += 1
                continue
            year = int(m.group(0))
        kind = 'year-end' if r['pos'] else 'top ten' if re.search(r'top[- ]ten', r['page'], re.I) else 'number one'
        for ti in clean:
            k = (cc, year, r['artist'].casefold(), ti.casefold())
            if k in seen:  # the same song led twice in a year: keep the first row, add the weeks
                if ri in weeks and 'weeks' in seen[k]:
                    seen[k]['weeks'] += weeks[ri]
                continue
            seen[k] = rec = {}
            out.append(rec)
            rec.update(
                {
                    'cc': cc,
                    'year': year,
                    'kind': kind,
                    'pos': r['pos'],
                    'date': r['date'],
                    'title': ti,
                    'artist': r['artist'],
                    'page': r['page'],
                    'url': r['url'],
                },
                **({'weeks': weeks[ri]} if ri in weeks else {}),
            )
    return out, skip
