/* The passport: what this person has actually heard. A song counts after eight seconds.
   Kept in this browser; when signed in, also in the database, so it follows them to another device. */
import { signal, computed } from '@preact/signals';
import { get, put } from './store.js';
export const log = signal(get('heard', []));            // newest first: {s, t, a, art, p, y, at}
let pending = get('heardq', []), timer = 0;
export function heard(s, ctx){
  const p = ctx?.iso || s.cc || '', y = ctx?.year || s.year || 0, L = log.value; if(L[0]?.s === s.id && Date.now() - L[0].at < 6e4) return;
  const r = { s: s.id, t: s.title, a: s.artist, art: s.art || '', p, y, at: Date.now() }; log.value = [r, ...L].slice(0, 3000); put('heard', log.value);
  pending.push(r); pending = pending.slice(-500); put('heardq', pending); clearTimeout(timer); timer = setTimeout(sync, 5000); }
export async function sync(){ const { user, sb } = await import('./account.js'); if(!user.value || !pending.length) return; const L = pending.slice(0, 200);
  try{ await sb.insert('plays', L.map(r => ({ song: r.s, title: r.t.slice(0, 200), artist: r.a.slice(0, 200), art: r.art.slice(0, 200) || null, place: r.p || null, year: r.y || null, at: new Date(r.at).toISOString() }))); pending = pending.slice(L.length); put('heardq', pending); if(pending.length) sync(); }catch(e){} }
/* On a new device the history comes back from the database. */
export async function pull(){ const { user, sb } = await import('./account.js'); if(!user.value) return; try{ await sync(); const R = await sb.select('plays', 'select=song,title,artist,art,place,year,at&order=at.desc&limit=3000'); if(!R) return;
  const have = new Set(log.value.map(r => r.s + Math.round(r.at / 1000))), add = R.map(r => ({ s: r.song, t: r.title, a: r.artist, art: r.art || '', p: r.place || '', y: r.year || 0, at: +new Date(r.at) })).filter(r => !have.has(r.s + Math.round(r.at / 1000)));
  if(add.length){ log.value = [...log.value, ...add].sort((a, b) => b.at - a.at).slice(0, 3000); put('heard', log.value); } }catch(e){} }
export const stats = computed(() => { const L = log.value, places = new Map(), years = new Map(), days = new Set(), songs = new Set();
  for(const r of L){ songs.add(r.s); days.add(new Date(r.at).toDateString()); if(r.p){ const o = places.get(r.p) || { p: r.p, n: 0, first: r.at, last: 0, years: new Map() }; o.n++; o.first = Math.min(o.first, r.at); o.last = Math.max(o.last, r.at); if(r.y) o.years.set(r.y, (o.years.get(r.y) || 0) + 1); places.set(r.p, o); } if(r.y) years.set(r.y, (years.get(r.y) || 0) + 1); }
  return { songs: songs.size, plays: L.length, places: [...places.values()].sort((a, b) => b.last - a.last), years, days: days.size }; });
export function forget(){ log.value = []; put('heard', []); pending = []; put('heardq', []); }
