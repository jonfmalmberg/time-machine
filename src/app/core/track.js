/* What people do, kept without names: an action word and a small note. Goes to anon_events when signed out and to
   events when signed in, in batches. Nothing here can be read by the page. */
import { sb, user } from './account.js';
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
  if (document.visibilityState === 'hidden') flush();
});
