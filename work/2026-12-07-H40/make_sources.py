#!/usr/bin/env python3
"""H40 step 2 (run from the repository root after read.py):
  python3 work/2026-12-07-H40/make_sources.py claims     -> sources.check.json (rows as claims) and sources.measure.json
  (then tools/check_evidence.py and tools/check_chart_rows.py, see REPORT.md)
  python3 work/2026-12-07-H40/make_sources.py final      -> chart.rows.json, unverified.json, sources.json
A row goes into chart.rows.json only if its quote is found on its page AND its title and artist are found there."""
import collections, json, os, sys, urllib.parse

HERE = os.path.dirname(os.path.abspath(__file__))
EN = lambda t: 'https://en.wikipedia.org/wiki/' + urllib.parse.quote(t.replace(' ', '_'))
PH = EN('Philippines Hot 100')
DEC = lambda d, c: EN('List of number-one songs of the %s (%s)' % (d, c))
HU = lambda d: EN('List of number-one singles of the %s (Hungary)' % d)
UY = lambda y: EN('List of airplay number-one singles of %d (Uruguay)' % y)

SOURCES = [
 dict(id='cz-radio-top100', country='CZ', source='Rádio Top 100 Oficiální (IFPI Czech Republic), number ones',
      pattern='List of number-one songs of the <decade> (Czech Republic)', address=DEC('2000s', 'Czech Republic'), measure='radio airplay, weekly', measure_kind='airplay',
      measures=[(DEC(d, 'Czech Republic'), 'Rádio Top 100 Oficiální is the official chart of the top ranking songs as based on airplay in the Czech Republic, compiled and published weekly by IFPI Czech Republic') for d in ('2000s', '2010s', '2020s')]),
 dict(id='sk-radio-top100', country='SK', source='Rádio Top 100 Oficiálna (Slovakia), number ones',
      pattern='List of number-one songs of the <decade> (Slovakia)', address=DEC('2000s', 'Slovakia'), measure='radio airplay, weekly', measure_kind='airplay',
      measures=[(DEC('2000s', 'Slovakia'), 'Rádio Top 100 Oficiálna is the official chart of Slovakia, ranking the top songs based on radio airplay as compiled and published weekly by the Slovak national section'),
                (DEC('2000s', 'Slovakia'), 'Below are the songs that reached number one on the chart from September 2006 through December 2009.'),
                (DEC('2010s', 'Slovakia'), 'Below are the songs that reached number one on the chart from 2010, 2012 to April 2013 and October 2016 to December 2019.')]),
 dict(id='hu-radios-top40', country='HU', source='Mahasz Rádiós Top 40, number ones',
      pattern='List of number-one singles of the <decade> (Hungary)', address=HU('2000s'), measure='radio airplay, weekly', measure_kind='airplay',
      measures=[(HU('2000s'), 'This is a list of the songs that have reached number one on the Mahasz Rádiós Top 40 airplay chart during the 2000s.'),
                (HU('2010s'), 'The issue date is the date the song began its run at number one.'),
                (HU('2000s'), 'the first issue was on 13 May 2002')]),
 dict(id='uy-monitor-latino', country='UY', source='Monitor Latino, Uruguay airplay number ones',
      pattern='List of airplay number-one singles of <year> (Uruguay)', address=UY(2017).replace('2017', '<year>'), measure='radio airplay, weekly', measure_kind='airplay',
      measures=[(UY(2017), 'Singles chart Monitor Latino ranks the songs which received the most airplay per week on radio station in Latin America, including Uruguay.'),
                (UY(2024), 'In 2024, in that country, two songs have so far topped the chart.')]),
 dict(id='th-official', country='TH', source='Official Thailand Chart (IFPI and TECA), number ones', pattern='one page', address=EN('Official Thailand Chart'),
      measure='streaming, weekly (the 20 most-streamed songs)', measure_kind='streaming',
      measures=[(EN('Official Thailand Chart'), 'Based on data from BMAT , the chart reflects the 20 most- streamed songs in Thailand .'),
                (EN('Official Thailand Chart'), 'The chart is a rebrand of the existing TECA Chart in Thailand.')]),
 dict(id='ph-hot100', country='PH', source='Billboard Philippines Hot 100, number ones', pattern='one page (Philippines Hot 100), first table', address=PH,
      measure='streaming, downloads and video plays (2017 to 2018); streaming and sales (from 2024)', measure_kind='streaming and sales',
      measures=[(PH, 'From 2017 to 2018, the Philippine Hot 100 used compiled data from Nielsen Music based on localized music streaming data, digital downloads , and video plays'),
                (PH, 'Philippines Hot 100 was discontinued in 2018. There were no music charts in the Philippines until 2022 when Billboard launched Philippines Songs. Philippines Hot 100 was relaunched on July 6, 2024.')]),
 dict(id='ph-top-philippine-songs', country='PH', source='Top Philippine Songs (Billboard Philippines), number ones; Filipino songs only', pattern='one page (Philippines Hot 100), section "Top Philippine Songs"', address=PH,
      measure='streaming and sales; Filipino songs only', measure_kind='streaming and sales (local songs only)',
      measures=[(PH, "Top Philippine Songs is the country's all-Filipino music chart which focuses exclusively on Filipino songs."),
                (PH, 'it ranks the top 25 local tracks in the country based on streaming and sales activity from leading music services in the territory')]),
 dict(id='ph-songs', country='PH', source='Billboard Philippines Songs (Hits of the World), number ones', pattern='one page', address=EN('Philippines Songs'),
      measure='downloads and streaming, weekly', measure_kind='downloads and streaming',
      measures=[(EN('Philippines Songs'), 'Chart rankings were based on digital downloads from full-service digital music retailers'),
                (EN('Philippines Songs'), 'Philippines Songs was a music record chart in the Philippines , compiled by Billboard since February 2022.')]),
 dict(id='ph-philippine-top-20', country='PH', source='Philippine Top 20 (Billboard Philippines, defunct), number ones; Filipino artists only', pattern='one page (Philippines Hot 100), section "Philippine Top 20"', address=PH,
      measure='the top 20 songs by Filipino artists on the Philippines Hot 100, so as the Hot 100 (2017 to 2018)', measure_kind='streaming, downloads and video plays (local artists only)',
      measures=[(PH, 'The top 20 tracks by Filipino artists on the Philippines Hot 100 were also listed on a separate chart called the Philippine Top 20.')]),
 dict(id='ph-catalog-chart', country='PH', source='Catalog Chart (Billboard Philippines, defunct), number ones', pattern='one page (Philippines Hot 100), section "Catalog Chart"', address=PH,
      measure='not stated on the page', measure_kind='not known', measures=[]),
 dict(id='ph-k-pop-top-5', country='PH', source='K-Pop Top 5 (Billboard Philippines, defunct), number ones', pattern='one page (Philippines Hot 100), section "K-Pop Top 5"', address=PH,
      measure='not stated on the page', measure_kind='not known', measures=[]),
]
for g in ('P-Pop Songs', 'Rock Songs', 'Hip-Hop Songs', 'Ballad Songs', 'R&B Songs', 'K-Pop Songs', 'Pop Songs'):
    SOURCES.append(dict(id='ph-monthly-' + ''.join(c if c.isalpha() else '-' for c in g.casefold()).strip('-').replace('--', '-'), country='PH',
                        source='Billboard Philippines monthly %s, top ten (2025)' % g, pattern='one page (Philippines Hot 100), section "Monthly charts", "%s"' % g, address=PH,
                        measure='not stated on the page', measure_kind='not known', measures=[]))


