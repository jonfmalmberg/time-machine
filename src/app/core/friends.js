/* People who know each other: what they send one another, and what each of them shows. Everything goes through the functions of
   db/018_friends.sql, which decide who may see what; no table can be read from here. */
import { computed, effect, signal } from '@preact/signals';
import { bearer, profile, sb, user } from './account.js';
import { rooms, hooks } from './store.js';
import { shareable } from './rooms.js';
import { songOf } from './smart.js';
import { track } from './track.js';

export const people = signal(null); // {page, friends, asks, asked, blocked, loves}, null until it is known
export const friends = computed(() => people.value?.friends || []);
export const page = computed(() => people.value?.page || { seen: 'nobody', about: '', loves: false, listening: false });
/* What waits for this person: messages not read yet, and people who ask. */
export const fresh = computed(() => friends.value.reduce((n, f) => n + f.new, 0) + (people.value?.asks.length || 0));
export const linkOf = code => `${location.origin}/friend/${code}`;
export const pageOf = name => `${location.origin}/u/${name}`;

let at = 0,
  going = null;
/* `soon`: only when it was not asked for within the last twenty seconds. */
export function look(soon) {
  if (!user.value) return Promise.resolve();
  if (soon && Date.now() - at < 2e4) return Promise.resolve();
  going ||= sb
    .rpc('people')
    .then(
      r => {
        at = Date.now();
        people.value = r;
      },
      () => {},
    )
    .finally(() => {
      going = null;
    });
  return going;
}
effect(() => {
  if (!user.value) people.value = null;
});
/* Looked at again, or for a while: somebody may have written. Who has no name yet has no friends either. */
const again = () => document.visibilityState === 'visible' && profile.value?.handle && look(true);
document.addEventListener('visibilitychange', again);
setInterval(again, 6e4);

/* ---- friends ---- */
const act =
  fn =>
  async (...a) => {
    const r = await fn(...a);
    await look();
    return r;
  };
export const newLink = () => sb.rpc('friend_link');
export const peek = link => sb.rpc('friend_peek', { link });
export const take = act(async link => {
  const n = await sb.rpc('friend_take', { link });
  track('friend', { k: 'made' });
  return n;
});
export const ask = act(name => sb.rpc('friend_ask', { name }));
export const answer = act((name, yes) => sb.rpc('friend_answer', { name, yes }));
export const end = act(name => sb.rpc('friend_end', { name }));
export const block = act((name, yes = true) => sb.rpc('block', { name, yes }));
export const report = (name, message, note) => sb.rpc('flag', { name, message, note });

/* ---- what is shown ---- */
export const person = name => sb.rpc('page_of', { name });
export async function setPage(o) {
  const g = { ...page.value, ...o };
  if (people.value) people.value = { ...people.value, page: g };
  await sb.rpc('page_set', g);
}
/* A playlist on somebody's page can be listened to by whoever sees the page, so it is opened for that first. */
export async function showList(id, on) {
  const put = v => {
    rooms.value = rooms.value.map(r => (r.id === id ? { ...r, shown: v } : r));
  };
  put(on);
  try {
    if (on) await shareable(id);
    await sb.update('playlists', 'room=eq.' + id, { shown: on });
  } catch (e) {
    put(!on);
    throw e;
  }
}
/* The song somebody has begun to hear, for their friends, when they have switched that on. */
hooks.heard = s => {
  if (page.value.listening)
    sb.rpc('hears', {
      song: s.id.slice(0, 24),
      title: s.title.slice(0, 200),
      artist: s.artist.slice(0, 200),
      art: s.art?.slice(0, 200) || null,
    }).catch(() => {});
};
/* Whether what a friend heard last is from just now. */
export const live = x => !!x && Date.now() - new Date(x.at) < 6e5;

