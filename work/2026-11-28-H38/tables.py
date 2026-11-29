"""Read every table on a rendered Wikipedia page, with the text that comes before it (its heading or the title of a
collapsed box), so that rows can be tied to a year. Rowspans are filled in for the meaning of a row, but the quote for a
row is only the text that the row itself carries on the page."""
import html, re
from html.parser import HTMLParser
from wiki import fetch

class P(HTMLParser):
    def __init__(s):
        super().__init__(convert_charrefs=True); s.tables = []; s.stack = []; s.ctx = ''; s.skip = 0; s.heads = []
    def handle_starttag(s, t, a):
        a = dict(a)
        if t in ('style', 'script') or (t == 'sup' and 'reference' in (a.get('class') or '')) or (t == 'span' and 'mw-editsection' in (a.get('class') or '')):
            s.skip += 1; s.skipt = getattr(s, 'skipt', []) + [t]; return
        if s.skip:
            if t == s.skipt[-1]: s.skip += 1; s.skipt.append(t)
            return
        if t == 'table':
            s.stack.append({'ctx': s.ctx[-400:], 'heads': list(s.heads), 'rows': [], 'cls': a.get('class') or ''})
        elif s.stack and t == 'tr': s.stack[-1]['rows'].append([])
        elif s.stack and t in ('td', 'th'):
            tb = s.stack[-1]
            if not tb['rows']: tb['rows'].append([])
            tb['rows'][-1].append({'th': t == 'th', 'text': '', 'rs': int(re.sub(r'\D', '', a.get('rowspan') or '1') or 1), 'cs': int(re.sub(r'\D', '', a.get('colspan') or '1') or 1), 'style': (a.get('style') or '') + ' ' + (a.get('bgcolor') or '')})
        elif t in ('br', 'li', 'p', 'div', 'h2', 'h3', 'h4'): s._txt(' ')
        if t in ('h2', 'h3', 'h4'): s.inh = t; s.htxt = ''
    def handle_endtag(s, t):
        if s.skip:
            if t == s.skipt[-1]: s.skip -= 1; s.skipt.pop()
            return
        if t == 'table' and s.stack:
            tb = s.stack.pop()
            if s.stack: return      # a nested table is left inside its cell's text
            s.tables.append(tb)
        if t in ('h2', 'h3', 'h4') and getattr(s, 'inh', None) == t:
            lvl = int(t[1]); s.heads = [h for h in s.heads if h[0] < lvl] + [(lvl, s.htxt.strip())]; s.inh = None
        if t in ('td', 'th', 'li', 'p', 'div'): s._txt(' ')
    def _txt(s, d):
        if s.stack:
            tb = s.stack[-1]
            if tb['rows'] and tb['rows'][-1]: tb['rows'][-1][-1]['text'] += d
        else: s.ctx += d
    def handle_data(s, d):
        if s.skip: return
        if getattr(s, 'inh', None): s.htxt += d
        s._txt(d)

def clean(x): return re.sub(r'\s+', ' ', x).strip()

def tables(u):
    m, body = fetch(u)
    if not body: return None
    p = P(); p.feed(body)
    out = []
    for tb in p.tables:
        grid, carry = [], {}
        for r in tb['rows']:
            if not r: continue
            row, own, styles, c = [], [], [], 0
            cells = list(r); k = 0
            while k < len(cells) or c in carry:
                if c in carry:
                    txt, left = carry[c]; row.append(txt)
                    if left > 1: carry[c] = (txt, left - 1)
                    else: del carry[c]
                    c += 1; continue
                cell = cells[k]; k += 1; txt = clean(cell['text']); own.append(txt); styles.append(cell['style'])
                for j in range(cell['cs']):
                    row.append(txt)
                    if cell['rs'] > 1: carry[c] = (txt, cell['rs'] - 1)
                    c += 1
            grid.append({'cells': row, 'own': own, 'styles': styles, 'th': all(x['th'] for x in r)})
        out.append({'ctx': clean(tb['ctx']), 'heads': [h[1] for h in tb['heads']], 'cls': tb['cls'], 'rows': grid})
    return out
