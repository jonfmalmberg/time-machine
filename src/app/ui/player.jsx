/* The small player in the dock, and the now-playing screen. */
import { useEffect, useRef, useState } from 'preact/hooks';
import { useSignal } from '@preact/signals';
import * as P from '../core/player.js';
import { Icon } from './icons.jsx';
import { Art, SongRow, Spin, elsewhere, SERVICE, SongMenu, openMenu, ink } from './kit.jsx';
import { artUrl, flag } from '../../shared/model.js';
import { place, genre, songInfo } from '../core/data.js';
import { love, loved, service } from '../core/store.js';

export function Mini() {
  const s = P.now.value;
  if (!s) return null;
  const on = P.playing.value;
  return (
    <div
      class="mini glass"
      onClick={() => {
        P.open.value = true;
      }}
      role="group"
      aria-label="Player"
      style={{ '--p': P.progress.value }}
    >
      <Art s={s} size={44} />
      <div class="tx">
        <b class="trunc">{s.title}</b>
        <span class="trunc">{s.artist}</span>
      </div>
      <button
        class="ib"
        aria-label={on ? 'Pause' : 'Play'}
        onClick={e => {
          e.stopPropagation();
          P.toggle();
        }}
      >
        {P.waiting.value ? <Spin /> : <Icon n={on ? 'pause' : 'play'} />}
      </button>
      <button
        class="ib"
        style="width:38px"
        aria-label="Next"
        onClick={e => {
          e.stopPropagation();
          P.next();
        }}
      >
        <Icon n="next" />
      </button>
      <span class="bar">
        <i />
      </span>
    </div>
  );
}

/* The wash behind the player takes its colours from the artwork itself. */
const washes = new Map();
export function palette(s) {
  if (!s?.art) return Promise.resolve(null);
  if (washes.has(s.art)) return washes.get(s.art);
  const p = new Promise(ok => {
    const i = new Image();
    i.crossOrigin = 'anonymous';
    i.onerror = () => ok(null);
    i.onload = () => {
      try {
        const c = document.createElement('canvas');
        c.width = c.height = 24;
        const g = c.getContext('2d');
        g.drawImage(i, 0, 0, 24, 24);
        const d = g.getImageData(0, 0, 24, 24).data,
          B = new Map();
        for (let k = 0; k < d.length; k += 4) {
          const q = ((d[k] >> 5) << 10) | ((d[k + 1] >> 5) << 5) | (d[k + 2] >> 5),
            o = B.get(q) || [0, 0, 0, 0];
          o[0]++;
          o[1] += d[k];
          o[2] += d[k + 1];
          o[3] += d[k + 2];
          B.set(q, o);
        }
        const L = [...B.values()].map(o => {
            const r = o[1] / o[0],
              gg = o[2] / o[0],
              b = o[3] / o[0],
              mx = Math.max(r, gg, b),
              mn = Math.min(r, gg, b);
            return { r, g: gg, b, n: o[0], sat: mx ? (mx - mn) / mx : 0, l: (mx + mn) / 510 };
          }),
          sc = x => x.n * (0.35 + x.sat * 1.6) * (x.l > 0.12 && x.l < 0.9 ? 1 : 0.35);
        L.sort((a, b) => sc(b) - sc(a));
        const a = L[0];
        let b = L.find(x => Math.hypot(x.r - a.r, x.g - a.g, x.b - a.b) > 90) || a;
        const dim = (x, m) => {
          const k = Math.min(1, m / Math.max(x.r, x.g, x.b, 1));
          return `rgb(${(x.r * k) | 0},${(x.g * k) | 0},${(x.b * k) | 0})`;
        };
        ok([dim(a, 190), dim(b, 150)]);
      } catch (e) {
        ok(null);
      }
    };
    i.src = artUrl(s.art, 100);
  });
  washes.set(s.art, p);
  return p;
}

let ytApi = null;
const yt = () =>
  (ytApi ||= new Promise(ok => {
    if (window.YT?.Player) return ok(window.YT);
    window.onYouTubeIframeAPIReady = () => ok(window.YT);
    const s = document.createElement('script');
    s.src = 'https://www.youtube.com/iframe_api';
    document.head.append(s);
  }));
