/* "Guess the music": the rules of the game. A song is heard, one question is asked about it, everybody answers, and then the song says what
   it is, with what the library knows of it. A room plays it together (worker/game.js), one person alone (views/guess.jsx); neither the
   clock nor the sound is in here. Songs are the library's records (model.js). */
import { fold, NOW } from './model.js';

export const ASK = {
  when: 'When did it come out?',
  where: 'Where is it from?',
  whose: 'Whose youth is it from?',
  who: 'Who is it?',
  what: 'What is it called?',
};
export const SECONDS = { when: 35, where: 25, whose: 25, who: 25, what: 25 };
export const WHOSE = {
  ours: 'From our own youth',
  known: 'Known everywhere',
  world: 'From all over the world',
};
export const MOST = 100; // points for a right answer
const FADE = 8; // and so many fewer for each year beside it
export const YEARS = [1900, NOW];

const shuffled = (L, chance) => {
  const A = [...L];
  for (let i = A.length - 1; i > 0; i--) {
    const j = Math.floor(chance() * (i + 1));
    [A[i], A[j]] = [A[j], A[i]];
  }
  return A;
};
/* The same numbers for everybody who starts from the same word: today's ten are the same ten for all. */
export const dice = word => {
  let h = [...String(word)].reduce((a, c) => Math.imul(a ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);
  return () => {
    h = (h + 0x6d2b79f5) >>> 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

/* ---- which songs will do ---- */
/* Its year is known, a page may play it whole, it is no Christmas song, and it does not say its own year. */
export const fits = s =>
  s[4] >= YEARS[0] &&
  ((s[12] ?? (s[9] ? 4 : 0)) & 12) > 0 &&
  !(s[5] || []).includes('~holiday') &&
  !/\b(?:19|20)\d\d\b/.test(s[1]);
export const spoken = t =>
  t
    .replace(/\s*[([（【].*?[)\]）】]/g, '')
    .replace(/\s+[-–—]\s+.*$/, '')
    .trim() || t;
export const singer = s => s[2].split(/,\s*/)[0];
/* The songs of a game out of candidates {s, ...}, the best first: nobody sings twice, nothing that was played before (`not`), and each of the
   last fifteen years and each country only a few times. A lucky number decides among songs that are nearly as good. */
export function draw(L, n, { chance = Math.random, not = new Set() } = {}) {
  const out = [],
    A = new Set(),
    many = new Map(),
    add = k => many.set(k, (many.get(k) || 0) + 1),
    W = L.map((x, i) => ({ x, v: i / Math.max(24, L.length * 0.4) + chance() * 1.6 }));
  while (out.length < n && W.length) {
    let b = 0;
    for (let i = 0; i < W.length; i++) {
      const s = W[i].x.s;
      W[i].w =
        W[i].v +
        0.55 * (many.get('y' + ((s[4] / 6) | 0)) || 0) +
        0.3 * (many.get('c' + s[11]) || 0) +
        (W[i].x.for ? 0.9 * (many.get(W[i].x.for) || 0) : 0);
      if (W[i].w < W[b].w) b = i;
    }
    const [{ x }] = W.splice(b, 1),
      who = x.s[3]?.[0] || fold(singer(x.s));
    if (A.has(who) || not.has(x.s[0]) || !fits(x.s)) continue;
    A.add(who);
    add('y' + ((x.s[4] / 6) | 0));
    add('c' + x.s[11]);
    if (x.for) add(x.for);
    out.push(x);
  }
  return out;
}

/* ---- the answers one can choose from ---- */
/* Countries whose music is easily taken for each other's: they share a language, or a sound. */
const LIKE =
  'US CA GB AU|GB IE AU NZ|JM TT BB|MX CU PR DO CO VE|AR UY CL PE|CO EC PE BO VE|ES MX AR CL|BR PT AO CV MZ|FR BE CA CH|FR SN CI ML GN CM|CD CG CM GA|HT GP MQ|DE AT CH NL|NL BE DE|SE NO DK|FI EE SE|IS NO DK|IT ES FR GR|GR CY TR|TR IR AZ AM|RU UA BY KZ|PL CZ SK HU|RO MD HU BG|RS HR BA MK SI|BG RS GR AL|LV LT EE|GE AM AZ|EG LB SY IQ|SA KW AE BH|MA DZ TN|IL LB EG|IR AF TJ|IN PK BD LK|NP IN LK|CN TW HK SG|JP KR TW|TH LA KH VN|VN KH TH|ID MY PH SG|NG GH BJ CM|GH NG CI|KE TZ UG|ET ER SO SD|ZA ZW BW NA|MG RE MU|MN KZ KG'
    .split('|')
    .map(g => g.split(' '));
function lands(s, C, chance) {
  const cc = s[11],
    English = LIKE[0].includes(cc) || cc === 'IE' || cc === 'NZ',
    near = new Set(LIKE.filter(g => g.includes(cc)).flat());
  if ((s[14] & 3) === 2) for (const c of ['GB', 'US', 'NL', 'SE']) near.add(c); // sung in English: it could be from anywhere
  near.delete(cc);
  const far = LIKE.flat().filter(c => c !== cc && !near.has(c) && C.cty[c]?.n > 40),
    A = shuffled(
      [...near].filter(c => C.cty[c]),
      chance,
    ).slice(0, English ? 3 : 2);
  for (const c of shuffled(far, chance)) if (A.length < 3 && !A.includes(c)) A.push(c);
  return [cc, ...A];
}
/* Three others that could be meant: of the same years, the same country and the same style as far as there are such. */
function others(s, pool, say, chance) {
  const seen = new Set([fold(say(s))]),
    L = [];
  for (const o of pool) {
    const n = fold(say(o));
    if (!n || seen.has(n) || o[0] === s[0]) continue;
    seen.add(n);
    L.push([
      Math.abs((o[4] || 0) - s[4]) +
        (o[11] === s[11] ? 0 : 7) +
        (o[5]?.[0] === s[5]?.[0] ? 0 : 5) +
        ((o[14] & 3) === (s[14] & 3) ? 0 : 6) +
        chance() * 5,
      say(o),
    ]);
  }
  return shuffled(L.sort((a, b) => a[0] - b[0]).slice(0, 6), chance)
    .slice(0, 3)
    .map(x => x[1]);
}
/* One question about a song: {kind, opts, right}. `opts` are the answers to choose from and `right` is the place of the right one among them; of
   "when" it is the year. Null where the song or the people do not give it. `x`: {s, for: whose youth it is from}. */
export function question(x, kind, { pool = [], people = [], C, chance = Math.random }) {
  const s = x.s,
    out = (right, rest) => {
      if (rest.length < (kind === 'whose' ? 1 : 3)) return null;
      const opts = shuffled([right, ...rest], chance);
      return { kind, opts, right: opts.indexOf(right) };
    };
  if (kind === 'when') return { kind, right: s[4] };
  if (kind === 'where') {
    const [cc, ...rest] = lands(s, C, chance);
    return C.cty[cc] ? out(cc, rest) : null;
  }
  if (kind === 'whose')
    return x.for
      ? out(
          x.for,
          shuffled(
            people.filter(p => p !== x.for),
            chance,
          ).slice(0, 3),
        )
      : null;
  if (kind === 'who') return out(singer(s), others(s, pool, singer, chance));
  return out(
    spoken(s[1]),
    others(s, pool, o => spoken(o[1]), chance),
  );
}
/* Which question comes next: not the one before, and rather one that was asked less often. */
export function turn(kinds, asked, chance = Math.random) {
  const last = asked.at(-1),
    n = k => asked.filter(x => x === k).length;
  return [...kinds].sort(
    (a, b) => (a === last) - (b === last) || n(a) - n(b) || (a === 'when' ? -0.2 : 0) + chance() - 0.5,
  );
}
export const points = (q, v) =>
  v === undefined || v === null
    ? 0
    : q.kind === 'when'
      ? Math.max(0, MOST - FADE * Math.abs(v - q.right))
      : v === q.right
        ? MOST
        : 0;

/* ---- what there is to tell ---- */
export const and = L => (L.length < 2 ? L.join('') : `${L.slice(0, -1).join(', ')} and ${L.at(-1)}`),
  HARD =
    /\b(?:kill|tortur|murder|massacr|suicide|died|dead|death|rape|slave|genocid|overdos|aids|hiv|hang|execut|lynch)/i;
/* Out of an artist's story the first sentence that is fit for a party. Where no line before it names them, their name stands in it. */
const DARK = /\b(?:drugs?|heroin|cocaine|shot|shooting)\b/i;
export function saying(by, named) {
  const L =
    String(by?.st?.[0] || '')
      .replace(/\b(St|Dr|Mr|Mrs|No|[A-Z])\. /g, '$1.\u00a0')
      .match(/.+?[.!?](?= |$)/g) || [];
  for (const [i, x] of L.slice(0, 2).entries()) {
    const t = x.trim().replaceAll('\u00a0', ' ');
    /* the second one has to stand by itself */
    if (
      t.length < 40 ||
      t.length > 190 ||
      HARD.test(t) ||
      DARK.test(t) ||
      (i && !/^(?:He|She|They|His|Her|Their|At|In \d)\b/.test(t))
    )
      continue;
    return named ? t : t.replace(/^(?:He|She|They)\b/, by.name).replace(/^(?:His|Her|Their)\b/, `${by.name}'s`);
  }
  return '';
}
/* A few sentences about a song, out of the library: its charts, how old its singer was and what their story says, how loved it is at home, who
   wrote it, what it is about, and how its style began. `rec` is the song's own file, `by` its artist's, `hook` the first lines of the story
   of `style`. */
export function tells(s, { rec, by, hook, style = '', C }, most = 3) {
  const the = iso => (C.cty[iso]?.the ? 'the ' : '') + (C.cty[iso]?.name || ''),
    y = s[4],
    w = rec?.w,
    In = (rec?.in || []).filter(x => x[1] && C.cty[x[0]]),
    top = In.filter(x => x[3] === 1 || x[2] === 1),
    out = [];
  if (top.length > 2)
    out.push(
      `Number one in ${and([...top.slice(0, 3).map(x => the(x[0])), ...(top.length > 3 ? ['elsewhere'] : [])])}.`,
    );
  else if (top.length)
    out.push(`Number one in ${and(top.map(x => the(x[0])))}${top[0][1] - y > 1 ? ` in ${top[0][1]}` : ''}.`);
  else if (In.length > 3)
    out.push(`It was on the charts in ${In.length > 15 ? 'more than fifteen' : In.length} countries.`);
  if (by?.person && by.b > 1850 && y - by.b > 9 && y - by.b < 75 && !(by.e && y > by.e))
    out.push(`${by.name}${by.city ? `, from ${by.city},` : ''} was ${y - by.b} when it came out.`);
  else if (by && !by.person && by.city && (s[3] || []).length === 1)
    out.push(`${by.name} ${by.e ? 'were' : 'are'} from ${by.city}.`);
  const said = saying(by, out.at(-1)?.startsWith(by?.name));
  if (said) out.push(said);
  if (rec?.kept && rec.kept[1] >= 12 && rec.kept[0] / rec.kept[1] > 0.12)
    out.push(`${rec.kept[0]} of ${rec.kept[1]} people from ${the(s[11])} have it in their lists of music from home.`);
  const W = (w?.by || []).filter(x => !fold(s[2]).includes(fold(x[0]))).slice(0, 3);
  if (W.length && W.length < 4) {
    const [n, m] = W.find(x => x[1] > 14) || [];
    out.push(
      W.length === 1 && n
        ? `${n} wrote it, and at least ${m - 1} other songs.`
        : `Written by ${and(W.map(x => x[0]))}.`,
    );
  }
  const [iso, town] = w?.at?.[0] || [];
  if ((town || iso) && !fold(s[1]).includes(fold(town || C.cty[iso]?.name)))
    out.push(`It is about ${town || the(iso)}.`);
  if (hook) {
    const first = (String(hook).match(/^[^.!?]+[.!?]/) || [''])[0];
    if (first.length > 30 && first.length < 190 && !HARD.test(first) && !/["“”]|\blibrary\b/.test(first)) {
      const name = style.replace(/\s*\(.*\)/, '');
      out.push(!name || fold(first).includes(fold(name).slice(0, 6)) ? first : `The style is ${name}. ${first}`);
    }
  }
  return out.slice(0, most);
}
/* "She" or "he" nobody has told us: the name it is. */
export const age = (s, born) => (born && s[4] ? s[4] - born : null);
