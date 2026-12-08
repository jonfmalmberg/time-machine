#!/usr/bin/env python3
"""Write sources.json (the survey, in H29's shape) and sources.measure.json (the measure sentences and example rows as
claims for tools/check_evidence.py). Example rows of sources not collected are cut by script from the page's own table
text (tables.py), never typed; measure quotes were copied from the raw page text printed by measures.py."""
import collections, json, os, sys, urllib.parse
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', '2026-11-28-H38'))
from tables import tables
from wiki import url
R = json.load(open(os.path.join(HERE, 'chart.rows.json'), encoding='utf-8'))

def example(page, n_table, n_row):
    t = tables(url(page))[n_table]; return ' '.join(x for x in t['rows'][n_row]['own'] if x)
def stats(src):
    rs = [r for r in R if r['source'] == src]; ys = sorted({r['year'] for r in rs})
    return len(rs), ys
W = 'https://zh.wikipedia.org/wiki/'
HIT = 'https://www.hitoradio.com/newweb/chart_2.php?ch_year=%d&pageNum_rsList=%d'
S = []
n, ys = stats('hitfm'); first = next(r for r in R if r['source'] == 'hitfm')
S.append(dict(id='TW-hitfm', country='TW', source='Hit FM year-end hundred singles (Hit Fm 年度百首單曲), Hit FM radio network, Taiwan',
    lang='zh', pattern='https://www.hitoradio.com/newweb/chart_2.php?ch_year=<year>&pageNum_rsList=<0 for ranks 1-50, 1 for 51-100>',
    years='1998 to 2025 (the page lists 2025 back to 1998)', measure='listener vote, online, of the songs of the year; songs in any language (Western, Japanese and Korean songs are in it)',
    measure_kind='listener vote', measure_quote='由聽眾上網票選出該年度最Hito的前一百首歌曲', measure_url=HIT % (2025, 0),
    example_url=first['url'], example_row=first['quote'], reads='yes, with extract.py in this folder (plain HTML table, no script needed)',
    class_='collected', rows=n, years_with_rows=len(ys)))
n, ys = stats('cctvgala'); first = next(r for r in R if r['source'] == 'cctvgala')
S.append(dict(id='CN-cctvgala', country='CN', source='CCTV Spring Festival Gala (中央电视台春节联欢晚会), songs performed, from each year\'s programme table on Chinese Wikipedia',
    lang='zh', pattern=W + '<year>年中国中央电视台春节联欢晚会 (1983 to 2018); ' + W + '<year>年中央广播电视总台春节联欢晚会 (2019 on)',
    years='1983 to 2026; 2015 has no programme table on its page', measure='songs performed on the most watched broadcast of the year in China; not a ranking of what was heard',
    measure_kind='broadcast (what was performed)', measure_quote='央视春晚至创办以来一直是中国年度关注度最高、收看人数最多的晚会节目。',
    measure_url=url('中央广播电视总台春节联欢晚会'), example_url=first['url'], example_row=first['quote'],
    reads='yes, with extract.py in this folder; songs chosen by the programme type (歌曲, 歌舞, 联唱 and the like; opera, comedy and instrumental items left out)',
    class_='collected', rows=n, years_with_rows=len(ys)))
def add(**k):
    k.setdefault('lang', 'zh'); S.append(k)
add(id='CN-tencent-youni', country='CN', source='Tencent Music 由你榜 (Uni chart), weekly number ones', pattern='one page: ' + W + '腾讯音乐由你榜冠军单曲列表',
    years='September 2018 to 2020 (the page has no later years)', measure='streaming and user actions on QQ Music, Kugou, Kuwo and WeSing (from 2022 also radio plays)',
    measure_kind='streaming', measure_quote='腾讯音乐娱乐集团在旗下QQ音乐、酷狗音乐、酷我音乐、全民K歌四个音乐平台，搜集用户的播放、收藏、下载、分享、K歌、点赞、付费等音乐行为整合出来的一份榜单。',
    measure_url=url('腾讯音乐榜'), example_url=url('腾讯音乐由你榜冠军单曲列表'), example_row=example('腾讯音乐由你榜冠军单曲列表', 2, 1),
    reads='yes with H38\'s tables.py (three tables, one per year: 期数, 冠军单曲, 艺人); 122 weeks', class_='fill by script now, small (2018 to 2020 only)')
