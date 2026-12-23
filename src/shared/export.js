/* A playlist as text to take elsewhere. Used by the page and by the agent's tools.
   The Spotify form was worked out by test on 15 December 2026: naming the exact number, asking for no additions and the
   original versions, and separating songs with "; " gave 68 of 69 and 61 of 61 songs in order. Without the space, nothing. */
const clean = s =>
  String(s)
    .replace(/\s*[\(\[][^)\]]*(?:remaster|version|feat|ft\.|with |edit|mono|stereo)[^)\]]*[\)\]]/gi, '')
    .replace(/[;\n]/g, ',')
    .trim();
export function exportText(d, kind = 'text', limit = 2000) {
  const L = d.songs.filter(s => !(d.marks?.[s.id]?.v < 0));
  if (kind === 'csv')
    return [
      'Title,Artist,Year,Chapter,Note\n' +
        L.map(s =>
          [s.s[1], s.s[2], s.s[4] || '', d.chapters.find(c => c.id === s.ch)?.title || '', s.note || s.why || '']
            .map(x => `"${String(x).replace(/"/g, '""')}"`)
            .join(','),
        ).join('\n'),
    ];
  /* One song on a line and nothing else, as the services that move playlists read it. */
  if (kind === 'lines')
    return [L.map(s => `${clean(s.s[2].split(', ').slice(0, 2).join(' & '))} - ${clean(s.s[1])}`).join('\n')];
  if (kind === 'text')
    return [
      `${d.title}\n${d.chapters
        .map(c => {
          const S = L.filter(s => s.ch === c.id);
          return S.length
            ? `\n${c.title}\n${S.map(s => `${s.s[2]} - ${s.s[1]}${s.s[4] ? ` (${s.s[4]})` : ''}`).join('\n')}`
            : '';
        })
        .filter(Boolean)
        .join('\n')}`,
    ];
  /* Spotify writes a note under every song. Left alone it writes about the order it was given: "stays in its specified second slot". */
  const head = n =>
    `Create a playlist called "${clean(d.title).replace(/"/g, "'")}" with exactly these ${n} songs in this exact order. Add none, swap none, reorder none. Use the original studio versions by the named artists, not covers, live or remixed versions. In each song's note write about the music: its sound, its story or its year. Never mention this request, the order or the version. `;
  const items = L.map(s => `${clean(s.s[2].split(', ').slice(0, 2).join(' and '))} - ${clean(s.s[1])}`),
    out = [];
  let cur = [];
  const len = A => head(A.length).length + A.join('; ').length;
  for (const i of items) {
    if (cur.length && len([...cur, i]) > limit) {
      out.push(cur);
      cur = [];
    }
    cur.push(i);
  }
  if (cur.length) out.push(cur);
  return out.map(
    (A, i) =>
      (i ? head(A.length).replace('Create a playlist called', 'Continue the playlist') : head(A.length)) + A.join('; '),
  );
}
