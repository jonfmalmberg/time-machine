/* Playlists live in rooms on the server. This keeps one open: the first copy, then every change as it happens. */
import { signal } from '@preact/signals';
import { song } from '../../shared/model.js';
import { keep } from './data.js';
import { remember, rooms, toast } from './store.js';
import { user, sb } from './account.js';
import { track } from './track.js';
const api = async (path, method = 'GET', body) => {
  const r = await fetch('/api/rooms' + path, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error || 'That did not work. Try again.'), { status: r.status });
  return j;
};
export const songsOf = d => d.songs.map(x => keep(song(x.s)));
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
  });
  if (user.value)
    sb.upsert(
      'playlists',
      [
        {
          room: d.id,
          title: d.title.slice(0, 80),
          for_whom: d.for?.slice(0, 60) || null,
          art: d.songs
            .map(s => s.s[6])
            .filter(Boolean)
            .slice(0, 4),
          n: d.songs.length,
          updated_at: new Date().toISOString(),
        },
      ],
      'user_id,room',
    ).catch(() => {});
};
export async function create(req) {
  const r = await api('', 'POST', req);
  note(r.doc);
  track('cook', { n: String(req.text || req.title || '').length, k: req.kind || 'ask' });
  return r;
}
export class Live {
  constructor(id) {
    this.id = id;
    this.doc = signal(null);
    this.gone = signal(false);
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
    }
  }
  set(d) {
    if (this.doc.value && d.v < this.doc.value.v) return;
    this.doc.value = d;
    clearTimeout(this.nt);
    this.nt = setTimeout(() => note(d), 400);
  }
  open() {
    if (this.dead) return;
    try {
      const w = (this.ws = new WebSocket(location.origin.replace(/^http/, 'ws') + `/api/rooms/${this.id}/live`));
      w.onmessage = e => {
        if (e.data === 'pong') return;
        const m = JSON.parse(e.data);
        if (m.t === 'doc') this.set(m.doc);
        else if (m.t === 'gone') this.gone.value = true;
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
  mark(id, m) {
    const d = this.doc.value,
      o = d.marks[id] || {},
      n = { ...o, ...m },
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
  hand(to) {
    return api(`/${this.id}/hand`, 'POST', { to }).catch(x => toast(x.message));
  }
}
export const wipe = async id => {
  await api('/' + id, 'DELETE');
  rooms.value = rooms.value.filter(r => r.id !== id);
  if (user.value) sb.remove('playlists', `room=eq.${id}`).catch(() => {});
};
export const editRoom = (id, e) => api(`/${id}/edit`, 'POST', e);
/* Playlists saved on another device, once signed in. */
export async function pullRooms() {
  if (!user.value) return;
  try {
    const R = await sb.select(
        'playlists',
        'select=room,title,for_whom,art,n,updated_at&order=updated_at.desc&limit=200',
      ),
      have = new Set(rooms.value.map(r => r.id));
    const add = (R || [])
      .filter(r => !have.has(r.room))
      .map(r => ({
        id: r.room,
        title: r.title,
        for: r.for_whom || '',
        art: r.art || [],
        n: r.n,
        at: +new Date(r.updated_at),
      }));
    if (add.length) rooms.value = [...rooms.value, ...add].sort((a, b) => b.at - a.at);
  } catch (e) {}
}
