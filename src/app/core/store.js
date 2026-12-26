/* Small things remembered in this browser, and the page's own switches. */
import { signal, effect } from '@preact/signals';
export function get(k, d) {
  try {
    const v = localStorage.getItem('wmtm.' + k);
    return v == null ? d : JSON.parse(v);
  } catch (e) {
    return d;
  }
}
export function put(k, v) {
  try {
    v === undefined ? localStorage.removeItem('wmtm.' + k) : localStorage.setItem('wmtm.' + k, JSON.stringify(v));
  } catch (e) {}
}
export function saved(k, d) {
  const s = signal(get(k, d));
  let first = true;
  effect(() => {
    const v = s.value;
    if (first) {
      first = false;
      return;
    }
    put(k, v);
  });
  return s;
}

export const theme = saved('theme', 'auto'); // auto, light, dark
export const service = saved('service', 'apple'); // the listener's own music service: it stands first where a song or a list can be opened
export const dots = saved('dots', false); // beside every song, which services have it
export const onward = saved('onward', true); // when a list has ended, songs like its last go on (station.js)
/* The country whose Apple store the listener shops in: where they are, as our server sees it, else where their language is spoken. */
const shop = saved('shop', null); // {cc, at}
export const shopOf = () => {
  if (!shop.value || Date.now() - shop.value.at > 2.6e9) findShop();
  return (shop.value?.cc || /-([A-Z]{2})\b/.exec(navigator.language || '')?.[1] || 'us').toLowerCase();
};
let finding = false;
export async function findShop() {
  if (finding || (shop.value && Date.now() - shop.value.at < 2.6e9)) return;
  finding = true;
  try {
    const { cc } = await (await fetch('/api/where')).json();
    if (cc) shop.value = { cc, at: Date.now() };
  } catch (e) {}
  finding = false;
}
export const year = saved('year', 1985); // the year on the dial, shared by the globe and the places
export const born = saved('born', 0);
export const loved = saved('loved', {}); // song id -> {at, t title, a artist, art, g genres, y year, c country, r in the database}
export const followed = saved('artists', {}); // artist id -> {at, n name, art, g genres, c country, r in the database}
export const rooms = saved('rooms', []); // playlists: {id, title, for, art[], n, at, k its key, may what it lets you do, acc in whose account}
export const seen = saved('seen', {}); // one-time notices already shown

const mq = matchMedia('(prefers-color-scheme:dark)'),
  dark = signal(mq.matches);
mq.addEventListener('change', e => {
  dark.value = e.matches;
});
export const isDark = () => theme.value === 'dark' || (theme.value === 'auto' && dark.value);
effect(() => {
  const d = isDark();
  document.documentElement.dataset.theme = d ? 'dark' : 'light';
  for (const m of document.querySelectorAll('meta[name=theme-color]')) m.content = d ? '#0c0b0d' : '#f6f4ef';
});

/* How much room there is, asked the way the styles ask it: 'wide' has the sidebar, 'flat' is a phone on its side, 'tall' is a phone. */
const WIDE = matchMedia('(min-width: 900px) and (min-height: 500px)'),
  FLAT = matchMedia('(max-height: 499px) and (min-width: 560px)'),
  look = () => (WIDE.matches ? 'wide' : FLAT.matches ? 'flat' : 'tall');
export const shape = signal(look());
for (const q of [WIDE, FLAT])
  q.addEventListener('change', () => {
    shape.value = look();
  });

export const toastMsg = signal(null);
let tt = 0;
/* `act`: [label, what it does], for a change that can be taken back. */
export function toast(t, act) {
  toastMsg.value = { t, act, k: Date.now() };
  clearTimeout(tt);
  tt = setTimeout(
    () => {
      toastMsg.value = null;
    },
    act ? 5000 : 2600,
  );
}
/* What else happens: when a heart changes, `love` (core/passport.js) and `loved` (main.jsx); when an artist is followed or no longer, `follow` (core/passport.js); when a song was
   heard, `heard` (core/friends.js); before somebody signs out, `leaving` (core/bell.js). */
