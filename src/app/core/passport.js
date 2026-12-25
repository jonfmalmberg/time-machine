/* The passport: what this person has actually heard. A song counts after eight seconds.
   Kept in this browser; when signed in, also in the database, so it follows them to another device. */
import { signal, computed } from '@preact/signals';
import { get, put, loved, hooks } from './store.js';
export const log = signal(get('heard', [])); // newest first: {s, t, a, art, p, y, at}
let pending = get('heardq', []),
  timer = 0;
export function heard(s, ctx) {
  const p = ctx?.iso || s.cc || '',
    y = ctx?.year || s.year || 0,
    L = log.value;
  if (L[0]?.s === s.id && Date.now() - L[0].at < 6e4) return;
  const r = { s: s.id, t: s.title, a: s.artist, art: s.art || '', p, y, at: Date.now() };
  log.value = [r, ...L].slice(0, 3000);
  put('heard', log.value);
  hooks.heard?.(s);
  pending.push(r);
  pending = pending.slice(-500);
  put('heardq', pending);
  clearTimeout(timer);
  timer = setTimeout(sync, 5000);
}
export async function sync() {
  const { user, sb } = await import('./account.js');
  if (!user.value || !pending.length) return;
  const L = pending.slice(0, 200);
  try {
    await sb.insert(
      'plays',
      L.map(r => ({
        song: r.s,
        title: r.t.slice(0, 200),
        artist: r.a.slice(0, 200),
        art: r.art.slice(0, 200) || null,
        place: r.p || null,
        year: r.y || null,
        at: new Date(r.at).toISOString(),
      })),
    );
    pending = pending.slice(L.length);
    put('heardq', pending);
    if (pending.length) sync();
  } catch (e) {}
}
/* On a new device the history comes back from the database. */
export async function pull() {
  const { user, sb } = await import('./account.js');
  if (!user.value) return;
  try {
    await sync();
    const R = await sb.select('plays', 'select=song,title,artist,art,place,year,at&order=at.desc&limit=3000');
    if (!R) return;
    const have = new Set(log.value.map(r => r.s + Math.round(r.at / 1000))),
      add = R.map(r => ({
        s: r.song,
        t: r.title,
        a: r.artist,
        art: r.art || '',
        p: r.place || '',
        y: r.year || 0,
        at: +new Date(r.at),
      })).filter(r => !have.has(r.s + Math.round(r.at / 1000)));
    if (add.length) {
      log.value = [...log.value, ...add].sort((a, b) => b.at - a.at).slice(0, 3000);
      put('heard', log.value);
    }
  } catch (e) {}
}
/* Hearts follow the account. A heart taken away on one device is taken away on the others; one given while signed out is added. */
const row = ([id, x]) => ({
  song: id,
  title: (x.t || '').slice(0, 200),
  artist: (x.a || '').slice(0, 200),
  art: (x.art || '').slice(0, 200) || null,
  genres: (x.g || []).slice(0, 3),
  at: new Date(x.at || Date.now()).toISOString(),
});
hooks.love = async (id, on) => {
  const { user, sb } = await import('./account.js');
  if (!user.value) {
    return;
  }
  try {
    if (on) {
      await sb.upsert('loves', [row([id, loved.value[id]])], 'user_id,song');
      if (loved.value[id]) loved.value = { ...loved.value, [id]: { ...loved.value[id], r: 1 } };
    } else await sb.remove('loves', 'song=eq.' + id);
  } catch (e) {
    if (!on) put('unloved', [...get('unloved', []), id].slice(-200));
  }
};
let pulling = null;
export const pullLoves = () =>
  (pulling ||= pullLoves1().finally(() => {
    pulling = null;
  }));
async function pullLoves1() {
  const { user, sb } = await import('./account.js');
  if (!user.value) return;
  const t0 = Date.now();
  try {
    const off = get('unloved', []);
    if (off.length) {
      await sb.remove('loves', `song=in.(${off.join(',')})`);
      put('unloved', []);
    }
    const R = (await sb.select('loves', 'select=song,title,artist,art,genres,at&order=at.desc&limit=5000')) || [],
      there = new Map(R.map(r => [r.song, r])),
      L = { ...loved.value },
      fresh = [];
    for (const [id, x] of Object.entries(L))
      if (!there.has(id)) {
        if (x.r && x.at < t0) delete L[id];
        else {
          fresh.push([id, x]);
          L[id] = { ...x, r: 1 };
        }
      }
    for (const [id, r] of there)
      if (!L[id]?.r)
        L[id] = { at: +new Date(r.at), t: r.title, a: r.artist, art: r.art || '', g: r.genres || [], r: 1 };
    for (let i = 0; i < fresh.length; i += 200)
      await sb.upsert('loves', fresh.slice(i, i + 200).map(row), 'user_id,song');
    loved.value = L;
  } catch (e) {}
}
/* Trips made with the first version of the site (November and December 2026) are stamps too. They are only ever read. */
export const trips = signal(get('trips', []));
export async function pullTrips() {
  const { user, sb } = await import('./account.js');
  if (!user.value) {
    if (trips.value.length) {
      trips.value = [];
      put('trips', []);
    }
    return;
  }
  try {
    const R =
      (await sb.select(
        'trips',
        'select=kind,iso,gid,label,year,from_year,rating,note,created_at&order=created_at.desc&limit=1000',
      )) || [];
    trips.value = R.map(r => ({
      k: r.kind,
      p: (r.iso || '').toUpperCase(),
      g: r.gid || '',
      l: r.label || '',
      y: r.year,
      y0: r.from_year,
      v: r.rating,
      note: r.note || '',
      at: +new Date(r.created_at),
    }));
    put('trips', trips.value);
  } catch (e) {}
}
export const stats = computed(() => {
  const L = log.value,
    places = new Map(),
    years = new Map(),
    days = new Set(),
    songs = new Set();
  for (const r of L) {
    songs.add(r.s);
    days.add(new Date(r.at).toDateString());
    if (r.p) {
      const o = places.get(r.p) || { p: r.p, n: 0, first: r.at, last: 0, years: new Map() };
      o.n++;
      o.first = Math.min(o.first, r.at);
      o.last = Math.max(o.last, r.at);
      if (r.y) o.years.set(r.y, (o.years.get(r.y) || 0) + 1);
      places.set(r.p, o);
    }
    if (r.y) years.set(r.y, (years.get(r.y) || 0) + 1);
  }
  for (const t of trips.value)
    if (/^[A-Z]{2}$/.test(t.p)) {
      const o = places.get(t.p) || { p: t.p, n: 0, first: t.at, last: 0, years: new Map() };
      o.first = Math.min(o.first, t.at);
      o.last = Math.max(o.last, t.at);
      if (t.y > 0 && !o.years.size) o.years.set(t.y, 0);
      places.set(t.p, o);
    }
  return {
    songs: songs.size,
    plays: L.length,
    places: [...places.values()].sort((a, b) => b.last - a.last),
    years,
    days: days.size,
  };
});
export function forget() {
  log.value = [];
  put('heard', []);
  pending = [];
  put('heardq', []);
}
