#!/usr/bin/env python3
"""The roadmap and the coverage figures as one document for the owner's Admin page (docs/DECISIONS.md D43).

  python3 tools/roadmap.py            prints a summary and writes work/roadmap.doc.json
  python3 tools/roadmap.py --sql      prints the SQL that stores the document (run on dev, and on prod at a release)

The roadmap is read from docs/ROADMAP.md, which stays the one place the lead edits. An item is a line
"- 3.6 `status` text" under a "## 3. Title" heading. The first status tag on the line decides its state:
  `done ...`, `released ...`, `live`      done (on the live site, or finished work that is not on the site)
  `dev`                                   on the test site, waiting for the owner's review
  `night`, `built`                        built locally, goes out with the next push
  `doing`, `first part done ...`          in progress
  `review`                                waiting for the owner
  `blocked`                               blocked
  `dropped ...`                           dropped (left out of the totals)
  no tag                                  to do
Coverage is counted from data/ at the time the script runs."""
import glob, json, os, re, sys, datetime
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = os.path.join(ROOT, 'data')
TAG = re.compile(r'`((?:done|released|live|dev|night|built|doing|first part done|review|blocked|dropped|provisional)[^`]*)`')
STATE = [('dropped', 'dropped'), ('done', 'done'), ('released', 'done'), ('live', 'done'), ('provisional', 'done'), ('dev', 'dev'),
         ('night', 'built'), ('built', 'built'), ('doing', 'doing'), ('first part done', 'doing'), ('review', 'review'), ('blocked', 'blocked')]
def clean(s):
    s = re.sub(r'\[([^\]]+)\]\([^)]+\)', r'\1', s); s = s.replace('**', '').replace('`', '')
    return re.sub(r'\s+', ' ', s).strip()
def items():
    out, sec = [], None
    for line in open(os.path.join(ROOT, 'docs', 'ROADMAP.md'), encoding='utf-8'):
        m = re.match(r'^## (\d+)\. (.+)', line)
        if m: sec = {'n': int(m.group(1)), 'title': m.group(2).strip()}; continue
        if line.startswith('## '): sec = None; continue
        m = re.match(r'^- (\d+\.\d+[a-z]?) (.*)', line)
        if not m or not sec: continue
        body, tag = m.group(2), TAG.search(m.group(2)[:400])
        state = 'todo'
        if tag:
            for k, v in STATE:
                if tag.group(1).startswith(k): state = v; break
            body = body.replace(tag.group(0), '', 1)
        text = clean(body)
        out.append({'id': m.group(1), 'section': sec['n'], 'sectionTitle': sec['title'], 'state': state,
                    'tag': tag.group(1) if tag else '', 'title': text[:140] + ('…' if len(text) > 140 else ''), 'text': text[:900]})
    return out
def load(p): return json.load(open(p, encoding='utf-8'))
def coverage():
    G = load(os.path.join(D, 'genres.json')); C = load(os.path.join(D, 'countries.json'))
    with_year = sum(1 for d in glob.glob(os.path.join(D, 'scopes', 'c', '*')) if any(r.get('status') == 'year list' or r.get('basis') for f in glob.glob(os.path.join(d, '*.json')) for r in load(f)))
    with_any = len(glob.glob(os.path.join(D, 'scopes', 'c', '*')))
    defined = sum(1 for g in G if (g.get('definition') or {}).get('sound'))
    with_songs = sum(1 for g in G if os.path.exists(os.path.join(D, 'links', 'g', g['id'] + '.json')) and load(os.path.join(D, 'links', 'g', g['id'] + '.json')))
    songs = [s for f in glob.glob(os.path.join(D, 'songs', '*.json')) for s in load(f)]
    arts = [a for f in glob.glob(os.path.join(D, 'artists', '*.json')) for a in load(f)]
    chart = set(); origin = 0; rows = 0
    for f in glob.glob(os.path.join(D, 'links', 'c', '*', '*.json')):
        for l in load(f):
            if l.get('role') in ('charted', 'home', 'foreign'):
                chart.add(l.get('song')); rows += 1; origin += 1 if l.get('role') != 'charted' or l.get('origin') else 0
    by = {s['id']: s for s in songs}
    chart_genre = sum(1 for k in chart if by.get(k, {}).get('genre'))
    groups = load(os.path.join(D, 'groups.json')) if os.path.exists(os.path.join(D, 'groups.json')) else []
    near = sum(1 for g in groups if g.get('kind') == 'near')
    bar = lambda label, n, of, note='': {'label': label, 'n': n, 'of': of, 'note': note}
    return [bar('Countries with year-by-year song lists', with_year, len(C), '%d countries have some list' % with_any),
            bar('Genres with a definition', defined, len(G)),
            bar('Genres with songs on file', with_songs, len(G)),
            bar('Chart songs with a genre', chart_genre, len(chart), 'songs that appear on a country chart'),
            bar('Chart entries with the artist\'s country known', origin, rows),
            bar('Songs with a release year', sum(1 for s in songs if (s.get('released') or {}).get('year')), len(songs)),
            bar('Artist credits split into single artists', sum(1 for a in arts if not a.get('unsplit')), len(arts)),
            bar('Known styles that have a record', len(G), len(G) + near, '%d styles are search pointers only' % near),
            bar('Prompt languages', len(load(os.path.join(D, 'langs.json'))), None)]
def doc():
    I = items(); live = [i for i in I if i['state'] != 'dropped']
    return {'generated': datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%MZ'), 'items': I, 'coverage': coverage(),
            'total': len(live), 'done': sum(1 for i in live if i['state'] == 'done'),
            'next': sum(1 for i in live if i['state'] in ('dev', 'built'))}
if __name__ == '__main__':
    d = doc(); os.makedirs(os.path.join(ROOT, 'work'), exist_ok=True)
    json.dump(d, open(os.path.join(ROOT, 'work', 'roadmap.doc.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
    if '--sql' in sys.argv:
        print("insert into public.admin_roadmap (id, doc, updated_at) values (1, $doc$" + json.dumps(d, ensure_ascii=False) + "$doc$::jsonb, now()) on conflict (id) do update set doc = excluded.doc, updated_at = excluded.updated_at;")
    else:
        from collections import Counter
        print(d['done'], 'of', d['total'], 'done;', d['next'], 'before the next release;', dict(Counter(i['state'] for i in d['items'])))
        for c in d['coverage']: print(' ', c['label'], c['n'], 'of', c['of'], c['note'])
