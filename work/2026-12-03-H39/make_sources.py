#!/usr/bin/env python3
"""H39 step 2 (run from the repository root after read.py):
  python3 work/2026-12-03-H39/make_sources.py claims     -> sources.check.json (rows as claims) and sources.measure.json
  (then tools/check_evidence.py and tools/check_chart_rows.py, see REPORT.md)
  python3 work/2026-12-03-H39/make_sources.py final      -> chart.rows.json, unverified.json, sources.json
Rows from the Dutch pages for 1960 to 1964 never go into chart.rows.json: see REPORT.md, "What fell short"."""
import collections, json, os, sys, urllib.parse

HERE = os.path.dirname(os.path.abspath(__file__))
U = lambda host, t: 'https://%s/wiki/%s' % (host, urllib.parse.quote(t.replace(' ', '_')))
EN, NO, NLW = (lambda t: U('en.wikipedia.org', t)), (lambda t: U('no.wikipedia.org', t)), (lambda t: U('nl.wikipedia.org', t))

SOURCES = [
 dict(id='nl-top40', country='NL', source='Dutch Top 40 (Nederlandse Top 40), weekly number ones', pattern='List of Dutch Top 40 number-one singles of <year>',
      address=EN('List of Dutch Top 40 number-one singles of <year>').replace('%3Cyear%3E', '<year>'),
      measure='weekly chart; record-shop sales from 1965, airplay of a set of radio stations added from July 1999, downloads 2006 to 2014, from February 2014 airplay, streaming and social media',
      measure_kind='sales; from 1999 sales and airplay; from 2014 airplay and streaming',
      measures=[(EN('Dutch Top 40'), 'It was first published and broadcast on 2 January 1965 by Radio Veronica, a Dutch offshore radio station that had been looking for a reliable weekly chart based on Dutch record sales.'),
                (EN('Dutch Top 40'), 'For most of its history, the Top 40 was based on sales figures of record stores.'),
                (EN('Dutch Top 40'), 'As of 1999, the airplay of a limited number of radio stations was included.'),
                (EN('Dutch Top 40'), 'Between 2006 and 2014, download figures were added to the mix.'),
                (EN('Dutch Top 40'), 'As of February 2014, the chart is a combination of airplay, streaming, and social media trends.'),
                (NLW('Nederlandse Top 40'), 'Tot 1999 werd de Top 40 wekelijks samengesteld alleen op basis van de verkoopcijfers.'),
                (NLW('Nederlandse Top 40'), 'Sinds de Top 40 van 10 juli 1999 wordt airplay meegeteld.')]),
 dict(id='no-vglista', country='NO', source='VG-lista (Norway), weekly number ones', pattern='List of number-one songs in Norway; List of number-one singles of the 2020s (Norway)',
      address=EN('List of number-one songs in Norway'),
      measure='weekly singles chart; at first physical record sales only, widened in the 2000s and 2010s to downloads and streaming; now the 100 most sold and streamed singles of the week',
      measure_kind='sales; later sales, downloads and streaming',
      measures=[(EN('VG-lista'), 'The data is collected by Nielsen Soundscan International and based on the sales in approximately 100 shops in Norway.'),
                (NO('VG-lista'), 'VG-lista består av en albumliste og en singelliste over de 100 mest solgte og strømmede musikkalbumene og singlene i Norge den siste uken.'),
                (NO('VG-lista'), 'Opprinnelig var bare fysisk platesalg inkludert, men i 2000- og 2010-årene ble beregningsgrunnlaget utvidet til å også omfatte lovlig musikknedlastning og strømming.'),
                (NO('VG-lista'), 'Den offisielle listen fra IFPI ble fra og med april 2025 publisert gjennom Nettavisen og topplista.')]),
]
PRE1965 = [(EN('Dutch Top 40'), 'It was first published and broadcast on 2 January 1965 by Radio Veronica'),
           (EN('List of Dutch Top 40 number-one singles of 1960'), 'These hits topped the Dutch Top 40 in 1960.'),
           (NLW('Nederlandse Top 40'), 'Al lang voor 1965 stelden diverse instanties hitlijsten samen, waaronder het blad Elsevier en het radioprogramma Tijd voor Teenagers.'),
           ('https://web.archive.org/web/2008/http://www.worldcharts.co.uk/chartfeatures/hol/hol60.htm', 'Holland No. 1s - 1960s No. DATE TITLE ARTIST WKS 1965 001 02.01 I Feel Fine Beatles 5')]


