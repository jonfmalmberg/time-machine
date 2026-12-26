/* Songs that the library does not have: does Apple's catalogue have one, or Deezer's when Apple has no time for us (it answers our
   server seldom)? null: neither has it. false: neither answered, which says nothing about the song. When the title names a recording,
   "(1981 Version)", only that one will do: its title or its album has to say so. */
import { patient } from '../shared/apple.js';
import { fold, forms, recordings, tells, version } from '../shared/model.js';
export async function outside(artist, title, cc = 'us') {
  const which = version(title),
    ft = which.length ? forms(title)[1] || fold(title) : fold(title),
    fa = fold(artist),
    /* a piece of the concert hall has its number and key in between: "Goldberg Variations, BWV 988: Aria" */
    W = ft.split(' '),
    all = t => W.length > 2 && W.every(w => (' ' + t + ' ').includes(' ' + w + ' ')),
    near = (name, by, more) => {
      const t = which.length ? forms(name)[1] || fold(name) : fold(name),
        a = fold(by);
      if (which.length && tells(fold(name + ' ' + more), which) < 0.6) return 0;
      /* an album of both says "1955 & 1981"; the title then says which of the two this one is */
      if (which.length && version(name).length && tells(version(name).join(' '), which) < 0.6) return 0;
      let v =
        t === ft
          ? 5
          : t.startsWith(ft) || ft.startsWith(t)
            ? 3.5
            : all(t)
              ? 3.4 - Math.min(1, t.split(' ').length / 10)
              : t.includes(ft) && ft.length > 3
                ? 2
                : 0;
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
  /* The title as people know it, with the recording said, also where only the album says it. */
  const named = name => {
    const t = tidy(name);
    return which.length && tells(fold(t), which) < 0.6 ? `${t} (${recordings(title)[0]})` : t;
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
          title: named(x.trackName),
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
      return { dz: x.id, title: named(x.title), artist: x.artist.name, year: 0, art: m ? 'dz:' + m : '', prev: '' };
    }
  } catch (e) {}
  return heard ? null : false;
}
/* A title as people know it: "Rain", not "Rain (Remastered 2009)" or "Rain (feat. Somebody)". */
export const tidy = t =>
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