add(id='CN-tencent-langchao', country='CN', source='Tencent Music 浪潮榜, monthly number ones and year-end number ones', pattern='one page: ' + W + '腾讯音乐榜',
    years='November 2020 on (monthly), 2021 on (year-end)', measure='a committee of about a hundred music professionals', measure_kind='jury',
    measure_quote='由百名华语乐坛专业人士组建浪潮联合委员会，对当月发布的华语音乐作品进行专业视角的筛选、提名、评审，每月选出20首优质单曲。',
    measure_url=url('腾讯音乐榜'), example_url=url('腾讯音乐榜'), example_row=example('腾讯音乐榜', 1, 1), reads='yes with tables.py', class_='jury: not heard there (D7)')
add(id='CN-billboardradiochina', country='CN', source='Billboard Radio China (公告牌廣播中國歌曲排行榜), Mandarin top 10 and Cantonese top 10: weekly number ones and year-end top 10',
    pattern='one page: ' + W + '公告牌廣播中國歌曲排行榜', years='December 2015 to 2018 (weekly); 2016 to 2018 (year-end top 10)',
    measure='radio airplay in Chinese-speaking regions with streaming and download sales (Mandarin); Hong Kong radio, downloads, karaoke and HMV sales (Cantonese)',
    measure_kind='airplay and streaming', measure_quote='排名依據來自華語及粵語地區主流電台的播放數據，並綜合考量流媒體的點播量及數位銷量的表現。',
    measure_url=url('公告牌廣播中國歌曲排行榜'), example_url=url('公告牌廣播中國歌曲排行榜'), example_row=example('公告牌廣播中國歌曲排行榜', 9, 2),
    reads='yes with tables.py', class_='fill by script now, small; the Mandarin list spans the mainland and Taiwan, the Cantonese list is Hong Kong')
add(id='CN-bangzhongbang', country='CN', source='全球华语榜中榜 (China Music Awards, Channel V), the twenty songs of the year (later split by region: mainland, Hong Kong and Taiwan)',
    pattern='one page: ' + W + '全球华语榜中榜', years='1994 to 2006 as song tables; later years not read', measure='not stated on the page; an award set up by Channel V, broadcast on mainland television from 1998',
    measure_kind='not stated', measure_quote='由Channel V於1994年設立的華語流行音樂年度獎項。', measure_url=url('全球华语榜中榜'),
    example_url=url('全球华语榜中榜'), example_row=example('全球华语榜中榜', 2, 2), reads='yes with tables.py; songs of 1994 to 1999 are listed by the singer\'s surname, not ranked',
    class_='fill by script after the lead decides; method not stated, and the list mixes mainland, Hong Kong and Taiwan songs')
add(id='CN-cctv15', country='CN', source='全球中文音乐榜上榜 (CCTV-15 Global Chinese Music chart show)', pattern='one page: ' + W + '全球中文音乐榜上榜',
    years='2014 on', measure='weekly TV chart show decided by phone, QR-code and live votes; the page lists the songs performed in each broadcast of 2014, not the chart',
    measure_kind='viewer vote (chart not on the page)', measure_quote='根据节目官方微博的打榜机制说明，投票机制分为非直播时段与直播时段两种，详见下面表格。', measure_url=url('全球中文音乐榜上榜'),
    example_url=url('全球中文音乐榜上榜'), example_row=example('全球中文音乐榜上榜', 13, 1), reads='the performance tables read; no ranked list found', class_='nothing usable by year')
