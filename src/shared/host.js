/* What the site's own host says between the songs. All of it is taken from the library: the song, its singer, the country, the year, the
   charts, who wrote it, a place it is about, and the first lines of a style's story, whose sources stand on the style's page. A person's own agent writes what it likes
   instead (docs/DECISIONS.md D170). */
import { fold, song } from './model.js';

const cap = t => t.replace(/^./, c => c.toUpperCase()),
  and = L => (L.length < 3 ? L.join(' and ') : L.slice(0, 2).join(', ') + ' and others'),
  /* "A birthday party at home" within a sentence; "The Life So Far" is a name and stays as it is */
  within = t => t.replace(/^(?:A|An|The|My|Our)(?= [\p{Ll}\d])/u, x => x.toLowerCase()),
  /* a title as one says it: without what stands in brackets or behind a dash for the shops */
  spoken = t =>
    t
      .replace(/\s*[([].*?[)\]]/g, '')
      .replace(/\s+[-–—]\s+.*\b(?:remaster\w*|version|mix|edit|live)\b.*$/i, '')
      .trim() || t;
/* Latin letters can be read by an English voice; a name in others is left on the screen. */
const latin = t => /\p{Script=Latin}/u.test(t),
  by = x => [x.who, x.from && `from ${x.from}`].filter(Boolean).join(' '),
  LINES = [
    x =>
      `${x.from ? `From ${x.from}${x.year ? `, ${x.year}` : ''}` : x.year || 'Next'}: ${x.who}${x.name && `, with ${x.name}`}.`,
    x => `Here is ${x.name && `${x.name}, by `}${by(x)}${x.year ? `, ${x.year}` : ''}.`,
    x =>
      `Next, ${by(x)}${x.name ? `, and ${x.name}${x.year ? `, made in ${x.year}` : ''}` : x.year ? `, with a song of ${x.year}` : ''}.`,
    x => `${x.year ? `${x.year}. ` : ''}${x.name && `${x.name}, by `}${x.who}${x.from ? `, from ${x.from}` : ''}.`,
  ];
const FIRST = 1; // the one that suits a beginning
/* "No. 1 in Sweden for 3 weeks, 1977" as a sentence. */
const chart = (why, year) => {
  const m = /^No\. 1 in (.+?)(?: for (\d+) weeks)?, (\d{4})$/.exec(why || '');
  return m
    ? `It was number one in ${m[1]}${m[2] ? ` for ${m[2]} weeks` : ''}${+m[3] !== year ? ` in ${m[3]}` : ''}.`
    : '';
};
/* The first sentences of a style's story, as many as can be said in twenty seconds. What is hard to hear between two songs is left to the
   style's page. */
const HARD =
  /\b(?:kill|tortur|murder|massacr|suicide|died|dead|death|rape|slave|genocid|overdos|aids|hiv|hang|execut|lynch)/i;
