/* The artists somebody follows (store.js keeps them): what they put out lately, the songs of all of them, and whom to offer next. */
import { computed } from '@preact/signals';
import { artistInfo, genre, keep, keptIn, lib, library } from './data.js';
import { born, followed, hooks, saved, shopOf, taste } from './store.js';
import { rowsOf } from './smart.js';
import { fold, song } from '../../shared/model.js';
import { really, releases } from '../../shared/releases.js';

/* What an artist mostly plays: the three genres most of the songs have. */
export function plays(songs) {
  const G = new Map();
  for (const s of songs) s.genres.forEach((g, i) => G.set(g, (G.get(g) || 0) + 1 / (i + 1)));
  return [...G]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(x => x[0]);
}
/* The artist's own page of the library. Whoever was chosen from a list that says only a name gets the genres from there, and the picture. */
export async function meet(id) {
  const d = await artistInfo(id),
    x = followed.value[id];
  if (d && x && !x.g?.length) {
    const more = { g: plays(d.songs), art: x.art || d.songs.find(s => s.art)?.art || '', c: x.c || d.cc || '' };
    followed.value = { ...followed.value, [id]: { ...x, ...more } };
    hooks.follow?.(id, true);
  }
  return d;
}

/* ---- what they put out lately ----
   Apple is asked from here (shared/releases.js), our own server says under which number and which of the songs are old. What came is kept for half a
   day, so that a page opened again has it at once. */
const told = saved('new', {}); // artist's key -> {at, L: [{id, title, by, art, at, kind, n, songs}]}
export const fresh = computed(() => {
  const M = new Map(); // two of them on one record are one record
  for (const id in followed.value) {
    const name = followed.value[id].n,
      sings = by => fold(by).includes(fold(name));
    for (const r of told.value[id]?.L || [])
      if (!M.has(r.id)) M.set(r.id, { ...r, of: id, by: sings(r.by) ? r.by : `${r.by} with ${name}` });
  }
  return [...M.values()].sort((a, b) => b.at - a.at);
});
let asking = null;
export const lookOut = () =>
  (asking ||= ask()
    .catch(() => {})
    .finally(() => {
      asking = null;
    }));
const ours = async (path, body) => {
  const r = await fetch('/api/new' + path, body && { method: 'POST', body: JSON.stringify(body) });
  if (!r.ok) throw new Error(r.status);
  return r.json();
};
async function ask() {
  const now = Date.now(),
    due = Object.keys(followed.value).filter(i => !(told.value[i]?.at > now - 432e5));
  for (let i = 0; i < Math.min(due.length, 120); i += 12) {
    const who = due.slice(i, i + 12),
      { ap } = await ours('?a=' + who.join(',')),
      ids = who.filter(id => ap[id]),
      R = ids.length
        ? await releases(
            ids.map(id => ap[id]),
            shopOf(),
          )
        : [];
    if (!R) return; // Apple does not answer: asked again the next time
    const S = R.flat().flatMap(r => r.songs.slice(0, 12)),
      { known } = S.length ? await ours('', { songs: S.map(s => [s.id, s.artist, s.title]) }) : { known: {} },
      o = {};
    for (const id in told.value) if (followed.value[id]) o[id] = told.value[id];
    for (const id of who) o[id] = { at: now, L: really(R[ids.indexOf(id)] || [], known) };
    told.value = o;
  }
}
/* The songs of a record. The ones the library has are the library's; of the others only Apple knows. */
export const songsOf = r => {
  const x = followed.value[r.of],
    mine = a => (x && fold(a).startsWith(fold(x.n)) ? [r.of] : []);
  return r.songs.map(({ t, ...s }) =>
    keep(
      t
        ? { ...song(t), ap: s.ap }
        : { ...s, aids: mine(s.artist), genres: [], dz: 0, yt: '', pop: 50, cc: x?.c || '', sv: 2 },
    ),
  );
};

/* ---- the songs of all of them ----
   Each one's best known song, then each one's second, and so on, so that nobody is heard twice in a row. */