add(id='CN-fengyunbang', country='CN', source='音乐风云榜 (Music Billboard awards), one page per ceremony', pattern=W + '第<n>届音乐风云榜颁奖盛典',
    years='2001 on, by ceremony', measure='mostly a jury', measure_kind='jury', measure_quote='主要奖项由专业评审团投票表决选出', measure_url=url('音乐风云榜'),
    example_url=url('第三届音乐风云榜颁奖盛典'), example_row=example('第三届音乐风云榜颁奖盛典', 0, 1), reads='yes with tables.py; nominations are albums and singers, few songs', class_='jury: not heard there (D7)')
add(id='CN-musicradiotop', country='CN', source='Music Radio 中国Top排行榜 awards, and its successor 中国歌曲Top排行榜 (2021 on)', pattern=W + 'Music_Radio中國Top排行榜; ' + W + '中国歌曲Top排行榜',
    years='1998 to 2016; 2021 on', measure='award tables of singers and albums; 2021 on, song awards with nominees', measure_kind='award (artists and albums)',
    measure_quote='', measure_url='', example_url=url('Music_Radio中國Top排行榜'), example_row=example('Music_Radio中國Top排行榜', 1, 2), reads='yes; artists and albums, not songs by year', class_='nothing usable by year')
add(id='CN-zhonggebang-other', country='CN', source='中国歌曲排行榜 (Beijing Music Radio), years other than those H38 read', pattern='one page: ' + W + '中国歌曲排行榜',
    years='chart from 1993; the page holds weekly number ones for 2008 to 2014 only (read by H38)', measure='from July 2006: 40% DJs, 30% text votes, 30% internet votes',
    measure_kind='votes', measure_quote='自1993年5月9日诞生第一份榜单以来，每周评选40首榜上歌曲并发布推荐新歌', measure_url=url('中国歌曲排行榜'), example_url='', example_row='',
    reads='no other years on the page', class_='nothing more on Wikipedia')
add(id='CN-qqmusic', country='CN', source='QQ Music / y.qq.com chart pages (Tencent\'s own site)', pattern='https://y.qq.com/n/ryqq/toplist/<id>', years='not established',
    measure='', measure_kind='', measure_quote='', measure_url='', example_url='https://y.qq.com/n/ryqq/toplist/4', example_row='',
    reads='no: the page answers with 8 bytes; its content is drawn by script', class_='site refuses or needs script')
add(id='TW-cmea', country='TW', source='中華音樂人交流協會 年度十大單曲 (Taiwan musicians\' association, ten singles of the year)', pattern='one page: ' + W + '中華音樂人交流協會',
    years='singles 1997 to 2021 (albums from 1993); stopped after 2022', measure='a panel of musicians, by quarter, then half-year, then year', measure_kind='jury',
    measure_quote='最後會從每一季的推薦作品中，進入半年度複選，再擇優選出年度的十大專輯及十大單曲。', measure_url=url('中華音樂人交流協會'),
    example_url=url('中華音樂人交流協會'), example_row=example('中華音樂人交流協會', 6, 2), reads='yes with tables.py (one table a year)', class_='jury: not heard there (D7); a "notable" list if wanted')
add(id='TW-jinqulonghubang', country='TW', source='金曲龍虎榜 (CTS TV chart show), year-end overall ranking (Mandarin)', pattern='one page: ' + W + '金曲龍虎榜',
    years='show 1989 to 1998; ten year-end tables', measure='half reader postcard votes, half sales sample', measure_kind='sales and votes, albums only',
    measure_quote='以「讀者投票」與「唱片銷量市調」兩項成績，按比例計算總分來產生全年度總排行榜單。', measure_url=url('金曲龍虎榜'), example_url=url('金曲龍虎榜'),
    example_row=example('金曲龍虎榜', 5, 1), reads='yes with tables.py, but the year-end tables rank albums (專輯名稱), not songs, and the tables carry no year in their caption', class_='albums only: not a song list')
