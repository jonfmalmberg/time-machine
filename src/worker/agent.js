/* The agent that comes with the site. It reads the request, chooses among songs the library offers, and answers a review.
   It runs on Cloudflare's free daily allowance of model time; when that is used up, or the model fails, the playlist engine
   does the whole job by rule and says so in plain words. It never invents a song: it only picks numbers from a list. */
import { ANYBODY, bump, dances, had, line, loud, note, whoIn } from '../shared/cook.js';
import { astray, feel, said } from '../shared/flow.js';
import { fold } from '../shared/model.js';
export const MODELS = ['@cf/openai/gpt-oss-120b', '@cf/openai/gpt-oss-20b'];
/* What a word costs, in the units the daily allowance is counted in (10,000 a day): read, written. */
const COST = { '@cf/openai/gpt-oss-120b': [0.031818, 0.068182], '@cf/openai/gpt-oss-20b': [0.018182, 0.027273] };
/* A model at an address of its own instead of the provider's: the stand-in that the checks start (tests/stand/model.py). */
export const elsewhere = url => ({
  async run(model, q) {
    const r = await fetch(url, { method: 'POST', body: JSON.stringify({ model, ...q }) });
    if (!r.ok) throw new Error(await r.text());
    return r.json();
  },
});
/* Why the model gave nothing, for the room's record and its words: the allowance is used up, it was too slow, its answer held no list,
   or the number of the error. */
const because = (env, why) => {
  if (env.meter) env.meter.why = why;
};
export async function ask(env, system, user, { max = 1500, tries = [...MODELS, MODELS[0]], effort = 'low' } = {}) {
  if (env.meter?.shut) {
    because(env, 'allowance');
    return null;
  }
  const t0 = Date.now();
  for (const [i, m] of tries.entries()) {
    /* the last try is for a moment in which nothing answers: a little later, and only if the others failed at once */
    if (i > 1) {
      if (Date.now() - t0 > 8000) break;
      await new Promise(ok => setTimeout(ok, 4000));
    }
    try {
      const r = await Promise.race([
        env.AI.run(m, {
          messages: [
            { role: 'system', content: system },
            { role: 'user', content: user },
          ],
          max_tokens: max,
          temperature: 0.5,
          reasoning_effort: effort,
        }),
        new Promise((_, no) => setTimeout(() => no(new Error('slow')), effort === 'low' ? 45000 : 90000)),
      ]);
      const u = r?.usage;
      if (u && env.meter)
        env.meter.n +=
          (u.prompt_tokens || u.input_tokens || 0) * COST[m][0] +
          (u.completion_tokens || u.output_tokens || 0) * COST[m][1];
      const t =
        r?.choices?.[0]?.message?.content ??
        r?.response ??
        r?.output
          ?.find?.(x => x.type === 'message')
          ?.content?.map(c => c.text)
          .join('') ??
        '';
      const j = typeof t === 'object' ? t : json(t);
      because(env, j ? '' : 'no list');
      if (j) return j;
    } catch (e) {
      const t = String(e?.message),
        out = /4006|allocation|neurons/i.test(t);
      because(env, out ? 'allowance' : t === 'slow' ? t : t.match(/\d{4}/)?.[0] || 'error');
      if (out) return null;
    }
  }
  return null;
}
export function json(t) {
  const s = String(t || ''),
    a = s.indexOf('{');
  if (a < 0) return null;
  for (let z = s.lastIndexOf('}'); z > a; z = s.lastIndexOf('}', z - 1)) {
    try {
      return JSON.parse(s.slice(a, z + 1));
    } catch (e) {}
  }
  return null;
}

