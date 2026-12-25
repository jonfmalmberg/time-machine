/* A listening room: people in one house or in several cities, one list of songs that are coming, and a DJ who listens to all of them.
   Whoever has the address may come in, with a name and without an account. The one who opened it holds its key and can do a little more.
   Each device says whether it plays the songs or is only a remote. The room keeps the time: it knows which song is on and since when, and
   the devices that play follow it. What the DJ understands is in evening.js, what it makes of votes and requests in
   shared/dj.js, and the game that can be played in between in game.js. */
import { DurableObject } from 'cloudflare:workers';
import { RemoteShelf } from './shelf.js';
import { elsewhere } from './agent.js';
import { answer, evening, PLAYS } from './evening.js';
import { newKey } from './ids.js';
import { intro } from '../shared/host.js';
import * as DJ from '../shared/dj.js';
import * as G from './game.js';
import { alone, line as row, XMAS } from '../shared/cook.js';
import { fold, NOW, song } from '../shared/model.js';

const S = (v, n) =>
    String(v ?? '')
      .replace(/[\u0000-\u001f]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, n),
  SEATS = 120, // people who may ever sit down in one room
  ASKS = 300, // lines of the conversation that are kept
  LEAD = 2200, // the devices get this long to load a song
  REST = 25000, // a room where nobody plays any more waits so long before it stops the clock
  STAY = 30 * 864e5, // and is cleared away so long after the last visit
  HOLD = 260, // units of the model's allowance set aside while it thinks
  SAID = 12.5, // letters a second, as a device reads them to people
  UNNAMED = 'Listening room',
  GAME = 'Guess the music';
const total = a => Object.values(a.votes || {}).reduce((s, v) => s + v, 0);
/* "Family evening at my mother's. Eleven people, …" is called by its first words until somebody calls it something else. */
const called = text => {
  const t = S(text, 200)
    .split(/[.!?,;:]|\s[-–—]\s/)[0]
    .trim();
  return t.length > 3 && t.length <= 42 ? t[0].toUpperCase() + t.slice(1) : '';
};

