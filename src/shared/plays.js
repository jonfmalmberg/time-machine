/* What somebody listened to, out of the file their music service gives them: Spotify's streaming history, Apple's "Play History Daily Tracks",
   YouTube Music in Google's Takeout, an export from ListenBrainz or Last.fm. Each reader takes the text of a file and calls
   play(artist, title, year, times) for every song that was heard for half a minute or more. */
const HALF = 30000;
const year = t => {
  const y = +(
    /^\D*((?:19|20)\d\d)/.exec(String(t ?? ''))?.[1] ||
    /\b((?:19|20)\d\d)\b/.exec(String(t ?? ''))?.[1] ||
    0
  );
  return y > 1998 ? y : 0;
};
/* Rows of a CSV file: quotes, commas and line breaks within quotes, and a mark at the beginning that some programs write. */
export function* csv(text) {
  let row = [],
    cell = '',
    q = false;
  for (let i = text.charCodeAt(0) === 0xfeff ? 1 : 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c !== '"') cell += c;
      else if (text[i + 1] === '"') ((cell += '"'), i++);
      else q = false;
    } else if (c === '"') q = true;
    else if (c === ',') (row.push(cell), (cell = ''));
    else if (c === '\n') {
      row.push(cell.endsWith('\r') ? cell.slice(0, -1) : cell);
      yield row;
      ((row = []), (cell = ''));
    } else cell += c;
  }
  if (cell || row.length) (row.push(cell), yield row);
}
const table = function* (text) {
  let H = null;
  for (const r of csv(text)) {
    if (!H) H = r.map(x => x.trim().toLowerCase());
    else yield Object.fromEntries(H.map((h, i) => [h, r[i] ?? '']));
  }
};
/* What a file is, by its name first and then by what stands in it. */
const READERS = [
  {
    service: 'Spotify',
    name: /(?:streaming_?history|endsong)[^/]*\.json$/i,
    read(text, play) {
      for (const r of JSON.parse(text)) {
        const t = r.master_metadata_track_name ?? r.trackName,
          a = r.master_metadata_album_artist_name ?? r.artistName;
        if (t && a && (r.ms_played ?? r.msPlayed) >= HALF) play(a, t, year(r.ts ?? r.endTime), 1);
      }
    },
  },
  {
    service: 'Apple Music',
    name: /play history daily tracks[^/]*\.csv$/i,
    read(text, play) {
      for (const r of table(text)) {
        const [, a, t] = /^(.+?) - (.+)$/s.exec(r['track description'] || '') || [],
          n = Math.min(60, +r['play count'] || 0),
          ms = +r['play duration milliseconds'] || 0;
        if (t && (n || ms >= HALF)) play(a, t, year(r['date played']), Math.max(1, n));
      }
    },
  },
  {
    service: 'YouTube Music',
    name: /watch-history\.json$/i,
    read(text, play) {
      for (const r of JSON.parse(text)) {
        const by = r.subtitles?.[0]?.name || '';
        if (r.header !== 'YouTube Music' && !/ - Topic$/.test(by)) continue;
        const t = String(r.title || '').replace(
          /^(?:Watched|Angesehen|Has visto|Vous avez regardé|Assistiu a|Hai guardato)\s+/i,
          '',
        );
        if (t && by && !/^https?:/.test(t)) play(by.replace(/ - Topic$/, ''), t, year(r.time), 1);
      }
    },
  },
  {
    service: 'ListenBrainz',
    name: /(?:listens?[^/]*|listens\/.+)\.jsonl?$/i,
    read(text, play) {
      const L =
        text.trimStart()[0] === '['
          ? JSON.parse(text)
          : text
              .split('\n')
              .filter(l => l.trim())
              .map(l => JSON.parse(l));
      for (const r of L) {
        const m = r.track_metadata;
        if (m?.track_name && r.listened_at)
          play(m.artist_name, m.track_name, new Date(r.listened_at * 1000).getUTCFullYear(), 1);
      }
    },
  },
  {
    service: 'Last.fm',
    name: /^(?!.*apple music).*\.csv$/i,
    /* exporters differ: with a head line (artist, track or title, date or uts) or without one: artist, album, title, date */
    read(text, play) {
      const at = r =>
          year(r['utc_time'] || r.date || r['date_text'] || '') ||
          (+r.uts ? new Date(r.uts * 1000).getUTCFullYear() : 0),
        first = csv(text).next().value || [];
      if (first.some(h => /^artist(?:[ _]name)?$/i.test(h.trim())))
        for (const r of table(text)) {
          const a = r.artist || r['artist name'] || r.artist_name,
            t = r.track || r.title || r.song || r['track name'] || r.track_name || r.name;
          if (a && t) play(a, t, at(r), +r.playcount || 1);
        }
      else if (first.length === 4 && year(first[3]))
        for (const r of csv(text)) if (r[0] && r[2]) play(r[0], r[2], year(r[3]), 1);
    },
  },
];
export const readerOf = name =>
  READERS.find(r => r.name.test(name.split('/').at(-1)) || (r.service === 'ListenBrainz' && r.name.test(name)));

/* Counts plays. What is kept in the end: for each year the songs that were played most, {service: [names], years: {2016: {n: plays, top:
   [[artist, title, plays]]}}}. */
export class Plays {
  constructor() {
    this.Y = new Map();
    this.from = new Set();
  }
  read(name, text) {
    const R = readerOf(name);
    if (!R) return false;
    let n = 0;
    R.read(text, (a, t, y, k) => {
      if (!y) return;
      n += k;
      const Y = this.Y.get(y) || this.Y.set(y, new Map()).get(y),
        id = `${a}\u0001${t}`;
      Y.set(id, (Y.get(id) || 0) + k);
    });
    if (n) this.from.add(R.service);
    return n > 0;
  }
  sum(most = 120) {
    const years = {};
    for (const [y, M] of [...this.Y].sort((a, b) => a[0] - b[0])) {
      const L = [...M].sort((a, b) => b[1] - a[1]);
      years[y] = {
        n: L.reduce((s, x) => s + x[1], 0),
        top: L.slice(0, most).map(([id, k]) => [...id.split('\u0001'), k]),
      };
    }
    return { from: [...this.from], years };
  }
}
