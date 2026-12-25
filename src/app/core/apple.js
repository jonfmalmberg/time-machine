/* Apple Music for those who pay for it. Apple's own script, MusicKit, plays whole songs as plain sound once the listener has let this site
   in: nothing has to stand in sight, the page steers it like its own previews, and one song follows another. It wants a pass, which is
   signed with the owner's key when the site is built (tools/apple_pass.mjs). A site that was built without one shows nothing of this.
   The calls, states and events are those of the script Apple served on 25 December 2026. */
import { computed } from '@preact/signals';
import { go } from './router.js';
import { saved, toast } from './store.js';
import { track } from './track.js';

export const offered = document.documentElement.dataset.apple === '1';
const welcome = saved('apple', false);
export const linked = computed(() => offered && welcome.value);

/* ---- MusicKit, fetched when it is first wanted ---- */
let hears = {}; // what it does is told to the player that was made last
const EVENTS = ['playbackStateDidChange', 'nowPlayingItemDidChange', 'playbackTimeDidChange', 'mediaPlaybackError'];
const script = () =>
  new Promise((ok, no) => {
    if (window.MusicKit) return ok();
    document.addEventListener('musickitloaded', ok, { once: true });
    const s = document.createElement('script');
    s.src = 'https://js-cdn.music.apple.com/musickit/v3/musickit.js';
    s.onerror = no;
    document.head.append(s);
    setTimeout(no, 15000);
  });
/* What Apple's page wrote behind our address when it gave the listener back. Taken out of the address at once: it opens their library. */
const place = hash => history.replaceState(history.state, '', location.pathname + location.search + hash);
let answer = offered && /^#[a-zA-Z0-9+/]{200,}={0,2}$/.test(location.hash) ? location.hash : '';
if (answer) place('');
let made = null;
export const kit = () =>
  (made ||= (async () => {
    const [pass] = await Promise.all([fetch('/apple.json').then(r => r.json()), script()]);
    const state = history.state;
    if (answer) place(answer); // MusicKit looks for it there, and nowhere else
    await window.MusicKit.configure({
      developerToken: pass.token,
      app: { name: 'World Music Time Machine', build: '2' },
      suppressErrorDialog: true,
    });
    if (answer) history.replaceState(state, '', location.pathname + location.search);
    answer = '';
    const m = window.MusicKit.getInstance();
    for (const n of EVENTS) m.addEventListener(n, e => hears[n]?.(e));
    return m;
  })().catch(e => {
    made = null;
    throw e;
  }));

/* ---- to let the site in, and out again ---- */
const said = (text, k) => {
  toast(text);
  track('apple', { k });
};
/* Without a subscription Apple would play half a minute of each song, which the site does anyway. */
async function settle(m) {
  const paid = await m.hasMusicSubscription().catch(() => true);
  welcome.value = paid && m.isAuthorized;
  if (welcome.value) return said('Apple Music plays here now', 'in');
  if (paid) return said('Apple Music was not connected', 'no');
  said('That account has no Apple Music subscription', 'free');
  await m.unauthorize().catch(() => {});
}
/* Apple asks in a window of its own, which a browser opens only right after a tap: whoever shows the button has called kit() before. In the
   app on a Home Screen a second window knows nothing of the first, so there Apple's page takes the place of ours and gives the listener back. */
const APP = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
export async function link() {
  try {
    const m = await kit(),
      open = window.open;
    if (APP) window.open = to => void (location.href = to);
    const yes = m.authorize();
    window.open = open;
    await yes;
    await settle(m);
  } catch (e) {
    said('Apple Music was not connected', 'no');
  }
}
if (answer)
  kit()
    .then(m => (m.isAuthorized ? settle(m) : said('Apple Music was not connected', 'no')))
    .catch(() => {});
export async function unlink() {
  welcome.value = false;
  try {
    await (await kit()).unauthorize();
  } catch (e) {}
}
/* Apple does not know the listener any more: they let the site in about half a year ago, or the subscription is over. */
function lost() {
  if (!welcome.value) return;
  welcome.value = false;
  toast('Apple Music has to be connected again', ['Settings', () => go('/settings')]);
}

