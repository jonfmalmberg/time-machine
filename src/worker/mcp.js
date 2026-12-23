/* The door for outside agents: a Model Context Protocol server at /mcp. An agent such as Claude connects with the address
   alone, looks things up in the library, writes a playlist the listener can open and judge by ear, waits for the verdict and
   edits. Speaks the current protocol (2026-07-28, no session) and the earlier ones that begin with "initialize". */
import { flag, fold, NOW } from '../shared/model.js';
import { suggest } from './room.js';
import { exportText } from '../shared/export.js';
import { WIDGET } from './generated.js';
const NEW = ['2026-07-28'],
  OLD = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'],
  INFO = { name: 'world-music-time-machine', title: 'World Music Time Machine', version: '2.0.0' },
  UI = 'ui://time-machine/playlist.html';
const GUIDE = `World Music Time Machine: a library of songs from every country, by the year they were made or heard, with 30-second previews the listener can play in the page.

Use it to make a playlist. Two kinds are asked for, and they are made differently.

A playlist for a person, following their life:
1. Find out who it is for: birth year, and each place they lived with the years. Ask one short question if the birth year or the places are missing; do not interview.
2. Look with songs_from for each place and span of years. "charts" is what people there were hearing, imports included; "made_there" is music by artists from there. A real memory is a mix of both.
3. Songs heard between about 10 and 22 stay with people most. Weight the list there, and by how long they lived in each place. Chart position alone is a poor guide: prefer what people of that place and age still remember.
4. Put it in the order the life was lived, in chapters. One song that would make them laugh for every hour or two.

A playlist for a mood, an occasion or a subject (a dinner, a run, rain, new Christmas songs, one artist's world):
1. Do not ask for a birth year or places. Decide what the listener should feel, from the first song to the last.
2. Plan two to five sections in the order they play, each with its own feel, and give them plain titles.
3. Look with songs_from by genre, without a place, and with search_library, many names in one call. Name songs you know that fit better than what the lists give.
4. Order them so that each song follows well from the one before: energy rises and falls once or twice, and years need not be in order.

For both:
- At most two songs by one artist, unless the artist is the subject. Give each song a short reason that belongs to this listener or this occasion.
- start_playlist returns a link. Give it to the listener: they listen, keep or reject each song, comment, reorder, and send it back.
- wait_for_review, or read_playlist when they say they are done. Rejections are information: look for the pattern, not only the song. Keep what they kept, and leave the order they made. edit_playlist with a short note saying what you changed.
- export_playlist with "lines" gives the text to paste into tunemymusic.com, which builds the list in Spotify, Apple Music or YouTube Music.
Songs you name that the library lacks are looked up in Apple Music's catalogue, added if they exist, and passed on as suggestions. Never invent a song.`;
const str = (d, x = {}) => ({ type: 'string', description: d, ...x }),
  int = (d, x = {}) => ({ type: 'integer', description: d, ...x }),
  obj = (p, r = []) => ({ type: 'object', properties: p, required: r, additionalProperties: false });
