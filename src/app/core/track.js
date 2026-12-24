/* What people do, kept without names: an action word and a small note. Goes to anon_events when signed out and to
   events when signed in, in batches. Nothing here can be read by the page. */
import { sb, user } from './account.js';
import { get, put } from './store.js';
const SID = (() => {
  try {
    let s = sessionStorage.getItem('wmtm.sid');
    if (!s) {
      s = Math.random().toString(36).slice(2, 14);
      sessionStorage.setItem('wmtm.sid', s);
    }
    return s;
  } catch (e) {
    return Math.random().toString(36).slice(2, 14);
  }
})();
/* How often this device has been here: a number and a day, kept on the device. The number goes along with the first word of a visit, so
   that it can be told how many come back, and nothing goes along that says who. Half an hour apart makes another visit. */
const was = get('visits', { n: 0, at: 0 }),
  other = Date.now() - was.at > 18e5;
export const visit = {
  n: was.n + (other ? 1 : 0), // this is the n-th
  begins: other,
  days: other && was.at ? Math.floor((Date.now() - was.at) / 864e5) : undefined, // since the last one
};
const here = () => put('visits', { n: visit.n, at: Date.now() });
here();
let buf = [],
  timer = 0;
const quiet = /bot|crawl|spider|HeadlessChrome/i.test(navigator.userAgent);
export function track(action, ref) {
  if (quiet) return;
  buf.push({ session: SID, action, ref: ref || null });
  clearTimeout(timer);
  timer = setTimeout(flush, buf.length > 12 ? 200 : 4000);
}
export async function flush() {
  clearTimeout(timer);
  if (!buf.length) return;
  const L = buf.splice(0, 20);
  try {
    await sb.insert(user.value ? 'events' : 'anon_events', L);
  } catch (e) {}
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'hidden') return;
  flush();
  here(); // a visit lasts until the page is left
});
