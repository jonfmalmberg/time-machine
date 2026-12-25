/* The DJ of a listening room, by rule. It draws the evening as a line, keeps the next songs ready, and weighs what people ask for against
   how they vote. Nothing here talks to anybody or knows where it runs; worker/party.js does that.
     item  {q its number, s the song's record, by the request it came from, votes {person: -2 hate, -1 no, 1 yes, 2 love}, k its place}
     ask   {i its number, who, text, kind, votes {person: 1 or -1, the asker's own included}, round whose turn it is, L records that
           would answer it, got how many of them came} */
import { called, dances } from './cook.js';
import { feel, fit } from './flow.js';

export const AHEAD = 8; // songs that are ready
export const SONG = 225; // seconds a song takes, until its player has said
const EACH = 2; // songs from one person among them
const clamp = (x, a, z) => Math.max(a, Math.min(z, x));

/* ---- the evening ---- */
/* When nothing was said about how it should go. */
export const EVENING = [
  { title: 'Arriving', energy: [3.2, 4.6], share: 2 },
  { title: 'In full swing', energy: [5, 7.4], share: 4 },
  { title: 'Last songs', energy: [5.4, 3.2], share: 1 },
];
export function arc(sections, minutes) {
  const all = sections.reduce((a, s) => a + (s.share || 1), 0);
  let at = 0;
  return sections.map((s, i) => ({
    i,
    title: s.title,
    energy: s.energy || [4.5, 5.5],
    from: at,
    to: (at += (minutes * (s.share || 1)) / all),
  }));
}
const part = (A, m) => A.find(p => m < p.to) || A.at(-1),
  level = (A, m) => {
    const p = part(A, m);
    return p.energy[0] + (p.energy[1] - p.energy[0]) * clamp((m - p.from) / Math.max(1, p.to - p.from), 0, 1);
  };
/* The part of the evening at a minute, and how lively it should be then. From one part to the next it goes over within a quarter of an hour,
   not with one song. `lift` is what the room has asked for: livelier or calmer. */
export function moment(A, m, lift = 0) {
  const w = Math.min(3.5, A.at(-1).to / 24),
    e = [-2, -1, 0, 1, 2].reduce((a, k) => a + level(A, Math.max(0, m + k * w)), 0) / 5;
  return { i: part(A, m).i, e: clamp(e + lift, 1, 9) };
}

/* ---- votes ---- */
const VOTE = { love: 2, yes: 1, no: -1, hate: -2 };
export function count(votes) {
  const n = { love: 0, yes: 0, no: 0, hate: 0 };
  for (const v of Object.values(votes || {})) for (const k in VOTE) if (VOTE[k] === v) n[k]++;
  return n;
}
const sum = votes => Object.values(votes || {}).reduce((a, v) => a + v, 0);
/* Half the room does not want it, and those who do are not as many. */
export const unwanted = (votes, here) => {
  const n = count(votes),
    no = n.no + n.hate;
  return no > 0 && no >= here / 2 && no + n.hate > n.yes + 2 * n.love;
};
/* What was said of a song: the votes for the request it answers, and those for the song itself, which count more. */
export const said = (x, d) => (x.by ? { ...d.asks.find(a => a.i === x.by)?.votes, ...x.votes } : x.votes);
/* How many places its votes move a song: three at most, so that the list can still be read. */
const gain = (x, d) => clamp(sum(said(x, d)) / Math.max(1, d.here / 4), -3, 3);
/* What the room has liked and not liked so far, by style and by artist. */
export function learn(taste, s, votes, here) {
  const w = sum(votes) / Math.sqrt(Math.max(1, here));
  if (!w) return;
  const add = (k, x) => (taste[k] = clamp((taste[k] || 0) + x, -24, 24));
  for (const g of (s[5] || []).filter(g => g[0] !== '~').slice(0, 2)) add('g' + g, 3 * w);
  for (const a of (s[3] || []).slice(0, 1)) add('a' + a, 6 * w);
}

/* ---- the list ---- */
const who = s => s[3]?.[0] || s[2],
  name = s => called({ title: s[1], artist: s[2] }),
  lively = s => feel(s[13])?.e;
/* When each place of the list will be reached, and how lively it should be there. `left`: seconds until the song that is on is over. */
export const places = (d, left) =>
  Array.from({ length: AHEAD + 4 }, (_, k) => moment(d.arc, d.spent + (left + k * SONG) / 60, d.lift));
/* Whose turn it is. Everybody's first request comes before anybody's second, however fast somebody types. */
export function turn(d, a) {
  const mine = d.asks.filter(b => b.who === a.who && b !== a && b.round >= 0).map(b => b.round);
  a.round = Math.max(d.round || 0, ...mine.map(r => r + 1));
}
/* Which request goes first: a vote is worth a round, and so is having waited for four songs. */
const rank = (a, d) => sum(a.votes) - (a.round || 0) + (d.done.length - (a.n || 0)) / 4;
export const line = d =>
  d.asks
    .filter(a => a.L?.length && wants(a, d) && !unwanted(a.votes, d.here))
    .sort((a, b) => rank(b, d) - rank(a, d) || a.at - b.at);
