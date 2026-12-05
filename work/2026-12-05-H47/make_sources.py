#!/usr/bin/env python3
"""H47 step 2 (from the repository root, after read.py):
  python3 work/2026-12-05-H47/make_sources.py claims   -> sources.check.json (every row as a claim), sources.measure.json,
                                                          rows.check.json (both row files, for tools/check_chart_rows.py)
  python3 tools/check_evidence.py work/2026-12-05-H47/sources.check.json --out work/2026-12-05-H47/evidence-check.json
  python3 tools/check_evidence.py work/2026-12-05-H47/sources.measure.json --out work/2026-12-05-H47/evidence-check.measure.json
  python3 tools/check_chart_rows.py work/2026-12-05-H47/rows.check.json --out work/2026-12-05-H47/chart.check.json
  python3 work/2026-12-05-H47/make_sources.py final    -> chart.rows.json, chart.rows.points.json, unverified.json, sources.json
"""
import collections, json, os, sys, urllib.parse

HERE = os.path.dirname(os.path.abspath(__file__))
U = lambda host, t: 'https://%s/wiki/%s' % (host, urllib.parse.quote(t.replace(' ', '_')))
EN = lambda t: U('en.wikipedia.org', t)
NO = lambda t: U('no.wikipedia.org', t)
NOLIST = NO('Liste over førsteplasser på den norske singellisten')

SOURCES = [
 dict(id='no-vglista', country='NO', source='VG-lista (Norway), weekly number ones, October 1958 to week 40 of 1994',
      pattern='Liste over førsteplasser på den norske singellisten (Norwegian Wikipedia), table "Førsteplasser gjennom tidene"',
      address=NOLIST,
      what_the_list_is='every song that reached number one on VG-lista since it began in October 1958, one row per run at number one, with the first and last week (year–week) and the weeks at number one',
      measure='weekly chart of the best-selling singles in Norway in the week before; physical record sales only at first (the same source and id as H39\'s rows from October 1994)',
      measure_kind='sales',
      measures=[(NOLIST, 'Tabellen under omfatter samtlige sanger som har toppet VG-lista siden starten i 1958.'),
                (NOLIST, 'Hitlisten startet opp i avisen VG i oktober 1958 med en oversikt over de mest solgte singlene i Norge uken i forveien.'),
                (NOLIST, 'Dersom en sang har toppet listen i flere omganger, er sangen oppført for hver gang den toppet listen.'),
                (NOLIST, 'De første tiårene ble det enkelte uker ikke utarbeidet noen lister, blant annet i påsken og julen.'),
                (EN('VG-lista'), 'The singles chart started as a top 10 chart in week 42 of 1958 and was expanded to a top 20 chart in week 5 of 1995'),
                (NO('VG-lista'), 'Opprinnelig var bare fysisk platesalg inkludert, men i 2000- og 2010-årene ble beregningsgrunnlaget utvidet til å også omfatte lovlig musikknedlastning og strømming.')]),
 dict(id='no-vglista-entries', country='NO', source='VG-lista (Norway), singles that entered the chart in a year, ranked by points, 1958 to 1963',
      pattern='VG-lista <year> (English Wikipedia), table "Top singles of <year>"',
      address=EN('VG-lista <year>').replace('%3Cyear%3E', '<year>'),
      what_the_list_is='not a year-end chart: every single that entered VG-lista in that year, ranked by the points it gathered over its whole run (also in later years), with its highest position; the page does not say how points are counted',
      measure='weekly top 10 of record sales (VG-lista), summed as points per single over its whole run',
      measure_kind='sales',
      measures=[(EN('VG-lista 1958'), 'This is a complete list of all the singles that entered the VG-lista - the official Norwegian hit-chart - in 1958, which was the first year of the list.'),
                (EN('VG-lista 1958'), '19 singles entered the VG-lista in 1958 altogether and these are all listed below according to how well they have charted over time.'),
                (EN('VG-lista 1963'), 'A total of 65 singles appeared on the VG-lista that year and these are all listed below according to how well they have charted over time.')]),
]
# what the other pages the assignment named are; no rows are made from them (see REPORT.md)
OTHER = [(EN('VG-lista 1958'), 'Detailed listing of number-one hits in 1958'),
         (EN('VG-lista 1964 to 1994'), 'This is a summary list of all the top singles in the VG-lista, the official Norwegian hit-chart, from 1964 to 1994.'),
         (EN('VG-lista 1964 to 1994'), 'For detailed listings week by week for number-one positions from 1995 onwards, see List of number-one songs in Norway.'),
         (EN('VG-lista'), 'The data is collected by Nielsen Soundscan International and based on the sales in approximately 100 shops in Norway.'),
         (NOLIST, 'Engelske skrivemåter som &, remix og feat. er oversatt til norsk med og, remiks og med.')]


