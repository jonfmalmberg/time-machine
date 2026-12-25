/* The host: what is said before a song. Words that were recorded are played (the chapters of the history); all others the device reads in
   its own voice. Where it has none, they stay on the screen as long as it takes to read them. The player waits for the end of it
   (`start` in player.js). */
import { signal } from '@preact/signals';
import { saved } from './store.js';

export const hosting = saved('host', true); // whether the listener wants to hear a host
export const talk = signal(null); // {text, still}: what is being said, and whether it was stopped for a moment; null when nobody speaks
export const V = new Audio();
V.preload = 'auto';
/* How far a recording is, in seconds: {t, d}. Nothing while the device reads, which does not say. */
export const far = signal(null);
V.addEventListener('timeupdate', () => {
  far.value = talk.value && V.duration > 0 && V.duration < 1e4 ? { t: V.currentTime, d: V.duration } : null;
});
export const seek = p => {
  if (far.value) V.currentTime = p * far.value.d;
};

const S = window.speechSynthesis,
  PHONE = matchMedia('(pointer:coarse)').matches;
/* A phone lets a page speak only once a tap has made it speak. */
export const wake = () => S?.speak(Object.assign(new SpeechSynthesisUtterance(' '), { volume: 0 }));
/* The voice of the device that sounds most like a person. Macs also have voices that are jokes. */
const JOKES =
  /albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox|junior|ralph|fred|kathy|eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley/i;
const best = () =>
  S.getVoices()
    .filter(v => /^en/i.test(v.lang) && !JOKES.test(v.name))
    .map(v => ({
      v,
      n:
        4 * /natural|premium|enhanced|siri|neural/i.test(v.name) +
        2 * /google|samantha|ava|allison|daniel|serena|karen|aria|jenny/i.test(v.name) +
        /en[-_](us|ca|gb)/i.test(v.lang),
    }))
    .sort((a, b) => b.n - a.n)[0]?.v;

let turn = 0, // which of its turns the host is at: one that was cut short has nothing more to say
  cut = null,
  url = '';
/* L: [{text, sound}], one after the other; `sound` promises the recording, or nothing. Done when all of it has been said
   or it was cut. */
export async function say(L) {
  hush();
  const my = ++turn,
    stop = new Promise(ok => (cut = ok));
  for (const x of L) {
    if (!x.sound && document.hidden && PHONE) continue; // a locked phone lets no page speak, and would never go on to the song
    far.value = null;
    talk.value = { text: x.text, still: false };
    const b = x.sound ? await Promise.race([x.sound().catch(() => null), pause(9000), stop]) : null;
    if (turn !== my) return;
    await Promise.race([b ? play(b).catch(() => read(x.text)) : read(x.text), stop]);
    if (turn !== my) return;
  }
  hush();
}
const pause = ms => new Promise(ok => setTimeout(ok, ms, null));
function play(b) {
  URL.revokeObjectURL(url);
  V.src = url = URL.createObjectURL(b);
  return new Promise((ok, no) => {
    V.onended = ok;
    V.onerror = no;
    V.play().catch(no);
  });
}
function read(text) {
  const long = 1500 + text.length * 62; // to read it with one's eyes
  if (!S) return pause(long);
  return new Promise(ok => {
    const u = new SpeechSynthesisUtterance(text);
    u.voice = best() || null;
    u.lang = u.voice?.lang || 'en-US';
    u.onend = ok;
    u.onerror = () => setTimeout(ok, long);
    S.cancel();
    S.speak(u);
    setTimeout(() => !S.speaking && !talk.value?.still && ok(), long + 2500); // some never say that they are done
    setTimeout(ok, text.length * 110 + 8000);
  });
}
export function hush() {
  turn++;
  if (!cut) return;
  cut();
  cut = null;
  talk.value = null;
  far.value = null;
  V.pause();
  S?.cancel();
}
/* Stopped for a moment, and on again. */
export function hold(still) {
  const t = talk.value;
  if (!t) return;
  talk.value = { ...t, still };
  if (S?.speaking) still ? S.pause() : S.resume();
  else if (V.src) still ? V.pause() : V.play().catch(() => {});
}