/* A song asked for by name is one song. A style or an artist is one as well, and two or three where others second it. */
const wants = (a, d) => (a.got || 0) < (a.kind === 'song' ? 1 : clamp(1 + Math.floor(sum(a.votes) / 2), 1, 3));
const used = d => {
  const U = new Set();
  for (const x of [...d.done, ...d.gone]) U.add(x.id).add(x.name);
  for (const x of [d.now, ...d.next].filter(Boolean)) U.add(x.s[0]).add(name(x.s));
  return U;
};
export const past = x => ({ id: x.s[0], name: name(x.s) });
/* Whether a song was played, was taken out or is coming. */
export const known = (d, s) => {
  const U = used(d);
  return U.has(s[0]) || U.has(name(s));
};
/* Puts a song at a place of the list, 0 is next. The votes it gets later move it from there. */
export function insert(d, s, by, at) {
  const L = d.next,
    key = x => x.k - gain(x, d),
    x = { q: ++d.count, s, by, votes: {}, k: 0 },
    k = !L.length ? 0 : at >= L.length ? key(L.at(-1)) + 1 : at < 1 ? key(L[0]) - 1 : (key(L[at - 1]) + key(L[at])) / 2;
  x.k = k + gain(x, d);
  L.splice(at, 0, x);
  return x;
}
/* Brings the list up to date: what nobody wants goes, requests get their places, the DJ fills up what is left, and votes move songs. The first
   song stands. `pools[i]` holds candidates for each part of the evening, `pools.base` a playlist that is played from its beginning, and
   `pools.spices` what the evening should taste of besides: {k its name, every: in each part one song in so many, L: candidates for each
   part}. Returns what went. */
export function replan(d, pools, left = SONG, chance = Math.random) {
  const went = [];
  d.next = d.next.filter(x => {
    if (!unwanted(said(x, d), d.here)) return true;
    went.push(x);
    learn(d.taste, x.s, said(x, d), d.here);
    d.gone.push(past(x));
    const a = d.asks.find(a => a.i === x.by);
    if (a?.kind === 'song') a.out = true;
    else if (a) a.got = Math.max(0, (a.got || 0) - 1); // another one like it may still come
    return false;
  });
  const P = places(d, left),
    U = used(d),
    key = x => x.k - gain(x, d),
    order = () => {
      const [first, ...rest] = d.next;
      rest.sort((a, b) => key(a) - key(b));
      if (first) d.next = [first, ...rest];
    },
    put = (s, by, at) => {
      insert(d, s, by, at);
      U.add(s[0]).add(name(s));
    },
    asked = x => d.asks.find(b => b.i === x?.by);
  order();
  /* requests: each where it suits the evening, the sooner the more it is wanted */
  for (const a of line(d)) {
    const theirs = d.next.filter(x => asked(x)?.who === a.who).length;
    if (theirs >= EACH && sum(a.votes) < 3) continue;
    if (d.next.filter(x => x.by).length >= AHEAD - 2 && sum(a.votes) < 3) break;
    const eager = 0.35 + 0.35 * clamp(sum(a.votes), 0, 4),
      /* it does not push in front of one that was there first and is wanted as much */
      from = 1 + d.next.findLastIndex(x => x.by && asked(x) !== a && rank(asked(x), d) >= rank(a, d)),
      again = d.next.findLastIndex(x => x.by === a.i); // a second song for the same request does not follow the first at once
    let best = null;
    for (const s of a.L.slice(0, 40)) {
      if (U.has(s[0]) || U.has(name(s))) continue;
      const e = lively(s);
      for (let p = Math.max(d.next.length ? 1 : 0, from); p <= Math.min(AHEAD - 1, d.next.length); p++) {
        if (again >= 0 && Math.abs(p - again) < 4) continue;
        const near = [d.next[p - 1], d.next[p]].filter(Boolean),
          v =
            -1.5 * Math.max(0, Math.abs((e ?? P[p].e) - P[p].e) - 0.7) -
            eager * p +
            (s[10] || 0) / 40 -
            (near.some(x => who(x.s) === who(s)) ? 9 : 0) -
            (near.some(x => asked(x)?.who === a.who) ? 2 : 0) +
            ((d.taste['a' + who(s)] || 0) + (d.taste['g' + (s[5] || [])[0]] || 0)) / 12;
        if (!best || v > best.v) best = { v, s, p, off: e === undefined ? 0 : e - P[p].e };
      }
    }
    if (!best) {
      a.none = a.L.every(s => U.has(s[0]) || U.has(name(s))); // nothing is left that would answer it
      continue;
    }
    /* far from the mood of the room: it waits for a better moment, if the evening has one and few others second it */
    const e = lively(best.s),
      later = Math.abs(best.off) > (a.kind === 'song' ? 3.2 : 2.6) && sum(a.votes) < Math.max(3, d.here / 3),
      m =
        later &&
        d.arc.find(p => p.to > d.spent + 12 && Math.min(...p.energy) - 1.2 <= e && Math.max(...p.energy) + 1.2 >= e);
    a.later = m && m.i !== P[0].i ? m.title : '';
    if (a.later) continue;
    a.got = (a.got || 0) + 1;
    put(best.s, a.i, best.p);
  }
  /* the DJ's own songs give way first, from the end */
  while (d.next.length > AHEAD) {
    const i = d.next.findLastIndex((x, i) => i > 0 && !x.by && sum(x.votes) <= 0);
    if (i < 0) break;
    d.next.splice(i, 1);
  }
  while (d.next.length < AHEAD) {
    const b = pools.base?.find(s => !U.has(s[0]) && !U.has(name(s))),
      x = b ? { s: b } : own(d, pools, P[d.next.length], U, chance);
    if (!x) break;
    put(x.s, '', d.next.length);
    if (b) d.next.at(-1).base = true;
    if (x.f) d.next.at(-1).f = x.f;
  }
  order();
  /* nobody sings twice in a row, except where a playlist has it so */
  for (let i = 1; i < d.next.length - 1; i++)
    if (who(d.next[i].s) === who(d.next[i - 1].s) && !(d.next[i].base && d.next[i - 1].base)) {
      const j = d.next.findIndex((x, j) => j > i && who(x.s) !== who(d.next[i].s));
      if (j > 0) {
        const [x] = d.next.splice(j, 1);
        d.next.splice(i, 0, x);
        d.next.forEach((x, n) => (x.k = n + gain(x, d)));
      }
    }
  return went;
}
/* Which flavour is due. Christmas songs, or songs from where the people come from, are to turn up all evening long at an even distance, however
   many wishes come in between: the one that is furthest behind comes next. */
