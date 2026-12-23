"""Which recording of a song ListenBrainz counts its listeners under. MusicBrainz publishes the list twice a month as "canonical data"
(CC0, https://data.metabrainz.org/pub/musicbrainz/canonical_data/).

python3 17_canonical.py musicbrainz-canonical-dump-….tar.zst     to rec_canon.tsv, and lb_rec_ids5.txt for step 3"""

import os, sys, tarfile, uuid

import zstandard

from common import CACHE, lines

pack = lambda x: bytes.fromhex(x.replace('-', ''))
want = {pack(m) for j in lines('c2_titles.jsonl') for m in j[5]}
want |= {pack(j['mb']) for j in lines('songs_mb.jsonl') if j.get('mb')}
print('recordings of ours', len(want), flush=True)
to = {}
with open(sys.argv[1], 'rb') as f:
    z = zstandard.ZstdDecompressor().stream_reader(f, read_across_frames=True)
    with tarfile.open(fileobj=z, mode='r|') as tar:
        for entry in tar:
            if entry.name.endswith('canonical_recording_redirect.csv'):
                for l in tar.extractfile(entry):
                    a, b = l.decode().split(',', 2)[:2]
                    if len(a) == 36 and pack(a) in want:
                        to[pack(a)] = pack(b)
print('counted under another recording', len(to), flush=True)
name = lambda b: str(uuid.UUID(bytes=b))
with open(os.path.join(CACHE, 'rec_canon.tsv'), 'w') as g:
    for a, b in to.items():
        g.write(f'{name(a)}\t{name(b)}\n')
asked = {l.split('\t', 1)[0] for l in open(os.path.join(CACHE, 'lb_r.tsv'))}
# what the services show, and what was released more than twice, is worth a question; a recording without a redirect is its own canonical one
ask = set()
for j in lines('c2_titles.jsonl'):
    if j[3] > 2:
        for m in j[5]:
            c = to.get(pack(m))
            ask.add(name(c) if c else m)
ask |= {name(to[pack(j['mb'])]) for j in lines('songs_mb.jsonl') if j.get('mb') and pack(j['mb']) in to}
ask -= asked
open(os.path.join(CACHE, 'lb_rec_ids5.txt'), 'w').write('\n'.join(sorted(ask)))
print('to ask', len(ask))
