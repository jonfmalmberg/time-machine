/* A listening room on this device: the live connection, the room's clock, and, when this device plays, keeping the player in step with it.
   One that plays goes on while somebody looks at other pages. The room itself is worker/party.js. */
import { batch, signal } from '@preact/signals';
import { song } from '../../shared/model.js';
import { keep } from './data.js';
import * as H from './host.js';
import * as V from './voice.js';
import { names } from '../../shared/host.js';
import * as P from './player.js';
import { remember, saved, toast } from './store.js';
import { track } from './track.js';

export const parties = saved('parties', []); // rooms: {id, title, at, k this device's secret there, key the host's, over}
export const myName = saved('name', '');
const secret = () => {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  return [...crypto.getRandomValues(new Uint8Array(16))].map(x => A[x % 56]).join('');
};
const noteRoom = r => {
  const old = parties.value.find(x => x.id === r.id) || {};
  parties.value = [{ ...old, ...r, at: Date.now() }, ...parties.value.filter(x => x.id !== r.id)].slice(0, 60);
};
export const base = signal(null); // a playlist the next room is to begin with: {title, songs: [ids]}
export const forget = id => (parties.value = parties.value.filter(x => x.id !== id));
export async function openRoom({ title, text, minutes, voice, from, game }) {
  const r = await fetch('/api/party', {
      method: 'POST',
      body: JSON.stringify({ title, text, minutes, voice, ...(from ? { from } : {}), ...(game ? { game } : {}) }),
    }),
    j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'That did not work. Try again.');
  noteRoom({ id: j.id, key: j.key, k: secret(), in: true, title: title || from?.title || 'Listening room' });
  track('room', { k: 'open' });
  return j.id;
}
/* A link from the host carries the key behind a #, for another device of theirs. */
function takeKey(id) {
  const k = /^#([A-Za-z0-9]{16})$/.exec(location.hash)?.[1];
  if (!k) return;
  history.replaceState(history.state, '', location.pathname + location.search);
  noteRoom({ id, key: k });
}

/* The room somebody is in, or was in a few hours ago while its evening was not over. */
export const lately = () => parties.value.find(r => r.in && !r.over && Date.now() - r.at < 12 * 36e5);
/* From anywhere on the site: this song, please. */
export async function askIn(r, s) {
  const p = party(r.id),
    leave = p.look();
  for (let i = 0; i < 80 && p.state.value !== 'in'; i++) await new Promise(ok => setTimeout(ok, 100));
  if (p.state.value === 'in') p.ask(`${s.title} by ${s.artist.split(',')[0]}`, { song: s.id });
  leave();
  toast(p.state.value === 'in' ? `Asked for in “${r.title}”` : 'The room does not answer');
}

