/* A room is one playlist: the person it is for, its chapters and songs, what the listener thinks of each, and the
   conversation about it. The agent that comes with the site works here; an agent from outside works on it through /mcp.
   Whoever holds the playlist's key is its maker. Others who have the address may do what the maker lets them, and never see what was asked
   or said. */
import { DurableObject } from 'cloudflare:workers';
import { DATA } from './generated.js';
import { RemoteShelf } from './shelf.js';
import {
  bump,
  called,
  chapter,
  compose,
  elsewhere,
  flow,
  line,
  plainly,
  plan,
  polish,
  revise,
  reviseByRule,
  short,
  title,
  wishes,
} from './agent.js';
import { newKey } from './ids.js';
import { script, seal } from '../shared/host.js';
import { dances, note, whoIn } from '../shared/cook.js';
import { carried, fit } from '../shared/flow.js';
import { MOST, both, names } from '../shared/both.js';
import { fold, song, NOW, WORDS } from '../shared/model.js';
const S = (v, n) =>
  String(v ?? '')
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
    .trim()
    .slice(0, n);
const MAX = 120,
  TALK = 600; // letters a host may say before a song, and half as many again before a section: about forty seconds

const FIRST = 'Here is a first version. Listen, and mark what does not fit.',
  BY_RULE = why =>
    `${why === 'allowance' ? 'My daily allowance for thinking is used up' : 'I could not think this one through just now'}, so this list was made by rule: well known songs in the styles that suit it, laid out by how lively each recording is. Mark what does not fit, or ask again ${why === 'allowance' ? 'tomorrow' : 'in a few minutes'} for a list with more thought in it.`;
const BESIDE = (why, L) =>
  `${why === 'allowance' ? 'My daily allowance for thinking is used up' : 'I could not think this one through just now'}, so this list was made by rule: a few songs by ${names(L)}, and more by those whom people put into the same playlists. Mark what does not fit.`;
const THEIRS = (why, L) =>
  `The best known songs by ${names(L)}, in the order they came out. Mark what does not fit, or say what else you want to hear.`;
const LOST = (why, by) =>
  `${why === 'allowance' ? 'My daily allowance for thinking is used up, and by' : 'I could not think this one through just now, and by'} rule alone I cannot tell what this should sound like. These are ${by === 'loved' ? 'close to the songs you have loved here' : 'well known songs from many places'}. Say a style, a place, a mood or what it is for, and I will change them.`;
/* What each may do. A playlist from before 24 December 2026 has no key: whoever has its address counts as its maker, as it was then. */
const GUEST = 1, // may listen
  FRIEND = 2, // may listen, mark and change
  MAKER = 3,
  MAY = {
    read: GUEST,
    mark: FRIEND,
    review: FRIEND,
    edit: FRIEND,
    order: FRIEND,
    voice: GUEST,
    record: FRIEND,
    host: FRIEND,
    waitReview: FRIEND,
    hand: MAKER,
    ear: MAKER,
    round: FRIEND,
    enter: FRIEND,
    together: FRIEND,
    share: MAKER,
    wipe: MAKER,
  };
