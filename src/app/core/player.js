/* The player. One queue, played in the page. Songs the listener adds while something plays wait right behind the song that is on, in the
   order they were added (`added` says how many), and the list goes on after them.
   Half a minute of a song comes from, in order: Apple, Deezer, a search of both made at that moment, or a piece of its video. Two audio
   elements take turns so one song can fade into the next. Whole songs come from a service's own player, and the records of the first
   decades from the Internet Archive (core/whole.js). Which of the two it is, the listener says (`way` below), and every list can tell
   beforehand (`plays`). Whatever plays, everything on the site reads and
   steers it here. */
import { signal, computed, batch, effect, untracked } from '@preact/signals';
import { fill, filled, artistInfo, songInfo } from './data.js';
import { artUrl } from '../../shared/model.js';
import { findSound, askServer, inStore, names, ofDeezer, pickDeezer } from '../../shared/apple.js';
import * as W from './whole.js';
import * as Apple from './apple.js';
import * as H from './host.js';
import { get, put, saved, shopOf, toast } from './store.js';
import { heard } from './passport.js';
import { track } from './track.js';
import { go } from './router.js';

export const queue = signal([]); // songs
export const at = signal(-1);
export const added = signal(0); // how many songs right after the one that is on were added by hand
export const playing = signal(false);
export const waiting = signal(false);
export const progress = signal(0);
export const length = signal(30);
export const context = signal(null); // {title, href, kind, iso, year, words, tells}: where the queue came from; words(song) is what is said before it
/* Who speaks before a song: the DJ of a room, a chapter of the history (`tells`, its title), or a playlist's host. */
export const teller = computed(() => (led.value ? 'The DJ' : context.value?.tells || 'The host'));
export const open = signal(false); // now-playing screen
export const listed = signal(false); // and it shows what is coming
export const via = signal(''); // who plays the song that is on: 'youtube', 'spotify', 'apple', 'archive', or '' for our own preview
const plain = k => k === 'archive' || (k === 'apple' && Apple.linked.value); // sound alone, with no player to be shown
export const film = computed(() => (plain(via.value) ? '' : via.value)); // the service whose player has to be in sight
export const deaf = computed(() => via.value === 'apple' && !plain('apple')); // Apple's own player takes no orders and does not say what it does
export const now = computed(() => queue.value[at.value] || null);
export const silent = signal(new Set()); // songs no service had sound for
export const hold = signal(false); // while songs are judged one by one, a silent one stays on screen instead of being passed over

/* ---- how songs are heard ----
   'auto'     the whole song where this device can play one, and half a minute of the others
   a service  the whole songs that service has; the others are passed over
   'preview'  half a minute of each
   Nobody has chosen yet (null): the globe plays previews, which start at once, and the first list that is played makes it 'auto'. */
/* A phone plays whole songs inside a page from YouTube alone, and from Apple once the listener has let the site in: the players that
   Spotify and Apple give away play thirty and ninety seconds there, member or not. In Safari Spotify's gives thirty seconds on a computer
   too (its own script asks `isSafari`, read on 24 December 2026). */
const ua = navigator.userAgent;
export const HAND = /iP(hone|ad|od)|Android/.test(ua) || (/Mac/.test(ua) && navigator.maxTouchPoints > 1);
export const SAFARI = /Safari\//.test(ua) && !/Chrom|Android|CriOS|FxiOS|Edg|OPR/.test(ua);
/* The owner's switch for each player. Spotify wants its player neither beside an agent nor beside another service's songs, and in nothing that
   earns, so it is off since 25 December 2026. Opening a song or a list in Spotify is not playback, and stays (docs/DECISIONS.md D190). */
