/* Whole songs, in the services' own players, which is the only way they allow. One player of each service is made when it is first wanted
   and kept for the whole visit, so music goes on while the page around it changes. They are steered through the same few calls, and each
   says what it is doing, so every button on the site shows the truth. Apple's cannot be steered and says nothing: its player obeys only
   the finger on it. The elements they live in are laid out by ui/whole.jsx. */

let say = () => {};
/* f(service, what, seconds, length): what is 'playing', 'waiting', 'paused', 'time', 'ended', 'failed' or 'stuck' */
export const listen = f => {
  say = f;
};
const rooms = {}, // service -> the element its player lives in
  players = {}, // service -> promise of the player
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
const make = {
  async youtube(id) {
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
        playerVars: { autoplay: 1, playsinline: 1, rel: 0 },
        events: {
          onReady: () =>
            ok({
              load: v => p.loadVideoById(v),
              play: () => p.playVideo(),
              pause: () => p.pauseVideo(),
              seek: t => p.seekTo(t, true),
            }),
          onStateChange: e => {
            const what = { 0: 'ended', 1: 'playing', 2: 'paused', 3: 'waiting' }[e.data];
            if (what) told(what);
          },
          onError: () => say('youtube', 'failed'),
          onAutoplayBlocked: () => say('youtube', 'paused'),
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
            /* at the end it stands still, on the last moment or back on the first */
            const over = d.isPaused && on && n > 0 && (t > n - 0.7 || (t < 0.3 && last > n - 2.5));
            on = !d.isPaused && !d.isBuffering;
            last = t;
            say('spotify', 'time', t, n);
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
  async apple(id) {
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

/* A song that has not begun after this long is waiting for a finger, or cannot be played here. */
let watch = 0;
const expect = kind => {
  clearTimeout(watch);
  if (kind !== 'apple') watch = setTimeout(() => say(kind, 'stuck'), 12000);
};
export const begun = () => clearTimeout(watch);

export async function load(kind, id) {
  want[kind] = id;
  hush[kind] = false;
  expect(kind);
  try {
    if (!players[kind]) {
      const p = await (players[kind] = make[kind](id));
      if (want[kind] !== id) p.load(want[kind]); // another song was chosen while the player was being made
      if (hush[kind]) p.pause();
    } else (await players[kind]).load(id);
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
export const seek = (kind, t) => tell(kind, 'seek', t);