export class Party extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.pools = {};
    this.quick = new Map(); // seat -> what it sent in the last seconds, against somebody leaning on a button
    ctx.blockConcurrencyWhile(async () => {
      this.d = (await ctx.storage.get('doc')) || null;
    });
    try {
      ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
    } catch (e) {}
  }
  get shelf() {
    return (this._s ||= new RemoteShelf(this.env, this.ctx.exports.Files));
  }
  get ai() {
    return (this._a ||= { AI: this.env.MODEL ? elsewhere(this.env.MODEL) : this.env.AI, meter: { n: 0 } });
  }
  /* What the model does here is paid from the same allowance as playlists, and no more than is set aside. */
  async think(f) {
    const desk = this.env.DESKS.get(this.env.DESKS.idFromName('desk')),
      held = await desk.take(HOLD).catch(() => true);
    this.ai.meter.shut = !held;
    this.ai.meter.n = 0;
    try {
      return await f(this.ai);
    } finally {
      this.d.cost = Math.round((this.d.cost || 0) + this.ai.meter.n);
      if (held) await desk.book(this.ai.meter.n - HOLD).catch(() => {});
    }
  }

  /* ---- opened, looked at, kept ---- */
  /* `from`: a playlist to begin with, {title, songs: [ids]}. */
  async start(id, req) {
    if (this.d) return null;
    const now = Date.now(),
      from = Array.isArray(req.from?.songs) && {
        title: S(req.from.title, 60),
        songs: req.from.songs.slice(0, 200).map(x => S(x, 14)),
      };
    this.d = {
      id,
      key: newKey(),
      v: 0,
      title: S(req.title, 60) || called(req.text) || from?.title || UNNAMED,
      about: S(req.text, 800),
      from: from || null,
      minutes: Math.max(30, Math.min(720, +req.minutes || 180)),
      made: now,
      seen: now,
      state: 'thinking', // thinking, open, over
      seats: {}, // a device's secret -> {i its public number, n name, c colour, host, out}
      people: 0,
      arc: [],
      plan: null,
      named: [],
      spent: 0, // minutes of music so far
      lift: 0,
      round: 0,
      now: null,
      next: [],
      done: [],
      gone: [],
      asks: [],
      taste: {},
      here: 1,
      count: 0,
      voice: !!req.voice, // the DJ says a few words between the songs, on the devices that play
      /* the listener's own assistant, when it is the DJ (`agent` below): {name, songs it begins with, parts it has planned, welcome} */
      dj: req.dj ? { ...req.dj, words: undefined } : null,
      words: req.dj?.words || {}, // what it says before songs that are still to come: {song: text}
      due: { think: now },
      game: null, // "Guess the music" (game.js)
      plain: !!req.game, // opened for the game: the evening after it is planned by rule
    };
    if (req.game) G.lobby(this, { i: '' }, req.game);
    await this.keep();
    return { id, key: this.d.key };
  }
  /* What anybody with the address may know before coming in. */
  look() {
    const d = this.d;
    return d && { title: d.title, state: d.state, here: this.present().size, now: d.now?.s || null };
  }
  /* The evening as a playlist: what was played, part by part. */
  async songs() {
    const d = this.d;
    if (!d) return null;
    if (d.game?.log.length) return { title: GAME, chapters: [{ title: GAME, songs: d.game.log.map(x => x.s[0]) }] };
    const L = [...d.done.filter(x => !x.mute), ...(d.now ? [{ s: d.now.s, part: d.now.part }] : [])],
      parts = [];
    for (const x of L) {
      if (parts.at(-1)?.title !== (x.part || d.title)) parts.push({ title: x.part || d.title, songs: [] });
      parts.at(-1).songs.push(x.s[0]);
    }
    return { title: d.title, chapters: parts };
  }

  /* ---- what has to happen later ---- */
  async keep() {
    const d = this.d,
      T = Object.values(d.due).filter(Boolean);
    d.v++;
    await this.ctx.storage.put('doc', d);
    await this.ctx.storage.setAlarm(Math.max(Date.now() + 5, Math.min(...T, d.seen + STAY)));
  }
  async alarm() {
    const d = this.d;
    if (!d) return;
    const now = Date.now(),
      past = k => d.due[k] && d.due[k] <= now + 40;
    if (now >= d.seen + STAY) {
      this.tell({ t: 'gone' });
      this.d = null;
      return this.ctx.storage.deleteAll();
    }
    if (past('think')) {
      d.tries = (d.tries || 0) + 1;
      d.due.think = d.tries < 4 ? now + 60000 : 0; // should this one be cut off in the middle
      await this.keep();
      try {
        await this.ready();
        delete d.due.think;
      } catch (e) {
        console.error('party', e?.stack || e);
        if (d.due.think) d.due.think = Date.now() + 2000;
      }
    }
    if (past('game')) {
      await G.step(this);
      await this.keep();
      this.tell(this.parts('game', 'now', 'next', 'head'));
    }
    if (past('rest')) {
      delete d.due.rest;
      if (!this.speakers()) this.halt();
    }
    if (past('say')) {
      delete d.due.say;
      await this.prepare();
      this.tell(this.parts('next'));
    }
    if (past('end')) {
      delete d.due.end;
      const parts = await this.on();
      await this.keep();
      return this.tell(this.parts(...parts));
    }
    await this.keep();
  }

  /* ---- the evening is planned ---- */
  async ready() {
    const d = this.d,
      K = this.shelf.kitchen;
    await this.shelf.core();
    const ids = d.dj?.songs?.length ? d.dj.songs : d.from?.songs || [],
      base = ids.length ? (await this.shelf.songs(ids)).filter(Boolean).map(r => r.song) : [],
      plan = ai => evening(ai, K, d.about, d.minutes, base, d.dj?.parts),
      p = d.dj?.songs || d.plain ? await plan({ meter: { shut: true } }) : await this.think(plan);
    d.plan = p.o;
    if (p.title && d.title === UNNAMED) d.title = S(p.title, 60);
    d.arc = DJ.arc(p.o.sections, d.minutes);
    const R = await this.shelf.resolveAll(p.o.sections.flatMap(s => s.songs));
    let i = 0;
    d.named = p.o.sections.map(s =>
      s.songs
        .map(() => R[i++])
        .filter(r => r && !r.other)
        .map(r => row({ s: r.song }).s),
    );
    d.base = base.filter(s => s.sv & PLAYS).map(s => row({ s }).s);
    d.spices = p.spices; // Christmas, or the countries people come from: what the evening should taste of
    await this.list();
    d.state = 'open';
    if (d.dj?.welcome) this.say(d.dj.welcome, false, d.dj.name);
    else if (p.say) this.say(p.say);
    if (d.voice) d.due.say = Date.now();
    this.tell(this.whole());
  }
  /* The candidates for a part of the evening. They are not kept with the room: after a pause they are looked up again. */
  async pool(i) {
    const d = this.d,
      K = this.shelf.kitchen,
      sec = d.plan.sections[i],
      fits = L =>
        L.filter(x => x.s.sv & PLAYS)
          .slice(0, 500)
          .map(x => ({ v: x.v, t: row(x).s }));
    if (!sec || this.pools[i]) return;
    await this.shelf.core();
    this.pools[i] = fits(await K.sectionPool(sec, d.plan, (d.named[i] || []).map(song)));
    this.pools.spices ||= (d.spices || []).map(p => ({ ...p, L: {} }));
    for (const p of this.pools.spices)
      if (p.about) p.L[i] = p.any ||= fits(await this.about(p.about, p.land));
      else {
        const L = await K.sectionPool({ ...sec, genres: [], songs: [] }, { ...d.plan, only: [p.land] }, []);
        p.L[i] = fits(L.filter(x => !alone(x.s, sec.genres)));
      }
  }
  /* Songs about something, such as Christmas, from everywhere or from one country. */
  async about(what, land) {
    const o = { ...this.d.plan, subject: what, xmas: /christmas/i.test(what), length: 60 },
      { pool } = await (this.pools.abouts ||= this.shelf
        .titled(o.words || [])
        .then(L => this.shelf.kitchen.subjectPool(o, [], L)));
    return land ? pool.filter(x => x.s.cc === land) : pool;
  }
  /* Everything that is coming, brought up to date. */
  async list() {
    const d = this.d;
    if (!d.plan) return;
    d.here = Math.max(1, this.present().size);
    /* livelier, calmer: each such wish counts for forty minutes, the more the more people second it */
    const wish = d.asks
      .filter(a => a.kind === 'lift' && Date.now() - a.at < 24e5)
      .reduce((s, a) => s + a.way * 0.8 * Math.max(0, total(a)), 0);
    d.lift = Math.max(-2.5, Math.min(2.5, wish));
    const left = this.left();
    await this.pool(DJ.moment(d.arc, d.spent + left / 60).i);
    await this.pool(DJ.moment(d.arc, d.spent + (left + DJ.AHEAD * DJ.SONG) / 60).i);
    this.pools.base = d.base;
    for (const x of DJ.replan(d, this.pools, left)) this.say(`“${x.s[1]}” is out. Half the room said no.`, true);
    if (d.ready && d.ready.q !== d.next[0]?.q && (!d.now || this.left() > 9)) d.due.say = Date.now() + 1500; // another song is next now
    /* what is settled needs its candidates no longer */
    for (const a of d.asks)
      if (a.L && !d.next.some(x => x.by === a.i))
        if (a.none || a.out || (a.got && a.kind === 'song') || Date.now() - a.at > 72e5) delete a.L;
  }
  /* What the DJ says before the next song is written in the last minute of this one, so that a device has the time to record it. It is of use
     for that one song only. */
  async prepare() {
    const d = this.d,
      x = d.next[0],
      K = this.shelf.kitchen;
    if (!d.voice || !x || d.ready?.q === x.q) return;
    await this.shelf.core();
    const m = DJ.moment(d.arc, d.spent + (d.now ? (d.now.dur || DJ.SONG) / 60 : 0)).i,
      own = d.words?.[x.s[0]],
      g = !own && (x.s[5] || []).find(g => K.C.gen[g]),
      t =
        own ||
        intro(d, x, K.C, {
          part: d.part !== undefined && m !== d.part ? d.arc[m].title : '',
          hook: g && (await this.shelf.file(`g/${g}.json`).catch(() => null))?.hook,
          wiki: (await this.shelf.song(x.s[0]).catch(() => null))?.w,
        });
    if (t) d.ready = { q: x.q, t, g, sec: t.length / SAID };
  }
  left() {
    const n = this.d.now;
    return n ? Math.max(0, (n.dur || DJ.SONG) - this.pos()) : 0;
  }
  pos() {
    const n = this.d.now;
    return !n ? 0 : n.at ? (Date.now() - n.at) / 1000 : n.pos || 0;
  }

  /* ---- one song after the other ---- */
  async on(mute) {
    const d = this.d,
      was = d.now;
    if (d.words?.[d.next[0]?.s[0]] && d.ready?.q !== d.next[0].q) await this.prepare(); // the agent's own words are not left out
    if (was) d.spent += Math.max(0, Math.min(this.pos(), was.dur || 600)) / 60;
    const part = DJ.moment(d.arc, d.spent).i,
      said = d.ready?.q === d.next[0]?.q && d.ready,
      /* as long as the devices that made a recording say, or as the others are thought to take */
      sec =
        said &&
        Math.max(...Object.values(said.by || {}), Object.keys(said.by || {}).length < this.speakers() ? said.sec : 0),
      n = DJ.step(d, Date.now() + (said ? sec * 1000 : 0) + LEAD);
    if (was) Object.assign(d.done.at(-1), { part: was.part, ...(mute ? { mute: true } : {}) });
    if (d.done.length > 400) d.done = d.done.slice(-400);
    if (d.part !== undefined && part !== d.part) this.say(`Now: ${d.arc[part].title}`, true);
    d.part = part;
    delete d.ready;
    delete d.due.say;
    delete d.due.end;
    d.quiet = said ? 0 : (d.quiet ?? 9) + 1;
    const own = n && d.words?.[n.s[0]];
    if (n && said) {
      n.say = said.t;
      if (own) n.from = d.dj?.name;
      this.say(said.t, false, own && d.dj?.name);
      if (said.g) d.told = [...(d.told || []), said.g].slice(-60);
    } else if (own) this.say(own, false, d.dj?.name); // nobody speaks here, so it is there to read
    if (own) delete d.words[n.s[0]];
    if (n) {
      n.part = d.arc[part]?.title;
      if (this.speakers()) this.clock();
      else n.at = n.pos = 0;
    }
    await this.list();
    this.wake();
    return ['now', 'next', 'asks', 'head'];
  }
  /* When the song that is on will be over. Until a player has said how long it is, the room only makes sure that it does not hang. */
  clock() {
    const n = this.d.now;
    if (n?.game) return; // the game has a clock of its own
    if (n?.at) this.d.due.end = n.at + (n.dur ? n.dur * 1000 + 400 : 9e5);
    if (n?.at && n.dur && this.d.voice) this.d.due.say = Math.max(Date.now() + 500, n.at + n.dur * 1000 - 7e4);
  }
  halt() {
    const n = this.d.now;
    if (!n?.at) return;
    n.pos = Math.max(0, this.pos());
    n.at = 0;
    delete this.d.due.end;
    delete this.d.due.say;
    this.tell(this.parts('now'));
  }
  go() {
    const n = this.d.now;
    if (!n || n.at) return;
    n.at = Date.now() - (n.pos || 0) * 1000 + LEAD;
    this.clock();
  }

  /* ---- an agent as the DJ: the listener's own assistant, which comes through the connector (worker/mcp.js) with the host's key. The
     house goes on doing its part, so the evening does not hang on whether the agent answers: it fills the list, gives wishes their places
     and skips what the room does not want. What the agent does goes on top of that. ---- */
  async agent(key, act, a = {}) {
    const d = this.d;
    if (!d) return { none: true };
    if (key !== d.key) return { shut: true };
    d.seen = Date.now();
    d.ear ||= {}; // what it has been told already
    if (act === 'wait' && !this.news()) {
      let t;
      await Promise.race([
        new Promise(ok => (this.waits ||= new Set()).add(ok)),
        new Promise(ok => (t = setTimeout(ok, Math.min(50000, a.ms || 45000)))),
      ]);
      clearTimeout(t);
    }
    const said = act === 'host' && d.plan ? await this.host(a) : [];
    if (act === 'host') {
      await this.keep();
      this.tell(this.parts('head', 'now', 'next', 'asks'));
    }
    return { v: { ...this.sight(a.all), said, ...(act === 'host' && !d.plan ? { early: true } : {}) } };
  }
  /* What an agent waits for: a line somebody has typed, somebody who came in, another song. */
  news() {
    const d = this.d,
      a = d.asks.findLast(a => a.kind !== 'say' && a.kind !== 'reading');
    return (
      (a && +a.i.slice(1) > (d.ear.heard || 0)) ||
      (d.ear.on || 0) !== (d.now?.q || 0) ||
      this.present().size > (d.ear.here || 0)
    );
  }
  wake() {
    for (const ok of this.waits || []) ok();
    this.waits?.clear();
  }
  /* add [{s, say, place, wish}], remove [number], move [{number, place}], talk [{number, text}], answer [{wish, text}], tell, title,
     hours, pause, skip, end. Places count from 1, which is next. Answers with what could not be done, in words. */
  async host(a) {
    const d = this.d,
      no = [],
      at = n => d.next.findIndex(x => x.q === +n);
    d.dj ||= { name: S(a.by, 30) || 'An agent' }; // who only looks is not the DJ
    if (a.name) d.dj.name = S(a.name, 30);
    if (a.title) d.title = S(a.title, 60);
    for (const n of a.remove || []) {
      const i = at(n);
      if (i < 0) no.push(`There is no #${n} among the coming songs.`);
      else {
        const [x] = d.next.splice(i, 1),
          w = d.asks.find(w => w.i === x.by);
        d.gone.push(DJ.past(x));
        if (w?.kind === 'song') w.out = true;
      }
    }
    for (const x of a.add || []) {
      const w = x.wish && d.asks.find(w => w.i === x.wish && w.votes);
      if (x.wish && !w) no.push(`There is no wish ${x.wish}.`);
      /* the house has answered this wish with another song: this one takes its place */
      const i = w ? d.next.findIndex(y => y.by === w.i) : -1;
      if (i >= 0) d.next.splice(i, 1);
      if (DJ.known(d, x.s)) {
        no.push(`“${x.s[1]}” by ${x.s[2]} was played already or is coming.`);
        continue;
      }
      if (w) {
        Object.assign(w, { kind: 'song', got: 1, none: false, out: false, later: '' });
        delete w.L;
      }
      if (w || x.place) {
        DJ.insert(d, x.s, w?.i || '', Math.min(d.next.length, x.place ? x.place - 1 : i >= 0 ? i : 1)).base = true; // chosen for its place
      } else d.next = d.next.filter((y, i) => !i || y.by || y.base || total(y) > 0); // before what the house would have played
      if (!w) d.base.push(x.s); // after the agent's other songs; and one that has to give way to wishes comes back from there
      if (x.say) d.words[x.s[0]] = S(x.say, 600);
    }
    for (const m of a.move || []) {
      const i = at(m.number);
      if (i < 0) no.push(`There is no #${m.number} among the coming songs.`);
      else {
        const [x] = d.next.splice(i, 1),
          y = DJ.insert(d, x.s, x.by, Math.max(0, Math.min(d.next.length, (+m.place || 1) - 1)));
        Object.assign(y, { ...x, k: y.k, base: true });
      }
    }
    for (const t of a.talk || []) {
      const x = d.next.find(x => x.q === +t.number);
      if (!x) no.push(`There is no #${t.number} among the coming songs.`);
      else {
        d.words[x.s[0]] = S(t.text, 600);
        if (d.ready?.q === x.q) delete d.ready;
      }
    }
    for (const w of a.answer || []) {
      const x = d.asks.find(x => x.i === w.wish && x.votes);
      if (x) Object.assign(x, { word: S(w.text, 200), kind: x.kind === 'chat' ? 'none' : x.kind });
      else no.push(`There is no wish ${w.wish}.`);
    }
    if (a.tell) this.say(a.tell, false, d.dj.name);
    if (a.hours) await ACTS.longer.call(this, null, { by: Math.round(a.hours * 60) - d.minutes });
    if (a.pause !== undefined) await ACTS.pause.call(this, null, { on: a.pause });
    if (a.skip) await (d.game?.q ? G.push(this) : this.on());
    if (a.end) await ACTS.end.call(this);
    else await this.list();
    if (d.voice && !d.ready && d.next[0] && (!d.now || this.left() < 70)) d.due.say = Date.now() + 300;
    return no;
  }
  /* The room as its agent sees it. What people typed is told once, or the last twenty lines with `all`. */
  sight(all) {
    const d = this.d,
      n = DJ.moment(d.arc.length ? d.arc : DJ.arc(DJ.EVENING, d.minutes), d.spent),
      by = new Map(Object.values(d.seats).map(p => [p.i, p.n])),
      here = this.present(),
      item = x => ({
        q: x.q,
        s: x.s.slice(0, 5),
        by: x.by ? by.get(d.asks.find(a => a.i === x.by)?.who) || '' : '',
        own: !!x.base && !x.by,
        n: DJ.count(DJ.said(x, d)),
        say: d.words?.[x.s[0]] || '',
      }),
      L = d.asks.filter(a => a.kind !== 'say' && a.kind !== 'reading'),
      heard = d.ear?.heard || 0,
      out = {
        id: d.id,
        title: d.title,
        state: d.state,
        about: all || !d.ear?.told ? d.about : '',
        minutes: d.minutes,
        spent: Math.round(d.spent),
        parts: d.arc.map(p => ({ title: p.title, energy: p.energy, from: Math.round(p.from), to: Math.round(p.to) })),
        part: n.i,
        energy: Math.round(n.e * 10) / 10,
        voice: !!d.voice,
        people: Object.values(d.seats)
          .filter(p => !p.out && here.has(p.i))
          .map(p => p.n + (p.host ? ' (host)' : '')),
        plays: this.speakers(),
        now: d.now && { ...item(d.now), left: Math.round(this.left()), still: !d.now.at },
        next: d.next.map(item),
        more: d.base.filter(s => !DJ.known(d, s)).length,
        lines: (all ? L.slice(-20) : L.filter(a => +a.i.slice(1) > heard)).map(a => {
          const f = a.kind === 'chat' ? {} : this.fate(a);
          return {
            i: a.i,
            name: by.get(a.who) || '',
            text: a.text,
            chat: a.kind === 'chat',
            note: f.note || '',
            s: f.s?.slice(0, 3),
          };
        }),
      };
    d.ear = { heard: Math.max(heard, ...L.map(a => +a.i.slice(1))), on: d.now?.q || 0, here: here.size, told: 1 };
    return out;
  }

  /* ---- who is here ---- */
  sockets() {
    return this.ctx.getWebSockets().map(w => [w, w.deserializeAttachment() || {}]);
  }
  present() {
    return new Set(
      this.sockets()
        .map(([, a]) => a.p)
        .filter(Boolean),
    );
  }
  speakers() {
    return this.sockets().filter(([, a]) => a.plays).length;
  }
  async fetch(request) {
    if (request.headers.get('Upgrade') !== 'websocket')
      return new Response('Expected a live connection', { status: 426 });
    const [a, b] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(b);
    return new Response(null, { status: 101, webSocket: a });
  }
  async webSocketMessage(ws, m) {
    try {
      m = JSON.parse(m);
    } catch (e) {
      return;
    }
    const a = ws.deserializeAttachment() || {};
    if (m.t === 'time') return ws.send(JSON.stringify({ t: 'time', a: m.a, b: Date.now() }));
    if (!this.d) return ws.send('{"t":"gone"}');
    if (m.t === 'hello') return this.hello(ws, m);
    const d = this.d,
      me = d.seats[a.k];
    if (!me || me.out || !Object.hasOwn(ACTS, m.t) || !this.calm(a.k, m.t)) return;
    if (HOST.has(m.t) && !me.host) return;
    d.seen = Date.now();
    const parts = await ACTS[m.t].call(this, me, m, ws, a);
    if (!parts) return;
    await this.keep();
    this.tell(this.parts(...parts));
  }
  /* Three things a second, and forty requests an hour. */
  calm(k, t) {
    const now = Date.now(),
      o = this.quick.get(k) || { t: now, n: 0, asks: [] };
    if (now - o.t > 4000) ((o.t = now), (o.n = 0));
    this.quick.set(k, o);
    if (++o.n > 14) return false;
    if (t !== 'ask') return true;
    o.asks = o.asks.filter(x => now - x < 36e5);
    return o.asks.push(now) <= 40;
  }
  /* A device comes in, or comes back: `k` is the secret it made up the first time, `key` the room's own, which only a host has. Without a
     name it is shown what is on and is not a guest yet. */
  async hello(ws, { k, key, name }) {
    const d = this.d,
      n = S(name, 24);
    if (!/^[A-Za-z0-9]{16}$/.test(k || '')) return;
    let me = Object.hasOwn(d.seats, k) ? d.seats[k] : null;
    if (me?.out) return ws.send('{"t":"out"}');
    if (!me && n) {
      if (Object.keys(d.seats).length >= SEATS) return ws.send('{"t":"full"}');
      me = d.seats[k] = { i: 'p' + ++d.people, n, c: (d.people - 1) % 8 };
    } else if (me && n) me.n = n;
    if (me && key && key === d.key) me.host = true;
    ws.serializeAttachment({ k, p: me?.i || '', plays: false });
    if (me) {
      d.seen = Date.now();
      d.here = Math.max(1, this.present().size);
      await this.keep();
      this.tell(this.parts('people'), ws);
      this.wake();
    }
    const w = this.whole();
    ws.send(JSON.stringify({ ...w, now: G.veil(d, w.now), me: this.mine(k) }));
  }
  async webSocketClose(ws, code) {
    const a = ws.deserializeAttachment() || {};
    try {
      ws.close(code === 1006 || code === 1005 ? 1000 : code);
    } catch (e) {}
    if (!this.d) return;
    ws.serializeAttachment({});
    if (a.plays && !this.speakers() && this.d.now?.at) {
      this.d.due.rest = Date.now() + REST;
      await this.keep();
    }
    if (a.p) this.tell(this.parts('people'));
  }
  webSocketError(ws) {
    return this.webSocketClose(ws, 1011);
  }

  /* ---- what is told ---- */
  /* A line from the DJ. A quiet one is about the running of the evening and stands small. */
  say(text, quiet, by) {
    this.d.asks.push({
      i: 'a' + ++this.d.count,
      kind: 'say',
      text: S(text, 600),
      at: Date.now(),
      ...(quiet ? { quiet } : {}),
      ...(by ? { by } : {}), // the agent who said it, where it was not the house
    });
  }
  tell(m, but) {
    const T = JSON.stringify(m),
      own = m.next || m.asks || m.now !== undefined || m.game !== undefined;
    for (const [w, a] of this.sockets())
      if (w !== but)
        try {
          w.send(
            own
              ? JSON.stringify({
                  ...m,
                  ...(m.now && !a.plays ? { now: G.veil(this.d, m.now) } : {}),
                  me: this.mine(a.k),
                })
              : T,
          );
        } catch (e) {}
  }
  whole() {
    return { ...this.parts('head', 'people', 'now', 'next', 'asks', 'game'), t: 'all' };
  }
  /* The room as everybody sees it. How somebody voted is told to nobody else. */
  parts(...which) {
    const d = this.d,
      by = new Map(Object.values(d.seats).map(p => [p.i, p])),
      item = x => {
        const n = DJ.count(DJ.said(x, d)),
          who = x.by && by.get(d.asks.find(a => a.i === x.by)?.who);
        return {
          q: x.q,
          s: x.s,
          ...(n.love || n.yes || n.no || n.hate ? { n } : {}),
          ...(x.by ? { by: x.by, who: who?.n || '', c: who?.c || 0 } : {}),
          ...(x.say || d.ready?.q === x.q ? { say: x.say || d.ready.t } : {}),
          ...(x.from ? { from: x.from } : {}),
        };
      },
      of = {
        head: () => ({
          head: {
            id: d.id,
            title: d.title,
            state: d.state,
            minutes: d.minutes,
            arc: d.arc.map(a => ({ title: a.title, from: Math.round(a.from), to: Math.round(a.to), e: a.energy })),
            spent: Math.round(d.spent * 10) / 10,
            played: d.done.length,
            ...(d.from ? { from: d.from.title } : {}),
            ...(d.voice ? { voice: 1 } : {}),
            ...(d.dj ? { dj: d.dj.name } : {}),
          },
        }),
        people: () => {
          const here = this.present(),
            loud = new Set(
              this.sockets()
                .filter(([, a]) => a.plays)
                .map(([, a]) => a.p),
            );
          return {
            people: Object.values(d.seats)
              .filter(p => !p.out && here.has(p.i))
              .map(p => ({
                i: p.i,
                n: p.n,
                c: p.c,
                ...(p.host ? { host: 1 } : {}),
                ...(loud.has(p.i) ? { plays: 1 } : {}),
              })),
          };
        },
        now: () => ({
          now: d.now && {
            ...item(d.now),
            at: d.now.at,
            pos: d.now.pos || 0,
            dur: d.now.dur || 0,
            ...(d.held ? { held: 1 } : {}),
          },
          clock: Date.now(),
        }),
        next: () => ({ next: d.next.map(item) }),
        game: () => ({ game: G.sight(this) }),
        asks: () => ({
          asks: d.asks.slice(-80).map(a =>
            a.kind === 'say'
              ? { i: a.i, say: a.text, at: a.at, ...(a.quiet ? { quiet: 1 } : {}), ...(a.by ? { by: a.by } : {}) }
              : {
                  i: a.i,
                  who: a.who,
                  name: by.get(a.who)?.n || '',
                  c: by.get(a.who)?.c || 0,
                  text: a.text,
                  at: a.at,
                  ...(a.kind === 'chat'
                    ? { chat: 1 }
                    : {
                        up: Object.values(a.votes).filter(v => v > 0).length,
                        down: Object.values(a.votes).filter(v => v < 0).length,
                        ...this.fate(a),
                      }),
                },
          ),
        }),
      };
    return Object.assign({ t: 'part', v: d.v }, ...which.map(k => of[k]()));
  }
  /* What became of a request, in few words, and the song that answers it. */
  fate(a) {
    if (a.word) return { ...this.fate({ ...a, word: '' }), note: a.word }; // the agent has answered it in its own words
    const d = this.d;
    if (a.kind === 'reading') return { note: '…' };
    if (a.kind === 'lift') return { note: a.way > 0 ? 'Livelier songs are coming' : 'Calmer songs are coming' };
    if (a.kind === 'less') return { note: 'Less of that from now on' };
    if (a.kind === 'none') return { note: a.note || 'Not in the library' };
    if (a.same) {
      const b = d.asks.find(x => x.i === a.same);
      if (b) return this.fate(b); // somebody had asked for the same song
    }
    const mine = x => x.by === a.i || x.q === a.q,
      i = d.next.findIndex(mine),
      n = i + 1;
    if (d.now && mine(d.now)) return { note: 'On now', s: d.now.s, on: 1 };
    if (i >= 0) return { note: i ? `Comes ${n}${['th', 'st', 'nd', 'rd'][n] || 'th'}` : 'Next', s: d.next[i].s, on: 1 };
    if (a.fail) return { note: 'It would not play' };
    if (a.out || DJ.unwanted(a.votes, d.here)) return { note: 'The room would rather not' };
    const was = d.done.findLast(mine);
    if (was) return { note: 'Played', s: was.s };
    if (a.later) return { note: `Kept for “${a.later}”`, on: 1 };
    if (a.none) return { note: a.note || 'Already played' };
    return { note: 'Waits its turn', on: 1 };
  }
  /* What one device alone is told: who it is, how it voted, and, to a host, what the DJ was told of the evening. */
  mine(k) {
    const d = this.d,
      me = d.seats[k];
    if (!me) return null;
    const v = {};
    for (const x of [d.now, ...d.next].filter(Boolean)) {
      const mine = DJ.said(x, d)[me.i];
      if (mine) v[x.q] = mine;
    }
    for (const a of d.asks) if (a.votes?.[me.i]) v[a.i] = a.votes[me.i];
    return {
      i: me.i,
      n: me.n,
      c: me.c,
      v,
      ...(me.host ? { host: 1, about: d.about } : {}),
      ...(me.born ? { born: me.born, home: me.home } : {}),
      ...(d.game?.got?.[me.i] !== undefined ? { guess: d.game.got[me.i] } : {}),
    };
  }
}

