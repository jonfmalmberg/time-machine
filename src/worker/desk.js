/* The desk answers outside agents and searches. It keeps the library in memory between calls, which a plain Worker on the
   free plan has no processor time for. */
import { fits, tally } from './budget.js';
import { DurableObject } from 'cloudflare:workers';
import { Shelf } from './shelf.js';
import { mcp } from './mcp.js';
import { rpc, suggest } from './room.js';
import * as Ear from '../shared/ear.js';
import { line as row } from '../shared/cook.js';
export class Desk extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.shelf = new Shelf(env, ctx.exports.Files);
    this.hits = new Map();
    this.people = new Map(); // key of a connected agent -> {at, who}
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
      return mcp(request, this.shelf, {
        ...pick(this.env),
        SITE: request.headers.get('X-Site'),
        who: k => this.person(k),
      });
    }
    return new Response('Not found', { status: 404 });
  }
  /* The person an agent's key belongs to: {handle}, null when the key is no good or no good any more, undefined when the accounts database
     does not answer. What it said is believed for two minutes. */
  async person(k) {
    const o = this.people.get(k);
    if (o && Date.now() - o.at < 12e4) return o.who;
    try {
      const r = await rpc(this.env, 'connect_who', { access: k });
      if (!r.ok) return undefined;
      const who = await r.json();
      if (this.people.size > 2000) this.people.clear();
      this.people.set(k, { at: Date.now(), who });
      return who;
    } catch (e) {
      return undefined;
    }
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
        const s = await this.shelf.resolve(r),
          x = s && (await this.shelf.song(s.id));
        return x && s.other ? { ...x, other: s.other } : x; // `other`: not the recording that was named
      }),
    );
  }
  async byArtist(name, o) {
    await this.shelf.core();
    return this.shelf.byArtist(name, o);
  }
  async near(ref, n) {
    await this.shelf.core();
    return this.shelf.near(ref, n);
  }
  /* Well known songs that have one of these words in the title, for a list about a subject. */
  /* The first round by ear (shared/ear.js): the stages of a life, each with songs to say yes or no to; or, for one `stage`, more songs around the
     ones that were theirs. `yes` and `no` are [[song, year]], `seen` the songs that were shown. */
  async ear(b) {
    const K = this.shelf.kitchen;
    await this.shelf.core();
    const o = K.plan({ kind: 'life', born: b.born, legs: b.legs, length: 40, taste: 'known' });
    if (!o.legs?.length) return { stages: [] };
    const S = Ear.stages(K, o),
      out = L => L.map(x => ({ s: row(x).s, y: x.y })),
      /* after their thirties, and for those who came from elsewhere, what was heard around them stands beside what they brought along */
      pool = async c => {
        const A = await K.widePool(c, o, 12);
        if (c.from - o.born < 34 && c.place === o.legs[0].place) return A;
        const B = await K.pool({ place: c.place, city: c.city, from: c.from, to: c.to }, { ...o, born: 0 }),
          L = [],
          had = new Set();
        for (let i = 0; i < Math.max(A.length, B.length) && L.length < 400; i++)
          for (const x of [A[i], B[i]]) if (x && !had.has(x.s.id)) (had.add(x.s.id), L.push(x));
        return L;
      };
    if (b.stage) {
      const c = S.find(c => c.id === b.stage),
        heard = async L =>
          this.shelf.inCompany(
            (await this.shelf.songs((L || []).slice(0, 60).map(x => String(x[0]))))
              .map((r, i) => r && { ...r.song, y: +L[i][1] || r.song.year })
              .filter(Boolean),
          );
      if (!c) return { songs: [] };
      const near = L => L.filter(x => x.y >= c.from - 12 && x.y <= c.to + 12),
        yes = near(await heard(b.yes)),
        no = near(await heard(b.no));
      return { songs: out(Ear.ask(K, await pool(c), Ear.MORE, { yes, no, not: new Set(b.seen || []) })) };
    }
    const not = new Set(),
      stages = [];
    for (const c of S) {
      const L = Ear.ask(K, await pool(c), Ear.EACH, { not });
      L.forEach(x => not.add(x.s.id));
      if (L.length > 2) stages.push({ ...c, songs: out(L) });
    }
    if (b.among?.length) await this.mixIn(b, stages, not, o);
    return { stages };
  }
  /* A playlist by several people (shared/both.js): into every stage go up to two songs that the others said yes to, if they were known there too,
     so that what two have in common can come to light. They stand anywhere among the rest. */
  async mixIn(b, stages, not, o) {
    const R = await this.shelf.songs(b.among.slice(0, 200).map(x => String(x[0]))),
      F = R.map((r, i) => r && { s: r.song, t: r.t, y: +b.among[i][1] || r.song.year }).filter(
        x => x && !not.has(x.s.id),
      );
    for (const c of stages) {
      const here = new Set((await this.shelf.kitchen.widePool(c, o, 12)).map(x => x.s.id)),
        far = x => Math.max(0, c.from - x.y),
        L = F.filter(
          x => !not.has(x.s.id) && x.y <= c.to && (x.s.year || 0) <= c.to && (here.has(x.s.id) || x.s.pop >= 78),
        ).sort((u, v) => far(u) - far(v) || here.has(v.s.id) - here.has(u.s.id) || v.s.pop - u.s.pop);
      for (const x of L.slice(0, 2)) {
        not.add(x.s.id);
        c.songs.splice(Math.floor(Math.random() * (c.songs.length + 1)), 0, { s: row(x).s, y: Math.max(x.y, c.from) });
      }
    }
  }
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
      if (h && !h.other) return { have: h.id };
      const x = await this.shelf.outside(s.artist, s.title, s.place);
      L.push({ ...s, ap: x?.ap, year: s.year || x?.year });
    }
    return { ok: (await suggest(this.env, L, who || 'visitor')) > 0 };
  }
}
const pick = e => ({ ROOMS: e.ROOMS, PARTIES: e.PARTIES, ASSETS: e.ASSETS, DB_URL: e.DB_URL, DB_KEY: e.DB_KEY });
