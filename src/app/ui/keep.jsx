/* The question to sign in. The site works without an account, so it is asked only where somebody has something that would be lost with
   this phone, in one line that says what, and never again in a place where the answer was no. */
import { useEffect } from 'preact/hooks';
import { busy, dbDown, signIn, user } from '../core/account.js';
import { stats } from '../core/passport.js';
import { loved, plural, rooms, seen, toast } from '../core/store.js';
import { track, visit } from '../core/track.js';
import { Icon } from './icons.jsx';
import { Spin } from './kit.jsx';

const told = new Set(); // one visit is asked about once in each place
const say = at => {
  if (!told.has(at)) track('asked', { at });
  told.add(at);
};
export function Keep({ at, title, children }) {
  const on = !user.value && !dbDown.value && !seen.value['keep.' + at];
  useEffect(() => {
    if (on) say(at);
  }, [on]);
  if (!on) return null;
  return (
    <section class="keep">
      <div class="grow">
        <div class="h3">{title}</div>
        <p class="cap">{children}</p>
      </div>
      <button class="btn small prime" onClick={() => signIn(at)}>
        {busy.value ? <Spin /> : <Icon n="logo_google" />}
        Sign in
      </button>
      <button
        class="ib sm"
        aria-label="Not now"
        onClick={() => {
          seen.value = { ...seen.value, ['keep.' + at]: 1 };
        }}
      >
        <Icon n="x" />
      </button>
    </section>
  );
}
export const device = () => (/iPhone|Android.*Mobile/.test(navigator.userAgent) ? 'this phone' : 'this device');
/* On the front page, for someone who came back and has something here. */
export function KeepAll() {
  const n = [
    [rooms.value.filter(r => r.title).length, 'playlist'],
    [Object.keys(loved.value).length, 'loved song'],
    [stats.value.places.length, 'stamp'],
  ]
    .filter(x => x[0])
    .map(([k, w]) => plural(k, w));
  if (visit.n < 2 || !n.length) return null;
  return (
    <Keep at="home" title="Welcome back">
      {n.length > 1 ? n.slice(0, -1).join(', ') + ' and ' + n.at(-1) : n[0]}{' '}
      {n.length > 1 || !n[0].startsWith('1 ') ? 'are' : 'is'} only on {device()}. Sign in and they are on every one you
      use.
    </Keep>
  );
}
export const KeepList = () => (
  <Keep at="playlist" title="Keep this playlist">
    It is only on {device()}. Sign in and it is on every one you use.
  </Keep>
);
export const KeepLoved = () => (
  <Keep at="loved" title="Keep these songs">
    They are only on {device()}. Sign in and they are on every one you use.
  </Keep>
);
/* The third heart: whoever gives three has begun a collection. */
export function thirdHeart() {
  if (user.value || seen.value['keep.heart'] || Object.keys(loved.value).length !== 3) return;
  seen.value = { ...seen.value, 'keep.heart': 1 };
  say('heart');
  toast(`3 loved songs, only on ${device()}`, ['Sign in', () => signIn('heart')]);
}
