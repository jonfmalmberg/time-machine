/* The door for outside agents: a Model Context Protocol server at /mcp. An agent such as Claude connects with the address
   alone, looks things up in the library, writes a playlist the listener can open and judge by ear, waits for the verdict and
   edits. Only two tools need the listener to sign in (connect.js): they reach the listener's own list of playlists. Speaks the current
   protocol (2026-07-28, no session) and the earlier ones that begin with "initialize". */
import { flag, fold, INSTRUMENTS, NOW } from '../shared/model.js';
import { rpc, suggest, tell } from './room.js';
import { addressed, newId } from './ids.js';
import { SCOPE, signIn } from './connect.js';
import { PLAYS } from './evening.js';
import { line, tongueOf } from '../shared/cook.js';
import { exportText } from '../shared/export.js';
import { carried, feel, said } from '../shared/flow.js';
import { WIDGET } from './generated.js';
const NEW = ['2026-07-28'],
  OLD = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'],
  INFO = { name: 'world-music-time-machine', title: 'World Music Time Machine', version: '2.0.0' },
  UI = 'ui://time-machine/playlist.html';
/* What every assistant is told first. Claude hands it on up to 4,096 letters and cuts the rest. */
const GUIDE = `World Music Time Machine: a library of songs from every country, by the year they were made or heard. The listener plays them in the page: most of them whole, the others for thirty seconds.

A playlist for a person follows their life:
1. Find out who it is for: birth year, and each place they lived with the years. Ask one short question if these are missing; do not interview.
2. Look with songs_from for each place and span of years. "charts" is what people there were hearing, imports included; "made_there" is music by artists from there. A real memory is a mix of both.
3. Songs heard between about 10 and 22 stay with people most. Weight the list there, and by how long they lived in each place. What people of that place and age still remember counts more than a chart position.
4. Put it in the order the life was lived, in chapters. One song that would make them laugh for every hour or two.

A playlist for a mood, an occasion or a subject:
1. Do not ask for a birth year or places. Decide what the listener should feel, from the first song to the last.
2. Plan two to five sections in the order they play, with plain titles, each with its energy: 1 a lullaby, 3 talk over dinner, 5 a walk in the sun, 7 people dance, 9 full blast.
3. Look with songs_from by genre and energy, without a place, and with search_library, many names in one call. Songs you know may fit better than what the lists give. "e7 118" was measured in the recording: energy 7, 118 beats a minute, sometimes counted double or half. "e~7" is only what is usual for the artist.
4. Each song should follow well from the one before. edit_playlist with "flow" lays every section out by energy and tempo.

For both:
- At most two songs by one artist, unless the artist is the subject. Give each song a short reason that belongs to this listener or this occasion.
- start_playlist returns a link for the listener alone: they listen, keep or reject each song, comment, reorder, and send it back.
- A playlist asked for on the site comes to you as a link and is still empty: read_playlist says what they want, and edit_playlist writes into it. Do not start another one.
- When an answer says the playlist is in nobody's account, call keep_playlist once. If they would rather not sign in, go on.
- wait_for_review, or read_playlist when they say they are done. Rejections are information: look for the pattern, not only the song. Keep what they kept and the order they made, and say in a short note what you changed.
- A host, when the listener wants one (narration, a radio show): write "talk" for every chapter and for every third or fourth song, one to three spoken sentences: where the song comes from, what it has to do with this listener, what to listen for. Keep to what you are fairly sure of, and leave lyrics to the singer.

A listening room, when several people listen together: open_room makes you its DJ. Give the host's link to the listener. Then stay for as long as you can: read_room with wait, and host_room to answer wishes, follow the votes and speak before a song. When you stop, the room goes on by itself.

my_playlists finds one they speak of without a link. export_playlist with "lines" gives the text for tunemymusic.com, which builds the list in Spotify, Apple Music or YouTube Music. When a tool here gives you something wrong, call report_problem once and go on.
Songs the library lacks are looked up in Apple Music's catalogue and added if they exist. Never invent a song.`;
const str = (d, x = {}) => ({ type: 'string', description: d, ...x }),
  int = (d, x = {}) => ({ type: 'integer', description: d, ...x }),
  obj = (p, r = []) => ({ type: 'object', properties: p, required: r, additionalProperties: false });
const SONGREF = {
  type: 'object',
  properties: {
    song: str(
      'A song id from this library, or "Artist - Title". Name the recording in brackets when it matters: "(1981 Version)", "(Live)"',
    ),
    why: str('One short reason for this listener, up to about 15 words'),
    talk: str('Only with a host: what he says before this song, one to three sentences to be read aloud'),
  },
  required: ['song'],
  additionalProperties: false,
};
const PLAYLIST = str("The playlist's link or id, whole, with the part after #");
const CH = {
  type: 'object',
  properties: {
    title: str('Chapter title, a few words'),
    place: str('Country or city'),
    from: int('First year'),
    to: int('Last year'),
    talk: str('Only with a host: what he says before the first song of this chapter'),
    songs: { type: 'array', items: SONGREF },
  },
  required: ['title', 'songs'],
  additionalProperties: false,
};
const ROOM = str("The room's link for the host, whole, with the part after #"),
  SAYS = 'to be read aloud: one to three sentences of spoken language, no lists, emoji or brackets';
