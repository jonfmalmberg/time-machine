/* How a playlist goes: a line over its songs, from the first to the last, low where they are calm and high where they are lively. It is
   drawn from what was measured in the recordings (flow.js), so a list in a better order shows a smoother line. Only for lists that were
   made for a mood or an occasion; in a life the years give the order. */
import { useEffect, useRef, useState } from 'preact/hooks';
import { feel } from '../../shared/flow.js';
import * as P from '../core/player.js';

const still = matchMedia('(prefers-reduced-motion: reduce)');
/* A curve through the points that never rises above its neighbours or falls below them. */
function curve(p) {
  const n = p.length,
    d = p.slice(1).map((q, i) => (q[1] - p[i][1]) / (q[0] - p[i][0])),
    m = p.map((_, i) =>
      !i ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]),
    );
  let s = `M${p[0][0]},${p[0][1]}`;
  for (let i = 1; i < n; i++) {
    const h = (p[i][0] - p[i - 1][0]) / 3;
    s += `C${p[i - 1][0] + h},${p[i - 1][1] + m[i - 1] * h} ${p[i][0] - h},${p[i][1] - m[i] * h} ${p[i][0]},${p[i][1]}`;
  }
  return s;
}
/* The heights on their way from where they were to where they are, when the songs change places. */
function useSettled(to) {
  const [at, set] = useState(to),
    from = useRef(to),
    key = to.join();
  useEffect(() => {
    const a = from.current,
      t0 = performance.now();
    if (a.length !== to.length || still.matches || a.join() === key) {
      from.current = to;
      return set(to);
    }
    let f = 0;
    const go = t => {
      const k = Math.min(1, (t - t0) / 700),
        e = 1 - (1 - k) ** 3;
      set((from.current = to.map((y, i) => a[i] + (y - a[i]) * e)));
      if (k < 1) f = requestAnimationFrame(go);
    };
    f = requestAnimationFrame(go);
    return () => cancelAnimationFrame(f);
  }, [key]);
  return at.length === to.length ? at : to;
}

const WORDS = [
  [3.4, 'calm'],
  [6, 'easy'],
  [10, 'lively'],
];
const word = e => WORDS.find(w => e < w[0])[1];
export function Rise({ d }) {
  const L = d.songs.filter(s => !(d.marks?.[s.id]?.v < 0)),
    E = L.map(s => feel(s.s[13])?.e || 0),
    known = E.filter(Boolean).length;
  if (d.chapters.some(c => c.place || c.from) || L.length < 6 || known < L.length * 0.6) return null;
  return <Drawn d={d} L={L} E={E} />;
}
function Drawn({ d, L, E }) {
  /* a song nobody measured lies between its neighbours */
  const near = i => {
      let a = i,
        z = i;
      while (a >= 0 && !E[a]) a--;
      while (z < E.length && !E[z]) z++;
      return a < 0 ? E[z] : z >= E.length ? E[a] : E[a] + ((E[z] - E[a]) * (i - a)) / (z - a || 1);
    },
    Y = useSettled(L.map((_, i) => 92 - ((near(i) - 1) / 8) * 84)),
    x = i => ((i + 0.5) / L.length) * 1000,
    line = curve([[0, Y[0]], ...Y.map((y, i) => [x(i), y]), [1000, Y.at(-1)]]), // out to both edges
    now = L.findIndex(s => s.id === P.now.value?.id && P.context.value?.room === d.id),
    parts = d.chapters.map(c => ({ c, n: L.filter(s => s.ch === c.id).length })).filter(p => p.n),
    third = Math.max(2, Math.round(L.length / 4)),
    mean = A => A.reduce((a, b) => a + b, 0) / A.length,
    [a, z] = [L.slice(0, third), L.slice(-third)].map(q => word(mean(q.map(s => near(L.indexOf(s))))));
  return (
    <figure
      class="rise"
      role="img"
      aria-label={a === z ? `The list is ${a} throughout` : `The list begins ${a} and ends ${z}`}
    >
      <div class="box">
        <svg viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <linearGradient id="rise-line" gradientUnits="userSpaceOnUse" x1="0" y1="100" x2="0" y2="0">
              <stop offset="0.1" stop-color="var(--fg-3)" />
              <stop offset="0.62" stop-color="var(--accent-fill)" />
            </linearGradient>
            <linearGradient id="rise-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stop-color="var(--accent-fill)" stop-opacity="0.24" />
              <stop offset="1" stop-color="var(--accent-fill)" stop-opacity="0" />
            </linearGradient>
          </defs>
          <path d={`${line}L1000,100L0,100Z`} fill="url(#rise-fill)" />
          <path class="ln" d={line} stroke="url(#rise-line)" />
        </svg>
        {now >= 0 && <i class="at" style={{ left: x(now) / 10 + '%', top: Y[now] + '%' }} />}
      </div>
      {parts.length > 1 && (
        <figcaption aria-hidden="true">
          {parts.map(p => (
            <span key={p.c.id} style={{ flexGrow: p.n }}>
              {p.c.title}
            </span>
          ))}
        </figcaption>
      )}
    </figure>
  );
}
