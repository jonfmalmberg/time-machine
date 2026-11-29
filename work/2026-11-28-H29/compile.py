#!/usr/bin/env python3
"""H29: build sources.json from the survey notes below. For each source, the example row is found on the rendered
page (the table row containing `match`) and copied as the text of its cells; candidate sentences on what the chart
measures are pulled from the page for the researcher to read (only the ones chosen are kept, by `measure_quote`)."""
import json, re, html, os, urllib.parse
from w import parse

def wurl(lang, t): return 'https://%s.wikipedia.org/wiki/%s' % (lang, urllib.parse.quote(t.replace(' ', '_')))
def text(h): return re.sub(r'\s+', ' ', html.unescape(re.sub(r'(?is)<sup\b.*?</sup>|<style.*?</style>|<[^>]+>', ' ', h))).strip()

def row_with(lang, page, match):
    h = parse(lang, page) or ''
    for tb in re.findall(r'(?is)<table[^>]*class="[^"]*wikitable[^"]*"[^>]*>.*?</table>', h):
        for r in re.findall(r'(?is)<tr[^>]*>(.*?)</tr>', tb):
            cells = [text(c) for c in re.findall(r'(?is)<t[hd][^>]*>(.*?)</t[hd]>', r)]
            row = ' '.join(c for c in cells if c)
            if (match and match in row) or (not match and len([c for c in cells if c]) >= 3 and '<td' in r): return row
    return None

def sentences(lang, page, pat):
    h = parse(lang, page) or ''
    h = h.split('id="References"')[0]
    t = text(re.sub(r'(?is)<table.*?</table>', ' ', h))
    return [s.strip() for s in re.split(r'(?<=[.。])\s', t) if re.search(pat, s, re.I)][:4]

S = json.load(open('survey.notes.json', encoding='utf-8'))
out, claims = [], []
for s in S:
    lang, page = s['lang'], s['example_page']
    s['address'] = s.get('address') or wurl(lang, page)
    s['example_url'] = wurl(lang, page)
    if True:
        s['example_row'] = row_with(lang, page, s.get('match'))
        if s['example_row']: claims.append({'url': s['example_url'], 'quote': s['example_row'], 'artist': '', 'title': s['match'], 'source': s['id']})
    if s.get('measure_quote'):
        mp = s.get('measure_page', page); s['measure_url'] = wurl(lang, mp)
        claims.append({'url': s['measure_url'], 'quote': s['measure_quote'], 'artist': '', 'title': '', 'source': s['id'] + ':measure'})
    elif os.environ.get('SHOW'):
        print('##', s['id'], sentences(lang, s.get('measure_page', page), r'airplay|sales|sold|stream|download|jury|judg|vote|radio|compiled|based on|IFPI|played'))
    s.pop('match', None)
    out.append(s)
json.dump(out, open('sources.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
json.dump({'H29': claims}, open('sources.check.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print(len(out), 'sources', len(claims), 'claims', [s['id'] for s in out if s.get('match_missing') or not s.get('example_row')])
