/* The dial: a year ruler read like the tuning scale of an old radio. Drag it, flick it, tap a year, or use the arrow keys.
   The small bars under the ticks show how much there is to hear in each year. */
import { useEffect, useRef } from 'preact/hooks';
import { isDark, theme } from '../core/store.js';
import { NOW } from '../../shared/model.js';
export function Dial({ value, onChange, onSettle, from = 1900, to = NOW, heat, height = 92, gap = 11 }) {
  const cv = useRef(),
    /* `led` while it turns to a year set elsewhere, and says nothing on the way; `said` are the years it has just told, which come back
       as `value` a moment later and must not be taken for an order */
    st = useRef({ x: value, v: 0, drag: null, raf: 0, last: value, snap: null, led: false, said: new Set() });
  const cb = useRef({});
  cb.current = { onChange, onSettle, heat, value };
  const draw = () => {
    const c = cv.current;
    if (!c) return;
    const s = st.current,
      w = c.clientWidth,
      h = c.clientHeight,
      r = Math.min(3, devicePixelRatio || 1);
    if (!w) return;
    if (c.width !== Math.round(w * r) || c.height !== Math.round(h * r)) {
      c.width = Math.round(w * r);
      c.height = Math.round(h * r);
    }
    const g = c.getContext('2d');
    g.setTransform(r, 0, 0, r, 0, 0);
    g.clearRect(0, 0, w, h);
    const cs = getComputedStyle(c),
      fg = cs.getPropertyValue('--fg').trim(),
      acc = cs.getPropertyValue('--accent-fill').trim(),
      mid = w / 2,
      n = Math.ceil(mid / gap) + 2,
      y0 = Math.floor(s.x) - n,
      y1 = Math.ceil(s.x) + n,
      base = h - 30;
    for (let y = Math.max(from, y0); y <= Math.min(to, y1); y++) {
      const d = (y - s.x) * gap,
        a = Math.max(0, 1 - Math.pow(Math.abs(d) / (mid * 1.02), 2.2)),
        near = Math.max(0, 1 - Math.abs(y - s.x) / 3),
        dec = y % 10 === 0,
        five = y % 5 === 0,
        x = mid + d,
        tl = (dec ? 26 : five ? 18 : 11) + near * 5;
      const q = cb.current.heat ? cb.current.heat(y) / 9 : 0;
      if (q > 0) {
        g.globalAlpha = a * (0.28 + 0.5 * q + near * 0.22);
        g.fillStyle = acc;
        const bh = 3 + q * 13;
        g.beginPath();
        g.roundRect(x - 2.2, h - 4 - bh, 4.4, bh, 2.2);
        g.fill();
      }
      g.globalAlpha = a * (dec ? 0.85 : five ? 0.5 : 0.28) + near * 0.2;
      g.fillStyle = fg;
      g.beginPath();
      g.roundRect(x - (dec ? 0.9 : 0.6), base - tl, dec ? 1.8 : 1.2, tl, 1);
      g.fill();
      if (dec) {
        const k = Math.min(1, Math.abs(d) / 46);
        g.globalAlpha = a * 0.62 * k;
        g.font = `600 13px ${cs.getPropertyValue('--round')}`;
        g.textAlign = 'center';
        g.fillText(String(y), x, base - 36);
      }
    }
    g.globalAlpha = 1;
    g.fillStyle = acc;
    g.shadowColor = acc;
    g.shadowBlur = isDark() || c.closest('.dark') ? 12 : 0;
    g.beginPath();
    g.roundRect(mid - 1.6, base - 42, 3.2, 47, 1.6);
    g.fill();
    g.shadowBlur = 0;
    g.beginPath();
    g.arc(mid, base - 44, 4.2, 0, 7);
    g.fill();
  };
  const emit = () => {
    const s = st.current,
      y = Math.max(from, Math.min(to, Math.round(s.x)));
    if (y !== s.last && !s.led) {
      s.last = y;
      s.said.add(y);
      if (s.drag || Math.abs(s.v) > 0.001) {
        try {
          navigator.vibrate?.(3);
        } catch (e) {}
      }
      cb.current.onChange?.(y);
    }
  };
  const settle = () => {
    const s = st.current,
      y = Math.round(s.x);
    if (!s.led) cb.current.onSettle?.(Math.max(from, Math.min(to, y)));
    s.led = false;
    setTimeout(() => s.said.clear(), 250);
  };
  const run = () => {
    const s = st.current;
    s.raf = 0;
    if (s.drag) return;
    if (s.snap == null) {
      s.x += s.v;
      s.v *= 0.952;
      if (s.x < from) {
        s.x = from;
        s.v = 0;
      }
      if (s.x > to) {
        s.x = to;
        s.v = 0;
      }
      if (Math.abs(s.v) < 0.035) s.snap = Math.round(s.x);
    }
    if (s.snap != null) {
      const d = s.snap - s.x;
      s.x += d * 0.2;
      if (Math.abs(d) < 0.004) {
        s.x = s.snap;
        s.snap = null;
        s.v = 0;
        emit();
        draw();
        settle();
        return;
      }
    }
    emit();
    draw();
    s.raf = requestAnimationFrame(run);
  };
  const kick = () => {
    if (!st.current.raf) st.current.raf = requestAnimationFrame(run);
  };
  const goTo = (y, led = false) => {
    const s = st.current;
    s.led = led;
    s.v = 0;
    s.snap = Math.max(from, Math.min(to, y));
    kick();
  };
  useEffect(() => {
    const s = st.current;
    if (s.drag || s.said.has(value) || s.snap === value || (Math.round(s.x) === value && s.snap == null)) return;
    s.last = value;
    if (Math.abs(s.x - value) > 45) {
      s.x = value;
      s.snap = null;
      draw();
    } else goTo(value, true);
  }, [value]);
  useEffect(() => {
    draw();
    const o = new ResizeObserver(draw);
    o.observe(cv.current);
    const c = cv.current;
    let wt = 0;
    const wheel = e => {
      const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.shiftKey ? e.deltaY : 0;
      if (!d) return;
      e.preventDefault();
      const s = st.current;
      s.led = false;
      s.snap = null;
      s.v = 0;
      s.x = Math.max(from, Math.min(to, s.x + d / gap / 1.4));
      emit();
      draw();
      clearTimeout(wt);
      wt = setTimeout(() => goTo(Math.round(s.x)), 110);
    };
    c.addEventListener('wheel', wheel, { passive: false });
    return () => {
      o.disconnect();
      c.removeEventListener('wheel', wheel);
      cancelAnimationFrame(st.current.raf);
    };
  }, []);
  useEffect(draw, [heat, theme.value, isDark()]);
  const down = e => {
    const s = st.current;
    cancelAnimationFrame(s.raf);
    s.raf = 0;
    s.led = false;
    s.snap = null;
    s.drag = { x0: e.clientX, y0: s.x, t: [[performance.now(), e.clientX]], moved: 0 };
    s.v = 0;
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const move = e => {
    const s = st.current,
      d = s.drag;
    if (!d) return;
    d.moved = Math.max(d.moved, Math.abs(e.clientX - d.x0));
    s.x = Math.max(from - 1.5, Math.min(to + 1.5, d.y0 - (e.clientX - d.x0) / gap));
    d.t.push([performance.now(), e.clientX]);
    if (d.t.length > 6) d.t.shift();
    emit();
    draw();
  };
  const up = e => {
    const s = st.current,
      d = s.drag;
    if (!d) return;
    s.drag = null;
    if (d.moved < 5) {
      const r = cv.current.getBoundingClientRect();
      goTo(Math.round(s.x + (e.clientX - r.left - r.width / 2) / gap));
      return;
    }
    const a = d.t[0],
      b = d.t[d.t.length - 1],
      dt = b[0] - a[0];
    s.v =
      dt > 0 && performance.now() - b[0] < 60 ? Math.max(-3.4, Math.min(3.4, ((-(b[1] - a[1]) / dt) * 16) / gap)) : 0;
    kick();
  };
  const key = e => {
    const k = { ArrowLeft: -1, ArrowRight: 1, ArrowDown: -1, ArrowUp: 1, PageDown: -10, PageUp: 10 }[e.key];
    if (k) {
      e.preventDefault();
      goTo(Math.round(st.current.snap ?? st.current.x) + k);
    } else if (e.key === 'Home') goTo(from);
    else if (e.key === 'End') goTo(to);
  };
  return (
    <div
      class="dial"
      style={{ height: height + 'px' }}
      role="slider"
      tabIndex={0}
      aria-label="Year"
      aria-valuemin={from}
      aria-valuemax={to}
      aria-valuenow={value}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onKeyDown={key}
    >
      <canvas ref={cv} />
    </div>
  );
}
