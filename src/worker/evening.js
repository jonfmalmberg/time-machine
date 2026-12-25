/* What the DJ of a listening room understands: first the evening, from what the host says of it, then every wish somebody types. Rules come
   first, because they cost nothing and answer at once. The model reads the evening, and the lines that rules cannot read. The room itself is
   in party.js, the DJ's judgement in shared/dj.js. */
import { MODELS, ask, clean, plainly } from './agent.js';
import { line as row, makerOf, tongueOf, XMAS } from '../shared/cook.js';
import { EVENING } from '../shared/dj.js';
import { feel } from '../shared/flow.js';
import { fold, forms, song } from '../shared/model.js';

/* ---- the evening ---- */
const HOST = `You are the DJ of a private evening. The host tells you about it: who is there, where, what happens when. Plan the music. Reply with one JSON object and nothing else:
{"title":"2 to 5 words, as the host would call the evening","sections":[{"title":"1 to 3 plain words for this part (Dinner, Everybody dances, Last songs)","feel":"how it should feel, up to 8 words","energy":[at its beginning, at its end],"share":1 to 5,"genres":["plain genre names"],"songs":["Artist - Title"]}],"flavour":"a subject that some of the songs should be about, only if the day has one (Christmas), else empty","words":["words that titles about it have, in the languages it is sung in"],"from":["countries, in English, that the people or the evening have to do with: where a family comes from, where it takes place"],"only":["countries, only when all music must come from there"],"dislikes":{"genres":["plain names of styles nobody wants, only if said"],"after":year or null},"taste":"known, mixed or deep","say":"one or two short sentences to the people in the room"}
Plan two to five parts in the order they happen, one only if the whole evening is the same. "energy" goes from 1 (a lullaby) through 3 (talk over dinner), 5 (a walk in the sun) and 7 (people dance) to 9 (full blast), and carries on from one part to the next. "share" says how much of the evening a part takes.
The people count more than your taste. With grandparents and children in the room choose what all of them know and nothing with crude words. If people come from somewhere, some music from there belongs into every part, in its own language too. Under "songs" name eight real, released songs for each part that you are sure of, in the original version, two by one artist at most.
"say" speaks to everybody in the room, in plain words: how you read the evening, and that they can ask for songs. No praise, no exclamation marks, no lists of songs.`;
/* By rule. What happens in an evening, in the words people use for it, how lively it is and how much of the evening it takes. */
const MOMENTS = [
    [
      /\b(?:arriv\w+|guests? (?:come|arrive)|welcom\w+|cocktails?|ap[eé]ro|aperitif|drinks first)\b/i,
      'Arriving',
      [3.4, 4.6],
      1,
    ],
    [
      /\b(?:dinner|supper|meal|feast|eat(?:ing)?|lunch|brunch|turkey|julbord|fondue|raclette|potluck)\b/i,
      'Dinner',
      [3, 4],
      3,
    ],
    [
      /\b(?:barbecue|bbq|picnic|garden party|pool(?: party)?|beach|patio|on the deck|campfire)\b/i,
      'Outside',
      [4.4, 6],
      3,
    ],
    [/\b(?:presents?|gifts?|unwrap\w*|julklappar)\b/i, 'Presents', [4, 5.2], 2],
    [/\b(?:dessert|coffee|cake|fika|by the fire(?:place)?)\b/i, 'Coffee', [3.4, 3.8], 1],
    [/\b(?:games?|cards|sing(?:ing)?[ -]?along|karaoke)\b/i, 'Games', [5, 6], 2],
    [/\b(?:danc(?:e|es|ing)|party)\b/i, 'Dancing', [6, 7.6], 3],
    [/\b(?:midnight|countdown|new year(?!'?s eve))\b/i, 'Midnight', [6.6, 7.6], 1],
    [/\b(?:last songs?|wind(?:ing)? down|goodbyes?|calm(?:er)? at the end)\b/i, 'Last songs', [4.6, 3], 1],
  ],
  DAY =
    /\b(?:christmas|x-?mas) (?:eve|day|dinner|party|lunch|brunch|morning|night|with|at)\b|\b(?:julafton|juldagen|nochebuena|heiligabend|heilig abend|r[eé]veillon|wigilia|boxing day|holiday (?:party|dinner))\b/i,
  FAMILY =
    /\b(?:famil\w+|parents|m[ou]m\w*|dad\w*|grand\w+|kids?|child(?:ren)?|nieces?|nephews?|toddlers?|baby|office|colleagues|co-?workers|church|from \d+ to \d\d+)\b/i,
  SOUND = '(?:songs?|music|hits|classics|tunes|tracks|oldies|playlist)',
  NIGHT = '(?:night|evening|dinner|party|lunch|brunch|fiesta|feast|barbecue|bbq|wedding|theme)';
/* The countries an evening has to do with: where the people come from, where it takes place. `music` where it was songs from there that were
   asked for, `night` where the whole evening is held in its name ("an Italian dinner"). */
export function homes(K, text) {
  K.read(''); // makes its list of places
  const f = ' ' + fold(text) + ' ',
    W = String(text || '').match(/[\p{L}\p{M}]+(?:['’-][\p{L}\p{M}]+)*/gu) || [],
    tall = new Set(W.filter(w => /^\p{Lu}/u.test(w)).map(w => fold(w))),
    taken = [],
    out = new Map(),
    add = (iso, w, folk) => {
      const o = out.get(iso) || { iso, music: false, night: false };
      if (folk) {
        o.music ||= new RegExp(` ${w} (?:\\w+ ){0,2}${SOUND} `).test(f);
        o.night ||= new RegExp(` ${w} (?:\\w+ )?${NIGHT} `).test(f);
      } else o.music ||= new RegExp(` ${SOUND} (?:\\w+ )?(?:from|of) (?:the )?${w} `).test(f);
      out.set(iso, o);
    };
  for (const [n, iso, town] of K.PL) {
    const at = f.indexOf(' ' + n + ' ');
    if (at < 0 || taken.some(q => at < q[1] && at + n.length > q[0])) continue;
    if (town && !tall.has(n.split(' ')[0])) continue; // "a nice evening" is not in Nice
    if (/ (?:no|not|nothing|without)(?: \w+){0,2} $/.test(f.slice(0, at + 1))) continue;
    taken.push([at, at + n.length]);
    add(iso, n);
  }
  W.forEach((w, i) => {
    const p = w.length > 3 && K.nation(w);
    if (!p || /^(?:no|not|without)$/i.test(W[i - 1])) return;
    if (W[i + 1] && K.words().includes(fold(`${w} ${W[i + 1]}`))) return; // "French house" is a style
    if (/^(?:polish|spanish|english)$/.test(w) && /^(?:the|speaking|teacher)$/i.test(W[i + 1])) return;
    add(p.iso, fold(w), true);
  });
  return [...out.values()];
}
/* The moments it names, or an ordinary evening that begins quietly and ends so. */
/* Styles for a part of which only the energy is known. */
const STYLES = e =>
    e < 5
      ? ['soul', 'vocal jazz', 'folk rock', 'soft rock']
      : e < 6
        ? ['soul', 'classic rock', 'pop', 'disco']
        : ['disco', 'funk', 'dance-pop', 'europop', 'rock and roll', 'soul'],
  middle = e => (e[0] + e[1]) / 2;
/* The parts as somebody's own agent has planned them. */
const byParts = P => ({
  sections: P.map(p => ({
    title: p.title,
    energy: p.energy,
    share: p.share,
    genres: p.genres?.length ? p.genres : STYLES(middle(p.energy)),
  })),
});
function byRule(K, text) {
  const b = K.read(text),
    L0 = MOMENTS.map(m => [text.search(m[0]), m])
      .filter(m => m[0] >= 0)
      .sort((a, b) => a[0] - b[0])
      .slice(0, 5),
    /* "drinks, dinner and a dance", but "jazz for a dinner" says what it should sound like, and "a quiet evening" how it should be */
    own = (b.sections || []).filter(s => (s.genres?.length || s.energy) && s.title !== 'Christmas'),
    even = ['Quiet', 'Slow morning', 'Late', 'Heartbreak'],
    G = e => (b.genres.length ? b.genres : STYLES(e)),
    mid = middle,
    asked = homes(K, text)
      .filter(h => h.music)
      .map(h => h.iso);
  let L =
    L0.length && !b.genres.length && !own.some(s => even.includes(s.title))
      ? L0.map(([, [, title, energy, share]]) => ({ title, energy, share, genres: G(mid(energy)) }))
      : own.map(s => ({ ...s, genres: s.genres?.length ? s.genres : G(mid(s.energy)) }));
  if (!L.length) L = EVENING.map(s => ({ ...s, genres: G(mid(s.energy)) }));
  else if (L.length === 1 && !even.includes(L[0].title)) {
    const [a, z] = L[0].energy;
    L = [
      { ...L[0], title: 'To begin with', energy: [Math.max(2.5, a - 1.8), a], share: 1 },
      { ...L[0], share: 4 },
      { ...L[0], title: 'Last songs', energy: [Math.max(3, a), Math.max(2.5, a - 1.6)], share: 1 },
    ];
  }
  if (asked.length && !b.genres.length) L = L.map(s => ({ ...s, genres: [] }));
  return {
    ...b,
    legs: [],
    only: asked,
    sections: L,
    flavour: XMAS.test(text) || DAY.test(text) ? 'Christmas' : '',
    genres: [],
  };
}
/* From a playlist it begins with: when that is over, more of the same follows. */
function byList(base) {
  const n = new Map(),
    E = base.map(s => feel(s.feel)?.e).filter(Boolean),
    e = E.length ? E.reduce((a, x) => a + x, 0) / E.length : 5;
  for (const s of base) for (const g of (s.genres || []).slice(0, 1)) n.set(g, (n.get(g) || 0) + 1);
  const genres = [...n].sort((a, b) => b[1] - a[1]).map(x => x[0]);
  return {
    sections: [{ title: 'Songs', genres: genres.slice(0, 5), energy: [Math.max(1, e - 0.5), Math.min(9, e + 0.5)] }],
  };
}
const small = t => t.replace(/^./, c => c.toLowerCase()),
  hours = m => (m < 75 ? 'about an hour' : `about ${Math.round(m / 60)} hours`);
/* The evening in one sentence. One that names a single moment begins quietly and ends so. */
const how = (T, h) => {
  const s =
    T[0] === 'Arriving' && T[1] === 'In full swing'
      ? 'It begins quietly, gets livelier and ends calmly'
      : T[0] === 'To begin with'
        ? `Quiet at first, then ${small(T[1])}, and calm at the end`
        : T.length > 1
          ? `First ${T.map(small).join(', then ')}`
          : T[0];
  return `${s}: ${h}`;
};
export async function evening(env, K, text, minutes, base = [], parts = null) {
  const rule = parts?.length ? byParts(parts) : base.length && !text ? byList(base) : byRule(K, text || ''),
    j =
      text &&
      (await ask(
        env,
        HOST,
        `The host says: ${text}\nIt lasts about ${Math.round(minutes / 30) / 2} hours. This year is ${new Date().getUTCFullYear()}.`,
        { max: 3000 },
      )),
    good = j?.sections?.length ? clean(j) : null,
    b = { ...rule, ...good },
    o = K.plan({ ...b, kind: 'theme', subject: '', born: 0, text, length: Math.round(minutes / 3.75) }),
    flavour = String(b.flavour || '').slice(0, 40);
  /* "Christmas Eve at my mother's" is an evening with some Christmas songs in it, not one of nothing else */
  o.words = (b.words || [])
    .map(w => fold(w))
    .filter(w => w.length > 2)
    .slice(0, 10);
  o.xmas = false;
  o.subject = '';
  const all = /\b(?:christmas|xmas|holiday) (?:songs?|music|carols)\b/i.test(text || ''),
    at = homes(K, text || ''),
    from = [
      ...new Set([
        ...at.map(h => h.iso),
        ...(Array.isArray(good?.from) ? good.from : [])
          .map(n => (K.findPlace(n) || K.nation(String(n)))?.iso)
          .filter(Boolean),
      ]),
    ]
      .filter(c => !(o.only || []).includes(c))
      .slice(0, 4),
    calm = o.sections.map(s => !s.energy || s.energy[0] + s.energy[1] < 10.4),
    day = DAY.test(text || ''),
    n = from.length,
    spices = [];
  /* Christmas is half of a Christmas dinner and a quarter of the dancing after it, and a third of that comes from where the people come from */
  if (flavour) {
    const every = calm.map(c => (all ? 1 : day ? (c ? 2 : 4) : 3));
    spices.push({ k: flavour, about: flavour, every: every.map(e => (n ? e * 1.5 : e)) });
    for (const c of from)
      spices.push({ k: `${flavour} ${c}`, about: flavour, land: c, every: every.map(e => e * 3 * n) });
  }
  if (!all)
    for (const c of from) spices.push({ k: c, land: c, every: calm.map(() => n * (at.some(h => h.night) ? 2 : 4)) });
  /* children and grandparents are there: nothing that needs the words turned down */
  if (FAMILY.test(text || '') && !/\b(?:hip[ -]?hop|rap|trap|drill|r ?(?:&|n|and) ?b)\b/i.test(text))
    K.refuse(o, '', { genres: ['hip hop', 'trap', 'drill', 'alternative R&B'] });
  return {
    o,
    spices,
    title: good ? String(good.title || '').slice(0, 60) : '',
    say: good
      ? plainly(good.say)
      : base.length && !text
        ? 'The playlist plays from the beginning. What you ask for comes in between.'
        : [
            how(
              o.sections.map(s => s.title),
              hours(minutes),
            ),
            from.length && `Some songs from ${from.map(c => K.C.cty[c].name).join(' and ')} come in between`,
            'Ask for what you want to hear',
          ]
            .filter(Boolean)
            .join('. ') + '.',
  };
}

/* ---- a wish ---- */
/* One line from somebody in the room that the rules could not read. */
const EARS = `You are the DJ of a private evening. Somebody in the room typed a line. Say what they want to hear. Reply with one JSON object and nothing else:
{"chat":true if it is only talk and asks for no music,"songs":["Artist - Title: real songs that would answer it, up to 6, the best first"],"artists":["only if they name one"],"genres":["plain genre names, if they mean a style"],"energy":[from,to] on a scale from 1 (a lullaby) to 9 (full blast), only if they say how lively,"place":"country the music should come from, else empty","years":[from,to] or null,"less":true only if they want less of the genres,"lift":1 if they want it livelier in general, -1 if calmer, else 0}`;
const hear = (env, d, text) =>
  ask(
    env,
    EARS,
    `The evening: ${d.about || d.title}\nOn now: ${d.now ? `${d.now.s[1]} by ${d.now.s[2]}` : 'nothing yet'}\nThe line: ${text}`,
    { max: 900, tries: [MODELS[1], MODELS[0]] },
  );
/* The answer is {kind, …}:
     song, artist, style   L: records that would do, the best first
     lift                  way: 1 livelier, -1 calmer
     less                  genres, artists or the flavour of the evening: what they have heard enough of
     none                  note: why not
     chat                  nothing was asked for */
export const PLAYS = 12; // YouTube or the Internet Archive: only there a page may steer a whole song
const S = (v, n) => String(v ?? '').slice(0, n);
/* the polite words around a wish */
const PLEASE =
    /^(?:(?:hi|hey|ok|okay|yes|please|dj|can (?:we|you|i)|could (?:we|you)|let'?s|i(?:'d| would)? (?:want|like|love)(?: to hear)?|we (?:want|need)|give (?:us|me)|play|put on|hear|have|listen to|how about|what about|(?:do )?you have|got|some|something|anything|a bit|a little|a few|more|another|one|a|an|the songs?|songs?|music|tunes?|from|by|of|like|with|in|and|to)\b[\s,:!]*)+/i,
  TAIL =
    /[\s,]*(?:\b(?:please|pls|thanks|thank you|now|next|music|songs?|tunes?|again|for (?:me|us|once|grandma|grandpa))\b)?[\s.!?,]*$/i,
  UP =
    /\b(?:livelier|faster|louder|more (?:energy|lively|upbeat|beat|dancing|party)|turn it up|wake (?:us|everyone) up|pump it up|party time|let'?s dance|too (?:slow|calm|sleepy|boring))\b/i,
  DOWN =
    /\b(?:calmer|slower|quieter|softer|less (?:loud|noise|noisy|energy)|chill(?:er)?|too (?:loud|fast|noisy|wild)|turn it down|slow (?:it )?down|wind down|take a breath)\b/i,
  LESS =
    /\b(?:no more|less|enough(?: of(?: the)?)?|stop(?: with)?(?: the)?|not so much|no)\s+(?!than\b|idea\b|problem\b|worries\b|one\b)(.+)$/i,
  FOR = /\s+(?:for|with)\s+(?:my|our|your|his|her|the)\s+[\p{L}' ]{2,24}$/iu,
  TALK =
    /^(?:yes|yeah|no|nope|ok|okay|hi|hello|hey|wow|nice|cool|lol|(?:ha)+h?|it|that|this|great|good|thanks?|thank you|cheers|perfect|amazing|awesome|bravo|encore|again|thank(?:s| you)\b.{0,24}|(?:play |once )?(?:it|that) again|(?:i )?love (?:it|this|that)(?: song| one)?)[\s!.?]*$/i,
  /* a kind of song is meant, and not the title of one: "a slow song", "something happy" */
  KIND = /\b(?:something|anything|some|songs?|music|tunes?|stuff|classics|hits?)\b/i,
  /* how it should be, in one word, and how lively that is */
  HOW = [
    [/\b(?:slow|quiet|soft|gentle|calm|mellow|relax\w*|soothing|peaceful|tender|sleepy)\b/i, [1.4, 3.6]],
    [/\b(?:sad|melanchol\w*|heart ?break\w*)\b/i, [1.5, 4]],
    [/\b(?:happy|cheerful|fun|feel.?good|sunny|joyful|positive|upbeat|sing.?along)\b/i, [5.6, 7.6]],
    [/\b(?:fast|loud|wild|energetic|hard|heavy|crazy)\b/i, [7.4, 9.4]],
  ],
  /* what such a line is made of besides the names in it */
  FILL =
    /^(?:the|a|an|and|or|of|from|in|by|old|good|great|nice|some|something|anything|songs?|music|tunes?|\d{2,4}s?|early|late|mid|classics?|hits?|for|to|dance|dancing|style|era|decade|century|years?|best|famous|beautiful|please|can|we|have|play|more|us|i|like|would|want|hear|s|twenties|thirties|forties|fifties|sixties|seventies|eighties|nineties)$/;

export async function answer(room, text, { song: sid, artist: aid, genre: gid } = {}) {
  const { shelf, d } = room,
    K = shelf.kitchen,
    can = L => L.filter(s => (s.sv ?? 0) & PLAYS),
    rows = L => L.map(s => row({ s }).s),
    one = s =>
      (s.sv ?? 0) & PLAYS ? { kind: 'song', L: rows([s]) } : { kind: 'none', note: 'It cannot be played whole here' },
    some = (kind, L, note) => (L.length ? { kind, L: rows(L) } : { kind: 'none', note }),
    artist = L => some('artist', can(L).slice(0, 16), 'Nothing by them plays whole here'),
    many = async L => artist((await shelf.songs(L.slice(0, 40).map(l => l.id))).filter(Boolean).map(r => r.song)),
    kindOf = L => {
      const P = can(L),
        dated = P.filter(s => s.year);
      return some('style', (dated.length > 7 ? dated : P).slice(0, 24), 'Nothing of that plays whole here');
    };
  await shelf.core();

  /* a style, a country, some years, a mood, together or alone; without a style it is the evening's own */
  const style = async ({ genres = [], only = [], years = null }, more = {}) => {
    const o = { ...d.plan, only: only || [], open: false, sections: [1], years },
      st = K.styled(genres),
      parts = d.plan.sections,
      from = only?.length > 0;
    return kindOf(
      (
        await K.sectionPool(
          {
            genres: st?.genres || (from ? [] : [...new Set(parts.flatMap(s => s.genres))]),
            styles: st?.styles || (from ? {} : Object.assign({}, ...parts.map(s => s.styles))),
            years,
            songs: [],
            ...more,
          },
          o,
          [],
        )
      ).map(x => x.s),
    );
  };
  /* songs about something: Christmas, rain */
  const about = async (subject, words, xmas) => {
    const o = { ...d.plan, subject, words, xmas, years: null, length: 24 };
    return kindOf((await K.subjectPool(o, [], await shelf.titled(words))).pool.map(x => x.s));
  };

  /* chosen from the library while typing */
  if (sid) {
    const r = await shelf.song(S(sid, 12));
    if (r) return one(r.song);
  }
  if (aid) {
    const r = await shelf.artist(S(aid, 14));
    if (r) return artist(r.songs.sort((a, b) => b.pop - a.pop));
  }
  if (gid && K.C.gen[gid]) return style({ genres: [gid] });

  const plain =
      text
        .replace(PLEASE, '')
        .replace(TAIL, '')
        .replace(KIND.test(text) ? FOR : /$^/, '')
        .trim() || text.trim(),
    f = fold(plain),
    few = fold(text).split(' ').length < 9,
    has = (t, w) => (' ' + fold(t) + ' ').includes(' ' + w + ' ');

  if (TALK.test(text)) return { kind: 'chat' };
  if (few && UP.test(text)) return { kind: 'lift', way: 1 };
  if (few && DOWN.test(text)) return { kind: 'lift', way: -1 };
  /* less of a style, of an artist, of Christmas */
  const no = LESS.exec(text)?.[1].replace(TAIL, '');
  if (no) {
    if (XMAS.test(no)) return { kind: 'less', flavour: true };
    const who = (await shelf.byArtist(no)).slice(0, 1).map(l => l.id),
      by = who.length && (await shelf.song(who[0]))?.song,
      i = by ? by.artist.split(', ').findIndex(n => fold(n) === fold(no)) : -1;
    if (i >= 0) return { kind: 'less', artists: [by.aids[i] || by.aids[0]] };
    const fed = K.styled([no]);
    if (fed) return { kind: 'less', genres: Object.values(fed.styles).flat() };
  }

  /* "Dancing Queen by ABBA", "ABBA - Dancing Queen" */
  const pair = /^(.+?)\s+by\s+(.+)$/i.exec(plain) || /^(.+?)\s+[-–—]\s+(.+)$/.exec(plain);
  if (pair) {
    const s = await shelf.resolve(`${pair[2]} - ${pair[1]}`);
    if (s) return one(s);
  }

  /* "something in Spanish", "songs written by Carole King" */
  const by = makerOf(text),
    his = by ? await K.madeBy(by) : [],
    [tongue] = tongueOf(text) || [],
    said = tongue && tongue !== 'en' ? await K.sungIn(tongue) : [];
  if (his.length > 2 || said.length > 7) return kindOf(his.length > 2 ? his : said);
  /* What can be read in it: styles, countries, years, how it should be, what it should be about. */
  const r = K.read(text),
    kind = KIND.test(text),
    folk =
      (kind || !f.includes(' ')) && !r.legs.length && !r.only
        ? f
            .split(' ')
            .map(w => [w, K.nation(w)?.iso])
            .find(x => x[1])
        : null, // "something Swedish"
    lands = r.only || (r.legs.length ? r.legs.map(l => l.place) : folk ? [folk[1]] : null),
    years = r.years || (r.legs[0]?.from ? [r.legs[0].from, r.legs[0].to] : null),
    how = HOW.find(h => h[0].test(text))?.[1],
    mood = how || r.sections?.[0]?.energy,
    theme = r.subject || XMAS.test(text),
    rest = [...r.genres, ...r.places, ...(folk ? [folk[0]] : [])]
      .reduce((t, w) => t.replace(' ' + fold(w) + ' ', ' '), ' ' + fold(text) + ' ')
      .split(' ')
      .filter(w => w && !FILL.test(w) && !HOW.some(h => h[0].test(w))),
    wish = () =>
      XMAS.test(text)
        ? about('Christmas', ['christmas', 'navidad', 'noel', 'santa'], true)
        : r.subject
          ? about(r.subject, r.words, false)
          : style(
              { genres: r.genres.length ? r.genres : how ? [] : r.sections?.[0]?.genres || [], only: lands, years },
              mood ? { energy: mood } : {},
            );
  if (r.subject || ((r.genres.length || lands || years) && !rest.length)) return wish();

  /* What stands in the library. Of many recordings of a song the first one is meant, unless a later one is far better known. "Elvis" and
     "Mozart" are the best known of those who are called so. */
  const [A, found] = await Promise.all([
    shelf.byArtist(plain, { star: true }),
    shelf.desk.find(plain).then(L => L.map(song)),
  ]);
  if (!found.some(s => forms(s.title).includes(f)) && /^[a-z]{2,6}$/.test(f))
    found.push(...(await shelf.desk.find([...f].join(' '))).map(song)); // Y.M.C.A.
  const T = found.filter(s => forms(s.title).some(x => x === f || x.replaceAll(' ', '') === f)),
    first = Math.min(...T.map(s => s.year || 9999)),
    worth = s => s.pop + ((s.year || 9999) <= first + 1 ? 12 : 0),
    titled = T.sort((a, b) => worth(b) - worth(a))[0],
    W = f.split(' ').filter(w => w.length > 1 && !FILL.test(w)),
    whole =
      W.length > 1
        ? found.filter(s => W.every(w => has(s.title + ' ' + s.artist, w)) && W.some(w => has(s.title, w)))
        : [],
    both = whole.find(s => W.some(w => !has(s.title, w)));
  /* "hotel california eagles": a word of it is in the title and another only in the name, and it is neither a title nor a name itself */
  if (both && !titled && !(A[0]?.a || '').split(' / ').includes(f)) return one(both);
  if (kind && (mood || theme || r.genres.length || lands)) return wish();
  if (A.length && f.length > 2 && (!titled || A[0].pop >= titled.pop - 8)) return many(A);
  if (titled && titled.pop > 12) return one(can([titled, ...whole])[0] || titled);
  if (whole[0]) return one(whole[0]);
  /* some of it was understood: enough, unless it is a whole sentence with a town called Nice in it */
  const half = r.genres.length || lands || years || mood || theme;
  if (half && rest.length < 3) return wish();
  /* "Bon Jovi living on a prayer": not quite as it is written, with the name at one end */
  const L = plain.split(/\s+/);
  for (let k = 3; k > 0; k--)
    for (const [who, what] of [
      [L.slice(0, k), L.slice(k)],
      [L.slice(-k), L.slice(0, -k)],
    ]) {
      const name = fold(who.join(' '));
      if (!what.length || L.length > 10 || name.length < 4 || who.every(w => FILL.test(fold(w)))) continue;
      if (!(await shelf.byArtist(name)).some(l => l.a.split(' / ').includes(name))) continue;
      const s = await shelf.resolve(`${who.join(' ')} - ${what.join(' ')}`);
      if (s && (s.sv ?? 0) & PLAYS) return one(s);
    }

  /* words the rules do not understand: the model may */
  const j = await room.think(ai => hear(ai, d, text));
  if (!j && half && (r.genres.length || theme)) return wish();
  if (!j)
    return pair || /^(?:play|put on)\b/i.test(text) ? { kind: 'none', note: 'Not in the library' } : { kind: 'chat' };
  if (j.chat) return { kind: 'chat' };
  if (j.lift) return { kind: 'lift', way: j.lift > 0 ? 1 : -1 };
  const st = K.styled(j.genres || []);
  if (j.less && st) return { kind: 'less', genres: Object.values(st.styles).flat() };
  const R = can(
    (await shelf.resolveAll((j.songs || []).slice(0, 8).map(x => S(x, 120))))
      .filter(x => x && !x.other)
      .map(x => x.song),
  );
  if (R.length) return { kind: 'style', L: rows(R) };
  for (const n of (j.artists || []).slice(0, 2)) {
    const a = await many(await shelf.byArtist(S(n, 60)));
    if (a.L) return a;
  }
  const land = j.place && (K.findPlace(j.place)?.iso || K.nation(j.place)?.iso);
  if (st || land || j.years)
    return style(
      { genres: j.genres || [], only: land ? [land] : [], years: Array.isArray(j.years) ? j.years : null },
      Array.isArray(j.energy) ? { energy: j.energy } : {},
    );
  return { kind: 'none', note: 'Not in the library' };
}