const READ = `You plan playlists. Turn the request into a plan. Reply with one JSON object and nothing else.
There are two kinds. "life": it follows a person's life, or asks for the music of a place and time (my dad born 1973, Manila around 1965, Brazil in the 1970s). "theme": everything else: a mood, an occasion, an activity, a season, a sound, a subject, an artist, songs like another song.
{"kind":"life" or "theme","title":"2 to 6 plain words as a person would write them, with the articles they need (A snowy afternoon), only for a theme","for":"the name if one is given (Fred), else who as written (my aunt), else empty","born":year or null,"legs":[{"place":"country name in English","city":"city or empty","from":year,"to":year,"note":"what they did there, if said"}],"years":[from,to] or null,"artists":["artists they love or that were asked for by name"],"roots":[{"place":"country the parents or family came from","note":"as said, in 2 to 4 words"}],"genres":["plain genre names, only if asked for"],"length":number of songs or null,"taste":"known, mixed or deep","mix":"home (songs made there), charts (what was heard there) or both","only":["countries, only when every song must come from there (Italian songs for a dinner), else empty"],"include":["Artist - Title, only songs named in the request"],"avoid":["artists they do not want, only if named"],"dislikes":{"genres":["plain names of styles they do not want, only if said"],"after":year or null},"subject":"what every song must be about, only if the request names a holiday or a subject (Christmas, trains, rain), else empty","words":["up to 10 words that titles about the subject have, in every language the songs are to be in (the sea, some in Norwegian: sea, ocean, sail, hav, sjø, båt, sjømann)"],"plays":true only if they want music without singing,"pace":[from,to] beats a minute, only if the request gives a tempo or steps a minute,"sections":[{"title":"1 to 4 plain words that name the moment, in sentence case (At the table, Someone turns it up, Last drinks)","feel":"how it should feel, up to 8 words","energy":[at its first song, at its last],"share":1 to 5,"genres":["plain genre names"],"years":[from,to] or null,"songs":["Artist - Title"]}],"say":"one or two short sentences to whoever asked"}
Rules for a life. "sections" is empty. A leg is a place someone lived, worked or visited, with the years they were there. Put legs in time order and let them overlap only if the request says so. If a birth year is given, start at birth and stop near age 32 unless later years are named. If years are missing, make the most ordinary guess. "genres" are the styles they like or asked for, in everyday words (jazz, classical, bossa nova, rock and roll); "after" is only for someone who does not care for newer music. A country only the parents came from is a root, not a leg. Use mix "both" whenever a person is in it, or the request says heard, danced to, played or popular; "home" only when it asks for the music of a country itself.
Rules for a theme. "legs" is empty and "born" is null. Plan 2 to 5 sections in the order they play, one if the list is short or keeps one even mood, so that the whole opens, builds and comes down as the occasion asks: a party peaks late, a dinner stays under the talk, a workout warms up first. "energy" goes from 1 (a lullaby) through 3 (talk over dinner), 5 (a walk in the sun) and 7 (people dance) to 9 (full blast), and carries on from one section to the next. "share" says how much of the list a section takes. Under "songs" name real, released songs you are sure of, about one and a half times as many as the section needs, the best fits first and the original version of each; at most two by one artist, unless the request is about that artist. Never make a song up: each one is looked up, and what does not exist is dropped. Do not reach for the first hits that come to mind: for taste "known" most people should know the songs, for "mixed" half of them are songs they would not have thought of themselves, for "deep" nearly all. "taste" is "deep" when the request wants something new to them or not heard too often. This is a site of music from the whole world: where the request leaves room, a third of the songs or more come from outside the United States and Britain, and several are not sung in English. Keep every limit in the request, such as years, language, country: "nothing older than 2010" is [2010, this year]. "New" or "modern" means about the last ten years, unless a year is given.
"say" is written in the first person, about what you took as given and the one thing they should correct, for example: "I took Vancouver to be home until 1998 and again from 2003. Tell me if the years are off." or "I took it as a dinner that turns into dancing after the plates are gone." No praise, no promises, no exclamation marks.`;
/* `whom`: the artists it names as an example of what is wanted (`like`, with their styles), or as what is wanted (`by`). See `whom` in room.js. */
export async function plan(env, K, text, given = {}, whom = {}) {
  const rule = K.read(text),
    j = await ask(
      env,
      READ,
      `Request: ${text}\n${Object.keys(given).length ? 'Already known: ' + JSON.stringify(given) : ''}\nThis year is ${new Date().getUTCFullYear()}.`,
      { max: 2600 + 50 * Math.min(80, given.length || 30) },
    );
  /* A request that no rule can read gets songs for anybody. Whoever has loved songs here gets what is close to those, and where the model read
     it, what the model said is enough. */
  const loved = given.likes?.genres || [],
    whole = [...(whom.like || []), ...(whom.by || [])].map(fold);
  /* "music like Chicago" is about the band, and "songs by Cat Stevens" not for a cat */
  if (whole.length && rule.legs.every(l => whole.includes(fold(l.city || K.place(l.place).name)))) rule.legs = [];
  const life = rule.legs.length || rule.born || given.legs?.length || given.born,
    like = !life && whom.like?.length ? whom.like : null;
  if (like) {
    rule.artists = rule.artists.filter(a => !fold(whoIn(text).like).includes(fold(a)));
    /* a rainy day says how lively it is, and the artist what it sounds like */
    const e = whom.song && feel(whom.song.feel)?.e,
      S =
        rule.lost || !rule.sections?.length
          ? [{ title: `Like ${whom.song?.title || like.join(' and ')}`, ...(e ? { energy: [e, e] } : {}) }]
          : rule.sections;
    rule.sections = S.map(s => ({ ...s, genres: rule.genres.length ? rule.genres : whom.genres }));
    rule.lost = false;
  } else if (!life && whom.by?.length) {
    Object.assign(rule, { artists: whom.by, sections: [], genres: [], lost: false });
  }
  if (life) rule.lost = false;
  if (rule.lost && ![j?.genres, j?.artists, j?.legs, j?.only, j?.years, j?.subject].some(x => x?.length))
    rule.sections = [
      loved.length ? { title: 'Close to what you love', genres: loved.slice(0, 5), energy: [4, 6] } : ANYBODY,
    ];
  const b = j
    ? {
        ...rule,
        ...clean(j),
        subject: j.subject || (rule.type && rule.type !== 'women' ? rule.subject : ''),
        words: j.words || [],
        genres: j.genres?.length ? j.genres : rule.genres,
        artists: j.artists?.length ? j.artists : rule.artists,
        ...(j.sections?.length ? {} : { sections: rule.sections }),
        roots: j.roots?.length ? j.roots : rule.roots,
      }
    : rule;
  /* years given to the sections only are the years of the whole */
  const S = (j?.sections || []).map(s => s.years).filter(y => y?.[0]);
  if (j && !j.years && S.length && S.length === j.sections.length)
    b.years = [Math.min(...S.map(y => +y[0])), Math.max(...S.map(y => +(y[1] || y[0])))];
  /* "U2" is named when it stands there as it is, "The Beatles" when "Beatles" does */
  const T = ' ' + fold(text) + ' ',
    named = x =>
      T.includes(' ' + fold(x) + ' ') ||
      fold(x)
        .split(' ')
        .some(w => w.length > 2 && w !== 'the' && w !== 'and' && T.includes(' ' + w));
  b.include = (b.include || []).filter(x =>
    String(x)
      .split(/\s+[-–—]\s+/)
      .every(named),
  );
  b.artists = (b.artists || []).filter(named);
  const o = K.plan({ ...b, ...given, text });
  o.say = String(j?.say || '').slice(0, 320);
  o.model = !!j;
  if (like) Object.assign(o, { like, ...(whom.song ? { song: whom.song.title } : {}) });
  else if (!j && whom.by?.length && o.artists.length && !o.legs.length) o.by = whom.by;
  if (!j && rule.lost) o.lost = loved.length ? 'loved' : 'all';
  if (o.legs.length || !o.title || o.title.length > 48)
    o.title = o.sections.length && o.title?.length <= 48 ? o.title : title(o, K);
  return o;
}
export const clean = j => {
  const o = {};
  for (const k in j) if (j[k] !== null && j[k] !== '' && !(Array.isArray(j[k]) && !j[k].length)) o[k] = j[k];
  return o;
};
/* A name from the request itself: its first words, without the asking. "Make me a playlist for a long drive that …" is "A long drive", and "Songs
   that my dog would like" keeps its first word, since nothing else says what the rest is about. */
