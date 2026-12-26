/* What a song looks like on the wire and in memory. Shared by the page and the Worker. */
export const F = {
  id: 0,
  title: 1,
  artist: 2,
  aids: 3,
  year: 4,
  genres: 5,
  art: 6,
  prev: 7,
  dz: 8,
  yt: 9,
  pop: 10,
  cc: 11,
  sv: 12, // who has it, added up: 1 Spotify, 2 Apple Music, 4 YouTube, 8 the Internet Archive
};
const dash = h => `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
const tree = h => `${h.slice(0, 2)}/${h.slice(2, 4)}/${h.slice(4, 6)}/${dash(h)}`;
/* Apple's artwork and 30-second previews live at long addresses made of a folder, a number and a file name. The library
   stores the parts; these put the address back together. A picture that only Deezer has is kept as dz:number, and the label of an old
   record, which the Internet Archive photographed, as ia:side or ia:side/picture. The label fills the middle of that photograph. */
export function artUrl(ref, size = 100) {
  if (!ref) return '';
  if (ref.startsWith('dz:'))
    return `https://cdn-images.dzcdn.net/images/cover/${ref.slice(3)}/${size}x${size}-000000-80-0-0.jpg`;
  if (ref.startsWith('ia:')) {
    const [side, file = side + '_itemimage.jpg'] = ref.slice(3).split('/');
    return `https://iiif.archive.org/image/iiif/3/${side}%2F${encodeURIComponent(file)}/pct:14,14,72,72/${size},/0/default.jpg`;
  }
  if (ref[0] === '~') return `https://is1-ssl.mzstatic.com/image/thumb/${ref.slice(1)}/${size}x${size}bb.webp`;
  const i = ref.indexOf('/'),
    j = ref.indexOf('/', i + 1);
  return `https://is1-ssl.mzstatic.com/image/thumb/${ref.slice(0, i)}/v4/${tree(ref.slice(i + 1, j))}/${ref.slice(j + 1)}/${size}x${size}bb.webp`;
}
export function prevUrl(ref) {
  if (!ref) return '';
  if (ref[0] === '~') return 'https://audio-ssl.itunes.apple.com/itunes-assets/' + ref.slice(1);
  const p = ref.split('/');
  return `https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview${p[0]}/v4/${tree(p[1])}/mzaf_${p[2]}.${p[3] || 'plus.aac.p.m4a'}`;
}
/* A song no genre of the tree is known for carries one plain word instead, written "~jazz". */
export const WORDS = {
  pop: 'Pop',
  rock: 'Rock',
  hiphop: 'Hip hop',
  rnb: 'Soul and R&B',
  electronic: 'Electronic',
  dance: 'Dance',
  jazz: 'Jazz',
  classical: 'Classical',
  metal: 'Metal',
  blues: 'Blues',
  reggae: 'Reggae',
  country: 'Country',
  folk: 'Folk',
  latin: 'Latin',
  world: 'World',
  soundtrack: 'Film and stage',
  gospel: 'Christian and gospel',
  kids: 'For children',
  holiday: 'Holiday',
  comedy: 'Comedy',
};
/* What a song is about, as Wikipedia files it (tools/library/themes.txt). */
/* Kinds of songs that people ask for by name: as Wikipedia files them, and one-hit wonders as the charts and the listeners tell
   (tools/site_data.py). The filter "Theme" offers them beside what songs are about. */
