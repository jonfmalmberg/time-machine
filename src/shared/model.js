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
};
const dash = h => `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
const tree = h => `${h.slice(0, 2)}/${h.slice(2, 4)}/${h.slice(4, 6)}/${dash(h)}`;
/* Apple's artwork and 30-second previews live at long addresses made of a folder, a number and a file name. The library
   stores the parts; these put the address back together. A picture that only Deezer has is kept as dz:number. */
export function artUrl(ref, size = 100) {
  if (!ref) return '';
  if (ref.startsWith('dz:'))
    return `https://cdn-images.dzcdn.net/images/cover/${ref.slice(3)}/${size}x${size}-000000-80-0-0.jpg`;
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
export const song = t => ({
  id: t[0],
  title: t[1],
  artist: t[2],
  aids: t[3] || [],
  year: t[4] || 0,
  genres: t[5] || [],
  art: t[6] || '',
  prev: t[7] || '',
  dz: t[8] || 0,
  yt: t[9] || '',
  pop: t[10] || 0,
  cc: t[11] || '',
});
/* Letters only, no accents, lower case: how names are compared and searched. */
export function fold(s) {
  return String(s || '')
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
export const flag = iso =>
  iso && /^[A-Z]{2}$/.test(iso)
    ? iso === 'XK'
      ? '🇽🇰'
      : String.fromCodePoint(...[...iso].map(c => 0x1f1a5 + c.charCodeAt(0)))
    : '';
export const NOW = 2026;
/* Which small file a song or an artist is kept in. The same sum as bucket() in tools/site_data.py. */
export const bucket = id => {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return (h % 2048).toString(36).padStart(3, '0');
};

/* ---- a place in a year ----
   A decade file holds: s (songs), h (made there: [song, year or 0, score]), f (on the charts there: [song, year, rank, weeks, peak]). */
export function decadeOf(y) {
  return Math.floor(y / 10) * 10;
}
export function made(d, year, { near = 2, want = 40 } = {}) {
  if (!d) return [];
  const exact = [],
    close = [],
    loose = [];
  for (const [i, y, sc] of d.h || []) {
    if (y === year) exact.push([i, sc, y]);
    else if (!y) loose.push([i, sc - 25, 0]);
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
