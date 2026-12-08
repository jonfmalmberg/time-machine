#!/usr/bin/env python3
"""Reader for Israel's annual Hebrew song parade (מצעד הפזמונים העברי השנתי).

1. English Wikipedia "Israeli Annual Hebrew Song Chart", table "Winners": the Song of the Year, 1969 to 2018.
   The song, its singer and its writers share one cell: «Title ( Hebrew title ) – Singer ( writers )».
2. Hebrew Wikipedia, seven pages "מצעד הפזמונים העברי השנתי (<Hebrew years>)", one per decade: the full parades.
   Each year is a heading «ה'תש"ל-1970»; under it come one or more parades, each introduced by a line naming the
   station («הדירוג של "קול ישראל" לשנה זו:», «המצעד השנתי של גלגלצ ו-ynet:»), then lists of entries
   «1. "Title" – Singer ( lyricist / composer )» (numbered by hand in <ul>, or by the browser in <ol>).
   A parade often runs over two lists side by side (1 to 10, 11 to 20): a list whose first number is not 1
   continues the parade before it.

Which parade a list belongs to is taken from the last line before it that names a station. Parades are filed as:
   il-reshet-gimel   Kol Yisrael / Reshet Gimel / Kan Gimel (public radio)
   il-galatz         Galei Tzahal / Galgalatz (army radio)
   il-other          any other named list (Media Forest, mako, Hitlist, Kan Moreshet ...): recorded with its label
   il-unlabelled     no line before the list names a station
Output: rows.israel.json (records in H38/H39's shape plus `label`, the line that names the parade, and
`hebrew_year`), and labels.israel.json (every label seen, per year, with the parade it was filed under).

  python3 work/2026-12-08-H41/read_israel.py
"""
import html, json, os, re, sys, time, urllib.parse
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(ROOT, 'tools'))
from wiki import page_html  # noqa: E402
from check_evidence import text_of, norm  # noqa: E402

TODAY = time.strftime('%Y-%m-%d')
DECADES = ['(ה\'תשכ"ג–ה\'תשכ"ט)', '(ה\'תש"ל–ה\'תשל"ט)', '(ה\'תש"ם–ה\'תשמ"ט)', '(ה\'תש"ן–ה\'תשנ"ט)',
           '(ה\'תש"ס–ה\'תשס"ט)', '(ה\'תש"ע–ה\'תשע"ט)', '(ה\'תש"ף ואילך)']
RG = re.compile(r'קול ישראל|רשת ג|כאן גימל|כאן ג\b|כאן ג\'')
GZ = re.compile(r'גלי צה"ל|גל"צ|גלגלצ|משלנו')
STOP = re.compile(r'נתונים סטטיסטיים|נתונים סיכומיים|מצעדי העשור|מצעד העשור|הערות שוליים|ראו גם|קישורים חיצוניים')


def txt(s):
    s = re.sub(r'<sup.*?</sup>', '', s, flags=re.S)
    s = re.sub(r'<style.*?</style>', '', s, flags=re.S)
    return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', s))).strip()


def url_of(title, lang):
    return 'https://%s.wikipedia.org/wiki/%s' % (lang, urllib.parse.quote(title.replace(' ', '_'), safe="()'\",:–"))


def series(label):
    if label is None:
        return 'il-unlabelled'
    if RG.search(label) and GZ.search(label):
        return 'il-other'
    return 'il-reshet-gimel' if RG.search(label) else 'il-galatz' if GZ.search(label) else 'il-other'


def label_of(el_text):
    """A line names a parade when it is short and ends in a colon, or begins with a short phrase and a colon."""
    t = re.sub(r'\[\s*\d+\s*\]', '', el_text).strip()
    m = re.match(r'^(.{2,90}?)\s*:', t)
    if m and not re.search(r'[.?]', m.group(1)):
        return m.group(1).strip()
    if len(t) <= 90 and not re.search(r'[.?](\s|$)', t):
        return t
    return None


ENTRY = re.compile(r'^(?:(\d+)\s*\.?\s*([א-ת])?\s*\.\s*)?(.+)$')
Q = '"״“”'


def split_entry(s):
    """«12א. "Title" – Singer ( lyricist / composer )»; the quote marks or the dash are missing on some lines."""
    m = ENTRY.match(s)
    num, tie, rest = m.groups()
    rest = rest.replace('\u200f', ' ').replace('\u200e', ' ')
    # a closing quote mark is one followed by the dash, a bracket or the end; a mark inside a word is a gershayim (נח"ל)
    q = re.match(r'^[%s]\s*(.+?)\s*[%s](?=\s*(?:[–—-]|\(|$|Live\b|\+|ו["״]|מתוך))\s*(?:\([^()]*\)\s*)?(?:[–—-]\s*)?(.+)$' % (Q, Q), rest)
    if not q:
        q = re.match(r'^[%s]?\s*(.+?)\s*[%s]?\s+[–—-]\s+(.+)$' % (Q, Q), rest)                   # unquoted, dash
    if not q:
        q = re.match(r'^[%s]\s*(.+?)\s*[%s]\s+([^–—-]+)$' % (Q, Q), rest)                       # quoted, no dash at all
    if not q:
        return None
    title, rest2 = q.group(1).strip(' ' + Q), q.group(2)
    lv = re.match(r'^Live\s*[–—-]\s*(.+)$', rest2)
    if lv:
        title, rest2 = title + ' Live', lv.group(1)
    perf = re.sub(r'\s*\((?:[^()]|\([^()]*\))*\)\s*$', '', rest2).strip() or rest2.strip()
    perf = perf.strip(' –—-' + Q)
    if perf.count(')') > perf.count('('):
        perf = perf.rstrip(' )')
    return (int(num) if num else None), tie, title, perf


