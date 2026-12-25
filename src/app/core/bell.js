/* The sign on this device when a friend has written (static/sw.js shows it, worker/bell.js sends it). It is asked for with a tap, and off
   until then. */
import { effect, signal } from '@preact/signals';
import { sb, user } from './account.js';
import { fresh } from './friends.js';
import { go } from './router.js';
import { hooks, saved } from './store.js';
import { track } from './track.js';

const HOLDS = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
/* An iPhone gives this only to a page that was put on the Home Screen. */
export const HOME = !HOLDS && /iPhone|iPad/.test(navigator.userAgent) && !navigator.standalone;
export const can = HOLDS;
const mine = saved('bell', ''); // this device's number, as long as it is switched on
export const on = () => !!mine.value && Notification.permission === 'granted';
export const refused = () => HOLDS && Notification.permission === 'denied';
export const busy = signal(false);

const bytes = t => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
async function subscribe() {
  const [R, { key }] = await Promise.all([
      navigator.serviceWorker.register('/sw.js').then(() => navigator.serviceWorker.ready),
      fetch('/api/bell').then(r => r.json()),
    ]),
    k = bytes(key);
  let s = await R.pushManager.getSubscription();
  const same = s && new Uint8Array(s.options.applicationServerKey || []).every((x, i) => x === k[i]);
  if (s && !same) {
    await s.unsubscribe();
    s = null;
  }
  s ||= await R.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: k });
  const r = await fetch('/api/bell', { method: 'POST', body: JSON.stringify(s) });
  if (!r.ok) throw new Error((await r.json()).error);
  const { id } = await r.json();
  await sb.rpc('bell_set', { device: id, yes: true });
  mine.value = id;
}
/* The question has to follow the tap at once, or Safari does not ask it. */
export async function ringOn() {
  if (!HOLDS || busy.value) return false;
  const p = Notification.requestPermission();
  busy.value = true;
  try {
    if ((await p) !== 'granted') return false;
    await subscribe();
    track('bell', { k: 'on' });
    return true;
  } finally {
    busy.value = false;
  }
}
export async function ringOff() {
  const id = mine.value;
  mine.value = '';
  if (!id) return;
  await Promise.all([
    user.value && sb.rpc('bell_set', { device: id, yes: false }).catch(() => {}),
    fetch('/api/bell/' + id, { method: 'DELETE' }).catch(() => {}),
  ]);
}
/* Whoever signs out takes it along: the next one to use this device must not see what friends write to the last one. */
hooks.leaving = ringOff;

/* A browser changes a device's address now and then; so it is given anew once in a visit. */
if (on()) setTimeout(() => user.value && subscribe().catch(() => {}), 9000);
if (HOLDS) navigator.serviceWorker.addEventListener('message', e => e.data?.go && go(e.data.go));
effect(() => {
  const n = fresh.value;
  if (mine.value) (n ? navigator.setAppBadge?.(n) : navigator.clearAppBadge?.())?.catch(() => {});
});
