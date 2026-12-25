/* Where a service's own player stands. It is one element for the whole visit, because moving or hiding it would stop the music: it lies in
   the place the now-playing screen keeps free for it, and when that screen is shut it becomes a small window that can be moved out of the
   way. It is always in sight, which YouTube asks of any page that plays its videos, at 200 points or more in height. */
import { useEffect, useLayoutEffect, useRef } from 'preact/hooks';
import { signal } from '@preact/signals';
import * as P from '../core/player.js';
import { room } from '../core/whole.js';
import { at } from '../core/router.js';
import { shape } from '../core/store.js';
import { Icon } from './icons.jsx';
import { SERVICE } from './kit.jsx';

export const place = signal(null); // the free place in the now-playing screen: {x, y, w, h}
export const card = signal(null); // the picture of a song that is judged, which its video takes: {x, y, w, h}
export const pull = signal(0); // how far a finger has pulled that screen down

/* A page that keeps a place free for the service's player: the ref goes on the element whose place it takes while `on`. */
export function useSpot(on) {
  const hole = useRef();
  useLayoutEffect(() => {
    if (!on) return;
    const lay = () => {
      const r = hole.current?.getBoundingClientRect(),
        o = card.peek();
      if (
        r &&
        (!o || ['x', 'y', 'w', 'h'].some((k, i) => Math.abs(o[k] - [r.left, r.top, r.width, r.height][i]) > 0.5))
      )
        card.value = { x: r.left, y: r.top, w: r.width, h: r.height, flat: true };
    };
    lay();
    const o = new ResizeObserver(lay);
    if (hole.current) o.observe(hole.current);
    o.observe(document.documentElement);
    const t = setInterval(lay, 400); // the title above it may take a second line
    addEventListener('resize', lay);
    window.visualViewport?.addEventListener('resize', lay);
    return () => {
      o.disconnect();
      clearInterval(t);
      removeEventListener('resize', lay);
      window.visualViewport?.removeEventListener('resize', lay);
      card.value = null;
    };
  }, [on]);
  return hole;
}

const still = matchMedia('(prefers-reduced-motion: reduce)');
/* `low`: the bars at the foot have drawn together, so the window may stand lower. */
export function Whole({ low }) {
  const kind = P.film.value,
    spot = card.value || place.value,
    big = !!kind && !!spot && (!!card.value || P.open.value),
    globe = at.value.path.startsWith('/globe'),
    win = useRef(),
    glass = useRef(),
    was = useRef(''),
    moved = useRef({ x: 0, y: 0 }), // from its corner, by hand
    dg = useRef(null);
  const now = !kind ? '' : big ? 'big' : 'small';
  const set = () => {
    const { x, y } = moved.current;
    win.current.style.translate = big ? '' : `${x}px ${y}px`;
  };
  /* From one place to the other it travels: laid out where it ends, and drawn on the way from where it was. */
  const from = was.current && was.current !== now && glass.current?.getBoundingClientRect();
  useLayoutEffect(() => {
    const w = win.current,
      g = glass.current;
    if (now) set();
    if (from && now && !still.matches) {
      const to = g.getBoundingClientRect();
      w.style.transformOrigin = `${g.offsetLeft}px ${g.offsetTop}px`;
      w.animate(
        [
          {
            transform: `translate(${from.left - to.left}px,${from.top - to.top}px) scale(${from.width / to.width},${from.height / to.height})`,
          },
          { transform: 'none' },
        ],
        { duration: 500, easing: 'cubic-bezier(.22,.9,.3,1)' },
      );
    }
    was.current = now;
    document.documentElement.dataset.whole = now === 'small' && !globe ? kind : '';
  }, [now, kind, globe]);
  useEffect(() => {
    const back = () => {
      moved.current = { x: 0, y: 0 };
      if (win.current) set();
    };
    back();
    addEventListener('resize', back);
    return () => removeEventListener('resize', back);
  }, [shape.value, globe]);
  const drag = {
    onPointerDown: e => {
      if (e.target.closest('button')) return;
      const r = win.current.getBoundingClientRect(),
        m = moved.current;
      dg.current = { x: e.clientX, y: e.clientY, m, r };
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    onPointerMove: e => {
      const d = dg.current;
      if (!d) return;
      /* It may be tucked into the side, but more than half of it stays in sight, and it stays below the top and above the foot. */
      const half = d.r.width * 0.44,
        dx = Math.max(-d.r.left - half, Math.min(innerWidth - d.r.right + half, e.clientX - d.x)),
        dy = Math.max(8 - d.r.top, Math.min(innerHeight - 8 - d.r.bottom, e.clientY - d.y));
      moved.current = { x: d.m.x + dx, y: d.m.y + dy };
      set();
    },
    onPointerUp: () => {
      dg.current = null;
    },
  };
  return (
    <div
      class={
        'whole ' +
        (now || 'off') +
        (globe ? ' over-globe' : '') +
        (low ? ' low' : '') +
        (big && spot.flat ? ' flat' : '')
      }
      data-by={kind}
      ref={win}
      role="region"
      aria-label={kind ? 'Playing with ' + SERVICE[kind] : null}
      aria-hidden={!kind}
      style={
        big
          ? {
              left: spot.x + 'px',
              top: spot.y + (card.value ? 0 : pull.value) + 'px',
              width: spot.w + 'px',
              height: spot.h + 'px',
              translate: '',
              zIndex: card.value ? 66 : null,
            }
          : null
      }
    >
      <div class="wh-bar" {...drag}>
        <button aria-label="Open the player" onClick={P.show}>
          <Icon n="expand" />
        </button>
        <i />
        <button aria-label={'Close ' + (SERVICE[kind] || 'the player')} onClick={P.stop}>
          <Icon n="x" />
        </button>
      </div>
      <div class="wh-in" ref={glass}>
        {['youtube', 'spotify', 'apple'].map(k => (
          <div key={k} class={k === kind ? 'on' : ''} ref={el => room(k, el)} />
        ))}
      </div>
    </div>
  );
}
