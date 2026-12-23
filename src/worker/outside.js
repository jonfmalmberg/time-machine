/* Songs that the library does not have: does Apple's catalogue have one, or Deezer's when Apple has no time for us (it answers our
   server seldom)? null: neither has it. false: neither answered, which says nothing about the song. */
import { patient } from '../shared/apple.js';
import { fold } from '../shared/model.js';
export async function outside(artist, title, cc = 'us') {
  const ft = fold(title),
    fa = fold(artist),
    near = (name, by, more) => {
      const t = fold(name),
        a = fold(by);
      let v = t === ft ? 5 : t.startsWith(ft) || ft.startsWith(t) ? 3.5 : t.includes(ft) && ft.length > 3 ? 2 : 0;
      if (!v) return 0;
      v +=
        a === fa
          ? 5
          : a.includes(fa) || fa.includes(a)
            ? 4
            : fa.split(' ').some(w => w.length > 3 && a.includes(w))
              ? 2
              : 0;
      return /karaoke|tribute|made famous|originally performed/i.test(name + by + more) ? v - 8 : v;
    },
    best = (L, of) => {
      let b = null,
        bv = 6.9;
      for (const x of L || []) {
        const v = near(...of(x));
        if (v > bv) {
          bv = v;
          b = x;
        }
      }
      return b;
    };
  let heard = false;
  for (const c of new Set([String(cc || 'us').toLowerCase(), 'us']))
    try {
      const r = await patient(
        `https://itunes.apple.com/search?media=music&entity=song&limit=10&country=${c}&term=${encodeURIComponent(artist + ' ' + title)}`,
      );
      if (!r.ok) continue;
      const x = best((await r.json()).results, x => [x.trackName, x.artistName, x.collectionName]);
      heard = true;
      if (x)
        return {
          ap: x.trackId,
          title: tidy(x.trackName),
          artist: x.artistName,
          year: +String(x.releaseDate || '').slice(0, 4) || 0,
          art: artRef(x.artworkUrl100),
          prev: prevRef(x.previewUrl),
        };
    } catch (e) {}
  try {
    const r = await patient(`https://api.deezer.com/search?limit=10&q=${encodeURIComponent(artist + ' ' + title)}`),
      { data } = await r.json(),
      x = best(data, x => [x.title, x.artist?.name, x.album?.title]);
    heard ||= !!data; // its quota error comes with 200 and no data
    if (x) {
      const m = x.md5_image || x.album?.md5_image;
      return { dz: x.id, title: tidy(x.title), artist: x.artist.name, year: 0, art: m ? 'dz:' + m : '', prev: '' };
    }
  } catch (e) {}
  return heard ? null : false;
}
/* A title as people know it: "Rain", not "Rain (Remastered 2009)" or "Rain (feat. Somebody)". */
const tidy = t =>
  String(t || '')
    .replace(/\s*[([](?:feat\.?|ft\.?|with (?=[A-Z0-9])(?!You\b|Me\b))[^)\]]*[)\]]/g, '')
    .replace(/\s*[([][^)\]]*\b(?:re-?master(?:ed)?|album version|radio edit|explicit|mono|stereo)\b[^)\]]*[)\]]/gi, '')
    .replace(/\s+-\s+(?:\d{4}\s+)?(?:digital\s+)?re-?master.*$/i, '')
    .trim() || t;
export const artRef = u => {
  const m = /thumb\/([^/]+)\/v4\/..\/..\/..\/([0-9a-f-]{36})\/(.+)\/\d+x\d+/.exec(u || '');
  if (m) return `${m[1]}/${m[2].replace(/-/g, '')}/${m[3]}`;
  const n = /\/image\/thumb\/(.+)\/\d+x\d+/.exec(u || '');
  return n ? '~' + n[1] : '';
};
export const prevRef = u => {
  const m = /itunes-assets\/AudioPreview(\d*)\/v4\/..\/..\/..\/([0-9a-f-]{36})\/mzaf_(\d+)\.(.+)$/.exec(u || '');
  if (m) return `${m[1]}/${m[2].replace(/-/g, '')}/${m[3]}${m[4] === 'plus.aac.p.m4a' ? '' : '/' + m[4]}`;
  const n = /audio-ssl\.itunes\.apple\.com\/itunes-assets\/(.+)$/.exec(u || '');
  return n ? '~' + n[1] : '';
};
