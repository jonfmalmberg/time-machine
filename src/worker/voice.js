/* The voice of the host: words in, sound out. The provider's small voice model costs about 19 units a minute of the same daily allowance the
   agent lives on, so it is asked before each recording whether that still fits. Whoever calls keeps the sound. */
const VOICE = '@cf/myshell-ai/melotts',
  UNITS = 0.0207; // a letter: fifteen of them take a second to say
/* It reads some marks aloud or stumbles over them. */
export const plain = t =>
  String(t || '')
    .replace(/[“”„«»"]/g, '')
    .replace(/\s*[–—]\s*/g, ', ')
    .replace(/[*_#`>\[\]()]/g, ' ')
    .replace(/&/g, ' and ')
    .replace(/\s+/g, ' ')
    .trim();
export async function record(env, AI, text, lang = 'en') {
  const t = plain(text),
    n = Math.ceil(t.length * UNITS),
    desk = env.DESKS.get(env.DESKS.idFromName('desk'));
  if (!t) return { none: 'words' };
  if (!(await desk.take(n).catch(() => true))) return { none: 'allowance' };
  try {
    const r = await AI.run(VOICE, { prompt: t, lang }),
      b = r?.audio && Uint8Array.from(atob(r.audio), c => c.charCodeAt(0));
    if (b?.length) return { sound: b };
  } catch (e) {
    console.error('voice', e?.message || e);
  }
  await desk.book(-n).catch(() => {});
  return { none: 'silent' };
}
/* How many seconds a recording takes: an MP3 file is counted frame by frame, a WAV file says it itself. */
const RATE = { 3: [44100, 48000, 32000], 2: [22050, 24000, 16000], 0: [11025, 12000, 8000] },
  KBPS = {
    3: [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320],
    2: [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160],
  };
export function seconds(b) {
  if (b[0] === 82 && b[1] === 73 && b[2] === 70) {
    const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
    return (b.length - 44) / (v.getUint32(28, true) || 1e9);
  }
  let i = b[0] === 73 && b[1] === 68 && b[2] === 51 ? 10 + ((b[6] << 21) | (b[7] << 14) | (b[8] << 7) | b[9]) : 0,
    t = 0;
  while (i < b.length - 4) {
    const v = (b[i + 1] >> 3) & 3,
      hz = b[i] === 255 && (b[i + 1] & 0xe6) === 0xe2 && RATE[v]?.[(b[i + 2] >> 2) & 3],
      k = hz && (KBPS[v] || KBPS[2])[b[i + 2] >> 4];
    if (!k) {
      i++;
      continue;
    }
    t += (v === 3 ? 1152 : 576) / hz;
    i += Math.floor(((v === 3 ? 144000 : 72000) * k) / hz) + ((b[i + 2] >> 1) & 1);
  }
  return t;
}