/* What a list may cost at most, in units of the model's allowance. It is taken before the work starts, and what was not used goes back. */
const HOLD = 600;
export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.waiting = new Set();
    ctx.blockConcurrencyWhile(async () => {
      this.doc = (await ctx.storage.get('doc')) || null;
    });
    try {
      ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
    } catch (e) {}
  }
  get shelf() {
    return (this._s ||= new RemoteShelf(this.env, this.ctx.exports.Files));
  }
  /* The model, with a meter: what each playlist cost is kept with it. */
  get ai() {
    return (this._a ||= { AI: this.env.MODEL ? elsewhere(this.env.MODEL) : this.env.AI, meter: { n: 0 } });
  }
  spent() {
    const n = this.ai.meter.n;
    this.ai.meter.n = 0;
    this.used += n;
    if (n) this.doc.cost = Math.round((this.doc.cost || 0) + n);
    if (this.ai.meter.why) this.doc.why = this.ai.meter.why;
    else delete this.doc.why;
  }
  async save(quiet) {
    const d = this.doc;
    d.at = Date.now();
    d.v++;
    await this.ctx.storage.put('doc', d);
    if (!quiet) this.tell({ t: 'doc', doc: d });
  }
  tell(m) {
    const say = {};
    for (const w of this.ctx.getWebSockets())
      try {
        const n = this.level(w.deserializeAttachment()?.k);
        if (m.t === 'mark' && n < FRIEND) continue;
        say[n] ??= JSON.stringify(m.t !== 'doc' ? m : n ? { t: 'doc', doc: this.view(n) } : { t: 'shut' });
        w.send(say[n]);
      } catch (e) {}
  }
  /* An open page: its first word is its key. Pages from before keys say nothing and get what anyone gets. */
  async fetch(request) {
    if (request.headers.get('Upgrade') !== 'websocket')
      return new Response('Expected a live connection', { status: 426 });
    const [a, b] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(b);
    if (!new URL(request.url).searchParams.has('hello')) this.greet(b, '');
    return new Response(null, { status: 101, webSocket: a });
  }
  async greet(ws, k) {
    ws.serializeAttachment({ k: S(k, 16) });
    if (!this.doc) return;
    if (this.level(k)) await this.fresh();
    const n = this.level(k);
    ws.send(JSON.stringify(n ? { t: 'doc', doc: this.view(n) } : { t: 'shut' }));
  }
  webSocketMessage(ws, m) {
    try {
      m = JSON.parse(m);
      if (m.t === 'hello') this.greet(ws, m.k);
    } catch (e) {}
  }
  webSocketClose(ws, code) {
    try {
      ws.close(code === 1006 ? 1000 : code);
    } catch (e) {}
  }
  /* The library moves on after a list is made: a song gets a video, another sound, a better year. A list takes that over the first time it
     is opened after the library has changed. What an agent or the listener wrote stays, and so do songs the library does not have. */
  async fresh() {
    const d = this.doc;
    if (d.lib === DATA || !d.songs.length || !['ready', 'waiting'].includes(d.state)) return;
    d.lib = DATA;
    try {
      const R = await this.shelf.songs(d.songs.map(s => (/^(ap|dz)\d+$/.test(s.id) ? '' : s.id)));
      d.songs.forEach((s, i) => {
        if (R[i]) s.s = [s.id, ...R[i].t.slice(1)];
      });
      await this.ctx.storage.put('doc', d);
    } catch (e) {
      delete d.lib; // the next time, then
    }
  }
  /* ---- the one door for everything from outside: `k` is the key someone holds, `act` one of MAY ---- */
  async ask(k, act, ...a) {
    if (!this.doc) return { none: true };
    const n = this.level(k);
    if (n < MAY[act]) return { shut: true, sees: n > 0 };
    /* there is nothing to judge or to change yet while several people say which songs were theirs */
    if (this.doc.state === 'gather' && !['read', 'round', 'enter', 'together', 'share', 'wipe'].includes(act))
      return { v: { miss: [], added: 0, doc: this.view(n) } };
    if (act === 'read') await this.fresh();
    const v = act === 'read' ? null : await this[act](...a);
    return { v: v === null || v === this.doc ? this.view(n) : v?.doc ? { ...v, doc: this.view(n) } : v };
  }
  level(k) {
    const d = this.doc;
    if (!d) return 0;
    if (!d.key || k === d.key) return MAKER;
    return { edit: FRIEND, listen: GUEST }[d.open] || 0;
  }
  /* The playlist as one of them may see it. */
  view(n) {
    const { key, told, lib, two, ...d } = this.doc;
    /* While several people say which songs were theirs, nobody sees more of the others than their name, how many songs they have, and how many
       of all songs were chosen twice. */
    if (d.state === 'gather') {
      const by = new Map();
      for (const p of two) for (const [id] of p.yes) by.set(id, (by.get(id) || 0) + 1);
      return {
        ...d,
        may: n,
        kept: true,
        with: two.map(p => ({ name: p.name, n: p.yes.length })),
        same: [...by.values()].filter(x => x > 1).length,
      };
    }
    if (n === MAKER) {
      /* what was said by ear goes along in short, for another list that begins with it */
      const E = d.brief.ear,
        short = L => L.map(x => [x.id, x.y, x.t]);
      return {
        ...d,
        ...(E ? { brief: { ...d.brief, ear: { yes: short(E.yes), no: short(E.no) } } } : {}),
        may: n,
        kept: !!key,
      };
    }
    const S = n === FRIEND ? d.songs : d.songs.filter(s => !(d.marks[s.id]?.v < 0)),
      still = ({ note, talk, rec, ...x }) => x; // without what was written for the one it was made for
    return {
      id: d.id,
      v: d.v,
      title: d.title,
      for: d.for,
      agent: d.agent,
      guest: d.guest,
      state: n === FRIEND || !d.songs.length ? d.state : 'ready',
      made: d.made,
      at: d.at,
      rev: d.rev,
      open: d.open,
      chapters: d.bare ? d.chapters.map(still) : d.chapters,
      songs: d.bare ? S.map(still) : S,
      marks: n === FRIEND ? d.marks : {},
      log: d.with && n === FRIEND ? d.log : [], // of one made together everybody reads what was said
      with: d.with,
      gone: [],
      brief: {},
      may: n,
      kept: true,
    };
  }
  /* Who else may open it: nobody (''), anyone with the address to 'listen', or to 'edit' too. `bare` leaves the notes under the songs
     out for them. A playlist from before keys gets one now, and whoever sets this is its maker from here on. */
  async share({ open, bare } = {}) {
    const d = this.doc;
    d.key ||= newKey();
    if (open !== undefined) d.open = open === 'listen' || open === 'edit' ? open : '';
    if (bare !== undefined) d.bare = !!bare;
    await this.save();
    return { key: d.key, open: d.open || '', bare: !!d.bare };
  }

  /* ---- made by the site's own agent ---- */
  async start(id, req) {
    if (this.doc) return null;
    const now = Date.now();
    this.doc = {
      id,
      key: newKey(),
      open: '',
      lib: DATA,
      v: 0,
      title: S(req.title, 80) || 'New playlist',
      for: S(req.for, 60),
      by: S(req.by, 40),
      agent: 'house',
      state: 'reading',
      made: now,
      at: now,
      brief: { text: S(req.text, 1200), legs: [], genres: [], length: 30 },
      host: req.given?.host ? 'house' : '', // who writes what is said between the songs: 'house', this site; 'own', a person or their agent
      chapters: [],
      songs: [],
      marks: {},
      log: [{ k: 'ask', text: S(req.text, 1200), at: now }],
      rev: 1,
      gone: [],
    };
    await this.ctx.storage.put('job', { k: 'cook', given: req.given || {}, n: 0 });
    await this.save();
    await this.ctx.storage.setAlarm(Date.now() + 5);
    return { doc: this.view(MAKER), key: this.doc.key };
  }
  /* Asked for here, to be made by the person's own agent: the request waits until that agent reads it and writes the songs. */
  async blank(id, req) {
    if (this.doc) return null;
    const now = Date.now(),
      text = S(req.text, 1200),
      { length, taste, likes, host } = req.given || {};
    this.doc = {
      id,
      key: newKey(),
      open: '',
      lib: DATA,
      v: 0,
      title: short(text) || 'New playlist',
      for: '',
      by: S(req.by, 40),
      agent: 'guest',
      guest: S(req.agent, 40) || 'Your agent',
      state: 'asked',
      made: now,
      at: now,
      brief: { text, legs: [], genres: [], length: +length || 30, given: { length, taste, likes, host: !!host } },
      chapters: [],
      songs: [],
      marks: {},
      log: [{ k: 'ask', text, at: now }],
      rev: 1,
      gone: [],
    };
    await this.save();
    return { doc: this.view(MAKER), key: this.doc.key };
  }
  /* ---- made by several people (shared/both.js) ----
     The first of them starts it. Whoever has the address takes part: they say when they were born and where they lived, go through the songs of
     their own years, and are in. When all are, one of them has the list made. It takes nothing from the model's allowance. */
  person({ me, name, born, legs, ear }) {
    const of = L =>
      (Array.isArray(L) ? L : [])
        .slice(0, 90)
        .map(x => [S(x?.[0], 12), Math.max(1900, Math.min(NOW, +x?.[1] || 0))])
        .filter(x => x[0]);
    return {
      id: S(me, 24),
      name: S(name, 24) || 'Somebody',
      born: +born || 0,
      legs: (Array.isArray(legs) ? legs : []).slice(0, 12).map(l => ({
        place: S(l?.place, 2),
        city: S(l?.city, 60),
        from: +l?.from || 0,
        to: +l?.to || 0,
      })),
      yes: of(ear?.yes),
      no: of(ear?.no),
    };
  }
  async gather(id, req) {
    if (this.doc) return null;
    const now = Date.now(),
      p = this.person(req);
    this.doc = {
      id,
      key: newKey(),
      open: 'edit',
      lib: DATA,
      v: 0,
      title: `A playlist with ${p.name}`,
      for: '',
      by: S(req.by, 40),
      agent: 'house',
      state: 'gather',
      made: now,
      at: now,
      brief: { text: '', legs: [], genres: [], length: 0 },
      two: [p],
      chapters: [],
      songs: [],
      marks: {},
      log: [],
      rev: 1,
      gone: [],
    };
    await this.save();
    return { doc: this.view(MAKER), key: this.doc.key };
  }
  /* The songs one of them is asked about. Among those of their own years are some that the others said yes to; which ones, nobody is told. */
  async round({ me, born, legs } = {}) {
    const d = this.doc;
    return this.env.DESKS.get(this.env.DESKS.idFromName('desk')).ear({
      born: +born || 0,
      legs,
      among: (d.two || []).filter(p => p.id !== S(me, 24)).flatMap(p => p.yes),
    });
  }
  async enter(req = {}) {
    const d = this.doc;
    if (d.state !== 'gather') return d;
    const p = this.person(req),
      i = d.two.findIndex(x => x.id === p.id);
    if (!p.id || !p.legs.length || (i < 0 && d.two.length >= MOST)) return d;
    if (i < 0) d.two.push(p);
    else d.two[i] = p;
    d.two.forEach((x, k) => {
      if (d.two.findIndex(y => y.name === x.name) < k) x.name = `${x.name} ${k + 1}`; // two Annas
    });
    await this.save();
    return d;
  }
  async together() {
    const d = this.doc;
    if (d.state !== 'gather' || d.two.length < 2) return d;
    d.state = 'choosing';
    await this.ctx.storage.put('job', { k: 'both', n: 0 });
    await this.save();
    await this.ctx.storage.setAlarm(Date.now() + 5);
    return d;
  }
  async ofBoth() {
    const K = this.shelf.kitchen,
      d = this.doc,
      P = [];
    await this.shelf.core();
    for (const p of d.two) {
      const o = K.plan({ kind: 'life', born: p.born, legs: p.legs, length: 40, taste: 'known' }),
        yes = await this.heard({ yes: p.yes, no: p.no }, o);
      if (o.legs.length)
        P.push({
          name: p.name,
          born: p.born,
          legs: o.legs,
          o,
          yes,
          no: (o.ear?.no || []).map(x => ({ s: x, y: x.y })),
        });
    }
    if (P.length < 2) throw new Error('nobody to make it for');
    for (const p of P) p.o.ear ||= { yes: [], no: [] };
    const r = await both(K, P);
    d.title = r.title;
    d.with = P.map(p => p.name);
    delete d.two; // when they were born and where they lived is not needed any more
    d.chapters = r.chapters;
    d.songs = r.songs.map(x => ({ ...line(x), why: '', note: x.note, rev: 1 }));
    for (const x of r.songs) if (x.kept) d.marks[x.s.id] = { v: 1, at: Date.now() };
    d.brief = {
      text: `A playlist for ${names(d.with)}, from the songs each of them said were theirs. The line under a song says whose it was.`,
      legs: [],
      genres: [],
      length: d.songs.length,
    };
    d.state = 'ready';
    d.log.push({ k: 'say', by: 'house', at: Date.now(), text: r.say, rev: d.rev });
    await this.save();
  }
  async alarm() {
    const job = await this.ctx.storage.get('job');
    if (!job || !this.doc) return;
    if (job.k === 'both') {
      await this.ctx.storage.put('job', { ...job, n: job.n + 1 });
      try {
        await this.ofBoth();
      } catch (e) {
        console.error('room', job.k, e?.stack || e);
        if (job.n < 2) return this.ctx.storage.setAlarm(Date.now() + 1500);
        this.doc.state = 'gather'; // they can ask for it again
        await this.save();
      }
      await this.ctx.storage.delete('job');
      return;
    }
    if (++job.n > 3) {
      await this.ctx.storage.delete('job');
      this.doc.state = 'ready';
      this.doc.log.push({
        k: 'say',
        text: 'Something went wrong while I was working on this. Send it again and I will retry.',
        at: Date.now(),
      });
      await this.save();
      return;
    }
    await this.ctx.storage.put('job', job);
    const desk = this.env.DESKS.get(this.env.DESKS.idFromName('desk')),
      held = await desk.take(HOLD).catch(() => true);
    this.ai.meter.shut = !held;
    this.used = 0;
    try {
      if (job.k === 'cook') await this.cook(job);
      else if (job.k === 'flow') await this.flow(job);
      else if (job.k === 'revise') await this.revise(job);
      await this.ctx.storage.delete('job');
    } catch (e) {
      console.error('room', job.k, e?.stack || e);
      await this.ctx.storage.setAlarm(Date.now() + 1500);
    } finally {
      if (held) await desk.book(this.used + this.ai.meter.n - HOLD).catch(() => {});
    }
  }
  async cook(job) {
    const K = this.shelf.kitchen,
      d = this.doc;
    await this.shelf.core();
    const whom = await this.whom(job.same ? { like: (d.brief.like || []).join(', ') } : whoIn(d.brief.text)),
      o = job.same ? { ...d.brief, say: '' } : await plan(this.ai, K, d.brief.text, job.given, whom),
      mine = await this.heard(job.given?.ear, o);
    d.brief = o;
    if (!job.same) d.title = o.title || title(o, K);
    if (o.for) d.for = o.for;
    d.chapters = [];
    d.songs = [];
    d.state = 'choosing';
    const used = new Set(o.skip),
      artists = new Map(),
      cap = o.length > 45 ? 3 : 2,
      count = x => {
        note(used, x.s);
        const a = x.s.aids[0] || x.s.artist;
        artists.set(a, (artists.get(a) || 0) + 1);
      },
      y = x => x.y || x.s?.year || 0;
    if (o.sections.length) await this.themed(o);
    else if (!o.legs.length && (o.genres.length || o.artists.length)) {
      const g = o.genres.length
        ? await K.cook(o)
        : { chapters: [{ id: 'c1', title: o.title || 'Songs', place: '', from: 0, to: 0 }], picks: [] };
      d.chapters = g.chapters.map(c => ({
        id: c.id,
        title: c.title,
        place: c.place,
        from: c.from,
        to: c.to,
        genre: c.genre,
      }));
      let P = g.picks;
      P.forEach(count);
      if (o.artists.length) {
        const L = await this.loved(o, d.chapters, {
          used,
          each: Math.max(2, Math.ceil((o.length * (o.genres.length ? 0.4 : 1)) / o.artists.length)),
        });
        P = [...P.slice(0, Math.max(0, o.length - L.length)), ...L];
        if (!o.genres.length) P.sort((a, b) => y(a) - y(b)); // "songs by ABBA": as they came out
      }
      d.songs = P.map(p => ({ ...line(p), rev: 1 }));
    } else if (o.legs.length) {
      const C = K.chapters(o);
      d.chapters = C.map(c => ({ id: c.id, title: c.title, place: c.place, city: c.city, from: c.from, to: c.to }));
      await this.save();
      /* first the songs that were theirs by their own ear, what was asked for by name, the artists they love, and the music of the family's own
         country */
      const fix = [],
        own = new Set();
      for (const x of spread(mine, C, Math.round(o.length * 0.6))) {
        count(x);
        fix.push(x);
        own.add(x.s.id);
      }
      for (const x of [
        ...(await this.asked(o.include, C)),
        ...(await this.loved(o, C, { used })),
        ...(await this.rooted(o, C, { used })),
      ])
        if (!used.has(x.s.id) && fix.length < o.length * 0.6) {
          count(x);
          fix.push(x);
        }
      const fixed = new Set(fix.map(x => x.s.id));
      const pools = await Promise.all(C.map(c => K.widePool(c, o, c.n))),
        got = Object.fromEntries(C.map(c => [c.id, fix.filter(x => x.ch === c.id)]));
      const show = async () => {
        const seen = new Set();
        d.songs = C.flatMap(c =>
          [...got[c.id]]
            .sort((a, b) => y(a) - y(b))
            .map(p => ({ ...line(p), ...(p.note ? { note: p.note } : {}), rev: 1 })),
        ).filter(s => !seen.has(s.id) && seen.add(s.id));
        await this.save();
      };
      /* neighbouring chapters can want the same song, so odd and even chapters take turns */
      for (const turn of [0, 1])
        await Promise.all(
          C.map(async (c, i) => {
            if (i % 2 !== turn) return;
            const n = Math.max(c.n > 3 ? 1 : 0, c.n - got[c.id].length);
            const P = await chapter(this.ai, K, o, c, pools[i], { used, artists, cap, n });
            got[c.id] = got[c.id].concat(P.filter(x => !Object.values(got).some(L => L.some(z => z.s.id === x.s.id))));
            await show();
          }),
        );
      let short = o.length - d.songs.length;
      if (short > 0) {
        for (const [i, c] of [...C.entries()].sort((a, b) => pools[b[0]].length - pools[a[0]].length)) {
          if (short <= 0) break;
          const P = K.pick(pools[i], Math.min(short, 8), { used, artists, cap: cap + 1 }).map(x => ({
            ...x,
            ch: c.id,
          }));
          short -= P.length;
          got[c.id] = got[c.id].concat(P);
        }
      }
      const all = await polish(
        this.ai,
        K,
        o,
        C,
        C.flatMap(c => [...got[c.id]].sort((a, b) => y(a) - y(b))),
        pools,
        { used, artists, cap, fixed },
      ).catch(() => null);
      if (all) for (const c of C) got[c.id] = all.filter(x => x.ch === c.id);
      for (const s of d.songs) if (own.has(s.id)) d.marks[s.id] = { v: 1, at: Date.now() };
      await show();
    }
    this.spent();
    const none = []; // the words to the listener were written before the songs were looked for
    for (const a of o.artists.slice(0, 8)) if (!(await this.shelf.byArtist(a)).length) none.push(a);
    d.state = 'ready';
    d.log.push({
      k: 'say',
      by: 'house',
      at: Date.now(),
      text: d.songs.length
        ? (mine.length
            ? `${mine.length === 1 ? 'One song was' : `${mine.length} songs were`} ${d.for ? `${d.for}'s` : 'yours'} by ear, and the rest is chosen to go with ${mine.length === 1 ? 'it' : 'those'}. `
            : '') +
          (plainly(o.say) ||
            (o.model
              ? FIRST
              : (o.lost ? LOST : o.like ? BESIDE : o.by ? THEIRS : BY_RULE)(
                  this.ai.meter.why,
                  o.lost || o.like || o.by,
                ))) +
          (o.few ? ' ' + o.few : '') +
          (none.length ? ` The library has nothing by ${none.join(' or ')}.` : '')
        : 'I could not make a list of that. Say what it is for (a dinner, a run), what it should be about, or whose life it follows, with a birth year and the places.',
      rev: d.rev,
    });
    await this.speak();
    await this.save();
  }
  /* A list that follows no life. The model thinks of songs, the library and the catalogues say which of them exist, and the model puts the
     sections together from those. Without the model the styles and the words of the request do it. */
  async themed(o) {
    const K = this.shelf.kitchen,
      d = this.doc,
      SEC = o.sections;
    let want = K.shares(o),
      few = 0;
    d.chapters = SEC.map((s, i) => ({
      id: 'c' + (i + 1),
      title: s.title,
      place: '',
      city: '',
      from: 0,
      to: 0,
      feel: s.feel,
      ...(s.energy ? { energy: s.energy } : {}),
      ...(s.dance ? { dance: true } : {}),
    }));
    await this.save();
    const own = await this.shelf.resolveAll(o.include),
      refs = SEC.flatMap(s => s.songs),
      R = await this.shelf.resolveAll(refs),
      lost = refs
        .map((r, i) => [i, r.split(/\s+[-–—]\s+/)])
        .filter(([i, m]) => !R[i] && m.length > 1)
        .slice(0, 16),
      Z = await this.shelf.outsideAll(lost.map(([, m]) => ({ artist: m[0], title: m.slice(1).join(' ') })));
    const got = R.map(r => r?.song || null);
    lost.forEach(([i], k) => {
      if (Z[k]) got[i] = outside(Z[k], '').s;
    });
    this.suggest(
      Z.filter(Boolean).map(a => ({
        title: a.title,
        artist: a.artist,
        year: a.year,
        ap: a.ap,
        why: 'Fits a playlist: ' + o.title,
      })),
      'house',
    );
    let at = 0,
      from = 0;
    const near = this.company ? { ...o, company: this.company } : o,
      pools = [],
      named = own.map(r => r?.song);
    if (o.subject) {
      const r = await K.subjectPool(o, [...named, ...got], await this.shelf.titled(o.words));
      from = r.from;
      few = r.few;
      if (few) want = K.shares({ ...o, length: few });
      for (const _ of SEC) pools.push(r.pool);
    } else
      for (const [i, s] of SEC.entries())
        pools.push(await K.sectionPool(s, near, [...(i ? [] : named), ...got.slice(at, (at += s.songs.length))]));
    /* a list about one or two artists may have more than two songs by each */
    const by = new Map();
    for (const s of got) if (s) by.set(s.artist, (by.get(s.artist) || 0) + 1);
    const cap = Math.max(0, ...by.values()) > 5 ? 99 : 2,
      asked = new Set(own.filter(Boolean).map(r => r.song.id)),
      c = (await compose(this.ai, K, o, d.chapters, pools, want, cap, { from, asked })) || {
        out: d.chapters.map(() => []),
        used: new Set(),
        artists: new Map(),
      };
    if (c.say) o.say = c.say;
    /* where there are few, what the model left out stays out */
    const chosen = few && c.out.flat().length >= 8;
    for (const [i, L] of c.out.entries()) {
      const short = chosen ? 0 : want[i] - L.length;
      if (short > 0) {
        const more = K.offer(pools[i], short, {
          used: c.used,
          artists: c.artists,
          cap,
          energy: o.subject ? SEC[i].energy : null, // the songs of a subject are one pool for all sections
          have: L,
          fair: !o.open && !o.subject,
          own: pools[i].own,
          quota: pools[i].quota,
        });
        L.push(...(L.length ? more : more.sort((a, b) => a.y - b.y)));
      }
      c.out[i] = carried(L, SEC[i].energy, x => ({ n: x.s.feel, who: x.s.aids?.[0] || x.s.artist }), {
        opens: !i && !!c.say,
        closes: i === SEC.length - 1 && !!c.say,
      });
    }
    await this.shelf.songs(c.out.flat().map(x => x.s.id));
    const S_ = [];
    for (const [i, L] of c.out.entries())
      for (const x of L) {
        S_.push({
          ...line({ ...x, ch: d.chapters[i].id, why: this.kind(x.s) }),
          ...(asked.has(x.s.id) ? { note: 'Asked for' } : {}),
          rev: 1,
        });
      }
    d.songs = S_;
    d.chapters = d.chapters.filter(c => S_.some(s => s.ch === c.id));
    if (few)
      o.few = `The library has only ${S_.length} songs about ${o.subject} from ${o.only.map(x => K.C.cty[x]?.name).join(' and ')}, so the list is no longer than that.`;
  }
  /* The same songs in the order that flows best, whoever made the list. */
  async order() {
    const d = this.doc;
    if (!d || d.songs.length < 3) return d;
    await this.fresh();
    await this.ctx.storage.put('job', { k: 'flow', was: d.state, n: 0 });
    d.state = 'ordering';
    await this.save();
    await this.ctx.storage.setAlarm(Date.now() + 5);
    return d;
  }
  async flow(job) {
    await this.shelf.core();
    const d = this.doc,
      r = this.carry() || (await flow(this.ai, this.shelf.kitchen, d));
    if (r) this.arrange(r.layout);
    d.state = job.was === 'waiting' ? 'waiting' : 'ready';
    d.log.push({
      k: 'say',
      by: 'house',
      at: Date.now(),
      rev: d.rev,
      text: r
        ? r.say || 'The same songs, in another order.'
        : 'I could not work on the order just now. Drag the songs yourself under Edit, or ask me again later.',
    });
    this.spent();
    await this.speak();
    await this.save();
  }
  /* The order by what was measured in the recordings, section by section. Null when too few of the songs were measured. */
  carry() {
    const d = this.doc,
      heard = d.songs.filter(s => s.s[13]).length;
    if (heard < d.songs.length * 0.6) return null;
    return {
      layout: d.chapters.map(c => ({
        id: c.id,
        title: c.title,
        songs: carried(
          d.songs.filter(s => s.ch === c.id),
          c.energy || null,
          s => ({ n: s.s[13], who: s.s[3]?.[0] || s.s[2] }),
        ).map(s => s.id),
      })),
      say: 'The same songs, laid out by how much energy each recording has and how fast it is, so that one leads to the next.',
    };
  }
  /* Whom a request names as what it wants, and whom as an example of it. For those: their styles, and the `company` they keep: songs by the ten
     artists who stand most often in the same lists of other people, and a few of their own. */
  async whom({ like, by, of }) {
    const K = this.shelf.kitchen,
      style = n => fold(K.findGenre(n)?.name || '') === fold(n),
      /* "songs that feel like Dreams by Fleetwood Mac": the song says how lively, and whoever sings it what it sounds like */
      [, name, singer] = /^["“]?(.{2,60}?)["”]? by (.+)$/i.exec(like || '') || [],
      hers = singer ? await this.shelf.whose(singer) : [],
      seed = hers[0] && (await this.shelf.resolve(`${hers[0].name} - ${name}`)),
      A = seed ? hers.slice(0, 1) : like ? await this.shelf.whose(like, style, true) : [],
      B = by ? await this.shelf.whose(by) : of ? await this.shelf.whose(of, n => style(n) || !!K.findPlace(n)) : [];
    this.company = null;
    if (!A.length) return { like: [], by: B.map(a => a.name), genres: [] };
    const near = new Map(),
      kinds = new Map(),
      own = A.flatMap(a => a.songs.slice(0, 40));
    for (const a of A) (a.be || []).forEach(([id], i) => near.set(id, (near.get(id) || 0) + 66 - 2 * i));
    for (const a of A) near.set(a.id, 68);
    for (const s of own) s.genres.forEach((g, i) => kinds.set(g, (kinds.get(g) || 0) + 3 - i));
    const theirs = new Set(
        [...kinds]
          .sort((a, b) => b[1] - a[1])
          .slice(0, 6)
          .map(k => k[0]),
      ),
      L = await Promise.all(
        [...near].map(async ([id, v]) => [id, v, A.find(a => a.id === id) || (await this.shelf.artist(id))]),
      ),
      Y = own
        .map(s => s.year)
        .filter(Boolean)
        .sort((a, b) => a - b);
    this.company = {
      songs: L.flatMap(([id, v, a]) =>
        (a?.songs || [])
          .filter(s => s.aids[0] === id)
          .slice(0, 12)
          .map(s => [s, Math.min(80, v) + (theirs.has(s.genres[0]) ? 5 : s.genres.some(g => theirs.has(g)) ? 0 : -14)]),
      ),
      /* when they were at it: what only shares a style with them should be of about that time */
      span: Y.length > 4 ? [Y[Y.length >> 3] - 6, Y[Y.length - 1 - (Y.length >> 3)] + 8] : null,
    };
    return {
      like: A.map(a => a.name),
      song: seed || null,
      by: [],
      genres: [...kinds]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(k => k[0]),
    };
  }
  /* The artists they love: the best known songs, leaning to the years when music stayed with them, each in its chapter. */
  async loved(o, C, { used, each } = {}) {
    const out = [],
      k = each || (o.artists.length <= 4 && o.length >= 24 ? 2 : 1),
      where = yr =>
        C.find(c => yr >= c.from && yr <= c.to) ||
        [...C].sort(
          (a, b) =>
            Math.min(Math.abs(a.from - yr), Math.abs(a.to - yr)) - Math.min(Math.abs(b.from - yr), Math.abs(b.to - yr)),
        )[0];
    for (const name of o.artists) {
      const L = (await this.shelf.byArtist(name)).filter(l => !used.has(l.id));
      if (!L.length) continue;
      const a0 = C[0].from,
        z0 = C[C.length - 1].to;
      const V = L.map(l => ({
          l,
          v:
            l.pop * 0.7 +
            (o.born && l.y ? 40 * bump(l.y - o.born) : 0) -
            (a0 && (!l.y || l.y < a0 - 3 || l.y > z0 + 1) ? 25 : 0),
        })).sort((a, b) => b.v - a.v),
        P = [];
      for (const q of V) {
        if (P.length >= k) break;
        if (k === 2 && P.length && q.l.y && P[0].l.y && Math.abs(q.l.y - P[0].l.y) < 3) continue;
        P.push(q);
      }
      for (const { l } of P) {
        const s = (await this.shelf.song(l.id))?.song;
        if (!s || out.some(x => x.s.id === s.id)) continue;
        const c = where(s.year || a0);
        out.push({
          s,
          y: s.year || c?.from || 0,
          ch: c?.id,
          why: await this.fact({ s, y: s.year }, c || {}),
          note: o.legs.length ? 'By request' : '',
        });
      }
    }
    return out;
  }
  /* What the parents would have put on: a song or two from their own country, from the years around the birth. */
  async rooted(o, C, { used } = {}) {
    if (!o.roots.length || !o.born || !C.length || C[0].from - o.born > 13) return [];
    const K = this.shelf.kitchen,
      each = Math.max(1, Math.round(o.length / 15 / o.roots.length)),
      out = [];
    for (const r of o.roots) {
      const l = { place: r.place, from: Math.max(1900, o.born - 13), to: Math.min(NOW, o.born + 7) },
        L = await K.pool(l, { ...o, born: 0, genres: [], mix: 'both', taste: 'known' });
      const own = L.filter(c => c.s.cc === r.place);
      for (const p of K.pick(own.length >= each ? own : L, each, { used: new Set(used), cap: 1 }))
        out.push({
          ...p,
          ch: C[0].id,
          note: r.note && !/^none$/i.test(r.note) ? r.note[0].toUpperCase() + r.note.slice(1) : '',
        });
    }
    return out;
  }
  /* The first round by ear: {yes, no}, each [[song, year]]. What the engine needs of them goes into the plan (`o.ear`); the ones that were theirs
     come back, to stand in the list. */
  async heard(E, o) {
    if (!E?.yes?.length && !E?.no?.length) return [];
    const of = async L => {
        const F = (await this.shelf.songs((L || []).slice(0, 80).map(x => String(x?.[0]))))
            .map((r, i) => r && { s: r.song, y: +L[i][1] || r.song.year })
            .filter(Boolean),
          S = await this.shelf.inCompany(F.map(x => x.s));
        return F.map((x, i) => ({ ...x, s: S[i] }));
      },
      pack = ({ s, y }) => ({
        id: s.id,
        y,
        t: `${s.title} – ${s.artist}`,
        tags: s.tags,
        genres: s.genres,
        cc: s.cc,
        feel: s.feel,
        aids: s.aids,
        be: s.be,
      }),
      [yes, no] = [await of(E.yes), await of(E.no)];
    o.ear = { yes: yes.map(pack), no: no.map(pack) };
    return yes
      .filter(x => !o.skip.includes(x.s.id))
      .map(x => ({
        ...x,
        why: `Chosen by ear, ${x.y}${o.born && x.y - o.born > 3 ? ` · age ${x.y - o.born}` : ''}`,
      }));
  }
  /* Songs the person named. Ones the library does not hold are looked up in Apple's catalogue.
     mine: the listener's own words, when it was the model that put the list together. What they did not name is taken only from the
     library, and says what it is. */
  async asked(list, C, dflt, mine) {
    const T = mine === undefined ? null : ' ' + fold(mine) + ' ',
      named = r =>
        !T ||
        String(r)
          .split(/\s+[-–—]\s+/)
          .some(p => fold(p) && T.includes(' ' + fold(p) + ' '));
    const out = [],
      W = (list || []).slice(0, 24),
      R = await this.shelf.resolveAll(W);
    for (const [i, ref] of W.entries()) {
      const s = R[i]?.song;
      let x = s &&
        !(R[i].other && named(ref)) && {
          s,
          y: s.year || 0,
          why: named(ref)
            ? s.year
              ? `Asked for · ${s.year}`
              : 'Asked for'
            : await this.fact({ s, y: s.year }, C[0] || {}),
        };
      if (!x && named(ref)) {
        const m = String(ref).split(/\s+[-–—]\s+/);
        if (m.length > 1) {
          const a = await this.shelf.outside(m[0], m.slice(1).join(' '));
          if (a) {
            x = outside(a, 'Asked for');
            this.suggest(
              [{ title: a.title, artist: a.artist, year: a.year, why: 'Asked for in a playlist', ap: a.ap }],
              'house',
            );
          }
        }
        if (!x && s) x = { s, y: s.year || 0, why: 'Asked for, in another recording' };
      }
      if (!x || out.some(o => o.s.id === x.s.id)) continue;
      const c =
        C.find(c => x.y >= c.from && x.y <= c.to) ||
        [...C].sort((a, b) => Math.abs((a.from + a.to) / 2 - x.y) - Math.abs((b.from + b.to) / 2 - x.y))[0];
      out.push({ ...x, ch: dflt || c?.id });
    }
    return out;
  }
  /* What a part of a list that follows no life may take in the place of a song that went: songs about its subject, or of its styles and its
     energy, as when the list was made. Null for a life. */
  async partOf(c, o, st) {
    const K = this.shelf.kitchen,
      sec = o.sections?.[+/^c(\d+)$/.exec(c.id)?.[1] - 1];
    if (o.legs?.length || !(o.subject || sec)) return null;
    const L = o.subject
      ? (await K.subjectPool(o, [], await this.shelf.titled(o.words))).pool
      : await K.sectionPool(st ? { ...sec, ...st } : sec, o, []);
    return L.map(x => ({ ...x, why: this.kind(x.s) }));
  }
  /* Songs of the kind a message asks for, and nothing else: made in the country it names, in the years and the styles it names. They go where
     such songs were heard, or into the part it speaks of, or where most was rejected. */
  async wished(w, o, { used, artists, gone, text, rule }) {
    const K = this.shelf.kitchen,
      C = this.doc.chapters,
      st = K.styled(w.genres),
      D = C.filter(c => c.from),
      years = w.from ? [w.from, w.to] : D.length ? [D[0].from, Math.max(...D.map(c => c.to))] : o.years,
      shared = c => (c.from ? Math.min(c.to, w.to || c.to) - Math.max(c.from, w.from || c.from) + 1 : 0),
      lost = c => gone.filter(s => s.ch === c.id).length,
      spot = /\b(?:first|opening|beginning|start)\b/i.test(text)
        ? C[0]
        : /\b(?:last|closing|end|finish)\b/i.test(text)
          ? C[C.length - 1]
          : null,
      c = D.length
        ? [...D].sort((a, b) => (b.place === w.place) - (a.place === w.place) || shared(b) - shared(a))[0]
        : spot || [...C].sort((a, b) => lost(b) - lost(a))[0];
    if (!c) return [];
    const S = st && [...new Set(Object.values(st.styles).flat())],
      lived = new Set((o.legs || []).map(l => l.place));
    let pool = [];
    if (o.subject)
      /* more jazz in a list for Christmas is Christmas jazz */
      pool = (await this.partOf(c, o)).filter(
        x =>
          (!w.place || x.s.cc === w.place) &&
          (!S || x.s.tags.some(t => S.includes(t))) &&
          (!w.from || (x.s.year >= w.from && x.s.year <= w.to)),
      );
    else if (S) {
      const have = new Set();
      for (const x of S.slice(0, 14))
        for (const p of await K.genrePool(x, { ...o, ...st, years }))
          if (!have.has(p.s.id) && (!w.place || p.s.cc === w.place)) {
            have.add(p.s.id);
            pool.push(lived.has(p.s.cc) ? { ...p, v: p.v + 30 } : p); // tango for somebody from Buenos Aires is from there first
          }
    }
    if (!o.subject && (w.place || !S)) {
      const from = w.from || c.from || 1900,
        to = w.to || c.to || NOW,
        leg = { place: w.place || c.place, from, to };
      for (const wide of [0, 6])
        if (leg.place && pool.length < w.n * 3) {
          const have = new Set(pool.map(x => x.s.id)),
            L = await K.pool(
              { ...leg, from: Math.max(1900, from - wide), to: Math.min(NOW, to + wide) },
              { ...o, mix: w.place ? 'home' : o.mix },
            );
          pool.push(...L.filter(x => !have.has(x.s.id) && (!w.place || x.s.cc === w.place)));
        }
    }
    if (c.energy)
      pool = pool.map(x => ({ ...x, v: x.v + fit(x.s.feel, { energy: c.energy, pace: o.pace, plays: o.plays }) }));
    pool.sort((a, b) => b.v - a.v);
    const got = rule
      ? K.pick(pool, w.n, { used, artists, cap: 2 })
      : await chapter(this.ai, K, o, c, pool, {
          used,
          artists,
          n: w.n,
          extra: `They ask for this, in their words: "${w.said}". Take only songs that are that. Their whole message: ${text}`,
        });
    return got.map(x => {
      const y = x.y || x.s.year,
        far = z => Math.max(z.from - y, y - z.to, 0),
        home = c.from && y ? D.reduce((a, z) => (far(z) < far(a) ? z : a), c) : c; // the chapter of its years, or the one nearest to them
      return { ...x, ch: home.id };
    });
  }
  /* How songs fare is worth more than any chart: each verdict is counted once, by song and place, without a name or a comment. */
  async learn() {
    const d = this.doc;
    if (d.by === 'test' || d.guest === 'Test agent') return;
    const was = (d.told ||= {}),
      cc = Object.fromEntries(d.chapters.map(c => [c.id, c.place])),
      L = [];
    for (const s of d.songs) {
      const v = d.marks[s.id]?.v || 0;
      if (v && was[s.id] !== v && !/^(ap|dz)\d+$/.test(s.id)) {
        was[s.id] = v;
        L.push({ s: s.id, p: cc[s.ch] || '', v });
      }
    }
    if (!L.length || !this.env.DB_URL) return;
    try {
      await rpc(this.env, 'add_verdicts', { items: L });
    } catch (e) {}
  }
  /* A chapter without a place of its own, such as a pasted list, is placed by its songs: the country most of them come from, and their years. */
  placed(c) {
    if (c.place || c.genre) return c;
    const L = this.doc.songs.filter(s => s.ch === c.id),
      n = {};
    for (const s of L) if (s.s[11]) n[s.s[11]] = (n[s.s[11]] || 0) + 1;
    const place = Object.keys(n).sort((a, b) => n[b] - n[a])[0],
      Y = L.map(s => s.y || s.s[4])
        .filter(Boolean)
        .sort((a, b) => a - b);
    return place && Y.length
      ? { ...c, place, from: Y[Math.floor(Y.length * 0.1)], to: Y[Math.ceil(Y.length * 0.9) - 1] }
      : c;
  }
  async suggest(L, by) {
    try {
      await suggest(this.env, L, by, this.doc?.id);
    } catch (e) {}
  }

  /* ---- the listener ---- */
  async mark(id, m) {
    const d = this.doc;
    if (!d || !d.songs.some(s => s.id === id)) return {};
    const o = d.marks[id] || {};
    const n = { v: m.v === undefined ? o.v || 0 : Math.max(-1, Math.min(1, m.v | 0)), at: Date.now() };
    const note = m.note === undefined ? o.note : S(m.note, 300);
    if (note) n.note = note;
    if (d.with && m.by) n.by = S(m.by, 24);
    if (!n.v && !n.note) delete d.marks[id];
    else d.marks[id] = n;
    d.at = Date.now();
    await this.ctx.storage.put('doc', d);
    this.tell({ t: 'mark', id, m: d.marks[id] || null });
    return d.marks[id] || {};
  }
  async review(text, by) {
    const d = this.doc;
    if (!d) return null;
    text = S(text, 1200);
    const n = {
      k: 'review',
      by: S(by, 40),
      text,
      at: Date.now(),
      kept: d.songs.filter(s => d.marks[s.id]?.v > 0).length,
      out: d.songs.filter(s => d.marks[s.id]?.v < 0).length,
      rev: d.rev,
    };
    d.log.push(n);
    d.log = d.log.slice(-80);
    this.ctx.waitUntil(this.learn());
    if (d.agent === 'house') {
      d.state = 'working';
      await this.ctx.storage.put('job', { k: 'revise', text, n: 0 });
      await this.save();
      await this.ctx.storage.setAlarm(Date.now() + 5);
    } else {
      d.state = 'waiting';
      await this.save();
      for (const f of this.waiting) f();
      this.waiting.clear();
    }
    return d;
  }
  /* An outside agent holds the line until the listener has sent a review, or the time is up. */
  async waitReview(ms, since) {
    const d = this.doc;
    if (!d) return null;
    if (d.state === 'waiting') return d;
    const last = [...d.log].reverse().find(l => l.k === 'review');
    if (since && last && last.at > since) return d;
    await new Promise(ok => {
      const f = () => {
          clearTimeout(t);
          ok();
        },
        t = setTimeout(() => {
          this.waiting.delete(f);
          ok();
        }, ms);
      this.waiting.add(f);
    });
    return this.doc;
  }
  /* The listener asks the site's agent to take over, or hands the playlist to their own. */
  async hand(to, name) {
    const d = this.doc;
    if (!d) return null;
    d.agent = to === 'house' ? 'house' : 'guest';
    if (name && d.agent === 'guest') d.guest = S(name, 40);
    if (d.agent === 'house' && d.state === 'waiting') {
      const last = [...d.log].reverse().find(l => l.k === 'review');
      d.state = 'working';
      await this.ctx.storage.put('job', { k: 'revise', text: last?.text || '', n: 0 });
      await this.ctx.storage.setAlarm(Date.now() + 5);
    } else if (d.agent === 'house' && d.state === 'asked') {
      d.state = 'reading';
      await this.ctx.storage.put('job', { k: 'cook', given: d.brief.given || {}, n: 0 });
      await this.ctx.storage.setAlarm(Date.now() + 5);
    }
    await this.save();
    return d;
  }
  /* Its maker has said by ear which songs were theirs (shared/ear.js): the list is made again from those, in its place. */
  async ear({ yes = [], no = [] } = {}) {
    const d = this.doc;
    if (d.agent !== 'house' || d.state !== 'ready' || !d.brief.legs?.length || !(yes.length + no.length)) return d;
    const whose = d.for ? `${d.for}'s` : 'mine';
    d.log.push({
      k: 'ask',
      text: `By ear: ${yes.length || 'none'} of the songs you played ${yes.length === 1 ? 'was' : 'were'} ${whose}${no.length ? `, ${no.length} ${no.length === 1 ? 'was' : 'were'} not` : ''}.`,
      at: Date.now(),
    });
    d.rev++;
    d.marks = {};
    d.gone = [];
    d.state = 'choosing';
    await this.ctx.storage.put('job', { k: 'cook', same: true, given: { ear: { yes, no } }, n: 0 });
    await this.save();
    await this.ctx.storage.setAlarm(Date.now() + 5);
    return d;
  }
  async revise(job) {
    const K = this.shelf.kitchen,
      d = this.doc;
    await this.shelf.core();
    const o = d.brief,
      add = [],
      lose = new Set(d.songs.filter(s => d.marks[s.id]?.v < 0).map(s => s.id)),
      used = new Set([...d.songs, ...(d.gone || [])].map(s => s.id)),
      artists = new Map(),
      count = (s, n) => {
        const a = s.s[3]?.[0] || s.s[2];
        artists.set(a, (artists.get(a) || 0) + n);
      };
    for (const s of d.songs)
      if (!lose.has(s.id)) {
        note(used, song(s.s));
        count(s, 1);
      }
    /* What they ask for by kind is looked for while the model reads the rest, so that the listener waits once. */
    const want = wishes(K, job.text),
      rejected = d.songs.filter(s => lose.has(s.id)),
      rule = !this.ai.AI || this.ai.meter.shut;
    K.refuse(o, job.text);
    const [read] = await Promise.all([
        revise(this.ai, K, d, job.text),
        (async () => {
          for (const w of want)
            add.push(...(await this.wished(w, o, { used, artists, gone: rejected, text: job.text, rule })));
        })(),
      ]),
      r = read || reviseByRule(K, d, job.text),
      avoid = [...(o.avoid || []), ...(r.avoid || []).map(x => S(x, 80))].slice(-40);
    for (const s of d.songs)
      if (!lose.has(s.id) && (r.remove || []).map(String).includes(s.id)) {
        lose.add(s.id);
        count(s, -1);
      }
    const kept = d.songs.filter(s => !lose.has(s.id)),
      gone = d.songs.filter(s => lose.has(s.id));
    d.gone = [
      ...(d.gone || []),
      ...gone.map(s => ({ id: s.id, t: s.s[1], a: s.s[2], note: d.marks[s.id]?.note || '', rev: d.rev })),
    ].slice(-200);
    const mine = ' ' + fold(job.text) + ' ',
      by = s => s.aids?.[0] || s.artist.split(',')[0],
      /* two songs by one artist, unless the listener asked for that artist */
      full = s => (artists.get(by(s)) || 0) >= 2 && !mine.includes(' ' + fold(s.artist.split(',')[0]) + ' '),
      /* a song goes where it was heard: an older one found for a late chapter belongs to the years it comes from */
      home = (x, c) => {
        const y = x.y || x.s.year;
        if (!y || !c.from || (y >= c.from - 10 && y <= c.to + 2)) return c.id;
        return (d.chapters.find(z => z.from && y >= z.from - 1 && y <= z.to) || c).id;
      },
      take = (x, c) => {
        note(used, x.s);
        artists.set(by(x.s), (artists.get(by(x.s)) || 0) + 1);
        add.push({ ...x, ch: home(x, c) });
      };
    const less = new Set(r.less || []),
      longer = /\b\d{1,3} (?:more|songs?|tracks?|minutes|hours)\b|\bto \d{1,3}\b|\blonger\b|\bmore songs\b/i.test(
        job.text,
      ),
      /* What they ask for by name or by kind comes first. After it as many as went, and a few more where they ask for more of something else;
         where nothing went, what the model proposes, unless it is what was asked for and is in already. */
      open = (p, st) =>
        longer
          ? 40
          : gone.length
            ? gone.length + (!want.length && /\b(?:more|add|include)\b/i.test(job.text) ? 4 : 0) - add.length
            : want.some(w => (w.place ? w.place === p?.iso : st && w.genres.some(g => K.findStyle(g)?.id in st.styles)))
              ? 0
              : 6;
    o.avoid = avoid;
    K.refuse(o, job.text, r.dislikes || {});
    let own = longer ? 40 : gone.length || (want.length ? 2 : 6); // songs the model may name that nobody asked for by name
    for (const f of (r.find || []).slice(0, 8)) {
      const c0 = d.chapters.find(c => c.id === f.chapter) || d.chapters[0] || {},
        c = this.placed(c0);
      if (!c.id) continue;
      let n = Math.max(0, Math.min(20, +f.n || 0));
      const p = f.place && (K.findPlace(f.place) || K.nation(f.place)),
        st = K.styled(f.genres);
      /* what the listener names goes in; what the model thinks of, as many as are needed */
      const named = s => mine.includes(' ' + fold(s.title) + ' '),
        inc = await this.asked([...(f.songs || [])], [c], c.id, job.text);
      for (const x of inc)
        if (!used.has(x.s.id) && add.length < 40 && !full(x.s) && (named(x.s) || (n > 0 && own-- > 0))) {
          take(x, c);
          n--;
        }
      for (const a of (f.artists || []).slice(0, 5)) {
        if (n <= 0) break;
        const Q = (await this.shelf.byArtist(a))
            .filter(
              l =>
                !used.has(l.id) &&
                (!l.y || (l.y >= (f.from || c.from || 1900) - 8 && l.y <= (f.to || c.to || NOW) + 8)),
            )
            .slice(0, Math.min(2, n)),
          L = (await Promise.all(Q.map(l => this.shelf.song(l.id)))).filter(Boolean).map(r => r.song);
        for (const s of L) {
          const asked = mine.includes(' ' + fold(a).replace(/^the /, '') + ' ');
          if (full(s) || !(asked || own-- > 0)) continue;
          const x = { s, y: s.year };
          x.why = asked ? `Asked for · ${s.year || s.artist.split(',')[0]}` : await this.fact(x, c);
          take(x, c);
          n--;
        }
      }
      n = Math.min(n, open(p, st));
      if (n <= 0) continue;
      const leg = {
        ...c,
        place: p?.iso || c.place,
        from: Math.max(1900, +f.from || c.from || o.years?.[0] || 1900),
        to: Math.min(NOW, +f.to || c.to || o.years?.[1] || NOW),
      };
      if (leg.to < leg.from) leg.to = leg.from;
      const oo = { ...o, avoid, ...(st || (o.legs?.length ? {} : { genres: [], styles: {}, named: {} })) };
      const part = await this.partOf(c0, { ...o, avoid }, st);
      let pool = part || (leg.place ? await K.widePool(leg, oo, n) : []);
      if (part) {
        const y = s => !s.year || ((!+f.from || s.year >= +f.from - 1) && (!+f.to || s.year <= +f.to + 1));
        for (const test of [x => y(x.s), x => !p || x.s.cc === p.iso]) {
          const some = pool.filter(test);
          if (some.length >= n) pool = some;
        }
      } else if (st) {
        const have = new Set(pool.map(x => x.s.id));
        for (const x of [...new Set(Object.values(st.styles).flat())].filter(x => x[0] !== '~').slice(0, 14))
          for (const p of await K.genrePool(x, { ...oo, years: [leg.from - 3, leg.to + 3] }))
            if (!have.has(p.s.id)) {
              have.add(p.s.id);
              pool.push(p);
            }
        pool.sort((a, b) => b.v - a.v);
      }
      if (!pool.length && c.genre) pool = await K.genrePool(c.genre, oo);
      if (!part && (c.energy || c.dance || o.pace || o.plays))
        pool = pool
          .map(x => ({
            ...x,
            v:
              x.v +
              fit(x.s.feel, { energy: c.energy, pace: o.pace, plays: o.plays }) -
              (c.dance && !dances(x.s) ? 30 : 0),
          }))
          .sort((a, b) => b.v - a.v);
      if (less.size)
        pool = pool.map(x => (x.s.genres.some(q => less.has(q)) ? { ...x, v: x.v - 30 } : x)).sort((a, b) => b.v - a.v);
      const got = r.rule
        ? (part
            ? K.offer(pool, n, { used, artists, cap: 2, energy: o.subject && c.energy, fair: !o.open && !o.subject })
            : K.pick(pool, n, { used, artists, cap: 2 })
          ).map(x => ({ ...x, ch: c.id }))
        : await chapter(this.ai, K, oo, { ...c, title: c.title }, pool, {
            used,
            artists,
            n,
            extra: `These replace songs the listener rejected. Their message: ${job.text || '(none)'}`,
          });
      add.push(...got.map(x => ({ ...x, ch: home(x, c) })));
    }
    /* whoever was called by name and is not in yet: two of their songs, or the song of that name */
    for (const name of called(K, job.text)) {
      const f = fold(name).replace(/^the /, '');
      if (add.some(x => fold(x.s.artist + ' ' + x.s.title).includes(f))) continue;
      const L = await this.loved({ ...o, artists: [name] }, d.chapters, { used, each: 2 }),
        by = L.length ? L : await this.asked([name], d.chapters, '', job.text);
      for (const x of by) {
        const c = d.chapters.some(c => c.from)
          ? d.chapters.find(c => c.id === x.ch)
          : d.chapters.reduce((a, c) =>
              fit(x.s.feel, { energy: c.energy }) > fit(x.s.feel, { energy: a.energy }) ? c : a,
            );
        take({ ...x, note: '', why: x.s.year ? `Asked for · ${x.s.year}` : 'Asked for' }, c || d.chapters[0]);
      }
    }
    d.rev++;
    for (const id of Object.keys(d.marks)) if (lose.has(id)) delete d.marks[id];
    for (const id in r.rename || {}) {
      const c = d.chapters.find(c => c.id === id);
      if (c) c.title = S(r.rename[id], 44) || c.title;
    }
    /* A new song takes its place in time among the ones that stay. In a list without years it takes the place of one that went. */
    const songs = kept.map(({ fresh, ...s }) => s),
      were = d.songs.map(s => s.id),
      free = gone.map(s => [s.ch, were.indexOf(s.id)]);
    for (const x of add) {
      const s = { ...line(x), ...(x.note ? { note: x.note } : {}), rev: d.rev, fresh: true },
        c = d.chapters.find(c => c.id === s.ch);
      let k = songs.findLastIndex(z => z.ch === s.ch && (z.y || 0) <= (s.y || 0));
      if (c && !c.place && !c.from && !c.genre) {
        const f = free.findIndex(q => q[0] === s.ch),
          spot = f < 0 ? Infinity : free.splice(f, 1)[0][1];
        k = songs.findLastIndex(
          z => z.ch === s.ch && (were.includes(z.id) ? were.indexOf(z.id) : (z.spot ?? 0)) < spot,
        );
        if (spot < Infinity) s.spot = spot;
      }
      if (k < 0) {
        k = songs.findIndex(z => z.ch === s.ch) - 1;
        if (k < -1) {
          const ci = d.chapters.findIndex(c => c.id === s.ch);
          k = songs.findLastIndex(z => d.chapters.findIndex(c => c.id === z.ch) < ci);
        }
      }
      songs.splice(k + 1, 0, s);
    }
    d.songs = songs.map(({ spot, ...s }) => s);
    this.join();
    d.state = 'ready';
    this.spent();
    const n = add.length,
      first = [...add].sort((a, b) => /^Asked for/.test(b.why) - /^Asked for/.test(a.why)), // what was called by name is named first
      no = [...(o.dislikes?.names || []), o.dislikes?.after ? `new pop after ${o.dislikes.after}` : ''].filter(Boolean),
      list = L => (L.length < 2 ? L.join('') : L.slice(0, -1).join(', ') + ' and ' + L[L.length - 1]),
      did =
        n || gone.length
          ? `${gone.length ? `${gone.length} out` : 'Nothing out'}. ${n ? `In: ${list(first.slice(0, 5).map(x => `“${x.s.title}” by ${x.s.artist.split(',')[0]}`))}${n > 5 ? `, and ${n - 5} more` : ''}.` : 'I found nothing to put in their place.'}`
          : 'I found nothing better for that. Name an artist, a genre or a year and I will look there.',
      words = r.say ? `${S(r.say, 260)} ${did}` : `${did}${no.length ? ` I am leaving out ${list(no)}.` : ''}`;
    d.log.push({
      k: 'say',
      by: 'house',
      at: Date.now(),
      text: words,
      rev: d.rev,
      add: add.map(x => x.s.id),
      out: gone.length,
    });
    await this.speak();
    await this.save();
  }

  /* ---- made or changed by an outside agent, or by hand ---- */
  async open(id, req) {
    const now = Date.now(),
      d = (this.doc = {
        id,
        key: newKey(),
        open: '',
        lib: DATA,
        v: 0,
        title: S(req.title, 80) || 'Playlist',
        for: S(req.for, 60),
        by: S(req.by, 40),
        agent: req.agent ? 'guest' : 'house',
        guest: S(req.agent, 40) || 'Your agent',
        state: 'ready',
        made: now,
        at: now,
        brief: { text: S(req.about, 1200), born: +req.born || 0, legs: [], genres: [], length: 0 },
        chapters: [],
        songs: [],
        marks: {},
        log: [],
        rev: 1,
        gone: [],
      });
    const said = { miss: [], named: [] };
    try {
      await this.shelf.core();
      for (const c of (req.chapters || []).slice(0, 24)) {
        const ch = this.section(c);
        d.chapters.push(ch);
        this.put(ch, await this.look(c.songs || [], () => ch, !!req.agent), said);
      }
    } catch (e) {
      this.doc = null; // nothing half made stays behind
      throw e;
    }
    if (req.about) d.log.push({ k: 'say', by: 'guest', text: S(req.about, 1200), at: now, rev: 1 });
    if ([...d.chapters, ...d.songs].some(x => x.talk)) d.host = 'own';
    await this.save();
    return { doc: this.view(MAKER), key: d.key, ...said };
  }
  /* A new section, with a key nobody has. The library's start file has to be there (`shelf.core`). */
  section(c) {
    const p = c.place ? this.shelf.kitchen.findPlace(c.place) : null;
    return {
      id: 'c' + (this.doc.chapters.reduce((m, x) => Math.max(m, +x.id.slice(1) || 0), 0) + 1),
      title: S(c.title, 60) || (p ? p.name : 'Songs'),
      place: p?.iso || '',
      city: S(p?.city, 40),
      from: +c.from || 0,
      to: +c.to || +c.from || 0,
      ...(c.talk ? { talk: S(c.talk, TALK * 1.5) } : {}),
    };
  }
  /* Songs as someone named them, looked up; nothing is changed yet. `of(i)` is the section song i is meant for. `strict`: an agent named
     them, and when a title names a recording that nobody has it is told so, and gets no other one in its place. */
  async look(songs, of, strict) {
    const W = songs.slice(0, MAX).map(q => ({
        q: typeof q === 'string' ? {} : q,
        ref: String(typeof q === 'string' ? q : q.id || q.song || [q.artist, q.title].filter(Boolean).join(' - ')),
      })),
      R = await this.shelf.resolveAll(W.map(w => w.ref)),
      far = W.flatMap(({ ref }, i) => {
        const m = ref.split(/\s+[-–—]\s+/);
        return (R[i] && !R[i].other) || m.length < 2
          ? []
          : [{ i, artist: m[0], title: m.slice(1).join(' '), cc: of(i).place }];
      }),
      Z = await this.shelf.outsideAll(far),
      A = Object.fromEntries(far.map((f, k) => [f.i, Z[k]]));
    return Promise.all(
      W.map(async ({ q, ref }, i) => {
        const s = R[i]?.song,
          a = A[i],
          ch = of(i);
        if (!a && (!s || (R[i].other && strict))) {
          const near = s || !strict ? [] : (await this.shelf.near(ref).catch(() => [])).map(r => r.song);
          return {
            no:
              ref.slice(0, 120) +
              (s
                ? ` (only another recording is here: ${s.id} | ${s.year || '?'} | ${s.title} – ${s.artist}. Add it by that id if it will do)`
                : a === false
                  ? ' (no catalogue answered just now, so try it again later)'
                  : near.length
                    ? `. Nearest here: ${near.map(x => `${x.id} | ${x.year || '?'} | ${x.title} – ${x.artist}`).join('; ')}. Add one by its id if it is what you mean`
                    : ''),
          };
        }
        if (a)
          this.suggest(
            [
              {
                title: a.title,
                artist: a.artist,
                year: a.year,
                place: ch.place,
                why: S(q.why, 200) || 'Used in a playlist',
                ap: a.ap,
              },
            ],
            this.doc.guest || 'agent',
          );
        const x = a ? outside(a, '') : { s, y: s.year || ch.from, why: '' };
        return {
          x,
          why: x.s.cc || x.y ? await this.fact(x, ch) : '',
          note: S(q.why, 200),
          talk: S(q.talk, TALK),
          named: ref.replace(/^s_/, '') !== x.s.id,
          other: !!R[i]?.other && !a,
        };
      }),
    );
  }
  /* Puts them into a section: at its end, behind the song `after`, or `first`. `hand`: the listener puts them in, so they are no news.
     `said` collects what was not found and what was found by name. Answers the keys of what went in. */
  put(ch, found, said, { after, first, hand } = {}) {
    const d = this.doc,
      ids = [],
      mine = d.songs.findIndex(s => s.ch === ch.id),
      behind = after ? d.songs.findIndex(s => s.id === after) : -1,
      ci = d.chapters.indexOf(ch);
    let at =
      behind >= 0
        ? behind + 1
        : mine < 0
          ? d.songs.findLastIndex(s => d.chapters.findIndex(c => c.id === s.ch) < ci) + 1 // its section is still empty
          : first
            ? mine
            : d.songs.findLastIndex(s => s.ch === ch.id) + 1;
    for (const f of found) {
      if (f.no) {
        said.miss.push(f.no);
        continue;
      }
      const here = d.songs.filter(s => !s.out);
      if (here.length >= MAX) {
        said.miss.push('The playlist is full at ' + MAX + ' songs.');
        break;
      }
      const id = f.x.s.id;
      if (here.some(s => s.id === id)) continue;
      d.songs.splice(at++, 0, {
        ...line({ ...f.x, ch: ch.id, why: f.why }),
        ...(f.note ? { note: f.note } : {}),
        ...(f.talk ? { talk: f.talk } : {}),
        rev: d.rev,
        ...(d.rev > 1 && !hand ? { fresh: true } : {}),
      });
      ids.push(id);
      if (f.named) said.named.push(id);
      if (f.other) said.other = (said.other || 0) + 1;
    }
    return ids;
  }
  /* What the library itself knows about the song in that place, for the small line under its title. */
  async fact(x, ch) {
    try {
      const r = await this.shelf.song(x.s.id),
        C = this.shelf.kitchen.C,
        near = h => h[1] && (!x.s.year || Math.abs(h[1] - x.s.year) <= 3),
        there = [...new Set([ch.place, ...this.doc.chapters.map(c => c.place)])].filter(Boolean),
        L = (r?.in || []).filter(near),
        h = there.length ? there.map(p => L.find(h => h[0] === p)).find(Boolean) : L[0];
      if (h) {
        const n = (C.cty[h[0]]?.the ? 'the ' : '') + C.cty[h[0]]?.name;
        return h[4] > 1
          ? `No. 1 in ${n} for ${h[4]} weeks, ${h[1]}`
          : h[3] === 1
            ? `No. 1 in ${n}, ${h[1]}`
            : `On the charts in ${n}, ${h[1]}`;
      }
      return [C.gen[x.s.genres?.[0]]?.name || C.cty[x.s.cc]?.name, x.s.year].filter(Boolean).join(', ');
    } catch (e) {
      return '';
    }
  }
  /* In a list that follows no life a chart in Norway says little: what kind of song it is, and where from. */
  kind(s) {
    const C = this.shelf.kitchen.C,
      g = C.gen[s.genres?.[0]]?.name.replace(/\s*\(.*\)/, ''),
      w = (s.tags?.[0] || '').slice(1);
    return [g || (w === 'holiday' ? '' : WORDS[w]), C.cty[s.cc]?.name].filter(Boolean).join(', ');
  }
  /* A chapter left with a song or none after a review joins the one before it, when both are of the same place. */
  join() {
    const d = this.doc;
    for (let i = d.chapters.length - 1; i > 0; i--) {
      const c = d.chapters[i],
        b = d.chapters[i - 1];
      if (!c.place || c.place !== b.place || d.songs.filter(s => s.ch === c.id).length > 1) continue;
      const m = /^(.*), age (\d+) to (\d+)$/.exec(b.title),
        k = /^(.*), age (\d+) to (\d+)$/.exec(c.title);
      if (!m || !k || m[1] !== k[1]) continue;
      b.title = `${m[1]}, age ${m[2]} to ${k[3]}`;
      b.to = Math.max(b.to || 0, c.to || 0);
      for (const s of d.songs) if (s.ch === c.id) s.ch = b.id;
      d.chapters.splice(i, 1);
    }
  }
  /* The whole order at once, sections and songs: [{id, title, songs: [ids]}]. A section nobody knew is made. A song the sender did not
     know of, because it came in a moment ago, stays in its section. */
  arrange(layout) {
    const d = this.doc,
      left = new Map(d.songs.map(s => [s.id, s])),
      C = [],
      put = new Map();
    for (const c of layout.slice(0, 40)) {
      const old = d.chapters.find(x => x.id === c.id),
        id =
          old || /^c\d{1,4}$/.test(c.id || '')
            ? c.id
            : 'c' + (Math.max(0, ...d.chapters.map(x => +x.id.slice(1) || 0)) + 1 + C.length);
      if (put.has(id)) continue;
      C.push({
        ...(old || { place: '', city: '', from: 0, to: 0, own: true }),
        id,
        title: S(c.title, 60) || old?.title || 'Songs',
      });
      put.set(id, []);
      for (const k of c.songs || []) {
        const s = left.get(String(k));
        if (s) put.get(id).push({ ...s, ch: id });
        left.delete(String(k));
      }
    }
    if (!C.length) return;
    for (const s of left.values()) {
      const id = put.has(s.ch) ? s.ch : C[C.length - 1].id;
      put.get(id).push({ ...s, ch: id });
    }
    d.chapters = C;
    d.songs = C.flatMap(c => put.get(c.id));
  }
  async edit(e, by = 'guest') {
    const d = this.doc;
    if (!d) return null;
    const said = { miss: [], named: [], notes: [] },
      strict = by === 'guest',
      hand = by === 'listener',
      out = new Set((e.remove || []).map(x => String(x).replace(/^s_/, ''))),
      adds = (e.add || []).slice(0, MAX),
      key = a => String(a.after || '').replace(/^s_/, ''),
      /* the song that another is to follow, by its key or its name, whether it stays or goes in this same edit */
      lead = a =>
        key(a) &&
        key(a) !== 'start' &&
        (d.songs.find(s => s.id === key(a)) ||
          d.songs.find(s => [fold(s.s[1]), fold(`${s.s[2]} - ${s.s[1]}`)].includes(fold(key(a))))),
      told = a => a.chapter && d.chapters.find(c => c.id === a.chapter || fold(c.title) === fold(a.chapter)),
      place = a => told(a) || d.chapters.find(c => c.id === lead(a)?.ch) || d.chapters[d.chapters.length - 1];
    /* Everything is looked up first. A library that does not answer then leaves the playlist as it was. */
    await this.shelf.core();
    const parts = (e.chapters || []).slice(0, 24).map(c => ({ c, old: c.id && d.chapters.find(z => z.id === c.id) }));
    for (const p of parts)
      p.found = p.c.songs?.length ? await this.look(p.c.songs, () => p.old || this.section(p.c), strict) : [];
    const found = adds.length ? await this.look(adds, i => place(adds[i]) || {}, strict) : [];

    if (strict) {
      d.rev++;
      d.agent = 'guest';
      if (e.agent) d.guest = S(e.agent, 40);
      for (const s of d.songs) delete s.fresh;
    }
    if (e.title) d.title = S(e.title, 80);
    if (e.for !== undefined) d.for = S(e.for, 60);
    /* A song that goes keeps its place until the new ones have theirs, so one put "after" it stands where it stood. */
    const gone = d.songs.filter(s => out.has(s.id)),
      ids = new Set(d.songs.filter(s => !out.has(s.id)).map(s => s.id));
    for (const s of gone) s.out = true;
    if (gone.length)
      d.gone = [
        ...(d.gone || []),
        ...gone.map(s => ({ id: s.id, t: s.s[1], a: s.s[2], note: d.marks[s.id]?.note || '', rev: d.rev })),
      ].slice(-200);
    for (const s of gone) delete d.marks[s.id];
    if (gone.some(s => s.rec)) await this.ctx.storage.delete(gone.map(s => 'voice:' + s.id).slice(0, 128));
    for (const { c, old, found } of parts) {
      const ch = old || this.section(c);
      if (!old) d.chapters.push(ch);
      else {
        if (c.title) ch.title = S(c.title, 60);
        if (c.from) ch.from = +c.from;
        if (c.to) ch.to = +c.to;
        if (c.talk !== undefined) this.words(ch, c.talk);
      }
      this.put(ch, found, said, { hand });
    }
    const behind = new Map(); // several songs put after the same one keep the order they are given in
    for (const [i, a] of adds.entries()) {
      let c = place(a);
      if (!c) d.chapters.push((c = this.section({ title: 'Songs' })));
      const l = lead(a),
        first = key(a) === 'start',
        fits = first || (l && l.ch === c.id), // a place in another section is no place in this one
        mark = first ? 'start ' + c.id : l?.id,
        [id] = this.put(c, [found[i]], said, { hand, first, after: fits ? behind.get(mark) || l?.id : '' });
      if (!id) continue;
      if (fits) behind.set(mark, id);
      const t = `“${found[i].x.s.title}”`;
      if (key(a) && !fits)
        said.notes.push(
          `${t} stands at the end of “${c.title}”: ${l ? 'the song it was to follow is in another section' : `there is no song ${key(a).slice(0, 80)} here to follow`}.`,
        );
      else if (a.chapter && !told(a))
        said.notes.push(`${t} went into “${c.title}”: there is no section “${S(a.chapter, 60)}”.`);
    }
    d.songs = d.songs.filter(s => !s.out);
    for (const w of (e.talk || []).slice(0, MAX + 40)) {
      const k = String(w.id || '').replace(/^s_/, ''),
        x = d.songs.find(s => s.id === k) || d.chapters.find(c => c.id === k);
      if (x) this.words(x, w.text);
      else said.notes.push(`Nothing here has the id ${k.slice(0, 40)}, so nothing is said before it.`);
    }
    /* words written by hand or by an agent stay as they are: the site's host does not write over them any more */
    if (e.talk?.length || [...(e.chapters || []), ...adds].some(x => x.talk)) d.host = 'own';
    if (e.order) {
      const m = new Map(d.songs.map(s => [s.id, s])),
        L = e.order.map(x => m.get(String(x))).filter(Boolean);
      if (L.length === d.songs.length) d.songs = L;
    }
    if (e.layout) this.arrange(e.layout);
    if (e.flow === true) {
      await this.fresh();
      const r = this.carry();
      if (r) this.arrange(r.layout);
      else
        said.notes.push('Too few of these songs were measured to lay them out by energy: give the order in "layout".');
    }
    for (const mv of e.move || []) {
      const i = d.songs.findIndex(s => s.id === mv.id);
      if (i < 0) continue;
      const [s] = d.songs.splice(i, 1);
      if (mv.ch && d.chapters.some(c => c.id === mv.ch)) s.ch = mv.ch;
      const k = mv.after
        ? d.songs.findIndex(z => z.id === mv.after) + 1
        : Math.max(
            0,
            d.songs.findIndex(z => z.ch === s.ch),
          );
      d.songs.splice(k, 0, s);
    }
    d.chapters = d.chapters.filter(
      c => c.own || d.songs.some(s => s.ch === c.id) || (e.chapters || []).some(x => x.id === c.id),
    );
    const added = d.songs.filter(s => !ids.has(s.id));
    await this.speak();
    if (by === 'guest') {
      d.state = 'ready';
      d.log.push({
        k: 'say',
        by: 'guest',
        at: Date.now(),
        text:
          S(e.say, 1200) ||
          (e.talk?.length && !gone.length && !added.length
            ? 'The host has something to say between the songs now.'
            : `${gone.length} out, ${added.length} in.`),
        rev: d.rev,
        add: added.map(s => s.id),
        out: gone.length,
      });
    }
    await this.save();
    return { doc: d, ...said, added: added.map(s => s.id) };
  }
  /* What the host says before a song or a section; no words, and nothing is said. */
  words(x, text) {
    const w = S(text, x.s ? TALK : TALK * 1.5);
    if (w !== x.talk) delete x.rec;
    if (w) x.talk = w;
    else delete x.talk;
  }
  /* The site's own host, with what the library knows; or `off`, and nobody speaks any more. */
  async host({ off } = {}) {
    const d = this.doc;
    if (off) for (const x of [...d.chapters, ...d.songs]) this.words(x, '');
    else for (const c of d.chapters) this.words(c, '');
    d.host = off ? '' : 'house';
    await this.speak();
    await this.save();
    return d;
  }
  /* What the site's host says is written again whenever the songs or their order have changed: "and now thirty years back" has to stay true. */
  async speak() {
    const d = this.doc,
      K = this.shelf.kitchen;
    if (d.host !== 'house') return;
    await this.shelf.core();
    await this.fresh();
    const G = [...new Set(d.songs.map(s => (s.s[5] || [])[0]).filter(g => K.C.gen[g]))],
      F = await Promise.all(G.map(g => this.shelf.file(`g/${g}.json`).catch(() => null))),
      hooks = Object.fromEntries(G.map((g, i) => [g, F[i]?.hook])),
      /* which songs get a word does not depend on what Wikipedia adds, so only those are looked up */
      R = await this.shelf.resolveAll(script(d, K.C, hooks).map(w => w.id)).catch(() => []),
      wiki = Object.fromEntries(R.filter(r => r?.w).map(r => [r.song.id, r.w])),
      T = new Map(script(d, K.C, hooks, wiki).map(w => [w.id, w.text]));
    for (const s of d.songs) this.words(s, T.get(s.id));
  }
  /* The same words as sound, made on the device of somebody who may work on the playlist (app/core/voice.js), for everyone who hears it. `m`
     is the seal of the words that were read: those of a moment ago are of no use. */
  async record(id, { v, m }, b) {
    const x = this.said(id);
    if (!x || seal(x.talk) !== m || !/^[ab][fm]_[a-z]{2,12}$/.test(v)) return {};
    await this.ctx.storage.put('voice:' + id, { m, b });
    x.rec = v;
    await this.save();
    return { ok: true };
  }
  async voice(id) {
    const x = this.said(id),
      had = x?.rec && (await this.ctx.storage.get('voice:' + id));
    return had?.m === seal(x?.talk) ? { sound: had.b } : {};
  }
  said(id) {
    return [...this.doc.songs, ...this.doc.chapters].find(x => x.id === id && x.talk);
  }
  async wipe() {
    this.tell({ t: 'gone' });
    await this.ctx.storage.deleteAlarm();
    await this.ctx.storage.deleteAll();
    this.doc = null;
    return true;
  }
}
/* The songs somebody said were theirs, each in the chapter of its year; of too many, as many of each chapter as it can take. */
const spread = (L, C, most) => {
  const far = (c, y) => Math.max(c.from - y, y - c.to, 0),
    A = L.map(x => ({ ...x, ch: C.reduce((a, c) => (far(c, x.y) < far(a, x.y) ? c : a), C[0]).id }));
  if (A.length <= most) return A;
  const by = C.map(c => A.filter(x => x.ch === c.id)),
    out = [];
  for (let i = 0; out.length < most && by.some(B => B[i]); i++)
    for (const B of by) if (B[i] && out.length < most) out.push(B[i]);
  return out;
};
/* A function of the accounts database, asked as a visitor or, with their token, as a person. */
export const rpc = (env, fn, body, token) =>
  fetch(`${env.DB_URL}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: {
      apikey: env.DB_KEY,
      Authorization: 'Bearer ' + (token || env.DB_KEY),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
const outside = (a, why) => ({
  s: {
    id: a.ap ? 'ap' + a.ap : 'dz' + a.dz, // not a key of ours: it is known by the service's number
    title: a.title,
    artist: a.artist,
    aids: [],
    year: a.year,
    genres: [],
    art: a.art,
    prev: a.prev,
    dz: a.dz || 0,
    yt: '',
    pop: 0,
    cc: '',
    sv: a.ap ? 2 : 0,
  },
  y: a.year,
  why: [why, a.year].filter(Boolean).join(' · '),
});
/* Songs the library should have. They go to the owner's list in Admin; nothing enters the library by itself. */
export async function suggest(env, L, by, room) {
  const rows = L.slice(0, 40)
    .map(s => ({
      title: S(s.title, 200),
      artist: S(s.artist, 200),
      year: +s.year || null,
      place: /^[A-Z]{2}$/.test(s.place || '') ? s.place : null,
      why: S(s.why, 400),
      apple: +s.ap || null,
      by: S(by, 40) || 'agent',
      room: room || null,
    }))
    .filter(s => s.title && s.artist);
  if (!rows.length || !env.DB_URL) return 0;
  const r = await rpc(env, 'suggest_songs', { items: rows });
  return r.ok ? +(await r.text()) || rows.length : 0;
}
/* A problem an agent ran into, for the owner's list in Admin. */
export async function tell(env, items) {
  if (!env.DB_URL) return false;
  try {
    const r = await rpc(env, 'report_problem', items);
    return r.ok && (await r.text()) === 'true';
  } catch (e) {
    return false;
  }
}