/* ---- the player that core/whole.js steers ---- */
const STATE = { 1: 'waiting', 2: 'playing', 3: 'paused', 8: 'waiting', 9: 'waiting' };
/* `say` tells what it is doing, `quiet` whether it was told to be silent meanwhile. The song that comes next is handed over while this one
   plays, so that it follows with the phone locked too: MusicKit goes on to it by itself, and the page goes along. */
export async function player(id, from, say, quiet) {
  const m = await kit();
  let on = '', // what MusicKit calls the song that plays
    behind = '', // the number of the song that stands behind it
    moved = '', // MusicKit has gone on to this one by itself
    busy = false, // another song is on its way
    over = false; // the end was told
  const end = () => {
    if (!over) say('ended');
    over = true;
  };
  const failed = e => {
    if (/AUTHORIZATION|SUBSCRIPTION|TOKEN_EXPIRED/.test(e?.reason || e?.name || '')) return lost();
    say(/NotAllowed|USER_INTERACTION/.test(e?.name) ? 'blocked' : 'failed');
  };
  hears = {
    playbackStateDidChange({ state }) {
      if (busy) return;
      if (state === 10) return end(); // nothing stood behind it
      if (STATE[state]) say(STATE[state]);
    },
    nowPlayingItemDidChange({ item }) {
      if (busy || !item || String(item.id) === on) return;
      const first = !on;
      on = String(item.id);
      if (first) return;
      moved = behind;
      behind = '';
      if (!moved) m.pause(); // something else is to come by now
      end();
    },
    playbackTimeDidChange() {
      if (!busy) say('time', m.currentPlaybackTime, m.currentPlaybackDuration);
    },
    mediaPlaybackError: e => busy || failed(e),
  };
  /* MusicKit drops an order that comes within a quarter of a second after the same one, so the second waits. */
  const last = {};
  const order = async what => {
    const wait = (last[what] || 0) + 300 - Date.now();
    if (wait > 0) await new Promise(ok => setTimeout(ok, wait));
    last[what] = Date.now();
    return m[what]();
  };
  /* One after the other, and only the last one counts. */
  let line = Promise.resolve(),
    turn = 0;
  const inLine = f => (line = line.then(f, f));
  const fetchSong = async (v, t) => {
    const song = { ...(t ? { startTime: t } : {}) };
    try {
      await m.setQueue({ song: v, ...song });
    } catch (e) {
      /* a store in another country may keep the same recording under another number */
      const r = await m.api.music('/v1/catalog/{{storefrontId}}/songs', { 'filter[equivalents]': v }),
        same = r?.data?.data?.[0]?.id;
      if (!same) throw e;
      await m.setQueue({ song: same, ...song });
    }
  };
  const load = (v, t = 0) => {
    const my = ++turn;
    over = false;
    if (moved === v && String(m.nowPlayingItem?.id) === on) {
      moved = '';
      return say(m.isPlaying ? 'playing' : 'waiting');
    }
    busy = true; // what the song before still does is of no interest any more
    return inLine(async () => {
      if (my !== turn) return;
      moved = behind = on = '';
      try {
        await fetchSong(v, t);
        if (my !== turn) return;
        busy = false;
        if (!quiet()) await order('play');
      } catch (e) {
        if (my !== turn) return;
        busy = false;
        failed(e);
      }
    });
  };
  if (!m.isAuthorized) lost();
  else {
    m.playbackMode = 2; // whole songs or nothing
    await load(id, from);
  }
  return {
    load,
    /* '' takes back what was handed over. */
    follow: v =>
      inLine(async () => {
        const my = turn;
        if (busy || v === behind) return;
        behind = '';
        if (!v) return;
        await m.playNext({ song: v }, true);
        if (my === turn) behind = v;
      }).catch(() => {}),
    play: () => order('play').catch(failed),
    pause() {
      moved = '';
      return order('pause');
    },
    seek: t => m.seekToTime(t),
    second: () => m.currentPlaybackTime,
  };
}
/* Fetched ahead for those who use it: the first song may only sound right after a tap. */
if (linked.value) setTimeout(() => kit().catch(() => {}), 1500);
