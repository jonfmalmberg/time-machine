"""Step 4: read each artist's zh article.
  origin (person): the birthplace, from the infobox 出生地點 line, else an "出生於…/生於…" phrase in the article;
  origin (group):  the infobox 出身地 line, else the lead's place (a group is from where the lead says it is);
  based (both):    the place the lead sentence names them a singer/group of.
Every quote is a piece of the raw article text copied as it stands (asserted below). Writes read.json."""
import json, re, sys, collections
from places import place_country, countries, RX

A = json.load(open('articles.zh.json', encoding='utf-8'))
cred = json.load(open('credits.json', encoding='utf-8'))
rows = json.load(open(sys.argv[1], encoding='utf-8'))
songs = collections.defaultdict(set)
for r in rows: songs[r['artist']].add(r['title'])

GROUPW = r'組合|组合|樂隊|乐队|樂團|乐团|團體|团体|男團|女團|男团|女团|天團|天团|二人組|三人組|組合'
PERSONW = r'歌手|歌星|唱作人|音樂人|音乐人|藝人|艺人|演員|演员|主持人|饒舌者|說唱者|作曲家|作曲人|填詞人|填词人|音樂製作人|音乐制作人|創作者|创作者|藝術家|艺术家|DJ|唱片騎師|唱片骑师|節目主持|节目主持|鋼琴家|钢琴家|小提琴家|大提琴家|指揮家|指挥家|歌唱家|女高音|男高音|作詞人|作词人|模特兒|模特|網紅|网红|音樂家|音乐家'
OCC = re.compile(r'(' + GROUPW + r'|' + PERSONW + r')')
MUSIC = re.compile(r'歌手|歌星|唱作|音樂|音乐|組合|组合|樂隊|乐队|樂團|乐团|團體|团体|男團|女團|男团|女团|饒舌|说唱|說唱|歌唱|DJ|偶像')
BREAK = '\x00'


def cut_value(v):
    """The infobox value up to the first reference, comment, template or line break tag."""
    return re.split(r'<ref|<!--|\{\{|<br', v)[0].rstrip()


def infobox_line(t, keys):
    for k in keys:
        m = re.search(r'(?m)^([ \t]*\|[ \t]*(?:' + k + r')[ \t]*=[ \t]*)(.*)$', t)
        if m:
            v = cut_value(m.group(2))
            if v.strip():
                return (m.group(1) + v).strip(), v
    return None, None


def plain_map(raw):
    """The raw text as a reader sees it (links shown by their text; templates, references, comments and tags
    become a break), with, for each plain character, its position in the raw text."""
    plain, pos = [], []
    i, n = 0, len(raw)
    while i < n:
        if raw.startswith('{{', i):
            d, j = 0, i
            while j < n:
                if raw.startswith('{{', j): d += 1; j += 2; continue
                if raw.startswith('}}', j):
                    d -= 1; j += 2
                    if d == 0: break
                    continue
                j += 1
            plain.append(BREAK); pos.append(i); i = j; continue
        m = re.compile(r'<ref[^>]*/>|<ref[^>]*>.*?</ref>|<!--.*?-->|<[^>]+>', re.S).match(raw, i)
        if m: plain.append(BREAK); pos.append(i); i = m.end(); continue
        m = re.compile(r'\[\[(?:([^\[\]|]*)\|)?([^\[\]]*)\]\]').match(raw, i)
        if m:
            if ':' in (m.group(1) or m.group(2) or '') and re.match(r'(?:File|Image|文件|檔案|档案|Category|分類|分类)\s*:', m.group(1) or m.group(2), re.I):
                plain.append(BREAK); pos.append(i); i = m.end(); continue
            s = m.start(2)
            for k, ch in enumerate(m.group(2)): plain.append(ch); pos.append(s + k)
            i = m.end(); continue
        if raw.startswith("'''", i): i += 3; continue
        if raw.startswith("''", i): i += 2; continue
        plain.append(raw[i]); pos.append(i); i += 1
    return ''.join(plain), pos


def raw_span(raw, pos, a, b):
    """Raw text from plain character a to plain character b-1, inclusive."""
    return raw[pos[a]:pos[b - 1] + 1]


def lead_para(t):
    for para in t.split('\n'):
        st = para.lstrip()
        while st.startswith('{{'):                           # a template on the same line before the bold name
            d, j = 0, 0
            while j < len(st):
                if st.startswith('{{', j): d += 1; j += 2; continue
                if st.startswith('}}', j):
                    d -= 1; j += 2
                    if d == 0: break
                    continue
                j += 1
            st = st[j:].lstrip()
        para = st
        if st.startswith(('|', '{', '[[File', '[[Image', '[[文件', '<!--', '*', '#', '=', '!', ':', ';')): continue
        m = re.search(r"'''(.+?)'''", para)
        if m and m.start() <= 40 and not re.search(r'[：:]', para[:m.start()]) and not re.match(r'\s*[：:]', para[m.end():]) \
                and not re.search(r'[：:]$', m.group(1)) and len(para) > 30:
            return lead_from(t, t.find(para))
    return ''


