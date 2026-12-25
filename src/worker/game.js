/* "Guess the music" in a listening room. The rules are in shared/quiz.js; this chooses the songs, keeps the time and counts the points. One
   device plays, in step with any others that do, and everybody answers on their own. While a game is on, the DJ's evening waits: the song
   that was on comes first again when it is over. The state is `d.game` of the room (party.js), and `d.due.game` is when it goes on by itself.
     phase   lobby (people say when and where they were young) > deal > ask > show > ask … > over; wait: no device plays
     deck    [{s, for}] songs that may still come, `for` the person whose youth it is from
     q       the question {kind, opts, right}, `got` {person: answer}, `pts` {person: points}, `log` what was played */
import * as Q from '../shared/quiz.js';
import { line as row } from '../shared/cook.js';
import { past } from '../shared/dj.js';
import { NOW } from '../shared/model.js';

const LEAD = 2200, // the devices get this long to load a song
  FROM = 36, // seconds into it, where most songs have come to the point
  SHOW = 18000, // so long the answer stands
  SEEN = 1400; // everybody has answered: a breath, and here it is

const some = (x, L, or) => (L.includes(x) ? x : or);
/* Who plays: everybody who is here, but the one who only runs it, and the big screen. */
const players = p => {
  const here = p.present(),
    g = p.d.game;
  return Object.values(p.d.seats).filter(x => !x.out && !x.watch && here.has(x.i) && x.i !== g.runs);
};

export function lobby(p, me, m = {}) {
  const d = p.d,
    was = d.game;
  if (was) file(p); // the songs of the game before
  d.game = {
    n: some(+m.n, [5, 10, 20], was?.n || 10),
    of: some(m.of, Object.keys(Q.WHOSE), was?.of || 'known'),
    runs: (m.runs ?? !!was?.runs) ? me.i : '',
    phase: 'lobby',
    i: 0,
    pts: {},
    log: [],
    deck: [],
  };
  delete d.due.game;
}
/* The host changes how it will be played, before it begins. */
export function set(p, me, m) {
  const g = p.d.game;
  if (g?.phase !== 'lobby') return;
  if (m.n) g.n = some(+m.n, [5, 10, 20], g.n);
  if (m.of) g.of = some(m.of, Object.keys(Q.WHOSE), g.of);
  if (m.runs !== undefined) g.runs = m.runs ? me.i : '';
}
export function begin(p) {
  const d = p.d,
    g = d.game;
  if (!g || !['lobby', 'over'].includes(g.phase)) return;
  file(p);
  Object.assign(g, { phase: 'deal', i: 0, pts: {}, log: [], asked: [], deck: [] });
  if (d.now && !d.now.game) {
    const { at, dur, pos, say, none, ...x } = d.now; // the evening goes on with it afterwards
    d.next.unshift(x);
  }
  d.now = null;
  for (const k of ['end', 'say', 'rest']) delete d.due[k];
  delete d.ready;
  d.due.game = Date.now();
}

