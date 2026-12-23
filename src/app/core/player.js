/* The player. One queue, played in the page.
   Sound comes from, in order: Apple's 30-second preview, Deezer's, or a search of Apple's catalogue made at that moment.
   Two audio elements take turns so one song can fade into the next. Whole songs play in the now-playing screen inside
   YouTube's, Apple Music's or Spotify's own player, which is the only way those services allow. */
import { signal, computed, batch } from '@preact/signals';
import { fill } from './data.js';
import { artUrl } from '../../shared/model.js';
import { findSound, names, near } from '../../shared/apple.js';
import { get, put, toast } from './store.js';
import { heard } from './passport.js';
import { track } from './track.js';

export const queue = signal([]); // songs
export const at = signal(-1);
export const playing = signal(false);
export const waiting = signal(false);
export const progress = signal(0);
export const length = signal(30);
export const context = signal(null); // {title, href, kind, iso, year}: where the queue came from
export const open = signal(false); // now-playing screen
export const full = signal(''); // '', 'youtube', 'apple', 'spotify'
export const now = computed(() => queue.value[at.value] || null);
export const silent = signal(new Set()); // songs no service had sound for
export const hold = signal(false); // while songs are judged one by one, a silent one stays on screen instead of being passed over

const HUSH = 'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';
const A = [new Audio(), new Audio()];
let cur = 0,
  unlocked = false,
  token = 0,
  fading = 0;
for (const a of A) {
  a.preload = 'auto';
  a.playsInline = true;
}
/* A phone lets a page play sound only from a tap. The first tap wakes both elements, so songs can follow each other. */
function unlock() {
  if (unlocked) return;
  unlocked = true;
  const o = A[1 - cur];
  if (!o.src) {
    o.src = HUSH;
    o.play()
      .then(() => o.pause())
      .catch(() => {});
  }
}

const jsonp = url =>
  new Promise((ok, no) => {
    const cb = 'dz' + Math.random().toString(36).slice(2),
      s = document.createElement('script'),
      t = setTimeout(() => end(null), 8000);
    const end = v => {
      clearTimeout(t);
      delete window[cb];
      s.remove();
      v ? ok(v) : no(new Error('no answer'));
    };
    window[cb] = end;
    s.onerror = () => end(null);
    s.src = url + (url.includes('?') ? '&' : '?') + 'output=jsonp&callback=' + cb;
    document.head.append(s);
  });
const found = new Map(Object.entries(get('found', {})));
/* The library may hold a song that no list of ours has a sound address for. Apple's free search usually has it. */
async function deezerSearch(s) {
  for (const a of names(s))
    try {
      const j = await jsonp('https://api.deezer.com/search?limit=10&q=' + encodeURIComponent(a + ' ' + s.title));
      let best = null,
        bs = 0;
      for (const x of j.data || []) {
        if (!x.preview) continue;
        const v = near(s, a, x.title, `${x.artist?.name}|${x.album?.title}`);
        if (v > bs) {
          bs = v;
          best = x;
        }
      }
      if (best && bs >= 6)
        return {
          url: best.preview,
          till: Date.now() + 6e5,
          dz: best.id,
          art: best.md5_image ? 'dz:' + best.md5_image : '',
          from: 'deezer',
        };
    } catch (e) {}
  return null;
}
async function search(s) {
  const k = s.id,
    had = found.get(k);
  if (had === null || (had && Date.now() - had.at < 3e9)) return had;
  const a = await findSound(s),
    f = a || (await deezerSearch(s));
  if (f?.from === 'deezer' || a === undefined) return f; // Deezer's address runs out, and no answer is not a "no"
  found.set(k, f);
  if (f && found.size < 900) put('found', Object.fromEntries([...found].filter(x => x[1])));
  return f;
}
export async function source(s) {
  if (s.src && (!s.srcTill || s.srcTill > Date.now())) return s.src;
  await fill(s);
  if (s.prev) {
    const { prevUrl } = await import('../../shared/model.js');
    return (s.src = prevUrl(s.prev));
  }
  if (s.dz) {
    try {
      const j = await jsonp('https://api.deezer.com/track/' + s.dz);
      if (j.preview) {
        s.src = j.preview;
        s.srcTill = Date.now() + 6e5;
        s.from = 'deezer';
        return s.src;
      }
    } catch (e) {}
  }
  const f = await search(s);
  if (f) {
    if (f.art && !s.art) s.art = f.art;
    if (f.ap) s.ap = f.ap;
    if (f.dz) s.dz = f.dz;
    s.from = f.from || 'apple';
    if (f.till) s.srcTill = f.till;
    return (s.src = f.url);
  }
  return '';
}

