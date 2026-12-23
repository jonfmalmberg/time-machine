/* The small player in the dock, and the now-playing screen. */
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { useSignal } from '@preact/signals';
import * as P from '../core/player.js';
import { Icon } from './icons.jsx';
import { Art, SongRow, Spin, elsewhere, SERVICE, SongMenu, openMenu, ink } from './kit.jsx';
import { place as spot, pull } from './whole.jsx';
import { artUrl, flag } from '../../shared/model.js';
import { place, genre } from '../core/data.js';
import { love, loved, service, shape } from '../core/store.js';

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
      {!P.deaf.value && (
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
      )}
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
      {!P.deaf.value && (
        <span class="bar">
          <i />
        </span>
      )}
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

/* Who plays: thirty seconds of any song, or the whole of it with a service that has it. */
const WAYS = [
  ['', 'note', 'Previews', 'Every song, 30 seconds'],
  ['youtube', 'film', 'YouTube', 'Whole songs, one after another'],
  ['spotify', 'radio', 'Spotify', 'Whole songs if you are signed in there'],
  ['apple', 'logo_apple', 'Apple Music', 'One at a time, 1:30 of each on a phone'],
];
export const wayName = () => WAYS.find(w => w[0] === P.full.value)[2];
export const waysMenu = (e, more = []) =>
  openMenu(e.currentTarget, [
    ...WAYS.map(([k, icon, label, sub]) => ({ icon, label, sub, sel: P.full.value === k, on: () => P.setFull(k) })),
    ...more,
  ]);

const mmss = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
export function NowPlaying() {
  const s = P.now.value,
    on = P.open.value,
    [col, set] = useState(null),
    list = useSignal(false),
    box = useRef(),
    hole = useRef(),
    dg = useRef(null);
  /* Where the service's player has to stand: measured against this screen, which may still be on its way up. */
  const lay = () => {
    const h = hole.current?.getBoundingClientRect(),
      n = box.current,
      b = n?.getBoundingClientRect(),
      r = h && { x: n.offsetLeft + h.left - b.left, y: n.offsetTop + h.top - b.top, w: h.width, h: h.height },
      o = spot.peek();
    if (!r ? o : !o || ['x', 'y', 'w', 'h'].some(k => Math.abs(o[k] - r[k]) > 0.5)) spot.value = r || null;
  };
  useLayoutEffect(lay);
  useEffect(() => {
    addEventListener('resize', lay);
    return () => removeEventListener('resize', lay);
  }, []);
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
    v = P.via.value,
    L = s.id in loved.value;
  const drag = {
    onPointerDown: e => {
      if (e.target.closest('button,a,.scrub,.queue')) return;
      dg.current = { y: e.clientY, d: 0 };
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    onPointerMove: e => {
      if (!dg.current || shape.value === 'wide') return;
      const d = (dg.current.d = Math.max(0, e.clientY - dg.current.y));
      box.current.style.transition = 'none';
      box.current.style.transform = `translateY(${d}px)`;
      pull.value = d;
    },
    onPointerUp: () => {
      if (!dg.current) return;
      const d = dg.current.d;
      dg.current = null;
      box.current.style.transition = '';
      box.current.style.transform = '';
      if (d > 110) P.open.value = false;
      pull.value = 0;
    },
  };
  const scrub = e => {
    const r = e.currentTarget.getBoundingClientRect();
    P.seek(Math.max(0, Math.min(0.98, (e.clientX - r.left) / r.width)));
  };
  return (
    <div
      class={'np' + (on ? ' in' : '') + (v ? ' whole-' + v : '') + (list.value ? ' listed' : '')}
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
        {(v || !list.value) && (
          <div class="stage">
            {v ? (
              <div class="hole" ref={hole} />
            ) : (
              <Art key={s.id} s={s} px={640} eager class={P.playing.value ? '' : 'rest'} />
            )}
          </div>
        )}
        {list.value && (
          <div class="queue">
            <div class="h3" style="padding:8px 0 6px">
              {c?.title || 'Up next'}
            </div>
            {P.queue.value.map((q, i) => (
              <SongRow key={q.id + i} s={q} i={i} rank={i + 1} onClick={() => P.jump(i)} />
            ))}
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
        {!P.deaf.value && (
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
              <span>{v && !(P.length.value > 0 && P.length.value < 32) ? SERVICE[v] : 'Preview'}</span>
              <span>{P.length.value ? mmss(P.length.value) : '–:––'}</span>
            </div>
          </>
        )}
        <div class="ctl">
          <button aria-label="Previous" onClick={P.prev}>
            <Icon n="prev" />
          </button>
          {!P.deaf.value && (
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
              waysMenu(e, [
                null,
                ...Object.entries(elsewhere(s))
                  .filter(([k]) => k === service.value)
                  .map(([k, u]) => ({ icon: 'ext', label: 'Open in ' + SERVICE[k], href: u, out: true })),
              ])
            }
          >
            {f ? SERVICE[f] : 'Whole songs'}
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
        {f && !v && !P.waiting.value && (
          <div class="src">
            No {SERVICE[f]} link for this song yet, so this is the preview.{' '}
            <a target="_blank" rel="noopener" href={elsewhere(s)[f]}>
              Search {SERVICE[f]}
            </a>
          </div>
        )}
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