const open = new Map(); // rooms with a live connection, by number
export const here = signal(''); // the room whose songs this device plays
export function party(id) {
  if (!open.has(id)) {
    takeKey(id);
    open.set(id, new Party(id));
  }
  return open.get(id);
}
/* A recording that is not there yet is not waited for: the room's clock goes on. */
const soon = p => Promise.race([p, new Promise((ok, no) => setTimeout(no, 300, new Error('late')))]);
class Party {
  constructor(id) {
    this.id = id;
    this.state = signal('joining'); // joining, in, away (no connection), name (asks who it is), gone, out, full
    this.head = signal(null);
    this.people = signal([]);
    this.now = signal(null);
    this.next = signal([]);
    this.asks = signal([]);
    this.past = signal(null);
    this.game = signal(null); // "Guess the music", while it is on (worker/game.js)
    this.me = signal(null);
    this.beat = signal(0); // moves four times a second while somebody looks
    this.lost = signal(''); // the song that would not play here
    this.stalled = signal(0); // since when the player here stands still, though the room goes on: stopped by a hand on it, or by the phone
    this.off = 0; // how far the room's clock is ahead of ours
    this.best = 1e9;
    this.lag = 0.35; // seconds the player takes to get to a place
    this.wait = 700;
    this.last = 0; // when the room was last heard
    this.views = 0;
    if (!this.row.k) noteRoom({ id, k: secret() });
    this.connect();
  }
  get row() {
    return parties.value.find(r => r.id === this.id) || {};
  }
  /* ---- the connection ---- */
  connect() {
    if (this.dead) return;
    const w = (this.ws = new WebSocket(location.origin.replace(/^http/, 'ws') + `/api/party/${this.id}/live`));
    this.met = false; // whether the room has answered on this connection
    w.onopen = () => {
      this.wait = 700;
      this.hello();
      setTimeout(() => this.ws === w && !this.met && w.readyState === 1 && this.hello(), 2500);
      this.best = 1e9;
      this.set();
      clearInterval(this.pulse);
      let n = 0;
      /* a sign of life costs the room nothing; the exact time only those need who play */
      this.pulse = setInterval(() => {
        if (++n % 6 === 0 && this.plays) this.askTime();
        this.sure();
      }, 20000);
    };
    w.onmessage = e => {
      this.last = Date.now();
      if (e.data !== 'pong') this.hear(JSON.parse(e.data));
    };
    w.onclose = () => this.fell();
  }
  fell() {
    clearInterval(this.pulse);
    if (this.dead || ['gone', 'out', 'full'].includes(this.state.value)) return;
    if (this.state.value === 'in') this.state.value = 'away';
    setTimeout(() => this.connect(), this.wait);
    this.wait = Math.min(15000, this.wait * 1.7);
  }
  /* A phone that slept keeps a connection that leads nowhere. One that does not answer is given up for a new one. */
  sure(ms = 6000) {
    const w = this.ws,
      t = Date.now();
    if (w?.readyState !== 1) return;
    w.send('ping');
    setTimeout(() => {
      if (this.ws !== w || this.last >= t || this.dead) return;
      w.onclose = null;
      w.close();
      this.fell();
    }, ms);
  }
  send(m) {
    if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(m));
    else toast('No connection just now');
  }
  /* The first time in a room one is asked who one is, and where the music plays. After that the door is open. */
  hello(name = this.row.in ? myName.value : '') {
    this.send({ t: 'hello', k: this.row.k, key: this.row.key || '', name });
  }
  /* The room's clock, from a few questions: the answer that was quickest there and back tells it best. */
  set() {
    const n = this.plays ? 7 : 2;
    for (let i = 0; i < n; i++) setTimeout(() => this.askTime(), 150 + i * 300);
  }
  askTime() {
    if (this.ws?.readyState === 1) this.ws.send(JSON.stringify({ t: 'time', a: Date.now() }));
  }
  hear(m) {
    if (m.t !== 'time') this.met = true;
    if (m.t === 'time') {
      const way = Date.now() - m.a;
      this.best *= 1.05; // an old measurement counts a little less each time
      if (way <= this.best) {
        this.best = way;
        this.off = m.b - (m.a + way / 2);
      }
      return;
    }
    if (m.t === 'gone' || m.t === 'out' || m.t === 'full') {
      this.state.value = m.t;
      if (m.t === 'gone') forget(this.id);
      return this.quit();
    }
    batch(() => {
      for (const k of ['head', 'people', 'now', 'next', 'asks', 'me', 'past', 'game']) if (k in m) this[k].value = m[k];
      if (m.t === 'all') this.state.value = m.me ? 'in' : 'name';
    });
    if (m.clock && this.best > 1e8) this.off = m.clock - Date.now();
    if (m.head) noteRoom({ id: this.id, title: m.head.title, over: m.head.state === 'over' });
    if (m.t === 'all' && this.plays) this.send({ t: 'plays', on: true }); // the connection was new, the music was not
    this.utter();
    if ('now' in m) this.steer();
  }
  join(name) {
    myName.value = name;
    noteRoom({ id: this.id, in: true });
    this.hello(name);
    track('room', { k: 'join' });
  }
  /* The page of the room is being looked at. When nobody looks and nothing plays, the connection ends after a while. */
  look() {
    this.views++;
    clearTimeout(this.sleep);
    if (this.dead) {
      this.dead = false;
      this.connect();
    }
    this.tick ||= setInterval(() => {
      this.beat.value++;
      if (this.plays) this.steer();
    }, 250);
    return () => {
      if (--this.views) return;
      if (!this.plays) this.rest();
    };
  }
  rest() {
    clearInterval(this.tick);
    this.tick = 0;
    this.sleep = setTimeout(() => {
      if (this.views || this.plays) return;
      this.dead = true;
      this.ws?.close();
      open.delete(this.id);
    }, 4000);
  }
  /* ---- the clock ---- */
  pos() {
    const n = this.now.value;
    return !n ? 0 : n.at ? (Date.now() + this.off - n.at) / 1000 : n.pos;
  }
  get plays() {
    return here.value === this.id;
  }
  /* This device plays the songs from now on, or only votes. It has to be a tap that starts it: a browser lets no page play sound by itself. */
  play(on = true) {
    if (on === this.plays) return;
    if (!on) return this.quit(true);
    if (here.value) open.get(here.value)?.quit(true);
    here.value = this.id;
    this.song = '';
    this.set();
    noteRoom({ id: this.id, loud: true });
    const it = this;
    P.follow({
      title: this.head.value?.title || 'Listening room',
      href: '/room/' + this.id,
      over: () => this.now.value && this.send({ t: 'over', q: this.now.value.q }),
      none: () => {
        this.lost.value = this.now.value?.q || '';
        this.send({ t: 'none', q: this.now.value?.q });
      },
      length: sec => {
        if (this.now.value && !this.now.value.dur && this.song === this.now.value.q && this.told !== this.song) {
          this.told = this.song;
          this.send({ t: 'len', q: this.song, sec });
        }
      },
      paused: () => {
        if (this.now.value?.at && this.song === this.now.value.q && !this.easy) this.stalled.value = Date.now();
      },
      toggle: () => (this.stalled.value ? this.again() : this.play(false)),
      leave: () => this.quit(true, true),
      ask: s => this.ask(`${s.title} by ${s.artist.split(',')[0]}`, { song: s.id }),
      get next() {
        return it.me.value?.host ? () => it.send({ t: 'skip' }) : undefined;
      },
    });
    this.send({ t: 'plays', on: true });
    navigator.wakeLock?.request('screen').then(
      l => (this.lock = l),
      () => {},
    );
    track('room', { k: 'play' });
    this.tick ||= setInterval(() => this.steer(), 250);
    this.steer();
  }
  /* What the DJ says before the next song is known a minute before. A device with a natural voice makes it then, and tells the room how
     long it is. */
  utter() {
    const n = this.now.value,
      x = n?.say && this.pos() < 0 ? n : this.next.value[0];
    if (!x?.say || this.words?.q === x.q || !V.able() || !(this.plays || (this.me.value?.host && !n))) return;
    const p = V.make(x.say, names(x.s)).then(r => {
      this.send({ t: 'said', q: x.q, sec: r.sec });
      return r.b;
    });
    p.catch(() => {});
    this.words = { q: x.q, p };
  }
  quit(tell, kept) {
    if (!this.plays) return;
    here.value = '';
    this.song = '';
    this.stalled.value = 0;
    H.hush();
    this.lock?.release?.().catch(() => {});
    this.lock = null;
    if (!kept) P.unfollow();
    else P.led.value = null;
    if (tell) {
      this.send({ t: 'plays', on: false });
      noteRoom({ id: this.id, loud: false });
    }
    if (!this.views) this.rest();
  }
  again() {
    this.stalled.value = 0;
    this.song = '';
    this.steer();
  }
  /* The player follows the room's clock. A video is loaded a moment early, because it takes that long to begin; after that it is only moved
     when it is more than a second off, and what it takes to get there is learned from the last time. */
  steer() {
    if (!this.plays) return;
    const n = this.now.value,
      t = Date.now();
    if (n?.at && !n.s) return; // it comes as soon as the room knows that this device plays
    if (!n && this.game.value) return void (P.via.value && P.clear());
    if (!n || !n.at) {
      if (P.playing.value || P.waiting.value) {
        this.easy = true;
        P.rest();
      }
      return;
    }
    const pos = this.pos();
    if (this.song !== n.q) {
      if (n.say && this.said !== n.q && pos < -2) {
        this.said = n.q;
        P.quiet();
        H.say([{ text: n.say, sound: this.words?.q === n.q ? () => soon(this.words.p) : null }]);
      }
      if (pos < -1.3) return;
      this.song = n.q;
      this.stalled.value = 0;
      this.easy = false;
      this.moved = t;
      this.lost.value = '';
      return P.playAt(keep(song(n.s)), pos > 1.5 ? pos + 1 : 0);
    }
    if (this.easy) {
      this.easy = false;
      this.moved = t;
      return P.resume(pos + this.lag);
    }
    if (this.stalled.value && P.playing.value) this.stalled.value = 0; // set going again by hand
    if (this.stalled.value && t - this.stalled.value > 60000) return this.play(false);
    if (this.stalled.value || !P.playing.value || P.waiting.value || t - (this.moved || 0) < 4500) return;
    const at = P.second();
    if (!(at >= 0) || pos < 0) return;
    const d = pos - at;
    if (this.sent) {
      this.lag = Math.max(0, Math.min(3, this.lag + d * 0.6));
      this.sent = false;
    }
    this.apart = d;
    if (Math.abs(d) < (P.via.value === 'archive' ? 0.35 : 1.1)) return;
    if (n.dur && pos > n.dur - 4) return;
    this.moved = t;
    this.sent = true;
    P.jumpTo(pos + this.lag);
  }
  /* ---- what one can do ---- */
  ask(text, ref = {}) {
    this.send({ t: 'ask', text, ...ref });
    track('room', { k: 'ask' });
  }
  up(id, v) {
    const m = this.me.value;
    this.me.value = { ...m, v: { ...m.v, [id]: v } };
    this.send({ t: 'up', id, v });
  }
  vote(q, v) {
    const m = this.me.value;
    this.me.value = { ...m, v: { ...m.v, [q]: v } };
    this.send({ t: 'vote', q, v });
  }
  async keep() {
    const r = await fetch(`/api/party/${this.id}/keep`, { method: 'POST' }),
      j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || 'That did not work. Try again.');
    remember({
      id: j.id,
      k: j.key,
      title: j.doc.title,
      n: j.doc.songs.length,
      art: j.doc.songs
        .map(s => s.s[6])
        .filter((a, i, L) => a && L.indexOf(a) === i)
        .slice(0, 4),
      state: j.doc.state,
      rev: j.doc.rev,
      may: j.doc.may,
    });
    return j.id;
  }
}
export const inviteUrl = (id, mine) => {
  const k = mine && parties.value.find(r => r.id === id)?.key;
  return `${location.origin}/room/${id}${k ? '#' + k : ''}`;
};
/* Back from another app: the phone has stopped the video, and it may go on. */
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  for (const p of open.values()) p.sure(2500);
  if (!here.value) return;
  const p = open.get(here.value);
  navigator.wakeLock?.request('screen').then(
    l => (p.lock = l),
    () => {},
  );
  if (p.stalled.value) p.again();
});