/* ---- the songs ---- */
async function deal(p) {
  const d = p.d,
    g = d.game,
    K = p.shelf.kitchen,
    not = new Set(d.heard || []);
  await p.shelf.core();
  const F = await p.shelf.file('guess.json'),
    list = L => (L || []).map(s => ({ s }));
  g.near = g.of === 'world' ? 'world' : 'known';
  let deck = [];
  if (g.of === 'ours') {
    const P = Object.values(d.seats).filter(x => x.born && x.home && !x.out && K.C.cty[x.home]);
    for (const x of P) {
      const leg = { place: x.home, from: x.born + 9, to: Math.min(NOW, x.born + 21) },
        o = K.plan({ kind: 'life', born: x.born, legs: [leg], length: 20 }),
        L = leg.from <= NOW ? await K.pool(o.legs?.[0] || leg, o) : [],
        own = L.filter(c => c.s.year && Math.abs(c.s.year - c.y) < 4).map(c => ({ s: row(c).s, for: x.i }));
      deck.push(...Q.draw(own.slice(0, 90), Math.ceil((g.n + 4) / P.length) + 1, { not }));
    }
    /* in turn, so that nobody waits long for a song of their own */
    const by = P.map(x => deck.filter(c => c.for === x.i));
    deck = [];
    for (let i = 0; by.some(L => L[i]); i++) deck.push(...by.filter(L => L[i]).map(L => L[i]));
  }
  if (deck.length < g.n) {
    const L = list(F?.[g.of === 'world' ? 'world' : 'known']);
    /* what everybody knows comes in no order, and a few of each time */
    L.sort(() => Math.random() - 0.5);
    deck.push(...Q.draw(L.slice(0, 700), g.n + 4 - deck.length, { not }));
  }
  const seen = new Set();
  g.deck = deck.filter(x => !seen.has(x.s[0]) && seen.add(x.s[0]));
}
/* What may be asked. Who sings and what it is called stand on the video, so only a room where nobody who guesses can see one is asked that. */
function kinds(p, x) {
  const g = p.d.game,
    loud = p.sockets().filter(([, a]) => a.plays),
    dark = g.runs && loud.every(([, a]) => a.p === g.runs),
    young = Object.values(p.d.seats).filter(s => !s.out && s.born && s.home).length;
  return ['when', 'where', ...(x.for && young > 2 ? ['whose'] : []), ...(dark ? ['who', 'what'] : [])];
}
async function next(p) {
  const d = p.d,
    g = d.game,
    now = Date.now();
  delete g.q;
  if (g.i >= g.n || !g.deck.length) return over(p);
  if (!p.speakers()) {
    g.phase = 'wait';
    d.now = null;
    return;
  }
  const x = g.deck.shift(),
    C = p.shelf.kitchen.C || (await p.shelf.core(), p.shelf.kitchen.C),
    pool = [...g.deck.map(x => x.s), ...((await p.shelf.file('guess.json'))?.[g.near] || [])],
    people = Object.values(d.seats)
      .filter(s => !s.out && s.born && s.home)
      .map(s => s.i);
  for (const kind of Q.turn(kinds(p, x), g.asked || [])) if ((g.q = Q.question(x, kind, { pool, people, C }))) break;
  if (!g.q) return next(p);
  (g.asked ||= []).push(g.q.kind);
  Object.assign(g, { i: g.i + 1, phase: 'ask', got: {}, x, till: now + LEAD + Q.SECONDS[g.q.kind] * 1000 });
  delete g.told;
  delete g.held;
  d.now = { q: ++d.count, s: x.s, by: '', votes: {}, k: 0, at: now + LEAD - FROM * 1000, dur: 0, game: 1 };
  d.heard = [...(d.heard || []), x.s[0]].slice(-300);
  d.due.game = g.till;
}
/* The answer, the points, and what there is to tell. */
async function show(p) {
  const d = p.d,
    g = d.game,
    s = g.x.s,
    C = p.shelf.kitchen.C || (await p.shelf.core(), p.shelf.kitchen.C);
  g.gain = {};
  for (const [i, v] of Object.entries(g.got)) {
    g.gain[i] = Q.points(g.q, v);
    g.pts[i] = (g.pts[i] || 0) + g.gain[i];
  }
  const gid = (s[5] || []).find(x => C.gen[x]),
    [rec, by, G] = await Promise.all([
      p.shelf.song(s[0]).catch(() => null),
      s[3]?.[0] ? p.shelf.artist(s[3][0]).catch(() => null) : null,
      gid && !(g.hooks ||= []).includes(gid) ? p.shelf.file(`g/${gid}.json`).catch(() => null) : null,
    ]);
  g.told = Q.tells(s, { rec, by, hook: G?.hook, style: C.gen[gid]?.name, C });
  if (G?.hook) g.hooks.push(gid);
  const young = Object.values(d.seats).find(x => x.i === g.x.for);
  g.whose = young ? { i: young.i, n: young.n, age: Q.age(s, young.born) } : null;
  g.log.push({ s, ...(g.whose ? { for: g.whose.n } : {}) });
  g.phase = 'show';
  g.till = Date.now() + SHOW;
  d.due.game = g.till;
}
function over(p) {
  const d = p.d;
  d.game.phase = 'over';
  d.now = null;
  delete d.due.game;
}
/* Its time has come: the next step. */
export async function step(p) {
  const g = p.d.game;
  if (!g) return;
  delete p.d.due.game;
  if (g.phase === 'deal') {
    await deal(p);
    return next(p);
  }
  if (g.phase === 'ask') return show(p);
  if (g.phase === 'show' || g.phase === 'wait') return next(p);
}
export function answer(p, me, v) {
  const d = p.d,
    g = d.game,
    q = g?.q;
  if (g?.phase !== 'ask' || me.i === g.runs) return;
  v = Math.round(+v);
  if (!(q.kind === 'when' ? v >= Q.YEARS[0] && v <= Q.YEARS[1] : v >= 0 && v < q.opts.length)) return;
  g.got[me.i] = v;
  if (players(p).every(x => g.got[x.i] !== undefined)) d.due.game = Math.min(g.till, Date.now() + SEEN);
  return true;
}
/* The host does not want to wait, or wants the answer to stand while somebody tells the story behind it. */
export async function push(p) {
  const g = p.d.game;
  if (['ask', 'show', 'wait'].includes(g?.phase)) await step(p);
}
export function hold(p, on) {
  const d = p.d,
    g = d.game;
  if (g?.phase !== 'show') return;
  g.held = !!on;
  if (on) delete d.due.game;
  else d.due.game = g.till = Date.now() + 4000;
}
/* No device can play the song: another one takes its place, and it does not count. */
export async function skip(p) {
  const g = p.d.game;
  if (g?.phase !== 'ask') return;
  g.i--;
  g.asked.pop();
  await next(p);
}
/* What was played in it stands among the songs of the evening. */
export function file(p) {
  const d = p.d;
  for (const { s } of d.game.log)
    d.done.push({ ...past({ s }), s, a: s[3]?.[0] || s[2], by: '', at: 0, n: {}, part: 'Guess the music' });
}
/* The game is put away and the evening goes on. */
export async function stop(p) {
  const d = p.d;
  if (!d.game) return;
  file(p);
  d.game = null;
  delete d.due.game;
  d.now = null;
  if (d.state === 'open' && p.speakers()) await p.on();
}