export const TYPES = {
  women: 'By women',
  girls: 'Bands of women',
  ones: 'Number ones',
  onehit: 'One-hit wonders',
  duets: 'Duets',
  eurovision: 'Eurovision',
  winners: 'Won Eurovision',
  film: 'Film themes',
  tv: 'Television themes',
  oscars: 'Won an Oscar',
  grammy: 'Won a Grammy',
  bond: 'James Bond',
  novelty: 'Novelty songs',
  banned: 'Banned songs',
  diss: 'Diss tracks',
  answer: 'Answers to a song',
  after: 'Out after a death',
  feminist: 'Women’s anthems',
  cup: 'World Cup',
  acappella: 'Voices only',
  medley: 'Medleys',
};
/* What a song can be played on (tools/site_data.py), as the filter names it. */
export const INSTRUMENTS = {
  piano: 'Piano',
  guitar: 'Guitar',
  saxophone: 'Saxophone',
  trumpet: 'Trumpet',
  trombone: 'Trombone',
  clarinet: 'Clarinet',
  flute: 'Flute',
  violin: 'Violin',
  cello: 'Cello',
  harp: 'Harp',
  accordion: 'Accordion',
  harmonica: 'Harmonica',
  organ: 'Organ',
  sitar: 'Sitar',
  oud: 'Oud',
  kora: 'Kora',
  banjo: 'Banjo',
  ukulele: 'Ukulele',
  pipes: 'Bagpipes',
  quartet: 'String quartet',
  orchestra: 'Orchestra',
  choir: 'Choir',
};
export const THEMES = {
  heartache: 'Heartache',
  love: 'Love',
  lonely: 'Loneliness',
  cheating: 'Cheating',
  desire: 'Desire',
  friends: 'Friendship',
  family: 'Family',
  youth: 'Growing up',
  past: 'Looking back',
  places: 'A place',
  road: 'On the road',
  sea: 'The sea',
  nature: 'Nature',
  weather: 'Rain and sun',
  seasons: 'The seasons',
  night: 'Night and sleep',
  dance: 'Dancing',
  party: 'Parties and drink',
  drugs: 'Drugs',
  music: 'Music itself',
  work: 'Work and money',
  war: 'War and peace',
  protest: 'Protest and rights',
  death: 'Death',
  crime: 'Crime',
  faith: 'Faith',
  person: 'Somebody real',
  self: 'Standing tall',
  mind: 'Dark days',
  space: 'Outer space',
  sport: 'Sport',
  food: 'Food',
  animals: 'Animals',
  holiday: 'Holidays',
};
export const song = t => ({
  id: t[0],
  title: t[1],
  artist: t[2],
  aids: t[3] || [],
  year: t[4] || 0,
  genres: (t[5] || []).filter(g => g[0] !== '~'),
  tags: t[5] || [],
  art: t[6] || '',
  prev: t[7] || '',
  dz: t[8] || 0,
  yt: t[9] || '',
  pop: t[10] || 0,
  cc: t[11] || '',
  sv: t[12] ?? (t[9] ? 4 : 0) + (/^ap\d/.test(t[0]) ? 2 : 0), // records from before 24 December 2026 do not say
  feel: t[13] || 0, // flow.js
  own: t[14] & 3, // sung in the language of the singer's country: 1, or in English instead: 2
  she: (t[14] & 4) > 0, // by a woman
});
/* Traditional Chinese characters are searched as the simplified ones, so either way of writing a title finds it. The pairs come
   with the library (data/han.json); until they are there, a title is found as it is written. */
