#!/usr/bin/env python3
"""Turn the two readers' output into the hand-back files.

  python3 work/2026-12-08-H41/make.py claims     writes sources.check.json (every row's quotes as claims),
                                                rows.all.json (every row read) and sources.measure.json
  then  python3 tools/check_evidence.py work/2026-12-08-H41/sources.check.json --out work/2026-12-08-H41/evidence-check.json
        python3 tools/check_evidence.py work/2026-12-08-H41/sources.measure.json --out work/2026-12-08-H41/evidence-check.measure.json
        python3 tools/check_chart_rows.py work/2026-12-08-H41/rows.all.json --out work/2026-12-08-H41/chart.check.json
  python3 work/2026-12-08-H41/make.py final      writes chart.rows.json, unverified.json, sources.json
"""
import collections, json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
REL = 'work/2026-12-08-H41/'
EN_B = 'https://en.wikipedia.org/wiki/Binaca_Geetmala'
HI_B = 'https://hi.wikipedia.org/wiki/%E0%A4%AC%E0%A4%BF%E0%A4%A8%E0%A4%BE%E0%A4%95%E0%A4%BE_%E0%A4%97%E0%A5%80%E0%A4%A4_%E0%A4%AE%E0%A4%BE%E0%A4%B2%E0%A4%BE'
HGM = 'https://www.hindigeetmala.net/geetmala/binaca_geetmala_1976.php'
HGMT = 'https://www.hindigeetmala.net/geetmala/binaca_geetmala_topper.php'
EN_I = 'https://en.wikipedia.org/wiki/Israeli_Annual_Hebrew_Song_Chart'
HE = 'https://he.wikipedia.org/wiki/' + '%D7%9E%D7%A6%D7%A2%D7%93_%D7%94%D7%A4%D7%96%D7%9E%D7%95%D7%A0%D7%99%D7%9D_%D7%94%D7%A2%D7%91%D7%A8%D7%99_%D7%94%D7%A9%D7%A0%D7%AA%D7%99_'


def he(decade):
    import urllib.parse
    return HE + urllib.parse.quote(decade, safe="()'\",:–")


MEASURE = [
    ('in', EN_B, 'The songs were initially ranked by a combination of the number of records sold in India and listener votes.'),
    ('in', EN_B, 'The year-end lists were compiled based on points earned by songs through the year.'),
    ('in', EN_B, 'They also broadcast annual year-end lists from 1954 to 1993.'),
    ('in', EN_B, 'It was broadcast on Radio Ceylon from 1952 to 1988 and then shifted to the Vividh Bharati Service of All India Radio network in 1989 where it ran until 1994.'),
    ('in', HI_B, 'सन् 1954 से बिनाका गीतमाला काउंट डाउन (count down) कार्यक्रम बन गया और गानों को रेटिंग दिया जाने लगा'),
    ('in', HI_B, 'गीतों के रेकॉर्ड के बिक्री के आंकड़े (sales figure) एकत्रित किये जाते थे लोकप्रियता के निर्धारण के लिये और श्रोताओं के मत (vote) भी लिये जाते थे'),
    ('in', HI_B, 'परंतु बाद में यह पता चलने पर कि कई गानों के लिये श्रोतागण फर्जी नामों के अनेक मतपत्र भेज देते हैं, व्होटिंग की पद्धति को समाप्त कर दिया गया'),
    ('in', HI_B, 'और कार्यक्रम के 42वें वर्ष में इस कार्यक्रम को बंद कर दिया गया'),
    ('in', HGM, 'Binaca Geetmala Annual List for Year 1976'),
    ('in', HGMT, 'Binaca Geetmala Topper - 1953 to 1993'),
    ('il', EN_I, 'It has been broadcast on radio each year on the eve of Rosh Hashanah since 1969.'),
    ('il', EN_I, 'The annual charts summarize the weekly rankings broadcast during the previous year.'),
    ('il', EN_I, 'The results are determined primarily through listeners’ votes, sometimes combined with consideration of weekly chart performance.'),
    ('il', he('(ה\'תשכ"ג–ה\'תשכ"ט)'), 'העורך חיים קינן והחיילת דליה הלר ייסדו את המצעד העברי של גלי צה"ל'),
    ('il', he('(ה\'תשכ"ג–ה\'תשכ"ט)'), 'בשנה זו גם ב"קול ישראל" הוחלט להפריד בין השירים העבריים ללועזיים ולקיים שני מצעדי פזמונים.'),
    ('il', he('(ה\'תש"ם–ה\'תשמ"ט)'), 'גלי צה"ל שידרה בפעם האחרונה את המצעד העברי, ששב רק בשלהי שנות התשעים.'),
    ('il', he('(ה\'תש"ן–ה\'תשנ"ט)'), 'רשת ג\' המשיכה לשדר את המשדר במקביל לזה המחודש של גל"צ.'),
    ('il', he('(ה\'תש"ע–ה\'תשע"ט)'), 'לראשונה נערך המצעד ללא השתתפות הצבעות הקהל ברשת ג\', אלא על סמך מצעדי הפזמונים השבועיים של התחנה, מצעדי ההשמעות הפנימיים שלה ומצעדי ההשמעות הרשמיים של אקו"ם.'),
    ('il', he('(ה\'תש"ף ואילך)'), 'שיטת חישוב תוצאות 30 השירים הגדולים נעשתה לפי נתוני רשתות הסטרימינג המובילות בשילוב נתוני השמעות באדיבות מדיה פורסט.'),
    ('il', he('(ה\'תש"ף ואילך)'), 'המצעד סיכם את נתוני ההשמעות בתחנות הרדיו בשנה החולפת לפי נתוני מדיה פורסט'),
]

