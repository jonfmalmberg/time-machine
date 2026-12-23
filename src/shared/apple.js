/* A song that no list of ours has a sound address for is looked up in Apple's free catalogue search, by the page or by the
   player inside a chat. The nearest title and artist wins, and nothing is returned when none is near enough. */
import { fold } from './model.js';
export const refOfArt = u => {
  const m = /thumb\/([^/]+)\/v4\/..\/..\/..\/([0-9a-f-]{36})\/(.+?)\/\d+x\d+/.exec(u || '');
  return m ? `${m[1]}/${m[2].replace(/-/g, '')}/${m[3]}` : '';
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
    : { 'User-Agent': 'WorldMusicTimeMachine/2.0 (non-commercial music map)', Accept: 'application/json' };
export async function patient(url) {
  for (let k = 0; ; k++) {
    const r = await fetch(url, me && { headers: me });
    if (r.status !== 403 || k > 1) {
      globalThis.appleSaid =
        r.status +
        ' ' +
        (r.headers.get('server') || '') +
        ' ' +
        (r.headers.get('x-cache') || '') +
        ' ' +
        (r.headers.get('x-apple-partner') || '');
      return r;
    }
    await new Promise(ok => setTimeout(ok, 350 * (k + 1)));
  }
}
/* Returns the song's sound and picture, null when Apple has no such song, and undefined when Apple would not answer. */
export async function appleSearch(s, home = '') {
  const stores = [s.cc, home, 'US'].filter((c, i, L) => c && L.indexOf(c) === i);
  let refused = false;
  for (const first of names(s))
    for (const c of stores) {
      try {
        const r = await patient(
          `https://itunes.apple.com/search?media=music&entity=song&limit=12&country=${c.toLowerCase()}&term=${encodeURIComponent(first + ' ' + s.title)}`,
        );
        if (!r.ok) {
          refused ||= r.status !== 400; // 400 is a country without a store
          continue;
        }
        const j = await r.json();
        let best = null,
          bs = 0;
        for (const x of j.results || []) {
          if (!x.previewUrl) continue;
          const v = near(s, first, x.trackName, `${x.artistName}|${x.collectionName}`);
          if (v > bs) {
            bs = v;
            best = x;
          }
        }
        if (best && bs >= 6)
          return { url: best.previewUrl, art: refOfArt(best.artworkUrl100), ap: best.trackId, at: Date.now() };
      } catch (e) {
        refused = true;
      }
    }
  return refused ? undefined : null;
}
/* How a page asks. Apple answers an iPhone with a link into the Music app instead of a result, so there the question goes to our own
   server; elsewhere the page asks Apple itself and our server only when that fails. */
export async function findSound(s, base = '') {
  const phone = /iP(hone|ad|od)/.test(navigator.userAgent),
    f = phone ? undefined : await appleSearch(s);
  if (f !== undefined) return f;
  try {
    const r = await fetch(`${base}/api/sound?${new URLSearchParams({ t: s.title, a: s.artist, c: s.cc || '' })}`);
    if (r.ok) {
      const j = await r.json();
      return j.url ? { ...j, at: Date.now() } : null;
    }
  } catch (e) {}
  return undefined;
}
