#!/usr/bin/env python3
"""Prepare H40's rows for tools/ingest_charts.py (lead, 7 Dec; decision D66).

  python3 work/2026-12-07-H40-ingest/prepare.py      writes chart.rows.json and chart.check.json next to this file

Kept: the Czech, Slovak and Hungarian airplay charts, Uruguay's Monitor Latino (airplay) and the Official Thailand Chart
(streaming): each the general chart of its country, number ones only. Left out: every Philippine chart. The general ones
(the Hot 100 and Philippines Songs) give 58 rows over seven years, below the six-row rule in most years; the others admit
only Filipino or only Korean songs, or one genre, or do not say what they measure. Only rows the check found.
"""
import json, os
H = os.path.dirname(os.path.abspath(__file__)); SRC = os.path.join(os.path.dirname(H), '2026-12-07-H40')
KEEP = {'cz-radio-top100', 'sk-radio-top100', 'hu-radios-top40', 'uy-monitor-latino', 'th-official'}
rows = json.load(open(os.path.join(SRC, 'chart.rows.json'), encoding='utf-8'))
chk = json.load(open(os.path.join(SRC, 'chart.check.json'), encoding='utf-8'))
ok = {(c['cc'], c['year'], c['artist'], c['title']) for c in chk['rows'] if c['result'] == 'found'}
out = [r for r in rows if r['source'] in KEEP and (r['cc'], r['year'], r['artist'], r['title']) in ok]
import re
for r in out:                     # two cells read "4+" and "2*": the number on the page orders the song; the mark is kept in weeks_basis
    if r.get('weeks') is None:
        m = re.search(r'(\d+)', str(r.get('weeks_basis') or ''))
        if m: r['weeks'] = int(m.group(1))
print('weeks still unknown', sum(1 for r in out if r.get('weeks') is None), [(r['cc'], r['year'], r['title'], r.get('weeks_basis')) for r in out if r.get('weeks') is None or '+' in str(r.get('weeks_basis')) or '*' in str(r.get('weeks_basis'))])
json.dump(out, open(os.path.join(H, 'chart.rows.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
json.dump({'date': chk['date'], 'rows': [c for c in chk['rows'] if (c['cc'], c['year'], c['artist'], c['title']) in {(r['cc'], r['year'], r['artist'], r['title']) for r in out}]},
          open(os.path.join(H, 'chart.check.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
print('rows', len(out), 'of', len(rows))