def load(name):
    return json.load(open(os.path.join(HERE, name), encoding='utf-8'))


def main(step):
    no1, pts = load('rows.no1.json'), load('rows.points.json')
    rows = no1 + pts
    if step == 'claims':
        json.dump({'rows': [dict(url=r['url'], quote=r['quote'] or '', artist=r['artist'], title=r['title'], n=i) for i, r in enumerate(rows)]},
                  open(os.path.join(HERE, 'sources.check.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
        json.dump({'measure': [dict(url=u, quote=q, artist='', title='', source=s['id']) for s in SOURCES for u, q in s['measures']] +
                              [dict(url=u, quote=q, artist='', title='', source='what the pages are') for u, q in OTHER]},
                  open(os.path.join(HERE, 'sources.measure.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
        json.dump(rows, open(os.path.join(HERE, 'rows.check.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
        return
    q = {e['n']: e['result'] for e in load('evidence-check.json') if e.get('scope') == 'rows'}
    ta = load('chart.check.json')['rows']
    keep1, keep2, drop = [], [], []
    for i, r in enumerate(rows):
        qc, tc = q.get(i), ta[i]['result']
        if qc == 'found' and tc == 'found':
            (keep1 if r['source'] == 'no-vglista' else keep2).append(r)
        else:
            drop.append(dict(r, quote_check=qc, title_artist_check=tc, reason='failed the evidence check'))
    mres = {(e['url'], e['quote']): e['result'] for e in load('evidence-check.measure.json')}
    out = []
    for s, keep in zip(SOURCES, (keep1, keep2)):
        y = sorted({r['year'] for r in keep})
        out.append(dict({k: v for k, v in s.items() if k != 'measures'},
                        measure_quotes=[dict(url=u, quote=qq, check=mres.get((u, qq))) for u, qq in s['measures']],
                        years=[y[0], y[-1]] if y else None, years_with_rows=len(y), rows=len(keep),
                        reads_with_our_tool='the table reader of tools/wiki_charts.py (its Tables class) reads the tables; work/2026-12-05-H47/read.py adds the year from the year–week cells, the weeks per year and the quote'))
    out.append(dict(id='other pages read', measure_quotes=[dict(url=u, quote=qq, check=mres.get((u, qq))) for u, qq in OTHER],
                    note='the English number-one lists for 1958 to 1994 were read and compared with the Norwegian list (comparison.json); no rows are made from them'))
    json.dump(out, open(os.path.join(HERE, 'sources.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    for name, data in (('chart.rows.json', keep1), ('chart.rows.points.json', keep2), ('unverified.json', drop)):
        with open(os.path.join(HERE, name), 'w', encoding='utf-8') as f:
            f.write('[\n' + ',\n'.join(json.dumps(r, ensure_ascii=False) for r in data) + ('\n' if data else '') + ']\n')
    print('number ones', len(keep1), 'points', len(keep2), 'dropped', len(drop))


if __name__ == '__main__':
    main(sys.argv[1])
