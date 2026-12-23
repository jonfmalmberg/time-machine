/* The library as the page sees it: small files, fetched when a screen needs them and kept for the visit. */
import { signal } from '@preact/signals';
import { song, fold } from '../../shared/model.js';
const BASE = '/d/' + __DATA__ + '/';
const files = new Map();
export function load(path){
  if(!files.has(path)) files.set(path, fetch(BASE + path).then(r => r.ok ? r.json() : null).catch(e => { files.delete(path); throw e; }));
  return files.get(path); }
export const core = signal(null);
export const songs = new Map();
export function keep(s){ const o = songs.get(s.id); if(o){ for(const k in s) if(s[k] && !o[k]) o[k] = s[k]; return o; } songs.set(s.id, s); return s; }
export const unpack = L => (L || []).map(t => keep(song(t)));

export async function start(){
  const c = await load('core.json');
  c.cty = Object.fromEntries(c.countries.map((r, i) => [r[0], { id: r[0], name: r[1], region: r[2], lat: r[3], lon: r[4], n: r[5], years: r[6], i, the: r[7] || '', zoom: r[8] || 0 }]));
  c.gen = Object.fromEntries(c.genres.map(r => [r[0], { id: r[0], name: r[1], family: r[2], began: r[3], ended: r[4], lat: r[5], lon: r[6], where: r[7], cc: r[8], parents: r[9] || [], n: r[10], tier: r[11], pop: r[12], sound: r[13] || '', alias: r[14] || '', kids: [] }]));
  for(const g of Object.values(c.gen)) for(const p of g.parents) if(c.gen[p]) c.gen[p].kids.push(g.id);
  c.fam = Object.fromEntries(c.families.map(r => [r[0], { id: r[0], name: r[1], color: r[2] }]));
  core.value = c; return c; }

export const country = iso => core.value?.cty[iso];
export const genre = id => core.value?.gen[id];
export const place = iso => { const c = country(iso); return c ? c.name : iso; };
/* "in the Netherlands", "in Japan" */
export const inPlace = iso => { const c = country(iso); return c ? (c.the ? 'the ' : '') + c.name : iso; };
/* how much there is to hear in a country in a year, 0 to 9 */
export const heat = (iso, y) => { const c = country(iso); if(!c || !c.years) return 0; const k = y - core.value.y0; return k >= 0 && k < c.years.length ? +c.years[k] : 0; };

const decades = new Map();
export function decade(iso, d){ const k = iso + d; if(!decades.has(k)) decades.set(k, load(`c/${iso}/${d}.json`).then(j => { if(j) for(const t of j.s) keep(song(t)); return j; })); return decades.get(k); }

