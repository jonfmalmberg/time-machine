/* A natural voice, made on the listener's own device, in a thread of its own so that the page stays quick (core/voice.js starts it).
   Words become the signs of their sounds (eSpeak NG, which knows how fifty languages are read), and those become speech (Kokoro, a small
   open model). Nothing leaves the device. The files are put together by tools/voice/pack.py. */
import { Mp3Encoder } from '@breezystack/lamejs';
import { split } from './words.js';
const HZ = 24000,
  MOST = 380, // signs in one breath; the model takes 510
  GAP = 0.16; // seconds between two breaths
let base, ort, talker, model, vocab, english;
const styles = {};

/* ---- words to sounds ---- */
/* What the voice was taught to read for the double sounds of English (after Kokoro's own reader, misaki). */
const DOUBLE = { aɪ: 'I', aʊ: 'W', dʒ: 'ʤ', eɪ: 'A', tʃ: 'ʧ', ɔɪ: 'Y', oʊ: 'O', əʊ: 'Q' },
  /* sounds it has no sign for, and the nearest one that it has */
  NEAR = {
    ʉ: 'u',
    ɵ: 'ø',
    ɧ: 'ʃ',
    ʀ: 'ʁ',
    ɭ: 'l',
    ɴ: 'ŋ',
    ʍ: 'w',
    ɱ: 'm',
    ħ: 'h',
    ʕ: '',
    ɬ: 'l',
    ɮ: 'l',
    ɫ: 'l',
    ɘ: 'ə',
    ɞ: 'ɜ',
    ɶ: 'œ',
    ʏ: 'y',
    ɦ: 'h',
    ɺ: 'ɾ',
    ɢ: 'ɡ',
    g: 'ɡ',
  };
