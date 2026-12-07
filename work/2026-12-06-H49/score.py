"""H49: build score.json and assignments.json from the batch files.
Verdict rule: right = the classifier's top is one of the filed genres mapped to our list, or our only
counterpart for the filed name (plain "pop" or "hip hop" for a song of a country that has its own pop or hip hop record;
Tin Pan Alley for traditional pop before 1955; Finnish tango inside iskelma); near = the top is a parent or child on our
tree (data/parentage.json plus H48's proposed links) of a filed genre; wrong = neither;
no counterpart = the filed genre has nothing in our list (then `nearest` says whether the top is the nearest we have);
nothing filed = no source filed a genre. Every verdict that is not mechanical is in JUDGED with its reason."""
import json, subprocess, collections
par = json.load(open('../../data/parentage.json')) + json.loads(subprocess.check_output(
    ['git', 'show', 'origin/helper/2026-12-05-h48:work/2026-12-05-H48/parentage.proposed.json']))
fam = {(p['from'], p['to']) for p in par}
names = {g['id']: g['name'] for g in json.load(open('genres.used.json'))}
songs = {s['song']: s for s in json.load(open('songs.json'))}
first = {}
for i in range(1, 7):
    for x in json.load(open(f'batches/first.{i}.json')): first[x['song']] = x
JUDGED = {  # artist prefix -> (verdict, nearest or None, reason)
 'Uma2rman': ('wrong', None, 'Album filed alternative rock and pop rock; Russian rock in our definition is the poetic rock scene, not tree-linked to pop rock.'),
 'Celia Cruz': ('no counterpart', None, 'Filed as bembé, which we do not have; the source page also returned HTTP 502 at the evidence check, so this item is not scored.'),
 'Trini Lopez': ('no counterpart', True, 'Filed folk rock, which we lack (H33 plans it); folk revival is our nearest.'),
 'Bing Crosby': ('right', None, 'Filed traditional pop; for a 1944 crooner record our counterpart is Tin Pan Alley, whose definition is that sound.'),
 'Rauli Badding': ('near', None, 'Called a Finnish rock classic; our counterpart is suomirock (the classifier\'s second choice), a child of iskelma.'),
 'Nelly': ('no counterpart', True, 'Filed plain hip hop; we have no general hip hop record for the 2000s (hiphop is old-school); pop-rap is the nearest.'),
 '沢田研二': ('no counterpart', False, 'Filed rock; we have no general rock record. Pop rock is nearer than kayokyoku for a record filed as rock.'),
 'Carlos Vives': ('no counterpart', True, 'Filed tropipop, which we lack; it is vallenato-pop, so vallenato or Latin pop are equally near.'),
 'Kurt Darren': ('right', None, 'Artist filed pop, dance-pop, pop rock; for an Afrikaans singer our counterpart of pop is Afrikaans pop (artist level only).'),
 'Bituin Escalante': ('right', None, 'Artist filed pop; for a Filipino singer our counterpart is Manila sound and OPM (artist level only).'),
 'Karan Aujla': ('wrong', None, 'Filed only through the film soundtrack album (feature film soundtrack -> filmi); the song is a Punjabi pop number. Strict reading kept; arguable.'),
 'محمد منير': ('right', None, 'Artist filed Egyptian pop music first; our counterpart is modern Arabic pop (artist level only).'),
 'Roberto Carlos': ('near', None, 'Album filed MPB, música romântica, rock, soul and more; música romântica is the Brazilian counterpart of the balada, though our record is Spanish-language.'),
 'Nik & Jay': ('right', None, 'Album filed hip hop and pop; for a Danish rap duo our counterpart is Danish hip hop.'),
 'Johnny Kraaykamp': ('no counterpart', True, 'Filed Nederpop, feestmuziek and bostella, none of which we have; levenslied is our nearest for Dutch party sing-along.'),
 'Céline Dion': ('right', None, 'Filed pop; our counterpart for English-language mainstream pop is pop rock and mainstream pop.'),
 'The MASH': ('nothing filed', None, 'The page files only a later cover; nothing for this version.'),
 'Gülşen': ('right', None, 'Filed pop and electropop; for a Turkish pop song our counterpart of pop is Turkish pop.'),
 'Justin Timberlake': ('wrong', None, 'Filed pop, progressive pop and R&B; pop maps to pop rock and mainstream pop, which is not tree-linked to dance-pop.'),
 'Garland Jeffreys': ('no counterpart', True, 'Album filed plain rock; pop rock is our nearest.'),
 'Vicky Sampson': ('near', None, 'Only source: the album won a pop award; South African Afro-pop is the South African pop record but begins in 1998, after this 1996 song.'),
 'Mirkelam': ('right', None, 'Artist filed pop and pop rock; for a Turkish singer our counterpart of pop is Turkish pop (artist level only).'),
 'Bridie Gallagher': ('no counterpart', True, 'Artist filed only "Irish"; Anglo-Celtic folk ballads is our nearest for Irish ballads of the 1950s.'),
 'Marshmello and Bastille': ('wrong', None, 'Filed dance-pop and EDM trap; EDM-pop is a grandchild of dance-pop through electropop, not a parent or child. Strict reading kept; arguable.'),
 'Henry Theel': ('right', None, 'Filed tango; a Finnish tango, which our list places in Finnish iskelmä and Finnish tango.'),
 'Madonna': ('no counterpart', True, 'Filed dance-rock, which we lack; dance-pop is our nearest.'),
 'Dido': ('no counterpart', True, 'Filed soft pop, which we lack; pop rock and mainstream pop is our nearest.'),
 'Wham!': ('right', None, 'Filed dance-pop (and bubblegum, which the scorer mapped to our US 1960s bubblegum pop; that second mapping is a stretch but does not change the verdict).'),
}
def judge(a, s):
    for k, v in JUDGED.items():
        if s['artist'].startswith(k): return v
    return None