def lead_from(t, i):
    """The lead paragraph from position i: up to the first paragraph break that is not inside a template or reference."""
    chunk = t[i:i + 6000]
    pl, pos = plain_map(chunk)
    k = pl.find('\n')
    return chunk[:pos[k]] if k > 0 else chunk


def based_from_lead(lead):
    """The first '<place> … <occupation>' run in the lead's first sentences, within one clause (no comma or stop
    between them, at most 14 characters apart)."""
    pl, pos = plain_map(lead)
    end1 = pl.find('。')
    if 0 <= end1 < 40: end1 = pl.find('。', end1 + 1)     # a short first sentence ("本名邓丽筠。"): read the second too
    for m in RX.finditer(pl):
        a = m.start()
        if end1 >= 0 and a > end1: break                    # first sentence only
        rest = pl[m.end():m.end() + 20]
        o = OCC.search(rest)
        if not o: continue
        between = rest[:o.start()]
        if re.search(r'[，。；：,;:（）()「」《》\x00\n]|出生|生於|生于|籍貫|籍贯|祖籍', between): continue
        if '、' in between and RX.search(between): continue      # "香港、台灣…": handled from the later place
        if re.match(r'(?:電台|电台|電視|电视|商業電台|商业电台|無綫|无线)', pl[m.end():]): continue   # "香港電台": a station's name
        if re.search(r'(?:出生於|出生于|出生在|生於|生于|籍貫|籍贯|祖籍|位於|位于|來自|来自|於|于)$', pl[max(0, a - 4):a]): continue
        g = re.match(r'[^，。；、\x00]{0,3}?(' + GROUPW + ')', pl[m.end() + o.end():m.end() + o.end() + 8])
        if g and not re.fullmatch(GROUPW, o.group(1)):      # "偶像歌手組合": the group word that follows wins
            b = m.end() + o.end() + g.end(); occ_word = g.group(1)
        else:
            b = m.end() + o.end(); occ_word = o.group(1)
        if re.fullmatch(GROUPW, occ_word) and re.match(r'[^，。；\x00]{0,8}?(成員|成员|主唱|團員|团员|隊員|队员|之一|隊長|队长|吉他手|鼓手|貝斯手|贝斯手|鍵琴手|鍵盤手)', pl[b:b + 14]):
            member = True                                    # "…組合軟硬天師成員": a member, so a person
        else: member = False
        plain = pl[a:b]
        # "韓國籍台灣男歌手": a nationality then the place they sing in; the place nearest the occupation is the
        # one the lead names them a singer of. "臺灣和香港歌手": two places joined by 和/與/及 are both kept.
        places = [(x.start(), x.group(0)) for x in RX.finditer(plain[:len(plain) - len(occ_word)])]
        last = places[-1]
        joined = [last]
        for q in reversed(places[:-1]):
            if re.fullmatch(r'[和與与及、/]', plain[q[0] + len(q[1]):joined[0][0]]): joined.insert(0, q)
            else: break
        cs = []
        for _, w in joined:
            c1, _x = place_country(w)
            if c1 and c1 not in cs: cs.append(c1)
        if not cs: continue
        if len(places) > len(joined):
            a = a + joined[0][0]; plain = pl[a:b]
        return raw_span(lead, pos, a, b), cs[0], cs, plain, ('成員' if member else occ_word)
    return None


def born_from_text(t):
    """'出生於X' / '生於X' in the article: the run from that word to the next comma or stop."""
    pl, pos = plain_map(t)
    for m in re.finditer(r'(?:出生於|出生于|出生在|生於|生于)([^，。；,;（）()\x00\n]{1,30})|[於于在]([^，。；,;（）()\x00\n於于在]{2,16})出生', pl):
        if re.search(r'[父母兒儿女妻夫兄弟姊妹姐哥祖]', pl[max(0, m.start() - 8):m.start()]): continue   # a relative's birthplace
        cc, cs = place_country(m.group(1) or m.group(2))
        if cc:
            return raw_span(t, pos, m.start(), m.end()), cc, cs, m.group(0)
    return None