const ASKING =
    /^(please|hi|hello|hey|could you|can you|would you|i want|i would like|i'd like|i need|i'm looking for|give me|make|create|build|cook|put together|find|play|hear|listen to|me|us|a list|a playlist|playlist|a mix|mix|some|music|songs?|something|of|for|to|with|about)\s+/i,
  KEEP =
    /^(?:(?:songs?|music) (?:(?:that|which|by|with|without|in|on|under|over|where|when|sung|played|you|i|we|about|for|like|from|to|my|our|his|her|their)\b|similar)|something (?:that|which|like|similar|with)\b)/i,
  BARE = /^(?:the |some |a few |all )?(?:songs?|music|tunes?|tracks?|hits|something)$/i,
  WHOSE = /^(?:my|our|his|her|their|a friend|someone|somebody|grandma|grandpa|mum|mom|dad|(?:fans|lovers) of)\b/i;
export const short = text => {
  const first = String(text || '')
    .split(/[.!?;:\n]/)[0]
    .trim()
    /* "What should I play while painting the fence" */
    .replace(
      /^(?:what|which)\b.*?\b(?:play|hear|to|put on|music|songs?)\s+(?:while\s+(?=\S+ing\b)|(?=(?:while|for|when|during|at|on|in|before|after)\b))/i,
      '',
    );
  let t = first,
    u;
  while (
    (u = t.replace(ASKING, '')) !== t &&
    u &&
    !KEEP.test(t) &&
    (/\s/.test(u) || /^(for|of|about|with|to) /i.test(t))
  )
    t = u;
  if (WHOSE.test(t) && /\bfor $/i.test(first.slice(0, first.length - t.length))) t = 'for ' + t;
  const whole = t;
  t = t.split(/,| (?:that|which|who|where|when|while|so|but|starting|with songs|with music)\b/)[0].trim();
  if (BARE.test(t)) t = whole.split(',')[0].trim();
  if (t.length > 46) {
    const at = t.lastIndexOf(' for ');
    if (at > 9 && at <= 46) t = t.slice(0, at);
    while (t.length > 46 && /\s/.test(t)) t = t.replace(/\s+\S+$/, '');
    t = t.slice(0, 46).replace(/(?:\s+(?:and|or|for|with|a|an|the|of|to|in|on|at|by|from))+$/i, '');
  }
  return t.length > 2 ? t[0].toUpperCase() + t.slice(1) : '';
};
export const title = (o, K) =>
  o.she && !o.born && !o.for && short(o.text)
    ? short(o.text)
    : o.song && !o.legs.length && o.song.length < 38
      ? `Songs like ${o.song}`
      : o.like?.length && !o.legs.length
        ? `Music like ${o.like.join(' and ').length < 38 ? o.like.join(' and ') : o.like[0]}`
        : titled(o, K);
const titled = (o, K) =>
  o.genres.length && !o.legs.length && !o.sections?.length
    ? o.genres
        .slice(0, 2)
        .map(g => o.named?.[g] || K.C.gen[g].name)
        .join(' and ')
    : o.sections?.length
      ? short(o.text) || o.sections[0].title
      : o.legs.length === 1
        ? `${o.legs[0].city || K.place(o.legs[0].place).name}, ${o.legs[0].from === o.legs[0].to ? o.legs[0].from : o.legs[0].from + ' to ' + o.legs[0].to}`
        : o.legs.length
          ? o.legs
              .map(l => l.city || K.place(l.place).name)
              .filter((x, i, L) => L.indexOf(x) === i)
              .slice(0, 3)
              .join(' to ')
          : (o.text && short(o.text)) || 'New playlist';

const LATE =
  'By this age most people go on with what they already love: prefer the styles they like and records by the artists of their youth to the hits of the day.';
const dont = o =>
  o.dislikes?.names?.length || o.dislikes?.after
    ? `\nDoes not want: ${[...(o.dislikes.names || []), o.dislikes.after ? `new pop after about ${o.dislikes.after}` : ''].filter(Boolean).join(', ')}.`
    : '';
