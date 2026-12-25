/* Lists that keep themselves: the songs with a heart, the songs heard lately, the songs played most. They can be searched, narrowed and
   sorted, and a way of looking at one can be kept under a name, which makes it a list of its own. */
import { computed } from '@preact/signals';
import { get, loved, put, saved } from './store.js';
import { log } from './passport.js';
import { country, genre, core, keep, songInfo } from './data.js';
import { fold, spanOf } from '../../shared/model.js';

export const KINDS = {
  loved: { title: 'Loved songs', icon: 'heart_fill', tint: '#e0524d', sort: 'new' },
  lately: { title: 'Heard lately', icon: 'clock', tint: '#3f72b5', sort: 'new' },
  most: { title: 'Played most', icon: 'chart', tint: '#2f8a83', sort: 'most' },
};
export const SORT = {
  new: 'Newest first',
  most: 'Most played',
  az: 'Title',
  by: 'Artist',
  old: 'Year, earliest first',
};

/* A song that only a list knows, until the library has said the rest. */
export const songOf = (id, x) =>
  keep({
    id,
    title: x.t,
    artist: x.a,
    aids: [],
    year: x.y || 0,
    genres: x.g || [],
    tags: x.g || [],
    art: x.art || '',
    prev: '',
    dz: 0,
    yt: '',
    pop: 0,
    cc: x.c || '',
    thin: true,
  });
/* What a list is searched by: title, artist, country, year and genres, in any order. */
const row = (s, at, n, y, c, g) => ({
  s,
  at,
  n,
  y,
  c,
  fam: [...new Set(g.map(i => genre(i)?.family).filter(Boolean))],
  hay: fold([s.title, s.artist, country(c)?.name, y || '', ...g.map(i => genre(i)?.name)].filter(Boolean).join(' ')),
});
const plays = computed(() => {
  const M = new Map();
  for (const r of log.value) {
    const o = M.get(r.s);
    if (o) o.n++;
    else M.set(r.s, { ...r, n: 1 }); // the newest first, so this is the last time it was heard
  }
  return M;
});
const heardRow = r => {
  const s = songOf(r.s, { t: r.t, a: r.a, art: r.art });
  return row(s, r.at, r.n, r.y || s.year, r.p || s.cc, s.genres);
};
const LISTS = {
  loved: computed(() =>
    Object.entries(loved.value)
      .map(([id, x]) => {
        const s = songOf(id, x);
        return row(s, x.at, plays.value.get(id)?.n || 0, x.y || s.year, x.c || s.cc, x.g?.length ? x.g : s.genres);
      })
      .sort((a, b) => b.at - a.at),
  ),
  lately: computed(() => [...plays.value.values()].slice(0, 500).map(heardRow)),
  most: computed(() =>
    [...plays.value.values()]
      .filter(r => r.n > 1)
      .sort((a, b) => b.n - a.n || b.at - a.at)
      .slice(0, 200)
      .map(heardRow),
  ),
};
export const rowsOf = kind => (core.value ? LISTS[kind]?.value : null) || [];

export function narrow(L, { q = '', c = '', d = 0, f = '', sort = 'new' }) {
  const W = fold(q).split(' ').filter(Boolean),
    out = L.filter(
      r =>
        (!c || r.c === c) &&
        (!d || spanOf(r.y) === +d) &&
        (!f || r.fam.includes(f)) &&
        W.every(w => (w.length > 2 ? r.hay.includes(w) : (' ' + r.hay).includes(' ' + w))),
    ),
    by = k => (a, b) => (fold(k(a)) < fold(k(b)) ? -1 : 1);
  if (sort === 'most') out.sort((a, b) => b.n - a.n || b.at - a.at);
  else if (sort === 'az') out.sort(by(r => r.s.title));
  else if (sort === 'by') out.sort(by(r => r.s.artist + ' ' + r.s.title));
  else if (sort === 'old') out.sort((a, b) => (a.y || 9999) - (b.y || 9999));
  else out.sort((a, b) => b.at - a.at);
  return out;
}
/* Hearts given before the year and the country were kept with them, or on another device, get both from the songs' own files, once. */
let busy = false;
export async function facts() {
  const need = Object.entries(loved.value)
    .filter(([id, x]) => x.y === undefined && !/^(ap|dz)\d+$/.test(id))
    .map(([id]) => id)
    .slice(0, 300);
  if (busy || !need.length) return;
  busy = true;
  const got = {};
  const work = async () => {
    for (let id; (id = need.shift());) {
      const s = (await songInfo(id).catch(() => null))?.song;
      got[id] = { y: s?.year || 0, c: s?.cc || '', ...(s?.genres?.length ? { g: s.genres.slice(0, 3) } : {}) };
    }
  };
  await Promise.all([work(), work(), work(), work()]);
  const L = { ...loved.value };
  for (const id in got) if (L[id]) L[id] = { ...L[id], ...got[id] };
  loved.value = L;
  busy = false;
}

/* ---- lists kept under a name: {id, name, kind, rule: {q, c, d, f, sort}, at, r in the database} ---- */
export const kept = saved('smart', []);
const TABLE = 'smart_lists';
const send = async fn => {
  const { user, sb } = await import('./account.js');
  if (user.value) await fn(sb).catch(() => {});
};
const up = x =>
  send(sb => sb.upsert(TABLE, [{ id: x.id, name: x.name, rule: { kind: x.kind, ...x.rule } }], 'user_id,id'));
export function keepList(x) {
  const o = { id: Math.random().toString(36).slice(2, 10).padEnd(8, '0'), at: Date.now(), ...x };
  kept.value = [o, ...kept.value.filter(y => y.id !== o.id)].slice(0, 50);
  up(o).then(() => {
    kept.value = kept.value.map(y => (y.id === o.id ? { ...y, r: 1 } : y));
  });
  return o;
}
export function dropList(id) {
  kept.value = kept.value.filter(x => x.id !== id);
  put('unkept', [...get('unkept', []), id].slice(-50));
  send(sb => sb.remove(TABLE, 'id=eq.' + id));
}
/* Once signed in, the lists follow to every device. One taken away elsewhere goes here too; one made while signed out is added. */
export async function pullLists() {
  const { user, sb } = await import('./account.js');
  if (!user.value) return;
  try {
    const off = get('unkept', []),
      R = (await sb.select(TABLE, 'select=id,name,rule,at&order=at.desc&limit=50')) || [],
      there = new Set(R.map(r => r.id)),
      mine = kept.value.filter(x => !x.r || there.has(x.id)),
      have = new Set(mine.map(x => x.id));
    for (const x of mine) if (!there.has(x.id)) up(x);
    const add = R.filter(r => !have.has(r.id) && !off.includes(r.id)).map(r => {
      const { kind, ...rule } = r.rule;
      return { id: r.id, name: r.name, kind, rule, at: +new Date(r.at) };
    });
    kept.value = [...mine, ...add].map(x => ({ ...x, r: 1 })).sort((a, b) => b.at - a.at);
    put('unkept', []);
  } catch (e) {}
}