let loggedFor = '',
  again = 0; // a song being judged plays twice, then waits
function wire(a, i) {
  a.addEventListener('timeupdate', () => {
    if (i !== cur || !a.duration || a.src.startsWith('data:')) return;
    batch(() => {
      length.value = a.duration || 30;
      progress.value = a.currentTime / (a.duration || 30);
    });
    const s = now.value;
    if (s && a.currentTime > 8 && loggedFor !== s.id + at.value) {
      loggedFor = s.id + at.value;
      heard(s, context.value);
      track('played', { s: s.id, c: context.value?.kind, p: context.value?.iso, y: context.value?.year });
    }
    if (
      !hold.value &&
      a.duration - a.currentTime < 1.15 &&
      !fading &&
      queue.value.length > 1 &&
      at.value < queue.value.length - 1
    )
      next(true);
  });
  a.addEventListener('ended', () => {
    if (i === cur && !a.src.startsWith('data:')) {
      if (hold.value && again++ < 1) {
        a.currentTime = 0;
        a.play().catch(() => {});
        return;
      }
      if (!hold.value && at.value < queue.value.length - 1) next(true);
      else {
        playing.value = false;
        progress.value = 0;
      }
    }
  });
  a.addEventListener('playing', () => {
    if (i === cur) waiting.value = false;
  });
  a.addEventListener('pause', () => {
    if (i === cur && !fading && !a.ended) playing.value = false;
  });
  a.addEventListener('error', () => {
    if (i !== cur || !a.src || a.src.startsWith('data:')) return;
    const s = now.value;
    if (!s || !s.src) return;
    s.src = '';
    s.bad = (s.bad || 0) + 1;
    if (s.bad === 1) s.prev = '';
    else if (s.bad === 2) s.dz = 0;
    else return mute(s, at.value, false, picked);
    start(at.value, false, picked);
  });
}
A.forEach(wire);

function ramp(a, to, ms, done) {
  const from = a.volume,
    t0 = performance.now();
  const step = t => {
    const k = Math.min(1, (t - t0) / ms);
    try {
      a.volume = Math.max(0, Math.min(1, from + (to - from) * k));
    } catch (e) {}
    if (k < 1) requestAnimationFrame(step);
    else done && done();
  };
  requestAnimationFrame(step);
}
let picked = false; // the song on now was chosen by hand, not reached by playing on
/* No service has sound for it. Playing on, the next song follows; a song chosen by hand, or being judged, stays and says so. */
function mute(s, i, soft, pick) {
  silent.value = new Set(silent.value).add(s.id);
  waiting.value = false;
  const L = queue.value,
    rest = L.findIndex((x, k) => k > i && !silent.value.has(x.id));
  if (!hold.value && !pick && rest > 0 && rest - i < 12) return start(rest, soft);
  stopSound();
  playing.value = false;
  if (!hold.value) toast(`No sound found for “${s.title}”`);
}
async function start(i, soft = false, pick = false) {
  const L = queue.value,
    s = L[i];
  if (!s) return;
  picked = pick;
  again = 0;
  const my = ++token;
  batch(() => {
    at.value = i;
    progress.value = 0;
    waiting.value = true;
    playing.value = true;
  });
  if (full.value) {
    stopSound();
    waiting.value = false;
    meta(s);
    return;
  }
  const url = await source(s);
  if (my !== token) return;
  if (!url) return mute(s, i, soft, pick);
  if (s.art) queue.value = [...L];
  const old = A[cur],
    nx = A[1 - cur];
  fading = 1;
  cur = 1 - cur;
  if (nx.src !== url) nx.src = url;
  nx.currentTime = 0;
  try {
    nx.volume = soft ? 0 : 1;
  } catch (e) {}
  try {
    await nx.play();
    if (soft) ramp(nx, 1, 900);
  } catch (e) {
    if (my === token && e.name === 'NotAllowedError') {
      playing.value = false;
      waiting.value = false;
    }
  }
  if (soft && !old.paused)
    ramp(old, 0, 1000, () => {
      old.pause();
      fading = 0;
    });
  else {
    old.pause();
    fading = 0;
  }
  meta(s);
  const n = L[i + 1];
  if (n)
    source(n)
      .then(u => {
        if (u && my === token && A[1 - cur].paused && !fading)
          setTimeout(() => {
            if (my === token && !fading) {
              const o = A[1 - cur];
              if (o.src !== u) o.src = u;
            }
          }, 1400);
      })
      .catch(() => {});
}
function stopSound() {
  token++;
  for (const a of A) a.pause();
}
function meta(s) {
  if (!('mediaSession' in navigator)) return;
  try {
    navigator.mediaSession.metadata = new MediaMetadata({
      title: s.title,
      artist: s.artist,
      album: context.value?.title || 'World Music Time Machine',
      artwork: s.art ? [256, 512].map(z => ({ src: artUrl(s.art, z), sizes: `${z}x${z}`, type: 'image/webp' })) : [],
    });
  } catch (e) {}
}
if ('mediaSession' in navigator)
  for (const [k, f] of [
    ['play', () => toggle()],
    ['pause', () => toggle()],
    ['nexttrack', () => next()],
    ['previoustrack', () => prev()],
  ])
    try {
      navigator.mediaSession.setActionHandler(k, f);
    } catch (e) {}

