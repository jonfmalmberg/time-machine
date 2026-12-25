/* The first round by ear. Years, places and styles say what somebody could have heard, not what was theirs. So before a playlist for a life is
   made, a few songs from each stage of it are played: known to everybody who was there, and as different from each other as they can be.
   What the person says of them is weighed here, and leans the playlist engine (cook.js): songs like the ones that were theirs come first,
   songs like the others last, the more so the nearer in life. Taste changes, so what somebody loved at fifteen says little about forty.
   Songs are those of model.js. */
import { bump, called } from './cook.js';
import { feel } from './flow.js';

export const EACH = 8; // songs of a stage at first
export const MORE = 6; // and when they want to go deeper
const style = s => s.tags[0] || '';
/* Who people put into the same lists with the singer of a song: `be`, the nearest first. It knows what style, year and country do not: that
   whoever loves Los Jaivas loves Congreso, and not everybody who sang in Chile in 1975. */
const beside = (a, b) => {
  const i = a.be?.indexOf(b.aids[0]) ?? -1;
  return i < 0 ? 0 : 1 - i * 0.06;
};
/* How alike two songs are, from 0 to about 2: the style before anything else, then who else likes them, the language and the country, and how
   lively they are. */
export function alike(a, b, C) {
  const f = s => C.gen[s.genres[0]]?.family || style(s),
    ea = feel(a.feel)?.e,
    eb = feel(b.feel)?.e;
  let v = 0;
  if (style(a) && style(a) === style(b)) v += 1;
  else if (a.genres.some(g => b.genres.includes(g))) v += 0.8;
  else if (f(a) && f(a) === f(b)) v += 0.4;
  if (a.cc && a.cc === b.cc) v += 0.25;
  if (ea && eb) v += Math.abs(ea - eb) < 1 ? 0.2 : Math.abs(ea - eb) > 3 ? -0.25 : 0;
  v += a.aids.some(x => b.aids.includes(x)) ? 0.7 : 0.65 * Math.max(beside(a, b), beside(b, a));
  return Math.max(0, v);
}
/* The stages of a life, seven at most: a new one begins with every move, and in one place at twelve, eighteen, twenty-five and thirty-eight,
   because the songs that stay are mostly from between ten and twenty-five. Of too many, the ones that leave the least behind are left out. */
const AGES = [12, 18, 25, 38];
export function stages(K, o) {
  const L = [];
  for (const { place, city = '', from, to } of o.legs) {
    const a = Math.max(from, o.born ? o.born + 4 : from);
    if (to < a) continue;
    const at = [a, ...(o.born ? AGES.map(x => o.born + x).filter(y => y > a && y <= to) : [])],
      P = at.map((y, i) => ({ place, city, from: y, to: i < at.length - 1 ? at[i + 1] - 1 : to }));
    /* less than four years are no stage of their own while there is another one beside them */
    for (let i = 0; i < P.length && P.length > 1;) {
      if (P[i].to - P[i].from > 2) i++;
      else if (i) ((P[i - 1].to = P[i].to), P.splice(i, 1));
      else ((P[1].from = P[0].from), P.splice(0, 1));
    }
    L.push(...P);
  }
  const worth = c => {
    let v = 0;
    for (let y = c.from; y <= c.to; y++) v += o.born ? bump(y - o.born) : 1;
    return v;
  };
  while (L.length > 7) L.splice(L.indexOf(L.reduce((a, c) => (worth(c) < worth(a) ? c : a))), 1);
  return L.map((c, i) => ({ ...c, id: 's' + (i + 1) }));
}
/* How many of the songs come from where: the place itself, its neighbours, the rest of the world, an earlier home. A list for a life has the
   same shares (`shortlist` in cook.js), so the question is about what the list would be made of. */
const parts = (K, L) => {
  const S = K.shortlist(L, 60),
    n = {};
  for (const x of S) n[x.far || 0] = (n[x.far || 0] || 0) + 1 / S.length;
  return n;
};
/* Songs that ask the most: from the best candidates {s, v, far}, each as unlike the chosen ones as can be. `yes` and `no` are what was said
   so far: with them the songs come from around what was theirs. */
export function ask(K, L, n, { yes = [], no = [], not = new Set() } = {}) {
  const C = K.C,
    out = [],
    who = new Set(),
    deep = yes.length > 0,
    share = parts(K, L),
    room = {},
    nth = {},
    near = x =>
      (deep ? Math.max(...yes.map(s => alike(x.s, s, C))) * 6 : 0) -
      (no.length ? Math.max(...no.map(s => alike(x.s, s, C))) * 3 : 0),
    W = [];
  for (const k in share) room[k] = deep ? n : Math.round(n * share[k]);
  /* the best of the neighbourhood stands beside the best of the world, whose songs are played far more often everywhere */
  for (const x of L) {
    const k = x.far || 0,
      i = (nth[k] = (nth[k] ?? -1) + 1);
    if (i > (deep ? 200 : 70) || not.has(x.s.id) || !(x.s.prev || x.s.dz || x.s.yt || x.s.ap)) continue;
    W.push({ ...x, w: -i / (deep ? 34 : 13) + near(x) });
  }
  while (out.length < n && W.length) {
    const open = W.some(x => room[x.far || 0] > 0 && !who.has(x.s.aids[0] || x.s.artist));
    let b = -1,
      best = -1e9;
    W.forEach((x, i) => {
      if (who.has(x.s.aids[0] || x.s.artist) || (open && !(room[x.far || 0] > 0))) return;
      const v = x.w - (deep ? 0.5 : 3.4) * out.reduce((m, y) => m + alike(x.s, y.s, C) ** 2, 0);
      if (v > best) ((best = v), (b = i));
    });
    if (b < 0) break;
    const [x] = W.splice(b, 1);
    who.add(x.s.aids[0] || x.s.artist);
    if (out.some(y => called(y.s) === called(x.s))) continue;
    room[x.far || 0]--;
    out.push(x);
  }
  return out;
}
/* What was said leans a candidate by so much. `ear`: {yes: [songs], no: [songs]}, each with `y`, the year it was heard. */
export function lean(ear, s, y, C) {
  if (!ear?.yes.length && !ear?.no.length) return 0;
  const near = x => Math.max(0.2, Math.exp(-(((x.y || x.year || y) - y) ** 2) / 160)),
    top = L => {
      const V = L.map(x => near(x) * alike(s, x, C)).sort((a, b) => b - a);
      return (V[0] || 0) + 0.4 * (V[1] || 0) + 0.2 * (V[2] || 0);
    };
  return Math.max(-34, Math.min(34, 20 * top(ear.yes) - 17 * top(ear.no)));
}