function due(d, spices, i) {
  const mine = [...d.done.slice(-40), d.now, ...d.next].filter(x => x && !x.by && !x.base).slice(-11);
  let best = null;
  for (const p of spices || []) {
    const behind = (mine.length + 1) / (p.every[i] || p.every[0]) - mine.filter(x => x.f === p.k).length,
      opens = !mine.length && p.about; // the first song says what day it is
    if (p.L[i]?.length && (opens || behind >= 0.5) && (!best || behind > best.behind)) best = { p, behind };
  }
  return best?.p;
}
/* The DJ's own next song: one that suits the moment, that the room has shown it likes, and that is not more of the same. */
function own(d, pools, at, U, chance) {
  const last = [d.now, ...d.next].filter(Boolean),
    p = due(d, pools.spices, at.i),
    recent = last.slice(-3),
    sung = new Map();
  for (const x of [...d.done.slice(-14), ...last]) sung.set(x.a || who(x.s || []), 1);
  const F = recent.map(x => (x.s[5] || []).filter(g => g[0] !== '~')[0]),
    best = (L, p) => {
      let b = null;
      for (const x of L.slice(0, 500)) {
        const s = x.t;
        if (U.has(s[0]) || U.has(name(s)) || sung.has(who(s))) continue;
        const g = (s[5] || []).filter(g => g[0] !== '~'),
          v =
            x.v +
            (p ? 1.4 : 2) * fit(s[13], { energy: [at.e - 0.3, at.e + 0.3] }) +
            (d.taste['g' + g[0]] || 0) +
            (d.taste['a' + who(s)] || 0) -
            5 * F.filter(f => f && f === g[0]).length -
            2 * recent.filter(r => r.s[11] === s[11]).length -
            2 * recent.filter(r => (((r.s[4] || 0) / 10) | 0) === ((s[4] / 10) | 0)).length +
            9 * chance();
        if (!b || v > b.v) b = { v, s };
      }
      return b && { s: b.s, f: p?.k };
    };
  return (p && best(p.L[at.i], p)) || best(pools[at.i] || Object.values(pools).find(Array.isArray) || []);
}
/* Whether a song is one that people dance to, for a word under it. */
export const floor = s => dances({ tags: s[5] });
/* The song is over, or was passed over: it is written down, and the next one is on. */
export function step(d, now) {
  if (d.now) {
    const votes = said(d.now, d);
    learn(d.taste, d.now.s, votes, d.here);
    d.done.push({
      ...past(d.now),
      s: d.now.s,
      a: who(d.now.s),
      by: d.now.by,
      f: d.now.f,
      base: d.now.base,
      at: d.now.at,
      n: count(votes),
    });
  }
  d.now = d.next.shift() || null;
  if (d.now) {
    d.round = Math.max(d.round || 0, d.asks.find(a => a.i === d.now.by)?.round || 0);
    d.now.at = now;
    d.now.dur = 0;
  }
  return d.now;
}
