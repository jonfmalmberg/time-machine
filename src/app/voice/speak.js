/* A natural voice, made on the listener's own device, in a thread of its own so that the page stays quick (core/voice.js starts it).
   Words become the signs of their sounds (eSpeak NG, which knows how fifty languages are read), and those become speech (Kokoro, a small
   open model). Nothing leaves the device. The files are put together by tools/voice/pack.py. */
import { Mp3Encoder } from '@breezystack/lamejs';
import { breaths, read } from './words.js';
const HZ = 24000,
  GAP = 0.16; // seconds between two breaths
let base, ort, talker, model, vocab, english;
const styles = {};

/* ---- sounds to speech ---- */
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
  const s = read(talker, q.text, q.names || [], /^b/.test(q.who) ? 'en' : 'en-us', english),
    E = new Mp3Encoder(1, HZ, 48),
    B = [];
  let n = 0;
  const put = a => {
    const x = new Int16Array(a.length);
    for (let i = 0; i < a.length; i++) x[i] = Math.max(-1, Math.min(1, a[i])) * 32767;
    n += a.length;
    B.push(E.encodeBuffer(x));
  };
  for (const b of breaths(s, vocab)) {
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
