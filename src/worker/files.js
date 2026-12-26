/* Reads the library's files, and asks Apple and Deezer, for desks and rooms. On the free plan one piece of work may open fifty
   addresses, and a desk that answers forty searches at once does all of them on one allowance. Every call here is a piece of work of
   its own, with an allowance of its own. So callers split what they need into parts (shelf.js)
   and ask as often as they like. */
import { WorkerEntrypoint } from 'cloudflare:workers';
import { DATA } from './generated.js';
import { outside } from './outside.js';
import { releases } from './releases.js';
import { bucket } from '../shared/model.js';
export class Files extends WorkerEntrypoint {
  async #read(p) {
    const r = await this.env.ASSETS.fetch(new Request(`https://site/d/${DATA}/${p}`));
    if (r.ok) return r.text();
    if (r.status === 404) return null;
    throw new Error(`${p}: ${r.status}`);
  }
  /* The text of each file, null where there is none. */
  texts(paths) {
    return Promise.all(paths.map(p => this.#read(p)));
  }
  /* Songs ("s") or artists ("a") by key, each as its own piece of text. A file has one record a line, so only what is asked for is cut
     out and sent. */
  records(kind, ids) {
    const T = new Map();
    for (const i of ids) if (!T.has(bucket(i))) T.set(bucket(i), this.#read(`${kind}/${bucket(i)}.json`));
    return Promise.all(
      ids.map(async i => {
        const t = (await T.get(bucket(i))) || '',
          key = `\n"${i}":`,
          a = t.indexOf(key);
        return a < 0 ? null : t.slice(a + key.length, t.indexOf('\n', a + 1)).replace(/,$/, '');
      }),
    );
  }
  outside(L) {
    return Promise.all(L.map(x => outside(x.artist, x.title, x.cc)));
  }
  releases(ids, cc) {
    return releases(ids, cc);
  }
}
