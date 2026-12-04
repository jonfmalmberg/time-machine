#!/usr/bin/env python3
"""Combine H38's chart rows into one list per country and year, for tools/ingest_charts.py (lead, 4 Dec; decision D56).

  python3 work/2026-12-04-H38-combine/combine.py      writes chart.rows.json and chart.check.json next to this file

What goes in:
- Hong Kong: the number ones of the four weekly charts (RTHK 中文歌曲龍虎榜, TVB 勁歌金榜, 903 專業推介, Metro 新城勁爆
  流行榜) and the year-end awards that are drawn from charts or airplay: RTHK 十大中文金曲, TVB 勁歌金曲 song awards,
  903 專業推介叱咤十大, Metro 播放指數歌曲大獎.
- Mainland China: Dongfang 十大金曲 and the China Pop Chart weekly number ones.
- Left out: listener votes (903 我最喜愛的歌曲), juries (Taiwan's Golden Melody, D7), single top-song awards and Metro's
  other awards (what decides them is not stated on their pages), the Global Chinese Music Chart (not in D56), and
  Taiwan's Hit FM (one song a year, under the six-row rule anyway).
- A song is one row per country and year however many charts it led. Same song = same artist credit and title once
  spaces, brackets and quote marks are removed. Order: the number of charts and awards it is on, then total weeks at
  number one, then the earliest week it led. Every chart it was on is kept, with its page and the string checked there.
- Only rows H38's check found on the live page (all 10,203 were found; the lead's second check, 30 rows from each of
  the 14 sources, found 404 of 404).
- The year is the year H38 recorded: the chart week, or the award or ceremony year the page gives.
"""
import collections, json, os, re

H = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(os.path.dirname(H), '2026-11-28-H38')
KEEP = {
    'rthkchart': 'weekly', 'tvbchart': 'weekly', '903chart': 'weekly', 'metrochart': 'weekly', 'cnchart': 'weekly',
    'rthk': 'award', 'tvb': 'award', 'dongfang': 'award',
}
KEEP_KIND = {'903 professional top ten (專業推介叱咤十大)': 'award', 'Metro Radio 新城勁爆播放指數歌曲大獎': 'award'}
NAME = {'rthkchart': 'RTHK 中文歌曲龍虎榜 number one', 'tvbchart': 'TVB 勁歌金榜 number one', '903chart': '903 專業推介 number one',
        'metrochart': 'Metro 新城勁爆流行榜 number one', 'cnchart': 'China Pop Chart number one', 'rthk': 'RTHK 十大中文金曲',
        'tvb': 'TVB 勁歌金曲 song award', 'dongfang': 'Dongfang 十大金曲', '903pro': '903 專業推介叱咤十大', 'metro': 'Metro 播放指數歌曲大獎'}
norm = lambda s: re.sub(r'[\s《》〈〉「」『』“”"\'（）()·・]', '', s or '').casefold()


def week_no(r):
    if r.get('weeks') and any(w is not None for w in r['weeks']): return min(w for w in r['weeks'] if w is not None)
    m = re.match(r'(\d{4})\.(\d{2})\.(\d{2})', r.get('week') or '')
    if m:
        import datetime
        return datetime.date(*map(int, m.groups())).isocalendar()[1]
    return 99


def main():
    rows = json.load(open(os.path.join(SRC, 'chart.rows.json'), encoding='utf-8'))
    chk = json.load(open(os.path.join(SRC, 'chart.check.json'), encoding='utf-8'))
    found = {(c['cc'], c['year'], c['artist'], c['title'], c['url']) for c in chk['rows'] if c['result'] == 'found'}
    left = collections.Counter(); songs = collections.OrderedDict()
    for r in rows:
        what = KEEP.get(r['source']) or KEEP_KIND.get(r['kind'])
        if not what: left['left out by source: ' + r['kind']] += 1; continue
        if (r['cc'], r['year'], r['artist'], r['title'], r['url']) not in found: left['not found by the check'] += 1; continue
        r = dict(r, title=r["title"].strip("“”\"").strip()) if r["title"].count("“") != r["title"].count("”") else r   # a stray opening quote mark from the page
        k = (r['cc'], r['year'], norm(r['artist']), norm(r['title']))
        s = songs.setdefault(k, {'cc': r['cc'], 'year': r['year'], 'artist': r['artist'], 'title': r['title'], 'charts': {}, 'weeks': 0, 'first': 99})
        c = s['charts'].setdefault(r['source'], {'chart': NAME[r['source']], 'url': r['url'], 'page': r['page'], 'quote': r['quote'], 'weeks': 0})
        if what == 'weekly':
            n = len(r['weeks']) if r.get('weeks') else 1
            c['weeks'] += n; s['weeks'] += n; s['first'] = min(s['first'], week_no(r))
    out = []
    by = collections.defaultdict(list)
    for s in songs.values(): by[(s['cc'], s['year'])].append(s)
    for (cc, year), L in sorted(by.items()):
        L.sort(key=lambda s: (-len(s['charts']), -s['weeks'], s['first']))
        for n, s in enumerate(L, 1):
            ch = list(s['charts'].values())
            for c in ch:
                if not c['weeks']: del c['weeks']
            out.append({'cc': cc, 'year': year, 'kind': 'combined', 'pos': n, 'artist': s['artist'], 'title': s['title'],
                        'url': ch[0]['url'], 'page': ch[0]['page'], 'charts': ch, **({'weeks': s['weeks']} if s['weeks'] else {})})
    json.dump(out, open(os.path.join(H, 'chart.rows.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
    json.dump({'date': chk['date'], 'rows': [{'cc': r['cc'], 'year': r['year'], 'artist': r['artist'], 'title': r['title'], 'result': 'found'} for r in out]},
              open(os.path.join(H, 'chart.check.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
    per = collections.Counter(r['cc'] for r in out)
    print('rows', len(out), dict(per), 'years', {cc: len({r['year'] for r in out if r['cc'] == cc}) for cc in per})
    print('on two or more charts', sum(1 for r in out if len(r['charts']) > 1))
    for k, v in left.most_common(): print('  left out:', v, k)


if __name__ == '__main__':
    main()
