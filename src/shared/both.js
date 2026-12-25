/* One playlist made by several people. Each of them has said by ear which songs were theirs (ear.js), on a device of their own, and sees
   nothing of what the others said until all are done. The list is worked out from those answers alone, without a model: first what more
   than one of them chose, then the years as each lived them, side by side, and at the end a few songs that nobody named and that go with
   something each of them did.
   Songs are those of model.js; {s, y} is a song and the year in which somebody heard it. */
import { bump, had, note } from './cook.js';
import { alike, lean } from './ear.js';

export const MOST = 8; // people
const LENGTH = [0, 0, 30, 36, 40],
  SECTIONS = 5; // sections of years, at most
export const names = L => (L.length < 3 ? L.join(' and ') : `${L.slice(0, -1).join(', ')} and ${L.at(-1)}`);
const main = s => s.aids[0] || s.artist;

/* Where somebody was in a year: the place they lived in then, or the nearest in time. */
const leg = (p, y) =>
  p.legs.find(l => y >= l.from && y <= l.to) ||
  p.legs.reduce((a, l) =>
    Math.min(Math.abs(l.from - y), Math.abs(l.to - y)) < Math.min(Math.abs(a.from - y), Math.abs(a.to - y)) ? l : a,
  );

/* What more than one of them chose: the same song, or, where they have an artist in common, one song from each. */
export function shared(P) {
  const S = new Map(),
    A = new Map();
  for (const p of P)
    for (const x of p.yes) {
      if (!S.has(x.s.id)) S.set(x.s.id, { s: x.s, by: [] });
      S.get(x.s.id).by.push({ p, y: x.y });
      const a = main(x.s);
      if (!A.has(a)) A.set(a, []);
      A.get(a).push({ p, ...x });
    }
  const same = [...S.values()].filter(x => x.by.length > 1),
    done = new Set(same.map(x => main(x.s))),
    kin = [];
  for (const [a, L] of A) {
    const who = [...new Set(L.map(x => x.p))];
    if (done.has(a) || who.length < 2) continue;
    kin.push(who.map(p => L.filter(x => x.p === p).sort((u, v) => (v.s.pop || 0) - (u.s.pop || 0))[0]));
  }
  same.sort((a, b) => b.by.length - a.by.length || (b.s.pop || 0) - (a.s.pop || 0));
  kin.sort(
    (a, b) => b.length - a.length || Math.min(...b.map(x => x.s.pop || 0)) - Math.min(...a.map(x => x.s.pop || 0)),
  );
  return { same, kin };
}

/* Songs in the order of their years, cut into sections of a few years. A cut lies best where somebody moved, where a year or two are empty,
   and where both sides have enough songs. */
export function sections(L, P) {
  const moves = new Set(P.flatMap(p => p.legs.slice(1).map(l => l.from))),
    parts = [[...L].sort((a, b) => a.y - b.y)],
    least = Math.max(4, Math.floor(L.length / (SECTIONS + 1)));
  while (parts.length < SECTIONS) {
    let best = null;
    parts.forEach((S, k) => {
      const span = S.length ? S.at(-1).y - S[0].y : 0;
      if (S.length < 2 * least || span < 5) return;
      for (let i = least; i <= S.length - least; i++) {
        const a = S[i - 1].y,
          b = S[i].y;
        if (a === b) continue;
        const moved = [...moves].some(y => y > a && y <= b),
          v = span + (moved ? 6 : 0) + Math.min(6, b - a) - Math.abs(i - S.length / 2) * (span / S.length);
        if (!best || v > best.v) best = { v, k, i };
      }
    });
    if (!best) break;
    const S = parts[best.k];
    parts.splice(best.k, 1, S.slice(0, best.i), S.slice(best.i));
  }
  return parts;
}
/* Nobody three times in a row, as long as somebody else has a song from about the same time. */
export function turns(L) {
  const O = [...L];
  for (let i = 2; i < O.length; i++) {
    if (O[i].p !== O[i - 1].p || O[i].p !== O[i - 2].p) continue;
    const j = O.findIndex((x, k) => k > i && x.p !== O[i].p && x.y - O[i].y < 5);
    if (j > 0) O.splice(i, 0, ...O.splice(j, 1));
  }
  return O;
}

