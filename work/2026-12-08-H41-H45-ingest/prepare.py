#!/usr/bin/env python3
"""Prepare H45's and H41's rows for tools/ingest_charts.py (lead, 8 Dec; decisions D67, D68).

  python3 work/2026-12-08-H41-H45-ingest/prepare.py      writes chart.rows.json and chart.check.json next to this file

- Taiwan, Hit FM's year-end hundred, 1998 to 2025 (H45): every song, foreign ones included, ranked as the site ranks
  them. A listener vote of a national pop station: accepted under D7 for Taiwan, which has no general chart for these
  years (D67).
- Mainland China, songs sung on the CCTV Spring Festival Gala (H45): kind `performed`, in the running order. Medley
  rows are left out: their one performer cell cannot be tied to a title. The ingest leaves years that already have a
  list (Dongfang, from 1994) as they are, so this fills 1983 to 1993 and any later year without one.
- India, Binaca Geetmala's year-end countdown, 1953 to 1983 (H41), ranked as the site ranks it (gaps and ties kept).
  The one-song-a-year top-song lists are not used: one song is not a year list.
- Israel, the annual Hebrew song parade (H41): one parade per year, the public radio's where the page gives it, else the
  army radio's, else the parade the page does not attribute. The year is the year the parade was broadcast.
  The other lists of 2017 to 2026 and the English Song of the Year table are not used: every one of those years has
  a radio parade.
- Only rows both checks found.
"""
import json, os
H = os.path.dirname(os.path.abspath(__file__)); W = os.path.dirname(H)
load = lambda p: (lambda t: json.loads(t) if t.lstrip().startswith('[') else [json.loads(l) for l in t.splitlines() if l.strip()])(open(p, encoding='utf-8').read())
out, checks = [], []
def keep(r, **kw):
    out.append(dict(r, **kw)); checks.append({'cc': r['cc'], 'year': r['year'], 'artist': r['artist'], 'title': r['title'], 'result': 'found'})
# H45
for f in ('chart.check.json',):
    ok45 = {(c['cc'], c['year'], c['artist'], c['title']) for c in json.load(open(os.path.join(W, '2026-12-07-H45', f), encoding='utf-8'))['rows'] if c['result'] == 'found'}
gala_n = {}
for r in load(os.path.join(W, '2026-12-07-H45', 'chart.rows.json')):
    if (r['cc'], r['year'], r['artist'], r['title']) not in ok45: continue
    if r['source'] == 'hitfm':
        keep(r, kind='year-end', pos=r['rank'], site='Hit FM',
             note='Hit FM year-end hundred singles, a vote of the station\'s listeners, in their order; read from the station\'s own pages and checked against them.')
    elif r['source'] == 'cctvgala' and not r.get('several_titles'):
        gala_n[r['year']] = gala_n.get(r['year'], 0) + 1
        keep(r, kind='performed', pos=gala_n[r['year']],
             note='Songs sung on the CCTV Spring Festival Gala, the year\'s most watched broadcast, in running order; the artist is who sang it on the night. Read from Wikipedia\'s page for the gala and checked against it.')
# H41
rows41 = load(os.path.join(W, '2026-12-08-H41', 'chart.rows.json'))
ok41 = {(c['cc'], c['year'], c['artist'], c['title']) for c in json.load(open(os.path.join(W, '2026-12-08-H41', 'chart.check.json'), encoding='utf-8'))['rows'] if c['result'] == 'found'}
for r in rows41:
    if r['source'] == 'in-binaca-annual' and (r['cc'], r['year'], r['artist'], r['title']) in ok41:
        keep(r, kind='year-end', pos=r['rank'], site='hindigeetmala.net',
             note='Binaca Geetmala year-end countdown, in its order (record sales and listener votes, later points through the year); read from hindigeetmala.net, which Wikipedia cites for it, and checked against it.')
PRI = ['il-reshet-gimel', 'il-galatz', 'il-unlabelled']
by = {}
for r in rows41:
    if r['source'] in PRI and (r['cc'], r['year'], r['artist'], r['title']) in ok41:
        by.setdefault(r['year'], {}).setdefault(r['source'], []).append(r)
for y, d in sorted(by.items()):
    src = next(s for s in PRI if s in d)
    for r in d[src]:
        keep(r, kind='year-end', pos=r['rank'],
             note='Israel\'s annual Hebrew song parade (%s), broadcast at the end of the Hebrew year, in its order; read from Hebrew Wikipedia and checked against it.' % {'il-reshet-gimel': 'the public radio', 'il-galatz': 'the army radio', 'il-unlabelled': 'a radio parade the page does not attribute'}[src])
json.dump(out, open(os.path.join(H, 'chart.rows.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
json.dump({'date': '2026-12-08', 'rows': checks}, open(os.path.join(H, 'chart.check.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
import collections
print(len(out), collections.Counter(r['cc'] for r in out))