function sign(p, l) {
  p = p.replace(/-/g, '');
  const two = DOUBLE[p.slice(0, 2)];
  if (two) return two + (p.length > 2 ? sign(p.slice(2), l) : ''); // "fire" has three
  if (/^en/.test(l)) {
    if (p === 'ɚ') return 'əɹ';
    if (p === 'ɜː') return l === 'en' ? 'ɜː' : 'ɜɹ';
    if (p === 'əl') return 'ᵊl';
    if (p === 'iə' && l === 'en') return 'ɪə';
    p = p.replace('ɐ', 'ə').replace('r', 'ɹ').replace('x', 'k');
    if (l !== 'en') p = p.replace('ː', '');
  }
  return p;
}
/* One stretch of words in one language. */
function sounds(text, l) {
  if (talker.set_voice(l) !== 0) talker.set_voice((l = 'en-us'));
  return (talker.synthesize_ipa(text).ipa || '')
    .replace(/\([a-z-]+\)/g, '') // where it changes into another language by itself
    .trim()
    .split(/\s+/)
    .map(w =>
      w
        .split('_')
        .map(p => {
          const s = /^[ˈˌ]?/.exec(p)[0];
          return s + sign(p.slice(s.length), l);
        })
        .join('')
        .replace(/./gu, c => NEAR[c] ?? c),
    )
    .join(' ');
}
const MARKS = /(\s*[;:,.!?…"()—]+\s*)/;
function read(text, names, l) {
  return split(text, names, l, english)
    .flatMap(x =>
      x.t
        .split(MARKS)
        .filter(Boolean)
        .map(p => {
          if (MARKS.test(p)) return p.replace(/\s+/g, ' ');
          return (/^\s/.test(p) ? ' ' : '') + sounds(p, x.l) + (/\s$/.test(p) ? ' ' : '');
        }),
    )
    .join('')
    .replace(/ +/g, ' ')
    .trim();
}

/* ---- sounds to speech ---- */
const count = s => [...s].filter(c => vocab[c] !== undefined).length;
/* Whole sentences together, as many as fit in one breath. */
function breaths(s) {
  const out = [];
  let b = '';
  for (const x of s.match(/[^.!?…]+[.!?…"]*\s*/g) || [s]) {
    if (b && count(b + x) > MOST) {
      out.push(b);
      b = '';
    }
    b += x;
    while (count(b) > MOST) {
      const cut = b.lastIndexOf(' ', b.length / 2 + 40) + 1 || Math.floor(b.length / 2); // one sentence that is too long
      out.push(b.slice(0, cut));
      b = b.slice(cut);
    }
  }
  if (b.trim()) out.push(b);
  return out;
}
async function say(s, who) {
  const ids = [...s].map(c => vocab[c]).filter(x => x !== undefined),
    V = (styles[who] ||= new Float32Array(await file(who + '.bin'))),
    k = Math.min(ids.length, 509) * 256,
    r = await model.run({
      tokens: new ort.Tensor('int64', BigInt64Array.from([0, ...ids, 0], BigInt), [1, ids.length + 2]),
      style: new ort.Tensor('float32', V.slice(k, k + 256), [1, 256]),
      speed: new ort.Tensor('float32', Float32Array.of(1), [1]),
    }),
    a = r.audio.data;
  /* the silence before and after goes */
  let i = 0,
    j = a.length - 1;
  while (i < j && Math.abs(a[i]) < 0.008) i++;
  while (j > i && Math.abs(a[j]) < 0.008) j--;
  return a.slice(Math.max(0, i - 0.02 * HZ), Math.min(a.length, j + 0.08 * HZ));
}
async function talk(q) {
  const s = read(q.text, q.names || [], /^b/.test(q.who) ? 'en' : 'en-us'),
    E = new Mp3Encoder(1, HZ, 48),
    B = [];
  let n = 0;
  const put = a => {
    const x = new Int16Array(a.length);
    for (let i = 0; i < a.length; i++) x[i] = Math.max(-1, Math.min(1, a[i])) * 32767;
    n += a.length;
    B.push(E.encodeBuffer(x));
  };
  for (const b of breaths(s)) {
    put(await say(b, q.who));
    put(new Float32Array(GAP * HZ));
  }
  B.push(E.flush());
  return { t: 'done', i: q.i, b: new Blob(B, { type: 'audio/mpeg' }), sec: n / HZ, s };
}

/* ---- the files, kept on the device ---- */
async function file(name, step) {
  const url = base + name,
    C = await caches.open('voice').catch(() => null),
    had = await C?.match(url);
  if (had) {
    const b = await had.arrayBuffer();
    step?.(b.byteLength);
    return b;
  }
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${name}: ${r.status}`);
  const B = [];
  let n = 0;
  for (const x = r.body.getReader(); ;) {
    const { done, value } = await x.read();
    if (done) break;
    B.push(value);
    n += value.length;
    step?.(value.length);
  }
  const b = whole(B, n);
  await C?.put(url, new Response(b)).catch(() => {});
  return b.buffer;
}
/* The parts as one, each let go as soon as it is in. */
function whole(P, n) {
  const b = new Uint8Array(n);
  let i = 0;
  while (P.length) {
    const p = P.shift();
    b.set(p, i);
    i += p.length;
  }
  return b;
}
async function load(at) {
  base = at;
  const m = await (await fetch(base + 'list.json')).json();
  let got = 0;
  const step = n => postMessage({ t: 'load', p: Math.min(0.99, (got += n) / m.size) }),
    P = [];
  vocab = m.vocab;
  english = new Set(m.english);
  for (const f of m.model) P.push(new Uint8Array(await file(f, step)));
  const b = whole(
    P,
    P.reduce((s, p) => s + p.length, 0),
  );
  ort = await import(base + 'ort.mjs');
  ort.env.wasm.numThreads = 1;
  ort.env.wasm.wasmPaths = { mjs: base + 'ort-wasm.mjs', wasm: base + 'ort.wasm' };
  ort.env.wasm.wasmBinary = await file('ort.wasm', step);
  model = await ort.InferenceSession.create(b, { executionProviders: ['wasm'] });
  const E = (await import(base + 'espeak-ng.js')).default,
    data = await file('espeak-ng.data', step),
    e = await E({ locateFile: f => base + f, getPreloadedPackage: () => data });
  talker = new e.eSpeakNGWorker();
}
let line = Promise.resolve(); // one after the other
onmessage = ({ data: q }) => {
  line = line.then(async () => {
    try {
      if (q.t === 'load') {
        await load(q.at);
        postMessage({ t: 'ready' });
      } else postMessage(await talk(q));
    } catch (e) {
      postMessage({ t: 'failed', i: q.i, why: String(e?.message || e) });
    }
  });
};