def main(step):
    rows = json.load(open(os.path.join(HERE, 'rows.all.json'), encoding='utf-8'))
    if step == 'claims':
        json.dump({'rows': [dict(url=r['url'], quote=r['quote'] or '', artist=r['artist'], title=r['title'], n=i) for i, r in enumerate(rows)]},
                  open(os.path.join(HERE, 'sources.check.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
        json.dump({'measure': [dict(url=u, quote=q, artist='', title='', source=s['id']) for s in SOURCES for u, q in s['measures']] +
                              [dict(url=u, quote=q, artist='', title='', source='nl-pre1965') for u, q in PRE1965]},
                  open(os.path.join(HERE, 'sources.measure.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
        return
    ev = json.load(open(os.path.join(HERE, 'evidence-check.json'), encoding='utf-8'))
    ev = ev if isinstance(ev, list) else ev.get('claims') or ev.get('results')
    q = {}
    for e in ev:
        if e.get('scope') == 'rows': q[e['n']] = e['result']
    ta = {}
    for x in json.load(open(os.path.join(HERE, 'chart.check.json'), encoding='utf-8'))['rows']:
        ta[(x['url'], x['year'], x['title'], x['artist'])] = x['result']
    keep, drop = [], []
    for i, r in enumerate(rows):
        r = {k: v for k, v in r.items()}
        qc, tc = q.get(i), ta.get((r['url'], r['year'], r['title'], r['artist']))
        if r['cc'] == 'NL' and r['year'] < 1965:
            drop.append(dict(r, quote_check=qc, title_artist_check=tc, reason='Dutch page for 1960 to 1964: the Dutch Top 40 began on 2 January 1965 and the page cites only a list that begins in 1965, so which chart these rows come from is not known'))
        elif qc == 'found' and tc == 'found':
            keep.append(r)
        else:
            drop.append(dict(r, quote_check=qc, title_artist_check=tc, reason='failed the evidence check'))
    years, per = collections.defaultdict(set), collections.Counter()
    for r in keep: years[r['source']].add(r['year']); per[r['source']] += 1
    mres = {}
    for e in json.load(open(os.path.join(HERE, 'evidence-check.measure.json'), encoding='utf-8')):
        mres[(e['url'], e['quote'])] = e['result']
    out = []
    for s in SOURCES:
        y = sorted(years[s['id']])
        out.append(dict({k: v for k, v in s.items() if k != 'measures'},
                        measure_quotes=[dict(url=u, quote=qq, check=mres.get((u, qq))) for u, qq in s['measures']],
                        years=[y[0], y[-1]] if y else None, years_with_rows=len(y), rows=per[s['id']],
                        reads_with_our_tool='yes: tools/wiki_charts.py reads the tables; work/2026-12-03-H39/read.py adds the year from the date or section heading, the weeks and the quote'))
    json.dump(out, open(os.path.join(HERE, 'sources.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    with open(os.path.join(HERE, 'chart.rows.json'), 'w', encoding='utf-8') as f:
        f.write('[\n' + ',\n'.join(json.dumps(r, ensure_ascii=False) for r in keep) + '\n]\n')
    with open(os.path.join(HERE, 'unverified.json'), 'w', encoding='utf-8') as f:
        f.write('[\n' + ',\n'.join(json.dumps(r, ensure_ascii=False) for r in drop) + '\n]\n')
    print('kept', len(keep), 'dropped', len(drop), dict(per), collections.Counter(d['reason'][:30] for d in drop))


if __name__ == '__main__':
    main(sys.argv[1])