const SONGREF = {
  type: 'object',
  properties: {
    song: str('A song id from this library, or "Artist - Title"'),
    why: str('One short reason for this listener, up to about 15 words'),
  },
  required: ['song'],
  additionalProperties: false,
};
const CH = {
  type: 'object',
  properties: {
    title: str('Chapter title, a few words'),
    place: str('Country or city'),
    from: int('First year'),
    to: int('Last year'),
    songs: { type: 'array', items: SONGREF },
  },
  required: ['title', 'songs'],
  additionalProperties: false,
};
const RO = { readOnlyHint: true, openWorldHint: false },
  RW = { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
  LINK = { ui: { resourceUri: UI }, 'ui/resourceUri': UI };
export const TOOLS = [
  {
    name: 'songs_from',
    title: 'Songs from a place and time',
    description:
      'List songs of a country (or city) in a year or span of years. list "charts": what people there were hearing, from published charts, imports included. "made_there": songs by artists from that country, best known first. "both" (default) mixes them. Without a place, songs of one genre from anywhere, best known first. Returns id, year, title, artist and what is known about each. This is the main way to find songs, for someone who lived somewhere or for a mood.',
    annotations: RO,
    inputSchema: obj(
      {
        place: str('Country or city, in English, or a two-letter country code. Leave out for a genre from anywhere'),
        from: int('First year, 1900 or later. Needed with a place'),
        to: int('Last year; leave out for a single year'),
        list: str('Which songs of the place', { enum: ['both', 'charts', 'made_there'] }),
        genre: str('Only this genre, by name. Needed without a place'),
        limit: int('How many, up to 80 (default 40)'),
      },
      [],
    ),
  },
  {
    name: 'search_library',
    title: 'Search the library',
    description:
      'Find songs, artists, genres or places by name. Names in other scripts can be searched in Latin letters. Use it to check whether the library has a song and to get its id. To look up many, send them together in "queries" with one call.',
    annotations: RO,
    inputSchema: obj({
      query: str('Title, artist, both, a genre or a place'),
      queries: {
        type: 'array',
        items: { type: 'string' },
        maxItems: 40,
        description: 'Several searches in one call, each like query. The answer lists the best few for each',
      },
      kind: str('Limit to one kind', { enum: ['song', 'artist', 'genre', 'place'] }),
      place: str('Only songs by artists from this country'),
      from: int('Earliest year'),
      to: int('Latest year'),
      limit: int('Up to 40 (default 15, or 4 each for queries)'),
    }),
  },
  {
    name: 'about',
    title: 'About a genre, artist, song or place',
    description:
      'What the library knows about one thing: a genre (where and when it began, what to listen for, its defining songs, what it came from and led to), an artist (origin, years, songs), a song (where it charted) or a country (how much there is for each decade).',
    annotations: RO,
    inputSchema: obj({
      genre: str('Genre name or id'),
      artist: str('Artist name or id'),
      song: str('Song id or "Artist - Title"'),
      place: str('Country or city'),
    }),
  },
  {
    name: 'start_playlist',
    title: 'Start a playlist',
    description:
      'Create a playlist the listener can open, play and judge song by song. Give chapters with songs you chose. Returns a link for the listener and a playlist id for the other tools. Playlists are kept until someone deletes them; anyone with the link can open one, so put nothing private in it. If you would rather start from a draft, use draft_playlist.',
    annotations: RW,
    _meta: LINK,
    inputSchema: obj(
      {
        title: str('Title, a few words'),
        for: str('Who it is for, as they would like to see it'),
        born: int('Their birth year, if known'),
        about: str('A note to the listener, one to three sentences: how you read the request and what you assumed'),
        chapters: { type: 'array', items: CH, minItems: 1 },
        agent: str('Your name, shown to the listener'),
      },
      ['title', 'chapters'],
    ),
  },
  {
    name: 'draft_playlist',
    title: 'Draft songs for a life, a place or a mood',
    description:
      "Get a proposed list from the library's own engine. With legs it follows a life: it weights the ages when music stays with people and the time spent in each place. With sections it follows a mood or an occasion: the best known songs of the genres you give, section by section. Nothing is created. Improve it with what you know, then pass your version to start_playlist.",
    annotations: RO,
    inputSchema: obj({
      born: int('Birth year'),
      legs: {
        type: 'array',
        description: 'Where they lived, in order',
        items: obj({ place: str('Country or city'), from: int('First year'), to: int('Last year') }, ['place']),
      },
      sections: {
        type: 'array',
        description: 'Instead of legs: the parts of a playlist that follows no life, in the order they play',
        items: obj(
          {
            title: str('A few plain words'),
            genres: { type: 'array', items: str('Genre name') },
            songs: { type: 'array', items: str('"Artist - Title" of songs that belong here') },
            from: int('First year'),
            to: int('Last year'),
            share: int('How large against the other sections, 1 to 5'),
          },
          ['title', 'genres'],
        ),
      },
      genres: { type: 'array', items: str('Genre name') },
      length: int('Number of songs, up to 100 (default 30)'),
      taste: str('How familiar', { enum: ['known', 'mixed', 'deep'] }),
      avoid: { type: 'array', items: str('Artist or word to leave out') },
    }),
  },
  {
    name: 'read_playlist',
    title: "Read a playlist and the listener's verdicts",
    description:
      'The playlist as it stands: chapters, songs with ids, what the listener kept or rejected, their comments and messages.',
    annotations: RO,
    _meta: LINK,
    inputSchema: obj({ playlist: str('Playlist id or link') }, ['playlist']),
  },
  {
    name: 'wait_for_review',
    title: 'Wait for the listener',
    description:
      'Wait up to 50 seconds for the listener to send the playlist back. Returns at once if a review is already waiting. If nothing has come, call again, or tell the listener to say when they are done.',
    annotations: RO,
    inputSchema: obj(
      { playlist: str('Playlist id or link'), seconds: int('How long to wait, up to 50 (default 45)') },
      ['playlist'],
    ),
  },
  {
    name: 'edit_playlist',
    title: 'Edit a playlist',
    description:
      'Change a playlist after a review, or at any time: remove songs by id, add songs to a chapter, add or retitle chapters, put everything in another order. The listener sees the change at once, with new songs marked, and your note.',
    annotations: RW,
    _meta: LINK,
    inputSchema: obj(
      {
        playlist: str('Playlist id or link'),
        say: str('A short note to the listener: what you understood and what you changed'),
        remove: { type: 'array', items: str('Song id') },
        add: {
          type: 'array',
          items: obj(
            {
              song: str('Song id or "Artist - Title"'),
              why: str('A short reason'),
              chapter: str('Chapter id or title'),
              after: str('Put it after this song id'),
            },
            ['song'],
          ),
        },
        chapters: {
          type: 'array',
          description: 'New chapters, or changes to one by its id',
          items: obj({
            id: str('Existing chapter id'),
            title: str('Title'),
            place: str('Country or city'),
            from: int('First year'),
            to: int('Last year'),
            songs: { type: 'array', items: SONGREF },
          }),
        },
        layout: {
          type: 'array',
          description:
            'Only to put the playlist in another order: every chapter as it should stand, with the ids of its songs in the order they play',
          items: obj(
            {
              id: str('Existing chapter id, or empty for a new chapter'),
              title: str('Title'),
              songs: { type: 'array', items: str('Song id') },
            },
            ['title', 'songs'],
          ),
        },
        title: str('New title'),
        agent: str('Your name'),
      },
      ['playlist', 'say'],
    ),
  },
  {
    name: 'export_playlist',
    title: 'Export a playlist',
    description:
      'The playlist as text to take elsewhere. "lines" is one song on each line, to paste into tunemymusic.com, which builds exactly these songs in this order in Spotify, Apple Music, YouTube Music or another service: the best way for a listener. "spotify" is a prompt for Spotify\'s own AI playlist (split into parts if long), which adds notes of its own; "text" a list with the sections; "csv" a table.',
    annotations: RO,
    inputSchema: obj(
      {
        playlist: str('Playlist id or link'),
        format: str('Which form', { enum: ['lines', 'spotify', 'text', 'csv'] }),
        limit: int('Longest prompt in characters: 2000 in the Spotify app, 1000 through a connector'),
      },
      ['playlist'],
    ),
  },
  {
    name: 'suggest_songs',
    title: 'Suggest missing songs',
    description:
      "Tell the owner about songs the library clearly should have, with a reason. Each is checked against Apple Music's catalogue first. They are reviewed before they are added.",
    annotations: RW,
    inputSchema: obj(
      {
        songs: {
          type: 'array',
          items: obj(
            {
              artist: str('Artist'),
              title: str('Title'),
              year: int('Year first released'),
              place: str('Country it belongs to'),
              why: str('Why it matters there, in one sentence'),
            },
            ['artist', 'title', 'why'],
          ),
          minItems: 1,
          maxItems: 25,
        },
      },
      ['songs'],
    ),
  },
];

const text = (t, extra = {}) => ({ content: [{ type: 'text', text: t }], ...extra }),
  fail = t => ({ content: [{ type: 'text', text: t }], isError: true });
const row = (s, note) =>
  `${s.id} | ${s.year || '?'} | ${s.title} – ${s.artist}${s.cc ? ` (${s.cc})` : ''}${note ? ' | ' + note : ''}`;
export const roomId = v => (/([A-Za-z0-9]{12})(?:[/?#].*)?$/.exec(String(v || '').trim()) || [])[1] || '';
export function describe(d, origin) {
  const m = d.marks,
    O = [
      `${d.title}${d.for ? ` (for ${d.for})` : ''}`,
      `Playlist ${d.id}, version ${d.rev}, ${d.songs.length} songs. Listener's link: ${origin}/p/${d.id}`,
    ];
  const last = [...d.log].reverse().find(l => l.k === 'review'),
    lastSay = [...d.log].reverse().find(l => l.k === 'say' && l.by === 'guest');
  O.push(
    d.state === 'waiting'
      ? `The listener has sent it back${last?.text ? `: "${last.text}"` : ' without a message'}. ${last.kept} kept, ${last.out} rejected. Read the verdicts below, then use edit_playlist.`
      : last && (!lastSay || last.at > lastSay.at)
        ? `Last message from the listener: "${last.text}"`
        : Object.keys(m).length
          ? 'The listener has marked some songs but has not sent it back yet.'
          : 'The listener has not marked anything yet.',
  );
  for (const c of d.chapters) {
    O.push(
      '',
      `## ${c.id}: ${c.title}${c.place ? ` [${c.place}${c.from ? ` ${c.from}${c.to && c.to !== c.from ? '-' + c.to : ''}` : ''}]` : ''}`,
    );
    for (const s of d.songs.filter(s => s.ch === c.id)) {
      const k = m[s.id];
      O.push(
        `${k?.v > 0 ? 'KEPT     ' : k?.v < 0 ? 'REJECTED ' : '         '}${s.id} | ${s.s[4] || '?'} | ${s.s[1]} – ${s.s[2]}${s.note ? ` | ${s.note}` : ''}${k?.note ? ` | LISTENER: "${k.note}"` : ''}`,
      );
    }
  }
  if (d.gone?.length)
    O.push(
      '',
      `Already rejected in earlier versions, do not bring back: ${d.gone.map(g => `${g.t} – ${g.a}${g.note ? ` ("${g.note}")` : ''}`).join('; ')}`,
    );
  return O.join('\n');
}

export class Tools {
  constructor(shelf, env, origin, client) {
    this.shelf = shelf;
    this.env = env;
    this.origin = origin;
    this.client = client;
  }
  room(v) {
    const id = roomId(v);
    return id ? this.env.ROOMS.get(this.env.ROOMS.idFromName(id)) : null;
  }
  async call(name, a = {}) {
    await this.shelf.core();
    const f = this[name];
    if (!TOOLS.some(t => t.name === name) || !f) return null;
    return f.call(this, a);
  }
  async songs_from(a) {
    const K = this.shelf.kitchen,
      p = a.place ? K.findPlace(a.place) : null,
      n = Math.max(1, Math.min(80, +a.limit || 40)),
      g = a.genre ? K.findGenre(a.genre) : null;
    if (a.place && !p) return fail(`No country or city called "${a.place}" here. Try the country's English name.`);
    if (a.genre && !g)
      return fail(`No genre called "${a.genre}" here. search_library with kind "genre" lists near names.`);
    if (!p && !g) return fail('Give a place and a year, or a genre.');
    if (!p) {
      const one = Math.max(1900, Math.min(NOW, +a.from || 1900)),
        two = a.from && !a.to ? one : Math.max(one, Math.min(NOW, +a.to || NOW)),
        o = K.plan({ genres: [g.id], years: [one, two], length: n, taste: 'known' }),
        L = (await K.genrePool(g.id, o)).filter(c => c.s.year >= one && c.s.year <= two),
        P = K.pick(L, n, { cap: 3 });
      return text(
        `${P.length} songs, ${g.name}, from anywhere, ${one === two ? one : one + ' to ' + two}. ${L.length > P.length ? `${L.length} are available; narrow the years or raise the limit for more.` : ''}\n\n${P.map(c => row(c.s, c.why)).join('\n')}`,
      );
    }
    const from = Math.max(1900, Math.min(NOW, +a.from || 1980)),
      to = Math.max(from, Math.min(NOW, +a.to || from));
    const o = K.plan({
      legs: [{ place: p.iso, from, to }],
      mix: a.list === 'charts' ? 'charts' : a.list === 'made_there' ? 'home' : 'both',
      genres: g ? [g.id] : [],
      length: n,
      taste: 'known',
    });
    let L = await K.pool(o.legs[0], o);
    if (g) L = L.filter(c => c.s.genres.includes(g.id));
    const P = K.pick(L, n, { cap: 3 });
    const c = K.place(p.iso),
      years = c.years || '',
      best = [];
    if (P.length < 8) for (let y = 0; y < years.length; y++) if (+years[y] >= 4) best.push(1900 + y);
    return text(
      `${P.length} songs, ${c.name}${p.city ? ` (${p.city} is listed under its country)` : ''}, ${from === to ? from : from + ' to ' + to}${g ? ', ' + g.name : ''}. ${L.length > P.length ? `${L.length} are available; narrow the years or raise the limit for more.` : ''}\n\n${P.map(c => row(c.s, c.why)).join('\n')}${P.length < 8 ? `\n\nLittle is collected here for these years.${best.length ? ` The library has more for ${c.name} in ${spans(best)}.` : ''} You can also name songs you know: they are checked in Apple Music's catalogue when you use them.` : ''}`,
    );
  }
  async search_library(a) {
    if (a.queries?.length) {
      const Q = a.queries.slice(0, 40).map(q => String(q || '').trim()),
        R = await Promise.all(
          Q.map(q => (q ? this.search({ ...a, query: q, limit: Math.min(15, +a.limit || 4) }) : [])),
        );
      return text(Q.map((q, i) => `# ${q}\n${R[i].join('\n') || 'not in the library'}`).join('\n\n'));
    }
    if (!String(a.query || '').trim()) return fail('Say what to look for, in query or queries.');
    const O = await this.search(a);
    return text(
      O.length
        ? O.join('\n')
        : `Nothing found for "${a.query}". You can still use a song by writing "Artist - Title" in start_playlist or edit_playlist: it is checked in Apple Music's catalogue.`,
    );
  }
  async search(a) {
    const K = this.shelf.kitchen,
      n = Math.max(1, Math.min(40, +a.limit || 15)),
      O = [],
      f = fold(a.query);
    const p = a.place ? K.findPlace(a.place)?.iso : '';
    if (!a.kind || a.kind === 'place') {
      const q = K.findPlace(a.query);
      if (q) O.push(`PLACE ${q.iso} ${q.city ? q.city + ', ' : ''}${q.name}`);
    }
    if (!a.kind || a.kind === 'genre') {
      const G = Object.values(K.C.gen)
        .filter(g => (' ' + fold(g.name) + ' ' + fold(g.alias)).includes(' ' + f))
        .sort((x, y) => y.n - x.n)
        .slice(0, a.kind ? n : 4);
      O.push(...G.map(g => `GENRE ${g.id} | ${g.name} | ${g.where}, from ${g.began} | ${g.n} songs`));
    }
    if (!a.kind || a.kind === 'song' || a.kind === 'artist') {
      const R = await this.shelf.find(a.query, {
        limit: a.kind === 'artist' ? 40 : n,
        cc: p,
        from: +a.from || 0,
        to: +a.to || 0,
      });
      if (a.kind === 'artist') {
        const A = new Map();
        for (const r of R)
          r.song.aids.forEach((id, i) => {
            const nm = r.song.artist.split(', ')[i] || r.song.artist;
            if (!A.has(id)) A.set(id, { nm, cc: r.song.cc, n: 0, eg: [] });
            const o = A.get(id);
            o.n++;
            if (o.eg.length < 3) o.eg.push(r.song.title);
          });
        O.push(...[...A].slice(0, n).map(([id, o]) => `ARTIST ${id} | ${o.nm} (${o.cc}) | e.g. ${o.eg.join('; ')}`));
      } else
        O.push(
          ...R.map(r =>
            row(
              r.song,
              (r.in || [])
                .slice(0, 2)
                .map(h => `${h[3] === 1 ? 'no. 1' : 'charted'} ${h[0]} ${h[1]}`)
                .join(', '),
            ),
          ),
        );
    }
    return O;
  }
  async about(a) {
    const K = this.shelf.kitchen;
    if (a.genre) {
      const g = K.findGenre(a.genre);
      if (!g) return fail(`No genre called "${a.genre}".`);
      const d = await this.shelf.file(`g/${g.id}.json`),
        by = Object.fromEntries((d.s || []).map(t => [t[0], t])),
        nm = i => K.C.gen[i]?.name,
        kids = Object.values(K.C.gen)
          .filter(x => x.parents.includes(g.id))
          .map(x => x.name);
      return text(
        `${g.name} (${g.where}, ${g.began} to ${g.ended || 'now'})\n${d.sound || ''}\n${(d.markers || []).map(m => '- ' + m).join('\n')}\n${d.note || ''}${d.hook ? '\n' + d.hook + '\n' + (d.story || []).filter(Boolean).join(' ') : ''}\nCame from: ${g.parents.map(nm).filter(Boolean).join(', ') || 'not recorded'}. Led to: ${kids.join(', ') || 'not recorded'}.\n\nDefining songs\n${
          (d.key || [])
            .slice(0, 25)
            .map(i => {
              const t = by[i];
              return `${t[0]} | ${t[4] || '?'} | ${t[1]} – ${t[2]}`;
            })
            .join('\n') || 'none marked yet'
        }\n\nBest known today\n${(d.top || [])
          .slice(0, 20)
          .map(i => {
            const t = by[i];
            return `${t[0]} | ${t[4] || '?'} | ${t[1]} – ${t[2]}`;
          })
          .join('\n')}`,
      );
    }
    if (a.artist) {
      let r = await this.shelf.artist(a.artist);
      if (!r) {
        const f = fold(a.artist),
          R = await this.shelf.find(a.artist, { limit: 12 });
        let id = '';
        for (const x of R) {
          const N = x.song.artist.split(', ');
          const i = N.findIndex(q => fold(q) === f);
          if (i >= 0) {
            id = x.song.aids[i];
            break;
          }
        }
        id ||= R[0]?.song.aids[0];
        r = id && (await this.shelf.artist(id));
      }
      if (!r) return fail(`No artist called "${a.artist}" here.`);
      return text(
        `${r.name}${r.alias ? ` (${r.alias})` : ''}, ${[r.city, K.place(r.cc)?.name].filter(Boolean).join(', ') || 'origin not recorded'}${r.b ? `, ${r.person ? 'born' : 'since'} ${r.b}` : ''}${r.e ? `, to ${r.e}` : ''}\n\n${r.songs
          .slice(0, 40)
          .map(s => row(s))
          .join('\n')}`,
      );
    }
    if (a.song) {
      const s = await this.shelf.resolve(a.song),
        r = s && (await this.shelf.song(s.id));
      if (!r) return fail(`"${a.song}" is not in the library.`);
      return text(
        `${row(s)}\nGenres: ${
          s.genres
            .map(g => K.C.gen[g]?.name)
            .filter(Boolean)
            .join(', ') || 'not recorded'
        }\n${(r.in || []).map(h => `${K.place(h[0])?.name}, ${h[1]}: ${h[4] > 1 ? `${h[4]} weeks at number one` : h[3] === 1 ? 'number one' : h[3] ? 'peaked at ' + h[3] : h[2] ? 'number ' + h[2] + ' of the year' : 'heard there'}`).join('\n') || 'No chart entries recorded.'}`,
      );
    }
    if (a.place) {
      const p = K.findPlace(a.place);
      if (!p) return fail(`No country or city called "${a.place}".`);
      const c = K.place(p.iso),
        D = [];
      for (let d = 0; d < c.years.length; d += 10) {
        const y = [...c.years.slice(d, d + 10)].map(Number);
        D.push(`${1900 + d}s ${Math.max(...y, 0)}/9`);
      }
      const G = Object.values(K.C.gen)
        .filter(g => g.cc === p.iso)
        .sort((x, y) => x.began - y.began)
        .map(g => `${g.name} (${g.began})`);
      return text(
        `${c.name}: ${c.n} songs. How much there is, by decade: ${D.join(', ')}.\nGenres that began there: ${G.join(', ') || 'none recorded'}.`,
      );
    }
    return fail('Name a genre, artist, song or place.');
  }
  async draft_playlist(a) {
    const K = this.shelf.kitchen,
      o = K.plan({
        ...a,
        text: '',
        sections: (a.sections || []).map(s => ({ ...s, years: s.from && [s.from, s.to || s.from] })),
      });
    if (!o.legs.length && !o.genres.length && !o.sections.length)
      return fail('Give at least one place that is a country or city, a section, or a genre.');
    const r = o.sections.length ? await this.themed(o) : await K.cook(o);
    return text(
      `A draft of ${r.picks.length} songs. The engine only knows charts and popularity: replace what does not fit.\n${r.chapters
        .map(
          c =>
            `\n## ${c.title}\n${r.picks
              .filter(p => p.ch === c.id)
              .map(p => row(p.s, p.why))
              .join('\n')}${
              r.pools[c.id]
                ? `\nAlso strong here: ${r.pools[c.id]
                    .filter(x => !r.picks.some(p => p.s.id === x.s.id))
                    .slice(0, 10)
                    .map(x => `${x.s.id} ${x.s.title} – ${x.s.artist}`)
                    .join('; ')}`
                : ''
            }`,
        )
        .join('\n')}`,
    );
  }
  /* A draft that follows a mood: the songs named for a section first, then the best known of its styles. */
  async themed(o) {
    const K = this.shelf.kitchen,
      N = K.shares(o),
      used = new Set(),
      artists = new Map(),
      r = { chapters: [], picks: [], pools: {} };
    for (const [i, s] of o.sections.entries()) {
      const id = 'c' + (i + 1),
        own = [];
      for (const x of s.songs) own.push(await this.shelf.resolve(x));
      r.chapters.push({ id, title: s.title });
      r.pools[id] = await K.sectionPool(s, o, own);
      r.picks.push(...K.pick(r.pools[id], N[i], { used, artists, spread: false }).map(p => ({ ...p, ch: id })));
    }
    return r;
  }
  async start_playlist(a) {
    const id = newId(),
      room = this.env.ROOMS.get(this.env.ROOMS.idFromName(id)),
      r = await room.open(id, { ...a, agent: a.agent || this.client });
    if (!r.doc.songs.length) {
      await room.wipe();
      return fail(
        `None of those songs could be found: ${r.miss.join('; ')}. Use ids from songs_from or search_library.`,
      );
    }
    return this.show(
      r.doc,
      `Made "${r.doc.title}" with ${r.doc.songs.length} songs. Give the listener this link: ${this.origin}/p/${id}\nPlaylist id: ${id}\nThey can listen, keep or reject each song and send it back. Then call wait_for_review or read_playlist.${r.miss.length ? `\nNot found anywhere, left out: ${r.miss.join('; ')}` : ''}`,
    );
  }
  async read_playlist(a) {
    const d = await this.room(a.playlist)?.read();
    return d ? this.show(d, describe(d, this.origin)) : fail('No playlist with that id.');
  }
  async wait_for_review(a) {
    const r = this.room(a.playlist),
      d = await r?.waitReview(Math.max(1, Math.min(50, +a.seconds || 45)) * 1000);
    if (!d) return fail('No playlist with that id.');
    return text(
      d.state === 'waiting'
        ? describe(d, this.origin)
        : `Nothing has come back yet. ${Object.keys(d.marks).length} of ${d.songs.length} songs are marked so far. Call again to keep waiting, or ask the listener to tell you when they are done.`,
    );
  }
  async edit_playlist(a) {
    const r = await this.room(a.playlist)?.edit({
      ...a,
      agent: a.agent || this.client,
      add: (a.add || []).map(x => ({ ...x, id: x.song })),
    });
    if (!r) return fail('No playlist with that id.');
    return this.show(
      r.doc,
      `Done. Version ${r.doc.rev} has ${r.doc.songs.length} songs, ${r.added.length} of them new. The listener sees it now at ${this.origin}/p/${r.doc.id}${r.miss.length ? `\nNot found, left out: ${r.miss.join('; ')}` : ''}`,
    );
  }
  async export_playlist(a) {
    const d = await this.room(a.playlist)?.read();
    if (!d) return fail('No playlist with that id.');
    const P = exportText(d, a.format || 'lines', +a.limit || 2000);
    return text(P.length > 1 ? P.map((p, i) => `Part ${i + 1} of ${P.length}\n${p}`).join('\n\n') : P[0]);
  }
  async suggest_songs(a) {
    const K = this.shelf.kitchen,
      S = a.songs.slice(0, 25),
      H = await Promise.all(S.map(s => this.shelf.resolve(`${s.artist} - ${s.title}`))),
      have = H.filter(Boolean).map(h => `${h.title} – ${h.artist}`),
      L = S.filter((s, i) => !H[i]).map(s => ({ ...s, place: s.place && K.findPlace(s.place)?.iso })),
      X = await this.shelf.outsideAll(L.map(s => ({ artist: s.artist, title: s.title, cc: s.place }))),
      those = v => L.filter((s, i) => X[i] === v).map(s => `${s.title} – ${s.artist}`),
      no = those(null),
      unsaid = those(false);
    L.forEach((s, i) => Object.assign(s, { ap: X[i]?.ap, year: s.year || X[i]?.year }));
    const n = await suggest(this.env, L, this.client).catch(() => 0);
    return text(
      [
        L.length ? `${n || L.length} passed on to the owner.` : 'Nothing new to pass on.',
        have.length ? `Already in the library: ${have.join('; ')}.` : '',
        no.length ? `Not found in Apple Music or Deezer, passed on for a person to check: ${no.join('; ')}.` : '',
        unsaid.length ? `Neither Apple Music nor Deezer answered just now about ${unsaid.join('; ')}.` : '',
      ]
        .filter(Boolean)
        .join(' '),
    );
  }
  show(d, t) {
    return { ...text(t), structuredContent: { playlist: slim(d), url: `${this.origin}/p/${d.id}`, api: this.origin } };
  }
}
const slim = d => ({
  id: d.id,
  title: d.title,
  for: d.for,
  rev: d.rev,
  state: d.state,
  chapters: d.chapters.map(c => ({ id: c.id, title: c.title })),
  songs: d.songs.map(s => ({ id: s.id, ch: s.ch, why: s.why, note: s.note, fresh: s.fresh, s: s.s.slice(0, 8) })),
  marks: d.marks,
});
const spans = Y => {
  const O = [];
  let a = Y[0],
    b = a;
  for (const y of [...Y.slice(1), 9999]) {
    if (y === b + 1) {
      b = y;
      continue;
    }
    O.push(a === b ? a : `${a}-${b}`);
    a = b = y;
  }
  return O.join(', ');
};
export const newId = () => {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789',
    b = crypto.getRandomValues(new Uint8Array(12));
  return [...b].map(x => A[x % A.length]).join('');
};

const PROMPTS = [
  {
    name: 'playlist_for_someone',
    title: 'A playlist for someone',
    description: "Make a playlist that follows a person's life, then improve it with them.",
    arguments: [{ name: 'who', description: 'Who they are: birth year, places, anything you know', required: true }],
  },
  {
    name: 'playlist_for_an_occasion',
    title: 'A playlist for a mood or an occasion',
    description: 'Make a playlist for a dinner, a run, a season or a subject, then improve it with the listener.',
    arguments: [{ name: 'what', description: 'What it is for, and how it should feel', required: true }],
  },
];
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
  'Access-Control-Allow-Headers': '*',
  'Access-Control-Expose-Headers': 'Mcp-Session-Id, MCP-Protocol-Version',
  'Access-Control-Max-Age': '86400',
};
const reply = (id, result, h = {}) =>
    Response.json({ jsonrpc: '2.0', id, result }, { headers: { ...CORS, 'Cache-Control': 'no-store', ...h } }),
  error = (id, code, message, status = 200, data) =>
    Response.json(
      { jsonrpc: '2.0', id: id ?? null, error: { code, message, ...(data ? { data } : {}) } },
      { status, headers: CORS },
    );
/* One request in, one JSON answer out. A long wait keeps the line open with a stream of comments, so nothing in between gives up. */
export async function mcp(request, shelf, env) {
  const origin = env.SITE || new URL(request.url).origin;
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (request.method !== 'POST')
    return new Response('This address is for agents (Model Context Protocol). People: ' + origin + '/connect\n', {
      status: 405,
      headers: { ...CORS, Allow: 'POST, OPTIONS', 'Content-Type': 'text/plain' },
    });
  let m;
  try {
    m = await request.json();
  } catch (e) {
    return error(null, -32700, 'The request is not JSON.', 400);
  }
  if (Array.isArray(m)) {
    const R = [];
    for (const x of m.slice(0, 20))
      if (x?.id !== undefined) {
        const r = await one(x);
        R.push(await r.json());
      }
    return R.length ? Response.json(R, { headers: CORS }) : new Response(null, { status: 202, headers: CORS });
  }
  return one(m);
  async function one(m) {
    const { id, method, params: p = {} } = m || {};
    if (!method) return error(id, -32600, 'Not a request.', 400);
    if (id === undefined) return new Response(null, { status: 202, headers: CORS });
    const meta = p._meta || {},
      want = meta['io.modelcontextprotocol/protocolVersion'],
      modern = !!want,
      head = request.headers.get('MCP-Protocol-Version'),
      client = String(
        meta['io.modelcontextprotocol/clientInfo']?.title || meta['io.modelcontextprotocol/clientInfo']?.name || '',
      ).slice(0, 40);
    if (modern) {
      if (!NEW.includes(want))
        return error(id, -32022, 'Unsupported protocol version', 400, { supported: [...NEW, ...OLD], requested: want });
      if (head && head !== want)
        return error(
          id,
          -32020,
          `Header mismatch: MCP-Protocol-Version header value '${head}' does not match body value '${want}'`,
          400,
        );
      const hm = request.headers.get('Mcp-Method'),
        hn = request.headers.get('Mcp-Name'),
        dec = v => {
          const x = /^=\?base64\?(.*)\?=$/.exec(v || '');
          try {
            return x ? new TextDecoder().decode(Uint8Array.from(atob(x[1]), c => c.charCodeAt(0))) : v;
          } catch (e) {
            return v;
          }
        };
      if (hm && hm !== method)
        return error(
          id,
          -32020,
          `Header mismatch: Mcp-Method header value '${hm}' does not match body value '${method}'`,
          400,
        );
      if (hn && dec(hn) !== (p.name ?? p.uri))
        return error(
          id,
          -32020,
          `Header mismatch: Mcp-Name header value '${hn}' does not match body value '${p.name ?? p.uri}'`,
          400,
        );
    }
    const done = (r, ttl) =>
        reply(id, modern ? { resultType: 'complete', ...r, ...(ttl ? { ttlMs: ttl, cacheScope: 'public' } : {}) } : r),
      caps = {
        tools: {},
        prompts: {},
        resources: {},
        extensions: { 'io.modelcontextprotocol/ui': { mimeTypes: ['text/html;profile=mcp-app'] } },
      };
    switch (method) {
      case 'server/discover':
        return done(
          {
            supportedVersions: [...NEW, ...OLD],
            capabilities: caps,
            instructions: GUIDE,
            _meta: { 'io.modelcontextprotocol/serverInfo': { ...INFO, websiteUrl: origin } },
          },
          36e5,
        );
      case 'initialize': {
        const v = OLD.includes(p.protocolVersion) ? p.protocolVersion : OLD[0];
        return reply(id, {
          protocolVersion: v,
          capabilities: caps,
          serverInfo: {
            ...INFO,
            websiteUrl: origin,
            icons: [{ src: origin + '/apple-touch-icon.png', mimeType: 'image/png', sizes: ['180x180'] }],
          },
          instructions: GUIDE,
        });
      }
      case 'ping':
        return done({});
      case 'tools/list':
        return done({ tools: TOOLS }, 36e5);
      case 'prompts/list':
        return done({ prompts: PROMPTS }, 36e5);
      case 'prompts/get': {
        const q = PROMPTS.find(x => x.name === p.name);
        if (!q) return error(id, -32602, 'Unknown prompt: ' + p.name);
        const ask =
          q === PROMPTS[0]
            ? `Make a playlist for this person with the World Music Time Machine tools: ${p.arguments?.who || '(ask me who it is for)'}`
            : `Make this playlist with the World Music Time Machine tools: ${p.arguments?.what || '(ask me what it is for)'}`;
        return done({
          description: q.description,
          messages: [{ role: 'user', content: { type: 'text', text: `${ask}\n\n${GUIDE}` } }],
        });
      }
      case 'resources/list':
        return done(
          {
            resources: [
              {
                uri: UI,
                name: 'Playlist',
                title: 'Playlist player',
                description: 'Listen to a playlist and judge each song inside the chat',
                mimeType: 'text/html;profile=mcp-app',
              },
            ],
          },
          36e5,
        );
      case 'resources/templates/list':
        return done({ resourceTemplates: [] }, 36e5);
      case 'resources/read':
        if (p.uri !== UI) return error(id, -32002, 'Resource not found: ' + p.uri);
        return done(
          {
            contents: [
              {
                uri: UI,
                mimeType: 'text/html;profile=mcp-app',
                text: WIDGET.replaceAll('__ORIGIN__', origin),
                _meta: {
                  ui: {
                    prefersBorder: false,
                    csp: {
                      connectDomains: [origin, origin.replace(/^http/, 'ws'), 'https://itunes.apple.com'],
                      resourceDomains: [
                        'https://*.mzstatic.com',
                        'https://*.dzcdn.net',
                        'https://audio-ssl.itunes.apple.com',
                        origin,
                      ],
                    },
                  },
                },
              },
            ],
          },
          36e5,
        );
      case 'tools/call': {
        const T = new Tools(shelf, env, origin, client || ''),
          run = () =>
            T.call(p.name, p.arguments || {}).catch(e => {
              console.error('tool', p.name, e?.stack || e);
              return fail(
                'The library did not answer just now. That says nothing about whether a song is there. Ask again in a moment.',
              );
            });
        if (p.name === 'wait_for_review' && /event-stream/.test(request.headers.get('Accept') || '')) {
          const ts = new TransformStream(),
            w = ts.writable.getWriter(),
            enc = new TextEncoder(),
            beat = setInterval(() => w.write(enc.encode(': waiting\n\n')).catch(() => clearInterval(beat)), 8000);
          (async () => {
            const r = await run();
            clearInterval(beat);
            await w.write(
              enc.encode(
                `event: message\ndata: ${JSON.stringify({ jsonrpc: '2.0', id, result: { ...(modern ? { resultType: 'complete' } : {}), ...r } })}\n\n`,
              ),
            );
            await w.close();
          })().catch(() => {});
          return new Response(ts.readable, {
            headers: {
              ...CORS,
              'Content-Type': 'text/event-stream',
              'Cache-Control': 'no-store',
              'X-Accel-Buffering': 'no',
            },
          });
        }
        const r = await run();
        return r ? done(r) : error(id, -32602, 'Unknown tool: ' + p.name);
      }
      default:
        return error(id, -32601, 'Method not found', modern ? 404 : 200);
    }
  }
}