export const SWITCH = { youtube: true, apple: true, spotify: false };
export const PLAYERS = computed(() =>
  (HAND
    ? Apple.linked.value
      ? ['youtube', 'apple']
      : ['youtube']
    : SAFARI
      ? ['youtube', 'apple']
      : ['youtube', 'spotify', 'apple']
  ).filter(k => SWITCH[k]),
);
export const WAYS = computed(() => ['auto', ...PLAYERS.value, 'preview']);
const old = get('full', null); // the setting of 23 December: '' or a service, with previews for what it lacked
if (old !== null) {
  put('way', { youtube: 'auto', spotify: 'spotify', apple: 'apple' }[old] || 'preview');
  put('full');
}
export const way = saved('way', null);
const chosen = () => (way.value === null || WAYS.value.includes(way.value) ? way.value : 'auto');
export const how = computed(() => chosen() || 'auto'); // how a list is heard
export const wayNow = computed(() => chosen() || (context.value?.quick ? 'preview' : 'auto')); // how the queue is heard now
const member = saved('member', false); // Spotify has played a whole song in this browser, so 'auto' may count on it
const BIT = { spotify: 1, apple: 2, youtube: 4, archive: 8 };
/* Videos YouTube would not play here, and songs a service turned out not to have. */
const gone = new Set(get('gone', [])),
  refusals = signal(0);
export const has = (kind, s) => (refusals.value, filled.value, !!(s.sv & BIT[kind]) && !s.no?.has(kind));
/* Who plays this song: a service plays it whole, '' is our own preview, and null is passed over. */
export const plays = (s, w = how.value) =>
  w === 'preview'
    ? ''
    : w !== 'auto'
      ? has(w, s)
        ? w
        : null
      : has('archive', s)
        ? 'archive'
        : Apple.linked.value && !led.value && has('apple', s) // in a room every device plays the same recording
          ? 'apple'
          : has('youtube', s)
            ? 'youtube'
            : member.value && PLAYERS.value.includes('spotify') && has('spotify', s)
              ? 'spotify'
              : '';