def hebrew_rows():
    out, labels = [], []
    for d in DECADES:
        title = 'מצעד הפזמונים העברי השנתי ' + d
        h = page_html(title, 'he')
        url = url_of(title, 'he')
        page_text = norm(' '.join(text_of(h).split()))
        year = hy = None; prose = set()
        label = None; fresh = False; prev = None
        toks = re.finditer(r'<h([2-4])[^>]*>(.*?)</h\1>|<(ol|ul)(\s[^>]*)?>(.*?)</\3>|<(p|dt|dd|b)>(.*?)</\6>', h, re.S)
        for m in toks:
            if m.group(1):
                ht = txt(m.group(2))
                if STOP.search(ht):
                    year = None; continue
                y = re.search(r'^(ה\'.+?)-\s*(\d{4})$', ht)
                if y:
                    hy, year = y.group(1), int(y.group(2)); label = None; fresh = False; prev = None; prose = set()
                continue
            if year is None:
                continue
            if m.group(6):
                pt = txt(m.group(7))
                if RG.search(pt): prose.add('il-reshet-gimel')
                if GZ.search(pt): prose.add('il-galatz')
                lb = label_of(pt)
                if lb and fresh and label and not ('מצעד' in lb or RG.search(lb) or GZ.search(lb)):
                    label = label + ' — ' + lb               # a sub-line of the parade just named
                elif lb:
                    label, fresh = lb, True
                continue
            kind, attrs, body = m.group(3), m.group(4) or '', m.group(5)
            items = [txt(x) for x in re.findall(r'<li[^>]*>(.*?)</li>', body, re.S)]
            parsed = [split_entry(x) for x in items]
            if not items or sum(p is not None for p in parsed) < max(1, len(items) // 2):
                continue                                      # not a list of songs (names of singers, notes)
            start = re.search(r'start="(\d+)"', attrs)
            first = parsed[0][0] if kind == 'ul' and parsed[0] else (int(start.group(1)) if start else 1)
            if (first or 1) > 1 and not fresh and prev:       # second column of the same parade
                cur = prev
            else:
                cur = {'label': label if fresh else None, 'n': 0, 'id': len(labels)}
                labels.append({'year': year, 'hebrew_year': hy, 'label': cur['label'], 'source': series(cur['label']), 'page': title,
                               'stations_named_in_the_years_text_so_far': sorted(prose)})
            fresh = False; prev = cur
            for i, (it, p) in enumerate(zip(items, parsed)):
                if p is None:
                    out.append({'cc': 'IL', 'year': year, 'unread': it, 'page': title, 'url': url, 'label': cur['label']}); continue
                num, tie, t, perf = p
                rank = num if kind == 'ul' else (int(start.group(1)) if start else 1) + i
                quote = it
                rec = {'cc': 'IL', 'year': year, 'hebrew_year': hy,
                       'year_basis': 'the Gregorian year in the section heading (the parade closes the Hebrew year, broadcast on the eve of Rosh Hashanah)',
                       'source': series(cur['label']), 'label': cur['label'], 'parade': cur['id'],
                       'kind': 'Israeli annual Hebrew song parade', 'rank': rank, 'rank_tie': tie, 'weeks': None,
                       'title': t, 'artist': perf, 'page': title, 'url': url, 'quote': quote,
                       'quote_form': 'the list entry as the page shows it', 'read': TODAY}
                rec['quote_on_page'] = norm(quote) in page_text
                out.append(rec)
    return out, labels


def english_rows():
    title = 'Israeli Annual Hebrew Song Chart'
    h = page_html(title)
    page_text = norm(' '.join(text_of(h).split()))
    tab = [x for x in re.findall(r'<table.*?</table>', h, re.S) if 'Song of the Year' in x][0]
    out = []
    for tr in re.findall(r'<tr>(.*?)</tr>', tab, re.S):
        tds = [txt(c) for c in re.findall(r'<td[^>]*>(.*?)</td>', tr, re.S)]
        if len(tds) < 2 or not re.fullmatch(r'\d{4}', tds[0]):
            continue
        cell = tds[1]
        m = re.match(r'^(.+?)\s*(?:\(\s*([^()]*[א-ת][^()]*)\s*\))?\s*[–—-]\s*(.+?)\s*(?:\((?:[^()]|\([^()]*\))*\))?\s*$', cell)
        t, heb, singer = (m.group(1).strip(), m.group(2), m.group(3).strip()) if m else (cell, None, None)
        q = tds[0] + ' ' + cell
        out.append({'cc': 'IL', 'year': int(tds[0]), 'year_basis': 'year column in the table', 'source': 'il-songofyear-en',
                    'kind': 'Israeli Annual Hebrew Song Chart, Song of the Year', 'rank': 1, 'weeks': None,
                    'title': t, 'title_hebrew': heb.strip() if heb else None, 'artist': singer, 'page': title,
                    'url': 'https://en.wikipedia.org/wiki/Israeli_Annual_Hebrew_Song_Chart', 'quote': q,
                    'quote_form': 'year and the Song of the Year cell', 'section': 'Winners', 'read': TODAY,
                    'quote_on_page': norm(q) in page_text})
    return out


def main():
    rows = english_rows()
    heb, labels = hebrew_rows()
    rows += heb
    json.dump(rows, open(os.path.join(HERE, 'rows.israel.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
    json.dump(labels, open(os.path.join(HERE, 'labels.israel.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
    import collections
    print(collections.Counter(r.get('source', 'UNREAD') for r in rows))
    print('quote not on page', sum(1 for r in rows if r.get('quote_on_page') is False), 'unread', sum('unread' in r for r in rows))


if __name__ == '__main__':
    main()