def from_in_lead(lead, group):
    """A group 'from' a place ("來自臺灣高雄的…樂團"), or anyone the lead calls a native of a place ("西安人，")."""
    pl, pos = plain_map(lead)
    if group:
        e = pl.find('。'); first = pl[:e] if e >= 0 else pl
        m = re.search(r'(?:來自|来自)([^，。；,;（）()\x00\n]{2,16}?)(?:的|以|並|并)[^，。；\x00]*?(?:' + GROUPW + r')(?=[，。；」「\x00]|$)', first)
        if m and '由' not in first[:m.start()] and not re.search(r'(模仿|仿照|效法|師承|师承)$', first[:m.start()]):
            cc, cs = place_country(m.group(1))
            if cc: return raw_span(lead, pos, m.start(), m.start(1) + len(m.group(1))), cc, cs, m.group(0), 'lead: from'
    for m in re.finditer(r'(?:^|[，。）\x00])([^，。；、,;（）()\x00\n]{2,14}人)[，。、]', pl):
        w = m.group(1)
        if re.search(r'(藝人|艺人|主持人|唱作人|音樂人|音乐人|創辦人|创办人|填詞人|填词人|作曲人|製作人|制作人|負責人|负责人|代言人|經理人|经理人|傳人|传人|族人|華人|华人|名人|新人|男人|女人|夫人|詩人|诗人|商人|軍人|军人|工人|家人|成人|個人|个人|候選人|候选人|創作人|创作人|撰稿人|策劃人|策划人|出品人|監製人|发起人|發起人)$', w): continue
        if re.search(r'[的是為为在於于]', w): continue
        cc, cs = place_country(w[:-1])
        if cc:
            return raw_span(lead, pos, m.start(1), m.end(1)), cc, cs, w, 'lead: native of'
    return None


out = {}
for c in cred:
    for p in c['parts']:
        key = p['link'] or p['shown']
        if key in out:
            if c['credit'] not in out[key]['credits']: out[key]['credits'].append(c['credit'])
            out[key]['rows'] += c['rows']
            continue
        a = A.get(key) or {}
        rec = {'artist_key': key, 'shown': p['shown'], 'how': p['how'], 'credits': [c['credit']], 'rows': c['rows']}
        out[key] = rec
        if not a.get('title'):
            rec['result'] = 'no article'; continue
        rec['title'] = a['title']
        t = a['text']
        if a.get('disambig'):
            rec['result'] = 'ambiguous'; rec['reason'] = 'the title leads to a disambiguation page'; continue
        lead = lead_para(t)
        lpl = plain_map(lead)[0].replace(BREAK, '')
        rec['lead'] = lpl[:200]
        rec['music'] = bool(MUSIC.search(lpl[:300]))
        all_songs = set()
        for cr in rec['credits']: all_songs |= songs.get(cr, set())
        rec['names_song'] = any(s and len(s) >= 2 and s in t for s in all_songs)
        bl = based_from_lead(lead)
        if bl:
            rec['based'] = {'quote': bl[0], 'country': bl[1], 'all': bl[2], 'basis': 'lead sentence', 'plain': bl[3], 'occ': bl[4]}
        head = t[:t.find(lead)] if lead and lead in t else t[:5000]
        members = bool(re.search(r'(?m)^\s*\|\s*(現任成員|现任成员|成員|成员|members|current_members|過往成員|过往成员|former_members)\s*=', head)) or \
            bool(re.search(r'background\s*=\s*group', head))
        if bl:
            rec['kind'] = 'group' if re.fullmatch(GROUPW, bl[4]) else 'person'
            if members and rec['kind'] == 'person': rec['kind_note'] = 'infobox lists members but the lead calls it a ' + bl[4]
        else:
            rec['kind'] = 'group' if members else 'person'
        if rec['kind'] == 'group':
            line, v = infobox_line(t, [r'出身地', r'origin', r'來源', r'来源', r'成立地點', r'成立地点'])
            cc, cs = place_country(v) if v else (None, [])
            if cc:
                rec['origin'] = {'quote': line, 'country': cc, 'all': cs, 'basis': 'infobox 出身地'}
            else:
                f = from_in_lead(lead, True)
                if f: rec['origin'] = {'quote': f[0], 'country': f[1], 'all': f[2], 'basis': f[4], 'plain': f[3]}
                elif bl: rec['origin'] = dict(rec['based'], basis='lead sentence (group)')
        else:
            line, v = infobox_line(t, [r'出生地點', r'出生地点', r'出生地', r'birth_place', r'出生'])
            cc, cs = place_country(v) if v else (None, [])
            if cc:
                rec['origin'] = {'quote': line, 'country': cc, 'all': cs, 'basis': 'infobox birthplace'}
            else:
                b = born_from_text(t)
                if b: rec['origin'] = {'quote': b[0], 'country': b[1], 'all': b[2], 'basis': 'article: born in', 'plain': b[3]}
                else:
                    f = from_in_lead(lead, False)
                    if f: rec['origin'] = {'quote': f[0], 'country': f[1], 'all': f[2], 'basis': f[4], 'plain': f[3]}
        for x in (rec.get('origin'), rec.get('based')):
            if x: assert x['quote'] in t, (key, x['quote'])

json.dump(out, open('read.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
C = collections.Counter()
for r in out.values():
    if 'result' in r: C[r['result']] += 1; continue
    C['origin' if r.get('origin') else 'no origin'] += 1
    C['based' if r.get('based') else 'no based'] += 1
    C[r['kind']] += 1
    if not r['music']: C['lead not music'] += 1
    if r.get('origin') and r.get('based') and r['origin']['country'] != r['based']['country']: C['born != based'] += 1
print(C)
