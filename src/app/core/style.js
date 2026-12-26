/* What somebody loves, in places, years and sounds: out of their hearts, the artists they follow, what they have played here, and their listening
   history where they have opened it (core/past.js). It is worked out on the device, and nothing of it leaves it unless they share the picture (views/style.jsx). */
import { core, lib, library } from './data.js';
import { past, years } from './past.js';
import { rowsOf } from './smart.js';
import { followed } from './store.js';

const LEAST = 12; // songs, before anything can be said
const sum = M => [...M.values()].reduce((a, b) => a + b, 0),
  add = (M, k, v) => M.set(k, (M.get(k) || 0) + v),
  shares = M => {
    const n = sum(M) || 1;
    return [...M].map(([k, v]) => [k, v / n]).sort((a, b) => b[1] - a[1]);
  };
/* Null with too few songs. Otherwise {n, songs, home: {cc, d}, cc: [[iso, share]], dec: [[decade, share]], gen: [[genre, share]], by: [[artist's id,
   name, share]], from, to}. */
export async function styleOf() {
  const W = new Map();
  for (const r of rowsOf('loved')) add(W, r.s.id, 8);
  for (const r of rowsOf('lately')) add(W, r.s.id, Math.min(6, r.n));
  for (const y of years.value) for (const [, , n, id] of past.value.years[y].top) if (id) add(W, id, Math.log2(1 + n));
  const F = Object.keys(followed.value);
  if (W.size + 4 * F.length < LEAST) return null;
  await library(true);
  const L = lib.value,
    /* an artist somebody follows speaks with the four songs of theirs that are known best */
    left = new Map(F.map(id => [L.artists.at.get(id), 4]));
  for (let i = 0; i < L.n; i++) {
    const a = L.by[i][0],
      n = left.get(a);
    if (n) (add(W, L.ids[i], 3), left.set(a, n - 1));
  }
  const rows = [...W]
    .map(([id, v]) => ({ i: L.at.get(id), v }))
    .filter(x => x.i !== undefined)
    .sort((a, b) => b.v - a.v);
  if (rows.length < LEAST) return null;
  const cc = new Map(),
    dec = new Map(),
    gen = new Map(),
    by = new Map(),
    both = new Map();
  for (const { i, v } of rows) {
    const c = L.ccs[L.cc[i]],
      d = L.year[i] ? Math.floor(L.year[i] / 10) * 10 : 0;
    if (c) add(cc, c, v);
    if (d) add(dec, d, v);
    if (c && d) add(both, `${c} ${d}`, v);
    L.gen[i].slice(0, 3).forEach((g, k) => L.genres[g][0] !== '~' && add(gen, L.genres[g], v / (k + 1)));
    if (L.by[i][0] !== undefined) add(by, L.by[i][0], v);
  }
  const Y = rows.map(x => L.year[x.i]).filter(Boolean);
  return {
    n: rows.length,
    songs: rows.slice(0, 60).map(x => L.row(x.i)),
    home: homeOf(L, both, cc),
    cc: shares(cc),
    dec: shares(dec),
    gen: shares(gen).filter(([g]) => core.value.gen[g]),
    by: shares(by).map(([k, v]) => [L.artists.id[k], L.artists.name[k], v]),
    from: Math.min(...Y),
    to: Math.max(...Y),
  };
}
/* The country that stands out, and the decade of its songs: not simply the most songs, because that would be America for nearly everybody, but
   the most beyond what the library as a whole would lead one to expect. */
function homeOf(L, both, cc) {
  const all = new Map();
  for (let i = 0; i < L.n; i += 7) if (L.pop[i] > 20) add(all, L.ccs[L.cc[i]], L.pop[i]);
  const n = sum(all),
    m = sum(cc),
    [c] = [...cc]
      .map(([k, v]) => [k, (v / m) * Math.log2(1 + v / m / ((all.get(k) || 0) / n + 0.004))])
      .sort((a, b) => b[1] - a[1])[0] || [''],
    [d, v] = [...both]
      .filter(([k]) => k.startsWith(c + ' '))
      .map(([k, v]) => [+k.slice(3), v])
      .sort((a, b) => b[1] - a[1])[0] || [0, 0];
  return { cc: c, d: v > cc.get(c) * 0.12 ? d : 0 };
}