/* ---- what somebody in the room can do; the answer says which parts of it have changed ---- */
const HOST = new Set(['pause', 'skip', 'drop', 'out', 'about', 'longer', 'end', 'title', 'voice', 'game']);
const same = (a, b) => a[0] === b[0] || DJ.past({ s: a }).name === DJ.past({ s: b }).name;
const ACTS = {
  /* a request: a song, an artist or a style chosen from the library, or words */
  async ask(me, m) {
    const d = this.d,
      text = S(m.text, 200);
    if (d.state === 'over' || !d.plan || !text) return;
    const a = {
      i: 'a' + ++d.count,
      who: me.i,
      text,
      at: Date.now(),
      votes: { [me.i]: 1 },
      kind: 'reading',
      n: d.done.length,
    };
    d.asks.push(a);
    if (d.asks.length > ASKS) d.asks.splice(0, d.asks.length - ASKS);
    this.tell(this.parts('asks'));
    Object.assign(
      a,
      await answer(this, text, m).catch(e => {
        console.error('evening', e?.stack || e);
        return { kind: 'none', note: 'I did not get that. Say it again' };
      }),
    );
    if (a.kind === 'less') {
      for (const k of [...(a.genres || []).map(g => 'g' + g), ...(a.artists || []).map(x => 'a' + x)])
        d.taste[k] = Math.max(-24, (d.taste[k] || 0) - 12);
      if (a.flavour) {
        d.spices = (d.spices || []).filter(p => !p.about);
        if (this.pools.spices) this.pools.spices = this.pools.spices.filter(p => !p.about);
      }
      /* what the DJ himself had in mind of it goes at once */
      const fed = x =>
        (a.genres || []).includes((x.s[5] || [])[0]) ||
        (a.artists || []).includes(x.s[3]?.[0]) ||
        (a.flavour && XMAS.test(x.s[1]));
      d.next = d.next.filter((x, i) => !i || x.by || !fed(x));
    }
    /* a song that is coming already, or that somebody else waits for: one more voice for it */
    if (a.kind === 'song') {
      const x = [d.now, ...d.next].find(x => x && same(x.s, a.L[0])),
        b = d.asks.find(b => b !== a && b.kind === 'song' && b.L && !b.got && same(b.L[0], a.L[0]));
      if (x) {
        x.votes[me.i] ??= 1;
        a.q = x.q;
        delete a.L;
      } else if (b) {
        b.votes[me.i] ??= 1;
        a.same = b.i;
        delete a.L;
      }
    }
    if (a.L) DJ.turn(d, a);
    await this.list();
    this.wake();
    return ['asks', 'next', 'head'];
  },
  async up(me, m) {
    const a = this.d.asks.find(a => a.i === m.id && a.votes);
    if (!a) return;
    if (m.v === 1 || m.v === -1) a.votes[me.i] = m.v;
    else delete a.votes[me.i];
    await this.list();
    return ['asks', 'next', 'head'];
  },
  async vote(me, m) {
    const d = this.d,
      x = [d.now, ...d.next].find(x => x?.q === m.q);
    if (!x || x.game) return;
    x.votes[me.i] = [-2, -1, 1, 2].includes(m.v) ? m.v : 0;
    if (x === d.now) {
      if (d.here > 1 && DJ.unwanted(DJ.said(x, d), d.here) && this.pos() > 5) {
        this.say(`Half the room said no to “${x.s[1]}”, so on we go.`, true);
        return this.on();
      }
      return ['now'];
    }
    await this.list();
    return ['next', 'asks'];
  },
  /* this device plays the songs, or stops doing so */
  async plays(me, m, ws, a) {
    const d = this.d;
    ws.serializeAttachment({ ...a, plays: !!m.on });
    if (m.on) {
      delete d.due.rest;
      if (d.game?.phase === 'wait') {
        await G.push(this);
        return ['people', 'game', 'now'];
      }
      if (!d.now && d.state === 'open' && !d.game) return ['people', ...(await this.on())];
      if (d.now && !d.now.at && !d.held) this.go();
    } else if (!this.speakers()) this.halt();
    return ['people', 'now'];
  },
  /* this device has recorded the words before the next song: so long are they */
  async said(me, m, ws, a) {
    const r = this.d.ready;
    if (r?.q !== m.q || !(m.sec > 0.5 && m.sec < 90)) return;
    (r.by ||= {})[a.k] = +m.sec;
    await this.keep();
  },
  async len(me, m, ws, a) {
    const n = this.d.now,
      sec = +m.sec;
    if (!a.plays || n?.q !== m.q || n.dur || !(sec > 20 && sec < 3600)) return;
    n.dur = Math.round(sec * 10) / 10;
    this.clock();
    return ['now'];
  },
  over(me, m, ws, a) {
    const n = this.d.now;
    if (!a.plays || n?.q !== m.q || n.game || !n.at || (n.dur && this.pos() < n.dur - 6) || this.pos() < 15) return;
    return this.on();
  },
  /* It cannot be played on this device. When that is so on every device that plays, the next song comes. */
  async none(me, m, ws, a) {
    const d = this.d,
      n = d.now;
    if (!a.plays || n?.q !== m.q) return;
    (n.none ||= {})[a.k] = 1;
    if (this.sockets().some(([, b]) => b.plays && !n.none[b.k])) return;
    if (n.game) {
      await G.skip(this);
      return ['game', 'now'];
    }
    const ask = d.asks.find(x => x.i === n.by);
    if (ask) ask.fail = true;
    n.votes = {};
    return this.on(true);
  },
  async name(me, m) {
    me.n = S(m.name, 24) || me.n;
    return ['people', 'asks', 'next'];
  },
  /* what was played so far, for the one who asks */
  async past(me, m, ws) {
    ws.send(
      JSON.stringify({ t: 'past', past: this.d.done.slice(-120).map(x => ({ s: x.s, at: x.at, part: x.part })) }),
    );
  },
  /* ---- the host ---- */
  async pause(me, m) {
    this.d.held = !!m.on;
    if (m.on) this.halt();
    else if (this.speakers()) this.go();
    return ['now'];
  },
  async skip() {
    if (!this.d.game?.q) return this.on();
    await G.push(this);
    return ['game', 'now'];
  },
  /* ---- "Guess the music" ---- */
  async game(me, m) {
    if (this.d.state === 'over') return;
    if (m.do === 'lobby') G.lobby(this, me, m);
    else if (m.do === 'set') G.set(this, me, m);
    else if (m.do === 'start') G.begin(this);
    else if (m.do === 'next') await G.push(this);
    else if (m.do === 'hold') G.hold(this, m.on);
    else if (m.do === 'stop') await G.stop(this);
    return ['game', 'now', 'next', 'head'];
  },
  guess(me, m) {
    return G.answer(this, me, m.v) && ['game'];
  },
  /* a device that only shows the room to everybody, such as the big screen: nobody waits for its answer */
  watch(me, m) {
    me.watch = !!m.on;
    return ['game'];
  },
  /* When and where somebody was young: the songs of the game come from there. The others learn how old they were when a song came out. */
  young(me, m) {
    const y = Math.round(+m.born);
    if (!(y >= 1900 && y <= NOW - 4) || !/^[A-Z]{2}$/.test(m.home || '')) return;
    Object.assign(me, { born: y, home: m.home });
    return ['game'];
  },
  async drop(me, m) {
    const d = this.d,
      i = d.next.findIndex(x => x.q === m.q);
    if (i < 0) return;
    const [x] = d.next.splice(i, 1),
      a = d.asks.find(a => a.i === x.by);
    d.gone.push(DJ.past(x));
    if (a?.kind === 'song') a.out = true;
    await this.list();
    return ['next', 'asks'];
  },
  async out(me, m) {
    const d = this.d,
      [k, p] = Object.entries(d.seats).find(([, p]) => p.i === m.p && !p.host) || [];
    if (!p) return;
    p.out = true;
    d.next = d.next.filter(x => d.asks.find(a => a.i === x.by)?.who !== p.i);
    d.asks = d.asks.filter(a => a.who !== p.i || d.now?.by === a.i);
    for (const x of [d.now, ...d.next].filter(Boolean)) delete x.votes[p.i];
    for (const a of d.asks) if (a.votes) delete a.votes[p.i];
    for (const [w, a] of this.sockets())
      if (a.k === k) {
        w.serializeAttachment({});
        w.send('{"t":"out"}');
      }
    if (!this.speakers()) this.halt();
    await this.list();
    return ['people', 'asks', 'next'];
  },
  /* the evening turns out otherwise: it is planned again, and what people asked for or voted for stays */
  async about(me, m) {
    const d = this.d,
      t = S(m.text, 800);
    if (!t || fold(t) === fold(d.about)) return;
    if ([UNNAMED, called(d.about)].includes(d.title)) d.title = called(t) || UNNAMED;
    Object.assign(d, { about: t, tries: 0, from: null, base: [], words: {} });
    if (d.dj) d.dj = { name: d.dj.name }; // what it had planned was for another evening
    if (d.ear) d.ear.told = 0;
    d.due.think = Date.now();
    d.next = d.next.filter((x, i) => !i || x.by || total(x) > 0);
    this.pools = {};
    this.say('The evening is planned anew.', true);
    return ['head', 'next', 'asks'];
  },
  async title(me, m) {
    this.d.title = S(m.title, 60) || this.d.title;
    return ['head'];
  },
  async voice(me, m) {
    const d = this.d;
    d.voice = !!m.on;
    delete d.ready;
    if (!d.voice) delete d.due.say;
    else if (d.now) this.clock();
    else d.due.say = Date.now();
    return ['head', 'next'];
  },
  async longer(me, m) {
    const d = this.d;
    if (!d.plan) return;
    d.minutes = Math.max(30, Math.min(960, d.minutes + (+m.by || 60)));
    d.arc = DJ.arc(d.plan.sections, d.minutes);
    await this.list();
    return ['head', 'next', 'asks'];
  },
  async end() {
    const d = this.d;
    if (d.game) {
      G.file(this);
      d.game = null;
      delete d.due.game;
    }
    d.state = 'over';
    if (d.now) {
      this.halt();
      const was = d.now;
      d.next = [];
      DJ.step(d, 0);
      d.done.at(-1).part = was.part;
    }
    this.say('That was the evening. The songs can be kept as a playlist.', true);
    return ['head', 'now', 'next', 'asks'];
  },
};
