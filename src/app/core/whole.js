/* Whole songs. The records of the first decades of recording, which belong to nobody any more, come as plain sound from the Internet
   Archive and play with the phone locked too. Everything else plays in the services' own players, which is the only way they allow. One player of each service is made when it is first wanted
   and kept for the whole visit, so music goes on while the page around it changes. They are steered through the same few calls, and each
   says what it is doing, so every button on the site shows the truth. Apple's cannot be steered and says nothing, and obeys only the
   finger on it, unless the listener has let the site into their Apple Music (core/apple.js). The elements they live in are laid out by
   ui/whole.jsx. */
import * as Apple from './apple.js';

let hear = () => {};
/* f(service, what, seconds, length): what is 'playing', 'waiting', 'paused', 'time', 'ended', 'failed', 'stuck', or 'blocked' when the
   browser wants a finger on the player itself before it lets the first sound out */
export const listen = f => {
  hear = f;
};
/* A song that has not begun, or not gone on, after this long is waiting for a finger, or cannot be played here. */
let watch = 0;
const expect = kind => {
  clearTimeout(watch);
  if (kind !== 'apple' || Apple.linked.value) watch = setTimeout(() => hear(kind, 'stuck'), 12000);
};
const say = (kind, what, ...rest) => {
  if (what === 'waiting') expect(kind);
  else if (what !== 'time') clearTimeout(watch);
  hear(kind, what, ...rest);
};
const rooms = {}, // service -> the element its player lives in
  players = {}, // service -> promise of the player
  clocks = {}, // service -> what tells the second it is at, for those that say it at once
  want = {}, // service -> the song asked for last
  hush = {}; // service -> it was told to be quiet while still being made
export const room = (kind, el) => {
  if (el) rooms[kind] = el;
};

/* ---- the services' own scripts ---- */
const scripts = {};
const ask = {
  youtube: (ok, no) => {
    if (window.YT?.Player) return ok(window.YT);
    window.onYouTubeIframeAPIReady = () => ok(window.YT);
    return ['https://www.youtube.com/iframe_api', no];
  },
  spotify: (ok, no) => {
    window.onSpotifyIframeApiReady = ok;
    return ['https://open.spotify.com/embed/iframe-api/v1', no];
  },
};
const script = kind =>
  (scripts[kind] ||= new Promise((ok, no) => {
    const [src] = ask[kind](ok, no) || [];
    if (!src) return;
    const s = document.createElement('script');
    s.src = src;
    s.onerror = no;
    document.head.append(s);
    setTimeout(no, 15000);
  }).catch(e => {
    delete scripts[kind];
    throw e;
  }));
const inside = kind => {
  const d = document.createElement('div');
  rooms[kind].replaceChildren(d);
  return d;
};