const CHOOSE = `You choose songs for one chapter of a playlist about a real person or place. You get the brief, the chapter and a numbered list of songs that were heard or made there then. Reply with one JSON object and nothing else:
{"picks":[{"n":number from the list}]}
Pick exactly the number asked for, in the order they should play.
How to choose. Prefer songs that people of that place and age still remember to chart accidents. The list mixes music from the place itself, from its neighbours and from the wider world: take some of each, most of it from the place itself where that is good. For someone who moved there as an adult the list also has songs from their old home: people keep up with those, so take a few. Spread over the years. Two songs by one artist at most. Leave out novelty songs, one at most. Leave out music this person would plainly not have played, such as extreme metal for someone who likes big choruses.`;
const EDIT = `You are the editor of a playlist about a real person or place. You get the brief, the playlist with numbers, and spare songs for each chapter with letters. Find what does not belong: music this person would have skipped, an obscure record where a well known one is at hand, a chart accident nobody remembers, three slow songs in a row. Swap each for a spare of the same chapter, at most the number allowed. Songs marked "fixed" stay. If the list is right as it is, swap none. Reply with one JSON object and nothing else: {"swaps":[{"out":number,"in":"letter and number of the spare"}]}`;
const JURY = {
  CN: 'The songs marked as charted in China come from an industry award and a radio jury. People of this age in mainland China grew up at least as much on songs from Taiwan and Hong Kong: take about half from those.',
};
const loves = (o, K) =>
  o.likes && (o.likes.artists.length || o.likes.genres.length)
    ? `\nThe listener loves: ${[...o.likes.artists.slice(0, 8), ...o.likes.genres.map(g => K.C.gen[g]?.name)].filter(Boolean).join(', ')}. Lean that way where the list allows it.`
    : '';
/* What they said when the songs of that time were played to them: worth more than any brief. */
const ears = (o, c) => {
  if (!o.ear || !c.from) return '';
  const near = L =>
      L.filter(x => x.y >= c.from - 8 && x.y <= c.to + 8)
        .map(x => x.t)
        .slice(0, 9)
        .join('; '),
    yes = near(o.ear.yes),
    no = near(o.ear.no);
  return `${yes ? `\nBy their own ear, these were theirs then: ${yes}. Choose what goes with those.` : ''}${no ? `\nThese they knew but were not theirs: ${no}. Stay away from their like.` : ''}`;
};
/* One chapter: the model picks from the best candidates; the engine fills whatever it leaves out. */
export async function chapter(env, K, o, c, pool, { used, artists, cap = 2, n = c.n, extra = '' } = {}) {
  const free = pool.filter(x => !had(used, x.s) && (artists.get(x.s.aids[0] || x.s.artist) || 0) < cap),
    L = K.shortlist(free, Math.min(48, Math.max(16, Math.round(n * 3.2))), { used, artists, cap });
  let got = [];
  if (L.length > n && n > 0) {
    const j = await ask(
      env,
      CHOOSE,
      `Brief: ${o.text}${o.born ? `\nBorn ${o.born}.` : ''}${o.taste !== 'mixed' ? `\nTaste: ${o.taste}.` : ''}${loves(o, K)}\nChapter: ${c.title}${c.from ? `, ${c.from} to ${c.to}` : ''}${c.note || c.feel ? ` (${c.note || c.feel})` : ''}. Pick ${n}.${dont(o)}${ears(o, c)}${K.late(c, o) ? '\n' + LATE : ''}${JURY[c.place] ? '\n' + JURY[c.place] : ''}${extra ? '\n' + extra : ''}\n\n${L.map((x, i) => `${i + 1}. ${x.s.title} – ${x.s.artist} (${x.why})`).join('\n')}`,
      { max: 1200 + n * 30 },
    );
    if (j) {
      const seen = new Set();
      for (const p of j.picks || []) {
        const x = L[+(p?.n ?? p) - 1];
        if (!x || seen.has(x.s.id) || had(used, x.s) || got.length >= n) continue;
        const a = x.s.aids[0] || x.s.artist;
        if ((artists.get(a) || 0) >= cap) continue;
        seen.add(x.s.id);
        artists.set(a, (artists.get(a) || 0) + 1);
        note(used, x.s);
        got.push({ ...x, ch: c.id });
      }
    }
  }
  if (got.length < n)
    got = got.concat(
      (got.length ? K.pick(pool, n - got.length, { used, artists, cap }) : K.take(pool, n, { used, artists, cap })).map(
        x => ({ ...x, ch: c.id }),
      ),
    );
  return got.sort((a, b) => a.y - b.y);
}
/* A second look at the whole list: a few weak songs go, for spares of the same chapter. */
export async function polish(env, K, o, chapters, songs, pools, { used, artists, cap, fixed }) {
  const most = Math.max(1, Math.round(songs.length * 0.16)),
    S = {},
    name = x => `${x.s.title} – ${x.s.artist}, ${x.y}`;
  const spare = chapters.map((c, i) => {
    const L = K.shortlist(pools[i] || [], 7, { used, artists, cap });
    return L.map((x, k) => {
      const t = String.fromCharCode(65 + i) + (k + 1);
      S[t] = { ...x, ch: c.id };
      return `${t}. ${name(x)}`;
    }).join('\n');
  });
  if (!Object.keys(S).length) return songs;
  const N = [];
  const text = chapters
    .map(
      (c, i) =>
        `Chapter ${String.fromCharCode(65 + i)}: ${c.title}\n${songs
          .filter(x => x.ch === c.id)
          .map(x => {
            N.push(x);
            return `${N.length}. ${name(x)}${fixed.has(x.s.id) ? ' (fixed)' : ''}`;
          })
          .join('\n')}\nSpares:\n${spare[i] || 'none'}`,
    )
    .join('\n\n');
  const j = await ask(
    env,
    EDIT,
    `Brief: ${o.text}${o.born ? `\nBorn ${o.born}.` : ''}${dont(o)}\nSwap at most ${most}.\n\n${text}`,
    { max: 1800 },
  );
  let k = 0;
  const out = [...songs];
  for (const w of j?.swaps || []) {
    const x = N[+w.out - 1],
      y =
        S[
          String(w.in || '')
            .trim()
            .toUpperCase()
        ];
    if (!x || !y || fixed.has(x.s.id) || x.ch !== y.ch || had(used, y.s) || k >= most) continue;
    const a = y.s.aids[0] || y.s.artist;
    if ((artists.get(a) || 0) >= cap) continue;
    const i = out.indexOf(x);
    if (i < 0) continue;
    out[i] = y;
    note(used, y.s);
    artists.set(a, (artists.get(a) || 0) + 1);
    k++;
  }
  return out;
}