export const hooks = {};
export function love(s) {
  const L = { ...loved.value },
    on = !L[s.id];
  if (on)
    L[s.id] = {
      at: Date.now(),
      t: s.title,
      a: s.artist,
      art: s.art,
      g: (s.genres || []).slice(0, 3),
      ...(s.year || s.cc ? { y: s.year || 0, c: s.cc || '' } : {}),
    };
  else delete L[s.id];
  loved.value = L;
  hooks.love?.(s.id, on);
  if (on) hooks.loved?.();
  return on;
}
/* `a`: {id, name, art, cc, genres}. */
export function follow(a) {
  const L = { ...followed.value },
    on = !L[a.id];
  if (on) L[a.id] = { at: Date.now(), n: a.name, art: a.art || '', g: (a.genres || []).slice(0, 3), c: a.cc || '' };
  else delete L[a.id];
  followed.value = L;
  hooks.follow?.(a.id, on);
  return on;
}
/* What somebody has said about their taste: the artists they follow, the newest first, and out of their hearts the artists and genres that come
   back most. A playlist can lean on it once there is `enough`. */
export function taste() {
  const A = new Map(),
    G = new Map(),
    L = Object.values(loved.value),
    F = Object.values(followed.value).sort((a, b) => b.at - a.at);
  for (const x of L) {
    for (const a of (x.a || '').split(', ').slice(0, 2)) if (a) A.set(a, (A.get(a) || 0) + 1);
    for (const g of x.g || []) G.set(g, (G.get(g) || 0) + 1);
  }
  for (const x of F) for (const g of x.g || []) G.set(g, (G.get(g) || 0) + 1);
  const top = (M, n) =>
    [...M]
      .sort((a, b) => b[1] - a[1])
      .slice(0, n)
      .map(x => x[0]);
  return {
    songs: L.length,
    by: F.length,
    enough: L.length > 4 || F.length > 1,
    artists: [...new Set([...F.map(x => x.n), ...top(A, 12)])].slice(0, 24),
    genres: top(G, 6),
  };
}
export function remember(r) {
  const L = rooms.value.filter(x => x.id !== r.id),
    old = rooms.value.find(x => x.id === r.id) || {};
  rooms.value = [{ ...old, ...r, at: Date.now() }, ...L].slice(0, 500);
}
export const fmtYear = y => (y < 0 ? `${-y} BCE` : y < 1000 ? `${y} CE` : String(y));
export const plural = (n, a, b = a + 's') => `${n.toLocaleString('en')} ${n === 1 ? a : b}`;
export const ago = t => {
  const s = (Date.now() - t) / 1000;
  if (s < 90) return 'just now';
  if (s < 5400) return Math.round(s / 60) + ' min ago';
  if (s < 129600) return Math.round(s / 3600) + ' h ago';
  const d = Math.round(s / 86400);
  return d < 14
    ? d + ' days ago'
    : new Date(t).toLocaleDateString('en', {
        day: 'numeric',
        month: 'short',
        year: new Date(t).getFullYear() === new Date().getFullYear() ? undefined : 'numeric',
      });
};
export async function copy(text, said = 'Copied') {
  try {
    await navigator.clipboard.writeText(text);
    toast(said);
    return true;
  } catch (e) {
    const t = document.createElement('textarea');
    t.value = text;
    t.style.cssText = 'position:fixed;opacity:0';
    document.body.append(t);
    t.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch (e2) {}
    t.remove();
    toast(ok ? said : 'Could not copy');
    return ok;
  }
}
export async function share(url, title) {
  if (navigator.share && matchMedia('(pointer:coarse)').matches) {
    try {
      await navigator.share({ url, title });
      return;
    } catch (e) {
      if (e.name === 'AbortError') return;
    }
  }
  copy(url, 'Link copied');
}
