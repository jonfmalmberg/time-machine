/* The family tree: every genre as a line through time, joined to what it came from. Drag, pinch, tap. */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { load, core, genre, genreInfo } from '../core/data.js';
import { useLoad, Spin, Mosaic, openSheet, Sheet, Li } from '../ui/kit.jsx';
import { Icon } from '../ui/icons.jsx';
import { SearchField, findGenres } from './search.jsx';
import { at, back, go } from '../core/router.js';
import { isDark, fmtYear, shape } from '../core/store.js';
import { NOW } from '../../shared/model.js';
import * as P from '../core/player.js';
const W0 = 1640,
  X0 = 150,
  X1 = 1500,
  PITCH = 7,
  HEAD = 26,
  GAP = 7,
  T0 = -1500,
  T1 = NOW,
  lg = y => Math.log((2056 - Math.min(T1, Math.max(T0, y))) / 30),
  L0 = lg(T0),
  sx = y => X1 - (lg(y) / L0) * (X1 - X0);
const TICKS = [
  -1000, 0, 500, 1000, 1200, 1400, 1500, 1600, 1700, 1750, 1800, 1850, 1880, 1900, 1910, 1920, 1930, 1940, 1950, 1960,
  1970, 1980, 1990, 2000, 2010, 2020,
];
function geometry(t, c) {
  let y = 0;
  const G = [],
    bands = [],
    row = {};
  for (const f of c.families) {
    const ls = t.lanes[f[0]] || [];
    if (!ls.length) continue;
    const y0 = y;
    y += HEAD;
    for (const l of ls) {
      row[l] = y;
      y += t.R[l] * PITCH + GAP;
    }
    y += 6;
    bands.push({ name: f[1], y0, y1: y });
  }
  for (const g of c.genres) {
    const l = t.of[g[0]];
    if (row[l] == null) continue;
    G.push({
      id: g[0],
      name: g[1],
      x0: sx(g[3]),
      x1: sx(g[4] == null ? T1 : Math.max(g[4], g[3] + 3)),
      live: g[4] == null || g[4] > 2015,
      y: row[l] + (t.row[g[0]] + 0.5) * PITCH,
      tier: g[11],
      pop: g[12],
      cc: g[8],
      col: c.regcol[c.cty[g[8]]?.region] || '#999',
    });
  }
  const by = Object.fromEntries(G.map(g => [g.id, g])),
    E = t.edges.filter(e => by[e[0]] && by[e[1]]).map(e => ({ a: by[e[0]], b: by[e[1]], w: e[2] }));
  return { G, by, E, bands, H: y };
}
/* The years stand under the title, which lies below a phone's clock. */
const head = C => (C.parentElement.querySelector('.ttop')?.offsetTop ?? 8) + 66;
export function TreeView() {
  const { d: t } = useLoad(() => load('tree.json'), []),
    c = core.value,
    cv = useRef(),
    v = useRef(null),
    [sel, setSel] = useState(at.value.q.g || ''),
    geo = useMemo(() => t && geometry(t, c), [t]),
    st = useRef({ ptr: new Map() }),
    dark = isDark();
  const sr = useRef(sel);
  sr.current = sel;
  const kin = useMemo(() => {
    if (!sel || !genre(sel)) return null;
    const S = new Set([sel]),
      up = i => {
        for (const p of genre(i)?.parents || [])
          if (!S.has(p)) {
            S.add(p);
            up(p);
          }
      },
      dn = i => {
        for (const k of genre(i)?.kids || [])
          if (!S.has(k)) {
            S.add(k);
            dn(k);
          }
      };
    up(sel);
    dn(sel);
    return S;
  }, [sel]);
  const kr = useRef(kin);
  kr.current = kin;
  const draw = () => {
    const C = cv.current,
      V = v.current;
    if (!C || !V || !geo) return;
    const r = Math.min(2, devicePixelRatio || 1),
      w = C.clientWidth,
      h = C.clientHeight,
      top = head(C),
      edge = shape.value === 'flat' ? C.parentElement.querySelector('.ttop')?.offsetLeft || 14 : 14; // clear of a phone's camera
    if (C.width !== Math.round(w * r) || C.height !== Math.round(h * r)) {
      C.width = Math.round(w * r);
      C.height = Math.round(h * r);
    }
    const g = C.getContext('2d'),
      cs = getComputedStyle(C),
      fg = cs.getPropertyValue('--fg').trim(),
      bg = cs.getPropertyValue('--bg').trim(),
      K = kr.current,
      Z = V.s,
      X = x => x * V.s + V.x,
      Y = y => y * V.s + V.y;
    g.setTransform(r, 0, 0, r, 0, 0);
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    const ui = cs.getPropertyValue('--ui'),
      rd = cs.getPropertyValue('--round');
    let last = -99;
    g.textAlign = 'center';
    g.font = `600 12px ${rd}`;
    for (const k of TICKS) {
      const x = X(sx(k));
      if (x < -20 || x > w + 20 || x - last < 46) continue;
      last = x;
      g.globalAlpha = 0.07;
      g.fillStyle = fg;
      g.fillRect(x, 0, 1, h);
    }
    /* where a name already stands */
    const rows = new Map();
    const fits = (x, y, wd) => {
      const k = Math.round(y / 13);
      for (const q of [k - 1, k, k + 1])
        for (const b of rows.get(q) || []) if (x < b[1] && x + wd > b[0] && Math.abs(y - b[2]) < 13) return false;
      (rows.get(k) || rows.set(k, []).get(k)).push([x, x + wd + 8, y]);
      return true;
    };
    g.textAlign = 'left';
    for (const b of geo.bands) {
      const y0 = Y(b.y0),
        y1 = Y(b.y1);
      if (y1 < 0 || y0 > h) continue;
      g.globalAlpha = 0.09;
      g.fillStyle = fg;
      g.fillRect(0, y0, w, 0.5);
      if (Z > 0.3) {
        g.globalAlpha = K ? 0.28 : 0.5;
        g.font = `600 ${Math.min(14, 11 + Z)}px ${ui}`;
        const y = Math.max(y0 + 17, Math.min(y1 - 6, top + 22));
        g.fillText(b.name, edge, y);
        fits(edge, y, g.measureText(b.name).width);
      }
    }
    const lw = Math.max(1.1, Math.min(7, 2.3 * Math.pow(Z, 0.72) * 1.5));
    g.lineCap = 'round';
    for (const e of geo.E) {
      const on = K ? K.has(e.a.id) && K.has(e.b.id) : true,
        y0 = Y(e.a.y),
        y1 = Y(e.b.y),
        xb = X(e.b.x0);
      if (Math.max(y0, y1) < -10 || Math.min(y0, y1) > h + 10 || xb < -60 || xb > w + 160) continue;
      if (!on && K && Z < 1) continue;
      const q = Math.min(Math.max(8, Math.abs(y1 - y0) * 0.55), 64 * Math.max(0.5, Z)),
        xa = Math.max(X(e.a.x0), xb - q);
      g.globalAlpha = K ? (on ? 0.95 : 0.05) : e.w ? 0.34 : 0.13;
      g.strokeStyle = e.a.col;
      g.lineWidth = K && on ? Math.max(1.6, lw * 0.62) : Math.max(0.7, lw * (e.w ? 0.42 : 0.28));
      g.beginPath();
      g.moveTo(xa, y0);
      g.bezierCurveTo(xa + (xb - xa) * 0.62, y0, xb - (xb - xa) * 0.5, y1, xb, y1);
      g.stroke();
    }
    const vis = [];
    for (const n of geo.G) {
      const y = Y(n.y),
        x0 = X(n.x0),
        x1 = X(n.x1);
      if (y < -12 || y > h + 12 || x1 < 0 || x0 > w) continue;
      const on = K ? K.has(n.id) : true;
      g.globalAlpha = on ? (n.tier === 1 || K ? 1 : 0.78) : 0.09;
      g.strokeStyle = n.col;
      g.lineWidth = n.id === sr.current ? lw * 1.7 : n.tier === 1 ? lw * 1.15 : lw * 0.8;
      g.beginPath();
      g.moveTo(x0, y);
      g.lineTo(Math.max(x0 + 0.1, x1), y);
      g.stroke();
      if (Z > 1.1 && on) {
        g.fillStyle = bg;
        g.beginPath();
        g.arc(x0, y, lw * 0.52, 0, 7);
        g.fill();
      }
      vis.push([n, x0, y, on, x1]);
    }
    /* names: the important ones first, each only where there is room */
    vis.sort(
      (a, b) =>
        (b[0].id === sr.current) - (a[0].id === sr.current) ||
        b[3] - a[3] ||
        a[0].tier - b[0].tier ||
        b[0].pop - a[0].pop,
    );
    g.lineJoin = 'round';
    for (const [n, x0, y, on, x1] of vis) {
      if (!on || (!K && n.tier > (Z > 2.4 ? 3 : Z > 1.1 ? 2 : 1))) continue;
      const big = n.id === sr.current,
        fs = big ? 15 : n.tier === 1 ? 12.5 : 11.5;
      g.font = `${big ? 700 : 600} ${fs}px ${ui}`;
      const wd = g.measureText(n.name).width;
      let x = Math.max(6, x0 + 3);
      if (x + wd > w - 4) x = Math.max(6, w - 4 - wd);
      /* a name that has no room at the start of its line may stand further along it */
      const spots = [x, x + 70, x + 140].filter((q, i) => !i || (q + wd < Math.min(w - 4, x1) && n.tier === 1));
      x = spots.find(q => fits(q, y - 7, wd));
      if (x === undefined) continue;
      g.globalAlpha = K && !big ? 0.86 : 1;
      g.strokeStyle = bg;
      g.lineWidth = 3.5;
      g.strokeText(n.name, x, y - lw * 0.7 - 3);
      g.fillStyle = fg;
      g.fillText(n.name, x, y - lw * 0.7 - 3);
    }
    /* the years stay in sight */
    g.globalAlpha = 0.92;
    g.fillStyle = bg;
    g.fillRect(0, 0, w, top);
    last = -99;
    g.textAlign = 'center';
    g.font = `600 12px ${rd}`;
    for (const k of TICKS) {
      const x = X(sx(k));
      if (x < 14 || x > w - 14 || x - last < 46) continue;
      last = x;
      g.globalAlpha = 0.6;
      g.fillStyle = fg;
      g.fillText(k < 0 ? `${-k} BCE` : k === 0 ? '1' : k, x, top - 8);
    }
    g.globalAlpha = 0.1;
    g.fillRect(0, top, w, 0.5);
    g.globalAlpha = 1;
  };
  const soon = () => {
    const s = st.current;
    s.raf ||= requestAnimationFrame(() => {
      s.raf = 0;
      draw();
    });
  };
  const clamp = () => {
    const V = v.current,
      C = cv.current,
      w = C.clientWidth,
      h = C.clientHeight;
    V.s = Math.max(V.min, Math.min(7, V.s));
    const cw = W0 * V.s,
      ch = geo.H * V.s;
    V.x = cw < w ? (w - cw) / 2 : Math.max(w - cw - 40, Math.min(30, V.x));
    const top = head(C);
    V.y = ch < h - 160 ? top + 10 : Math.max(h - ch - 190, Math.min(top + 16, V.y));
  };
  const fly = (to, ms = 620) => {
    const V = v.current,
      a = { ...V },
      t0 = performance.now(),
      s = st.current;
    cancelAnimationFrame(s.fly);
    const f = n => {
      const k = Math.min(1, (n - t0) / ms),
        e = 1 - Math.pow(1 - k, 3);
      V.s = a.s * Math.pow(to.s / a.s, e);
      V.x = a.x + (to.x - a.x) * e;
      V.y = a.y + (to.y - a.y) * e;
      clamp();
      draw();
      if (k < 1) s.fly = requestAnimationFrame(f);
    };
    s.fly = requestAnimationFrame(f);
  };
  const focus = id => {
    const n = geo.by[id],
      C = cv.current;
    if (!n) return;
    const s = Math.max(v.current.s, 1.5);
    fly({ s, x: C.clientWidth * 0.36 - n.x0 * s, y: C.clientHeight * 0.4 - n.y * s });
  };
  useEffect(() => {
    if (!geo) return;
    const C = cv.current,
      w = C.clientWidth,
      h = C.clientHeight,
      min = Math.min(w / W0, (h - 200) / geo.H);
    v.current = { s: Math.max(min, w / W0), min, x: 0, y: head(C) + 10 };
    clamp();
    draw();
    if (sel) setTimeout(() => focus(sel), 60);
    const o = new ResizeObserver(() => {
      clamp();
      draw();
    });
    o.observe(C);
    return () => o.disconnect();
  }, [geo]);
  useEffect(() => {
    if (geo) draw();
    if (t) go('/tree' + (sel ? '?g=' + sel : ''), { quiet: true });
  }, [sel, dark, geo]);
  useEffect(() => {
    const C = cv.current;
    if (!C || !geo) return;
    const s = st.current,
      at = e => {
        const b = C.getBoundingClientRect();
        return [e.clientX - b.left, e.clientY - b.top];
      },
      zoom = (f, x, y) => {
        const V = v.current,
          k = Math.max(V.min, Math.min(7, V.s * f)) / V.s;
        V.x = x - (x - V.x) * k;
        V.y = y - (y - V.y) * k;
        V.s *= k;
        clamp();
        soon();
      };
    const dn = e => {
        C.setPointerCapture(e.pointerId);
        s.ptr.set(e.pointerId, at(e));
        cancelAnimationFrame(s.fly);
        cancelAnimationFrame(s.glide);
        s.tap = s.ptr.size === 1 ? { p: at(e), t: performance.now() } : null;
        s.v = [0, 0];
        s.pin = 0;
      },
      mv = e => {
        if (!s.ptr.has(e.pointerId)) return;
        const o = s.ptr.get(e.pointerId),
          p = at(e);
        s.ptr.set(e.pointerId, p);
        if (s.tap && Math.hypot(p[0] - s.tap.p[0], p[1] - s.tap.p[1]) > 7) s.tap = null;
        if (s.tap) return;
        if (s.ptr.size === 1) {
          v.current.x += p[0] - o[0];
          v.current.y += p[1] - o[1];
          const n = performance.now(),
            dt = Math.max(1, n - (s.lt || n));
          s.lt = n;
          s.v = [(p[0] - o[0]) / dt, (p[1] - o[1]) / dt];
          clamp();
          soon();
        } else {
          const [a, b] = [...s.ptr.values()],
            q = Math.hypot(a[0] - b[0], a[1] - b[1]);
          if (s.pin) zoom(q / s.pin, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
          s.pin = q;
        }
      };
    const up = e => {
      if (!s.ptr.delete(e.pointerId)) return;
      s.pin = 0;
      if (s.ptr.size) return;
      if (s.tap && performance.now() - s.tap.t < 450) {
        const V = v.current,
          [x, y] = s.tap.p;
        let b = null,
          bd = 26;
        for (const n of geo.G) {
          const dy = Math.abs(n.y * V.s + V.y - y),
            x0 = n.x0 * V.s + V.x,
            x1 = n.x1 * V.s + V.x,
            dx = x < x0 - 4 ? x0 - x : x > x1 ? x - x1 : 0,
            d = Math.hypot(dx * 0.8, dy) + (n.tier - 1) * (V.s < 1 ? 5 : 0.5);
          if (d < bd) {
            bd = d;
            b = n;
          }
        }
        setSel(b ? b.id : '');
        if (b && V.s < 0.8) setTimeout(() => focus(b.id), 0);
      } else if (performance.now() - (s.lt || 0) < 50) {
        let [vx, vy] = s.v;
        let q = performance.now();
        const f = n => {
          const dt = n - q;
          q = n;
          v.current.x += vx * dt;
          v.current.y += vy * dt;
          const k = Math.pow(0.995, dt);
          vx *= k;
          vy *= k;
          clamp();
          draw();
          if (Math.abs(vx) + Math.abs(vy) > 0.02) s.glide = requestAnimationFrame(f);
        };
        s.glide = requestAnimationFrame(f);
      }
      s.tap = null;
    };
    const wh = e => {
      e.preventDefault();
      const [x, y] = at(e);
      if (e.ctrlKey || e.metaKey) zoom(Math.exp(-e.deltaY * 0.012), x, y);
      else if (Math.abs(e.deltaY) >= 90 && !e.deltaX) zoom(Math.exp(-e.deltaY * 0.0016), x, y);
      else {
        v.current.x -= e.deltaX;
        v.current.y -= e.deltaY;
        clamp();
        soon();
      }
    };
    C.addEventListener('pointerdown', dn);
    C.addEventListener('pointermove', mv);
    C.addEventListener('pointerup', up);
    C.addEventListener('pointercancel', up);
    C.addEventListener('wheel', wh, { passive: false });
    return () => {
      C.removeEventListener('pointerdown', dn);
      C.removeEventListener('pointermove', mv);
      C.removeEventListener('pointerup', up);
      C.removeEventListener('pointercancel', up);
      C.removeEventListener('wheel', wh);
    };
  }, [geo]);
  return (
    <div class="tv">
      <canvas ref={cv} aria-label="Family tree of genres. Drag to move, pinch to zoom, tap a line." />
      {!t && (
        <div class="empty" style="position:absolute;inset:30% 0 auto">
          <Spin />
        </div>
      )}
      <div class="ttop">
        <button class="ib sm glass" style="width:38px;height:38px" aria-label="Back" onClick={() => back('/history')}>
          <Icon n="back" />
        </button>
        <b class="h3">Family tree</b>
        <span class="grow" />
        <button
          class="ib sm glass"
          style="width:38px;height:38px"
          aria-label="Find a genre"
          onClick={() =>
            openSheet(({ close }) => (
              <FindGenre
                close={close}
                pick={id => {
                  setSel(id);
                  setTimeout(() => focus(id), 340);
                }}
              />
            ))
          }
        >
          <Icon n="search" />
        </button>
      </div>
      {sel && genre(sel) && (
        <Picked
          id={sel}
          pick={id => {
            setSel(id);
            focus(id);
          }}
          close={() => setSel('')}
        />
      )}
    </div>
  );
}
function FindGenre({ close, pick }) {
  const [q, set] = useState(''),
    L = q
      ? findGenres(q)
      : Object.values(core.value.gen)
          .filter(g => g.tier === 1)
          .sort((a, b) => b.pop - a.pop)
          .slice(0, 30);
  return (
    <Sheet title="Find a genre" onClose={close} head={<SearchField value={q} onInput={set} placeholder="Genre" auto />}>
      {shut => (
        <>
          <div class="group">
            {L.map(g => (
              <button
                key={g.id}
                class="li"
                onClick={() => {
                  pick(g.id);
                  shut();
                }}
              >
                <span class="grow t">{g.name}</span>
                <span class="v cap">{fmtYear(g.began)}</span>
              </button>
            ))}
          </div>
        </>
      )}
    </Sheet>
  );
}
function Picked({ id, pick, close }) {
  const g = genre(id),
    { d } = useLoad(() => genreInfo(id), [id]),
    by = d ? Object.fromEntries(d.all.map(s => [s.id, s])) : {},
    L = d ? [...new Set([...(d.key || []), ...(d.top || [])])].map(i => by[i]).filter(Boolean) : [],
    on = P.context.value?.genre === id && P.playing.value;
  return (
    <div class="tpick glass" key={id}>
      <button
        class="tpl"
        aria-label={on ? 'Pause' : 'Play ' + g.name}
        disabled={!L.length}
        onClick={() =>
          on || P.context.value?.genre === id
            ? P.toggle()
            : P.play(L, 0, { kind: 'genre', genre: id, title: g.name, href: '/genre/' + id }, true)
        }
      >
        <Mosaic songs={L} r={14} />
        <span class="big-play">
          <Icon n={on ? 'pause' : 'play'} />
        </span>
      </button>
      <a class="grow" href={'/genre/' + id} style="min-width:0">
        <div class="h3 trunc">{g.name}</div>
        <div class="cap trunc">
          {[g.where, `${fmtYear(g.began)} to ${g.ended && g.ended < 2020 ? fmtYear(g.ended) : 'now'}`]
            .filter(Boolean)
            .join(', ')}
        </div>
        <div class="cap trunc">
          {g.parents.length
            ? 'From ' +
              g.parents
                .map(p => genre(p)?.name)
                .filter(Boolean)
                .join(', ')
            : 'No parent recorded'}
        </div>
      </a>
      <a class="btn small" href={'/genre/' + id}>
        Open
      </a>
      <button class="x" aria-label="Close" onClick={close}>
        <Icon n="x" />
      </button>
    </div>
  );
}