export function play(list, i = 0, ctx = null, all = false) {
  unlock();
  if (!list?.length) return;
  const same = queue.value.length === list.length && list.every((s, k) => queue.value[k].id === s.id);
  if (same && at.value === i && now.value) {
    toggle();
    return;
  }
  batch(() => {
    queue.value = list.slice();
    context.value = ctx;
  });
  start(i, false, !all);
  track('play', { c: ctx?.kind, p: ctx?.iso, y: ctx?.year, g: ctx?.genre, n: list.length });
}
export function playShuffled(list, ctx) {
  const L = list.slice();
  for (let i = L.length - 1; i > 0; i--) {
    const j = (Math.random() * (i + 1)) | 0;
    [L[i], L[j]] = [L[j], L[i]];
  }
  play(L, 0, ctx, true);
}
export function toggle() {
  unlock();
  const s = now.value;
  if (!s) return;
  if (full.value) {
    playing.value = !playing.value;
    return;
  }
  const a = A[cur];
  if (playing.value) {
    a.pause();
    playing.value = false;
  } else if (a.src && !a.src.startsWith('data:') && a.currentTime > 0) {
    playing.value = true;
    a.play().catch(() => start(at.value));
  } else start(at.value);
}
export function next(soft = false) {
  if (at.value < queue.value.length - 1) start(at.value + 1, soft);
  else if (!soft) start(0);
}
export function prev() {
  if (progress.value * length.value > 4 || at.value === 0) seek(0);
  else start(at.value - 1);
}
export function jump(i) {
  unlock();
  if (i === at.value) toggle();
  else start(i, false, true);
}
export function seek(f) {
  const a = A[cur];
  if (a.duration) {
    a.currentTime = f * a.duration;
    progress.value = f;
  }
}
export function pause() {
  if (playing.value && !full.value) {
    A[cur].pause();
    playing.value = false;
  }
}
export function enqueue(s) {
  if (!now.value) return play([s], 0, null);
  const L = queue.value.slice();
  L.splice(at.value + 1, 0, s);
  queue.value = L;
  toast('Plays next');
}
export function setFull(kind) {
  if (full.value === kind) kind = '';
  full.value = kind;
  if (kind) {
    stopSound();
    playing.value = true;
    waiting.value = false;
    track('full', { k: kind });
  } else start(at.value);
}
export function close() {
  stopSound();
  batch(() => {
    queue.value = [];
    at.value = -1;
    playing.value = false;
    open.value = false;
    full.value = '';
  });
}
export const isNow = s => now.value?.id === s.id;
/* Which song of a list is on, if any. */
export const listOn = list => {
  const n = now.value;
  return n && list?.some(s => s.id === n.id) && queue.value.some(s => s.id === list[0].id);
};
