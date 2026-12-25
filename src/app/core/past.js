/* What somebody listened to before they came here, out of the file their music service gave them. The file is opened, read and forgotten on this
   device; what stays, on this device too, is which songs they played most in each year. Nothing of it is sent anywhere. */
import { computed } from '@preact/signals';
import { Plays, readerOf } from '../../shared/plays.js';
import { fold, forms } from '../../shared/model.js';
import { library, lib } from './data.js';
import { saved } from './store.js';

export const past = saved('past', null); // {from: [services], at, years: {2016: {n: plays, top: [[artist, title, plays, song's number or '']]}}}
export const years = computed(() => Object.keys(past.value?.years || {}).map(Number));
export const forget = () => (past.value = null);
/* Where it is from, and which years it covers: "Spotify, 2012 to 2026". */
export const spanOf = () => {
  const Y = years.value;
  return `${past.value.from.join(', ')}, ${Y[0]}${Y.length > 1 ? ` to ${Y.at(-1)}` : ''}`;
};

/* ---- the file ---- */
/* The files inside a zip, read piece by piece: the list at its end first, then only the ones that are wanted. */
async function* inside(zip) {
  const tail = new DataView(await zip.slice(Math.max(0, zip.size - 66000)).arrayBuffer());
  let e = tail.byteLength - 22;
  while (e >= 0 && tail.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error('This zip file is not complete. Download it again.');
  const n = tail.getUint16(e + 10, true),
    from = tail.getUint32(e + 16, true),
    dir = new DataView(await zip.slice(from, from + tail.getUint32(e + 12, true)).arrayBuffer());
  for (let i = 0, p = 0; i < n && p + 46 <= dir.byteLength && dir.getUint32(p, true) === 0x02014b50; i++) {
    const packed = dir.getUint16(p + 10, true) === 8,
      size = dir.getUint32(p + 20, true),
      nl = dir.getUint16(p + 28, true),
      at = dir.getUint32(p + 42, true),
      name = new TextDecoder().decode(new Uint8Array(dir.buffer, p + 46, nl));
    p += 46 + nl + dir.getUint16(p + 30, true) + dir.getUint16(p + 32, true);
    yield {
      name,
      async open() {
        const h = new DataView(await zip.slice(at, at + 30).arrayBuffer()),
          a = at + 30 + h.getUint16(26, true) + h.getUint16(28, true),
          b = zip.slice(a, a + size);
        return packed ? new Response(b.stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob() : b;
      },
    };
  }
}
async function walk(name, blob, P, tell, deep = 0) {
  if (/\.zip$/i.test(name)) {
    let any = false;
    if (deep < 3)
      for await (const f of inside(blob))
        if (/\.zip$/i.test(f.name) || readerOf(f.name))
          any = (await walk(f.name, await f.open(), P, tell, deep + 1)) || any;
    return any;
  }
  if (!readerOf(name)) return false;
  tell(name.split('/').at(-1));
  await new Promise(ok => setTimeout(ok)); // so that the page can say what it is reading
  return P.read(name, await blob.text());
}
/* Reads files as they were downloaded, zipped or not. Answers with how many years are in them. */
export async function readFiles(files, tell = () => {}) {
  const P = new Plays();
  let any = false;
  for (const f of files) any = (await walk(f.name, f, P, tell)) || any;
  if (!any) throw new Error('No listening history was found in there.');
  tell('Looking for the songs in the library');
  const H = P.sum();
  await find(H);
  past.value = { ...H, at: Date.now() };
  return Object.keys(H.years).length;
}

/* ---- the same songs in the library ---- */
/* Titles are compared folded, with what stands in brackets and without, and one of the artists has to be the same. The library is on the
   device for this, so no name leaves it. */
async function find(H) {
  const want = new Map();
  for (const Y of Object.values(H.years))
    for (const r of Y.top) {
      const names = r[0]
        .split(/\s*(?:,|&| feat\.? | x | and )\s*/i)
        .concat(r[0])
        .map(fold);
      for (const t of forms(r[1])) {
        if (!want.has(t)) want.set(t, []);
        want.get(t).push({ r, names });
      }
    }
  await library(true);
  const L = lib.value;
  const best = new Map();
  for (let i = 0; i < L.n; i++) {
    if (i && i % 40000 === 0) await new Promise(ok => setTimeout(ok));
    const h = L.hayT[i],
      W =
        want.get(h) ||
        (/[^\x20-\x7e]/.test(L.title[i]) || /[([]| [-–] /.test(L.title[i])
          ? forms(L.title[i])
              .map(t => want.get(t))
              .find(Boolean)
          : null);
    if (!W) continue;
    const by = L.by[i].map(k => ' ' + L.hayA[k] + ' ');
    for (const w of W)
      if (w.names.some(n => n && by.some(b => b.includes(' ' + n + ' ')))) {
        const o = best.get(w.r);
        if (o === undefined || L.pop[i] > L.pop[o]) best.set(w.r, i);
      }
  }
  for (const [r, i] of best) r[3] = L.ids[i];
  for (const Y of Object.values(H.years)) Y.top = Y.top.map(r => [r[0], r[1], r[2], r[3] || '']);
}
/* The songs of some years that the library has, the most played first: [{id, y, n}]. */
export function played(from, to, most = 60) {
  const M = new Map();
  for (const y of years.value)
    if (y >= from && y <= to)
      for (const [, , n, id] of past.value.years[y].top) {
        if (!id) continue;
        const o = M.get(id);
        if (!o || n > o.n) M.set(id, { id, y, n: n + (o?.n || 0) });
        else o.n += n;
      }
  return [...M.values()].sort((a, b) => b.n - a.n).slice(0, most);
}