def main(step):
    rows = json.load(open(os.path.join(HERE, 'rows.all.json'), encoding='utf-8'))
    ids = {s['id'] for s in SOURCES}
    assert {r['source'] for r in rows} <= ids, {r['source'] for r in rows} - ids
    if step == 'claims':
        json.dump({'rows': [dict(url=r['url'], quote=r['quote'] or '', artist=r['artist'], title=r['title'], n=i) for i, r in enumerate(rows)]},
                  open(os.path.join(HERE, 'sources.check.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
        json.dump({'measure': [dict(url=u, quote=q, artist='', title='', source=s['id']) for s in SOURCES for u, q in s['measures']]},
                  open(os.path.join(HERE, 'sources.measure.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
        return
    ev = json.load(open(os.path.join(HERE, 'evidence-check.json'), encoding='utf-8'))
    ev = ev if isinstance(ev, list) else ev.get('claims') or ev.get('results')
    q = {e['n']: e['result'] for e in ev if e.get('scope') == 'rows'}
    ta = {(x['url'], x['year'], x['title'], x['artist']): x['result'] for x in json.load(open(os.path.join(HERE, 'chart.check.json'), encoding='utf-8'))['rows']}
    keep, drop = [], []
    for i, r in enumerate(rows):
        qc, tc = q.get(i), ta.get((r['url'], r['year'], r['title'], r['artist']))
        if qc == 'found' and tc == 'found':
            keep.append(r)
        else:
            drop.append(dict(r, quote_check=qc, title_artist_check=tc, reason='failed the evidence check'))
    years, per = collections.defaultdict(set), collections.Counter()
    for r in keep: years[r['source']].add(r['year']); per[r['source']] += 1
    mres = {}
    m = json.load(open(os.path.join(HERE, 'evidence-check.measure.json'), encoding='utf-8'))
    for e in (m if isinstance(m, list) else m.get('claims') or m.get('results')):
        mres[(e['url'], e['quote'])] = e['result']
    out = []
    for s in SOURCES:
        y = sorted(years[s['id']])
        out.append(dict({k: v for k, v in s.items() if k != 'measures'},
                        measure_quotes=[dict(url=u, quote=qq, check=mres.get((u, qq))) for u, qq in s['measures']],
                        years=[y[0], y[-1]] if y else None, years_with_rows=y, rows=per[s['id']],
                        reads_with_our_tool='yes: wiki_charts_decade.py (this folder) reads the tables and dates the rows; read.py adds the chart, the weeks and the quote'))
    json.dump(out, open(os.path.join(HERE, 'sources.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    with open(os.path.join(HERE, 'chart.rows.json'), 'w', encoding='utf-8') as f:
        f.write('[\n' + ',\n'.join(json.dumps(r, ensure_ascii=False) for r in keep) + '\n]\n')
    with open(os.path.join(HERE, 'unverified.json'), 'w', encoding='utf-8') as f:
        f.write('[\n' + ',\n'.join(json.dumps(r, ensure_ascii=False) for r in drop) + '\n]\n')
    print('kept', len(keep), 'dropped', len(drop), dict(per))
    print('dropped by source', collections.Counter((d['source'], d['quote_check'], d['title_artist_check']) for d in drop))


if __name__ == '__main__':
    main(sys.argv[1])