let HAN = null;
export function setHan(pairs) {
  const c = [...(pairs || '')];
  HAN = new Map();
  for (let i = 0; i + 1 < c.length; i += 2) HAN.set(c[i], c[i + 1]);
}
const han = s => (HAN && /[\u3400-\u9fff]/.test(s) ? [...s].map(c => HAN.get(c) || c).join('') : s);
/* Letters only, no accents, lower case: how names are compared and searched. */
export function fold(s) {
  return han(String(s || ''))
    .normalize('NFKD')
    .replace(/\p{M}+/gu, '')
    .toLowerCase()
    .replace(/ø/g, 'o')
    .replace(/æ/g, 'ae')
    .replace(/œ/g, 'oe')
    .replace(/ß/g, 'ss')
    .replace(/ł/g, 'l')
    .replace(/đ/g, 'd')
    .replace(/ı/g, 'i')
    .replace(/[’'`´ʼ"“”]/g, '')
    .replace(/&/g, ' and ')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}
/* A title or a name without the article it begins with. */
export const bare = s => s.replace(/^(the|an?|el|la|los|las|les?|une?|der|die|das|il|gli|os?) (?=.)/, '');
/* The ways a title may be written down, folded: whole, without what stands in brackets or after a dash, and what stands in brackets
   by itself when that is another name of the song. The same as forms() in tools/site_data.py. */
const TAIL =
  /\b(live|remix\w*|mix|version|versi[oó]n|vers[aã]o|versione|edit|remaster\w*|feat|ft|with|from|mono|stereo|vivo|directo|acoustic|ac[uú]stic[oa]|unplugged|instrumental|demo|dub|take \d+|rehearsal|session|sessions|recording|bonus|explicit|album|single|intro|outro|interlude|reprise)(?![\p{L}\d])/iu;
export function forms(t) {
  const cut = t
      .replace(/\s*[([（【][^)\]）】]*[)\]）】]/g, ' ')
      .replace(/\s[-–—]\s.*$/, '')
      .replace(/\s(feat|ft|featuring)\b.*$/i, ''),
    inner = [...t.matchAll(/[([（【]([^)\]）】]+)[)\]）】]/g)]
      .map(m => m[1])
      .filter(x => !TAIL.test(x) && !/^[\d\s]*$/.test(x)), // a year is no name
    parts = cut.split(/\s*[~〜～]\s*|\s+\/\s+/).filter(x => x.length > 3); // 真夜中のドア〜Stay With Me
  return [...new Set([t, cut, ...inner, ...(parts.length > 1 ? parts : [])].map(fold).filter(Boolean))];
}
/* Which recording a title means, when it says so: "(1981 Version)", "(Live at Wembley)", "- Acoustic". The words that tell it from the
   others, folded, or none. What every issue of one recording may say does not count: a remaster, a guest, mono, the album's version. */
const ISSUE =
    /\bre-?master|\bremixed \d{4}\b|\b\d{4} (?:stereo |mono )?(?:re)?mix\b|\b(?:feat|ft|featuring|mono|stereo|explicit|clean|bonus)\b|\b(?:album|single|original|full|lp|ep|7"?|12"?|radio|studio|main|extended|long|short|standard)(?: (?:length|studio|album|single|radio))? (?:version|edit|mix|cut)\b/i,
  TAKE =
    /^(?:live|en vivo|ao vivo|dal vivo|en directo|en direct)\b|\blive (?:at|from|in|on|version|session|recording|\d)|(?<!\b(?:i|we|you|they|to|long|cant|can't|can’t|don't|don’t) )\blive$|\b(?:version|versi[oó]n|vers[aã]o|versione|acoustic|ac[uú]stic[oa]|unplugged|remix|mix|dub|demo|instrumental|orchestral|a ?cappella|re-?recorded|re-?recording|recording|rehearsal|sessions?|take \d+)(?![\p{L}\d])/iu,
  SMALL = /^(?:version|versione|versao|recording|the|at|from|in|on|of|and|de|en|s)$/;
export const recordings = t =>
  [
    ...[...String(t).matchAll(/[([（【]([^)\]）】]+)[)\]）】]/g)].map(m => m[1]),
    /\s[-–—]\s+([^-–—]+)$/.exec(t)?.[1],
  ].filter(x => x && TAKE.test(x) && !ISSUE.test(x));
export function version(t) {
  const W = recordings(t).flatMap(x => fold(x).split(' ')),
    told = [...new Set(W.filter(w => !SMALL.test(w)))];
  return told.length ? told : W.slice(0, 1);
}
/* How much of that a folded title says: 1 all of it, 0 nothing. */
export const tells = (folded, which) =>
  which.filter(w => (' ' + folded + ' ').includes(' ' + w + ' ')).length / (which.length || 1);
/* How a name sounds, roughly, so that two ways of writing it in Latin letters meet: "Awaara Hoon" and "Awara Hun", "Fairuz" and
   "Fayrouz". Only for comparing what is already close; 1 is the same. */