const story = (g, hook, most = 330) => {
  const S = (String(hook || '').match(/[^.!?]+[.!?]+["”’)]*(?=\s|$)/g) || []).filter(
    s => !HARD.test(s) && /^\s*[\p{L}\d"“]/u.test(s),
  );
  let t = '';
  for (const s of S)
    if ((t + s).length < most) t += s;
    else break;
  t = t.trim();
  if (!t) return '';
  const name = g.name.replace(/\s*\(.*\)/, ''),
    named = S[0].toLowerCase().includes(
      name
        .toLowerCase()
        .split(/ and |,/)[0]
        .slice(0, 6),
    ); // it says itself what it is about
  return named ? t : `The style is ${name}. ${t}`;
};
/* One song as the host has to know it. */
export const facts = (row, C) => {
  const s = song(row),
    c = C.cty[s.cc];
  return {
    id: s.id,
    name: latin(s.title) ? spoken(s.title) : '',
    who: and(s.artist.split(/,\s*/).filter(latin)) || 'a song',
    from: c ? (c.the ? 'the ' : '') + c.name : '',
    cc: s.cc,
    year: s.year || 0,
    genre: s.genres?.[0],
  };
};
/* What Wikipedia adds to a song (`w` in its own file): the place it is about, unless the title says so, and who wrote it, unless they
   sing it themselves. */
const beside = (w, x, C) => {
  const [iso, town] = w?.at?.[0] || [],
    c = C.cty[iso],
    at = town || (c ? (c.the ? 'the ' : '') + c.name : ''),
    W = (w?.by || []).map(x => x[0]).filter(latin),
    sings = fold(x.who);
  return [
    at && !fold(x.name).includes(fold(at)) && `It is about ${at}.`,
    W.length > 0 &&
      W.length < 4 &&
      !W.some(n => sings.includes(fold(n)) || sings.includes(fold(n).split(' ').at(-1))) &&
      (x.id.charCodeAt(1) % 2 ? `${and(W)} wrote it.` : `It was written by ${and(W)}.`),
  ]
    .filter(Boolean)
    .join(' ');
};
/* The names in a line, and the country they are said as in. */
export const names = row => {
  const s = song(row);
  return [{ t: spoken(s.title) }, ...s.artist.split(/,\s*/).map(t => ({ t, p: 1 }))]
    .filter(n => latin(n.t))
    .map(n => ({ ...n, cc: s.cc }));
};
/* A short sign for some words, to tell whether they are still the same. */
export const seal = t =>
  [...String(t || '')].reduce((a, c) => Math.imul(a ^ c.codePointAt(0), 16777619) >>> 0, 2166136261).toString(36);
export const line = (x, i = 0) => cap(LINES[i % LINES.length](x));
/* Which of the sentences a song gets hangs on the song, so that a change somewhere else in the list leaves the others, and what was
   recorded of them, as they are. */
const pick = (id, not) => {
  const n = [...id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) % LINES.length;
  return n === not ? (n + 1) % LINES.length : n;
};
/* A section as a person would name it: "Santiago, age 9 to 16" is still Santiago, and somebody is nine now. `town`: where the last one was. */
const opening = (c, town) => {
  const [, where, a] = /^(.+), age (\d+) to \d+$/.exec(c.title) || [];
  if (!where) return c.title.replace(/[.!?]?$/, '.');
  if (a === '0') return `It begins in ${where}, with the music of the first years.`;
  return `${(c.city || c.title) === town ? 'Still in' : 'On to'} ${where}, ${a} years old now.`;
};
/* For a playlist: [{id, text}], before the first song of each section and before every third or fourth of the others, there where the
   library has most to tell. `hooks`: the first lines of the styles' stories, by style; `wiki`: what Wikipedia adds, by song. */
export function script(d, C, hooks = {}, wiki = {}) {
  const out = [],
    told = new Set(),
    songs = d.songs.filter(s => !(d.marks?.[s.id]?.v < 0));
  let since = 9,
    turn = -1,
    was = null,
    town = '';
  songs.forEach((s, i) => {
    const x = facts(s.s, C),
      head = i === 0 || songs[i - 1].ch !== s.ch,
      g = C.gen[x.genre],
      fits = g && (!x.year || !g.began || x.year >= g.began - 2), // a song older than its style is filed wrong, or is a forerunner
      tale = fits && !told.has(x.genre) ? story(g, hooks[x.genre]) : '',
      no1 = chart(s.why, x.year),
      due = head || since >= 4 || (since === 3 && (tale || no1));
    if (!due) {
      since++;
      was = x;
      return;
    }
    const ch = d.chapters.find(c => c.id === s.ch),
      gap = was?.year && x.year ? x.year - was.year : 0,
      T = [];
    if (i === 0) T.push(`This is ${within(d.title)}${/[.!?]$/.test(d.title) ? '' : '.'}`);
    if (head && ch?.title && ch.title !== d.title) {
      T.push(opening(ch, town));
      town = ch.city || ch.title;
    } else if (Math.abs(gap) >= 25) T.push(gap < 0 ? `Now ${-gap} years back.` : `Now ${gap} years on.`);
    turn = i ? pick(s.id, turn) : FIRST;
    T.push(line(x, turn));
    if (tale && (!head || i === 0 || !no1)) {
      T.push(tale);
      told.add(x.genre);
    } else T.push(no1, beside(wiki[s.id], x, C));
    out.push({ id: s.id, text: T.filter(Boolean).join(' ') });
    since = 1;
    was = x;
  });
  return out;
}

/* What the DJ of a listening room says before the song `x`, or '' when there is no reason to: the evening begins, a new part of it does
   (`part`, its title), somebody asked for the song, or three songs went by without a word. `hook` begins the story of its style, `wiki` is
   what Wikipedia adds. */
export function intro(d, x, C, { part = '', hook = '', wiki = null } = {}) {
  const f = facts(x.s, C),
    first = !d.now && !d.done.length,
    a = x.by && d.asks.find(a => a.i === x.by),
    who = a && Object.values(d.seats).find(p => p.i === a.who)?.n,
    more = a ? Object.values(a.votes || {}).filter(v => v > 0).length - 1 : 0,
    quiet = d.quiet ?? 9,
    T = [];
  if (!first && !part && !(who && quiet >= 1) && quiet < 3) return '';
  if (first)
    T.push(
      d.title && d.title !== 'Listening room'
        ? `Welcome. This is ${within(d.title).replace(/[.!?]*$/, '')}.`
        : 'Welcome.',
    );
  else if (part) T.push(part.replace(/[.!?]*$/, '.'));
  if (who)
    T.push(
      more > 0
        ? `This one is for ${who}, and for ${more === 1 ? 'one more of you' : `${more} more of you`}.`
        : [`This one is for ${who}.`, `${who} asked for this one.`, `${who}, here it is.`][pick(x.s[0], -1) % 3],
    );
  T.push(line(f, first ? FIRST : pick(x.s[0], -1)));
  const g = C.gen[f.genre],
    s =
      !who && !first && g && !(d.told || []).includes(f.genre) && (!f.year || !g.began || f.year >= g.began - 2)
        ? story(g, hook, 240)
        : '';
  T.push(s || beside(wiki, f, C));
  return T.filter(Boolean).join(' ');
}
