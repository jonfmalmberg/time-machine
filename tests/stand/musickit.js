/* Stands in for Apple's MusicKit in the browser tests: the calls the site makes and the events it hears, as the script that Apple served on
   25 December 2026 has them. A song is over after `mk.length` seconds; the one that was handed over follows by itself, and at the end of the
   queue comes the state "completed". `mk` tells the test what was asked. A song whose number is in `mk.foreign` is kept under another one in this
   listener's store, `mk.yes` is what they answer when Apple asks, and `mk.member` whether they pay. */
{
  const mk = (window.mk = { calls: [], length: 6, foreign: {}, yes: true, member: true }),
    heard = {},
    tell = (n, e) => (heard[n] || []).forEach(f => f(e)),
    wait = ms => new Promise(ok => setTimeout(ok, ms));
  let L = [],
    i = -1,
    t = 0,
    clock = 0,
    now = 0;
  const say = state => {
      const oldState = now;
      now = state;
      tell('playbackStateDidChange', { oldState, state, item: music.nowPlayingItem });
    },
    run = () => {
      clearInterval(clock);
      say(2);
      clock = setInterval(() => {
        t += 0.1;
        tell('playbackTimeDidChange', { currentPlaybackTime: t });
        if (t < mk.length) return;
        clearInterval(clock);
        say(5);
        if (i + 1 < L.length) begin(i + 1);
        else {
          say(4);
          say(10);
        }
      }, 100);
    },
    begin = async k => {
      i = k;
      t = 0;
      tell('nowPlayingItemDidChange', { item: music.nowPlayingItem });
      say(1);
      await wait(60);
      run();
    };
  /* The same order a second time within a quarter of a second is dropped, as Apple's script drops it. */
  const soon = {},
    once = (k, f) => async () => {
      const early = Date.now() < (soon[k] || 0);
      soon[k] = Date.now() + 250;
      if (!early) return f();
    };
  const let_in = yes => {
    music.isAuthorized = yes;
    yes ? localStorage.setItem('mk', '1') : localStorage.removeItem('mk');
  };
  const music = {
    isAuthorized: localStorage.getItem('mk') === '1',
    playbackMode: 1,
    get nowPlayingItem() {
      return i < 0 || !L[i] ? undefined : { id: L[i] };
    },
    get currentPlaybackTime() {
      return t;
    },
    get currentPlaybackDuration() {
      return i < 0 ? 0 : mk.length;
    },
    get isPlaying() {
      return now === 2;
    },
    addEventListener: (n, f) => (heard[n] ||= []).push(f),
    async authorize() {
      if (window.open('https://authorize.music.apple.com/woa?a=1&referrer=' + location.href, 'apple-music-service-view'))
        await wait(50);
      if (!mk.yes) throw Object.assign(new Error('Unauthorized'), { name: 'AUTHORIZATION_ERROR' });
      let_in(true);
    },
    async unauthorize() {
      let_in(false);
    },
    hasMusicSubscription: async () => mk.member,
    api: { music: async (path, q) => ({ data: { data: [{ id: mk.foreign[q['filter[equivalents]']] }] } }) },
    async setQueue({ song, startTime = 0 }) {
      mk.calls.push('set ' + song);
      await wait(40);
      if (mk.foreign[song]) throw Object.assign(new Error('No playable items'), { name: 'CONTENT_UNAVAILABLE' });
      clearInterval(clock);
      L = [String(song)];
      i = -1;
      mk.from = startTime;
    },
    async playNext({ song }, clear) {
      mk.calls.push('next ' + song);
      await wait(20);
      L.splice(i + 1, clear ? L.length : 0, String(song));
    },
    play: once('play', async () => {
      if (i < 0) {
        await begin(0);
        t = mk.from || 0;
      } else run();
    }),
    pause: once('pause', async () => {
      clearInterval(clock);
      say(3);
    }),
    async seekToTime(x) {
      t = x;
    },
  };
  window.MusicKit = {
    async configure(o) {
      mk.token = o.developerToken;
      const m = /^#([a-zA-Z0-9+/]{200,}={0,2})$/.exec(location.hash);
      if (!m) return music;
      mk.answer = JSON.parse(atob(m[1])).musicUserToken;
      let_in(!!mk.answer);
      history.replaceState(null, document.title, ' ');
      return music;
    },
    getInstance: () => music,
  };
  document.dispatchEvent(new Event('musickitloaded'));
}