export const sounds = s =>
  fold(s)
    .split(' ')
    .map(w =>
      w
        .replace(/([aeiou])h$/, '$1') // Shabeh, Shabe
        .replace(/ee|ie|y/g, 'i')
        .replace(/ou|oo/g, 'u')
        .replace(/ph/g, 'f')
        .replace(/([bdgkst])h/g, '$1')
        .replace(/ck|q|c(?=[aou])/g, 'k')
        .replace(/w/g, 'v'),
    )
    .join('')
    .replace(/(.)\1+/g, '$1');
/* The consonants of a word, for titles written in Arabic, Persian or Hebrew letters, where most vowels are not written: "Alf Leila"
   and ألف ليلة are both l-f-l. */
export const bones = s =>
  fold(s)
    .replace(/ /g, '')
    .replace(/kh/g, 'k')
    .replace(/([dgst])h/g, '$1')
    .replace(/ph/g, 'f')
    .replace(/[qc]/g, 'k')
    .replace(/[gj]/g, 'j')
    .replace(/p/g, 'b')
    .replace(/z/g, 's')
    .replace(/[aeiouywvh]/g, '')
    .replace(/(.)\1+/g, '$1');
export function alike(a, b) {
  if (a === b) return 1;
  const n = a.length,
    m = b.length;
  if (!n || !m || Math.abs(n - m) > Math.max(n, m) * 0.3) return 0;
  let p = Array.from({ length: m + 1 }, (_, j) => j);
  for (let i = 1; i <= n; i++) {
    const c = [i];
    for (let j = 1; j <= m; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    p = c;
  }
  return 1 - p[m] / Math.max(n, m);
}
export const flag = iso =>
  iso && /^[A-Z]{2}$/.test(iso)
    ? iso === 'XK'
      ? '🇽🇰'
      : String.fromCodePoint(...[...iso].map(c => 0x1f1a5 + c.charCodeAt(0)))
    : '';
/* The library's newest year, set by build.py. It moves on when enough of a new year's songs are in, not on the first of January. */
export const NOW = typeof __NOW__ === 'number' ? __NOW__ : 2026;
/* The decades a list can be narrowed to. The centuries before there were records go under one number, OLD. */
export const OLD = 1,
  spanOf = y => (y ? (y < 1900 ? OLD : Math.floor(y / 10) * 10) : 0),
  spanName = d => (+d === OLD ? 'Before 1900' : d + 's');
/* Which small file a song or an artist is kept in. The same sum as bucket() in tools/site_data.py. */
export const bucket = id => {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return (h % 2048).toString(36).padStart(3, '0');
};

/* ---- a place in a year ----
   A decade file holds: s (songs), h (made there: [song, year, score], or [song, 0, score, from, to] when nobody knows the year and only when the artist was recording), f (on the charts there: [song, year, rank, weeks, peak]). */
export function decadeOf(y) {
  return Math.floor(y / 10) * 10;
}
export function made(d, year, { near = 2, want = 40 } = {}) {
  if (!d) return [];
  const exact = [],
    close = [],
    loose = [];
  for (const [i, y, sc, from, to] of d.h || []) {
    if (y === year) exact.push([i, sc, y]);
    else if (!y) (!from || (from <= year && year <= to)) && loose.push([i, sc - 25, 0]);
    else if (Math.abs(y - year) <= near) close.push([i, sc - 18 * Math.abs(y - year), y]);
  }
  const by = (a, b) => b[1] - a[1];
  exact.sort(by);
  let out = exact;
  if (exact.length < Math.min(want, 16))
    out = exact.concat([...close, ...loose].sort(by).slice(0, Math.min(want, 16) - exact.length));
  return out.slice(0, want).map(([i, sc, y]) => ({ ...song(d.s[i]), score: sc, off: y && y !== year ? y - year : 0 }));
}
export function charted(d, year, { want = 60 } = {}) {
  if (!d) return [];
  return (d.f || [])
    .filter(x => x[1] === year)
    .sort((a, b) => a[2] - b[2])
    .slice(0, want)
    .map(([i, y, rank, weeks, peak]) => ({ ...song(d.s[i]), rank, weeks: weeks || 0, peak: peak || 0 }));
}