SOURCES = {
    'in-binaca-annual': dict(country='IN', source='Binaca Geetmala annual list (year-end countdown of Hindi film songs), as hindigeetmala.net lists it',
                             pattern='https://www.hindigeetmala.net/geetmala/binaca_geetmala_<year>.php?page=<n> (ten songs a page; English Wikipedia cites the older addresses http://www.hindigeetmala.net/binaca_geetmala_<year>.htm, which redirect here)',
                             address='https://www.hindigeetmala.net/geetmala/binaca_geetmala_1953.php',
                             measure='record sales and listener votes, then points earned through the year (as English and Hindi Wikipedia describe the show; the site itself says nothing on method)', measure_kind='sales and votes'),
    'in-binaca-topper': dict(country='IN', source='Binaca Geetmala top song of each year, English Wikipedia table "Lists of top songs per year"',
                             pattern='one page', address=EN_B, measure='as in-binaca-annual (its first place)', measure_kind='sales and votes'),
    'in-binaca-topper-hgm': dict(country='IN', source='Binaca Geetmala top song of each year, hindigeetmala.net "Binaca Geetmala Topper - 1953 to 1993"',
                                 pattern='https://www.hindigeetmala.net/geetmala/binaca_geetmala_topper.php?page=<n>', address=HGMT,
                                 measure='as in-binaca-annual (its first place)', measure_kind='sales and votes'),
    'il-songofyear-en': dict(country='IL', source='Israeli Annual Hebrew Song Chart, Song of the Year, English Wikipedia table "Winners"',
                             pattern='one page', address=EN_I, measure='listener votes, sometimes with weekly chart performance; the page does not say which station\'s parade the column follows', measure_kind='votes'),
    'il-reshet-gimel': dict(country='IL', source='Annual Hebrew song parade of Kol Yisrael / Reshet Gimel / Kan Gimel (public radio), Hebrew Wikipedia decade pages',
                            pattern='https://he.wikipedia.org/wiki/מצעד_הפזמונים_העברי_השנתי_(<Hebrew years>), seven pages', address=he('(ה\'תש"ל–ה\'תשל"ט)'),
                            measure='listener votes with the weekly parades; from 2013 no listener votes, the station\'s weekly parades and airplay counts; 2024 streaming with Media Forest airplay (sentences below)', measure_kind='votes, later airplay and streaming'),
    'il-galatz': dict(country='IL', source='Annual Hebrew song parade of Galei Tzahal / Galgalatz (army radio), Hebrew Wikipedia decade pages',
                      pattern='as il-reshet-gimel', address=he('(ה\'תש"ל–ה\'תשל"ט)'),
                      measure='listener votes with the weekly parades (the English page\'s general sentence); no Galgalatz-specific sentence found', measure_kind='votes'),
    'il-unlabelled': dict(country='IL', source='Annual Hebrew song parade, a list on the Hebrew Wikipedia decade pages that no line names a station for',
                          pattern='as il-reshet-gimel', address=he('(ה\'תש"ן–ה\'תשנ"ט)'), measure='as il-reshet-gimel or il-galatz; which one the page does not say', measure_kind='votes'),
    'il-other': dict(country='IL', source='Other annual lists on the Hebrew decade pages: Media Forest and ACUM airplay, mako / Hitlist, ynet and Radio Tel Aviv, regional radio, Kan Moreshet Jewish parade, karaoke site and others; `label` names each',
                     pattern='as il-reshet-gimel', address=he('(ה\'תש"ף ואילך)'), measure='differs per list; Media Forest and ACUM lists are radio airplay (sentence below); the others are not described on the page', measure_kind='mixed'),
}