/* ---- what is sent ---- */
export const songItem = s => ({ k: 'song', id: s.id, title: s.title, artist: s.artist, art: s.art || '' });
/* The song of a message or of a friend's heart: what came with it, until the library has said the rest. */
export const songIn = x => songOf(x.song || x.id, { t: x.title, a: x.artist || '', art: x.art });
export async function send(name, words, item = null) {
  const m = await sb.rpc('send', { name, words, item });
  track('friend', { k: item?.k || 'words' });
  /* a sign on the friend's phone, if they want one and are not reading already (worker/bell.js) */
  bearer().then(t =>
    fetch('/api/ring', {
      method: 'POST',
      keepalive: true,
      headers: { Authorization: 'Bearer ' + t },
      body: JSON.stringify({ to: name }),
    }).catch(() => {}),
  );
  return m;
}

/* One conversation, kept up to date while it is looked at: every four seconds, and less often when nothing comes for a while. */
export class Talk {
  constructor(name) {
    this.name = name;
    this.list = signal(null); // the oldest first; null until it is known
    this.now = signal(null); // what the friend hears, if they show it
    this.more = signal(false); // whether there may be older ones
    this.gone = signal(false); // no friends (any more)
    this.on = true;
    this.still = 0;
    this.pull();
  }
  put(L, keep = []) {
    const M = new Map([...(this.list.value || []).filter(m => typeof m.id === 'number'), ...L].map(m => [m.id, m]));
    this.list.value = [...[...M.values()].sort((a, b) => a.id - b.id), ...keep];
  }
  waiting() {
    return (this.list.value || []).filter(m => typeof m.id !== 'number');
  }
  async pull() {
    clearTimeout(this.t);
    if (document.visibilityState === 'visible')
      try {
        const r = await sb.rpc('talk', { name: this.name }),
          was = this.list.value?.findLast(m => typeof m.id === 'number')?.id || 0,
          L = r.messages,
          first = L[0]?.id || 0;
        if (!this.on) return;
        if (this.list.value === null) this.more.value = L.length === 50;
        /* what stood among these and is not there now was taken back */
        const there = new Set(L.map(m => m.id)),
          last = L.at(-1)?.id || 0; // one sent while this was on its way is not in it yet
        if (this.list.value)
          this.list.value = this.list.value.filter(
            m => typeof m.id !== 'number' || there.has(m.id) || (L.length && m.id < first) || (m.mine && m.id > last),
          );
        this.put(L, this.waiting());
        this.now.value = r.now;
        this.still = (L.at(-1)?.id || 0) > was ? 0 : this.still + 1;
        const f = friends.value.find(f => f.name === r.name);
        if (f?.new)
          people.value = {
            ...people.value,
            friends: friends.value.map(x => (x === f ? { ...f, new: 0 } : x)),
          };
      } catch (e) {
        if (/not friends|a name first/.test(e.message)) this.gone.value = true;
      }
    if (this.on && !this.gone.value) this.t = setTimeout(() => this.pull(), this.still > 45 ? 15000 : 4000);
  }
  async older() {
    const L = this.list.value,
      r = await sb.rpc('talk', { name: this.name, before: L[0]?.id }).catch(() => null);
    if (!r) return;
    this.more.value = r.messages.length === 50;
    this.put(r.messages, this.waiting());
  }
  async send(words, item) {
    const m = { id: 'w' + Math.random(), mine: true, words, item, at: new Date().toISOString(), going: true };
    this.list.value = [...(this.list.value || []), m];
    this.still = 0;
    const rest = () => this.waiting().filter(x => x.id !== m.id);
    try {
      const r = await send(this.name, words, item);
      this.put([r], rest());
    } catch (e) {
      this.put([], rest());
      throw e;
    }
  }
  async unsend(m) {
    this.list.value = this.list.value.filter(x => x.id !== m.id);
    await sb.rpc('unsend', { message: m.id });
  }
  close() {
    this.on = false;
    clearTimeout(this.t);
    look();
  }
}