/* YouTube plays the whole song on any device, and tells the page when it ends, so the queue goes on. */
function YouTube({ s }) {
  const box = useRef(),
    pl = useRef(null),
    [bad, set] = useState(false);
  useEffect(() => {
    let live = true;
    set(false);
    if (!s.yt) {
      set(true);
      return;
    }
    yt().then(YT => {
      if (!live || !box.current) return;
      if (pl.current?.loadVideoById) {
        pl.current.loadVideoById(s.yt);
        return;
      }
      const el = document.createElement('div');
      box.current.replaceChildren(el);
      pl.current = new YT.Player(el, {
        width: '100%',
        height: '236',
        videoId: s.yt,
        host: 'https://www.youtube-nocookie.com',
        playerVars: { autoplay: 1, playsinline: 1, rel: 0 },
        events: {
          onStateChange: e => {
            if (e.data === 0) P.next(true);
            P.playing.value = e.data === 1 || e.data === 3;
          },
          onError: () => set(true),
        },
      });
    });
    return () => {
      live = false;
    };
  }, [s.id]);
  useEffect(
    () => () => {
      try {
        pl.current?.destroy();
      } catch (e) {}
    },
    [],
  );
  return (
    <div style="width:100%">
      <div ref={box} hidden={bad} style="border-radius:16px;overflow:hidden;background:#000;min-height:200px" />
      {bad && (
        <div class="empty" style="color:#fff">
          <Icon n="film" class="pic" style="color:rgba(255,255,255,.6)" />
          <div class="h3">No video linked to this song yet</div>
          <a
            class="btn small"
            style="background:rgba(255,255,255,.16);color:#fff"
            target="_blank"
            rel="noopener"
            href={elsewhere(s).youtube}
          >
            Search YouTube
          </a>
        </div>
      )}
    </div>
  );
}
function Embed({ kind, s }) {
  const [ap, set] = useState(s.ap || ''),
    [sp, setSp] = useState('');
  useEffect(() => {
    let live = true;
    songInfo(s.id).then(r => {
      if (!live) return;
      if (r?.ap) set(r.ap);
      if (r?.sp) setSp(r.sp);
      else setSp('-');
      if (!r?.ap && !s.ap) P.source(s).then(() => live && set(s.ap || '-'));
    });
    return () => {
      live = false;
    };
  }, [s.id]);
  const none = (
    <div class="empty" style="color:#fff">
      <div class="h3">{SERVICE[kind]} has no link for this song here</div>
      <a
        class="btn small"
        style="background:rgba(255,255,255,.16);color:#fff"
        target="_blank"
        rel="noopener"
        href={elsewhere(s)[kind]}
      >
        Search {SERVICE[kind]}
      </a>
    </div>
  );
  if (kind === 'apple')
    return !ap ? (
      <Spin />
    ) : ap === '-' ? (
      none
    ) : (
      <iframe
        title="Apple Music"
        height="175"
        style="background:transparent"
        allow="autoplay *; encrypted-media *;"
        sandbox="allow-forms allow-popups allow-same-origin allow-scripts allow-storage-access-by-user-activation allow-top-navigation-by-user-activation"
        src={`https://embed.music.apple.com/us/song/${ap}`}
      />
    );
  return !sp ? (
    <Spin />
  ) : sp === '-' ? (
    none
  ) : (
    <iframe
      title="Spotify"
      height="352"
      allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
      src={`https://open.spotify.com/embed/track/${sp}?theme=0`}
    />
  );
}

