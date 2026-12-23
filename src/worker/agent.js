/* The agent that comes with the site. It reads the request, chooses among songs the library offers, and answers a review.
   It runs on Cloudflare's free daily allowance of model time; when that is used up, or the model fails, the playlist engine
   does the whole job by rule and says so in plain words. It never invents a song: it only picks numbers from a list. */
import { bump, had, line, note } from '../shared/cook.js';
import { fold } from '../shared/model.js';
const MODELS = ['@cf/openai/gpt-oss-120b', '@cf/openai/gpt-oss-20b'];
/* What a word costs, in the units the daily allowance is counted in (10,000 a day): read, written. */
const COST = { '@cf/openai/gpt-oss-120b': [0.031818, 0.068182], '@cf/openai/gpt-oss-20b': [0.018182, 0.027273] };
export async function ask(env, system, user, { max = 1500, tries = MODELS, effort = 'low' } = {}) {
  for (const m of tries) {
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
        new Promise((_, no) => setTimeout(() => no(new Error('slow')), 45000)),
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
      if (j) return j;
    } catch (e) {
      if (/4006|allocation|neurons/i.test(String(e?.message))) return null;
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

const READ = `You plan playlists that follow a person's life or a place in time. Turn the request into a plan. Reply with one JSON object and nothing else:
{"title":"2 to 5 plain words, only if the request is about a genre or a mood","for":"the name if one is given (Fred), else who as written (my aunt), else empty","born":year or null,"legs":[{"place":"country name in English","city":"city or empty","from":year,"to":year,"note":"what they did there, if said"}],"years":[from,to] or null,"artists":["artists they love or that were asked for by name"],"roots":[{"place":"country the parents or family came from","note":"as said, in 2 to 4 words"}],"genres":["plain genre names, only if asked for"],"length":number of songs or null,"taste":"known, mixed or deep","mix":"home (songs made there), charts (what was heard there) or both","include":["Artist - Title, only songs named"],"avoid":["artists they do not want, only if named"],"dislikes":{"genres":["plain names of styles they do not want, only if said"],"after":year or null},"say":"one or two short sentences to whoever asked"}
Rules. A leg is a place someone lived, worked or visited, with the years they were there. Put legs in time order and let them overlap only if the request says so. If a birth year is given, start at birth and stop near age 32 unless later years are named. If years are missing, make the most ordinary guess. "genres" are the styles they like or asked for, in everyday words (jazz, classical, bossa nova, rock and roll); "after" is only for someone who does not care for newer music. A country only the parents came from is a root, not a leg. A trip or a mood with no person has no birth year. Use mix "both" whenever a person is in it, or the request says heard, danced to, played or popular; "home" only when it asks for the music of a country itself.
"say" is written in the first person, about what you took as given and the one thing they should correct, for example: "I took Vancouver to be home until 1998 and again from 2003. Tell me if the years are off." No praise, no promises, no exclamation marks.`;
export async function plan(env, K, text, given = {}) {
  const rule = K.read(text),
    j = await ask(
      env,
      READ,
      `Request: ${text}\n${Object.keys(given).length ? 'Already known: ' + JSON.stringify(given) : ''}\nThis year is ${new Date().getUTCFullYear()}.`,
      { max: 2200 },
    );
  const b = j
    ? {
        ...rule,
        ...clean(j),
        genres: j.genres?.length ? j.genres : rule.genres,
        artists: j.artists?.length ? j.artists : rule.artists,
        roots: j.roots?.length ? j.roots : rule.roots,
      }
    : rule;
  const T = ' ' + fold(text) + ' ',
    named = x =>
      fold(x)
        .split(' ')
        .some(w => w.length > 2 && T.includes(' ' + w));
  b.include = (b.include || []).filter(x =>
    String(x)
      .split(/\s+[-–—]\s+/)
      .every(named),
  );
  b.artists = (b.artists || []).filter(named);
  const o = K.plan({ ...b, ...given, text });
  o.say = String(j?.say || '').slice(0, 320);
  o.model = !!j;
  if (o.legs.length || !o.title) o.title = title(o, K);
  return o;
}
const clean = j => {
  const o = {};
  for (const k in j) if (j[k] !== null && j[k] !== '' && !(Array.isArray(j[k]) && !j[k].length)) o[k] = j[k];
  return o;
};
export const title = (o, K) =>
  o.genres.length && !o.legs.length
    ? o.named?.[o.genres[0]] || K.C.gen[o.genres[0]].name
    : o.legs.length === 1
      ? `${o.legs[0].city || K.place(o.legs[0].place).name}, ${o.legs[0].from === o.legs[0].to ? o.legs[0].from : o.legs[0].from + ' to ' + o.legs[0].to}`
      : o.legs.length
        ? o.legs
            .map(l => l.city || K.place(l.place).name)
            .filter((x, i, L) => L.indexOf(x) === i)
            .slice(0, 3)
            .join(' to ')
        : 'New playlist';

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
/* One chapter: the model picks from the best candidates; the engine fills whatever it leaves out. */
export async function chapter(env, K, o, c, pool, { used, artists, cap = 2, n = c.n, extra = '' } = {}) {
  const free = pool.filter(x => !had(used, x.s) && (artists.get(x.s.aids[0] || x.s.artist) || 0) < cap),
    L = K.shortlist(free, Math.min(48, Math.max(16, Math.round(n * 3.2))), { used, artists, cap });
  let got = [];
  if (L.length > n && n > 0) {
    const j = await ask(
      env,
      CHOOSE,
      `Brief: ${o.text}${o.born ? `\nBorn ${o.born}.` : ''}${o.taste !== 'mixed' ? `\nTaste: ${o.taste}.` : ''}${loves(o, K)}\nChapter: ${c.title}, ${c.from} to ${c.to}${c.note ? ` (${c.note})` : ''}. Pick ${n}.${dont(o)}${K.late(c, o) ? '\n' + LATE : ''}${JURY[c.place] ? '\n' + JURY[c.place] : ''}${extra ? '\n' + extra : ''}\n\n${L.map((x, i) => `${i + 1}. ${x.s.title} – ${x.s.artist} (${x.why})`).join('\n')}`,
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

const REVISE = `You are improving a playlist after its listener judged it. You get the brief, the chapters, what was kept, what was rejected with their comments, and their message. Work out what to change. Reply with one JSON object and nothing else:
{"say":"one short sentence to the listener: what you understood. The changes themselves are listed after it, so do not name them","remove":["song id, only songs they asked to lose beyond the ones they rejected"],"avoid":["artist names they do not want"],"dislikes":{"genres":["plain names of the styles they do not want, such as hip hop or modern pop"],"after":the year after which new songs stop suiting them, or null},"find":[{"chapter":"chapter id","n":how many,"place":"country or empty","from":year or null,"to":year or null,"genres":["plain names"],"artists":["names they asked for or clearly imply"],"songs":["Artist - Title they asked for"]}],"rename":{"chapter id":"new title, only if they asked"}}
Rules. Kept songs stay. Replace every rejected song, so the numbers under "find" add up to the rejected songs unless they asked for more or fewer. Read the pattern, not only the words: three rejected ballads mean fewer ballads, and rejections that are all recent chart songs mean "after" is a year before the oldest of them. What they say they do not like must not come back in any form: look in the styles they do like instead, and name those under "genres". If a comment corrects a date or a place, change the years you search. Write "say" plainly: no praise, no exclamation marks, no promises.`;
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
    `Brief: ${o.text}${o.born ? ` Born ${o.born}.` : ''}\n${dont(o).trim()}${o.genres?.length ? `\nLikes: ${o.genres.map(g => o.named?.[g] || K.C.gen[g]?.name).join(', ')}.` : ''}\nChapters: ${doc.chapters.map(c => `${c.id} "${c.title}" ${c.place ? K.place(c.place)?.name : ''} ${c.from}-${c.to}`).join('; ')}\n\nKept:\n${kept.map(s => `${s.id} [${s.ch}] ${name(s)}, ${s.y}${m[s.id]?.v > 0 ? ' (liked)' : ''}`).join('\n')}\n\nRejected:\n${out.map(s => `${s.id} [${s.ch}] ${name(s)}, ${s.y}${m[s.id].note ? `: "${m[s.id].note}"` : ''}`).join('\n') || 'none'}\n${said.length ? `\nComments on kept songs:\n${said.map(s => `${name(s)}: "${m[s.id].note}"`).join('\n')}` : ''}\n\nTheir message: ${text || '(none)'}`,
    { max: 4000, effort: 'medium' },
  );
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
  if (text && (r.legs.length || r.genres.length || r.years)) {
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
