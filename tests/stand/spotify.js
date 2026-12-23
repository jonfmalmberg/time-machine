/* Stands in for Spotify's player in the browser tests: the same calls and the same events. */
window.sp = { made: 0, calls: [], length: 5000 };
window.onSpotifyIframeApiReady?.({
  createController(el, o, ready) {
    window.sp.made++;
    const on = {},
      f = document.createElement('iframe');
    f.style.background = '#1db954';
    f.title = 'Spotify';
    el.replaceWith(f);
    let t = 0,
      clock = 0;
    const say = isPaused =>
        on.playback_update?.({ data: { isPaused, isBuffering: false, duration: window.sp.length, position: t } }),
      go = () => {
        clearInterval(clock);
        say(false);
        clock = setInterval(() => {
          t += 250;
          if (t >= window.sp.length) {
            clearInterval(clock);
            t = window.sp.length; // as Spotify does (seen 23 December 2026): it stands on the last moment, says so twice, and calls itself playing
            say(false);
          }
          say(false);
        }, 250);
      };
    const c = {
      addListener: (k, f) => (on[k] = f),
      loadUri: u => {
        window.sp.calls.push(u);
        clearInterval(clock);
        t = 0;
      },
      play: go,
      resume: go,
      pause: () => {
        clearInterval(clock);
        say(true);
      },
      seek: s => (t = s * 1000),
    };
    window.sp.now = c;
    ready(c);
    window.sp.calls.push(o.uri);
    setTimeout(() => on.ready?.(), 50);
  },
});
