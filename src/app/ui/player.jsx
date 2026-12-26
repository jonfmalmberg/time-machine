/* The small player in the dock, and the now-playing screen. */
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import * as P from '../core/player.js';
import * as H from '../core/host.js';
import { Icon } from './icons.jsx';
import { ARCHIVE, Art, SongRow, Spin, SERVICE, SongMenu, Switch, doors, ink } from './kit.jsx';
import { Ways } from './ways.jsx';
import { Saying } from './host.jsx';
import { place as spot, pull } from './whole.jsx';
import { artUrl, flag } from '../../shared/model.js';
import { carry, land } from '../../shared/carry.js';
import { place, genre } from '../core/data.js';
import { love, loved, onward, shape } from '../core/store.js';
import { setOnward } from '../core/station.js';

/* How far what is heard now has gone, and how long it is, in seconds: the song, or the words before it. */
const run = () => {
  if (!H.talk.value) return [P.progress.value * P.length.value, P.length.value];
  return H.far.value ? [H.far.value.t, H.far.value.d] : [0, 0];
};
const part = () => {
  const [t, d] = run();
  return d ? t / d : 0;
};
export function Mini() {
  const s = P.now.value;
  if (!s) return null;
  const on = P.playing.value;
  return (
    <div class="mini glass" onClick={P.show} role="group" aria-label="Player" style={{ '--p': part() }}>
      <Art s={s} size={44} />
      <div class="tx">
        <b class="trunc">{H.talk.value ? P.teller.value : s.title}</b>
        <span class="trunc">{H.talk.value?.text || s.artist}</span>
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
      {(!P.led.value || P.led.value.next) && (
        <button
          class="ib"
          style="width:38px"
          aria-label={P.added.value ? `Next, ${P.added.value} in your queue` : 'Next'}
          onClick={e => {
            e.stopPropagation();
            P.next();
          }}
        >
          <Icon n="next" />
          {P.added.value > 0 && <small class="qn">{P.added.value}</small>}
        </button>
      )}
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

const mmss = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
/* What is coming: the songs the listener has added, which can be moved and taken out, and then what the list goes on with. What has been
   played stands above, out of sight until one goes back to it. */
function Coming({ title }) {
  const pane = useRef(),
    mine = useRef(),
    held = useRef(null),
    L = P.queue.value,
    a = P.at.value,
    n = P.added.value,
    /* where the songs begin that follow by themselves; a station is made of nothing else */
    from = L.findIndex((s, k) => k > a + n && P.grown.value.has(s.id)),
    ends = !P.led.value && !P.hold.value && !P.context.value?.quick && !P.context.value?.seed,
    cut = ends && from > 0 ? from : L.length;
  useLayoutEffect(() => {
    const on = pane.current.querySelector('.song.now');
    if (on) pane.current.scrollTop = on.offsetTop - pane.current.offsetTop;
  }, [a, L[a]?.id]);
  useLayoutEffect(() => {
    const h = held.current;
    held.current = null;
    if (h) land(h.n, h.top, h.rows);
  }, [L]);
  const grab = (e, k) => {
    const rows = [...mine.current.children];
    carry(e, {
      rows,
      i: k,
      pane: pane.current,
      drop: (to, top) => {
        held.current = { n: rows[k], top, rows };
        P.requeue(k, to);
      },
    });
  };
  const row = (s, i) => <SongRow key={s.id + i} s={s} onClick={() => P.jump(i)} />;
  return (
    <div class="queue" ref={pane}>
      {L.slice(0, a + 1).map(row)}
      {n > 0 && (
        <>
          <div class="qh">
            <b>Your queue</b>
            <button onClick={P.clearQueue}>Clear</button>
          </div>
          <div ref={mine}>
            {L.slice(a + 1, a + 1 + n).map((s, k) => (
              <div key={s.id + ':' + L.slice(a + 1, a + 1 + k).filter(x => x.id === s.id).length} class="edr">
                <button class="edx" aria-label={`Take ${s.title} out of the queue`} onClick={() => P.unqueue(k)}>
                  <Icon n="minus" />
                </button>
                <button class="qa" aria-label={'Play ' + s.title} onClick={() => P.jump(a + 1 + k)}>
                  <Art s={s} size={44} r={9} />
                  <span class="grow">
                    <span class="tt trunc">{s.title}</span>
                    <span class="ar trunc">{[s.artist, s.year].filter(Boolean).join(' · ')}</span>
                  </span>
                </button>
                <button
                  class="grip"
                  aria-label={`Move ${s.title}. Use the arrow keys, or drag.`}
                  onPointerDown={e => grab(e, k)}
                  onKeyDown={e => {
                    const d = { ArrowUp: -1, ArrowDown: 1 }[e.key];
                    if (!d) return;
                    e.preventDefault();
                    P.requeue(k, k + d);
                  }}
                >
                  <Icon n="grip" />
                </button>
              </div>
            ))}
          </div>
        </>
      )}
      {cut > a + 1 + n && (
        <div class="qh">
          <b>{!n ? 'Next' : title ? 'Then goes on with' : 'Then'}</b>
          {title && <span class="trunc">{title}</span>}
        </div>
      )}
      {L.slice(a + 1 + n, cut).map((s, i) => row(s, a + 1 + n + i))}
      {ends && (
        <div class="qh">
          <b>Keep playing</b>
          <span class="trunc">songs like these</span>
          <Switch on={onward.value} onChange={setOnward} label="Keep playing songs like these" />
        </div>
      )}
      {L.slice(cut).map((s, i) => row(s, cut + i))}
    </div>
  );
}
export function NowPlaying() {
  const s = P.now.value,
    on = P.open.value,
    [col, set] = useState(null),
    list = P.listed,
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
  if (!s || P.led.value) return null; // a room has a page of its own
  const c = P.context.value,
    v = P.film.value, // whose picture stands in the place of the artwork
    old = P.via.value === 'archive',
    door = Object.fromEntries(doors(s).map(o => [o.k, o.href])),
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
    (H.talk.value ? H.seek : P.seek)(Math.max(0, Math.min(0.98, (e.clientX - r.left) / r.width)));
  };
  return (
    <div
      class={'np dark' + (on ? ' in' : '') + (v ? ' whole-' + v : '') + (list.value ? ' listed' : '')}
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
        {(v || !list.value || H.talk.value) && (
          <div class="stage">
            {v ? (
              <div class="hole" ref={hole} />
            ) : (
              !list.value && (
                <Art key={s.id} s={s} px={640} eager class={H.talk.value ? 'dim' : P.playing.value ? '' : 'rest'} />
              )
            )}
            <Saying />
          </div>
        )}
        {list.value && <Coming title={c?.title} />}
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
              <span class="tr" style={{ '--p': part() }}>
                <i />
              </span>
            </div>
            <div class="tm">
              <span>{mmss(run()[0])}</span>
              <span>
                {H.talk.value
                  ? c?.tells
                    ? 'The story'
                    : 'The host'
                  : P.via.value && !(P.length.value > 0 && P.length.value < 32)
                    ? SERVICE[v] || ARCHIVE
                    : 'Preview'}
              </span>
              <span>{run()[1] ? mmss(run()[1]) : '–:––'}</span>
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
          <Ways songs={P.queue.value} value={P.wayNow.value} short />
        </div>
        <div class="src">
          {H.talk.value ? (
            <button
              onClick={() => {
                if (c?.tells) P.context.value = { ...c, words: null, tells: '' };
                else H.hosting.value = false;
                H.hush();
              }}
            >
              {c?.tells ? 'Only the songs' : 'Go on without a host'}
            </button>
          ) : old ? (
            <>
              {P.piece.value ? 'A piece of a' : 'A'} record of {s.year}, which belongs to everyone now. From the{' '}
              <a target="_blank" rel="noopener" href={door.archive}>
                Internet Archive
              </a>
            </>
          ) : v ? (
            P.piece.value && 'A piece of the video, because no service has a preview of it.'
          ) : (
            <>
              {P.way.value === 'auto' && 'It cannot be played whole here. '}
              {s.from === 'deezer' || (!s.prev && s.dz && s.from !== 'apple') ? (
                <>
                  Preview from{' '}
                  <a target="_blank" rel="noopener" href={door.deezer}>
                    Deezer
                  </a>
                </>
              ) : (
                <>
                  Preview provided courtesy of iTunes.{' '}
                  <a target="_blank" rel="noopener" href={door.apple}>
                    Listen on Apple Music
                  </a>
                </>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