const bucket = id => { let h = 0; for(let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0; return (h % 512).toString(36).padStart(2, '0'); };
export async function songInfo(id){ const b = await load('s/' + bucket(id) + '.json'); const r = b && b[id]; if(!r) return null; const s = keep(song(r.t)); return { ...r, song: s }; }
export async function artistInfo(id){ const b = await load('a/' + bucket(id) + '.json'); const r = b && b[id]; if(!r) return null; return { ...r, songs: unpack(r.s) }; }
export async function genreInfo(id){ const g = await load('g/' + id + '.json'); return g ? { ...g, all: unpack(g.s) } : null; }

/* The whole library in columns, best known first, fetched once when search or the library is opened. Artwork and sound
   addresses come separately, a thousand songs at a time, when a row is about to be seen. */
export const lib = signal(null);
export const tick = signal(0);           // goes up when more artwork has arrived
let libP = null;
export function library(){ return libP || (libP = load('lib.json').then(j => { const L = buildLib(j); lib.value = L; return L; })); }
const chunks = new Map();
function chunk(L, n){ if(chunks.has(n)) return; chunks.set(n, load('m/' + n + '.json').then(M => { if(!M) return; M.forEach((m, k) => { const i = n * 1000 + k; L.art[i] = m[0]; const s = songs.get(L.ids[i]); if(s && s.thin){ s.art = s.art || m[0]; s.prev = m[1]; s.dz = m[2]; s.yt = m[3]; s.thin = false; } L.med[i] = m; }); tick.value++; })); }
export function buildLib(j){
  const ids = j.id.split(' '), title = j.title.split('\n'), an = j.artist.split('\n'), alat = j.alias.split('\n'), aid = j.aid.split(' '), rom = j.rom.split('\n');
  const L = { n: ids.length, ids, title, by: j.by, year: j.year, gen: j.gen, genres: j.genres, pop: j.pop, cc: j.cc, ccs: j.ccs, art: [], med: [], artists: { n: an.length, id: aid, name: an, alias: alat, cc: j.acc, count: j.acount, top: j.atop, song: new Int32Array(an.length).fill(-1) } };
  L.hayT = title.map((t, i) => fold(t) + (rom[i] ? ' ' + rom[i] : ''));
  L.hayA = an.map((t, i) => fold(t) + (alat[i] ? ' ' + fold(alat[i]) : ''));
  for(let i = 0; i < L.n; i++){ const a = L.by[i][0]; if(a != null && L.artists.song[a] < 0) L.artists.song[a] = i; }
  L.at = new Map(); ids.forEach((d, i) => L.at.set(d, i));
  L.row = i => { const m = L.med[i], o = songs.get(ids[i]) || keep({ id: ids[i], title: title[i], artist: j.by[i].map(k => an[k]).join(', '), aids: j.by[i].map(k => aid[k]), year: j.year[i], genres: j.gen[i].map(k => j.genres[k]), art: '', prev: '', dz: 0, yt: '', pop: j.pop[i], cc: j.ccs[j.cc[i]] || '', thin: true }); if(o.thin){ if(m){ o.art = o.art || m[0]; o.prev = m[1]; o.dz = m[2]; o.yt = m[3]; o.thin = false; } else chunk(L, Math.floor(i / 1000)); } return o; };
  L.pic = i => { const m = L.med[i]; if(m) return m[0]; if(i >= 0) chunk(L, Math.floor(i / 1000)); return ''; };
  return L; }
/* A row from the library index may have no sound address yet; the song's own file has. */
export async function fill(s){ if(!s.thin) return s; const L = lib.value, i = L?.at.get(s.id); if(i != null){ chunk(L, Math.floor(i / 1000)); await chunks.get(Math.floor(i / 1000)); L.row(i); return s; } const r = await songInfo(s.id); if(r){ s.thin = false; for(const k of ['art', 'prev', 'dz', 'yt']) s[k] = s[k] || r.song[k]; } return s; }

export function searchLib(q, { songs: ns = 30, artists: na = 12 } = {}){
  const L = lib.value, f = fold(q); if(!L || !f) return { songs: [], artists: [] };
  const words = f.split(' '), hit = h => { for(const w of words){ const i = h.indexOf(w); if(i < 0 || (w.length < 3 && i > 0 && h[i - 1] !== ' ')) return 0; } return h === f ? 4 : h.startsWith(f) ? 3 : (' ' + h).includes(' ' + f) ? 2 : 1; };
  const A = []; for(let i = 0; i < L.artists.n; i++){ const s = hit(L.hayA[i]); if(s) A.push([i, s * 40 + L.artists.count[i] ** .5 * 3 + (L.artists.top[i] || 0) * .6]); } A.sort((a, b) => b[1] - a[1]);
  const aset = new Map(A.slice(0, 40).map((x, k) => [x[0], 40 - k])), S = [];
  for(let i = 0; i < L.n; i++){ const s = hit(L.hayT[i]); let v = s ? s * 30 + L.pop[i] : 0;
    if(!v && L.by[i].some(a => aset.has(a))) v = 12 + L.pop[i] * .8;
    if(!v && words.length > 1){ const both = L.hayT[i] + ' ' + L.by[i].map(a => L.hayA[a]).join(' '); if(hit(both)) v = 60 + L.pop[i]; }
    if(v) S.push([i, v]); }
  S.sort((a, b) => b[1] - a[1]);
  return { songs: S.slice(0, ns).map(x => L.row(x[0])), artists: A.slice(0, na).map(([i]) => ({ id: L.artists.id[i], name: L.artists.name[i], alias: L.artists.alias[i], cc: L.ccs[L.artists.cc[i]] || '', n: L.artists.count[i], pic: L.artists.song[i] })) }; }