const EACH = 8,
  MANY = 48; // artists whose files are fetched for it; whoever follows more of them hears others tomorrow
export async function best(ids) {
  const day = Math.floor(Date.now() / 864e5) * MANY,
    who = ids.length > MANY ? ids.map((_, i) => ids[(day + i) % ids.length]).slice(0, MANY) : ids,
    S = [],
    out = new Set();
  await Promise.all(
    who.map(async (id, i) => {
      const d = await artistInfo(id).catch(() => null);
      S[i] = (d?.songs || []).filter(s => s.aids[0] === id).slice(0, EACH);
    }),
  );
  for (let k = 0; k < EACH; k++) for (const L of S) if (L[k]) out.add(L[k]);
  return [...out];
}

/* ---- whom to offer ----
   First whoever somebody plays and gives hearts to. Then in turn one from where they are and one from elsewhere, leaning to the years of which
   music stays with people. At home both count, whom the lists people make of their country's music hold and whom the world knows; from elsewhere
   come the best known, never many of one kind or country together. [{id, name, cc, pic or art}], as a search returns them. */
export async function offer(n = 72) {
  const home = shopOf().toUpperCase(),
    [, own] = await Promise.all([library(), keptIn(home).catch(() => null)]),
    L = lib.value,
    A = L.artists,
    cc = a => L.ccs[A.cc[a]] || '',
    age = y => (!born.value || !y ? 1 : y - born.value > 7 && y - born.value < 27 ? 1.9 : 0.8),
    [kept, here, there] = [new Map(), new Map(), new Map()],
    /* up to four songs speak for an artist */
    add = (M, id, x, v) => {
      const o = M.get(id) || { ...x, id, v: 0, k: 0 };
      if (o.k++ < 4) o.v += v;
      M.set(id, o);
    };
  (own?.s || []).forEach((s, i) => {
    const x = { name: s.artist.split(', ')[0], cc: home, art: s.art };
    if (s.aids[0]) add(kept, s.aids[0], x, age(s.year) / (i + 12));
  });
  for (let i = 0; i < L.n; i++) {
    const a = L.by[i][0],
      v = (L.pop[i] / 100) ** 2 * age(L.year[i]);
    if (a === undefined || !cc(a)) continue;
    const x = { name: A.name[a], cc: cc(a), pic: A.song[a], g: genre(L.genres[L.gen[i][0]])?.family || '' };
    add(cc(a) === home ? here : there, A.id[a], x, v);
  }
  const rank = M => [...M.values()].sort((x, y) => y.v - x.v),
    both = new Map(),
    T = rank(there).slice(0, n * 5),
    seen = {},
    worth = o => o.v * 0.88 ** ((seen[o.g] || 0) + (seen[o.cc] || 0)),
    next = () => {
      let k = 0;
      for (let i = 1; i < T.length; i++) if (worth(T[i]) > worth(T[k])) k = i;
      const [o] = T.splice(k, 1);
      if (o) for (const w of [o.g, o.cc]) seen[w] = (seen[w] || 0) + 1;
      return o;
    };
  for (const M of [kept, here])
    rank(M).forEach((o, i) => both.set(o.id, { ...o, v: (both.get(o.id)?.v || 0) + 1 / (i + 9) }));
  const H = rank(both);
  /* by name, because a heart and a play know no more */
  const want = new Set(
      [
        ...taste().artists,
        ...rowsOf('most')
          .slice(0, 40)
          .map(r => r.s.artist.split(',')[0]),
      ].map(fold),
    ),
    out = new Map(),
    take = o =>
      o && !out.has(o.id) && out.set(o.id, { id: o.id, name: o.name, cc: o.cc, pic: o.pic ?? -1, art: o.art });
  for (let a = 0; a < A.n && want.size; a++)
    if (want.delete(fold(A.name[a]))) take({ id: A.id[a], name: A.name[a], cc: cc(a), pic: A.song[a] });
  while (out.size < n && (H.length || T.length)) {
    take(H.shift());
    take(next());
  }
  return [...out.values()];
}
