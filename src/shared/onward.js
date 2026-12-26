/* What goes on after a song: music like it, by whoever sings it and by those whom people put into the same playlists, near to it in style, years and
   liveliness. No model and no server take part: the pages of a few artists are enough (src/app/core/station.js). */
import { feel } from './flow.js';
import { bare, fold } from './model.js';

/* `like`: the song. `circle`: the songs of each artist, those of its own singer first and then the nearest. `rest`: songs of the same style, for
   singers whom nobody has put beside anybody. `can(s)`: what a song is worth for how it can be heard here, or null when it cannot. */
export function onwards(like, circle, rest = [], { n = 25, not = [], can = () => 0, chance = Math.random } = {}) {
  const f = feel(like.feel),
    called = s => fold(bare(s.title.replace(/\s*[([（].*$/, ''))) || s.id, // of a song that many have sung one version is enough
    seen = new Set([...not, like.id]),
    told = new Set([called(like)]),
    L = [],
    put = (s, v) => {
      const w = can(s);
      if (w === null || seen.has(s.id) || told.has(called(s))) return;
      if (s.tags.includes('~holiday') !== like.tags.includes('~holiday')) return; // Christmas goes on with Christmas, and nothing else does
      seen.add(s.id);
      told.add(called(s));
      const g = feel(s.feel),
        kin = !like.genres.length || !s.genres.length ? 0 : s.genres[0] === like.genres[0] ? 14 : -12;
      L.push({
        s,
        who: s.aids[0] || s.artist,
        e: g?.e || 0,
        v:
          v +
          w +
          s.pop * 0.3 +
          (kin < 0 && s.genres.some(x => like.genres.includes(x)) ? 7 : kin) -
          (s.year && like.year ? Math.min(24, Math.abs(s.year - like.year) * 0.7) : 10) -
          (g && f ? Math.min(22, Math.abs(g.e - f.e) * 5) : 8) +
          6 * chance(),
      });
    };
  circle.forEach((A, i) => A.slice(0, 30).forEach(s => put(s, i ? 34 - 2 * i : 26)));
  rest.slice(0, 200).forEach(s => put(s, 4));
  /* one after the other: nobody twice among four, each further song of somebody a little less, and no leap from a whisper to a shout */
  const out = [],
    by = new Map([[like.aids[0] || like.artist, 1]]);
  let last = [like.aids[0] || like.artist],
    e = f?.e || 0;
  while (out.length < n && L.length) {
    let b = 0,
      best = -1e9;
    L.forEach((x, i) => {
      const v =
        x.v - 14 * (by.get(x.who) || 0) - (last.includes(x.who) ? 60 : 0) - (e && x.e ? 3 * Math.abs(x.e - e) : 0);
      if (v > best) {
        best = v;
        b = i;
      }
    });
    const [x] = L.splice(b, 1);
    if (x.who === last.at(-1) && out.length > 7) break; // the same
    out.push(x.s);
    by.set(x.who, (by.get(x.who) || 0) + 1);
    last = [...last, x.who].slice(-3);
    e = x.e || e;
  }
  return out;
}

/* Which songs of a list say best how it should go on: of its last ten the three that are loved or best known, each by somebody else. */
export function basis(L, loved = () => false) {
  const B = [];
  for (const s of L.slice(-10).sort((a, b) => loved(b) - loved(a) || b.pop - a.pop))
    if (s.aids?.length && B.length < 3 && !B.some(x => x.aids[0] === s.aids[0])) B.push(s);
  return B;
}
/* What is like each of them, woven into one: a song of each in turn, and nobody twice among four. */
export function weave(R, n, before = []) {
  const Q = [],
    seen = new Set(),
    out = [],
    who = s => s.aids[0] || s.artist;
  let last = before.slice(-3).map(who);
  for (let i = 0; R.some(L => i < L.length); i++)
    for (const L of R)
      if (L[i] && !seen.has(L[i].id)) {
        seen.add(L[i].id);
        Q.push(L[i]);
      }
  while (out.length < n && Q.length) {
    let k = Q.findIndex(s => !last.includes(who(s)));
    if (k < 0) k = Q.findIndex(s => who(s) !== last.at(-1));
    if (k < 0 && out.length > 7) break; // only one singer is left: that is enough of them
    const [s] = Q.splice(Math.max(0, k), 1);
    out.push(s);
    last = [...last, who(s)].slice(-3);
  }
  return out;
}