rows = []
for i in range(1, 5):
    for f in json.load(open(f'batches/filed.{i}.json')):
        a = first[f['song']]; s = songs[f['song']]; t = a['top']; ids = f.get('filed_ids') or []
        if t in ids: v = 'right'
        elif any((t, x) in fam or (x, t) in fam for x in ids): v = 'near'
        elif ids: v = 'wrong'
        else: v = 'no counterpart'
        j = judge(a, s); nearest = None; reason = 'mechanical'
        if j: v, nearest, reason = j
        rows.append({'song': f['song'], 'artist': s['artist'], 'title': s['title'], 'year': s['year'], 'country': s['country'],
                     'sonnet': {'top': t, 'name': names[t], 'confidence': a['confidence'], 'next': a['next'], 'known': a['known']},
                     'filed': f.get('filed'), 'filed_ids': ids, 'level': f.get('level'), 'url': f.get('url'), 'quote': f.get('quote'),
                     'infobox': f.get('infobox'), 'scorer_note': f.get('note'), 'verdict': v, 'nearest': nearest, 'verdict_basis': reason})
json.dump(rows, open('score.json', 'w'), ensure_ascii=False, indent=1)
c = collections.Counter(r['verdict'] for r in rows); print(c)
print('by confidence', collections.Counter((r['sonnet']['confidence'], r['verdict']) for r in rows))
print('by level', collections.Counter((r['level'], r['verdict']) for r in rows))
print('song/album only', collections.Counter(r['verdict'] for r in rows if r['level'] in ('song', 'album')))
print('wrong genres', collections.Counter(r['sonnet']['top'] for r in rows if r['verdict'] == 'wrong'))
print('near genres', collections.Counter(r['sonnet']['top'] for r in rows if r['verdict'] == 'near'))
print('nearest', collections.Counter(r['nearest'] for r in rows if r['verdict'] == 'no counterpart'))
print('known', collections.Counter((r['sonnet']['known'], r['verdict']) for r in rows))
# assignments
settled = {}
for i in (1, 2):
    for x in json.load(open(f'batches/settled.{i}.json')): settled[x['song']] = x
out = []
for sid, a in first.items():
    s = songs[sid]; r = {k: s[k] for k in ('song', 'artist', 'title', 'year', 'country', 'decade', 'role')}
    r['first'] = a
    if sid in settled:
        o = settled[sid]; r.update(top=o['top'], top_name=names[o['top']], next=o['next'], confidence=o['confidence'],
                                   none_fits=o['none_fits'], settled_by='opus', opus=o)
    else:
        r.update(top=a['top'], top_name=names[a['top']], next=a['next'], confidence=a['confidence'], none_fits=False, settled_by='sonnet')
    out.append(r)
json.dump(out, open('assignments.json', 'w'), ensure_ascii=False, indent=1)
nf = [{'song': r['song'], 'artist': r['artist'], 'title': r['title'], 'year': r['year'], 'country': r['country'], 'nearest': r['top'],
       'missing': r['opus'].get('missing'), 'note': r['opus'].get('note')} for r in out if r['settled_by'] == 'opus' and r['none_fits']]
json.dump(nf, open('none_fits.json', 'w'), ensure_ascii=False, indent=1)
print('none fits after lookup', len(nf))
ch = [r for r in out if r['settled_by'] == 'opus' and r['top'] != r['first']['top']]
print('opus changed', len(ch), 'of', sum(1 for r in out if r['settled_by'] == 'opus'))
print('opus final conf', collections.Counter(r['confidence'] for r in out if r['settled_by'] == 'opus'))
print('opus about', collections.Counter(r['opus'].get('about') for r in out if r['settled_by'] == 'opus'))
print('top genres all', collections.Counter(r['top'] for r in out).most_common(12))
