/* Stands in for YouTube's player in the browser tests: same calls, same events, a coloured box for a picture. `window.yt` tells the test
   what was asked of it; a video named "dead…" answers as one whose owner does not let it be shown elsewhere. */
window.yt = { made: 0, calls: [], length: 6 };
window.YT = {
  Player: class {
    constructor(el, o) {
      window.yt.made++;
      window.yt.now = this;
      this.on = o.events;
      this.from = o.playerVars?.start || 0;
      const f = document.createElement('iframe');
      f.style.background = 'linear-gradient(#000 0 22%, #264653 22%, #e76f51 78%, #000 78%)';
      f.title = 'YouTube';
      el.replaceWith(f);
      this.t = 0;
      setTimeout(() => {
        o.events.onReady({ target: this });
        this.begin(o.videoId, this.from);
      }, 60);
    }
    say(n) {
      this.state = n;
      this.on.onStateChange({ data: n });
    }
    begin(id, from = 0) {
      window.yt.calls.push(id);
      clearInterval(this.clock);
      this.id = id;
      this.t = from;
      this.say(-1);
      if (id.startsWith('dead')) return setTimeout(() => this.on.onError({ data: 150 }), 60);
      setTimeout(() => this.say(3), 30);
      setTimeout(() => this.playVideo(), 120);
    }
    loadVideoById(id, from) {
      this.begin(id, from);
    }
    playVideo() {
      clearInterval(this.clock);
      this.clock = setInterval(() => {
        this.t += 0.1;
        if (this.t >= window.yt.length) {
          clearInterval(this.clock);
          this.say(0);
        }
      }, 100);
      this.say(1);
    }
    pauseVideo() {
      clearInterval(this.clock);
      this.say(2);
    }
    seekTo(t) {
      this.t = t;
    }
    getCurrentTime() {
      return this.t;
    }
    getDuration() {
      return window.yt.length;
    }
  },
};
window.onYouTubeIframeAPIReady?.();