/* ---- what is told ---- */
export function sight(p) {
  const d = p.d,
    g = d.game,
    here = p.present(),
    names = new Map(Object.values(d.seats).map(x => [x.i, x]));
  if (!g) return null;
  const table = Object.values(d.seats)
      .filter(x => !x.out && x.i !== g.runs && (g.pts[x.i] || (here.has(x.i) && !x.watch)))
      .map(x => [x.i, g.pts[x.i] || 0, x.n, x.c])
      .sort((a, b) => b[1] - a[1]),
    out = { phase: g.phase, n: g.n, i: g.i, of: g.of, ...(g.runs ? { runs: g.runs } : {}), table };
  if (g.phase === 'lobby')
    out.ready = Object.values(d.seats)
      .filter(x => x.born && x.home)
      .map(x => [x.i, x.home]);
  if (g.phase === 'ask' || g.phase === 'show') {
    const { kind, opts, right } = g.q,
      label = o => (kind === 'whose' ? names.get(o)?.n || '' : o);
    Object.assign(out, {
      kind,
      sec: Q.SECONDS[kind],
      till: g.till,
      ...(opts ? { opts: opts.map(label), ids: kind === 'whose' ? opts : undefined } : {}),
    });
    if (g.phase === 'ask') out.in = Object.keys(g.got);
    else
      Object.assign(out, {
        right,
        s: g.x.s,
        all: g.got,
        gain: g.gain,
        told: g.told,
        ...(g.whose ? { whose: g.whose } : {}),
        ...(g.held ? { held: 1 } : {}),
      });
  }
  if (g.phase === 'over') out.songs = g.log;
  return out;
}
/* Before the answer is out, the song that plays is known only to the devices that play it. */
export const veil = (d, now) => {
  if (d.game?.phase !== 'ask' || !now?.s) return now;
  const { s, ...x } = now;
  return x;
};