/* `P`: [{name, born, legs, yes, no, o}], `yes` and `no` as {s, y}; `o` is each life as the engine has read it (`Kitchen.plan`), leaning on
   what was said. Gives {title, chapters, songs, say}. */
export async function both(K, P) {
  const C = K.C,
    n = LENGTH[Math.min(P.length, LENGTH.length - 1)],
    used = new Set(),
    artists = new Map(),
    out = [],
    chapters = [],
    where = (p, y) => {
      const l = leg(p, y);
      return l.city || K.place(l.place).name;
    },
    line = (p, y) => `${p.name}: ${where(p, y)}, ${y}`,
    take = (x, ch) => {
      note(used, x.s);
      artists.set(main(x.s), (artists.get(main(x.s)) || 0) + 1);
      out.push({ ...x, ch });
    },
    against = (p, x) => P.some(q => q !== p && q.no.some(z => z.s.id === x.s.id)),
    { same, kin } = shared(P);

  /* what they have in common */
  let common = 0;
  if (same.length + kin.length) {
    chapters.push({
      id: 'c1',
      title: 'In common',
      feel: `What ${P.length > 2 ? 'more than one' : 'each'} of you chose`,
    });
    for (const x of same) {
      if (common >= 10 || had(used, x.s)) continue;
      const by = [...x.by].sort((a, b) => a.y - b.y);
      take({ s: x.s, y: by[0].y, kept: true, note: by.map(b => line(b.p, b.y)).join('. ') }, 'c1');
      common++;
    }
    for (const L of kin) {
      if (common + L.length > 12) break;
      if (L.some(x => had(used, x.s) || against(x.p, x))) continue;
      for (const x of L) {
        const others = L.filter(z => z !== x);
        take(
          {
            s: x.s,
            y: x.y,
            note: `${line(x.p, x.y)}. ${names(others.map(z => z.p.name))} chose ${names(others.map(z => z.s.title))}`,
          },
          'c1',
        );
        common++;
      }
    }
  }

  /* the years, side by side: the same number of songs for everybody */
  const last = 5,
    each = Math.max(4, Math.round((n - common - last) / P.length)),
    middle = [];
  for (const p of P) {
    const rest = p.yes.filter(x => !had(used, x.s) && !against(p, x)),
      got = [],
      near = y => got.reduce((m, x) => m + Math.max(0, 1 - Math.abs(x.y - y) / 4), 0),
      worth = x =>
        1.4 * bump(x.y - p.born) +
        P.reduce((m, q) => m + (q === p ? 0 : lean(q.o.ear, x.s, x.y, C)), 0) / 40 / (P.length - 1) -
        0.35 * near(x.y);
    while (got.length < each) {
      const L = rest.filter(x => !had(used, x.s) && (artists.get(main(x.s)) || 0) < 2);
      if (!L.length) break;
      const x = L.reduce((a, b) => (worth(b) > worth(a) ? b : a));
      note(used, x.s);
      artists.set(main(x.s), (artists.get(main(x.s)) || 0) + 1);
      got.push({ s: x.s, y: x.y, p, note: line(p, x.y) });
    }
    /* somebody who said yes to little gets songs that go with it, from their own years */
    if (got.length < each) {
      for (const c of K.chapters({ ...p.o, length: each - got.length })) {
        const L = (await K.widePool(c, p.o, c.n)).filter(x => P.every(q => q === p || lean(q.o.ear, x.s, x.y, C) > -9));
        for (const x of K.pick(L, c.n, { used, artists, cap: 1 })) {
          const like = nearest(p.yes, x.s, C);
          got.push({ s: x.s, y: x.y, p, note: line(p, x.y) + (like ? `. Goes with ${like.s.title}` : '') });
        }
      }
    }
    middle.push(...got);
  }
  for (const S of sections(middle, P)) {
    if (!S.length) continue;
    const id = 'c' + (chapters.length + 1),
      a = S[0].y,
      z = S.at(-1).y,
      at = new Map(), // where, in words -> who
      young = [];
    for (const p of P) {
      if (z < p.born) {
        young.push(p.name);
        continue;
      }
      const L = z - a < 4 ? [leg(p, Math.round((a + z) / 2))] : p.legs.filter(l => l.from <= z && l.to >= a),
        w = names([...new Set(L.map(l => l.city || K.place(l.place).name))]);
      if (w) at.set(w, [...(at.get(w) || []), p.name]);
    }
    chapters.push({
      id,
      title: a === z ? String(a) : `${a} to ${z}`,
      feel: [
        [...at]
          .map(
            ([w, L]) => `${L.length === P.length ? (L.length > 2 ? 'All of you' : 'Both of you') : names(L)} in ${w}`,
          )
          .join(', '),
        young.length && `${names(young)} ${young.length > 1 ? 'were' : 'was'} not born yet`,
      ]
        .filter(Boolean)
        .join('. '),
    });
    out.push(...turns(S).map(({ p, ...x }) => ({ ...x, ch: id })));
  }

  /* what nobody named, and goes with something each of them chose */
  const end = await between(K, P, { used, artists, n: last });
  if (end.length > 2) {
    const id = 'c' + (chapters.length + 1);
    chapters.push({ id, title: 'Nobody named these', feel: 'They go with what each of you chose' });
    for (const x of end)
      take(
        {
          s: x.s,
          y: x.y,
          note: `Goes with ${names(P.map((p, i) => `${p.name}'s ${x.like[i].s.title}`))}`,
        },
        id,
      );
  }
  const twice = out.filter(x => x.kept).length,
    many = P.length > 2,
    you = many ? 'more than one of you' : 'both of you',
    num = k => ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'][k] || String(k);
  return {
    title: names(P.map(p => p.name)),
    chapters: chapters.map(c => ({ place: '', city: '', from: 0, to: 0, ...c })),
    songs: out,
    say: [
      `${num(twice)} ${twice > 1 ? 'songs were' : 'song was'} chosen by ${you}.`,
      `The years run side by side, with a line under each song that says whose it was.`,
      end.length > 2 &&
        `The last ${num(end.length).toLowerCase()} nobody named: each goes with ${many ? 'something every one of you chose' : `one song of ${P[0].name}'s and one of ${P[1].name}'s`}.`,
      `Listen, and mark what does not fit.`,
    ]
      .filter(Boolean)
      .join(' '),
  };
}
/* The song of a list that is most like this one, if any is. `less` holds songs that were named as such before. */
const nearest = (L, s, C, less) => {
  let b = null,
    v = 0.6;
  for (const x of L) {
    const w = alike(x.s, s, C) - 0.5 * (less?.get(x.s.id) || 0);
    if (w > v) ((v = w), (b = x));
  }
  return b;
};
/* Songs from the years in which each of them was young, that suit the one who is suited least as well as they can. */
export async function between(K, P, { used, artists, n }) {
  const C = K.C,
    M = new Map();
  for (const p of P) {
    const L = K.chapters({ ...p.o, length: 40 }).sort((a, b) => b.n - a.n);
    for (const c of L.slice(0, 3))
      for (const x of (await K.widePool(c, p.o, 20)).slice(0, 220)) if (!M.has(x.s.id)) M.set(x.s.id, x);
  }
  const named = new Set(P.flatMap(p => [...p.yes, ...p.no]).map(x => x.s.id)),
    W = [...M.values()]
      .filter(x => !named.has(x.s.id) && !had(used, x.s) && (x.s.prev || x.s.dz || x.s.yt || x.s.ap))
      .map(x => ({ s: x.s, y: x.y, v: Math.min(...P.map(p => lean(p.o.ear, x.s, x.y, C))) }))
      .filter(x => x.v > 6)
      .sort((a, b) => b.v - a.v),
    out = [],
    who = new Map(artists),
    less = new Map(),
    pairs = new Set();
  /* each speaks for other songs than the one before it, so that not all of them hang on the one hit both know */
  for (const x of W) {
    if (out.length === n) break;
    if (who.get(main(x.s)) || had(used, x.s)) continue;
    const like = P.map(p => nearest(p.yes, x.s, C, less));
    if (like.some(l => !l)) continue;
    const pair = like.map(l => l.s.id).join();
    if (pairs.has(pair)) continue; // the same two songs would say the same thing again
    pairs.add(pair);
    who.set(main(x.s), 1);
    note(used, x.s);
    for (const l of like) less.set(l.s.id, (less.get(l.s.id) || 0) + 1);
    out.push({ ...x, like });
  }
  return out.sort((a, b) => a.y - b.y);
}
