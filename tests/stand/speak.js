/* In the place of the natural voice (src/app/voice/speak.js), whose files are too large and too slow for a check: every recording is a
   second and a half of nothing, and words about a storm cannot be read. */
const still = () => {
  const n = 12000,
    b = new Uint8Array(44 + n).fill(128),
    v = new DataView(b.buffer),
    s = (i, t) => [...t].forEach((c, k) => (b[i + k] = c.charCodeAt(0)));
  s(0, 'RIFF');
  v.setUint32(4, 36 + n, true);
  s(8, 'WAVEfmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, 8000, true);
  v.setUint32(28, 8000, true);
  v.setUint16(32, 1, true);
  v.setUint16(34, 8, true);
  s(36, 'data');
  v.setUint32(40, n, true);
  return new Blob([b], { type: 'audio/wav' });
};
onmessage = ({ data: q }) => {
  if (q.t === 'load') {
    postMessage({ t: 'load', p: 0.5 });
    return setTimeout(() => postMessage({ t: 'ready' }), 400);
  }
  if (/storm/.test(q.text)) return postMessage({ t: 'failed', i: q.i, why: 'a storm' });
  setTimeout(() => postMessage({ t: 'done', i: q.i, b: still(), sec: 1.5 }), 60);
};