/* ---- one maker for each service ---- */
export const voice = new Audio(); // for the Archive's records; the first tap on the page wakes it (core/player.js)
voice.playsInline = true;
const make = {
  async archive(id, from) {
    const a = voice,
      ours = () => !a.src.startsWith('data:');
    for (const [e, what] of [
      ['playing', 'playing'],
      ['waiting', 'waiting'],
      ['ended', 'ended'],
      ['error', 'failed'],
    ])
      a.addEventListener(e, () => ours() && say('archive', what));
    a.addEventListener('pause', () => ours() && !a.ended && say('archive', 'paused'));
    a.addEventListener(
      'timeupdate',
      () => ours() && !a.paused && say('archive', 'time', a.currentTime, a.duration || 0),
    );
    const go = () => a.play().catch(e => e.name === 'NotAllowedError' && say('archive', 'blocked')),
      load = (v, t) => {
        a.src = 'https://archive.org/download/' + v.split('/').map(encodeURIComponent).join('/') + (t ? '#t=' + t : '');
        if (!hush.archive) go();
      };
    clocks.archive = () => a.currentTime;
    load(id, from);
    return { load, play: go, pause: () => a.pause(), seek: t => (a.currentTime = t) };
  },
  async youtube(id, from) {
    const YT = await script('youtube');
    return new Promise(ok => {
      let beat = 0;
      const tick = () => say('youtube', 'time', p.getCurrentTime?.() || 0, p.getDuration?.() || 0),
        told = what => {
          clearInterval(beat);
          if (what === 'playing') beat = setInterval(tick, 400);
          if (what !== 'waiting') tick();
          say('youtube', what);
        };
      const p = new YT.Player(inside('youtube'), {
        width: '100%',
        height: '100%',
        videoId: id,
        host: 'https://www.youtube-nocookie.com',
        playerVars: { autoplay: 1, playsinline: 1, rel: 0, start: from },
        events: {
          onReady: () => {
            clocks.youtube = () => p.getCurrentTime?.();
            ok({
              load: (v, t) => p.loadVideoById(v, t),
              play: () => p.playVideo(),
              pause: () => p.pauseVideo(),
              seek: t => p.seekTo(t, true),
            });
          },
          onStateChange: e => {
            const what = { 0: 'ended', 1: 'playing', 2: 'paused', 3: 'waiting' }[e.data];
            if (what) told(what);
          },
          onError: () => say('youtube', 'failed'),
          onAutoplayBlocked: () => say('youtube', 'blocked'),
        },
      });
    });
  },
  async spotify(id) {
    const api = await script('spotify');
    return new Promise(ok =>
      api.createController(
        inside('spotify'),
        { uri: 'spotify:track:' + id, width: '100%', height: '100%', theme: 'dark' },
        c => {
          let last = 0,
            on = false;
          c.addListener('ready', () => {
            if (!hush.spotify) c.play();
          });
          c.addListener('playback_update', ({ data: d }) => {
            const t = d.position / 1000,
              n = d.duration / 1000;
            /* It does not say that a song is over. It stands on the last moment and calls itself playing, or it stops there or at the
               beginning. */
            const over = on && n > 0 && (t > n - 0.06 || (d.isPaused && (t > n - 0.7 || (t < 0.3 && last > n - 2.5))));
            if (t < n - 0.7) on = on || (!d.isPaused && !d.isBuffering);
            last = t;
            say('spotify', 'time', t, n);
            if (over) on = false;
            if (over || t < n - 0.06)
              say('spotify', over ? 'ended' : d.isPaused ? 'paused' : d.isBuffering ? 'waiting' : 'playing');
          });
          ok({
            load: v => {
              on = false;
              last = 0;
              c.loadUri('spotify:track:' + v);
              c.play();
            },
            play: () => c.resume(),
            pause: () => c.pause(),
            seek: t => c.seek(Math.round(t)),
          });
        },
      ),
    );
  },
  async apple(id, from) {
    if (Apple.linked.value) {
      rooms.apple?.replaceChildren();
      const p = await Apple.player(
        id,
        from,
        (...x) => say('apple', ...x),
        () => hush.apple,
      );
      clocks.apple = p.second;
      return p;
    }
    const f = document.createElement('iframe');
    f.title = 'Apple Music';
    f.allow = 'autoplay *; encrypted-media *;';
    f.setAttribute(
      'sandbox',
      'allow-forms allow-popups allow-same-origin allow-scripts allow-storage-access-by-user-activation allow-top-navigation-by-user-activation',
    );
    const load = v => {
      f.src = 'https://embed.music.apple.com/' + v;
    };
    load(id);
    rooms.apple.replaceChildren(f);
    return { load, play() {}, pause: () => load(want.apple), seek() {} };
  },
};

/* `from`: the second to begin at, for a piece of a video. */
export async function load(kind, id, from = 0) {
  want[kind] = id;
  hush[kind] = false;
  expect(kind);
  try {
    if (!players[kind]) {
      const p = await (players[kind] = make[kind](id, from));
      if (want[kind] !== id) p.load(want[kind]); // another song was chosen while the player was being made
      if (hush[kind]) p.pause();
    } else (await players[kind]).load(id, from);
  } catch (e) {
    delete players[kind];
    if (want[kind] === id) say(kind, 'failed');
  }
}
const tell = (kind, what, x) =>
  players[kind]?.then(
    p => p[what](x),
    () => {},
  );
export function play(kind) {
  hush[kind] = false;
  expect(kind);
  tell(kind, 'play');
}
export function pause(kind) {
  hush[kind] = true;
  clearTimeout(watch);
  tell(kind, 'pause');
}
/* What comes after the song that plays, for a player that can go on to it by itself. */
export const follow = (kind, id) =>
  players[kind]?.then(
    p => p.follow?.(id),
    () => {},
  );
/* Another player of this service from now on. */
export const forget = kind => {
  if (players[kind]) pause(kind);
  delete players[kind];
  want[kind] = '';
};
export const seek = (kind, t) => tell(kind, 'seek', t);
export const second = kind => clocks[kind]?.();