/* How many songs of a list are heard that way, and how many of them whole. */
export const count = (songs, w = how.value) => {
  let n = 0,
    whole = 0;
  for (const s of songs) {
    const k = plays(s, w);
    n += k !== null;
    whole += !!k;
  }
  return { n, whole };
};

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
/* A phone lets a page play sound only from a tap. The first tap wakes every element, so songs can follow each other. */
function unlock() {
  if (unlocked) return;
  unlocked = true;
  H.wake();
  for (const o of [A[1 - cur], W.voice, H.V])
    if (!o.src) {
      o.src = HUSH;
      o.play()
        .then(() => o.src.startsWith('data:') && o.pause())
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
      const j = await jsonp('https://api.deezer.com/search?limit=10&q=' + encodeURIComponent(a + ' ' + s.title)),
        f = pickDeezer(j.data, s, a);
      if (f) return f;
    } catch (e) {}
  return null;
}
async function search(s) {
  const k = s.id,
    had = found.get(k);
  if (had === null || (had && Date.now() - had.at < 3e9)) return had;
  const number = async () => (s.aids?.[0] ? (await artistInfo(s.aids[0]).catch(() => null))?.ap : 0);
  let a = await findSound(s, number),
    d = null;
  if (a === undefined) [a, d] = await Promise.all([askServer(s), deezerSearch(s)]);
  else if (!a) d = await deezerSearch(s);
  const f = a || d;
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
        const f = ofDeezer(j);
        s.srcTill = f.till;
        s.from = f.from;
        return (s.src = f.url);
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
/* After eight seconds a song counts as heard. */
function tick(t) {
  const s = now.value;
  if (!s || t <= 8 || loggedFor === s.id + at.value) return;
  loggedFor = s.id + at.value;
  heard(s, context.value);
  track('played', {
    s: s.id,
    c: context.value?.kind,
    p: context.value?.iso,
    y: context.value?.year,
    w: via.value || undefined,
  });
}
function wire(a, i) {
  a.addEventListener('timeupdate', () => {
    if (i !== cur || via.value || !a.duration || a.src.startsWith('data:')) return;
    batch(() => {
      length.value = a.duration || 30;
      progress.value = a.currentTime / (a.duration || 30);
    });
    tick(a.currentTime);
    if (!hold.value && a.duration - a.currentTime < 1.15 && !fading && after(at.value) >= 0) next(true);
  });
  a.addEventListener('ended', () => {
    if (i === cur && !a.src.startsWith('data:')) {
      if (hold.value && again++ < 1) {
        a.currentTime = 0;
        a.play().catch(() => {});
        return;
      }
      if (!hold.value && after(at.value) >= 0) next(true);
      else {
        playing.value = false;
        progress.value = 0;
      }
    }
  });
  a.addEventListener('playing', () => {
    if (i === cur && !via.value) waiting.value = false;
  });
  a.addEventListener('pause', () => {
    if (i === cur && !fading && !a.ended && !via.value) playing.value = false;
  });
  a.addEventListener('error', () => {
    if (i !== cur || via.value || !a.src || a.src.startsWith('data:')) return;
    const s = now.value;
    if (!s || !s.src) return;
    s.src = '';
    s.bad = (s.bad || 0) + 1;
    if (s.bad === 1) s.prev = '';
    else if (s.bad === 2) s.dz = 0;
    else return mute(s, at.value, false, picked);
    start(at.value, false, picked, only);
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
let spoke = '', // the song before which the host has spoken
  picked = false, // the song on now was chosen by hand, not reached by playing on
  only = ''; // the way the song on now was asked for, when that is another than the listener's own
/* ---- in a listening room (core/party.js) ----
   The room says what plays, and from which second. The player carries it out, says when a song is over or will not play here, and has no
   queue of its own for as long. {title, href, over(), none(), length(seconds), paused(), toggle(), next} */
export const led = signal(null);
let from = 0; // the second at which the next song begins
export function follow(room) {
  unlock();
  stop();
  batch(() => {
    led.value = room;
    queue.value = [];
    at.value = -1;
    added.value = 0;
    context.value = { title: room.title, href: room.href, kind: 'room' };
  });
}
export function unfollow() {
  if (!led.value) return;
  stop();
  batch(() => {
    led.value = null;
    queue.value = [];
    at.value = -1;
    context.value = null;
  });
}
export function playAt(s, sec) {
  from = Math.max(0, sec);
  queue.value = [s];
  start(0, false, true);
}
/* The player at its full size: its own screen, or the page of the room it plays for. */
export const show = () => (led.value ? go(led.value.href) : (open.value = true));
export const rest = () => via.value && W.pause(via.value);
/* Nothing is on any more, and its video goes. */
export const clear = () => {
  rest();
  batch(() => {
    via.value = '';
    waiting.value = playing.value = false;
  });
};
/* The song before is over, and somebody speaks before the next one. */
export const quiet = () => {
  rest();
  batch(() => {
    via.value = '';
    waiting.value = false;
    playing.value = true;
  });
};
export const resume = sec => {
  W.seek(via.value, sec);
  W.play(via.value);
};
/* Where the song is, asked of the player at this very moment. */
export const second = () => W.second(via.value);
export const jumpTo = sec => W.seek(via.value, sec);

/* How the queue is heard at this moment. While songs are judged one after another the previews do it: a minute a song, and nothing in
   front of the card. */
const mode = () => (led.value ? 'auto' : hold.value ? 'preview' : chosen() || 'preview');
/* The next song that is heard that way, or -1. */
const after = i => queue.value.findIndex((s, k) => k > i && plays(s, mode()) !== null);
const SAID = { youtube: 'YouTube', spotify: 'Spotify', apple: 'Apple Music' };
/* No service has sound for it. Playing on, the next song follows; a song chosen by hand, or being judged, stays and says so. */
function mute(s, i, soft, pick) {
  silent.value = new Set(silent.value).add(s.id);
  waiting.value = false;
  const L = queue.value,
    rest = L.findIndex((x, k) => k > i && !silent.value.has(x.id) && plays(x, mode()) !== null);
  if (!hold.value && !pick && rest > 0 && rest - i < 12) return start(rest, soft);
  stopSound();
  playing.value = false;
  if (!hold.value) toast(`No sound found for “${s.title}”`);
}
/* Song `i` is to begin. Songs that were added wait right behind the one that is on: those before `i` have been passed over, and when it
   stands somewhere else in the list (chosen by hand, or one back) they move along. Answers where it stands then. */
let guest = false; // the song that is on was one of them
function behind(i, pick) {
  const n = added.value,
    a = at.value;
  if (i === a) return i;
  if (i > a && i <= a + n) {
    added.value = a + n - i;
    guest = true;
    return i;
  }
  const back = i < a && guest && !pick ? 1 : 0, // one back from an added song: it waits again
    m = i > a && !pick ? 0 : n + back; // played on past all of them: none can be heard this way, and they are let go
  guest = false;
  if (m) {
    const L = queue.value.slice(),
      W = L.splice(a + 1 - back, m);
    if (i > a) i -= m;
    L.splice(i + 1, 0, ...W);
    queue.value = L;
  }
  added.value = m;
  return i;
}
async function start(i, soft = false, pick = false, so = '') {
  if (!queue.value[i]) return;
  i = behind(i, pick);
  const L = queue.value,
    s = L[i];
  picked = pick;
  only = so;
  again = 0;
  const my = ++token;
  H.hush();
  batch(() => {
    at.value = i;
    progress.value = 0;
    waiting.value = true;
    playing.value = true;
  });
  const w = so || mode(),
    words = spoke !== s.id && !led.value && !hold.value && !so && plays(s, w) !== null && context.value?.words?.(s);
  if (words?.length) {
    if (via.value) W.pause(via.value);
    for (const a of A) a.pause();
    batch(() => {
      via.value = '';
      waiting.value = false;
    });
    meta(s);
    await H.say(words);
    if (my !== token) return;
    waiting.value = true;
  }
  spoke = s.id;
  let kind = plays(s, w),
    id = '';
  while (kind && !(id = await numberAt(kind, s))) {
    refuse(kind, s);
    kind = plays(s, w);
  }
  if (my !== token) return;
  if (kind) return whole(kind, id, s);
  if (led.value) {
    playing.value = waiting.value = false;
    return led.value.none(s); // half a minute of it would leave this device out of step with the others
  }
  if (kind === null) return skip(s, i, w);
  if (via.value) {
    W.pause(via.value);
    batch(() => {
      via.value = '';
      length.value = 30;
    });
  }
  const part = async k => (has(k, s) ? await numberAt(k, s) : '');
  await fill(s);
  const old = !s.prev && !s.dz && (await part('archive')); // no preview of it is known, and a piece of the record is at hand
  const url = old ? '' : await source(s);
  if (my !== token) return;
  if (!url) {
    const v = old || (await part('youtube'));
    if (my !== token) return;
    return v ? whole(old ? 'archive' : 'youtube', v, s, true) : mute(s, i, soft, pick);
  }
  if (s.art) queue.value = [...queue.value];
  const was = A[cur],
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
  if (soft && !was.paused)
    ramp(was, 0, 1000, () => {
      was.pause();
      fading = 0;
    });
  else {
    was.pause();
    fading = 0;
  }
  meta(s);
  ready();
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
/* What the host says before the next song is fetched while this one plays. */
const ready = () => {
  const n = !led.value && queue.value[after(at.value)];
  for (const w of (n && context.value?.words?.(n)) || []) w.sound?.().catch(() => {});
};
function stopSound() {
  token++;
  H.hush();
  for (const a of A) a.pause();
}

/* ---- whole songs ---- */
const refuse = (kind, s) => {
  (s.no ||= new Set()).add(kind);
  refusals.value++;
};
/* The service that was chosen turned out not to have the song: the next one that it has, or the end. */
function skip(s, i, w) {
  const k = after(i);
  if (k >= 0) return start(k);
  stopSound();
  batch(() => {
    playing.value = waiting.value = false;
  });
  toast(`Not on ${SAID[w]}: “${s.title}”`);
}
/* The song's number with a service that plays it whole, or '' when it has none after all. */
async function numberAt(kind, s) {
  if (kind === 'archive') return (s.ia ||= (await songInfo(s.id).catch(() => null))?.ia || '');
  if (kind === 'youtube') {
    if (s.thin) await fill(s);
    if (s.yt && !gone.has(s.yt)) return s.yt;
    const r = await songInfo(s.id).catch(() => null); // the next best video of the same song
    return (s.yt = [r?.t?.[9], ...(r?.y2 || [])].find(v => v && !gone.has(v)) || '');
  }
  if (s.sp === undefined || !s.ap) {
    const r = await songInfo(s.id).catch(() => null);
    s.sp = r?.sp || '';
    s.ap = s.ap || r?.ap || 0;
  }
  if (kind === 'spotify') return s.sp;
  if (Apple.linked.value) return s.ap ? String(s.ap) : '';
  return (s.store ??= await inStore(
    s,
    async () => (s.aids?.[0] ? (await artistInfo(s.aids[0]).catch(() => null))?.ap : 0),
    shopOf(),
  ));
}
let asked = false; // to sign in at Spotify: once a visit
const PIECE = [40, 30]; // where a video or an old record is played in place of a preview: from here, and for so long
export const piece = signal(false); // it is such a piece that plays
let sounding = ''; // the number of the song at the service that plays it
let inside = false; // and it has begun: the player still names the old place for a moment after it was stopped or sent back
function whole(kind, id, s, part = false) {
  piece.value = part;
  inside = false;
  if (via.value && via.value !== kind) W.pause(via.value);
  sounding = id;
  for (const a of A) a.pause();
  batch(() => {
    via.value = kind;
    length.value = part ? PIECE[1] : 0;
    if (deaf.value) playing.value = waiting.value = false;
  });
  meta(s);
  W.load(kind, id, part ? PIECE[0] : from);
  from = 0;
  ready();
  ahead();
}
/* So that the next song follows at once, with the phone locked too: its number is looked up while this one plays, and Apple's player, which can
   go on by itself, is handed it, unless somebody speaks before it. */
const upNext = () => (hold.value ? null : queue.value[after(at.value)] || null);
async function ahead() {
  const n = upNext(),
    then = n && plays(n, mode());
  if (then === 'archive') numberAt('archive', n);
  if (via.value !== 'apple' || deaf.value) return;
  const id = then === 'apple' && !context.value?.words?.(n)?.length ? await numberAt('apple', n) : '';
  if (n !== upNext()) return;
  await W.follow('apple', id);
  keys();
}
effect(() => {
  [queue.value, way.value, hold.value, context.value]; // when one of these changes, something else may come next
  untracked(() => via.value === 'apple' && ahead());
});
/* The listener let the site into their Apple Music, or out of it: another player from now on, for the song that is on too. */
let was = Apple.linked.value;
Apple.linked.subscribe(yes => {
  if (yes === was) return;
  was = yes;
  const on = via.peek() === 'apple' && playing.peek();
  if (via.peek() === 'apple') stop();
  W.forget('apple');
  if (on) start(at.peek(), false, true);
});
W.listen((kind, what, t, n) => {
  if (kind !== via.value) return;
  if (what === 'time' && piece.value) {
    t -= PIECE[0];
    n = PIECE[1];
    if (t < 0 || (t >= n && !inside)) return;
    inside = t < n;
    if (!inside) {
      W.pause(kind);
      what = 'ended';
    }
  }
  if (what === 'time') {
    if (n) led.value?.length(n);
    if (n)
      batch(() => {
        length.value = n;
        progress.value = Math.min(1, t / n);
      });
    if (kind === 'spotify' && t > 1) {
      if (n > 40) member.value = true;
      else if (n > 0 && !asked) {
        asked = true;
        toast('Spotify plays only thirty seconds until you sign in there', [
          'Sign in',
          () => window.open('https://open.spotify.com/', '_blank', 'noopener'),
        ]);
      }
    }
    return tick(t);
  }
  if (what === 'blocked') {
    batch(() => {
      playing.value = waiting.value = false;
    });
    return !plain(kind) && toast('Tap the video to start it');
  }
  if (what === 'ended') {
    if (led.value) {
      playing.value = waiting.value = false;
      return led.value.over(now.value);
    }
    if (hold.value && again++ < 1) return whole(kind, sounding, now.value, true);
    if (!hold.value && after(at.value) >= 0) return next(true);
    return batch(() => {
      playing.value = waiting.value = false;
      progress.value = 0;
    });
  }
  if (what === 'failed' || (what === 'stuck' && (!picked || plain(kind)))) {
    const s = now.value;
    if (kind === 'youtube' && what === 'failed') {
      gone.add(s.yt);
      put('gone', [...gone].slice(-400));
      track('refused', { s: s.id, v: s.yt });
    } else refuse(kind, s);
    return start(at.value, false, picked, only);
  }
  batch(() => {
    playing.value = what === 'playing' || what === 'waiting';
    waiting.value = what === 'waiting';
  });
  if (kind === 'apple' && what === 'playing') {
    meta(now.value); // MusicKit writes its own words on the lock screen, and takes its buttons
    keys();
  }
  if (what === 'paused') led.value?.paused();
});
/* How songs are heard from now on, beginning with the one that is on, or the next one that can be heard that way. */
export function setWay(w) {
  if (chosen() === w) return;
  way.value = w;
  track('way', { k: w });
  const s = now.value;
  if (!s || hold.value) return;
  if (plays(s, w) !== null) {
    if (playing.value || waiting.value || via.value) start(at.value, false, true);
    return;
  }
  const k = after(at.value);
  if (k >= 0) return start(k, false, true);
  stop();
  toast(`None of the songs that follow is on ${SAID[w]}`);
}
/* Quiet, with the song still there to go on with. */
export function stop() {
  if (via.value) W.pause(via.value);
  stopSound();
  batch(() => {
    via.value = '';
    playing.value = waiting.value = false;
    progress.value = 0;
    length.value = 30;
  });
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
const keys = () => {
  if (!('mediaSession' in navigator)) return;
  for (const [k, f] of [
    ['play', () => toggle()],
    ['pause', () => toggle()],
    ['nexttrack', () => next()],
    ['previoustrack', () => prev()],
  ])
    try {
      navigator.mediaSession.setActionHandler(k, f);
    } catch (e) {}
};
keys();

/* A list from song `i` on, chosen by hand, or `all` of it from the first song that can be heard. A context that is `quick` belongs to the
   globe, where the first sounds are to come at once. */
export function play(list, i = 0, ctx = null, all = false) {
  unlock();
  if (!list?.length) return;
  led.value?.leave(); // whoever plays something else has left the room's music
  if (way.value === null && !ctx?.quick) way.value = 'auto';
  if (all)
    i = Math.max(
      i,
      list.findIndex((s, k) => k >= i && plays(s, mode()) !== null),
    );
  else if (plays(list[i], mode()) === null) return absent(list, i, ctx);
  const same = now.value?.id === list[i].id && root.length === list.length && list.every((s, k) => root[k] === s.id);
  if (same && !context.value?.words === !ctx?.words) {
    toggle();
    return;
  }
  begin(list, i, ctx);
  start(i, false, !all);
  track('play', { c: ctx?.kind, p: ctx?.iso, y: ctx?.year, g: ctx?.genre, n: list.length });
}
/* Another list takes the place of the one that played. What was added by hand still comes next. */
let root = []; // the list as it was handed over
/* What follows when the list has ended, put behind everything else (station.js): these are known apart, so that they can go again. */
export const grown = signal(new Set());
export function grow(songs) {
  const L = queue.value,
    N = songs.filter(s => !L.some(x => x.id === s.id));
  batch(() => {
    grown.value = new Set([...grown.value, ...N.map(s => s.id)]);
    queue.value = [...L, ...N];
  });
}
export const prune = () => (queue.value = queue.value.filter((s, k) => k <= at.value || !grown.value.has(s.id)));
function begin(list, i, ctx) {
  const W = queue.value.slice(at.value + 1, at.value + 1 + added.value);
  root = list.map(s => s.id);
  guest = false;
  spoke = '';
  batch(() => {
    grown.value = new Set();
    queue.value = [...list.slice(0, i + 1), ...W, ...list.slice(i + 1)];
    at.value = i;
    context.value = ctx;
  });
}
/* A list that begins with one song. When that song is on already it stays on, and only what comes after it changes. */
export function lead(s, ctx) {
  if (now.value?.id !== s.id || led.value) return play([s], 0, ctx, true);
  begin([s], 0, ctx);
  if (!playing.value) toggle();
}
/* A song that the chosen service does not have, tapped all the same: what is playing goes on, and the preview is one tap away. */
function absent(list, i, ctx) {
  toast(`Not on ${SAID[mode()]}`, [
    'Hear the preview',
    () => {
      if (list !== queue.value) begin(list, i, ctx);
      start(i, false, true, 'preview');
    },
  ]);
}
export function playShuffled(list, ctx, then = []) {
  const L = list.slice();
  for (let i = L.length - 1; i > 0; i--) {
    const j = (Math.random() * (i + 1)) | 0;
    [L[i], L[j]] = [L[j], L[i]];
  }
  play([...L, ...then], 0, ctx, true);
}
export function toggle() {
  unlock();
  const s = now.value;
  if (!s) return;
  if (led.value) return led.value.toggle();
  if (H.talk.value) {
    H.hold(playing.value);
    playing.value = !playing.value;
    return;
  }
  if (deaf.value) {
    open.value = true; // only the button in Apple's own player can start or stop it
    return;
  }
  if (via.value) {
    if (piece.value && !playing.value && !progress.value) return start(at.value, false, true, only); // it was over
    playing.value ? W.pause(via.value) : W.play(via.value);
    playing.value = !playing.value;
    waiting.value = false;
    return;
  }
  const a = A[cur];
  if (playing.value) {
    a.pause();
    playing.value = false;
  } else if (a.src && !a.src.startsWith('data:') && a.currentTime > 0) {
    playing.value = true;
    a.play().catch(() => start(at.value));
  } else start(at.value, false, true, only);
}
export function next(soft = false) {
  if (led.value) return led.value.next?.();
  if (H.talk.value) return H.hush(); // past the words, to the song itself
  const k = after(at.value);
  if (k >= 0) start(k, soft);
  else if (!soft && after(-1) >= 0) start(after(-1));
}
export function prev() {
  if (led.value) return;
  const k = queue.value.findLastIndex((s, k) => k < at.value && plays(s, mode()) !== null);
  if (progress.value * length.value > 4 || k < 0) seek(0);
  else start(k);
}
export function jump(i) {
  unlock();
  if (i === at.value) toggle();
  else if (plays(queue.value[i], mode()) === null) absent(queue.value, i, context.value);
  else start(i, false, true);
}
export function seek(f) {
  if (led.value) return; // the room keeps the time
  if (via.value) {
    W.seek(via.value, f * length.value + (piece.value ? PIECE[0] : 0));
    if (!deaf.value) progress.value = f;
    return;
  }
  const a = A[cur];
  if (a.duration) {
    a.currentTime = f * a.duration;
    progress.value = f;
  }
}
export function pause() {
  if (playing.value) toggle();
}
/* Songs to be heard next, after those that were added before them. */
export function enqueue(...songs) {
  if (led.value) return led.value.ask(songs[0]);
  if (!now.value) return play(songs, 0, null, true);
  const L = queue.value.slice(),
    n = added.value;
  L.splice(at.value + 1 + n, 0, ...songs);
  batch(() => {
    queue.value = L;
    added.value = n + songs.length;
  });
  toast(
    songs.length > 1
      ? `${songs.length} songs added to your queue`
      : n
        ? `Plays after ${n} other${n > 1 ? 's' : ''}`
        : 'Plays next',
    [
      'Show',
      () => {
        listed.value = open.value = true;
      },
    ],
  );
  track('queue', { n: songs.length });
}
/* The queue changed by hand: the k-th of the added songs taken out, or put in another place, and all of them let go. */
export function unqueue(k) {
  const L = queue.value.slice();
  L.splice(at.value + 1 + k, 1);
  batch(() => {
    queue.value = L;
    added.value--;
  });
}
export function requeue(k, to) {
  const L = queue.value.slice(),
    [s] = L.splice(at.value + 1 + k, 1);
  L.splice(at.value + 1 + Math.max(0, Math.min(added.value - 1, to)), 0, s);
  queue.value = L;
}
export function clearQueue() {
  const L = queue.value.slice(),
    W = L.splice(at.value + 1, added.value);
  batch(() => {
    queue.value = L;
    added.value = 0;
  });
  toast('Your queue is empty', ['Undo', () => enqueue(...W)]);
}
export const isNow = s => now.value?.id === s.id;
/* Which song of a list is on, if any. */
export const listOn = list => {
  const n = now.value;
  return n && list?.some(s => s.id === n.id) && queue.value.some(s => s.id === list[0].id);
};
