#!/usr/bin/env python3
"""H38: sources.json (one record per source: what it measures, with the sentence that says so copied from the page),
the measure claims for the check script, and chart.rows.json (only rows whose quote, title and artist pass)."""
import collections, json
from wiki import url

Z = lambda p: url(p)
SOURCES = [
 dict(id='rthkchart', country='HK', source='RTHK Chinese Songs Chart (中文歌曲龍虎榜), weekly number ones', page='歷年中文歌曲龍虎榜冠軍歌曲',
      measure='weekly chart of the most popular Chinese songs on RTHK radio; the page does not say how popularity is counted',
      measure_page='中文歌曲龍虎榜', measure_quote='1977年6月起，改為每週列出10首最受歡迎歌曲。', measure_kind='not stated (the most popular songs of the week)'),
 dict(id='903chart', country='HK', source='Commercial Radio 903 Professional Chart (903專業推介), weekly number ones', page='歷年903專業推介冠軍歌曲',
      measure='radio airplay: the twenty Chinese songs played most on Commercial Radio 2 in the past week',
      measure_page='903專業推介', measure_quote='本節目是統計商業二台過去一週20首最高播放率華語歌曲，然後播出。', measure_kind='airplay'),
 dict(id='metrochart', country='HK', source='Metro Radio Hit Chart (新城勁爆流行榜), weekly number ones', page='新城勁爆流行榜',
      measure='weekly chart of Metro Radio; the page does not say how it is compiled', measure_page='新城勁爆流行榜',
      measure_quote='本地流行榜乃於1991年由當時稱為「新城勁歌台」的新城電台創立', measure_kind='not stated'),
 dict(id='tvbchart', country='HK', source='TVB Jade Solid Gold Chart (勁歌金榜), weekly number ones', page='勁歌金榜',
      measure='weekly top ten of the TVB programme; at first 40% market survey, 30% studio audience vote, 30% committee vote',
      measure_page='勁歌金榜', measure_quote='初期勁歌金榜的計分方法分三部分：AGB市場抽樣調查（40%）、現場觀眾投票（30%）、勁歌金曲委員會投票（30%）。', measure_kind='market survey and votes'),
 dict(id='rthk', country='HK', source='RTHK Top Ten Chinese Gold Songs (十大中文金曲), ranked ten songs of each year', page='十大中文金曲頒獎音樂會十大中文金曲獎',
      measure='year-end award; candidates are the songs that reached the top three of the RTHK chart that year (number one before 1993); chosen by a market survey, a public vote and a vote of critics',
      measure_page='十大中文金曲頒獎音樂會', measure_quote='選舉過程委托獨立機構進行市場意見調查，並透過公眾投票選出至愛，最後邀請各界專業樂評人投票。', measure_kind='chart position, then market survey, public vote and critics',
      also=dict(page='中文歌曲龍虎榜', quote='十大中文金曲獎/全球華人至尊金曲獎：該年度進入中文歌曲龍虎榜前三甲的歌曲（1993年前須為冠軍歌曲）。')),
 dict(id='tvb', country='HK', source='TVB Jade Solid Gold Best Ten (十大勁歌金曲 / 勁歌金曲獎), songs of each year', page='勁歌金曲頒獎典禮勁歌金曲獎',
      measure='year-end award drawn from the weekly TVB chart; from 2013 half TVB Fun vote, half a University of Hong Kong opinion poll',
      measure_page='勁歌金曲頒獎典禮', measure_quote='由50% TVB Fun 投票及50% 港大民意调查选出，只維持一年。', measure_kind='chart, then votes and an opinion poll',
      also=dict(page='勁歌金榜', quote='每次上榜的歌曲將自動入選為每次《勁歌金曲季選》的候選歌曲，而於季選得獎的十首歌曲，將角逐每年一度於《十大勁歌金曲頒獎典禮》中頒發的十大勁歌金曲獎。')),
 dict(id='903pro', country='HK', source='Commercial Radio Ultimate Song Chart Awards (叱咤樂壇流行榜頒獎典禮): professional top ten and top song of each year', page='<year>年度叱咤樂壇流行榜頒獎典禮得獎名單',
      measure='year-end award based on airplay (at first on four stations, later on Commercial Radio 2 alone)', measure_page='叱咤樂壇流行榜頒獎典禮',
      measure_quote='其他獎項歸屬则基於歌手派台歌在電台（起初為全港四個主要中文頻率，後期改為只統計叱咤903）的播放率', measure_kind='airplay'),
 dict(id='903fav', country='HK', source='Commercial Radio Ultimate Song Chart Awards: my favourite song (我最喜愛的歌曲大獎), winner and finalists', page='<year>年度叱咤樂壇流行榜頒獎典禮得獎名單',
      measure='listener vote', measure_page='叱咤樂壇流行榜頒獎典禮', measure_quote='頒獎禮大約頒發三、四十個獎項，除了「我最喜愛獎項」外，其他獎項歸屬则基於', measure_kind='listener vote'),
 dict(id='metro', country='HK', source='Metro Radio Metro Hit Awards (新城勁爆頒獎禮), song awards of each year', page='新城勁爆頒獎禮',
      measure='year-end summary of how songs did on the weekly Metro Radio chart; one column is an airplay index award, one a listener award',
      measure_page='新城勁爆頒獎禮', measure_quote='「勁爆」基本上是以每星期新城電台的「新城勁爆流行榜」中各首上榜歌曲的流行程度作為依據所得出的年度總結。', measure_kind='summary of the weekly chart (one column airplay, one a listener award)'),
 dict(id='cnchart', country='CN', source='China Pop Chart (中国歌曲排行榜, Beijing Music Radio), weekly number ones 2008 to 2014', page='中國歌曲排行榜',
      measure='weekly chart scored 40% radio DJs across the country, 30% text-message votes, 30% internet votes (from July 2006)', measure_page='中國歌曲排行榜',
      measure_quote='“433”评分机制即是40%的投票是全国电台音乐DJ，30%是短信投票，另外30%是网络投票', measure_kind='DJ votes and listener votes'),
 dict(id='dongfang', country='CN', source='Dongfang Billboard (东方风云榜, Shanghai East Radio), ten gold songs of each ceremony', page='東方風雲榜',
      measure='a Shanghai radio chart (East Radio FM101.7) with a yearly ceremony; the page does not say how the ten gold songs are chosen; from 2003 a 32-member jury of music professionals, media and students took part in the awards',
      measure_page='東方風雲榜', measure_quote='首度成立由音乐专业人士、媒体代表、高校学生代表组成的32人评审团', measure_kind='not stated',
      also=dict(page='東方風雲榜', quote='东方电台（FM101.7）推出中国流行歌曲排行榜“东方风云榜”，收听范围主要位于华东地区。')),
 dict(id='gcmc', country='CN', source='Global Chinese Music Chart (全球華語歌曲排行榜), the twenty songs of the first ceremony (2001)', page='第一屆全球華語歌曲排行榜',
      measure='a chart run jointly by radio stations in Beijing, Guangdong, Shanghai, Hong Kong, Malaysia and Singapore; the page does not say how the twenty songs are chosen',
      measure_page='全球華語歌曲排行榜', measure_quote='2000年9月30日，北京音乐广播联合香港電台、广东人民广播电台、上海东方广播电台', measure_kind='not stated'),
 dict(id='gma', country='TW', source='Golden Melody Awards (金曲獎), song of the year: winners and nominees', page='年度歌曲獎 (金曲獎)',
      measure='jury award (decision D7: a jury list does not count as heard there)', measure_page='年度歌曲獎 (金曲獎)', measure_quote='〈Thank You〉獲得多數評審共識', measure_kind='jury'),
 dict(id='hitfm', country='TW', source='Hit FM year-end hundred singles (Hit FM 年度百首單曲), number one of each year, as listed by the Hito Music Awards', page='Hito流行音樂獎',
      measure='the awards are scored on record-shop sales, digital downloads and airplay; the page lists only the number one of the Hit FM year-end hundred', measure_page='Hito流行音樂獎',
      measure_quote='的各獎項是以「唱片行銷售量」、「數位音樂下載」以及「歌曲播出率」三大要素作為評分標準', measure_kind='sales, downloads and airplay'),
]

