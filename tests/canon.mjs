/* How many of the songs in tests/canon.txt the site finds, and how many stand among the artist's twenty best known.
   node tests/canon.mjs [list]     "list" also prints every song that is not found */
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { Shelf } from '../src/worker/shelf.js';
import { fold, bucket } from '../src/shared/model.js';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const version = readdirSync(ROOT + '/dist/d')[0];
const read = p => readFileSync(`${ROOT}/dist/d/${version}/${p}`, 'utf8');
/* the library as the Worker sees it, read from disk */
const text = p => {
  try {
    return read(p);
  } catch (e) {
    return null;
  }
};
const files = {
  texts: async L => L.map(text),
  records: async (kind, ids) =>
    ids.map(i => {
      const r = JSON.parse(text(`${kind}/${bucket(i)}.json`) || '{}')[i];
      return r ? JSON.stringify(r) : null;
    }),
};
const ASSETS = { fetch: async r => new Response(text(new URL(r.url).pathname.split('/').slice(3).join('/'))) };
const shelf = new Shelf({ ASSETS }, files);
await shelf.core();

let group = '',
  found = 0,
  high = 0,
  sound = 0,
  n = 0;
const miss = [],
  low = [],
  by = {};
for (const line of readFileSync(ROOT + '/tests/canon.txt', 'utf8').split('\n')) {
  if (line.startsWith('## ')) group = line.slice(3);
  if (!line.trim() || line.startsWith('#')) continue;
  n++;
  const o = (by[group] ||= { n: 0, found: 0 });
  o.n++;
  const s = await shelf.resolve(line);
  if (!s) {
    miss.push(`${group}: ${line}`);
    continue;
  }
  found++;
  o.found++;
  if (s.prev || s.dz) sound++;
  let rank = 99;
  for (const id of s.aids) {
    const a = await shelf.artist(id);
    const i = a ? a.songs.findIndex(x => x.id === s.id) : -1;
    if (i >= 0) rank = Math.min(rank, i);
  }
  if (rank < 20) high++;
  else low.push(`${line}: number ${rank + 1} of the artist`);
}
/* What is not there must not be mistaken for something else. */
const wrong = [];
for (const q of [
  'The Beatles - Blue June Morning',
  'Chet Baker - Dancing Queen',
  'Serge Gainsbourg - Angel',
  'Josephine Baker - Bohemian Rhapsody',
  'U2 - Tree of Hearts',
  'Nobody Real - Yesterday',
  'ABBA - Hotel California',
  'Frank Sinatra - Purple Haze',
  'Miles Davis - Song for My Father',
  'Julio Iglesias - La Bamba',
]) {
  const s = await shelf.resolve(q);
  if (s) wrong.push(`${q} gave ${s.title} by ${s.artist}`);
}
const pct = (a, b) => Math.round((100 * a) / b) + '%';
if (process.argv[2] === 'list') {
  console.log(miss.join('\n'));
  console.log('\nfound, but low:\n' + low.join('\n'));
  console.log(
    Object.entries(by)
      .map(([k, o]) => `${pct(o.found, o.n).padStart(5)}  ${k}`)
      .join('\n'),
  );
}
console.log(
  `${found} of ${n} expected songs found (${pct(found, n)}), ${pct(sound, found)} of them with sound, ${pct(high, found)} among the artist's twenty best known`,
);
if (wrong.length) console.log('mistaken for another song: ' + wrong.join('; '));
process.exitCode = found / n >= 0.95 && !wrong.length ? 0 : 1;
void fold;