add(id='TW-kkbox-yearly', country='TW', source='KKBOX 華語年度單曲累積榜 (KKBOX Taiwan year-end cumulative singles)', pattern='https://kma.kkbox.com/charts/yearly?terr=tw&lang=tc&cate=297',
    years='the current year only; no address for past years found', measure='complete plays by all KKBOX members', measure_kind='streaming',
    measure_quote='依據 KKBOX 全體會員在特定期間完整聆聽歌曲的有效點播總次數排序而成', measure_url='https://kma.kkbox.com/charts/yearly?terr=tw&lang=tc&cate=297', example_url='', example_row='',
    reads='partly: the hundred songs are in a JSON array inside a <script> tag (var chart = [...]); tools/check_evidence.py strips script tags, so a quote from it would not be found', class_='needs a reader and a check change; current year only')
add(id='TW-kkbox-awards', country='TW', source='KKBOX風雲榜 (KKBOX Music Awards), Wikipedia page', pattern='one page: ' + W + 'KKBOX風雲榜', years='2006 on',
    measure='', measure_kind='award (artists)', measure_quote='', measure_url='', example_url=url('KKBOX風雲榜'), example_row=example('KKBOX風雲榜', 6, 1), reads='yes; artists only', class_='nothing usable by year')
add(id='TW-gmusic', country='TW', source='g-music 風雲榜 (Rose and Da Zhong record shops), weekly sales chart', pattern='https://www.g-music.com.tw/pages/gmusic-chart',
    years='2003 on (weekly); no year-end list found on the site or Wikipedia', measure='record sales in the two chains\' shops', measure_kind='sales, albums',
    measure_quote='以純『唱片銷售量』作為榜單依據之音樂排行榜', measure_url='https://www.g-music.com.tw/pages/gmusic-chart', example_url='', example_row='',
    reads='the about page reads; no year list found', class_='nothing usable by year')
add(id='TW-tvbs-gcmc', country='TW', source='全球中文音樂榜上榜 (臺灣版), TVBS', pattern='one page: ' + W + '全球中文音樂榜上榜 (臺灣版)', years='2014 to 2016',
    measure='TV chart show fed by KKBOX, Hito radio chart and books.com.tw album sales plus Facebook votes; the page holds no songs', measure_kind='mixed (chart not on the page)',
    measure_quote='', measure_url='', example_url='', example_row='', reads='yes; no song tables', class_='nothing usable by year')
add(id='TW-jinyun', country='TW', source='金韵奖 (Golden Rhyme Awards, campus folk song contest, New Sound Records), its compilation albums', pattern='one page: ' + W + '金韵奖',
    years='1977 to 1984', measure='a singing contest; the albums of its winners\' songs, with track lists', measure_kind='contest (not a chart)', measure_quote='', measure_url='',
    example_url=url('金韵奖'), example_row=example('金韵奖', 0, 1)[:120], reads='yes with tables.py; the track list of each album is one cell', class_='the only pre-1990 Taiwan song list found; a contest, not a measure of what was heard')
for s in S:
    if 'class_' in s: s['class'] = s.pop('class_')
json.dump(S, open(os.path.join(HERE, 'sources.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
claims = {'measure': [], 'example': []}
for s in S:
    if s.get('measure_quote') and s.get('measure_url'): claims['measure'].append({'url': s['measure_url'], 'quote': s['measure_quote'], 'title': s['id'], 'kind': 'measure'})
    if s.get('example_row') and s.get('example_url'): claims['example'].append({'url': s['example_url'], 'quote': s['example_row'], 'title': s['id'], 'kind': 'example row'})
json.dump(claims, open(os.path.join(HERE, 'sources.measure.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print(len(S), 'sources;', len(claims['measure']), 'measure quotes;', len(claims['example']), 'example rows')
