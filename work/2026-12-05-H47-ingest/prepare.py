#!/usr/bin/env python3
"""Prepare H47's Norwegian number ones (1958 to week 40 of 1994) for tools/ingest_charts.py (lead, 5 Dec; decision D61).

  python3 work/2026-12-05-H47-ingest/prepare.py      writes chart.rows.json and chart.check.json next to this file

- Only `chart.rows.json` (weekly number ones). The "Top singles of <year>" tables of 1958 to 1963 are left out: a song is
  listed under the year it entered and its points include later years, so they are not lists of a year.
- Weeks: H47's ISO split of a run that crosses New Year is kept (the same rule as H39, D56: the date on the chart decides
  the year). 14 runs differ from the page's total by one or two weeks; that only moves a song's place in a year's order.
- Credits: the Norwegian page writes "og" for "&" and "med" for "featuring" (the page says so). They are written in the
  English form so that the artists match the rest of the data; "og hans orkester" ("and his orchestra") is left as it is.
  The check below is H47's check on the page's own credit.
"""
import json, os, re
H = os.path.dirname(os.path.abspath(__file__)); SRC = os.path.join(os.path.dirname(H), '2026-12-05-H47')
eng = lambda a: a if ' og hans ' in a else re.sub(r' med ', ' feat. ', re.sub(r' og ', ' & ', a))
rows = json.load(open(os.path.join(SRC, 'chart.rows.json'), encoding='utf-8'))
chk = json.load(open(os.path.join(SRC, 'chart.check.json'), encoding='utf-8'))
ok = {(c['cc'], c['year'], c['artist'], c['title']) for c in chk['rows'] if c['result'] == 'found'}
out = [dict(r, artist=eng(r['artist']), artist_on_page=r['artist']) for r in rows if (r['cc'], r['year'], r['artist'], r['title']) in ok]
json.dump(out, open(os.path.join(H, 'chart.rows.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
json.dump({'date': chk['date'], 'rows': [{'cc': r['cc'], 'year': r['year'], 'artist': r['artist'], 'title': r['title'], 'result': 'found'} for r in out]},
          open(os.path.join(H, 'chart.check.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
print('rows', len(out), 'of', len(rows), '; credits rewritten', sum(1 for r in out if r['artist'] != r['artist_on_page']))