def claims():
    B = json.load(open(os.path.join(HERE, 'rows.binaca.json'), encoding='utf-8'))
    I = json.load(open(os.path.join(HERE, 'rows.israel.json'), encoding='utf-8'))
    rows, unread = [], []
    for r in B + I:
        if 'unread' in r:
            unread.append(r); continue
        r.setdefault('dates', []); r.setdefault('section', None); r['title_on_page'] = r['title']
        r.setdefault('quote_form', 'rank and title as the page text runs' if r['source'].startswith('in-binaca-annual') or r['source'] == 'in-binaca-topper-hgm' else 'the row, cells in page order')
        r.pop('quote_on_page', None)
        rows.append(r)
    C = []
    for i, r in enumerate(rows):
        r['n'] = i
        C.append({'url': r['url'], 'quote': r['quote'], 'artist': r['artist'], 'title': r['title'], 'n': i, 'part': 1})
        if r.get('quote2'):
            C.append({'url': r['url'], 'quote': r['quote2'], 'artist': r['artist'], 'title': r['title'], 'n': i, 'part': 2})
    json.dump({'rows': C}, open(os.path.join(HERE, 'sources.check.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
    json.dump(rows, open(os.path.join(HERE, 'rows.all.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
    json.dump(unread, open(os.path.join(HERE, 'unread.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
    json.dump({'measure': [{'url': u, 'quote': q, 'country': c} for c, u, q in MEASURE]},
              open(os.path.join(HERE, 'sources.measure.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
    print('rows', len(rows), 'claims', len(C), 'unread', len(unread))


def final():
    rows = json.load(open(os.path.join(HERE, 'rows.all.json'), encoding='utf-8'))
    ev = json.load(open(os.path.join(HERE, 'evidence-check.json'), encoding='utf-8'))
    ck = json.load(open(os.path.join(HERE, 'chart.check.json'), encoding='utf-8'))['rows']
    me = json.load(open(os.path.join(HERE, 'evidence-check.measure.json'), encoding='utf-8'))
    unread = json.load(open(os.path.join(HERE, 'unread.json'), encoding='utf-8'))
    res = collections.defaultdict(dict)
    C = json.load(open(os.path.join(HERE, 'sources.check.json'), encoding='utf-8'))['rows']
    for e in ev:                                   # the checker's n is the claim's place in the file
        c = C[e['n']]
        res[c['n']][c['part']] = e['result']
    good, bad = [], []
    for r, c in zip(rows, ck):
        r['check'] = {'quote': res[r['n']].get(1), 'chart': c['result']}
        if r.get('quote2'):
            r['check']['quote2'] = res[r['n']].get(2)
        n = r.pop('n')
        (good if all(v == 'found' for v in r['check'].values()) else bad).append(r)
    for u in unread:
        bad.append(dict(u, reason='the reader could not split this list entry into title and singer'))
    for b in bad:
        b.setdefault('reason', 'a check failed: ' + json.dumps(b.get('check'), ensure_ascii=False))
    for name, recs in (('chart.rows.json', good), ('unverified.json', bad)):     # one record per line
        with open(os.path.join(HERE, name), 'w', encoding='utf-8') as f:
            f.write('[\n' + ',\n'.join(json.dumps(r, ensure_ascii=False) for r in recs) + '\n]\n')
    mq = collections.defaultdict(list)
    for m in me:
        mq[m['url']].append({'url': m['url'], 'quote': m['quote'], 'check': m['result']})
    out = []
    for sid, s in SOURCES.items():
        rs = [r for r in good if r['source'] == sid]
        ys = sorted({r['year'] for r in rs})
        quotes = [q for (c, u, _q) in MEASURE if c == s['country'].lower() for q in mq[u] if q['quote'] == _q]
        out.append(dict(id=sid, **s, years='%d to %d (%d years)' % (ys[0], ys[-1], len(ys)) if ys else 'none',
                        records=len(rs), measure_quotes=quotes))
    json.dump(out, open(os.path.join(HERE, 'sources.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print('kept', len(good), 'unverified', len(bad), collections.Counter(r['source'] for r in good))


if __name__ == '__main__':
    {'claims': claims, 'final': final}[sys.argv[1]]()