rows = json.load(open('chart.rows.all.json', encoding='utf-8'))
ev = json.load(open('evidence-check.json', encoding='utf-8'))
ta = {(r['url'], r['title'], r['artist'], r['year']): r['result'] for r in json.load(open('chart.check.json', encoding='utf-8'))['rows']}
ok_quote = {}
for e in ev: ok_quote[(e['scope'], e['n'])] = e['result']
idx = collections.defaultdict(int); keep, drop = [], []
for r in rows:
    n = idx[r['source']]; idx[r['source']] += 1
    q = ok_quote.get((r['source'], n)); t = ta.get((r['url'], r['title'], r['artist'], r['year']))
    if q == 'found' and t == 'found': keep.append(r)
    else: drop.append(dict(r, quote_check=q, title_artist_check=t))

years = collections.defaultdict(set); per = collections.Counter()
for r in keep: years[r['source']].add(r['year']); per[r['source']] += 1
out = []
for s in SOURCES:
    y = sorted(years[s['id']])
    out.append(dict(s, address=Z(s['page']) if '<year>' not in s['page'] else Z(s['page']).replace('%3Cyear%3E', '<year>'),
                    measure_url=Z(s['measure_page']), years=[y[0], y[-1]] if y else None, years_with_rows=len(y), rows=per[s['id']],
                    reads_with_our_tool='no for tools/wiki_charts.py: it reads English Wikipedia only, through the API, and the Chinese Wikipedia API answered 429 (too many requests) to this workspace. Yes with work/2026-11-28-H38/extract.py, which reads the rendered page through the fetch of tools/check_evidence.py'))
json.dump(out, open('sources.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
claims = {'measure': [dict(url=Z(s['measure_page']), quote=s['measure_quote'], artist='', title='', source=s['id']) for s in SOURCES] +
                     [dict(url=Z(s['also']['page']), quote=s['also']['quote'], artist='', title='', source=s['id']) for s in SOURCES if 'also' in s]}
json.dump(claims, open('sources.measure.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
with open('chart.rows.json', 'w', encoding='utf-8') as f:
    f.write('[\n' + ',\n'.join(json.dumps(r, ensure_ascii=False) for r in keep) + '\n]\n')
json.dump(drop, open('unverified.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
print('kept', len(keep), 'dropped', len(drop)); print(dict(per))