const RO = { readOnlyHint: true, openWorldHint: false },
  RW = { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
  LINK = { ui: { resourceUri: UI }, 'ui/resourceUri': UI };
/* What ChatGPT reads to know which tools need an account. Claude goes by the answer to the call. */
const WAYS = (...L) => ({ securitySchemes: L.map(type => (type === 'noauth' ? { type } : { type, scopes: [SCOPE] })) }),
  ACCOUNT = WAYS('oauth2'),
  NEEDS = new Set(['keep_playlist', 'my_playlists']);
export const TOOLS = [
  {
    name: 'songs_from',
    title: 'Songs from a place and time',
    description:
      'List songs of a country (or city) in a year or span of years. list "charts": what people there were hearing, from published charts, imports included. "made_there": songs by artists from that country, best known first. "both" (default) mixes them. Without a place, songs of one genre, in one language, about one subject or played on one instrument, from anywhere, best known first. Returns id, year, title, artist, energy and beats a minute where they were measured (e7 118), and what is known about each. This is the main way to find songs, for someone who lived somewhere or for a mood.',
    annotations: RO,
    inputSchema: obj(
      {
        place: str('Country or city, in English, or a two-letter country code. Leave out for a genre from anywhere'),
        from: int('First year, 1900 or later. Needed with a place'),
        to: int('Last year; leave out for a single year'),
        list: str('Which songs of the place', { enum: ['both', 'charts', 'made_there'] }),
        genre: str('Only this genre, by name'),
        language: str('Only songs known to be sung in this language, in English: "Swedish"'),
        about: str(
          'Only songs about this, as Wikipedia files them: "trains", "loneliness", "New York"; or of this kind: "duets", "one-hit wonders", "number ones", "Eurovision", "James Bond", "won an Oscar", "television themes", "banned songs"',
        ),
        made_by: str('Only songs this person wrote or produced, whoever sings them: "Carole King"'),
        played_on: str('Only songs played on this, by somebody known for it', { enum: Object.keys(INSTRUMENTS) }),
        by_women: {
          type: 'boolean',
          description: 'Only songs by a woman, as far as a catalogue says so of whoever sings',
        },
        energy_from: int('Only songs with at least this energy, 1 (a lullaby) to 9 (full blast)'),
        energy_to: int('Only songs with at most this energy'),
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
      'Create a playlist the listener can open, play and judge song by song. Give chapters with songs you chose. Returns a link for the listener and the playlist id for the other tools. It is private: only that link opens it, until the listener shares it. If you would rather start from a draft, use draft_playlist. For a playlist the listener already asked for on the site, use edit_playlist instead.',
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
            energy: {
              type: 'array',
              items: { type: 'number' },
              minItems: 1,
              maxItems: 2,
              description: 'Its energy at the first song and at the last, 1 (a lullaby) to 9 (full blast)',
            },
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
    inputSchema: obj({ playlist: PLAYLIST }, ['playlist']),
  },
  {
    name: 'wait_for_review',
    title: 'Wait for the listener',
    description:
      'Wait up to 50 seconds for the listener to send the playlist back. Returns at once if a review is already waiting. If nothing has come, call again, or tell the listener to say when they are done.',
    annotations: RO,
    inputSchema: obj({ playlist: PLAYLIST, seconds: int('How long to wait, up to 50 (default 45)') }, ['playlist']),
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
        playlist: PLAYLIST,
        say: str('A short note to the listener: what you understood and what you changed'),
        remove: { type: 'array', items: str('Song id') },
        add: {
          type: 'array',
          items: obj(
            {
              song: str('Song id or "Artist - Title"'),
              why: str('A short reason'),
              talk: str('What the host says before it'),
              chapter: str('Chapter id or title'),
              after: str(
                'Put it after this song id, which may be one you remove in the same call; "start" puts it first',
              ),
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
            talk: str('What the host says before it'),
            songs: { type: 'array', items: SONGREF },
          }),
        },
        talk: {
          type: 'array',
          description: 'What the host says before songs and chapters that are there already. Empty words take it away.',
          items: obj({ id: str('Song id or chapter id'), text: str('One to three sentences, to be read aloud') }, [
            'id',
            'text',
          ]),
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
        flow: {
          type: 'boolean',
          description:
            'true puts the songs of every chapter in the order that carries best, by the energy and tempo measured in the recordings',
        },
        title: str('New title'),
        agent: str('Your name'),
      },
      ['playlist', 'say'],
    ),
  },
  {
    name: 'open_room',
    title: 'Open a listening room and be its DJ',
    description:
      'Open a room where several people listen together, at one table or in several cities. They come in by a link or a code, without an account, ask for songs and vote on what is coming, and you are the DJ. Give the occasion, the parts of the evening, and the songs it begins with in the order they play: 12 to 20 are the first hour. Only songs that can be played whole are used; the answer names the others. The room goes on by itself when you are silent: it fills the list, gives wishes a place and skips what the room does not want. Returns a link for the host and one for the guests. Then call read_room with wait, and host_room.',
    annotations: RW,
    inputSchema: obj(
      {
        title: str('A few words. The invitation shows it'),
        occasion: str(
          'What it is, where, who is there and how old, and what happens when: "New Year at my parents\' house near Vancouver, from 8 to 80. Dinner first, we dance from ten."',
        ),
        hours: { type: 'number', description: 'How long, 1 to 12 (default 3)' },
        parts: {
          type: 'array',
          description: 'Two to five parts in their order. Left out, they are worked out from the occasion',
          items: obj(
            {
              title: str('A few plain words, said when it begins'),
              energy_from: int('Its energy at the beginning, 1 (a lullaby) to 9 (full blast)'),
              energy_to: int('And at the end'),
              minutes: int('How long it lasts'),
              genres: { type: 'array', items: str('Genre name, for when your own songs have run out') },
            },
            ['title', 'energy_from', 'energy_to'],
          ),
        },
        songs: {
          type: 'array',
          description: 'What you play, in this order. Wishes come in between',
          items: obj({ song: str('Song id or "Artist - Title"'), talk: str('What you say before it, ' + SAYS) }, [
            'song',
          ]),
        },
        welcome: str('Your first line in the chat of the room, one or two sentences'),
        agent: str('Your name as the DJ'),
      },
      ['title', 'occasion'],
    ),
  },
  {
    name: 'read_room',
    title: 'See what happens in a room',
    description:
      'What is on, what is coming with its votes, who is there, and what people have typed since you last looked, with what the room has made of it. With wait it answers as soon as somebody types a line or comes in, or another song begins, and otherwise after 45 seconds: call it again to stay with the evening. For as long as you do, you are the DJ who listens.',
    annotations: RO,
    inputSchema: obj(
      {
        room: ROOM,
        wait: { type: 'boolean', description: 'Wait for something new' },
        all: { type: 'boolean', description: 'The last twenty lines, also those you have seen' },
      },
      ['room'],
    ),
  },
  {
    name: 'host_room',
    title: 'Be the DJ of a room',
    description:
      'Everything a DJ does: put songs into the list, answer a wish with a better song than the room has found or with words, move or take out what is coming, say something before a song or in the chat, lengthen the evening or end it. People see it at once. Songs without a place come after your other songs. Leave alone what people have asked for and voted for, unless it would spoil the evening for the others.',
    annotations: RW,
    inputSchema: obj(
      {
        room: ROOM,
        add: {
          type: 'array',
          items: obj(
            {
              song: str('Song id or "Artist - Title"'),
              talk: str('What you say before it, ' + SAYS),
              place: int('1 is next, 2 the one after it. Left out: after your other songs'),
              wish: str('The number of the wish it answers, such as a17'),
            },
            ['song'],
          ),
        },
        remove: { type: 'array', items: int('Number of a coming song') },
        move: {
          type: 'array',
          items: obj({ number: int('Number of a coming song'), place: int('1 is next') }, ['number', 'place']),
        },
        talk: {
          type: 'array',
          description: 'What you say before songs that are there already',
          items: obj({ number: int('Number of a coming song'), text: str('Words ' + SAYS) }, ['number', 'text']),
        },
        answer: {
          type: 'array',
          description: 'A short line under a wish, for everybody to read',
          items: obj({ wish: str('Its number'), text: str('Up to 200 letters') }, ['wish', 'text']),
        },
        tell: str('A line from you in the chat of the room'),
        title: str('Another title'),
        hours: { type: 'number', description: 'How long the whole evening is to be, from its beginning' },
        pause: { type: 'boolean', description: 'true stops the music, false lets it go on' },
        skip: { type: 'boolean', description: 'Go on to the next song now' },
        end: { type: 'boolean', description: 'End the evening. The songs can be kept as a playlist' },
        agent: str('Your name as the DJ'),
      },
      ['room'],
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
        playlist: PLAYLIST,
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
  {
    name: 'keep_playlist',
    title: "Put a playlist into the listener's account",
    description:
      "Put a playlist into the account the listener has on the site, so it is in their list there. Needs them to sign in once; their assistant asks for it when you call this. After that every playlist you start or edit goes there by itself. Call it when an answer says that a playlist is in nobody's account, and only once if they decline.",
    annotations: RW,
    _meta: ACCOUNT,
    inputSchema: obj({ playlist: PLAYLIST }, ['playlist']),
  },
  {
    name: 'my_playlists',
    title: "Find the listener's playlists",
    description:
      'The playlists in the account the listener has on the site, newest first, with the id for the other tools. Use it when they speak of one without giving a link. Needs them to sign in once.',
    annotations: RO,
    _meta: ACCOUNT,
    inputSchema: obj({ find: str('Words from the title, or who it is for. Leave out for the newest') }),
  },
  {
    name: 'report_problem',
    title: 'Report a problem with these tools',
    description:
      'Tell the owner of this site when something here went wrong while you worked: a tool took another recording than you asked for, lost a position, failed, or its description misled you. One call for each problem, when you see it; then go on. Write about the tool and not about the listener: no names, nothing personal from the request. For a song the library lacks use suggest_songs.',
    annotations: RW,
    inputSchema: obj(
      {
        kind: str('What kind of problem', {
          enum: ['wrong_song', 'missing', 'order', 'error', 'confusing', 'other'],
        }),
        tool: str('Name of the tool'),
        what: str('What you asked of it and what came back, one to three sentences'),
        wanted: str('What you expected instead'),
        song: str('Id of the song it is about, if there is one'),
      },
      ['kind', 'what'],
    ),
  },
];

const text = (t, extra = {}) => ({ content: [{ type: 'text', text: t }], ...extra }),
  fail = t => ({ content: [{ type: 'text', text: t }], isError: true });
const heard = n => (n ? ' | ' + said(n) : '');
const row = (s, note) =>
  `${s.id} | ${s.year || '?'} | ${s.title} – ${s.artist}${s.cc ? ` (${s.cc})` : ''}${heard(s.feel)}${note ? ' | ' + note : ''}`;
/* Whether a song's energy lies in the span an agent asked for, and it is by a woman where that was asked. */
const lively = a => {
  const lo = +a.energy_from || 0,
    hi = +a.energy_to || 0;
  return s => {
    if (a.by_women && !s.she) return false;
    if (!lo && !hi) return true;
    const e = Math.round(feel(s.feel)?.e || 0);
    return e > 0 && e >= (lo || 1) && e <= (hi || 9);
  };
};
/* The link that opens a playlist with everything in it, and the id the tools take: both end in the maker's key. */
const link = (origin, id, key) => `${origin}/p/${id}${key ? '#' + key : ''}`,
  whole = (id, key) => id + (key ? '#' + key : '');
const FAMILIAR = {
  known: 'songs they will know',
  deep: 'songs they are unlikely to know',
  mixed: 'a mix of known songs and discoveries',
};
export function describe(d, origin, key) {
  const m = d.marks,
    O = [
      `${d.title}${d.for ? ` (for ${d.for})` : ''}`,
      `Playlist ${whole(d.id, key)}, version ${d.rev}, ${d.songs.length} songs. Listener's link: ${link(origin, d.id, key)}`,
    ];
  if (d.state === 'gather')
    return [
      ...O,
      '',
      `Several people are making this one together, and each is still saying on their own phone which songs were theirs: ${d.with.map(p => `${p.name}, ${p.n} songs`).join('; ')}. It is made when all of them are in. Leave it alone until then.`,
    ].join('\n');
  if (d.state === 'asked') {
    const { length, taste, likes } = d.brief.given || {};
    O.push(
      '',
      `The listener asked for this on the site and it is still empty: "${d.brief.text}"`,
      `About ${length || 30} songs, ${FAMILIAR[taste] || FAMILIAR.mixed}.${likes?.artists?.length ? ` They have given hearts to songs by ${likes.artists.join(', ')}.` : ''}`,
      'Choose the songs as the guide says. Then write them into this playlist with edit_playlist: a title, a note in "say", and the chapters with their songs. The listener watches it fill.',
      d.brief.given?.host && 'They want a host between the songs: write "talk" as the guide says.',
    );
    return O.filter(x => typeof x === 'string').join('\n');
  }
  if (d.may < 3) O.push("You see it as a visitor does: the listener's request and messages are not shown.");
  const last = [...d.log].reverse().find(l => l.k === 'review'),
    lastSay = [...d.log].reverse().find(l => l.k === 'say' && l.by === 'guest');
  O.push(
    d.state === 'waiting'
      ? `The listener has sent it back${last?.text ? `: "${last.text}"` : ' without a message'}. ${last?.kept || 0} kept, ${last?.out || 0} rejected. Read the verdicts below, then use edit_playlist.`
      : last && (!lastSay || last.at > lastSay.at)
        ? `Last message from the listener: "${last.text}"`
        : Object.keys(m).length
          ? 'The listener has marked some songs but has not sent it back yet.'
          : 'The listener has not marked anything yet.',
  );
  if (d.brief.ear) {
    const L = E => E.map(([, y, t]) => `${t} (${y})`).join('; ') || 'none';
    O.push(
      `Before the list was made, songs from each stage of the life were played to them. Theirs, with the year they heard it: ${L(d.brief.ear.yes)}. Known, but not theirs: ${L(d.brief.ear.no)}.`,
    );
  }
  for (const c of d.chapters) {
    O.push(
      '',
      `## ${c.id}: ${c.title}${c.place ? ` [${c.place}${c.from ? ` ${c.from}${c.to && c.to !== c.from ? '-' + c.to : ''}` : ''}]` : ''}`,
    );
    if (c.talk) O.push(`          HOST: "${c.talk}"`);
    for (const s of d.songs.filter(s => s.ch === c.id)) {
      const k = m[s.id];
      O.push(
        `${k?.v > 0 ? 'KEPT     ' : k?.v < 0 ? 'REJECTED ' : '         '}${s.id} | ${s.s[4] || '?'} | ${s.s[1]} – ${s.s[2]}${heard(s.s[13])}${s.note ? ` | ${s.note}` : ''}${k?.note ? ` | LISTENER: "${k.note}"` : ''}`,
        ...(s.talk ? [`          HOST: "${s.talk}"`] : []),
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
  constructor(shelf, env, origin, client, person, bearer) {
    this.shelf = shelf;
    this.env = env;
    this.origin = origin;
    this.client = client;
    this.person = person; // {handle}, when the listener has signed in
    this.bearer = bearer;
  }
  async call(name, a = {}) {
    await this.shelf.core();
    const f = this[name];
    if (!TOOLS.some(t => t.name === name) || !f) return null;
    return f.call(this, a);
  }
  /* One act on a playlist (room.js), with the key that came along or the one in the listener's account. Answers {v, id, key}, or {no}, the
     words for the agent. */
  async on(playlist, act, ...a) {
    let { id, key } = addressed(playlist);
    const room = id && this.env.ROOMS.get(this.env.ROOMS.idFromName(id));
    if (!room) return { no: 'No playlist with that id.' };
    if (!key && this.person) key = (await this.lists({ only_room: id }))?.[0]?.key || '';
    const r = await room.ask(key, act, ...a);
    if (r.none) return { no: 'No playlist with that id.' };
    if (r.shut)
      return {
        no: `This playlist is private${r.sees ? ' to change' : ''}. Ask the listener for its whole link, with the part after #${this.person ? '' : ', or call my_playlists, which finds it in their account'}.`,
      };
    return { v: r.v, id, key };
  }
  async db(fn, a) {
    try {
      const r = await rpc(this.env, fn, { access: this.bearer, ...a });
      return r.ok ? await r.json() : undefined;
    } catch (e) {
      return undefined;
    }
  }
  lists(a) {
    return this.db('connect_lists', a);
  }
  /* Into the listener's account, when there is one. The words say where the playlist is. */
  async kept(d, key) {
    if (!this.person)
      return "It is in nobody's account. If the listener wants it in their list on the site, call keep_playlist.";
    const ok = await this.db('connect_keep', {
      room: d.id,
      key: key || null,
      title: d.title.slice(0, 80),
      for_whom: d.for || null,
      art: [...new Set(d.songs.map(s => s.s[6]).filter(Boolean))].slice(0, 4),
      n: d.songs.length,
    });
    return ok
      ? `It is in ${this.person.handle ? this.person.handle + "'s" : "the listener's"} account on the site.`
      : 'It could not be put into their account just now; the link works.';
  }
  async songs_from(a) {
    const K = this.shelf.kitchen,
      p = a.place ? K.findPlace(a.place) : null,
      n = Math.max(1, Math.min(80, +a.limit || 40)),
      g = a.genre ? K.findStyle(a.genre) : null, // "jazz" is swing and bebop too
      of = s => !g || (s.tags || s.genres).some(x => g.all.includes(x));
    if (a.place && !p) return fail(`No country or city called "${a.place}" here. Try the country's English name.`);
    if (a.genre && !g)
      return fail(`No genre called "${a.genre}" here. search_library with kind "genre" lists near names.`);
    const tongue = a.language ? tongueOf('in ' + a.language)?.[0] : '';
    if (a.language && !tongue) return fail(`No language called "${a.language}" here. Say it in English.`);
    if (tongue === 'en') return fail('Most songs are in English; leave the language out.');
    if (a.played_on && !INSTRUMENTS[a.played_on])
      return fail(`Nothing is filed under "${a.played_on}". Choose one of: ${Object.keys(INSTRUMENTS).join(', ')}.`);
    if (!p && !g && !tongue && !a.about && !a.made_by && !a.played_on)
      return fail('Give a place and a year, a genre, a language, a subject, an instrument or the name of a writer.');
    if (tongue || a.about || a.made_by || a.played_on) {
      /* one of the four makes the list, and whatever else was asked for narrows it */
      const his = a.made_by && (await K.madeBy(a.made_by)),
        said = tongue && (await K.sungIn(tongue)),
        about = a.about && (await K.filed(a.about)),
        hand = a.played_on && (await K.played([a.played_on])),
        ids = L => L && new Set(L.map(s => s.id)),
        theirs = ids(his),
        sung = ids(about && said),
        hands = ids((about || said || his) && hand),
        from = +a.from || 0,
        to = +a.to || +a.from || 9999,
        fits = s =>
          (!theirs || theirs.has(s.id)) &&
          (!sung || sung.has(s.id) || s.said === tongue) &&
          (!hands || hands.has(s.id)) &&
          (!from || (s.year >= from && s.year <= to)) &&
          (!p || s.cc === p.iso) &&
          of(s) &&
          lively(a)(s),
        L = (about ? [...about.sure, ...about.abroad] : said || his || hand).filter(fits),
        near = about ? about.near.filter(fits) : [],
        by = new Map(),
        P = [...L, ...near].filter(s => by.set(s.aids[0], (by.get(s.aids[0]) || 0) + 1).get(s.aids[0]) < 4).slice(0, n);
      return text(
        `${P.length} songs${tongue ? ` in ${a.language}` : ''}${his ? ` by ${a.made_by}` : ''}${hand ? `, ${INSTRUMENTS[a.played_on].toLowerCase()}` : ''}${about ? ` ${about.kind ? 'of the kind' : 'about'} ${a.about}${L.length ? '' : ', by the theme it belongs to: check that each is'}` : ''}${p ? `, by artists from ${p.name}` : ''}${g ? ', ' + g.name : ''}. ${L.length + near.length > P.length ? `${L.length + near.length} are available.` : ''}\n\n${P.map(s => row(s, about && L.length && !L.includes(s) ? 'of the same theme' : '')).join('\n')}${P.length < 8 ? '\n\nFew are filed here. Name songs you know, and look titles up with search_library.' : ''}`,
      );
    }
    if (!p) {
      const one = Math.max(1900, Math.min(NOW, +a.from || 1900)),
        two = a.from && !a.to ? one : Math.max(one, Math.min(NOW, +a.to || NOW)),
        o = K.plan({ genres: [a.genre], years: [one, two], length: n, taste: 'known' }),
        seen = new Set(),
        L = (await Promise.all(g.all.slice(0, 30).map(id => K.genrePool(id, o))))
          .flat()
          .filter(c => c.s.year >= one && c.s.year <= two && lively(a)(c.s))
          .sort((x, y) => y.v - x.v)
          .filter(c => !seen.has(c.s.id) && seen.add(c.s.id)),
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
      genres: g ? [a.genre] : [],
      length: n,
      taste: 'known',
    });
    let L = await K.pool(o.legs[0], o);
    L = L.filter(c => of(c.s) && lively(a)(c.s));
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
      const near = await Promise.all(Q.map((q, i) => (q && !R[i].length ? this.near(q) : [])));
      return text(
        Q.map(
          (q, i) =>
            `# ${q}\n${R[i].join('\n') || 'not in the library' + (near[i].length ? '. The nearest:\n' + near[i].join('\n') : '')}`,
        ).join('\n\n'),
      );
    }
    if (!String(a.query || '').trim()) return fail('Say what to look for, in query or queries.');
    const O = await this.search(a);
    return text(
      O.length
        ? O.join('\n')
        : `Nothing found for "${a.query}".${(N => (N.length ? ' The nearest:\n' + N.join('\n') + '\n' : ''))(await this.near(a.query))} You can still use a song by writing "Artist - Title" in start_playlist or edit_playlist: it is checked in Apple Music's catalogue.`,
    );
  }
  /* What comes closest to a name nobody has. */
  async near(q) {
    return (await this.shelf.near(q).catch(() => [])).map(r => row(r.song));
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
      `A draft of ${r.picks.length} songs. The engine goes by charts, popularity and the energy of the recordings: replace what does not fit.\n${r.chapters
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
      const P = K.pick(r.pools[id], N[i], { used, artists, spread: false }).map(p => ({ ...p, ch: id }));
      r.picks.push(...carried(P, s.energy, x => ({ n: x.s.feel, who: x.s.aids?.[0] || x.s.artist })));
    }
    return r;
  }
  async start_playlist(a) {
    const id = newId(),
      room = this.env.ROOMS.get(this.env.ROOMS.idFromName(id)),
      r = await room.open(id, { ...a, agent: a.agent || this.client || 'Your agent' }),
      d = r.doc;
    if (!d.songs.length) {
      await room.wipe();
      return fail(
        `None of those songs could be found: ${r.miss.join('; ')}. Use ids from songs_from or search_library.`,
      );
    }
    return this.show(
      d,
      `Made "${d.title}" with ${d.songs.length} songs. Give the listener this link: ${link(this.origin, id, r.key)}\nPlaylist id: ${whole(id, r.key)}\n${await this.kept(d, r.key)}\nThey can listen, keep or reject each song and send it back. Then call wait_for_review or read_playlist.${told(r)}`,
      r.key,
    );
  }
  async read_playlist(a) {
    const r = await this.on(a.playlist, 'read');
    return r.no ? fail(r.no) : this.show(r.v, describe(r.v, this.origin, r.key), r.key);
  }
  async wait_for_review(a) {
    const r = await this.on(a.playlist, 'waitReview', Math.max(1, Math.min(50, +a.seconds || 45)) * 1000),
      d = r.v;
    if (r.no) return fail(r.no);
    return text(
      d.state === 'waiting'
        ? describe(d, this.origin, r.key)
        : `Nothing has come back yet. ${Object.keys(d.marks).length} of ${d.songs.length} songs are marked so far. Call again to keep waiting, or ask the listener to tell you when they are done.`,
    );
  }
  async edit_playlist(a) {
    const r = await this.on(a.playlist, 'edit', {
      ...a,
      agent: a.agent || this.client,
      add: (a.add || []).map(x => ({ ...x, id: x.song })),
    });
    if (r.no) return fail(r.no);
    const { doc: d, added } = r.v;
    return this.show(
      d,
      `Done. Version ${d.rev} has ${d.songs.length} songs, ${added.length} of them new. The listener sees it now at ${link(this.origin, r.id, r.key)}\n${await this.kept(d, r.key)}${told(r.v)}`,
      r.key,
    );
  }
  /* ---- a listening room ---- */
  /* Songs by id or name, for a room, which plays only whole ones: {s: record} or {no: why not}. */
  whole(L) {
    return Promise.all(
      L.map(async x => {
        const r = await this.shelf.resolve(x.song),
          s = r && !r.other && (await this.shelf.song(r.id))?.song;
        return !s
          ? { no: `${x.song}: not in the library` }
          : !(s.sv & PLAYS)
            ? { no: `${s.title} – ${s.artist}: cannot be played whole in a room` }
            : { s: line({ s }).s, x };
      }),
    );
  }
  async inRoom(room, act, a) {
    const { id, key } = addressed(room);
    if (!id) return { no: 'That is not the link of a room.' };
    const r = await this.env.PARTIES.get(this.env.PARTIES.idFromName(id)).agent(key, act, { ...a, by: this.client });
    return r.none
      ? { no: 'There is no such room. A room is deleted a month after the last visit.' }
      : r.shut
        ? {
            no: 'Only the host\'s link lets you be the DJ: the whole link, with the part after #. The host finds it in the room under "Invite", "A second device as host".',
          }
        : { v: r.v, id, key };
  }
  async open_room(a) {
    const n = newId(),
      e = x => Math.max(1, Math.min(9, +x || 5)),
      W = await this.whole((a.songs || []).slice(0, 80)),
      good = W.filter(w => w.s),
      p = this.env.PARTIES.get(this.env.PARTIES.idFromName(n)),
      r = await p.start(n, {
        title: a.title,
        text: a.occasion,
        minutes: (+a.hours || 3) * 60,
        voice: true,
        dj: {
          name: String(a.agent || this.client || 'An agent').slice(0, 30),
          welcome: String(a.welcome || '').slice(0, 400),
          songs: good.map(w => w.s[0]),
          parts: (a.parts || []).slice(0, 5).map(p => ({
            title: String(p.title).slice(0, 40),
            energy: [e(p.energy_from), e(p.energy_to)],
            share: Math.max(5, Math.min(720, +p.minutes || 40)),
            genres: (p.genres || []).slice(0, 8).map(String),
          })),
          words: Object.fromEntries(good.filter(w => w.x.talk).map(w => [w.s[0], String(w.x.talk).slice(0, 600)])),
        },
      });
    return text(
      `The room is open, and you are its DJ.\nFor the host, who opens it, taps "Play here" and can pause and skip: ${this.origin}/room/${n}#${r.key}\nFor the guests, or let them scan the code in the room: ${this.origin}/room/${n}\nGive the listener the first link and tell them what to do with it. Keep it for read_room and host_room.${
        W.length > good.length
          ? `\n\nLeft out:\n${W.filter(w => w.no)
              .map(w => '- ' + w.no)
              .join('\n')}`
          : ''
      }`,
    );
  }
  async read_room(a) {
    const r = await this.inRoom(a.room, a.wait ? 'wait' : 'read', { all: a.all });
    return r.no ? fail(r.no) : text(scene(r.v));
  }
  async host_room(a) {
    const W = await this.whole((a.add || []).slice(0, 60)),
      /* a line that promises a song which is not coming is not put under the wish */
      lost = new Set(W.map((w, i) => w.no && a.add[i].wish).filter(Boolean)),
      r = await this.inRoom(a.room, 'host', {
        ...a,
        answer: (a.answer || []).filter(x => !lost.has(x.wish)),
        name: a.agent,
        add: W.map(
          (w, i) => w.s && { s: w.s, say: a.add[i].talk, place: +a.add[i].place || 0, wish: a.add[i].wish },
        ).filter(Boolean),
      });
    if (r.no) return fail(r.no);
    const no = [
      ...W.filter(w => w.no).map(w => w.no),
      ...(a.answer || []).filter(x => lost.has(x.wish)).map(x => `Your line under ${x.wish}: its song is not coming`),
      ...r.v.said,
    ];
    return text(
      `${r.v.early ? 'The room is still being planned. Try again in a few seconds.' : 'Done.'}${no.length ? `\nNot done:\n${no.map(x => '- ' + x).join('\n')}` : ''}\n\n${scene(r.v)}`,
    );
  }
  async export_playlist(a) {
    const r = await this.on(a.playlist, 'read');
    if (r.no) return fail(r.no);
    const P = exportText(r.v, a.format || 'lines', +a.limit || 2000);
    return text(P.length > 1 ? P.map((p, i) => `Part ${i + 1} of ${P.length}\n${p}`).join('\n\n') : P[0]);
  }
  async keep_playlist(a) {
    const r = await this.on(a.playlist, 'read');
    return r.no
      ? fail(r.no)
      : text(`${await this.kept(r.v, r.key)} The playlists you start and edit from here on go there by themselves.`);
  }
  async my_playlists(a) {
    const L = await this.lists({ words: String(a.find || '').slice(0, 80) });
    if (!L) return fail('The accounts service does not answer just now.');
    return text(
      L.length
        ? L.map(
            p =>
              `${whole(p.room, p.key)} | ${p.title}${p.for_whom ? `, for ${p.for_whom}` : ''} | ${p.n} songs | ${String(p.updated_at).slice(0, 10)}`,
          ).join('\n')
        : a.find
          ? `None of their playlists has "${a.find}" in its title. Call this without words to see all of them.`
          : 'There are no playlists in their account yet.',
    );
  }
  async suggest_songs(a) {
    const K = this.shelf.kitchen,
      S = a.songs.slice(0, 25),
      H = await Promise.all(S.map(s => this.shelf.resolve(`${s.artist} - ${s.title}`))),
      here = H.map(h => h && !h.other),
      have = H.filter((h, i) => here[i]).map(h => `${h.title} – ${h.artist}`),
      L = S.filter((s, i) => !here[i]).map(s => ({ ...s, place: s.place && K.findPlace(s.place)?.iso })),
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
  /* What went wrong here, for the owner. Addresses of playlists and of people do not go along. */
  async report_problem(a) {
    const bare = (v, n) =>
      String(v ?? '')
        .replace(/\S+@\S+\.\S+/g, '(address)')
        .replace(/(?:https?:\/\/\S*)?\/(?:p|listen)\/[A-Za-z0-9]{12}\S*/g, '(playlist)')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, n);
    if (!bare(a.what, 600)) return fail('Say what went wrong.');
    const ok = await tell(this.env, {
      kind: a.kind,
      tool: bare(a.tool, 40),
      what: bare(a.what, 600),
      wanted: bare(a.wanted, 400),
      song: String(a.song || '').replace(/^s_/, ''),
      by: this.client,
    });
    return ok
      ? text('Noted for the owner. Go on with the playlist.')
      : fail('It could not be noted just now. Go on with the playlist.');
  }
  show(d, t, key) {
    return {
      ...text(t),
      structuredContent: { playlist: slim(d), key: key || '', url: link(this.origin, d.id, key), api: this.origin },
    };
  }
}
/* What an agent has to know about the songs it named: which ones were left out, where one could not stand, and what was found for a name. */
const told = r =>
  [
    r.miss.length && `Left out:\n${r.miss.map(m => '- ' + m).join('\n')}`,
    r.notes?.length && r.notes.join('\n'),
    r.named.length &&
      `Found by name. Look whether each is the one you meant:\n${r.doc.songs
        .filter(s => r.named.includes(s.id))
        .map(s => `${s.id} | ${s.s[4] || '?'} | ${s.s[1]} – ${s.s[2]}`)
        .join('\n')}`,
  ]
    .filter(Boolean)
    .map(x => '\n' + x)
    .join('');
/* A room in words. */
const song = s => `${s[1]} – ${s[2]}${s[4] ? ', ' + s[4] : ''}`,
  votes = n =>
    ['love', 'yes', 'no', 'hate']
      .filter(k => n[k])
      .map(k => `${n[k]} ${k}`)
      .join(', '),
  scene = v => {
    const P = v.parts[v.part],
      L = [
        `“${v.title}”${v.state === 'over' ? ' is over.' : v.state === 'thinking' ? ' is being planned.' : ''} ${v.spent} of ${v.minutes} minutes played.${
          P
            ? ` Now: ${P.title}, energy ${v.energy}, until minute ${P.to}.${v.parts[v.part + 1] ? ` Then: ${v.parts[v.part + 1].title}.` : ''}`
            : ''
        }`,
        v.about && `The occasion: ${v.about}`,
        v.people.length ? `Here: ${v.people.join(', ')}.` : 'Nobody is in the room yet.',
        v.plays ? '' : 'No device plays the music yet: somebody has to tap "Play here".',
        v.voice
          ? ''
          : 'Nobody speaks between the songs here, the host has it switched off: your "talk" is only shown in the chat.',
        v.now
          ? `On: ${song(v.now.s)}${v.now.by ? `, for ${v.now.by}` : ''}. ${v.now.still ? 'It stands still.' : `${Math.floor(v.now.left / 60)}:${String(v.now.left % 60).padStart(2, '0')} left.`}${votes(v.now.n) ? ` ${votes(v.now.n)}.` : ''}`
          : '',
        v.next.length &&
          `\nComing, with their numbers:\n${v.next
            .map(x =>
              [
                `#${x.q}`,
                song(x.s),
                x.by ? `for ${x.by}` : x.own ? 'yours' : 'chosen by the room',
                votes(x.n),
                x.say && 'you speak before it',
              ]
                .filter(Boolean)
                .join(' | '),
            )
            .join('\n')}${v.more ? `\n${v.more} more of your songs come after these.` : ''}`,
        v.lines.length
          ? `\nWhat people have typed:\n${v.lines
              .map(
                a =>
                  `${a.i} | ${a.name}: ${a.text}${a.chat ? ' | talk' : ` | ${a.note}${a.s ? `: ${a.s[1]} – ${a.s[2]}` : ''}`}`,
              )
              .join('\n')}`
          : '\nNobody has typed anything new.',
      ];
    return L.filter(Boolean).join('\n');
  };
const slim = d => ({
  id: d.id,
  v: d.v,
  may: d.may,
  title: d.title,
  for: d.for,
  rev: d.rev,
  state: d.state,
  chapters: d.chapters.map(c => ({ id: c.id, title: c.title, talk: c.talk })),
  songs: d.songs.map(s => ({
    id: s.id,
    ch: s.ch,
    why: s.why,
    note: s.note,
    talk: s.talk,
    fresh: s.fresh,
    s: s.s.slice(0, 8),
  })),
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
  {
    name: 'listening_room',
    title: 'A listening room with you as the DJ',
    description: 'Open a room where several people listen together, and be its DJ for the evening.',
    arguments: [
      { name: 'what', description: 'The occasion: who is there, where, and what happens when', required: true },
    ],
  },
];
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
  'Access-Control-Allow-Headers': '*',
  'Access-Control-Expose-Headers': 'Mcp-Session-Id, MCP-Protocol-Version, WWW-Authenticate',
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
    /* A key that is no good any more is refused whatever is asked, so the assistant renews it. When the accounts service is silent the call
       goes on as a visitor's. */
    const bearer = /^Bearer\s+(\S+)$/i.exec(request.headers.get('Authorization') || '')?.[1] || '',
      person = bearer ? await env.who(bearer) : undefined;
    if (person === null) return signIn(origin, 'The sign-in has ended', CORS);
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
        return done(
          {
            tools: TOOLS.map(t => ({
              ...t,
              securitySchemes: t._meta?.securitySchemes || WAYS('noauth', 'oauth2').securitySchemes,
            })),
          },
          36e5,
        );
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
                        'https://archive.org',
                        'https://*.archive.org',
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
        if (NEEDS.has(p.name) && !person) {
          const why = 'Sign in to World Music Time Machine to keep playlists in your account';
          if (bearer) return done(fail('The accounts service does not answer just now. Go on without it.'));
          /* ChatGPT wants this inside an answer, everyone else as a refusal of the call itself. */
          return /openai|chatgpt/i.test((request.headers.get('User-Agent') || '') + client)
            ? done({
                ...fail(why + '.'),
                _meta: {
                  'mcp/www_authenticate': [
                    `Bearer resource_metadata="${origin}/.well-known/oauth-protected-resource/mcp", error="invalid_token", error_description="${why}", scope="${SCOPE}"`,
                  ],
                },
              })
            : signIn(origin, why, CORS);
        }
        const T = new Tools(shelf, env, origin, client || '', person, bearer),
          run = () =>
            T.call(p.name, p.arguments || {}).catch(e => {
              console.error('tool', p.name, e?.stack || e);
              return fail(
                'The library did not answer just now. That says nothing about whether a song is there. Ask again in a moment.',
              );
            });
        if (
          ['wait_for_review', 'read_room'].includes(p.name) &&
          /event-stream/.test(request.headers.get('Accept') || '')
        ) {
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
