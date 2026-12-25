/* Playlists live in rooms on the server. This keeps one open: the first copy, then every change as it happens.
   Each has a key, which only its maker holds: on this device, and in the maker's account. Without it a playlist opens as far as the maker
   has shared it (worker/room.js). */
import { signal } from '@preact/signals';
import { song } from '../../shared/model.js';
import { keep } from './data.js';
import { get, remember, rooms, toast } from './store.js';
import { user, sb } from './account.js';
import { track } from './track.js';
import { hosting } from './host.js';
import * as V from './voice.js';
import { names as namesIn, seal } from '../../shared/host.js';
export const LISTENS = 1,
  EDITS = 2,
  MADE = 3; // what `may` in a playlist says
export const keyOf = id => rooms.value.find(r => r.id === id)?.k || '';
/* The address that opens everything, for the maker's own use, and the one for others. */
export const roomUrl = (id, mine) => `${location.origin}/p/${id}${mine && keyOf(id) ? '#' + keyOf(id) : ''}`;
/* A link from an agent carries the key behind a #. It is put away and taken out of the address, so an address copied from here gives
   away no more than the maker has shared. */
export function takeKey(id) {
  const k = /^#([A-Za-z0-9]{16})$/.exec(location.hash)?.[1];
  if (!k) return;
  history.replaceState(history.state, '', location.pathname + location.search);
  if (k !== keyOf(id)) remember({ id, k });
}
const api = async (path, method = 'GET', body) => {
  const k = keyOf(path.split('/')[1]),
    r = await fetch('/api/rooms' + path, {
      method,
      headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(k ? { 'X-Key': k } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error || 'That did not work. Try again.'), { status: r.status });
  return j;
};
/* ---- the host's words ---- */
/* How they are heard: as somebody who works on the playlist has recorded them, for everybody; or in a natural voice made here; or, without a
   sound, in the device's own voice. Who may work on it hands in what was made here, and makes it anew in the voice they have chosen. */
const names = d => d.songs.flatMap(x => namesIn(x.s)),
  may = d => d.may >= EDITS,
  own = (d, o) => V.able() && (!o.rec || (may(d) && o.rec !== V.mine()));
const sound = (d, o) => {
  if (own(d, o)) return () => spell(d, o);
  if (!o.rec) return null;
  const k = `${d.id}/${o.id}/${o.rec}/${o.talk}`;
  return () => {
    if (!heard.has(k)) {
      const p = fetch(`/api/rooms/${d.id}/voice/${o.id}`, { headers: { 'X-Key': keyOf(d.id) } }).then(r =>
        r.ok ? r.blob() : Promise.reject(new Error('no voice')),
      );
      p.catch(() => heard.delete(k));
      heard.set(k, p);
    }
    return heard.get(k);
  };
};
const heard = new Map(),
  given = new Set();
async function spell(d, o) {
  const v = V.mine(),
    { b } = await V.make(o.talk, names(d)),
    k = `${d.id}/${o.id}/${v}/${seal(o.talk)}`;
  if (may(d) && !given.has(k)) {
    given.add(k);
    fetch(`/api/rooms/${d.id}/voice/${o.id}`, {
      method: 'POST',
      headers: { 'X-Key': keyOf(d.id), 'X-Voice': v, 'X-Seal': seal(o.talk), 'Content-Type': 'audio/mpeg' },
      body: b,
    }).catch(() => given.delete(k));
  }
  return b;
}
/* All of a playlist's words, one after the other, so that whoever gets it hears them. `on()` is the playlist as it stands, or null when it is
   no longer looked at. */
let busy = '';
export async function record(id, on) {
  if (busy === id) return;
  busy = id;
  try {
    for (;;) {
      const d = on(),
        o =
          d &&
          V.able() &&
          may(d) &&
          [...d.chapters, ...d.songs].find(
            o => o.talk && own(d, o) && !given.has(`${d.id}/${o.id}/${V.mine()}/${seal(o.talk)}`),
          );
      if (!o) break;
      await spell(d, o);
    }
  } catch (e) {
  } finally {
    busy = '';
  }
}
/* What the host says in a playlist, before each song that has words, or whose section has: [{text, sound}]. `live()` is the playlist as it
   stands at that moment. */
export const wordsIn = live => s => {
  const d = hosting.value && live();
  if (!d) return [];
  const x = d.songs.find(x => x.id === s.id),
    first = x && d.songs.find(y => y.ch === x.ch && !(d.marks[y.id]?.v < 0));
  return [first === x && d.chapters.find(c => c.id === x?.ch), x]
    .filter(o => o?.talk)
    .map(o => ({ text: o.talk, sound: sound(d, o) }));
};
export const songsOf = d => d.songs.map(x => keep(song(x.s)));
/* A line of the account's list of playlists. The key is left out when it is not known here, so the one that is kept there stays. */
const line = r => ({
  room: r.id,
  title: (r.title || 'Playlist').slice(0, 80),
  for_whom: r.for?.slice(0, 60) || null,
  art: (r.art || []).slice(0, 4),
  n: r.n || 0,
  ...(r.k ? { key: r.k } : {}),
  updated_at: new Date(r.at || Date.now()).toISOString(),
});
const mark = () => user.value.id.slice(0, 8);
const save = L => {
  /* rows of one call have the same columns */
  for (const some of [L.filter(r => r.k), L.filter(r => !r.k)])
    if (some.length) sb.upsert('playlists', some.map(line), 'user_id,room').catch(() => {});
};
const note = d => {
  remember({
    id: d.id,
    title: d.title,
    for: d.for,
    n: d.songs.length,
    art: d.songs
      .map(s => s.s[6])
      .filter(Boolean)
      .filter((a, i, L) => L.indexOf(a) === i)
      .slice(0, 4),
    state: d.state,
    rev: d.rev,
    may: d.may,
    ...(user.value ? { acc: mark() } : {}),
  });
  if (user.value) save([rooms.value[0]]);
};
export async function create(req) {
  const r = await api('', 'POST', req);
  remember({ id: r.id, k: r.key });
  note(r.doc);
  track('cook', { n: String(req.text || req.title || '').length, k: req.agent ? 'own' : req.kind || 'ask' });
  return r;
}
/* A playlist as it stands, once; and the same made again from what somebody said by ear: {yes, no}, each [[song, year]]. */
export const readRoom = id => api('/' + id);
export const byEar = (id, ear) => api(`/${id}/ear`, 'POST', ear);
/* One that several people make (views/both.jsx): the songs somebody is asked about, and what they said of them. */
export const roundOf = (id, b) => api(`/${id}/round`, 'POST', b);
export const takePart = (id, b) => api(`/${id}/enter`, 'POST', b);
export class Live {
  constructor(id) {
    this.id = id;
    this.doc = signal(null);
    this.gone = signal(false);
    this.shut = signal(false); // private, and the key is not here
    this.dead = false;
    this.wait = 800;
    this.first();
    this.open();
  }
  async first() {
    try {
      this.set(await api('/' + this.id));
    } catch (e) {
      if (e.status === 404) this.gone.value = true;
      if (e.status !== 403) return;
      /* perhaps the account has the key */
      const k = keyOf(this.id);
      await pullRooms();
      if (keyOf(this.id) !== k) this.again();
      else this.shut.value = true;
    }
  }
  /* The same playlist with another key than before. */
  again() {
    this.shut.value = false;
    this.first();
    this.hello();
  }
  hello() {
    if (this.ws?.readyState === 1) this.ws.send(JSON.stringify({ t: 'hello', k: keyOf(this.id) }));
  }
  set(d) {
    if (this.doc.value && d.v < this.doc.value.v) return;
    this.doc.value = d;
    this.shut.value = false;
    clearTimeout(this.nt);
    this.nt = setTimeout(() => note(d), 400);
  }
  open() {
    if (this.dead) return;
    try {
      const w = (this.ws = new WebSocket(location.origin.replace(/^http/, 'ws') + `/api/rooms/${this.id}/live?hello`));
      w.onopen = () => this.hello();
      w.onmessage = e => {
        if (e.data === 'pong') return;
        const m = JSON.parse(e.data);
        if (m.t === 'doc') this.set(m.doc);
        else if (m.t === 'gone') this.gone.value = true;
        else if (m.t === 'shut' && this.doc.value)
          this.first(); // closed to others just now
        else if (m.t === 'mark' && this.doc.value) {
          const M = { ...this.doc.value.marks };
          m.m ? (M[m.id] = m.m) : delete M[m.id];
          this.doc.value = { ...this.doc.value, marks: M };
        }
        this.wait = 800;
      };
      w.onclose = () => {
        if (!this.dead) {
          setTimeout(() => {
            this.first();
            this.open();
          }, this.wait);
          this.wait = Math.min(20000, this.wait * 1.8);
        }
      };
      clearInterval(this.beat);
      this.beat = setInterval(() => {
        if (w.readyState === 1) w.send('ping');
      }, 25000);
    } catch (e) {
      this.poll = setInterval(() => this.first(), 4000);
    }
  }
  close() {
    this.dead = true;
    clearInterval(this.beat);
    clearInterval(this.poll);
    try {
      this.ws?.close();
    } catch (e) {}
  }
  /* In a list that several people made, a yes or no says whose it is. */
  mark(id, m) {
    const d = this.doc.value,
      o = d.marks[id] || {};
    if (d.with) m = { ...m, by: get('name', '') };
    const n = { ...o, ...m },
      M = { ...d.marks };
    if (!n.v && !n.note) delete M[id];
    else M[id] = n;
    this.doc.value = { ...d, marks: M };
    return api(`/${this.id}/mark`, 'POST', { id, ...m }).catch(e => {
      toast(e.message);
      this.first();
    });
  }
  async review(text) {
    const d = this.doc.value;
    this.doc.value = { ...d, state: d.agent === 'house' ? 'working' : 'waiting' };
    try {
      await api(`/${this.id}/review`, 'POST', { text });
      track('review', {
        k: d.agent,
        kept: Object.values(d.marks).filter(m => m.v > 0).length,
        out: Object.values(d.marks).filter(m => m.v < 0).length,
        note: !!text,
      });
    } catch (e) {
      toast(e.message);
      this.first();
    }
  }
  /* The same songs in the order that flows best. */
  async flow() {
    this.doc.value = { ...this.doc.value, state: 'ordering' };
    try {
      await api(`/${this.id}/flow`, 'POST', {});
      track('flow', { n: this.doc.value.songs.length });
    } catch (e) {
      toast(e.message);
      this.first();
    }
  }
  edit(e) {
    return api(`/${this.id}/edit`, 'POST', e).catch(x => toast(x.message));
  }
  /* Everybody is in: the list is made of what they said. */
  together() {
    track('both', { n: this.doc.value.with.length, same: this.doc.value.same });
    return api(`/${this.id}/together`, 'POST', {}).catch(x => toast(x.message));
  }
  /* The site's own host writes what is said between the songs, or, with `off`, nobody does. */
  host(off = false) {
    track('host', { k: off ? 'off' : 'house' });
    return api(`/${this.id}/host`, 'POST', { off }).catch(x => toast(x.message));
  }
  hand(to, name) {
    return api(`/${this.id}/hand`, 'POST', { to, name }).catch(x => toast(x.message));
  }
  /* Who else may open it: {open: '', 'listen' or 'edit', bare: without the notes}. One from before keys gets its key now. */
  async share(s) {
    try {
      const r = await api(`/${this.id}/share`, 'POST', s);
      if (r.key && r.key !== keyOf(this.id)) {
        remember({ id: this.id, k: r.key });
        if (user.value) save([rooms.value[0]]);
        this.hello();
      }
      track('share', { k: r.open || 'none' });
      return r;
    } catch (x) {
      toast(x.message);
    }
  }
}
const drop = id => {
  rooms.value = rooms.value.filter(r => r.id !== id);
  if (user.value) sb.remove('playlists', `room=eq.${id}`).catch(() => {});
};
/* Deleted for everyone, or, by someone who did not make it, only taken off their own list. */
export const wipe = async (id, mine = true) => {
  if (mine) await api('/' + id, 'DELETE');
  drop(id);
};
export const editRoom = (id, e) => api(`/${id}/edit`, 'POST', e);
/* Opens a playlist for whoever gets it, to listen to, unless it is open already. */
export async function shareable(id) {
  const d = await api('/' + id);
  if (d.may === MADE && d.kept && !d.open) await api(`/${id}/share`, 'POST', { open: 'listen' });
}
/* The account's list and this device's become one. What is only here goes to the account; what was in the account and is not there any more
   was taken off on another device. */
let pulling = null;
export function pullRooms() {
  if (!user.value) return Promise.resolve();
  pulling ||= (async () => {
    try {
      const R = await sb.select(
          'playlists',
          'select=room,key,title,for_whom,art,n,shown,updated_at&order=updated_at.desc&limit=500',
        ),
        here = new Map(rooms.value.map(r => [r.id, r])),
        there = new Set((R || []).map(r => r.room)),
        acc = mark(),
        news = (R || []).map(r => {
          const o = here.get(r.room),
            at = +new Date(r.updated_at);
          return {
            ...o,
            ...(o && o.at >= at
              ? {}
              : { id: r.room, title: r.title, for: r.for_whom || '', art: r.art || [], n: r.n, at }),
            k: r.key || o?.k || '',
            shown: r.shown,
            acc,
          };
        }),
        only = rooms.value.filter(r => !there.has(r.id) && r.acc !== acc && r.title);
      rooms.value = [...news, ...only.map(r => ({ ...r, acc }))].sort((a, b) => b.at - a.at).slice(0, 500);
      if (only.length) save(only);
    } catch (e) {
    } finally {
      pulling = null;
    }
  })();
  return pulling;
}
/* What an agent made in the meantime is in the list as soon as the page is looked at again. */
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') pullRooms();
});
