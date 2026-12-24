/* The desk answers outside agents and searches. It keeps the library in memory between calls, which a plain Worker on the
   free plan has no processor time for. */
import { fits, tally } from './budget.js';
import { DurableObject } from 'cloudflare:workers';
import { Shelf } from './shelf.js';
import { mcp } from './mcp.js';
import { suggest } from './room.js';
export class Desk extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.shelf = new Shelf(env, ctx.exports.Files);
    this.hits = new Map();
  }
  /* A plain limit per caller, so one visitor cannot use up the day for everyone. */
  allow(key, max, ms) {
    const now = Date.now(),
      o = this.hits.get(key);
    if (!o || now - o.t > ms) {
      if (this.hits.size > 5000) this.hits.clear();
      this.hits.set(key, { t: now, n: 1 });
      return true;
    }
    return ++o.n <= max;
  }
  may(key, max, ms) {
    return this.allow(key, max, ms);
  }
  /* The model's units of the last 24 hours: n more are written down, and what they come to is the answer. */
  async book(n = 0) {
    const { L, sum } = tally(await this.ctx.storage.get('units'), Math.floor(Date.now() / 36e5), n);
    if (n) await this.ctx.storage.put('units', L);
    return sum;
  }
  /* Holds n units for a list about to be made, if the day still has them. */
  async take(n) {
    if (!fits(await this.book(), n, this.env.AI_DAY)) return false;
    await this.book(n);
    return true;
  }
  async fetch(request) {
    const url = new URL(request.url),
      who = request.headers.get('X-Who') || '';
    if (url.pathname === '/mcp') {
      if (!this.allow('m' + who, 1500, 6e5))
        return Response.json(
          { jsonrpc: '2.0', id: null, error: { code: -32000, message: 'Too many calls. Wait a few minutes.' } },
          { status: 429, headers: { 'Access-Control-Allow-Origin': '*' } },
        );
      return mcp(request, this.shelf, { ...pick(this.env), SITE: request.headers.get('X-Site') });
    }
    return new Response('Not found', { status: 404 });
  }
  /* What the page asks when a search goes deeper than the songs it holds. */
  async find(q) {
    await this.shelf.core();
    return (await this.shelf.find(q, { limit: 40 })).map(r => r.t);
  }
  /* What rooms ask. */
  async resolveAll(refs) {
    await this.shelf.core();
    return Promise.all(
      refs.slice(0, 24).map(async r => {
        const s = await this.shelf.resolve(r);
        return s ? this.shelf.song(s.id) : null;
      }),
    );
  }
  async byArtist(name, o) {
    await this.shelf.core();
    return this.shelf.byArtist(name, o);
  }
  /* Well known songs that have one of these words in the title, for a list about a subject. */
  async titled(words) {
    await this.shelf.core();
    const L = new Map();
    for (const w of words)
      for (const l of await this.shelf.lines(w, { limit: 900, known: true }))
        if (l.forms.some(f => (' ' + f + ' ').includes(' ' + w + ' '))) L.set(l.id, l);
    const best = [...L.values()].sort((a, b) => b.pop - a.pop).slice(0, 160);
    return (await this.shelf.songs(best.map(l => l.id))).filter(Boolean);
  }
  async missing(items, who) {
    const L = [];
    await this.shelf.core();
    for (const s of items.slice(0, 5)) {
      const h = await this.shelf.resolve(`${s.artist} - ${s.title}`);
      if (h) return { have: h.id };
      const x = await this.shelf.outside(s.artist, s.title, s.place);
      L.push({ ...s, ap: x?.ap, year: s.year || x?.year });
    }
    return { ok: (await suggest(this.env, L, who || 'visitor')) > 0 };
  }
}
const pick = e => ({ ROOMS: e.ROOMS, ASSETS: e.ASSETS, DB_URL: e.DB_URL, DB_KEY: e.DB_KEY });
