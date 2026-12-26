/* What the artists somebody follows have put out lately, out of Apple's free catalogue. The page asks: Apple answers our own server next to never,
   and a phone every time. Several artists go into one question. */
import { fold } from './model.js';
import { artRef, patient, prevRef, tidy } from './apple.js';

const DAY = 864e5,
  NEW = 120 * DAY, // how long a record is new
  LOOK = 25, // records of each artist that are looked at: Apple puts the newest among the first of them
  MOST = 4, // records of one artist that are shown
  SONGS = 30; // of one record
const plain = t => t.replace(/ - (?:Single|EP)$/, ''),
  bare = t => fold(plain(t).replace(/\s*[([].*$/, '')) || fold(t);
/* Out of what Apple lists for one artist, the records that are new: [{id, title, by, art, at, kind, n}], the newest first. The same song on
   five singles (acoustic, sped up, with the video) is one record. An old recording that is put out once more is none, but a new edition of an
   old album is. */
export function newest(rows, today = Date.now()) {
  const G = new Map();
  for (const r of rows || []) {
    const at = Date.parse(r.releaseDate),
      t = r.collectionName || '',
      made = +/[℗©]\D{0,24}(\d{4})/.exec(r.copyright || '')?.[1] || 0;
    if (!at || at > today || !r.collectionId || /\b(?:dj mix|megamix|karaoke|commentary)\b/i.test(t)) continue;
    if (/^(?:various|varios|vários|verschiedene)\b/i.test(r.artistName || '')) continue;
    const x = { r, at, t, made, again: made && made < new Date(at).getUTCFullYear() - 1 };
    G.set(bare(t), [...(G.get(bare(t)) || []), x]);
  }
  const out = [];
  for (const L of G.values()) {
    const old = Math.min(...L.map(x => x.at)) < today - NEW,
      N = L.filter(x => x.at >= today - NEW && !x.again && (!old || (x.r.trackCount > 7 && x.made))),
      rank = x => (x.r.collectionExplicitness === 'cleaned' ? 0 : 2) + (/[([]/.test(plain(x.t)) ? 0 : 1),
      best = N.sort((a, b) => rank(b) - rank(a) || a.at - b.at)[0];
    if (!best) continue;
    const { r } = best,
      n = r.trackCount || 1;
    out.push({
      id: r.collectionId,
      title: tidy(plain(best.t)),
      by: r.artistName,
      art: artRef(r.artworkUrl100),
      at: Math.min(...N.map(x => x.at)),
      kind: / - EP$/.test(best.t) ? 'EP' : / - Single$/.test(best.t) || n < 3 ? 'Single' : 'Album',
      n,
    });
  }
  return out.sort((a, b) => b.at - a.at).slice(0, MOST);
}
/* The songs of such a record. A single has one, whatever else stands on it. */
export function songsOf(rec, rows) {
  const L = (rows || [])
    .filter(x => x.wrapperType === 'track' && x.kind === 'song' && x.collectionId === rec.id && x.previewUrl)
    .sort((a, b) => a.discNumber - b.discNumber || a.trackNumber - b.trackNumber);
  return (rec.kind === 'Single' ? L.slice(0, 1) : L).slice(0, SONGS).map(x => ({
    id: 'ap' + x.trackId,
    title: tidy(x.trackName),
    artist: x.artistName,
    ap: x.trackId,
    art: artRef(x.artworkUrl100),
    prev: prevRef(x.previewUrl),
    year: new Date(rec.at).getUTCFullYear(),
  }));
}
/* Which of these records are new music. `known` says, by a song's id, what the library has under that name (its row): a song from earlier years
   on a new single is an old song, and a record made of such songs a best-of. What the library has is played from there. */
export const really = (L, known) =>
  L.map(r => {
    const K = r.songs.map(s => known[s.id]).filter(Boolean),
      old = K.filter(t => t[4] && t[4] < new Date(r.at).getUTCFullYear() - 1).length;
    return old * 2 > K.length || (old && r.kind === 'Single')
      ? null
      : { ...r, songs: r.songs.map(s => (known[s.id] ? { ...s, t: known[s.id] } : s)) };
  }).filter(Boolean);
const ask = async q => {
  const r = await patient('https://itunes.apple.com/lookup?' + new URLSearchParams(q));
  return r.ok ? (await r.json()).results || [] : null;
};
/* For each of these artists, by their number at Apple, the new records with their songs; null when Apple did not answer. */
export async function releases(ids, cc = 'us') {
  const store = async q => (await ask({ ...q, country: cc })) || (cc === 'us' ? null : ask({ ...q, country: 'us' })),
    R = await store({ id: ids.join(','), entity: 'album', limit: LOOK, sort: 'recent' });
  if (!R) return null;
  /* the answer names each artist and then lists their records */
  const by = new Map(ids.map(i => [+i, []]));
  let on = null;
  for (const r of R)
    if (r.wrapperType === 'artist') on = by.get(r.artistId);
    else on?.push(r);
  const out = ids.map(i => newest(by.get(+i))),
    all = out.flat();
  if (!all.length) return out;
  const T = await store({ id: [...new Set(all.map(x => x.id))].join(','), entity: 'song', limit: SONGS });
  if (!T) return null;
  return out.map(L => L.map(x => ({ ...x, songs: songsOf(x, T) })).filter(x => x.songs.length));
}