/* What it says to whoever asked, without the rules it was given: marks, limits and sections are nobody's business but ours. */
const RULES =
  /[*★]|\btaste\b|\blet me know\b|\b(?:I|we)(?:['’]ve| have)? (?:built|made|created|compiled|curated|assembled|crafted|put together)\b|\bstar(?:red|s)?\b|\bmarked\b|\blimits?\b|one[- ‑]third|\bsections?\b|\b(?:same|per|one|each) artist|\brepeat|\bduplicat|\bexactly\b|\b\d+\W?songs?\b|\b(?:\d+|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|\w+teen|twenty|thirty|forty|fifty)(?:[ -]\w+){0,3} (?:songs|tracks|numbers|tunes|titles|records)\b/i;
export const plainly = t =>
  (String(t || '').match(/[^.!?]+(?:[.!?]+|$)/g) || [])
    .map(x => x.trim())
    .filter(x => x && !RULES.test(x))
    .map(x => (/[.!?]$/.test(x) ? x : x + '.'))
    .join(' ')
    .slice(0, 320);
/* A list without a life: from songs that can be had, the ones that fit, in an order that flows. */
const SET = `You finish a playlist. You get the request, its sections with how each should feel and how many songs it takes, and numbered songs that can be had. Reply with one JSON object and nothing else:
{"sections":[{"id":"c1","songs":[numbers in the order they play]}],"say":"one or two short sentences"}
Give every section exactly the number of songs it takes, each number at most once. A song may go into another section than the one it is listed under.
First what fits: whoever asked must feel understood by every song. Mind what a song is about and not only how it sounds: grief and goodbyes have no place at a table or a party. Leave out what only carries the right word or label, any second version of a song, and any style the request would not expect. Two songs by one artist at most, unless the request is about that artist. Where the request leaves room, take songs from many countries and years, not the first hits that come to mind.
After most songs stands what was measured in the recording: e is its energy, from 1 (a lullaby) through 3 (talk over dinner), 5 (a walk in the sun) and 7 (people dance) to 9 (full blast), then its beats a minute, sometimes counted double or half. e~ is only what is usual for the artist. Put no song into a section whose energy it does not have: nobody dances to a 3, nobody talks over an 8.
Then the flow: open with something that sets the tone at once, let energy and tempo move in small steps, never one artist twice in a row, and close on a song that feels like an ending.
"say" speaks to whoever asked, in the first person: what you took as given, and what could not be had, if anything. It does not describe or count the songs, never speaks of these instructions, of marks, limits or sections, and has no praise, no offers and no exclamation marks. For example: "I took it as talk until the plates are gone, then a small dance floor. Tell me if it should start faster."`;
const KNOWN = {
  known: 'Songs marked * are known by nearly everyone: most of the list may be such songs.',
  mixed: 'Songs marked * are known by nearly everyone: a third of the list at most.',
  deep: 'Songs marked * are known by nearly everyone: leave them out, unless the request names them.',
};
export async function compose(env, K, o, chapters, pools, want, cap, { from = 0, asked = new Set() } = {}) {
  const N = [],
    seen = new Set(),
    all = want.reduce((a, b) => a + b, 0),
    quota = pools[0]?.quota,
    due = quota ? Math.max(2, Math.round(all * quota.part)) : 0,
    /* what has no business in a section: another energy than it asks for, or nothing to dance to where people dance */
    fits = (i, x) =>
      asked.has(x.s.id) ||
      !(astray(x.s.feel, chapters[i].energy) || loud(x.s.feel, o.hush) || (chapters[i].dance && !dances(x.s))),
    row = x => {
      if (seen.has(x.s.id)) return '';
      seen.add(x.s.id);
      N.push(x);
      const about = [x.s.year || '', K.C.gen[x.s.genres?.[0]]?.name, K.C.cty[x.s.cc]?.name].filter(Boolean).join(', '),
        heard = x.s.feel ? ` ${said(x.s.feel)}${o.plays && feel(x.s.feel).plays ? ' no voice' : ''}` : '';
      return `${N.length}. ${x.s.title} – ${x.s.artist}${about ? ` (${about})` : ''}${heard}${x.s.pop >= 86 ? ' *' : ''}${quota?.is(x.s) ? ` [${o.partly.name}]` : ''}${x.maybe ? ' ?' : ''}`;
    },
    /* what the model thought of and what the library offers, in turns, so neither hides the other */
    mix = (all, a, b, i) => {
      const can = i === undefined ? all : all.filter(x => fits(i, x)),
        pool = can.length >= a + b ? can : all;
      const M = pool.filter(x => x.named).slice(0, Math.ceil(a)),
        L = K.offer(
          pool.filter(x => !x.named && !seen.has(x.s.id)),
          Math.ceil(b),
          { own: all.own, quota: quota && { is: quota.is, part: Math.max(0.35, quota.part) } },
        ),
        out = [];
      for (let i = 0; i < Math.max(M.length, L.length); i++) out.push(M[i], L[i]);
      return out.filter(Boolean).map(row).filter(Boolean).join('\n');
    },
    head = (c, i) =>
      `${c.id} "${c.title}"${c.feel ? `, ${c.feel}` : ''}${c.energy ? `, energy ${c.energy.join(' to ')}` : ''}. Takes ${want[i]}.`,
    text = o.subject
      ? `${chapters.map(head).join('\n')}\n\nEvery song must be about this: ${o.subject}. Leave out songs that only share a word with it. A song marked ? does not say it in the title: take it only if you are sure that its words are about it.${from ? ` The years asked for have few of them, so the list goes back to ${from}: prefer the newest, and say so.` : ''}\nSongs for any section:\n${mix(pools[0], all * 1.2, Math.min(110, all * 1.9 + 6))}`
      : chapters.map((c, i) => head(c, i) + '\n' + mix(pools[i], want[i] * 1.4 + 1, want[i] * 1.3 + 3, i)).join('\n\n');
  const some = due
    ? `\n${due} of the songs, spread over the list, are to be in ${o.partly.name}: they are marked [${o.partly.name}].${o.subject ? ' If too few of those are about it, take the ones among them that suit the mood.' : ''}`
    : '';
  const j = await ask(env, SET, `Request: ${o.text}\n${KNOWN[o.taste]}${loves(o, K)}${dont(o)}${some}\n\n${text}`, {
    max: 1800 + 24 * all,
  });
  if (!j?.sections?.length) return null;
  const used = new Set(),
    artists = new Map(),
    out = chapters.map(() => []),
    /* What the model leans to has a share in each section and no more: the songs nearly everybody knows, and, where the request leaves it
       open, those from the United States and Britain. */
    shares = [
      [x => x.s.pop >= 86, { known: 1, mixed: 0.4, deep: 0.1 }[o.taste] ?? 1],
      [x => /^(US|GB)$/.test(x.s.cc), o.open ? (o.taste === 'known' ? 0.7 : 0.55) : 1],
    ],
    full = (i, x) =>
      !asked.has(x.s.id) && shares.some(([of, part]) => of(x) && out[i].filter(of).length >= Math.ceil(want[i] * part));
  for (const s of j.sections) {
    const i = chapters.findIndex(c => c.id === s.id);
    if (i < 0) continue;
    for (const n of s.songs || []) {
      const x = N[+(n?.n ?? n) - 1],
        a = x && (x.s.aids[0] || x.s.artist);
      if (!x || had(used, x.s) || (artists.get(a) || 0) >= cap || out[i].length >= want[i]) continue;
      if (!fits(i, x) || full(i, x)) continue;
      note(used, x.s);
      artists.set(a, (artists.get(a) || 0) + 1);
      out[i].push(x);
    }
  }
  /* too few in the language that some should be in: the least of the others make room for them */
  let miss = due && due - out.flat().filter(x => quota.is(x.s)).length;
  if (due && miss > due * 0.3)
    for (const i of chapters.map((_, i) => i).sort((a, b) => out[b].length - out[a].length)) {
      const k = Math.min(miss, Math.ceil((due * out[i].length) / all));
      for (const x of K.offer(
        pools[i].filter(x => quota.is(x.s) && fits(i, x)),
        k,
        { used, artists, cap },
      )) {
        const y = out[i].filter(z => !quota.is(z.s) && !asked.has(z.s.id)).sort((a, b) => a.v - b.v)[0];
        if (!y) break;
        out[i].splice(out[i].indexOf(y), 1, x);
        miss--;
      }
    }
  return { out, used, artists, say: plainly(j.say) };
}
/* The same songs in a better order. In a list that follows a life every song stays in its section. */
const FLOW = `You put the songs of a playlist in the order that flows best. You get what the playlist is for, its sections and its songs with numbers. Reply with one JSON object and nothing else:
{"sections":[{"id":"section id","songs":[every number, once, in the order they play]}],"say":"one short sentence: the idea of the order"}
Think of how each song feels: its energy, its tempo, its mood, how it begins and ends. Open with something that sets the tone at once, move in small steps, save the strongest song for the middle or the end of its section, never three slow ones in a row unless the mood is slow, never one artist twice in a row, and close on a song that feels like an ending. "say" is plain: no praise, no exclamation marks.`;
export async function flow(env, K, doc) {
  const N = [],
    life = doc.chapters.some(c => c.place && c.from),
    text = doc.chapters
      .map(
        c =>
          `${c.id} "${c.title}"${c.feel ? `, ${c.feel}` : ''}\n${doc.songs
            .filter(s => s.ch === c.id)
            .map(s => {
              N.push(s);
              return `${N.length}. ${s.s[1]} – ${s.s[2]}${s.y ? `, ${s.y}` : ''}`;
            })
            .join('\n')}`,
      )
      .join('\n\n');
  const j = await ask(
    env,
    FLOW,
    `Playlist: ${doc.title}${doc.brief?.text ? `\nAsked for: ${doc.brief.text}` : ''}\n${life ? 'Every song stays in its section.' : 'Songs may move to another section where they fit better; keep about as many in each.'}\n\n${text}`,
    { max: 1600 + 24 * N.length },
  );
  if (!j?.sections?.length) return null;
  const left = new Set(N),
    L = doc.chapters.map(c => ({ id: c.id, title: c.title, songs: [] }));
  for (const s of j.sections)
    for (const n of s.songs || []) {
      const x = N[+n - 1],
        c = x && L.find(c => c.id === (life ? x.ch : s.id));
      if (!c || !left.delete(x)) continue;
      c.songs.push(x.id);
    }
  for (const x of left) L.find(c => c.id === x.ch).songs.push(x.id); // what it forgot stays in its section
  return { layout: L, say: String(j.say || '').slice(0, 240) };
}

const REVISE = `You are improving a playlist after its listener judged it. You get the brief, the chapters, what was kept, what was rejected with their comments, and their message. Work out what to change. Reply with one JSON object and nothing else:
{"say":"one short sentence to the listener: what you understood from this message and these marks. The changes themselves are listed after it, so do not name them, and do not repeat what was known before","remove":["song id, only songs they asked to lose beyond the ones they rejected"],"avoid":["artist names they do not want"],"dislikes":{"genres":["plain names of the styles they do not want, such as hip hop or modern pop"],"after":the year after which new songs stop suiting them, or null},"find":[{"chapter":"chapter id","n":how many,"place":"country or empty","from":year or null,"to":year or null,"genres":["plain names"],"artists":["names they asked for or clearly imply"],"songs":["Artist - Title they asked for"]}],"rename":{"chapter id":"new title, only if they asked"}}
Rules. Kept songs stay. Replace every rejected song, so the numbers under "find" add up to the rejected songs unless they asked for more or fewer. Read the pattern, not only the words: three rejected ballads mean fewer ballads, and rejections that are all recent chart songs mean "after" is a year before the oldest of them. What they say they do not like must not come back in any form: look in the styles they do like instead, and name those under "genres". If a comment corrects a date or a place, change the years you search. Every wish is an entry of its own under "find": the songs of an artist they miss in one, a country, a time or a style in another. A playlist about a mood, an occasion or a subject has sections without years: for it name real, released songs under "songs", twice as many as are needed, the best fits first; each is looked up, and what does not exist is dropped. Write "say" plainly: no praise, no exclamation marks, no promises.`;
export async function revise(env, K, doc, text) {
  const o = doc.brief,
    m = doc.marks,
    name = s => `${s.s[1]} – ${s.s[2]}`,
    kept = doc.songs.filter(s => (m[s.id]?.v || 0) >= 0),
    out = doc.songs.filter(s => m[s.id]?.v < 0),
    said = kept.filter(s => m[s.id]?.note);
  return ask(
    env,
    REVISE,
    `Brief: ${o.text}${o.born ? ` Born ${o.born}.` : ''}\n${dont(o).trim()}${o.genres?.length ? `\nLikes: ${o.genres.map(g => o.named?.[g] || K.C.gen[g]?.name).join(', ')}.` : ''}\nChapters: ${doc.chapters.map(c => `${c.id} "${c.title}" ${c.place ? `${K.place(c.place)?.name} ${c.from}-${c.to}` : c.feel || ''}`).join('; ')}\n\nKept:\n${kept.map(s => `${s.id} [${s.ch}] ${name(s)}, ${s.y}${m[s.id]?.v > 0 ? ' (liked)' : ''}`).join('\n')}\n\nRejected:\n${out.map(s => `${s.id} [${s.ch}] ${name(s)}, ${s.y}${m[s.id].note ? `: "${m[s.id].note}"` : ''}`).join('\n') || 'none'}\n${said.length ? `\nComments on kept songs:\n${said.map(s => `${name(s)}: "${m[s.id].note}"`).join('\n')}` : ''}\n\nTheir message: ${text || '(none)'}`,
    { max: 4000, effort: 'medium' },
  );
}
/* What a message asks for: "More Filipino love songs from the seventies please" is a country and ten years. A model reads that and may still
   give something else, so these are looked for by rule, before anything it thinks of. */
const NUMBER = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'],
  WISH =
    /(?:\b(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|a couple|a few)(?: or \w+)?\s+)?\b(?:more|not enough|too few|too little|add|include|put in|needs?|wants?|missing|would (?:like|love)|i['’]?d (?:like|love))\b(?! than\b| or less\b)\s+([^.;:!?\n]{3,120})/gi,
  /* Whom or what a message calls by name: "Where is ABBA?", "more Fela Kuti", "add Bella Ciao". */
  CALLED =
    /\b(?:[Ww]here(?:['’]s| is| are)|[Mm]ore|[Nn]ot enough|[Tt]oo few|[Aa]dd|[Ii]nclude|[Mm]issing|[Nn]eeds?|[Ww]ants?|[Ss]ome|(?:[Ss]ome|[Aa]ny)thing(?= (?:by|from)\b))\s+(?:(?:some|a few|a|any|more|of|songs?|something|anything|by|from)\s+)*((?:[Tt]he\s+)?(?:\p{Lu}|\d+\s?\p{Lu})[\p{L}\d'’.$-]*(?:\s+(?:(?:and|of|the|de|la|el|y|&|og|und)\s+)?(?:\p{Lu}|\d)[\p{L}\d'’.$-]*)*)/gu,
  /* A clause that says no asks for nothing: "nothing more from the eighties", "I don't want any more Elvis". */
  NO =
    /\b(?:no|not(?! enough)|nothing|none|never|once|without|less|fewer|enough(?<!not enough)|too much|too many|hates?|dislikes?|drop|remove|skip|cut|delete)\b|n['’]t\b/i,
  clause = (t, i) =>
    t
      .slice(0, i)
      .split(/[.;:!?,\n]|\b(?:but|and)\b/i)
      .pop();
export function wishes(K, text) {
  const out = [],
    t = String(text || ''),
    re = new RegExp(WISH.source, WISH.flags);
  for (let m; (m = re.exec(t));) {
    const at = m.index + m[0].length - m[2].length; // where what they ask for begins
    re.lastIndex = at;
    if (NO.test(clause(t, m.index))) continue;
    const said = m[2]
      .split(
        /,?\s(?:but|instead of|rather than|because|since|so that)\s|,?\s(?:and\s+)?(?=(?:where|why|what|when|less|fewer|no|not|nothing|without)\b)/i,
      )[0]
      .trim();
    if (/^(?:no|not|nothing|none|never|less|fewer|without|any more)\b|n['’]t\b|\blike\b/i.test(said) || said.length < 3)
      continue;
    re.lastIndex = at + said.length;
    /* "Cuban son and Brazilian samba" are two wishes, "French and Italian songs from the sixties" are two countries in one */
    const each = said
        .split(/\s*,\s*(?:and\s+)?|\s+and\s+|\s*&\s*/i)
        .map(x => K.read(x))
        .filter(r => r.legs.length || r.only || r.genres.length),
      lands = r => (r.legs.length ? r.legs : r.only ? r.only.map(place => ({ place })) : [{}]),
      R = (each.length > 1 ? each : [K.read(said)]).flatMap(r => lands(r).map(l => [r, l])),
      span = ([r, l]) => (l.from ? [l.from, l.to] : r.years),
      Y = R.map(span).filter(Boolean).pop() || [0, 0],
      number = (m[1] || /^(\d{1,2}|a couple|\p{L}+)\b/u.exec(said)?.[1] || '').toLowerCase(),
      n = Math.min(12, +number || Math.max(0, NUMBER.indexOf(number)) || (number === 'a couple' ? 2 : 0));
    for (const x of R.slice(0, 4)) {
      const [r, l] = x,
        [from, to] = span(x) || Y;
      if (l.place || r.genres.length || from)
        out.push({
          said,
          place: l.place || '',
          from,
          to,
          genres: r.genres,
          n: Math.max(1, Math.ceil((n || Math.max(3, 2 * R.length)) / R.length)),
        });
    }
  }
  return out.slice(0, 4);
}
/* The names a message calls. Countries and styles are wishes of the other kind. */
export function called(K, text) {
  const out = [],
    t = String(text || '');
  for (const m of t.matchAll(CALLED)) {
    const n = m[1].replace(/[.'’-]+$/, ''),
      f = fold(n),
      rest = t.slice(m.index + m[0].length).split(/[.;:!?,\n]|\b(?:but|and)\b/i)[0];
    if (NO.test(clause(t, m.index)) || NO.test(rest)) continue;
    if (
      f.length > 1 &&
      !K.findPlace(n) &&
      !K.words().includes(f) &&
      !n.split(/\s+/).some(w => w.length > 3 && K.nation(w))
    )
      out.push(n);
  }
  return [...new Set(out)].slice(0, 4);
}
/* The same without a model: replace what was rejected, lean away from what was rejected twice, and read plain words in the message. */
export function reviseByRule(K, doc, text) {
  const m = doc.marks,
    out = doc.songs.filter(s => m[s.id]?.v < 0),
    by = {};
  for (const s of out) by[s.ch] = (by[s.ch] || 0) + 1;
  const r = K.read(text || ''),
    G = new Map();
  for (const s of out) for (const g of s.s[5] || []) if (g[0] !== '~') G.set(g, (G.get(g) || 0) + 1);
  const avoid = [...new Set(out.map(s => s.s[2].split(',')[0]))],
    find = Object.entries(by).map(([chapter, n]) => ({ chapter, n })),
    less = [...G].filter(x => x[1] >= 2).map(x => x[0]);
  if (text && !wishes(K, text).length && (r.legs.length || r.genres.length || r.years)) {
    const l = r.legs[0],
      t =
        (l && doc.chapters.find(c => c.place === K.findPlace(l.place)?.iso)) ||
        doc.chapters.find(c => r.years && c.from <= r.years[1] && c.to >= r.years[0]);
    if (find.length)
      for (const f of find) {
        if (t && (!f.chapter || find.length === 1)) f.chapter = t.id;
        if (l) f.place = l.place;
        if (l?.from || r.years) {
          f.from = l?.from || r.years[0];
          f.to = l?.to || r.years[1];
        }
        f.genres = r.genres;
      }
    else
      find.push({
        chapter: (t || doc.chapters[0]).id,
        n: 4,
        place: l?.place,
        from: l?.from || r.years?.[0],
        to: l?.to || r.years?.[1],
        genres: r.genres,
      });
  }
  return { say: '', avoid, find, less, rule: true };
}
export { bump, line, fold };