const mmss = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
export function NowPlaying() {
  const s = P.now.value,
    on = P.open.value,
    [col, set] = useState(null),
    list = useSignal(false),
    box = useRef(),
    dg = useRef(null);
  useEffect(() => {
    let live = true;
    if (s) palette(s).then(c => live && set(c || ink(s.id).map((x, i) => (i ? '#2a1c14' : x))));
    return () => {
      live = false;
    };
  }, [s?.id, s?.art]);
  useEffect(() => {
    const k = e => {
      if (e.target.closest?.('input,textarea,[role=slider]')) return;
      if (e.key === 'Escape' && P.open.value) P.open.value = false;
      if (e.key === ' ' && P.now.value && !e.target.closest?.('button,a,[role=button]')) {
        e.preventDefault();
        P.toggle();
      }
    };
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
  }, []);
  if (!s) return null;
  const c = P.context.value,
    f = P.full.value,
    L = s.id in loved.value;
  const drag = {
    onPointerDown: e => {
      if (e.target.closest('button,a,iframe,.scrub,.queue,.full')) return;
      dg.current = { y: e.clientY, d: 0 };
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    onPointerMove: e => {
      if (!dg.current || innerWidth >= 900) return;
      const d = (dg.current.d = Math.max(0, e.clientY - dg.current.y));
      box.current.style.transition = 'none';
      box.current.style.transform = `translateY(${d}px)`;
    },
    onPointerUp: () => {
      if (!dg.current) return;
      const d = dg.current.d;
      dg.current = null;
      box.current.style.transition = '';
      box.current.style.transform = '';
      if (d > 110) P.open.value = false;
    },
  };
  const scrub = e => {
    const r = e.currentTarget.getBoundingClientRect();
    P.seek(Math.max(0, Math.min(0.98, (e.clientX - r.left) / r.width)));
  };
  return (
    <div
      class={'np' + (on ? ' in' : '')}
      ref={box}
      role="dialog"
      aria-label="Now playing"
      aria-hidden={!on}
      inert={!on}
      {...drag}
    >
      <div
        class="wash"
        style={
          col
            ? {
                background: `radial-gradient(120% 80% at 20% 12%,${col[0]},transparent 70%),radial-gradient(110% 90% at 90% 90%,${col[1]},transparent 70%),${col[1]}`,
              }
            : null
        }
      />
      <div class="body">
        <button
          class="grab"
          aria-label="Close player"
          onClick={() => {
            P.open.value = false;
          }}
        />
        {list.value ? (
          <div class="queue">
            <div class="h3" style="padding:8px 0 6px">
              {c?.title || 'Up next'}
            </div>
            {P.queue.value.map((q, i) => (
              <SongRow key={q.id + i} s={q} i={i} rank={i + 1} onClick={() => P.jump(i)} />
            ))}
          </div>
        ) : (
          <div class="stage">
            {f === 'youtube' ? (
              <YouTube s={s} />
            ) : f ? (
              <Embed key={f + s.id} kind={f} s={s} />
            ) : (
              <Art key={s.id} s={s} px={640} eager class={P.playing.value ? '' : 'rest'} />
            )}
          </div>
        )}
        <div class="ttl">
          <div class="grow">
            <b>{s.title}</b>
            <div class="ar trunc">
              {s.aids?.[0] ? (
                <a
                  href={'/artist/' + s.aids[0]}
                  onClick={() => {
                    P.open.value = false;
                  }}
                >
                  {s.artist}
                </a>
              ) : (
                s.artist
              )}
            </div>
          </div>
          <button
            class="ib"
            style="background:rgba(255,255,255,.14)"
            aria-label={L ? 'Loved' : 'Love'}
            aria-pressed={L}
            onClick={() => love(s)}
          >
            <Icon n={L ? 'heart_fill' : 'heart'} />
          </button>
          <SongMenu s={s} class="ib" />
        </div>
        <a
          class="from"
          href={'/song/' + s.id}
          onClick={() => {
            P.open.value = false;
          }}
        >
          {[
            s.cc && (
              <span key="p">
                {flag(s.cc)} {place(s.cc)}
              </span>
            ),
            s.year && (
              <span key="y" class="num">
                {s.year}
              </span>
            ),
            s.genres?.[0] && genre(s.genres[0]) && <span key="g">{genre(s.genres[0]).name}</span>,
          ]
            .filter(Boolean)
            .reduce((a, x, i) => (i ? [...a, <span key={'d' + i}>·</span>, x] : [x]), [])}
        </a>
        {!f && (
          <>
            <div
              class="scrub"
              onPointerDown={e => {
                e.stopPropagation();
                e.currentTarget.setPointerCapture(e.pointerId);
                scrub(e);
              }}
              onPointerMove={e => {
                if (e.buttons) scrub(e);
              }}
            >
              <span class="tr" style={{ '--p': P.progress.value }}>
                <i />
              </span>
            </div>
            <div class="tm">
              <span>{mmss(P.progress.value * P.length.value)}</span>
              <span>Preview</span>
              <span>{mmss(P.length.value)}</span>
            </div>
          </>
        )}
        <div class="ctl">
          <button aria-label="Previous" onClick={P.prev}>
            <Icon n="prev" />
          </button>
          {!f && (
            <button class="pp" aria-label={P.playing.value ? 'Pause' : 'Play'} onClick={P.toggle}>
              {P.waiting.value ? (
                <span class="spin" style="width:30px;height:30px;border-top-color:#fff" />
              ) : (
                <Icon n={P.playing.value ? 'pause' : 'play'} />
              )}
            </button>
          )}
          <button aria-label="Next" onClick={() => P.next()}>
            <Icon n="next" />
          </button>
        </div>
        <div class="alt">
          <button
            class={'ib' + (list.value ? ' on' : '')}
            aria-label="Queue"
            aria-pressed={list.value}
            onClick={() => {
              list.value = !list.value;
            }}
          >
            <Icon n="list" />
          </button>
          <button
            class="chip"
            style="background:rgba(255,255,255,.16);color:#fff;height:40px;border-radius:20px"
            onClick={e =>
              openMenu(e.currentTarget, [
                f && { icon: 'note', label: 'Back to previews', on: () => P.setFull(f) },
                {
                  icon: 'film',
                  label: 'Play whole songs with YouTube',
                  sel: f === 'youtube',
                  on: () => P.setFull('youtube'),
                },
                {
                  icon: 'logo_apple',
                  label: 'Play it with Apple Music',
                  sel: f === 'apple',
                  on: () => P.setFull('apple'),
                },
                { icon: 'radio', label: 'Play it with Spotify', sel: f === 'spotify', on: () => P.setFull('spotify') },
                null,
                ...Object.entries(elsewhere(s))
                  .filter(([k]) => k === service.value)
                  .map(([k, u]) => ({ icon: 'ext', label: 'Open in ' + SERVICE[k], href: u, out: true })),
              ])
            }
          >
            {f ? SERVICE[f] : 'Whole song'}
            <Icon n="down" />
          </button>
          <a
            class="ib"
            aria-label="About this song"
            href={'/song/' + s.id}
            onClick={() => {
              P.open.value = false;
            }}
          >
            <Icon n="info" />
          </a>
        </div>
        {!f && (
          <div class="src">
            {s.from === 'deezer' || (!s.prev && s.dz && s.from !== 'apple') ? (
              <>
                Preview from{' '}
                <a target="_blank" rel="noopener" href={elsewhere(s).deezer}>
                  Deezer
                </a>
              </>
            ) : (
              <>
                Preview provided courtesy of iTunes.{' '}
                <a target="_blank" rel="noopener" href={elsewhere(s).apple}>
                  Listen on Apple Music
                </a>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
