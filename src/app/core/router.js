/* Addresses. Every screen has its own, so any of them can be shared, reloaded or gone back to. */
import { signal } from '@preact/signals';
const read = () => ({
  path: decodeURI(location.pathname).replace(/\/+$/, '') || '/',
  q: Object.fromEntries(new URLSearchParams(location.search)),
});
export const at = signal(read());
const spots = new Map();
/* Whether the page was reached by going back: then its old place on the page is restored, and nothing else may scroll it. */
export const came = { back: false };
let key = history.state?.k || 0;
try {
  history.scrollRestoration = 'manual';
} catch (e) {}
/* One screen melts into the next. The browser stops drawing until the change is done, so nothing here may wait for a frame. */
function swap(fn) {
  if (
    document.startViewTransition &&
    !matchMedia('(prefers-reduced-motion:reduce)').matches &&
    document.visibilityState === 'visible'
  ) {
    let done = false;
    const run = () => {
      if (!done) {
        done = true;
        fn();
      }
    };
    try {
      const t = document.startViewTransition(
        () =>
          new Promise(r => {
            run();
            setTimeout(r, 0);
          }),
      );
      for (const p of [t.ready, t.finished, t.updateCallbackDone]) p?.catch(() => {});
      return;
    } catch (e) {
      run();
      return;
    }
  }
  fn();
}
export function go(to, { replace = false, quiet = false } = {}) {
  const u = new URL(to, location.origin);
  if (!quiet) came.back = false;
  if (u.href === location.href) {
    scrollTo({ top: 0, behavior: 'smooth' });
    return;
  }
  if (replace || quiet) history.replaceState({ k: key }, '', u);
  else {
    spots.set(key, scrollY);
    history.pushState({ k: ++key }, '', u);
  }
  if (quiet) {
    at.value = read();
    return;
  }
  swap(() => {
    at.value = read();
    if (!replace) scrollTo(0, 0);
  });
}
export function back(fallback = '/') {
  if (key > 0) history.back();
  else go(fallback, { replace: true });
}
addEventListener('popstate', e => {
  spots.set(key, scrollY);
  came.back = true;
  key = e.state?.k || 0;
  const y = spots.get(key) || 0;
  at.value = read();
  let n = 0;
  const put = () => {
    scrollTo(0, y);
    if (Math.abs(scrollY - y) > 4 && n++ < 30) requestAnimationFrame(put);
  };
  requestAnimationFrame(put);
});
/* Plain links work as links; a click inside the site changes the screen without a page load. */
addEventListener('click', e => {
  const a = e.target.closest?.('a[href]');
  if (
    !a ||
    e.defaultPrevented ||
    e.metaKey ||
    e.ctrlKey ||
    e.shiftKey ||
    e.button ||
    a.target ||
    a.origin !== location.origin ||
    a.hasAttribute('download') ||
    /^\/(api|d|a|earth)\//.test(a.pathname)
  )
    return;
  e.preventDefault();
  go(a.href);
});
export function match(pattern, path = at.value.path) {
  const P = pattern.split('/'),
    Q = path.split('/'),
    out = {};
  if (Q.length > P.length) return null;
  for (let i = 0; i < P.length; i++) {
    const p = P[i],
      q = Q[i];
    if (p[0] === ':') {
      const opt = p.endsWith('?');
      if (!q) {
        if (opt) continue;
        return null;
      }
      out[p.replace(/^:|\?$/g, '')] = decodeURIComponent(q);
    } else if (p !== (q ?? '')) return null;
  }
  return out;
}

/* Links shared before the redesign carried the view in the query (?v=map&p=c:JP&y=1985…). They still open the right screen. */
export function oldLink() {
  const q = at.value.q;
  if (at.value.path !== '/' || (!q.v && !q.p && !q.g && !q.sel && !q.pl)) return;
  const c = /^c:([A-Z]{2})/.exec(q.p || ''),
    ci = /^(?:ci|city):([A-Z]{2}):/.exec(q.p || ''),
    iso = (c || ci || [])[1],
    y = parseInt(q.y, 10),
    g = q.sel || (/^m:([\w-]+)/.exec(q.g || '') || [])[1] || (/^[\w-]+$/.test(q.pl || '') ? q.pl : '');
  const to = iso
    ? `/place/${iso}${y ? '/' + y : ''}`
    : g
      ? '/genre/' + g
      : q.v === 'map'
        ? '/globe' + (y ? '?y=' + y : '')
        : q.v === 'tree' || q.v === 'list'
          ? '/tree'
          : q.v === 'journey'
            ? '/life'
            : q.v === 'data'
              ? '/search'
              : '/';
  history.replaceState({ k: key }, '', to);
  at.value = read();
}
