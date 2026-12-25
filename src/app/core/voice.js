/* The natural voices, made on this device (app/voice/speak.js): which one the listener wants, whether its files are here, and what it said,
   which is kept, so that nothing is made twice. */
import { signal } from '@preact/signals';
import { saved } from './store.js';
import { track } from './track.js';
import { seal } from '../../shared/host.js';

const AT = __VOICE__; // where the files are, or '' in a site that was built without them
export const VOICES = AT
  ? [
      ['af_heart', 'Heart', 'A woman, American'],
      ['am_michael', 'Michael', 'A man, American'],
      ['bf_emma', 'Emma', 'A woman, British'],
      ['bm_george', 'George', 'A man, British'],
    ]
  : [];
export const SIZE = 112; // MB, once
export const who = saved('voice', ''); // one of them, or '' for the voice the device has
export const got = signal(0); // how much of the files is here, from 0 to 1
export const state = signal(''); // '', 'coming', 'ready', 'failed'
export const sample = v => `${AT}${v}.mp3`;
const been = saved('voice.here', ''), // the files that were fetched once: they are on the device, and are opened again without asking
  trying = saved('voice.trying', false); // it was begun and has not spoken yet
if (trying.value) {
  /* the page was shut down in the middle of it: this device has not enough memory, and is not to go through that again by itself */
  trying.value = false;
  been.value = '';
  state.value = 'failed';
}
export const mine = () => (VOICES.some(v => v[0] === who.value) ? who.value : '');
export const kept = () => been.value === AT;

let W = null,
  n = 0;
const wait = new Map();
/* Fetches the files, or opens them where they are already. */
export function open() {
  if (!AT || state.value === 'coming' || state.value === 'ready') return;
  state.value = 'coming';
  got.value = 0;
  trying.value = true;
  const had = kept();
  W = new Worker(__SPEAK__, { type: 'module' });
  W.onmessage = ({ data: m }) => {
    if (m.t === 'load') got.value = m.p;
    else if (m.t === 'ready') {
      state.value = 'ready';
      been.value = AT;
      if (!had) track('voice', { k: 'fetched' });
    } else if (m.i === undefined) fail(m.why);
    else {
      const w = wait.get(m.i);
      wait.delete(m.i);
      trying.value = false;
      m.t === 'done' ? w?.ok({ b: m.b, sec: m.sec }) : w?.no(new Error(m.why));
    }
  };
  W.onerror = e => fail(e.message);
  W.postMessage({ t: 'load', at: location.origin + AT });
}
function fail(why) {
  console.warn('voice', why);
  state.value = 'failed';
  trying.value = false;
  for (const w of wait.values()) w.no(new Error('no voice'));
  wait.clear();
  W?.terminate();
  W = null;
}
addEventListener('pagehide', () => (trying.value = false)); // left in the ordinary way
/* The same words in the same voice are made once: {b: the recording, sec: how long it is}. */
const made = new Map();
export function make(text, names = [], voice = mine()) {
  const k = voice + '\n' + text;
  if (!made.has(k)) {
    open();
    const p = new Promise((ok, no) => {
      if (!W) return no(new Error('no voice'));
      wait.set(++n, { ok, no });
      W.postMessage({ t: 'say', i: n, who: voice, text, names });
    });
    p.catch(() => made.delete(k));
    made.set(k, p);
    if (made.size > 60) made.delete(made.keys().next().value);
  }
  return made.get(k);
}
/* Whether it can speak now, or in a moment. */
export const able = () => !!mine() && state.value !== 'failed' && (state.value === 'ready' || kept());
/* A piece of the history, recorded once (tools/voice/tell.py), in the voice that was chosen or in the first of them. */
const TOLD = __TOLD__;
export const told = TOLD
  ? async text => {
      for (const v of new Set([mine() || 'af_heart', 'af_heart'])) {
        const r = await fetch(`${TOLD}${v}/${seal(text)}.mp3`);
        if (r.ok) return r.blob();
      }
      throw new Error('not recorded');
    }
  : null;
