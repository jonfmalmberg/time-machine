"""Print the sentences on a page that say how a list is made (to choose a measure quote, copied from this raw text)."""
import re, sys, os, html
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'tools'))
from check_evidence import fetch
KW = re.compile(r'根据|根據|依據|依据|统计|統計|投票|票选|票選|评选|評選|评审|評審|数据|數據|播放|点播|點播|销量|銷量|销售|銷售|计算|計算|选出|選出|產生|产生|综合|綜合|收听|收聽')
for page in sys.argv[1:]:
    u = page if page.startswith('http') else 'https://zh.wikipedia.org/wiki/' + page
    m, b = fetch(u)
    b = re.sub(r'(?is)<(script|style|table)\b.*?</\1>', ' ', b); t = html.unescape(re.sub(r'<[^>]+>', '', b)); t = re.sub(r'\s+', ' ', t)
    t = re.sub(r'\[\d+\]', '', t)
    print('##', page)
    for s in re.split(r'(?<=[。！])', t):
        if KW.search(s) and len(s) < 300: print('  -', s.strip())
