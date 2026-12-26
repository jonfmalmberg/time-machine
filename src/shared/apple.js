/* A song that no list of ours has a sound address for is looked up in Apple's free catalogue search, by the page or by the
   player inside a chat. The nearest title and artist wins, and nothing is returned when none is near enough. */
import { fold } from './model.js';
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
/* "Chris Barber's Jazz Band" is filed under Chris Barber, "Glenn Miller and His Orchestra" under Glenn Miller. */
export const names = s => {
  const a = s.artist.split(/,| & | feat/i)[0].trim(),
    b = a
      .replace(
        /(?:['’]s)?\s+(?:(?:and|&|with|y|e|et|och|mit|og) (?:his|her|the|su|sus|seu|son|ses|hans|sein|seine|seinem)\b.*|(?:jazz ?band|orchestra|orkester|orchester|orquesta|big band|quartet|quintet|trio|sextet|ensemble|combo|band))$/i,
        '',
      )
      .trim();
  return a === b || b.length < 3 ? [a] : [a, b];
};
/* How near a found song is to the one looked for; 6 or more is the same song. */
export function near(s, artist, title, extra = '') {
  const ft = fold(s.title),
    fa = fold(artist),
    t = fold(title),
    a = fold(extra.split('|')[0]);
  let v = 0;
  if (t === ft) v += 5;
  else if (t.startsWith(ft) || ft.startsWith(t)) v += 3.4;
  else if (t.includes(ft)) v += 2;
  if (a === fa) v += 5;
  else if (a && (a.includes(fa) || fa.includes(a))) v += 3.6;
  if (/karaoke|tribute|made famous|originally performed|cover/i.test(title + extra)) v -= 6;
  if (/\blive\b|remix/i.test(title) && !/live|remix/i.test(s.title)) v -= 1.5;
  return v;
}
/* Apple turns away about one question in three for no reason it gives, and answers the same one a moment later. A browser says who
   it is by itself; our server has to be told to. */
const me =
  typeof navigator === 'object' && /Mozilla/.test(navigator.userAgent)
    ? undefined
    : { headers: { 'User-Agent': 'WorldMusicTimeMachine/2.0 (non-commercial music map)', Accept: 'application/json' } };
export async function patient(url) {
  for (let k = 0; ; k++) {
    const r = await fetch(url, me);
    if (r.status !== 403 || k > 1) return r;
    await new Promise(ok => setTimeout(ok, 350 * (k + 1)));
  }
}
/* The one of Apple's answers that is this song, with its sound and picture. */
function pick(L, s, first) {
  let best = null,
    bs = 6;
  for (const x of L || []) {
    if (!x.previewUrl) continue;
    const v = near(s, first, x.trackName, `${x.artistName}|${x.collectionName}`);
    if (v >= bs) {
      bs = v + 0.001; // of two alike, the first
      best = x;
    }
  }
  return best && { url: best.previewUrl, art: artRef(best.artworkUrl100), ap: best.trackId, at: Date.now() };
}
/* The same for Deezer, whose sound addresses run out after a while. */
export function pickDeezer(L, s, first) {
  let best = null,
    bs = 6;
  for (const x of L || []) {
    if (!x.preview) continue;
    const v = near(s, first, x.title, `${x.artist?.name}|${x.album?.title}`);
    if (v >= bs) {
      bs = v + 0.001;
      best = x;
    }
  }
  return best && ofDeezer(best);
}
export const ofDeezer = x => {
  const m = x.md5_image || x.album?.md5_image;
  return { url: x.preview, till: Date.now() + 6e5, dz: x.id, art: m ? 'dz:' + m : '', from: 'deezer' };
};
/* Returns the song's sound and picture, null when Apple has no such song, and undefined when Apple would not answer. */
export async function appleSearch(s, home = '') {
  const stores = [s.cc, home, 'US'].filter((c, i, L) => c && L.indexOf(c) === i);
  let refused = false;
  for (const first of names(s))
    for (const c of stores)
      try {
        const r = await patient(
          `https://itunes.apple.com/search?media=music&entity=song&limit=12&country=${c.toLowerCase()}&term=${encodeURIComponent(first + ' ' + s.title)}`,
        );
        if (!r.ok) {
          refused ||= r.status !== 400; // 400 is a country without a store
          continue;
        }
        const f = pick((await r.json()).results, s, first);
        if (f) return f;
      } catch (e) {
        refused = true;
      }
  return refused ? undefined : null;
}
/* The songs Apple lists for an artist, by the artist's number there. */
const lists = new Map();
function ofArtist(id, cc) {
  const k = id + cc;
  if (!lists.has(k))
    lists.set(
      k,
      patient(`https://itunes.apple.com/lookup?id=${id}&entity=song&limit=200&country=${cc.toLowerCase()}`)
        .then(r => (r.ok ? r.json() : null))
        .then(j => j?.results || [])
        .catch(() => {
          lists.delete(k);
          return [];
        }),
    );
  return lists.get(k);
}
/* How a page asks. Apple answers an iPhone's search with a link into the Music app instead of a result, but it does let an iPhone
   look up an artist's songs by number; `artist` finds that number when it is needed. */
export async function findSound(s, artist) {
  const f = /iP(hone|ad|od)/.test(navigator.userAgent) ? undefined : await appleSearch(s);
  if (f !== undefined) return f;
  const id = await artist?.();
  if (id)
    for (const c of new Set([s.cc || 'US', 'US'])) {
      const g = pick(await ofArtist(id, c), s, names(s)[0]);
      if (g) return g;
    }
  return undefined;
}
/* The song in the listener's own store (`home`, a country), as the address Apple's player wants it. A number from another country's store
   shows an empty box there: the one "Take On Me" has in Canada, Norway and Britain is unknown in the United States. */
export async function inStore(s, artist, home = 'us') {
  for (const c of new Set([home.toUpperCase(), 'US'])) {
    const cc = c.toLowerCase();
    try {
      if (s.ap) {
        const r = await patient(`https://itunes.apple.com/lookup?id=${s.ap}&country=${cc}`);
        if (r.ok && (await r.json()).resultCount) return `${cc}/song/${s.ap}`;
      }
      const id = await artist(),
        g = id && pick(await ofArtist(id, c), s, names(s)[0]);
      if (g) return `${cc}/song/${g.ap}`;
    } catch (e) {}
  }
  return '';
}
/* The same question put by our own server, to Apple and then to Deezer. It is one of many that Apple counts together, so Apple often
   tells it to wait. */
export async function askServer(s, base = '') {
  const q = new URLSearchParams({
    t: s.title,
    a: s.artist,
    c: s.cc || '',
    d: s.dz || '',
    ...(s.sv & 8 ? { i: s.id } : {}),
  });
  try {
    const r = await fetch(`${base}/api/sound?${q}`);
    if (r.ok) {
      const j = await r.json();
      return j.url ? { ...j, at: Date.now() } : null;
    }
  } catch (e) {}
  return undefined;
}
